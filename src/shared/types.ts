export type ThemeSetting = 'light' | 'dark' | 'system';
export type TimeFormat = 'hhmm' | 'decimal';
export type TimerStatus = 'running' | 'paused';
export type TaskSortBy =
  | 'project-asc'
  | 'project-desc'
  | 'title-asc'
  | 'title-desc'
  | 'hours-asc'
  | 'hours-desc'
  | 'est-asc'
  | 'est-desc';

export interface AppSettings {
  theme: ThemeSetting;
  timeFormat: TimeFormat;
  notesEnabled: boolean;
  timerEnabled: boolean;
  lastProfileId: string | null;
}

export interface Profile {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface Section {
  id: string;
  profileId: string;
  name: string;
  isActive: boolean;
  isDeleted: boolean;
  startFreshDaily: boolean;
  showEstimate: boolean;
  color: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  id: string;
  profileId: string;
  name: string;
  color: string;
  isActive: boolean;
  createdAt: number;
}

export interface TaskTimerState {
  taskEntryId: string;
  status: TimerStatus;
  accumulatedMs: number;
  startedAt: number | null;
}

export interface ActiveTimerPill {
  taskEntryId: string;
  profileId: string;
  profileName: string;
  date: string;
  sectionName: string;
  title: string;
  status: TimerStatus;
  accumulatedMs: number;
  startedAt: number | null;
}

export interface TaskEntry {
  id: string;
  profileId: string;
  sectionId: string;
  date: string;
  title: string;
  projectId: string | null;
  projectName: string | null;
  projectColor: string | null;
  projectIsActive: boolean | null;
  estimatedSeconds: number;
  actualSeconds: number;
  notes: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
  timer: TaskTimerState | null;
}

export interface DayBoardSection {
  section: Section;
  readOnly: boolean;
  tasks: TaskEntry[];
  totalSeconds: number;
}

export interface DayBoard {
  date: string;
  sections: DayBoardSection[];
}

export interface WorkspaceBootstrap {
  today: string;
  settings: AppSettings;
  profiles: Profile[];
  activeProfileId: string | null;
  sections: Section[];
  projects: Project[];
  days: DayBoard[];
  activeTimerPill: ActiveTimerPill | null;
  rolloverNotices: string[];
  backupsDir: string;
}

export interface WorkspaceRefreshPayload {
  today: string;
  sections: Section[];
  projects: Project[];
  days: DayBoard[];
  activeTimerPill: ActiveTimerPill | null;
  rolloverNotices: string[];
}

export interface CreateTaskInput {
  id?: string;
  profileId: string;
  sectionId: string;
  date: string;
  title: string;
  projectId?: string | null;
  estimatedSeconds?: number;
  actualSeconds?: number;
  notes?: string;
}

export interface UpdateTaskInput {
  id: string;
  title?: string;
  projectId?: string | null;
  estimatedSeconds?: number;
  actualSeconds?: number;
  notes?: string;
}

export interface MoveOrCopyTaskInput {
  taskId: string;
  targetSectionId: string;
  targetDate: string;
  targetIndex: number;
}

export interface CsvExportOptions {
  profileId: string;
  mode: 'month' | 'range';
  month: string; // YYYY-MM
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  projectIds: string[]; // empty = all; '__none__' = unassigned
  sectionIds: string[]; // empty = all
  alwaysDecimal: boolean;
}

export interface CsvExportResult {
  canceled: boolean;
  filePath?: string;
  rowCount?: number;
}

export interface PttApi {
  bootstrap: () => Promise<WorkspaceBootstrap>;
  switchProfile: (profileId: string, dates: string[]) => Promise<WorkspaceRefreshPayload>;
  loadDays: (profileId: string, dates: string[]) => Promise<DayBoard[]>;
  checkRollover: (profileId: string | null, dates: string[]) => Promise<{
    rolledOver: boolean;
    today: string;
    notices: string[];
    workspace: WorkspaceRefreshPayload | null;
  }>;

  // Settings
  updateSettings: (
    partial: Partial<Pick<AppSettings, 'theme' | 'timeFormat' | 'notesEnabled' | 'timerEnabled'>>
  ) => Promise<AppSettings>;
  openBackupsFolder: () => Promise<void>;

  // Profiles
  createProfile: (name: string) => Promise<WorkspaceBootstrap>;
  renameProfile: (id: string, name: string) => Promise<Profile>;
  deleteProfile: (id: string) => Promise<WorkspaceBootstrap>;

  // Sections
  createSection: (
    profileId: string,
    name: string,
    startFreshDaily: boolean,
    color?: string,
    showEstimate?: boolean
  ) => Promise<Section>;
  updateSection: (
    id: string,
    patch: Partial<Pick<Section, 'name' | 'isActive' | 'startFreshDaily' | 'showEstimate' | 'color'>>
  ) => Promise<Section>;
  reorderSections: (profileId: string, orderedIds: string[]) => Promise<Section[]>;
  deleteSection: (id: string) => Promise<void>;

  // Projects
  createProject: (profileId: string, name: string, color?: string) => Promise<Project>;
  updateProject: (
    id: string,
    patch: Partial<Pick<Project, 'name' | 'isActive' | 'color'>>
  ) => Promise<Project>;

  // Tasks
  createTask: (input: CreateTaskInput) => Promise<TaskEntry>;
  updateTask: (input: UpdateTaskInput) => Promise<TaskEntry>;
  deleteTask: (id: string) => Promise<void>;
  moveTask: (input: MoveOrCopyTaskInput) => Promise<{ stoppedTimer: boolean }>;
  copyTask: (input: MoveOrCopyTaskInput) => Promise<TaskEntry>;
  sortTasksInSection: (
    profileId: string,
    sectionId: string,
    date: string,
    sortBy: TaskSortBy
  ) => Promise<void>;

  // Timers (Today only)
  startTimer: (taskId: string) => Promise<ActiveTimerPill | null>;
  pauseTimer: (taskId: string) => Promise<ActiveTimerPill | null>;
  stopTimer: (taskId: string) => Promise<ActiveTimerPill | null>;
  appendTimer: (taskId: string) => Promise<{ task: TaskEntry; activeTimerPill: ActiveTimerPill | null }>;

  // CSV Export
  getExportSections: (profileId: string) => Promise<Section[]>;
  exportCsv: (options: CsvExportOptions) => Promise<CsvExportResult>;
}

declare global {
  interface Window {
    ptt: PttApi;
  }
}
