import { contextBridge, ipcRenderer } from 'electron';
import type { PttApi } from '../shared/types';

const api: PttApi = {
  bootstrap: () => ipcRenderer.invoke('ptt:bootstrap'),
  switchProfile: (profileId, dates) => ipcRenderer.invoke('ptt:switchProfile', profileId, dates),
  loadDays: (profileId, dates) => ipcRenderer.invoke('ptt:loadDays', profileId, dates),
  checkRollover: (profileId, dates) => ipcRenderer.invoke('ptt:checkRollover', profileId, dates),

  updateSettings: (partial) => ipcRenderer.invoke('ptt:updateSettings', partial),
  openBackupsFolder: () => ipcRenderer.invoke('ptt:openBackupsFolder'),

  createProfile: (name) => ipcRenderer.invoke('ptt:createProfile', name),
  renameProfile: (id, name) => ipcRenderer.invoke('ptt:renameProfile', id, name),
  deleteProfile: (id) => ipcRenderer.invoke('ptt:deleteProfile', id),

  createSection: (profileId, name, startFreshDaily, color, showEstimate) =>
    ipcRenderer.invoke('ptt:createSection', profileId, name, startFreshDaily, color, showEstimate),
  updateSection: (id, patch) => ipcRenderer.invoke('ptt:updateSection', id, patch),
  reorderSections: (profileId, orderedIds) =>
    ipcRenderer.invoke('ptt:reorderSections', profileId, orderedIds),
  deleteSection: (id) => ipcRenderer.invoke('ptt:deleteSection', id),

  createProject: (profileId, name, color) =>
    ipcRenderer.invoke('ptt:createProject', profileId, name, color),
  updateProject: (id, patch) => ipcRenderer.invoke('ptt:updateProject', id, patch),

  createTask: (input) => ipcRenderer.invoke('ptt:createTask', input),
  updateTask: (input) => ipcRenderer.invoke('ptt:updateTask', input),
  deleteTask: (id) => ipcRenderer.invoke('ptt:deleteTask', id),
  moveTask: (input) => ipcRenderer.invoke('ptt:moveTask', input),
  copyTask: (input) => ipcRenderer.invoke('ptt:copyTask', input),
  sortTasksInSection: (profileId, sectionId, date, sortBy) =>
    ipcRenderer.invoke('ptt:sortTasksInSection', profileId, sectionId, date, sortBy),

  startTimer: (taskId) => ipcRenderer.invoke('ptt:startTimer', taskId),
  pauseTimer: (taskId) => ipcRenderer.invoke('ptt:pauseTimer', taskId),
  stopTimer: (taskId) => ipcRenderer.invoke('ptt:stopTimer', taskId),
  appendTimer: (taskId) => ipcRenderer.invoke('ptt:appendTimer', taskId),

  getExportSections: (profileId) => ipcRenderer.invoke('ptt:getExportSections', profileId),
  exportCsv: (options) => ipcRenderer.invoke('ptt:exportCsv', options),
  getReportData: (options) => ipcRenderer.invoke('ptt:getReportData', options)
};

contextBridge.exposeInMainWorld('ptt', api);
