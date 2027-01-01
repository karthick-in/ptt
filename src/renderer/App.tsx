import React, { useCallback, useEffect, useRef, useState } from 'react';
import { addDays, dateRange } from '../shared/dates';
import type {
  ActiveTimerPill,
  AppSettings,
  DayBoard,
  Profile,
  Project,
  Section,
  TaskEntry,
  TaskSortBy,
  WorkspaceBootstrap
} from '../shared/types';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ContextMenu } from './components/ContextMenu';
import { DailyWorkspace } from './components/DailyWorkspace';
import { EmptyProfileState } from './components/EmptyProfileState';
import { ExportCsvModal } from './components/ExportCsvModal';
import { CloseIcon } from './components/Icons';
import { ReportsView } from './components/ReportsView';
import type { NewTaskDraft } from './components/SectionBlock';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TopBar } from './components/TopBar';
import type { DragMode } from './components/TaskRow';

interface Toast {
  id: number;
  message: string;
  isError?: boolean;
}

type ConfirmAction =
  | { type: 'delete-profile'; profile: Profile }
  | { type: 'delete-section'; section: Section }
  | { type: 'delete-task'; task: TaskEntry };

export const App: React.FC = () => {
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState('');
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'light',
    timeFormat: 'hhmm',
    notesEnabled: false,
    timerEnabled: true,
    lastProfileId: null
  });
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [days, setDays] = useState<DayBoard[]>([]);
  const [activeTimerPill, setActiveTimerPill] = useState<ActiveTimerPill | null>(null);
  const [backupsDir, setBackupsDir] = useState('');
  const [appVersion, setAppVersion] = useState('');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadingTomorrow, setLoadingTomorrow] = useState(false);
  const [autoFocusTaskId, setAutoFocusTaskId] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [activeView, setActiveView] = useState<'board' | 'reports'>('board');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; task: TaskEntry } | null>(
    null
  );
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toastSeq = useRef(1);
  const pendingCreatesRef = useRef<Map<string, Promise<unknown>>>(new Map());
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const dayRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const daysRef = useRef<DayBoard[]>([]);
  const activeProfileIdRef = useRef<string | null>(null);

  daysRef.current = days;
  activeProfileIdRef.current = activeProfileId;

  const pushToast = useCallback((message: string, isError = false) => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, message, isError }]);
    if (!isError) {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    }
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyBootstrap = useCallback(
    (data: WorkspaceBootstrap) => {
      setToday(data.today);
      setSettings(data.settings);
      setProfiles(data.profiles);
      setActiveProfileId(data.activeProfileId);
      setSections(data.sections);
      setProjects(data.projects);
      setDays(data.days);
      setActiveTimerPill(data.activeTimerPill);
      setBackupsDir(data.backupsDir);
      setAppVersion(data.appVersion);
      for (const n of data.rolloverNotices) {
        pushToast(n);
      }
    },
    [pushToast]
  );

  // Apply theme to document root
  useEffect(() => {
    const apply = () => {
      if (settings.theme === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
      } else {
        document.documentElement.setAttribute('data-theme', settings.theme);
      }
    };
    apply();
    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [settings.theme]);

  // Initial load
  useEffect(() => {
    void window.ptt
      .bootstrap()
      .then((data) => {
        applyBootstrap(data);
        setLoaded(true);
      })
      .catch((err) => {
        pushToast(err instanceof Error ? err.message : 'Failed to load workspace.', true);
        setLoaded(true);
      });
  }, [applyBootstrap, pushToast]);

  // Scroll to Today whenever profile loads initially
  const jumpToDate = useCallback((dateStr: string) => {
    const container = scrollContainerRef.current;
    const col = dayRefs.current.get(dateStr);
    if (!container || !col) return;
    const targetLeft = col.offsetLeft - Math.max(0, (container.clientWidth - col.clientWidth) / 2);
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, []);

  const jumpToToday = useCallback(() => {
    if (today) jumpToDate(today);
  }, [today, jumpToDate]);

  // Keyboard shortcut Ctrl+T -> Today
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        jumpToToday();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jumpToToday]);

  // Periodic midnight rollover check
  useEffect(() => {
    const id = window.setInterval(() => {
      const currentDates = daysRef.current.map((d) => d.date);
      void window.ptt
        .checkRollover(activeProfileIdRef.current, currentDates)
        .then((res) => {
          if (res.rolledOver) {
            setToday(res.today);
            if (res.workspace) {
              setSections(res.workspace.sections);
              setProjects(res.workspace.projects);
              setDays(res.workspace.days);
              setActiveTimerPill(res.workspace.activeTimerPill);
            }
            for (const n of res.notices) {
              pushToast(n);
            }
          }
        })
        .catch(() => {
          // Ignore transient check failure
        });
    }, 15000);
    return () => window.clearInterval(id);
  }, [pushToast]);

  const reloadCurrentDays = useCallback(
    async (profileId: string | null = activeProfileIdRef.current, overrideDates?: string[]) => {
      if (!profileId) return;
      const dates = overrideDates ?? daysRef.current.map((d) => d.date);
      if (dates.length === 0) return;
      const nextDays = await window.ptt.loadDays(profileId, dates);
      setDays(nextDays);
    },
    []
  );

  const handleLoadOlderDays = useCallback(async () => {
    if (!activeProfileId || days.length === 0 || loadingOlder) return;
    setLoadingOlder(true);
    const container = scrollContainerRef.current;
    const prevScrollWidth = container?.scrollWidth ?? 0;
    const prevScrollLeft = container?.scrollLeft ?? 0;

    try {
      const earliest = days[0].date;
      const olderDates = dateRange(addDays(earliest, -3), addDays(earliest, -1));
      const olderBoards = await window.ptt.loadDays(activeProfileId, olderDates);
      setDays((prev) => [...olderBoards, ...prev]);

      // Preserve horizontal viewport position after prepending older columns
      requestAnimationFrame(() => {
        if (container) {
          const addedWidth = container.scrollWidth - prevScrollWidth;
          container.scrollLeft = prevScrollLeft + addedWidth;
        }
      });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load earlier days.', true);
    } finally {
      setLoadingOlder(false);
    }
  }, [activeProfileId, days, loadingOlder, pushToast]);

  const handleToggleTomorrow = useCallback(async () => {
    if (!activeProfileId || !today || loadingTomorrow) return;
    const tomorrow = addDays(today, 1);
    const showingTomorrow = days.some((d) => d.date === tomorrow);

    if (showingTomorrow) {
      setDays((prev) => prev.filter((d) => d.date !== tomorrow));
      requestAnimationFrame(() => jumpToDate(today));
      return;
    }

    setLoadingTomorrow(true);
    try {
      const boards = await window.ptt.loadDays(activeProfileId, [tomorrow]);
      setDays((prev) => {
        if (prev.some((d) => d.date === tomorrow)) return prev;
        return [...prev, ...boards];
      });
      requestAnimationFrame(() => jumpToDate(tomorrow));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load Tomorrow.', true);
    } finally {
      setLoadingTomorrow(false);
    }
  }, [activeProfileId, today, days, loadingTomorrow, jumpToDate, pushToast]);

  // ---- Profiles ----

  const handleSwitchProfile = useCallback(
    async (profileId: string) => {
      try {
        const defaultDates = today ? [addDays(today, -1), today] : [];
        const res = await window.ptt.switchProfile(profileId, defaultDates);
        setToday(res.today);
        setActiveProfileId(profileId);
        setSections(res.sections);
        setProjects(res.projects);
        setDays(res.days);
        setActiveTimerPill(res.activeTimerPill);
        for (const n of res.rolloverNotices) pushToast(n);
        requestAnimationFrame(() => jumpToDate(res.today));
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to switch profile.', true);
      }
    },
    [today, pushToast, jumpToDate]
  );

  const handleCreateProfile = useCallback(
    async (name: string) => {
      try {
        const data = await window.ptt.createProfile(name);
        applyBootstrap(data);
        requestAnimationFrame(() => jumpToDate(data.today));
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to create profile.', true);
      }
    },
    [applyBootstrap, pushToast, jumpToDate]
  );

  const handleRenameProfile = useCallback(
    async (id: string, name: string) => {
      try {
        const updated = await window.ptt.renameProfile(id, name);
        setProfiles((prev) => prev.map((p) => (p.id === id ? updated : p)));
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to rename profile.', true);
      }
    },
    [pushToast]
  );

  const handleDeleteProfileConfirmed = useCallback(
    async (profile: Profile) => {
      try {
        const data = await window.ptt.deleteProfile(profile.id);
        applyBootstrap(data);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to delete profile.', true);
      }
    },
    [applyBootstrap, pushToast]
  );

  // ---- Settings ----

  const handleUpdateSettings = useCallback(
    async (
      partial: Partial<Pick<AppSettings, 'theme' | 'timeFormat' | 'notesEnabled' | 'timerEnabled'>>
    ) => {
      try {
        const next = await window.ptt.updateSettings(partial);
        setSettings(next);
        if (partial.timerEnabled === false) {
          setActiveTimerPill(null);
          await reloadCurrentDays(activeProfileIdRef.current);
        }
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to save settings.', true);
      }
    },
    [pushToast, reloadCurrentDays]
  );

  // ---- Sections ----

  const handleCreateSection = useCallback(
    async (name: string, startFreshDaily: boolean, color: string, showEstimate: boolean) => {
      if (!activeProfileId) return;
      try {
        const created = await window.ptt.createSection(
          activeProfileId,
          name,
          startFreshDaily,
          color,
          showEstimate
        );
        setSections((prev) => [...prev, created]);
        await reloadCurrentDays(activeProfileId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to create section.', true);
      }
    },
    [activeProfileId, reloadCurrentDays, pushToast]
  );

  const handleUpdateSection = useCallback(
    async (
      id: string,
      patch: Partial<Pick<Section, 'name' | 'isActive' | 'startFreshDaily' | 'showEstimate' | 'color'>>
    ) => {
      try {
        const updated = await window.ptt.updateSection(id, patch);
        setSections((prev) => prev.map((s) => (s.id === id ? updated : s)));
        const pill = await window.ptt.switchProfile(
          activeProfileId!,
          daysRef.current.map((d) => d.date)
        );
        setDays(pill.days);
        setActiveTimerPill(pill.activeTimerPill);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to update section.', true);
      }
    },
    [activeProfileId, pushToast]
  );

  const handleReorderSections = useCallback(
    async (orderedIds: string[]) => {
      if (!activeProfileId) return;
      try {
        const next = await window.ptt.reorderSections(activeProfileId, orderedIds);
        setSections(next);
        await reloadCurrentDays(activeProfileId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to reorder sections.', true);
      }
    },
    [activeProfileId, reloadCurrentDays, pushToast]
  );

  const handleDeleteSectionConfirmed = useCallback(
    async (section: Section) => {
      if (!activeProfileId) return;
      try {
        await window.ptt.deleteSection(section.id);
        setSections((prev) => prev.filter((s) => s.id !== section.id));
        const res = await window.ptt.switchProfile(
          activeProfileId,
          daysRef.current.map((d) => d.date)
        );
        setDays(res.days);
        setActiveTimerPill(res.activeTimerPill);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to delete section.', true);
      }
    },
    [activeProfileId, pushToast]
  );

  // ---- Projects ----

  const handleCreateProject = useCallback(
    async (name: string): Promise<Project> => {
      if (!activeProfileId) throw new Error('No active profile.');
      const created = await window.ptt.createProject(activeProfileId, name);
      setProjects((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      return created;
    },
    [activeProfileId]
  );

  const handleUpdateProject = useCallback(
    async (id: string, patch: Partial<Pick<Project, 'name' | 'isActive' | 'color'>>) => {
      try {
        const updated = await window.ptt.updateProject(id, patch);
        setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
        await reloadCurrentDays(activeProfileId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to update project.', true);
      }
    },
    [activeProfileId, reloadCurrentDays, pushToast]
  );

  // ---- Tasks ----

  const waitPendingCreate = useCallback(async (taskId: string) => {
    const pending = pendingCreatesRef.current.get(taskId);
    if (pending) {
      try {
        await pending;
      } catch {
        // Error already surfaced via toast
      }
    }
  }, []);

  const handleInstantCreateTask = useCallback(
    (draft: NewTaskDraft) => {
      if (!activeProfileId) return;
      const id = crypto.randomUUID();
      const now = Date.now();
      const proj = draft.projectId
        ? projects.find((p) => p.id === draft.projectId) ?? null
        : null;

      const optimistic: TaskEntry = {
        id,
        profileId: activeProfileId,
        sectionId: draft.sectionId,
        date: draft.date,
        title: draft.title,
        projectId: draft.projectId,
        projectName: proj?.name ?? null,
        projectColor: proj?.color ?? null,
        projectIsActive: proj?.isActive ?? null,
        estimatedSeconds: draft.estimatedSeconds,
        actualSeconds: draft.actualSeconds,
        notes: '',
        sortOrder: 999999,
        createdAt: now,
        updatedAt: now,
        timer: null
      };

      setAutoFocusTaskId(id);
      setDays((prev) =>
        prev.map((d) => {
          if (d.date !== draft.date) return d;
          return {
            ...d,
            sections: d.sections.map((bs) => {
              if (bs.section.id !== draft.sectionId) return bs;
              const nextTasks = [...bs.tasks, optimistic];
              return {
                ...bs,
                tasks: nextTasks,
                totalSeconds: nextTasks.reduce((s, t) => s + t.actualSeconds, 0)
              };
            })
          };
        })
      );

      const createPromise = window.ptt
        .createTask({
          id,
          profileId: activeProfileId,
          sectionId: draft.sectionId,
          date: draft.date,
          title: draft.title.trim() || draft.title,
          projectId: draft.projectId,
          actualSeconds: draft.actualSeconds,
          estimatedSeconds: draft.estimatedSeconds
        })
        .catch((err) => {
          pushToast(err instanceof Error ? err.message : 'Failed to add task.', true);
          void reloadCurrentDays(activeProfileId);
        })
        .finally(() => {
          pendingCreatesRef.current.delete(id);
        });

      pendingCreatesRef.current.set(id, createPromise);
    },
    [activeProfileId, projects, pushToast, reloadCurrentDays]
  );

  const handleLiveTitleSave = useCallback(
    (taskId: string, title: string) => {
      setDays((prev) =>
        prev.map((d) => ({
          ...d,
          sections: d.sections.map((bs) => ({
            ...bs,
            tasks: bs.tasks.map((t) => (t.id === taskId ? { ...t, title } : t))
          }))
        }))
      );
      if (activeTimerPill?.taskEntryId === taskId) {
        setActiveTimerPill((prev) => (prev ? { ...prev, title } : null));
      }
      void waitPendingCreate(taskId).then(() =>
        window.ptt.updateTask({ id: taskId, title }).catch((err) => {
          pushToast(err instanceof Error ? err.message : 'Failed to save task title.', true);
        })
      );
    },
    [activeTimerPill, waitPendingCreate, pushToast]
  );

  const handleDeleteEmptyTask = useCallback(
    async (taskId: string) => {
      setDays((prev) =>
        prev.map((d) => ({
          ...d,
          sections: d.sections.map((bs) => {
            if (!bs.tasks.some((t) => t.id === taskId)) return bs;
            const nextTasks = bs.tasks.filter((t) => t.id !== taskId);
            return {
              ...bs,
              tasks: nextTasks,
              totalSeconds: nextTasks.reduce((s, t) => s + t.actualSeconds, 0)
            };
          })
        }))
      );
      await waitPendingCreate(taskId);
      try {
        await window.ptt.deleteTask(taskId);
      } catch {
        await reloadCurrentDays(activeProfileId);
      }
    },
    [activeProfileId, waitPendingCreate, reloadCurrentDays]
  );

  const handleUpdateTask = useCallback(
    async (patch: {
      id: string;
      title?: string;
      projectId?: string | null;
      estimatedSeconds?: number;
      actualSeconds?: number;
      notes?: string;
    }) => {
      try {
        await waitPendingCreate(patch.id);
        await window.ptt.updateTask(patch);
        await reloadCurrentDays(activeProfileId);
        // Update pill title if the active timer task was renamed
        if (patch.title && activeTimerPill?.taskEntryId === patch.id) {
          setActiveTimerPill((prev) => (prev ? { ...prev, title: patch.title! } : null));
        }
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to update task.', true);
      }
    },
    [activeProfileId, activeTimerPill, waitPendingCreate, reloadCurrentDays, pushToast]
  );

  const handleDeleteTaskConfirmed = useCallback(
    async (task: TaskEntry) => {
      try {
        await window.ptt.deleteTask(task.id);
        await reloadCurrentDays(activeProfileId);
        if (activeTimerPill?.taskEntryId === task.id) {
          const res = await window.ptt.switchProfile(
            activeProfileId!,
            daysRef.current.map((d) => d.date)
          );
          setActiveTimerPill(res.activeTimerPill);
        }
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to delete task.', true);
      }
    },
    [activeProfileId, activeTimerPill, reloadCurrentDays, pushToast]
  );

  const handleMoveOrCopy = useCallback(
    async (
      taskId: string,
      mode: DragMode,
      targetDate: string,
      targetSectionId: string,
      targetIndex: number
    ) => {
      try {
        await waitPendingCreate(taskId);
        if (mode === 'move') {
          const res = await window.ptt.moveTask({
            taskId,
            targetDate,
            targetSectionId,
            targetIndex
          });
          if (res.stoppedTimer) {
            pushToast('Timer stopped because the task was moved off Today.');
            setActiveTimerPill((prev) => (prev?.taskEntryId === taskId ? null : prev));
          }
        } else {
          await window.ptt.copyTask({
            taskId,
            targetDate,
            targetSectionId,
            targetIndex
          });
        }
        await reloadCurrentDays(activeProfileId);
        // Refresh pill in case section name changed or timer stopped
        if (activeProfileId && activeTimerPill?.taskEntryId === taskId) {
          const refreshed = await window.ptt.switchProfile(
            activeProfileId,
            daysRef.current.map((d) => d.date)
          );
          setActiveTimerPill(refreshed.activeTimerPill);
        }
      } catch (err) {
        pushToast(err instanceof Error ? err.message : `Failed to ${mode} task.`, true);
      }
    },
    [activeProfileId, activeTimerPill, waitPendingCreate, reloadCurrentDays, pushToast]
  );

  const handleSortSection = useCallback(
    async (date: string, sectionId: string, sortBy: TaskSortBy) => {
      if (!activeProfileId) return;
      try {
        if (pendingCreatesRef.current.size > 0) {
          await Promise.allSettled(Array.from(pendingCreatesRef.current.values()));
        }
        await window.ptt.sortTasksInSection(activeProfileId, sectionId, date, sortBy);
        await reloadCurrentDays(activeProfileId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to sort tasks.', true);
      }
    },
    [activeProfileId, reloadCurrentDays, pushToast]
  );

  // ---- Timers ----

  const handleStartTimer = useCallback(
    async (taskId: string) => {
      try {
        const pill = await window.ptt.startTimer(taskId);
        setActiveTimerPill(pill);
        await reloadCurrentDays(activeProfileId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to start timer.', true);
      }
    },
    [activeProfileId, reloadCurrentDays, pushToast]
  );

  const handlePauseTimer = useCallback(
    async (taskId: string) => {
      try {
        const pill = await window.ptt.pauseTimer(taskId);
        setActiveTimerPill(pill);
        await reloadCurrentDays(activeProfileId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to pause timer.', true);
      }
    },
    [activeProfileId, reloadCurrentDays, pushToast]
  );

  const handleStopTimer = useCallback(
    async (taskId: string) => {
      try {
        const pill = await window.ptt.stopTimer(taskId);
        setActiveTimerPill(pill);
        await reloadCurrentDays(activeProfileId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to stop timer.', true);
      }
    },
    [activeProfileId, reloadCurrentDays, pushToast]
  );

  const handleAppendTimer = useCallback(
    async (taskId: string) => {
      try {
        const res = await window.ptt.appendTimer(taskId);
        setActiveTimerPill(res.activeTimerPill);
        await reloadCurrentDays(activeProfileId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to append timer.', true);
      }
    },
    [activeProfileId, reloadCurrentDays, pushToast]
  );

  const handleJumpToTimer = useCallback(
    async (pill: ActiveTimerPill) => {
      if (pill.profileId !== activeProfileId) {
        await handleSwitchProfile(pill.profileId);
      } else {
        jumpToDate(pill.date);
      }
    },
    [activeProfileId, handleSwitchProfile, jumpToDate]
  );

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? null;

  const confirmCopy = (() => {
    if (!confirmAction) return null;
    if (confirmAction.type === 'delete-profile') {
      return {
        title: `Delete profile "${confirmAction.profile.name}"?`,
        message:
          'All sections, projects, tasks, and history in this profile will be permanently deleted.',
        confirmLabel: 'Delete profile',
        danger: true,
        onConfirm: () => {
          const p = confirmAction.profile;
          setConfirmAction(null);
          void handleDeleteProfileConfirmed(p);
        }
      };
    }
    if (confirmAction.type === 'delete-section') {
      return {
        title: `Delete section "${confirmAction.section.name}"?`,
        message: 'Remove this section from active days? Existing history will remain read-only.',
        confirmLabel: 'Delete section',
        danger: true,
        onConfirm: () => {
          const s = confirmAction.section;
          setConfirmAction(null);
          void handleDeleteSectionConfirmed(s);
        }
      };
    }
    return {
      title: 'Delete task?',
      message: `Delete "${confirmAction.task.title}" from ${confirmAction.task.date}?`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: () => {
        const t = confirmAction.task;
        setConfirmAction(null);
        void handleDeleteTaskConfirmed(t);
      }
    };
  })();

  if (!loaded) {
    return (
      <div className="app-shell">
        <div className="empty-state" style={{ color: 'var(--text-muted)' }}>
          Loading PTT…
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <TopBar
        profiles={profiles}
        activeProfileId={activeProfileId}
        activeView={activeView}
        appVersion={appVersion}
        timerEnabled={settings.timerEnabled}
        activeTimerPill={activeTimerPill}
        onSwitchProfile={(id) => void handleSwitchProfile(id)}
        onCreateProfile={handleCreateProfile}
        onJumpToTimer={(pill) => void handleJumpToTimer(pill)}
        onTimerPause={(id) => void handlePauseTimer(id)}
        onTimerResume={(id) => void handleStartTimer(id)}
        onTimerStop={(id) => void handleStopTimer(id)}
        onJumpToday={jumpToToday}
        onToggleView={setActiveView}
        onOpenExport={() => setExportOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {!activeProfileId ? (
        <EmptyProfileState onCreateProfile={handleCreateProfile} />
      ) : activeView === 'reports' && activeProfile ? (
        <ReportsView
          profileId={activeProfileId}
          profileName={activeProfile.name}
          today={today}
          timeFormat={settings.timeFormat}
          projects={projects}
          onError={(msg) => pushToast(msg, true)}
        />
      ) : (
        <DailyWorkspace
          days={days}
          today={today}
          projects={projects}
          timeFormat={settings.timeFormat}
          notesEnabled={settings.notesEnabled}
          timerEnabled={settings.timerEnabled}
          hasTomorrow={Boolean(today && days.some((d) => d.date > today))}
          loadingOlder={loadingOlder}
          loadingTomorrow={loadingTomorrow}
          autoFocusTaskId={autoFocusTaskId}
          onAutoFocusHandled={(id) => {
            setAutoFocusTaskId((curr) => (curr === id ? null : curr));
          }}
          scrollContainerRef={scrollContainerRef}
          dayRefs={dayRefs}
          onLoadOlderDays={() => void handleLoadOlderDays()}
          onToggleTomorrow={() => void handleToggleTomorrow()}
          onMoveOrCopyDrop={(taskId, mode, targetDate, targetSectionId, targetIndex) =>
            void handleMoveOrCopy(taskId, mode, targetDate, targetSectionId, targetIndex)
          }
          onInstantCreateTask={handleInstantCreateTask}
          onLiveTitleSave={handleLiveTitleSave}
          onDeleteEmptyTask={handleDeleteEmptyTask}
          onUpdateTask={handleUpdateTask}
          onCreateProject={handleCreateProject}
          onStartTimer={(id) => void handleStartTimer(id)}
          onPauseTimer={(id) => void handlePauseTimer(id)}
          onStopTimer={(id) => void handleStopTimer(id)}
          onAppendTimer={(id) => void handleAppendTimer(id)}
          onContextMenu={(e, task) => {
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, task });
          }}
          onSortSection={(date, sectionId, sortBy) => void handleSortSection(date, sectionId, sortBy)}
          onInvalidInput={(msg) => pushToast(msg, true)}
        />
      )}

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          task={contextMenu.task}
          today={today}
          dates={days.map((d) => d.date)}
          sections={sections}
          onMove={(targetDate, targetSectionId) =>
            void handleMoveOrCopy(contextMenu.task.id, 'move', targetDate, targetSectionId, 99999)
          }
          onCopy={(targetDate, targetSectionId) =>
            void handleMoveOrCopy(contextMenu.task.id, 'copy', targetDate, targetSectionId, 99999)
          }
          onDelete={() => setConfirmAction({ type: 'delete-task', task: contextMenu.task })}
          onClose={() => setContextMenu(null)}
        />
      )}

      {settingsOpen && (
        <SettingsDrawer
          activeProfileId={activeProfileId}
          profiles={profiles}
          sections={sections}
          projects={projects}
          settings={settings}
          backupsDir={backupsDir}
          appVersion={appVersion}
          onClose={() => setSettingsOpen(false)}
          onUpdateSettings={handleUpdateSettings}
          onOpenBackupsFolder={() => window.ptt.openBackupsFolder()}
          onCreateProfile={handleCreateProfile}
          onRenameProfile={handleRenameProfile}
          onSwitchProfile={handleSwitchProfile}
          onRequestDeleteProfile={(profile) =>
            setConfirmAction({ type: 'delete-profile', profile })
          }
          onCreateSection={handleCreateSection}
          onUpdateSection={handleUpdateSection}
          onReorderSections={handleReorderSections}
          onRequestDeleteSection={(section) =>
            setConfirmAction({ type: 'delete-section', section })
          }
          onCreateProject={async (name) => {
            try {
              await handleCreateProject(name);
            } catch (err) {
              pushToast(err instanceof Error ? err.message : 'Failed to create project.', true);
            }
          }}
          onUpdateProject={handleUpdateProject}
        />
      )}

      {exportOpen && activeProfileId && activeProfile && (
        <ExportCsvModal
          profileId={activeProfileId}
          profileName={activeProfile.name}
          today={today}
          timeFormat={settings.timeFormat}
          projects={projects}
          onClose={() => setExportOpen(false)}
          onExported={(msg) => pushToast(msg)}
          onError={(msg) => pushToast(msg, true)}
        />
      )}

      {confirmCopy && (
        <ConfirmDialog
          title={confirmCopy.title}
          message={confirmCopy.message}
          confirmLabel={confirmCopy.confirmLabel}
          danger={confirmCopy.danger}
          onConfirm={confirmCopy.onConfirm}
          onCancel={() => setConfirmAction(null)}
        />
      )}

      {toasts.length > 0 && (
        <div className="toast-stack">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.isError ? 'is-error' : ''}`}>
              <span>{t.message}</span>
              <button
                type="button"
                className="toast-close"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss"
              >
                <CloseIcon size={11} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
