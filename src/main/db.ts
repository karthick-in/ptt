import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { toLocalDateString } from '../shared/dates';

export interface DbPaths {
  dataDir: string;
  dbPath: string;
  backupsDir: string;
  exportsDir: string;
}

export function resolveDbPaths(appDataDir: string): DbPaths {
  const dataDir = path.join(appDataDir, 'ptt');
  const dbPath = path.join(dataDir, 'ptt.db');
  const backupsDir = path.join(dataDir, 'backups');
  const exportsDir = path.join(dataDir, 'exports');
  return { dataDir, dbPath, backupsDir, exportsDir };
}

export function ensureDirectories(paths: DbPaths): void {
  fs.mkdirSync(paths.dataDir, { recursive: true });
  fs.mkdirSync(paths.backupsDir, { recursive: true });
  fs.mkdirSync(paths.exportsDir, { recursive: true });
}

export function openDatabase(paths: DbPaths): Database.Database {
  ensureDirectories(paths);

  const db = new Database(paths.dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  initSchema(db);
  return db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sections (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      start_fresh_daily INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sections_profile_order
      ON sections(profile_id, is_deleted, is_active, sort_order);

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_projects_profile_active
      ON projects(profile_id, is_active, name);

    CREATE TABLE IF NOT EXISTS task_entries (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      section_id TEXT NOT NULL,
      date TEXT NOT NULL,
      title TEXT NOT NULL,
      project_id TEXT,
      estimated_seconds INTEGER NOT NULL DEFAULT 0,
      actual_seconds INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE RESTRICT,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_profile_date_section
      ON task_entries(profile_id, date, section_id, sort_order);

    CREATE INDEX IF NOT EXISTS idx_tasks_profile_section_date
      ON task_entries(profile_id, section_id, date);

    CREATE INDEX IF NOT EXISTS idx_tasks_project
      ON task_entries(project_id);

    CREATE TABLE IF NOT EXISTS initialized_days (
      profile_id TEXT NOT NULL,
      date TEXT NOT NULL,
      initialized_at INTEGER NOT NULL,
      PRIMARY KEY (profile_id, date),
      FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS task_timers (
      task_entry_id TEXT PRIMARY KEY,
      status TEXT NOT NULL CHECK (status IN ('running', 'paused')),
      accumulated_ms INTEGER NOT NULL DEFAULT 0,
      started_at INTEGER,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (task_entry_id) REFERENCES task_entries(id) ON DELETE CASCADE
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_single_running_timer
      ON task_timers(status) WHERE status = 'running';
  `);
}

/**
 * Creates a once-per-day SQLite backup using VACUUM INTO / backup API,
 * and prunes backups beyond the most recent 14 daily copies.
 */
export function runDailyBackup(db: Database.Database, paths: DbPaths, maxBackups = 14): void {
  try {
    ensureDirectories(paths);
    const today = toLocalDateString();
    const backupFile = path.join(paths.backupsDir, `ptt-${today}.db`);
    if (!fs.existsSync(backupFile)) {
      const escaped = backupFile.replace(/'/g, "''");
      db.exec(`VACUUM INTO '${escaped}'`);
    }

    const entries = fs
      .readdirSync(paths.backupsDir)
      .filter((name) => /^ptt-\d{4}-\d{2}-\d{2}\.db$/.test(name))
      .sort()
      .reverse();

    for (const stale of entries.slice(maxBackups)) {
      try {
        fs.unlinkSync(path.join(paths.backupsDir, stale));
      } catch {
        // Ignore cleanup failure for a single file
      }
    }
  } catch (err) {
    console.error('Failed to run daily backup:', err);
  }
}
