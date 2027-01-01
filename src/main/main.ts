import { app, BrowserWindow, dialog, ipcMain, session, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { openDatabase, resolveDbPaths, runDailyBackup, type DbPaths } from './db';
import { PttService } from './service';
import type {
  AppSettings,
  CreateTaskInput,
  CsvExportOptions,
  MoveOrCopyTaskInput,
  ReportQueryOptions,
  Section,
  TaskSortBy,
  UpdateTaskInput
} from '../shared/types';

let mainWindow: BrowserWindow | null = null;
let db: Database.Database | null = null;
let dbPaths: DbPaths | null = null;
let service: PttService | null = null;

function requireService(): PttService {
  if (!service) throw new Error('Service is not initialized.');
  return service;
}

function registerIpcHandlers(): void {
  ipcMain.handle('ptt:bootstrap', () => requireService().bootstrap());
  ipcMain.handle('ptt:switchProfile', (_e, profileId: string, dates: string[]) =>
    requireService().switchProfile(profileId, dates)
  );
  ipcMain.handle('ptt:loadDays', (_e, profileId: string, dates: string[]) =>
    requireService().loadDays(profileId, dates)
  );
  ipcMain.handle('ptt:checkRollover', (_e, profileId: string | null, dates: string[]) =>
    requireService().checkRollover(profileId, dates)
  );

  ipcMain.handle(
    'ptt:updateSettings',
    (
      _e,
      partial: Partial<Pick<AppSettings, 'theme' | 'timeFormat' | 'notesEnabled' | 'timerEnabled'>>
    ) => requireService().updateSettings(partial)
  );
  ipcMain.handle('ptt:openBackupsFolder', async () => {
    if (!dbPaths) return;
    fs.mkdirSync(dbPaths.backupsDir, { recursive: true });
    await shell.openPath(dbPaths.backupsDir);
  });

  ipcMain.handle('ptt:createProfile', (_e, name: string) => requireService().createProfile(name));
  ipcMain.handle('ptt:renameProfile', (_e, id: string, name: string) =>
    requireService().renameProfile(id, name)
  );
  ipcMain.handle('ptt:deleteProfile', (_e, id: string) => requireService().deleteProfile(id));

  ipcMain.handle(
    'ptt:createSection',
    (
      _e,
      profileId: string,
      name: string,
      startFreshDaily: boolean,
      color?: string,
      showEstimate?: boolean
    ) => requireService().createSection(profileId, name, startFreshDaily, color, showEstimate)
  );
  ipcMain.handle(
    'ptt:updateSection',
    (
      _e,
      id: string,
      patch: Partial<Pick<Section, 'name' | 'isActive' | 'startFreshDaily' | 'showEstimate' | 'color'>>
    ) => requireService().updateSection(id, patch)
  );
  ipcMain.handle('ptt:reorderSections', (_e, profileId: string, orderedIds: string[]) =>
    requireService().reorderSections(profileId, orderedIds)
  );
  ipcMain.handle('ptt:deleteSection', (_e, id: string) => requireService().deleteSection(id));

  ipcMain.handle('ptt:createProject', (_e, profileId: string, name: string, color?: string) =>
    requireService().createProject(profileId, name, color)
  );
  ipcMain.handle(
    'ptt:updateProject',
    (_e, id: string, patch: { name?: string; isActive?: boolean; color?: string }) =>
      requireService().updateProject(id, patch)
  );

  ipcMain.handle('ptt:createTask', (_e, input: CreateTaskInput) =>
    requireService().createTask(input)
  );
  ipcMain.handle('ptt:updateTask', (_e, input: UpdateTaskInput) =>
    requireService().updateTask(input)
  );
  ipcMain.handle('ptt:deleteTask', (_e, id: string) => requireService().deleteTask(id));
  ipcMain.handle('ptt:moveTask', (_e, input: MoveOrCopyTaskInput) =>
    requireService().moveTask(input)
  );
  ipcMain.handle('ptt:copyTask', (_e, input: MoveOrCopyTaskInput) =>
    requireService().copyTask(input)
  );
  ipcMain.handle(
    'ptt:sortTasksInSection',
    (_e, profileId: string, sectionId: string, date: string, sortBy: TaskSortBy) =>
      requireService().sortTasksInSection(profileId, sectionId, date, sortBy)
  );

  ipcMain.handle('ptt:startTimer', (_e, taskId: string) => requireService().startTimer(taskId));
  ipcMain.handle('ptt:pauseTimer', (_e, taskId: string) => requireService().pauseTimer(taskId));
  ipcMain.handle('ptt:stopTimer', (_e, taskId: string) => requireService().stopTimer(taskId));
  ipcMain.handle('ptt:appendTimer', (_e, taskId: string) => requireService().appendTimer(taskId));

  ipcMain.handle('ptt:getExportSections', (_e, profileId: string) =>
    requireService().getAllSectionsForExport(profileId)
  );
  ipcMain.handle('ptt:exportCsv', async (_e, options: CsvExportOptions) => {
    const svc = requireService();
    const { csv, rowCount, defaultFilename } = svc.buildCsv(options);
    const defaultDir = dbPaths?.exportsDir ?? app.getPath('documents');
    fs.mkdirSync(defaultDir, { recursive: true });

    const dialogOptions: Electron.SaveDialogOptions = {
      title: 'Export CSV Report',
      defaultPath: path.join(defaultDir, defaultFilename),
      filters: [{ name: 'CSV Files', extensions: ['csv'] }]
    };

    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, dialogOptions)
      : await dialog.showSaveDialog(dialogOptions);

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    fs.writeFileSync(result.filePath, csv, 'utf8');
    return { canceled: false, filePath: result.filePath, rowCount };
  });

  ipcMain.handle('ptt:getReportData', (_e, options: ReportQueryOptions) =>
    requireService().getReportData(options)
  );
}

function createWindow(): void {
  const iconPath = path.join(__dirname, '..', '..', '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 820,
    minWidth: 900,
    minHeight: 560,
    title: 'PTT — Personal Task Tracker',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    backgroundColor: '#f8f9fa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', '..', 'renderer', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Single-instance lock so two processes don't open the app simultaneously
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    if (!process.env.VITE_DEV_SERVER_URL) {
      session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [
              "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;"
            ]
          }
        });
      });
    }

    dbPaths = resolveDbPaths(app.getPath('appData'));
    db = openDatabase(dbPaths);
    runDailyBackup(db, dbPaths, 14);
    service = new PttService(db, dbPaths.backupsDir, app.getVersion());

    registerIpcHandlers();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
      db = null;
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
