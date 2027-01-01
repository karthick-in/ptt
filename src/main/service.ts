import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import {
  DEFAULT_DONE_COLOR,
  DEFAULT_TODO_COLOR,
  normalizeHexColor,
  pickDefaultSectionColor,
  pickRandomProjectColor
} from '../shared/colors';
import { addDays, dateRange, getMonthBounds, parseLocalDate, toLocalDateString } from '../shared/dates';
import { formatDuration } from '../shared/time';
import type {
  ActiveTimerPill,
  AppSettings,
  CreateTaskInput,
  CsvExportOptions,
  DayBoard,
  DayBoardSection,
  MoveOrCopyTaskInput,
  Profile,
  Project,
  ReportData,
  ReportDailyPoint,
  ReportHeatmapPoint,
  ReportProjectBreakdown,
  ReportQueryOptions,
  ReportSectionBreakdown,
  ReportTaskRow,
  ReportWeekdayPoint,
  Section,
  TaskEntry,
  TaskSortBy,
  TaskTimerState,
  ThemeSetting,
  TimeFormat,
  UpdateTaskInput,
  WorkspaceBootstrap,
  WorkspaceRefreshPayload
} from '../shared/types';

function uuid(): string {
  return crypto.randomUUID();
}

interface ProfileRow {
  id: string;
  name: string;
  created_at: number;
  updated_at: number;
}

interface SectionRow {
  id: string;
  profile_id: string;
  name: string;
  is_active: number;
  is_deleted: number;
  start_fresh_daily: number;
  show_estimate: number;
  color: string;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

interface ProjectRow {
  id: string;
  profile_id: string;
  name: string;
  color: string;
  is_active: number;
  created_at: number;
}

interface TaskRow {
  id: string;
  profile_id: string;
  section_id: string;
  date: string;
  title: string;
  project_id: string | null;
  project_name: string | null;
  project_color: string | null;
  project_is_active: number | null;
  estimated_seconds: number;
  actual_seconds: number;
  notes: string;
  sort_order: number;
  created_at: number;
  updated_at: number;
  timer_status: 'running' | 'paused' | null;
  timer_accumulated_ms: number | null;
  timer_started_at: number | null;
}

interface ActivePillRow {
  task_entry_id: string;
  profile_id: string;
  profile_name: string;
  date: string;
  section_name: string;
  title: string;
  status: 'running' | 'paused';
  accumulated_ms: number;
  started_at: number | null;
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapSection(row: SectionRow): Section {
  return {
    id: row.id,
    profileId: row.profile_id,
    name: row.name,
    isActive: row.is_active === 1,
    isDeleted: row.is_deleted === 1,
    startFreshDaily: row.start_fresh_daily === 1,
    showEstimate: row.show_estimate === 1,
    color: normalizeHexColor(row.color, pickDefaultSectionColor(row.name, row.sort_order)),
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    profileId: row.profile_id,
    name: row.name,
    color: normalizeHexColor(row.color, DEFAULT_TODO_COLOR),
    isActive: row.is_active === 1,
    createdAt: row.created_at
  };
}

function mapTask(row: TaskRow): TaskEntry {
  const timer: TaskTimerState | null =
    row.timer_status !== null
      ? {
          taskEntryId: row.id,
          status: row.timer_status,
          accumulatedMs: row.timer_accumulated_ms ?? 0,
          startedAt: row.timer_started_at ?? null
        }
      : null;

  return {
    id: row.id,
    profileId: row.profile_id,
    sectionId: row.section_id,
    date: row.date,
    title: row.title,
    projectId: row.project_id,
    projectName: row.project_name,
    projectColor: row.project_color ? normalizeHexColor(row.project_color, DEFAULT_TODO_COLOR) : null,
    projectIsActive: row.project_is_active === null ? null : row.project_is_active === 1,
    estimatedSeconds: row.estimated_seconds,
    actualSeconds: row.actual_seconds,
    notes: row.notes,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    timer
  };
}

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export class PttService {
  private lastKnownToday: string;

  constructor(
    private readonly db: Database.Database,
    private readonly backupsDir: string,
    private readonly appVersion = '0.0.0'
  ) {
    this.lastKnownToday = toLocalDateString();
  }

  private getSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row ? row.value : null;
  }

  private setSetting(key: string, value: string | null): void {
    if (value === null) {
      this.db.prepare('DELETE FROM app_settings WHERE key = ?').run(key);
    } else {
      this.db
        .prepare(
          'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
        )
        .run(key, value);
    }
  }

  getSettings(): AppSettings {
    const themeRaw = this.getSetting('theme');
    const theme: ThemeSetting =
      themeRaw === 'dark' || themeRaw === 'system' ? themeRaw : 'light';
    const formatRaw = this.getSetting('time_format');
    const timeFormat: TimeFormat = formatRaw === 'decimal' ? 'decimal' : 'hhmm';
    const notesEnabled = this.getSetting('notes_enabled') === '1';
    const timerSetting = this.getSetting('timer_enabled');
    const timerEnabled = timerSetting !== '0';
    const lastProfileId = this.getSetting('last_profile_id');
    return { theme, timeFormat, notesEnabled, timerEnabled, lastProfileId };
  }

  updateSettings(
    partial: Partial<Pick<AppSettings, 'theme' | 'timeFormat' | 'notesEnabled' | 'timerEnabled'>>
  ): AppSettings {
    const tx = this.db.transaction(() => {
      if (partial.theme !== undefined) {
        this.setSetting('theme', partial.theme);
      }
      if (partial.timeFormat !== undefined) {
        this.setSetting('time_format', partial.timeFormat);
      }
      if (partial.notesEnabled !== undefined) {
        this.setSetting('notes_enabled', partial.notesEnabled ? '1' : '0');
      }
      if (partial.timerEnabled !== undefined) {
        this.setSetting('timer_enabled', partial.timerEnabled ? '1' : '0');
        // Stop/clear any running or paused timers immediately when hiding the timer feature
        if (!partial.timerEnabled) {
          this.db.prepare('DELETE FROM task_timers').run();
        }
      }
    });
    tx();
    return this.getSettings();
  }

  private ensureInitialProfileOnFirstRun(): void {
    const initialized = this.getSetting('initialized');
    if (initialized === '1') return;

    const existingCount = (
      this.db.prepare('SELECT COUNT(*) as cnt FROM profiles').get() as { cnt: number }
    ).cnt;

    if (existingCount === 0) {
      const profile = this.createProfileRecord('Work');
      this.setSetting('last_profile_id', profile.id);
    }
    this.setSetting('initialized', '1');
  }

  private createProfileRecord(name: string): Profile {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Profile name cannot be empty.');
    const now = Date.now();
    const profileId = uuid();
    const today = toLocalDateString();

    const tx = this.db.transaction(() => {
      this.db
        .prepare('INSERT INTO profiles (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)')
        .run(profileId, trimmed, now, now);

      // Default sections: TODO (copy previous day, blue) and DONE (start fresh, green)
      this.db
        .prepare(
          `INSERT INTO sections (id, profile_id, name, is_active, is_deleted, start_fresh_daily, show_estimate, color, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, 1, 0, ?, 0, ?, ?, ?, ?)`
        )
        .run(uuid(), profileId, 'TODO', 0, DEFAULT_TODO_COLOR, 0, now, now);

      this.db
        .prepare(
          `INSERT INTO sections (id, profile_id, name, is_active, is_deleted, start_fresh_daily, show_estimate, color, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, 1, 0, ?, 0, ?, ?, ?, ?)`
        )
        .run(uuid(), profileId, 'DONE', 1, DEFAULT_DONE_COLOR, 1, now, now);

      // Mark today as initialized for the brand-new profile
      this.db
        .prepare(
          'INSERT OR IGNORE INTO initialized_days (profile_id, date, initialized_at) VALUES (?, ?, ?)'
        )
        .run(profileId, today, now);
    });

    tx();
    return { id: profileId, name: trimmed, createdAt: now, updatedAt: now };
  }

  /**
   * Initializes Today for every profile that hasn't been initialized for `todayStr`.
   * Deep-copies the most recent day's entries for sections with start_fresh_daily = 0,
   * appending them to Today. Also handles midnight timer rollover:
   * - If a timer was on an earlier day's task that got deep-copied to Today,
   *   moves/resumes the timer on Today's copy (leaving Yesterday strictly stopped).
   * - Otherwise stops/clears the timer on the previous day and records a notice.
   */
  initializeAllProfilesForToday(todayStr: string): string[] {
    const notices: string[] = [];
    const now = Date.now();

    const tx = this.db.transaction(() => {
      const profiles = this.db.prepare('SELECT id, name FROM profiles').all() as Array<{
        id: string;
        name: string;
      }>;

      const copiedMap = new Map<string, string>(); // oldTaskId -> newTaskId

      for (const profile of profiles) {
        const already = this.db
          .prepare('SELECT 1 FROM initialized_days WHERE profile_id = ? AND date = ?')
          .get(profile.id, todayStr);
        if (already) continue;

        const copySections = this.db
          .prepare(
            `SELECT id FROM sections
             WHERE profile_id = ? AND is_active = 1 AND is_deleted = 0 AND start_fresh_daily = 0
             ORDER BY sort_order ASC`
          )
          .all(profile.id) as Array<{ id: string }>;

        for (const sec of copySections) {
          const latestRow = this.db
            .prepare(
              `SELECT MAX(date) as max_date FROM task_entries
               WHERE profile_id = ? AND section_id = ? AND date < ?`
            )
            .get(profile.id, sec.id, todayStr) as { max_date: string | null };

          if (!latestRow.max_date) continue;

          const sourceEntries = this.db
            .prepare(
              `SELECT * FROM task_entries
               WHERE profile_id = ? AND section_id = ? AND date = ?
               ORDER BY sort_order ASC, created_at ASC`
            )
            .all(profile.id, sec.id, latestRow.max_date) as Array<{
            id: string;
            title: string;
            project_id: string | null;
            estimated_seconds: number;
            actual_seconds: number;
            notes: string;
          }>;

          if (sourceEntries.length === 0) continue;

          const maxSortRow = this.db
            .prepare(
              `SELECT COALESCE(MAX(sort_order), -1) as max_sort FROM task_entries
               WHERE profile_id = ? AND section_id = ? AND date = ?`
            )
            .get(profile.id, sec.id, todayStr) as { max_sort: number };

          let nextSort = maxSortRow.max_sort + 1;

          const insertStmt = this.db.prepare(
            `INSERT INTO task_entries
               (id, profile_id, section_id, date, title, project_id, estimated_seconds, actual_seconds, notes, sort_order, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          );

          for (const src of sourceEntries) {
            const newId = uuid();
            insertStmt.run(
              newId,
              profile.id,
              sec.id,
              todayStr,
              src.title,
              src.project_id,
              src.estimated_seconds,
              src.actual_seconds,
              src.notes,
              nextSort++,
              now,
              now
            );
            copiedMap.set(src.id, newId);
          }
        }

        this.db
          .prepare(
            'INSERT INTO initialized_days (profile_id, date, initialized_at) VALUES (?, ?, ?)'
          )
          .run(profile.id, todayStr, now);
      }

      // Handle any timers left on days prior to todayStr
      const staleTimers = this.db
        .prepare(
          `SELECT tt.task_entry_id, tt.status, tt.accumulated_ms, tt.started_at, tt.updated_at,
                  te.title, te.date, s.name as section_name
           FROM task_timers tt
           JOIN task_entries te ON te.id = tt.task_entry_id
           JOIN sections s ON s.id = te.section_id
           WHERE te.date < ?`
        )
        .all(todayStr) as Array<{
        task_entry_id: string;
        status: 'running' | 'paused';
        accumulated_ms: number;
        started_at: number | null;
        updated_at: number;
        title: string;
        date: string;
        section_name: string;
      }>;

      for (const t of staleTimers) {
        const newTaskId = copiedMap.get(t.task_entry_id);
        this.db.prepare('DELETE FROM task_timers WHERE task_entry_id = ?').run(t.task_entry_id);

        if (newTaskId) {
          this.db
            .prepare(
              `INSERT INTO task_timers (task_entry_id, status, accumulated_ms, started_at, updated_at)
               VALUES (?, ?, ?, ?, ?)`
            )
            .run(newTaskId, t.status, t.accumulated_ms, t.started_at, now);
          if (t.status === 'running') {
            notices.push(
              `Timer for "${t.title}" stopped on ${t.date} and resumed in Today's ${t.section_name}.`
            );
          }
        } else {
          const elapsedMs =
            t.accumulated_ms + (t.status === 'running' && t.started_at ? Math.max(0, now - t.started_at) : 0);
          const mins = Math.round(elapsedMs / 60000);
          notices.push(
            `Stopped timer on "${t.title}" (${t.date}, ${mins}m) — "${t.section_name}" does not copy daily.`
          );
        }
      }
    });

    tx();
    this.lastKnownToday = todayStr;
    return notices;
  }

  getProfiles(): Profile[] {
    const rows = this.db
      .prepare('SELECT * FROM profiles ORDER BY created_at ASC, name ASC')
      .all() as ProfileRow[];
    return rows.map(mapProfile);
  }

  getSections(profileId: string): Section[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM sections
         WHERE profile_id = ? AND is_deleted = 0
         ORDER BY sort_order ASC, created_at ASC`
      )
      .all(profileId) as SectionRow[];
    return rows.map(mapSection);
  }

  getAllSectionsForExport(profileId: string): Section[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM sections
         WHERE profile_id = ?
         ORDER BY is_deleted ASC, is_active DESC, sort_order ASC, created_at ASC`
      )
      .all(profileId) as SectionRow[];
    return rows.map(mapSection);
  }

  getProjects(profileId: string): Project[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM projects
         WHERE profile_id = ?
         ORDER BY is_active DESC, LOWER(name) ASC`
      )
      .all(profileId) as ProjectRow[];
    return rows.map(mapProject);
  }

  private getTaskById(id: string): TaskEntry {
    const row = this.db
      .prepare(
        `SELECT te.*, p.name as project_name, p.color as project_color, p.is_active as project_is_active,
                tt.status as timer_status, tt.accumulated_ms as timer_accumulated_ms,
                tt.started_at as timer_started_at
         FROM task_entries te
         LEFT JOIN projects p ON p.id = te.project_id
         LEFT JOIN task_timers tt ON tt.task_entry_id = te.id
         WHERE te.id = ?`
      )
      .get(id) as TaskRow | undefined;

    if (!row) throw new Error('Task entry not found.');
    return mapTask(row);
  }

  getActiveTimerPill(): ActiveTimerPill | null {
    if (!this.getSettings().timerEnabled) return null;
    const row = this.db
      .prepare(
        `SELECT tt.task_entry_id, te.profile_id, pr.name as profile_name,
                te.date, s.name as section_name, te.title,
                tt.status, tt.accumulated_ms, tt.started_at
         FROM task_timers tt
         JOIN task_entries te ON te.id = tt.task_entry_id
         JOIN profiles pr ON pr.id = te.profile_id
         JOIN sections s ON s.id = te.section_id
         ORDER BY CASE WHEN tt.status = 'running' THEN 0 ELSE 1 END, tt.updated_at DESC
         LIMIT 1`
      )
      .get() as ActivePillRow | undefined;

    if (!row) return null;
    return {
      taskEntryId: row.task_entry_id,
      profileId: row.profile_id,
      profileName: row.profile_name,
      date: row.date,
      sectionName: row.section_name,
      title: row.title,
      status: row.status,
      accumulatedMs: row.accumulated_ms,
      startedAt: row.started_at
    };
  }

  loadDays(profileId: string, dates: string[]): DayBoard[] {
    if (dates.length === 0) return [];

    const allSections = this.db
      .prepare(
        `SELECT * FROM sections
         WHERE profile_id = ?
         ORDER BY sort_order ASC, created_at ASC`
      )
      .all(profileId) as SectionRow[];

    const activeSections = allSections
      .filter((s) => s.is_deleted === 0 && s.is_active === 1)
      .map(mapSection);
    const sectionMap = new Map<string, Section>();
    for (const s of allSections) {
      sectionMap.set(s.id, mapSection(s));
    }

    const placeholders = dates.map(() => '?').join(',');
    const taskRows = this.db
      .prepare(
        `SELECT te.*, p.name as project_name, p.color as project_color, p.is_active as project_is_active,
                tt.status as timer_status, tt.accumulated_ms as timer_accumulated_ms,
                tt.started_at as timer_started_at
         FROM task_entries te
         LEFT JOIN projects p ON p.id = te.project_id
         LEFT JOIN task_timers tt ON tt.task_entry_id = te.id
         WHERE te.profile_id = ? AND te.date IN (${placeholders})
         ORDER BY te.date ASC, te.sort_order ASC, te.created_at ASC`
      )
      .all(profileId, ...dates) as TaskRow[];

    const tasksByDateSection = new Map<string, TaskEntry[]>();
    for (const row of taskRows) {
      const key = `${row.date}::${row.section_id}`;
      const list = tasksByDateSection.get(key) ?? [];
      list.push(mapTask(row));
      tasksByDateSection.set(key, list);
    }

    return dates.map((date) => {
      const boardSections: DayBoardSection[] = [];
      const addedIds = new Set<string>();

      for (const sec of activeSections) {
        const tasks = tasksByDateSection.get(`${date}::${sec.id}`) ?? [];
        const totalSeconds = tasks.reduce((sum, t) => sum + t.actualSeconds, 0);
        boardSections.push({ section: sec, readOnly: false, tasks, totalSeconds });
        addedIds.add(sec.id);
      }

      // Append any inactive/deleted sections that have historical entries on this day
      for (const s of allSections) {
        if (addedIds.has(s.id)) continue;
        const tasks = tasksByDateSection.get(`${date}::${s.id}`);
        if (!tasks || tasks.length === 0) continue;
        const sec = sectionMap.get(s.id)!;
        const totalSeconds = tasks.reduce((sum, t) => sum + t.actualSeconds, 0);
        boardSections.push({ section: sec, readOnly: true, tasks, totalSeconds });
      }

      return { date, sections: boardSections };
    });
  }

  private defaultDates(today: string): string[] {
    // Default landing view shows only Yesterday and Today (Tomorrow is loaded on demand)
    return [addDays(today, -1), today];
  }

  bootstrap(): WorkspaceBootstrap {
    this.ensureInitialProfileOnFirstRun();
    const today = toLocalDateString();
    const rolloverNotices = this.initializeAllProfilesForToday(today);
    const settings = this.getSettings();
    const profiles = this.getProfiles();

    let activeProfileId: string | null = null;
    if (profiles.length > 0) {
      const match = profiles.find((p) => p.id === settings.lastProfileId);
      activeProfileId = match ? match.id : profiles[0].id;
      if (activeProfileId !== settings.lastProfileId) {
        this.setSetting('last_profile_id', activeProfileId);
        settings.lastProfileId = activeProfileId;
      }
    } else if (settings.lastProfileId !== null) {
      this.setSetting('last_profile_id', null);
      settings.lastProfileId = null;
    }

    const dates = this.defaultDates(today);
    const sections = activeProfileId ? this.getSections(activeProfileId) : [];
    const projects = activeProfileId ? this.getProjects(activeProfileId) : [];
    const days = activeProfileId ? this.loadDays(activeProfileId, dates) : [];

    return {
      today,
      settings,
      profiles,
      activeProfileId,
      sections,
      projects,
      days,
      activeTimerPill: this.getActiveTimerPill(),
      rolloverNotices,
      backupsDir: this.backupsDir,
      appVersion: this.appVersion
    };
  }

  switchProfile(profileId: string, dates: string[]): WorkspaceRefreshPayload {
    const exists = this.db.prepare('SELECT id FROM profiles WHERE id = ?').get(profileId);
    if (!exists) throw new Error('Profile not found.');

    const today = toLocalDateString();
    const rolloverNotices = this.initializeAllProfilesForToday(today);
    this.setSetting('last_profile_id', profileId);

    const safeDates = dates.length > 0 ? dates : this.defaultDates(today);
    return {
      today,
      sections: this.getSections(profileId),
      projects: this.getProjects(profileId),
      days: this.loadDays(profileId, safeDates),
      activeTimerPill: this.getActiveTimerPill(),
      rolloverNotices
    };
  }

  checkRollover(
    profileId: string | null,
    dates: string[]
  ): {
    rolledOver: boolean;
    today: string;
    notices: string[];
    workspace: WorkspaceRefreshPayload | null;
  } {
    const today = toLocalDateString();
    if (today === this.lastKnownToday) {
      return { rolledOver: false, today, notices: [], workspace: null };
    }

    const notices = this.initializeAllProfilesForToday(today);
    if (!profileId) {
      return { rolledOver: true, today, notices, workspace: null };
    }

    const exists = this.db.prepare('SELECT 1 FROM profiles WHERE id = ?').get(profileId);
    if (!exists) {
      return { rolledOver: true, today, notices, workspace: null };
    }

    const nextDates = Array.from(new Set([...dates, addDays(today, -1), today]))
      .filter((d) => d <= addDays(today, 1))
      .sort();

    return {
      rolledOver: true,
      today,
      notices,
      workspace: {
        today,
        sections: this.getSections(profileId),
        projects: this.getProjects(profileId),
        days: this.loadDays(profileId, nextDates),
        activeTimerPill: this.getActiveTimerPill(),
        rolloverNotices: notices
      }
    };
  }

  // ---- Profiles ----

  createProfile(name: string): WorkspaceBootstrap {
    const profile = this.createProfileRecord(name);
    this.setSetting('last_profile_id', profile.id);
    return this.bootstrap();
  }

  renameProfile(id: string, name: string): Profile {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Profile name cannot be empty.');
    const now = Date.now();
    const res = this.db
      .prepare('UPDATE profiles SET name = ?, updated_at = ? WHERE id = ?')
      .run(trimmed, now, id);
    if (res.changes === 0) throw new Error('Profile not found.');
    const row = this.db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) as ProfileRow;
    return mapProfile(row);
  }

  deleteProfile(id: string): WorkspaceBootstrap {
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM profiles WHERE id = ?').run(id);
      const lastId = this.getSetting('last_profile_id');
      if (lastId === id) {
        const next = this.db
          .prepare('SELECT id FROM profiles ORDER BY created_at ASC LIMIT 1')
          .get() as { id: string } | undefined;
        this.setSetting('last_profile_id', next ? next.id : null);
      }
    });
    tx();
    return this.bootstrap();
  }

  // ---- Sections ----

  createSection(
    profileId: string,
    name: string,
    startFreshDaily: boolean,
    color?: string,
    showEstimate = false
  ): Section {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Section name cannot be empty.');
    const now = Date.now();
    const id = uuid();
    const countRow = this.db
      .prepare(
        'SELECT COALESCE(MAX(sort_order), -1) as max_order, COUNT(*) as cnt FROM sections WHERE profile_id = ? AND is_deleted = 0'
      )
      .get(profileId) as { max_order: number; cnt: number };

    const safeColor = normalizeHexColor(color, pickDefaultSectionColor(trimmed, countRow.cnt));

    this.db
      .prepare(
        `INSERT INTO sections (id, profile_id, name, is_active, is_deleted, start_fresh_daily, show_estimate, color, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        profileId,
        trimmed,
        startFreshDaily ? 1 : 0,
        showEstimate ? 1 : 0,
        safeColor,
        countRow.max_order + 1,
        now,
        now
      );

    const row = this.db.prepare('SELECT * FROM sections WHERE id = ?').get(id) as SectionRow;
    return mapSection(row);
  }

  updateSection(
    id: string,
    patch: Partial<Pick<Section, 'name' | 'isActive' | 'startFreshDaily' | 'showEstimate' | 'color'>>
  ): Section {
    const existing = this.db
      .prepare('SELECT * FROM sections WHERE id = ? AND is_deleted = 0')
      .get(id) as SectionRow | undefined;
    if (!existing) throw new Error('Section not found.');

    const name = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!name) throw new Error('Section name cannot be empty.');
    const isActive = patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.is_active;
    const startFreshDaily =
      patch.startFreshDaily !== undefined
        ? patch.startFreshDaily
          ? 1
          : 0
        : existing.start_fresh_daily;
    const showEstimate =
      patch.showEstimate !== undefined ? (patch.showEstimate ? 1 : 0) : existing.show_estimate;
    const color =
      patch.color !== undefined
        ? normalizeHexColor(patch.color, existing.color || DEFAULT_TODO_COLOR)
        : existing.color;
    const now = Date.now();

    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          'UPDATE sections SET name = ?, is_active = ?, start_fresh_daily = ?, show_estimate = ?, color = ?, updated_at = ? WHERE id = ?'
        )
        .run(name, isActive, startFreshDaily, showEstimate, color, now, id);

      // If deactivated, stop any active timer on tasks inside this section
      if (isActive === 0) {
        this.db
          .prepare(
            `DELETE FROM task_timers
             WHERE task_entry_id IN (SELECT id FROM task_entries WHERE section_id = ?)`
          )
          .run(id);
      }
    });
    tx();

    const row = this.db.prepare('SELECT * FROM sections WHERE id = ?').get(id) as SectionRow;
    return mapSection(row);
  }

  reorderSections(profileId: string, orderedIds: string[]): Section[] {
    const now = Date.now();
    const tx = this.db.transaction(() => {
      const stmt = this.db.prepare(
        'UPDATE sections SET sort_order = ?, updated_at = ? WHERE id = ? AND profile_id = ? AND is_deleted = 0'
      );
      orderedIds.forEach((secId, index) => {
        stmt.run(index, now, secId, profileId);
      });
    });
    tx();
    return this.getSections(profileId);
  }

  deleteSection(id: string): void {
    const now = Date.now();
    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `DELETE FROM task_timers
           WHERE task_entry_id IN (SELECT id FROM task_entries WHERE section_id = ?)`
        )
        .run(id);

      this.db
        .prepare('UPDATE sections SET is_deleted = 1, is_active = 0, updated_at = ? WHERE id = ?')
        .run(now, id);
    });
    tx();
  }

  // ---- Projects ----

  createProject(profileId: string, name: string, color?: string): Project {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Project name cannot be empty.');
    const id = uuid();
    const now = Date.now();
    const existingColors = (
      this.db
        .prepare('SELECT color FROM projects WHERE profile_id = ?')
        .all(profileId) as Array<{ color: string }>
    ).map((r) => r.color);
    const chosenColor = color
      ? normalizeHexColor(color, pickRandomProjectColor(existingColors))
      : pickRandomProjectColor(existingColors);

    this.db
      .prepare(
        'INSERT INTO projects (id, profile_id, name, color, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
      )
      .run(id, profileId, trimmed, chosenColor, now);
    const row = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow;
    return mapProject(row);
  }

  updateProject(id: string, patch: Partial<Pick<Project, 'name' | 'isActive' | 'color'>>): Project {
    const existing = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as
      | ProjectRow
      | undefined;
    if (!existing) throw new Error('Project not found.');

    const name = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!name) throw new Error('Project name cannot be empty.');
    const isActive = patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.is_active;
    const color =
      patch.color !== undefined
        ? normalizeHexColor(patch.color, existing.color || DEFAULT_TODO_COLOR)
        : existing.color;

    this.db
      .prepare('UPDATE projects SET name = ?, color = ?, is_active = ? WHERE id = ?')
      .run(name, color, isActive, id);

    const row = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow;
    return mapProject(row);
  }

  // ---- Tasks ----

  private assertEditableSection(sectionId: string): void {
    const sec = this.db
      .prepare('SELECT is_active, is_deleted FROM sections WHERE id = ?')
      .get(sectionId) as { is_active: number; is_deleted: number } | undefined;
    if (!sec || sec.is_deleted === 1 || sec.is_active === 0) {
      throw new Error('Cannot modify tasks in an inactive or deleted section.');
    }
  }

  createTask(input: CreateTaskInput): TaskEntry {
    const title = input.title.trim();
    if (!title) throw new Error('Task title cannot be empty.');
    this.assertEditableSection(input.sectionId);

    const id = input.id && input.id.trim() ? input.id.trim() : uuid();
    const now = Date.now();
    const maxSortRow = this.db
      .prepare(
        `SELECT COALESCE(MAX(sort_order), -1) as max_sort FROM task_entries
         WHERE profile_id = ? AND section_id = ? AND date = ?`
      )
      .get(input.profileId, input.sectionId, input.date) as { max_sort: number };

    this.db
      .prepare(
        `INSERT INTO task_entries
           (id, profile_id, section_id, date, title, project_id, estimated_seconds, actual_seconds, notes, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.profileId,
        input.sectionId,
        input.date,
        title,
        input.projectId ?? null,
        Math.max(0, Math.round(input.estimatedSeconds ?? 0)),
        Math.max(0, Math.round(input.actualSeconds ?? 0)),
        input.notes ?? '',
        maxSortRow.max_sort + 1,
        now,
        now
      );

    return this.getTaskById(id);
  }

  updateTask(input: UpdateTaskInput): TaskEntry {
    const existing = this.db
      .prepare('SELECT * FROM task_entries WHERE id = ?')
      .get(input.id) as {
      id: string;
      section_id: string;
      title: string;
      project_id: string | null;
      estimated_seconds: number;
      actual_seconds: number;
      notes: string;
    } | undefined;
    if (!existing) throw new Error('Task entry not found.');
    this.assertEditableSection(existing.section_id);

    const title = input.title !== undefined ? input.title.trim() : existing.title;
    if (!title) throw new Error('Task title cannot be empty.');
    const projectId = input.projectId !== undefined ? input.projectId : existing.project_id;
    const estimatedSeconds =
      input.estimatedSeconds !== undefined
        ? Math.max(0, Math.round(input.estimatedSeconds))
        : existing.estimated_seconds;
    const actualSeconds =
      input.actualSeconds !== undefined
        ? Math.max(0, Math.round(input.actualSeconds))
        : existing.actual_seconds;
    const notes = input.notes !== undefined ? input.notes : existing.notes;
    const now = Date.now();

    this.db
      .prepare(
        `UPDATE task_entries
         SET title = ?, project_id = ?, estimated_seconds = ?, actual_seconds = ?, notes = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(title, projectId, estimatedSeconds, actualSeconds, notes, now, input.id);

    return this.getTaskById(input.id);
  }

  deleteTask(id: string): void {
    const existing = this.db
      .prepare('SELECT section_id FROM task_entries WHERE id = ?')
      .get(id) as { section_id: string } | undefined;
    if (!existing) return;
    this.assertEditableSection(existing.section_id);
    this.db.prepare('DELETE FROM task_entries WHERE id = ?').run(id);
  }

  private normalizeSortOrders(profileId: string, sectionId: string, date: string, orderedIds: string[]): void {
    const stmt = this.db.prepare(
      'UPDATE task_entries SET sort_order = ? WHERE id = ? AND profile_id = ? AND section_id = ? AND date = ?'
    );
    orderedIds.forEach((tid, idx) => stmt.run(idx, tid, profileId, sectionId, date));
  }

  moveTask(input: MoveOrCopyTaskInput): { stoppedTimer: boolean } {
    let stoppedTimer = false;
    const today = toLocalDateString();
    const now = Date.now();

    const tx = this.db.transaction(() => {
      const task = this.db
        .prepare('SELECT id, profile_id, section_id, date FROM task_entries WHERE id = ?')
        .get(input.taskId) as
        | { id: string; profile_id: string; section_id: string; date: string }
        | undefined;
      if (!task) throw new Error('Task entry not found.');
      this.assertEditableSection(task.section_id);
      this.assertEditableSection(input.targetSectionId);

      // Update task home first
      this.db
        .prepare(
          'UPDATE task_entries SET section_id = ?, date = ?, updated_at = ? WHERE id = ?'
        )
        .run(input.targetSectionId, input.targetDate, now, task.id);

      // Stop timer if moved off Today
      if (input.targetDate !== today) {
        const res = this.db.prepare('DELETE FROM task_timers WHERE task_entry_id = ?').run(task.id);
        stoppedTimer = res.changes > 0;
      }

      // Reindex target section
      const targetRows = this.db
        .prepare(
          `SELECT id FROM task_entries
           WHERE profile_id = ? AND section_id = ? AND date = ? AND id != ?
           ORDER BY sort_order ASC, created_at ASC`
        )
        .all(task.profile_id, input.targetSectionId, input.targetDate, task.id) as Array<{
        id: string;
      }>;
      const targetIds = targetRows.map((r) => r.id);
      const clampedIndex = Math.max(0, Math.min(input.targetIndex, targetIds.length));
      targetIds.splice(clampedIndex, 0, task.id);
      this.normalizeSortOrders(task.profile_id, input.targetSectionId, input.targetDate, targetIds);

      // Reindex source section if different
      if (task.section_id !== input.targetSectionId || task.date !== input.targetDate) {
        const sourceRows = this.db
          .prepare(
            `SELECT id FROM task_entries
             WHERE profile_id = ? AND section_id = ? AND date = ?
             ORDER BY sort_order ASC, created_at ASC`
          )
          .all(task.profile_id, task.section_id, task.date) as Array<{ id: string }>;
        this.normalizeSortOrders(
          task.profile_id,
          task.section_id,
          task.date,
          sourceRows.map((r) => r.id)
        );
      }
    });

    tx();
    return { stoppedTimer };
  }

  copyTask(input: MoveOrCopyTaskInput): TaskEntry {
    let newId = '';
    const now = Date.now();

    const tx = this.db.transaction(() => {
      const src = this.db
        .prepare('SELECT * FROM task_entries WHERE id = ?')
        .get(input.taskId) as
        | {
            id: string;
            profile_id: string;
            section_id: string;
            title: string;
            project_id: string | null;
            estimated_seconds: number;
            actual_seconds: number;
            notes: string;
          }
        | undefined;
      if (!src) throw new Error('Task entry not found.');
      // Muted/read-only source tasks cannot be copied
      this.assertEditableSection(src.section_id);
      this.assertEditableSection(input.targetSectionId);

      newId = uuid();
      this.db
        .prepare(
          `INSERT INTO task_entries
             (id, profile_id, section_id, date, title, project_id, estimated_seconds, actual_seconds, notes, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
        )
        .run(
          newId,
          src.profile_id,
          input.targetSectionId,
          input.targetDate,
          src.title,
          src.project_id,
          src.estimated_seconds,
          src.actual_seconds,
          src.notes,
          now,
          now
        );

      const targetRows = this.db
        .prepare(
          `SELECT id FROM task_entries
           WHERE profile_id = ? AND section_id = ? AND date = ? AND id != ?
           ORDER BY sort_order ASC, created_at ASC`
        )
        .all(src.profile_id, input.targetSectionId, input.targetDate, newId) as Array<{
        id: string;
      }>;
      const targetIds = targetRows.map((r) => r.id);
      const clampedIndex = Math.max(0, Math.min(input.targetIndex, targetIds.length));
      targetIds.splice(clampedIndex, 0, newId);
      this.normalizeSortOrders(src.profile_id, input.targetSectionId, input.targetDate, targetIds);
    });

    tx();
    return this.getTaskById(newId);
  }

  sortTasksInSection(
    profileId: string,
    sectionId: string,
    date: string,
    sortBy: TaskSortBy
  ): void {
    this.assertEditableSection(sectionId);

    const tx = this.db.transaction(() => {
      const rows = this.db
        .prepare(
          `SELECT te.id, te.title, te.estimated_seconds, te.actual_seconds,
                  te.sort_order, te.created_at, p.name as project_name
           FROM task_entries te
           LEFT JOIN projects p ON p.id = te.project_id
           WHERE te.profile_id = ? AND te.section_id = ? AND te.date = ?
           ORDER BY te.sort_order ASC, te.created_at ASC`
        )
        .all(profileId, sectionId, date) as Array<{
        id: string;
        title: string;
        estimated_seconds: number;
        actual_seconds: number;
        sort_order: number;
        created_at: number;
        project_name: string | null;
      }>;

      if (rows.length < 2) return;

      const cmpText = (a: string, b: string) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

      const sorted = [...rows].sort((a, b) => {
        let result = 0;
        switch (sortBy) {
          case 'project-asc':
          case 'project-desc': {
            const aEmpty = !a.project_name;
            const bEmpty = !b.project_name;
            // Always place unassigned tasks at the bottom
            if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
            if (!aEmpty && !bEmpty) {
              result = cmpText(a.project_name!, b.project_name!);
              if (sortBy === 'project-desc') result = -result;
            }
            if (result === 0) result = cmpText(a.title, b.title);
            break;
          }
          case 'title-asc':
            result = cmpText(a.title, b.title);
            break;
          case 'title-desc':
            result = -cmpText(a.title, b.title);
            break;
          case 'hours-asc':
            result = a.actual_seconds - b.actual_seconds;
            break;
          case 'hours-desc':
            result = b.actual_seconds - a.actual_seconds;
            break;
          case 'est-asc':
            result = a.estimated_seconds - b.estimated_seconds;
            break;
          case 'est-desc':
            result = b.estimated_seconds - a.estimated_seconds;
            break;
        }
        if (result !== 0) return result;
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
        return a.created_at - b.created_at;
      });

      this.normalizeSortOrders(
        profileId,
        sectionId,
        date,
        sorted.map((r) => r.id)
      );
    });

    tx();
  }

  // ---- Stopwatch Timers (strictly Today only, single running timer across entire app) ----

  private assertTodayEditableTask(taskId: string): void {
    const today = toLocalDateString();
    const row = this.db
      .prepare(
        `SELECT te.date, s.is_active, s.is_deleted
         FROM task_entries te
         JOIN sections s ON s.id = te.section_id
         WHERE te.id = ?`
      )
      .get(taskId) as { date: string; is_active: number; is_deleted: number } | undefined;
    if (!row) throw new Error('Task entry not found.');
    if (row.is_deleted === 1 || row.is_active === 0) {
      throw new Error('Cannot time a task in an inactive or deleted section.');
    }
    if (row.date !== today) {
      throw new Error('Timer is available on Today only.');
    }
  }

  startTimer(taskId: string): ActiveTimerPill | null {
    if (!this.getSettings().timerEnabled) {
      throw new Error('Timer feature is currently hidden in Settings.');
    }
    this.assertTodayEditableTask(taskId);
    const now = Date.now();

    const tx = this.db.transaction(() => {
      // Pause any currently running timer (even in another profile)
      const running = this.db
        .prepare("SELECT task_entry_id, accumulated_ms, started_at FROM task_timers WHERE status = 'running'")
        .get() as
        | { task_entry_id: string; accumulated_ms: number; started_at: number | null }
        | undefined;

      if (running && running.task_entry_id === taskId) {
        return; // Already running
      }

      if (running) {
        const extra = running.started_at ? Math.max(0, now - running.started_at) : 0;
        this.db
          .prepare(
            "UPDATE task_timers SET status = 'paused', accumulated_ms = ?, started_at = NULL, updated_at = ? WHERE task_entry_id = ?"
          )
          .run(running.accumulated_ms + extra, now, running.task_entry_id);
      }

      const existing = this.db
        .prepare('SELECT accumulated_ms FROM task_timers WHERE task_entry_id = ?')
        .get(taskId) as { accumulated_ms: number } | undefined;

      if (existing) {
        this.db
          .prepare(
            "UPDATE task_timers SET status = 'running', started_at = ?, updated_at = ? WHERE task_entry_id = ?"
          )
          .run(now, now, taskId);
      } else {
        this.db
          .prepare(
            "INSERT INTO task_timers (task_entry_id, status, accumulated_ms, started_at, updated_at) VALUES (?, 'running', 0, ?, ?)"
          )
          .run(taskId, now, now);
      }
    });

    tx();
    return this.getActiveTimerPill();
  }

  pauseTimer(taskId: string): ActiveTimerPill | null {
    const now = Date.now();
    const row = this.db
      .prepare('SELECT status, accumulated_ms, started_at FROM task_timers WHERE task_entry_id = ?')
      .get(taskId) as
      | { status: 'running' | 'paused'; accumulated_ms: number; started_at: number | null }
      | undefined;

    if (row && row.status === 'running') {
      const extra = row.started_at ? Math.max(0, now - row.started_at) : 0;
      this.db
        .prepare(
          "UPDATE task_timers SET status = 'paused', accumulated_ms = ?, started_at = NULL, updated_at = ? WHERE task_entry_id = ?"
        )
        .run(row.accumulated_ms + extra, now, taskId);
    }

    return this.getActiveTimerPill();
  }

  stopTimer(taskId: string): ActiveTimerPill | null {
    this.db.prepare('DELETE FROM task_timers WHERE task_entry_id = ?').run(taskId);
    return this.getActiveTimerPill();
  }

  appendTimer(taskId: string): { task: TaskEntry; activeTimerPill: ActiveTimerPill | null } {
    const now = Date.now();

    const tx = this.db.transaction(() => {
      const timer = this.db
        .prepare('SELECT status, accumulated_ms, started_at FROM task_timers WHERE task_entry_id = ?')
        .get(taskId) as
        | { status: 'running' | 'paused'; accumulated_ms: number; started_at: number | null }
        | undefined;
      if (!timer) return;

      const extra = timer.status === 'running' && timer.started_at ? Math.max(0, now - timer.started_at) : 0;
      const totalMs = timer.accumulated_ms + extra;
      const addSeconds = Math.round(totalMs / 1000);

      if (addSeconds > 0) {
        this.db
          .prepare(
            'UPDATE task_entries SET actual_seconds = actual_seconds + ?, updated_at = ? WHERE id = ?'
          )
          .run(addSeconds, now, taskId);
      }

      this.db.prepare('DELETE FROM task_timers WHERE task_entry_id = ?').run(taskId);
    });

    tx();
    return {
      task: this.getTaskById(taskId),
      activeTimerPill: this.getActiveTimerPill()
    };
  }

  // ---- CSV Export ----

  buildCsv(options: CsvExportOptions): { csv: string; rowCount: number; defaultFilename: string } {
    const profile = this.db
      .prepare('SELECT id, name FROM profiles WHERE id = ?')
      .get(options.profileId) as { id: string; name: string } | undefined;
    if (!profile) throw new Error('Profile not found.');

    const settings = this.getSettings();
    const format: TimeFormat = options.alwaysDecimal ? 'decimal' : settings.timeFormat;
    const includeNotes = settings.notesEnabled;

    const { startDate, endDate } =
      options.mode === 'month'
        ? getMonthBounds(options.month)
        : { startDate: options.startDate, endDate: options.endDate };

    const clauses: string[] = ['te.profile_id = ?', 'te.date >= ?', 'te.date <= ?'];
    const params: unknown[] = [options.profileId, startDate, endDate];

    if (options.sectionIds.length > 0) {
      clauses.push(`te.section_id IN (${options.sectionIds.map(() => '?').join(',')})`);
      params.push(...options.sectionIds);
    }

    if (options.projectIds.length > 0) {
      const includeNone = options.projectIds.includes('__none__');
      const realProjectIds = options.projectIds.filter((id) => id !== '__none__');
      const projParts: string[] = [];
      if (realProjectIds.length > 0) {
        projParts.push(`te.project_id IN (${realProjectIds.map(() => '?').join(',')})`);
        params.push(...realProjectIds);
      }
      if (includeNone) {
        projParts.push('te.project_id IS NULL');
      }
      if (projParts.length > 0) {
        clauses.push(`(${projParts.join(' OR ')})`);
      }
    }

    const rows = this.db
      .prepare(
        `SELECT te.date, s.name as section_name, p.name as project_name,
                te.title, te.estimated_seconds, te.actual_seconds, te.notes
         FROM task_entries te
         JOIN sections s ON s.id = te.section_id
         LEFT JOIN projects p ON p.id = te.project_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY te.date ASC, s.sort_order ASC, te.sort_order ASC, te.created_at ASC`
      )
      .all(...params) as Array<{
      date: string;
      section_name: string;
      project_name: string | null;
      title: string;
      estimated_seconds: number;
      actual_seconds: number;
      notes: string;
    }>;

    const groupBy = options.groupBy ?? 'task';
    const safeProfile = profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profile';
    const rangeTag = options.mode === 'month' ? options.month : `${startDate}_to_${endDate}`;

    if (groupBy === 'project-daily') {
      const grouped = new Map<
        string,
        {
          date: string;
          projectName: string;
          taskCount: number;
          estimatedSeconds: number;
          actualSeconds: number;
        }
      >();

      for (const r of rows) {
        const projectName = r.project_name ?? '';
        const key = `${r.date}\0${projectName.toLowerCase()}`;
        const existing = grouped.get(key) ?? {
          date: r.date,
          projectName,
          taskCount: 0,
          estimatedSeconds: 0,
          actualSeconds: 0
        };
        existing.taskCount += 1;
        existing.estimatedSeconds += r.estimated_seconds;
        existing.actualSeconds += r.actual_seconds;
        grouped.set(key, existing);
      }

      const aggRows = Array.from(grouped.values()).sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        const aEmpty = a.projectName === '';
        const bEmpty = b.projectName === '';
        if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
        return a.projectName.localeCompare(b.projectName, undefined, {
          numeric: true,
          sensitivity: 'base'
        });
      });

      const header = [
        'Profile',
        'Date',
        'Project',
        'Task Count',
        'Estimated Hours',
        'Actual Hours'
      ];
      const lines = [header.map(csvEscape).join(',')];

      for (const g of aggRows) {
        const cols = [
          profile.name,
          g.date,
          g.projectName,
          String(g.taskCount),
          formatDuration(g.estimatedSeconds, format),
          formatDuration(g.actualSeconds, format)
        ];
        lines.push(cols.map(csvEscape).join(','));
      }

      return {
        csv: '\uFEFF' + lines.join('\r\n'),
        rowCount: aggRows.length,
        defaultFilename: `ptt-${safeProfile}-${rangeTag}-project-daily.csv`
      };
    }

    const header = [
      'Profile',
      'Date',
      'Section',
      'Project',
      'Task Title',
      'Estimated Hours',
      'Actual Hours'
    ];
    if (includeNotes) header.push('Notes');

    const lines = [header.map(csvEscape).join(',')];

    for (const r of rows) {
      const cols = [
        profile.name,
        r.date,
        r.section_name,
        r.project_name ?? '',
        r.title,
        formatDuration(r.estimated_seconds, format),
        formatDuration(r.actual_seconds, format)
      ];
      if (includeNotes) cols.push(r.notes ?? '');
      lines.push(cols.map(csvEscape).join(','));
    }

    const defaultFilename = `ptt-${safeProfile}-${rangeTag}.csv`;

    return {
      csv: '\uFEFF' + lines.join('\r\n'), // UTF-8 BOM for clean Excel import
      rowCount: rows.length,
      defaultFilename
    };
  }

  // ---- Reports / Dashboard ----

  private buildFilterClauses(
    profileId: string,
    startDate: string,
    endDate: string,
    sectionIds: string[],
    projectIds: string[]
  ): { where: string; params: unknown[] } {
    const clauses: string[] = ['te.profile_id = ?', 'te.date >= ?', 'te.date <= ?'];
    const params: unknown[] = [profileId, startDate, endDate];

    if (sectionIds.length > 0) {
      clauses.push(`te.section_id IN (${sectionIds.map(() => '?').join(',')})`);
      params.push(...sectionIds);
    }

    if (projectIds.length > 0) {
      const includeNone = projectIds.includes('__none__');
      const realProjectIds = projectIds.filter((id) => id !== '__none__');
      const projParts: string[] = [];
      if (realProjectIds.length > 0) {
        projParts.push(`te.project_id IN (${realProjectIds.map(() => '?').join(',')})`);
        params.push(...realProjectIds);
      }
      if (includeNone) {
        projParts.push('te.project_id IS NULL');
      }
      if (projParts.length > 0) {
        clauses.push(`(${projParts.join(' OR ')})`);
      }
    }

    return { where: clauses.join(' AND '), params };
  }

  getReportData(options: ReportQueryOptions): ReportData {
    const { profileId, sectionIds, projectIds } = options;
    const startDate = options.startDate <= options.endDate ? options.startDate : options.endDate;
    const endDate = options.startDate <= options.endDate ? options.endDate : options.startDate;

    const allDays = dateRange(startDate, endDate);
    const totalDays = Math.max(1, allDays.length);

    // Equal-length previous period for delta comparison
    const prevEnd = addDays(startDate, -1);
    const prevStart = addDays(prevEnd, -(totalDays - 1));

    const { where, params } = this.buildFilterClauses(
      profileId,
      startDate,
      endDate,
      sectionIds,
      projectIds
    );

    const taskRows = this.db
      .prepare(
        `SELECT te.id, te.date, te.title, te.estimated_seconds, te.actual_seconds,
                te.project_id, p.name as project_name, p.color as project_color, p.is_active as project_is_active,
                te.section_id, s.name as section_name, s.color as section_color,
                s.is_active as section_is_active, s.is_deleted as section_is_deleted, s.sort_order as section_sort
         FROM task_entries te
         JOIN sections s ON s.id = te.section_id
         LEFT JOIN projects p ON p.id = te.project_id
         WHERE ${where}
         ORDER BY te.date DESC, te.actual_seconds DESC, te.created_at DESC`
      )
      .all(...params) as Array<{
      id: string;
      date: string;
      title: string;
      estimated_seconds: number;
      actual_seconds: number;
      project_id: string | null;
      project_name: string | null;
      project_color: string | null;
      project_is_active: number | null;
      section_id: string;
      section_name: string;
      section_color: string;
      section_is_active: number;
      section_is_deleted: number;
      section_sort: number;
    }>;

    // Previous period total
    const prevFilter = this.buildFilterClauses(
      profileId,
      prevStart,
      prevEnd,
      sectionIds,
      projectIds
    );
    const prevRow = this.db
      .prepare(`SELECT COALESCE(SUM(te.actual_seconds), 0) as total FROM task_entries te WHERE ${prevFilter.where}`)
      .get(...prevFilter.params) as { total: number };
    const prevPeriodActualSeconds = prevRow.total;

    // Heatmap covers last 112 days (16 full weeks ending on today or endDate, whichever is later)
    const today = toLocalDateString();
    const heatEnd = endDate > today ? endDate : today;
    const heatStart = addDays(heatEnd, -111);
    const heatFilter = this.buildFilterClauses(
      profileId,
      heatStart,
      heatEnd,
      sectionIds,
      projectIds
    );
    const heatRows = this.db
      .prepare(
        `SELECT te.date, COALESCE(SUM(te.actual_seconds), 0) as total_seconds, COUNT(*) as task_count
         FROM task_entries te
         WHERE ${heatFilter.where}
         GROUP BY te.date`
      )
      .all(...heatFilter.params) as Array<{
      date: string;
      total_seconds: number;
      task_count: number;
    }>;
    const heatMapByDate = new Map(heatRows.map((r) => [r.date, r]));
    const heatmap: ReportHeatmapPoint[] = dateRange(heatStart, heatEnd).map((d) => {
      const hit = heatMapByDate.get(d);
      return {
        date: d,
        totalSeconds: hit?.total_seconds ?? 0,
        taskCount: hit?.task_count ?? 0
      };
    });

    const UNASSIGNED_COLOR = '#94a3b8';

    let totalActualSeconds = 0;
    let totalEstimatedSeconds = 0;

    const projectAgg = new Map<string, ReportProjectBreakdown>();
    const sectionAgg = new Map<string, ReportSectionBreakdown & { sortOrder: number }>();
    const dailyMap = new Map<
      string,
      {
        totalSeconds: number;
        estimatedSeconds: number;
        taskCount: number;
        byProject: Map<string, { projectId: string | null; name: string; color: string; seconds: number }>;
      }
    >();

    const tasks: ReportTaskRow[] = [];

    for (const r of taskRows) {
      totalActualSeconds += r.actual_seconds;
      totalEstimatedSeconds += r.estimated_seconds;

      const pKey = r.project_id ?? '__none__';
      const pName = r.project_name ?? 'Unassigned';
      const pColor = r.project_id
        ? normalizeHexColor(r.project_color, DEFAULT_TODO_COLOR)
        : UNASSIGNED_COLOR;
      const sColor = normalizeHexColor(
        r.section_color,
        pickDefaultSectionColor(r.section_name, r.section_sort)
      );

      const pBucket = projectAgg.get(pKey) ?? {
        projectId: r.project_id,
        name: pName,
        color: pColor,
        isActive: r.project_id ? r.project_is_active === 1 : true,
        actualSeconds: 0,
        estimatedSeconds: 0,
        taskCount: 0,
        sharePercent: 0
      };
      pBucket.actualSeconds += r.actual_seconds;
      pBucket.estimatedSeconds += r.estimated_seconds;
      pBucket.taskCount += 1;
      projectAgg.set(pKey, pBucket);

      const sBucket = sectionAgg.get(r.section_id) ?? {
        sectionId: r.section_id,
        name: r.section_name,
        color: sColor,
        isActive: r.section_is_active === 1,
        isDeleted: r.section_is_deleted === 1,
        actualSeconds: 0,
        estimatedSeconds: 0,
        taskCount: 0,
        sharePercent: 0,
        sortOrder: r.section_sort
      };
      sBucket.actualSeconds += r.actual_seconds;
      sBucket.estimatedSeconds += r.estimated_seconds;
      sBucket.taskCount += 1;
      sectionAgg.set(r.section_id, sBucket);

      let dBucket = dailyMap.get(r.date);
      if (!dBucket) {
        dBucket = { totalSeconds: 0, estimatedSeconds: 0, taskCount: 0, byProject: new Map() };
        dailyMap.set(r.date, dBucket);
      }
      dBucket.totalSeconds += r.actual_seconds;
      dBucket.estimatedSeconds += r.estimated_seconds;
      dBucket.taskCount += 1;
      if (r.actual_seconds > 0) {
        const dp = dBucket.byProject.get(pKey) ?? {
          projectId: r.project_id,
          name: pName,
          color: pColor,
          seconds: 0
        };
        dp.seconds += r.actual_seconds;
        dBucket.byProject.set(pKey, dp);
      }

      tasks.push({
        id: r.id,
        date: r.date,
        title: r.title,
        projectId: r.project_id,
        projectName: pName,
        projectColor: pColor,
        sectionId: r.section_id,
        sectionName: r.section_name,
        sectionColor: sColor,
        estimatedSeconds: r.estimated_seconds,
        actualSeconds: r.actual_seconds
      });
    }

    const byProject = Array.from(projectAgg.values())
      .map((p) => ({
        ...p,
        sharePercent: totalActualSeconds > 0 ? (p.actualSeconds / totalActualSeconds) * 100 : 0
      }))
      .sort((a, b) => b.actualSeconds - a.actualSeconds || b.taskCount - a.taskCount);

    const bySection = Array.from(sectionAgg.values())
      .sort((a, b) => b.actualSeconds - a.actualSeconds || a.sortOrder - b.sortOrder)
      .map(({ sortOrder: _s, ...rest }) => ({
        ...rest,
        sharePercent: totalActualSeconds > 0 ? (rest.actualSeconds / totalActualSeconds) * 100 : 0
      }));

    // Daily points & streak / busiest day / weekday breakdown
    const weekdayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weekdayTotals = Array.from({ length: 7 }, (_, i) => ({
      dayIndex: i,
      label: weekdayNames[i],
      totalSeconds: 0,
      activeDays: 0,
      occurrences: 0
    }));

    let activeDays = 0;
    let longestStreakDays = 0;
    let currentStreak = 0;
    let busiestDay: { date: string; seconds: number } | null = null;

    const daily: ReportDailyPoint[] = allDays.map((d) => {
      const bucket = dailyMap.get(d);
      const seconds = bucket?.totalSeconds ?? 0;
      const estimatedSeconds = bucket?.estimatedSeconds ?? 0;
      const taskCount = bucket?.taskCount ?? 0;

      // JS getDay(): 0=Sun..6=Sat -> convert to 0=Mon..6=Sun
      const jsDay = parseLocalDate(d).getDay();
      const monIndex = (jsDay + 6) % 7;
      weekdayTotals[monIndex].occurrences += 1;
      weekdayTotals[monIndex].totalSeconds += seconds;

      if (seconds > 0) {
        activeDays += 1;
        weekdayTotals[monIndex].activeDays += 1;
        currentStreak += 1;
        if (currentStreak > longestStreakDays) longestStreakDays = currentStreak;
        if (!busiestDay || seconds > busiestDay.seconds) {
          busiestDay = { date: d, seconds };
        }
      } else {
        currentStreak = 0;
      }

      const byProjectArr = bucket
        ? Array.from(bucket.byProject.values()).sort((a, b) => b.seconds - a.seconds)
        : [];

      return { date: d, totalSeconds: seconds, estimatedSeconds, taskCount, byProject: byProjectArr };
    });

    const weekdays: ReportWeekdayPoint[] = weekdayTotals.map((w) => ({
      dayIndex: w.dayIndex,
      label: w.label,
      totalSeconds: w.totalSeconds,
      avgSeconds: w.occurrences > 0 ? Math.round(w.totalSeconds / w.occurrences) : 0,
      activeDays: w.activeDays
    }));

    const topProject = byProject.find((p) => p.actualSeconds > 0) ?? byProject[0] ?? null;

    return {
      startDate,
      endDate,
      totalDays,
      activeDays,
      totalActualSeconds,
      totalEstimatedSeconds,
      prevPeriodActualSeconds,
      taskCount: tasks.length,
      avgPerActiveDaySeconds: activeDays > 0 ? Math.round(totalActualSeconds / activeDays) : 0,
      avgPerCalendarDaySeconds: Math.round(totalActualSeconds / totalDays),
      longestStreakDays,
      busiestDay,
      topProject,
      byProject,
      bySection,
      daily,
      weekdays,
      heatmap,
      tasks,
      availableSections: this.getAllSectionsForExport(profileId)
    };
  }
}
