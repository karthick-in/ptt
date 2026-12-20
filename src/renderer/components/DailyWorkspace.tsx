import React, { useCallback, useRef, useState } from 'react';
import type { DayBoard, Project, TaskEntry, TaskSortBy, TimeFormat } from '../../shared/types';
import { DayColumn } from './DayColumn';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';
import type { NewTaskDraft } from './SectionBlock';
import type { ActiveDragState, DragMode } from './TaskRow';

interface DailyWorkspaceProps {
  days: DayBoard[];
  today: string;
  projects: Project[];
  timeFormat: TimeFormat;
  notesEnabled: boolean;
  timerEnabled: boolean;
  hasTomorrow: boolean;
  loadingOlder: boolean;
  loadingTomorrow: boolean;
  autoFocusTaskId: string | null;
  onAutoFocusHandled: (taskId: string) => void;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  dayRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
  onLoadOlderDays: () => void;
  onToggleTomorrow: () => void;
  onMoveOrCopyDrop: (
    taskId: string,
    mode: DragMode,
    targetDate: string,
    targetSectionId: string,
    targetIndex: number
  ) => void;
  onInstantCreateTask: (draft: NewTaskDraft) => void;
  onLiveTitleSave: (taskId: string, title: string) => void;
  onDeleteEmptyTask: (taskId: string) => Promise<void>;
  onUpdateTask: (patch: {
    id: string;
    title?: string;
    projectId?: string | null;
    estimatedSeconds?: number;
    actualSeconds?: number;
    notes?: string;
  }) => Promise<void>;
  onCreateProject: (name: string) => Promise<Project>;
  onStartTimer: (taskId: string) => void;
  onPauseTimer: (taskId: string) => void;
  onStopTimer: (taskId: string) => void;
  onAppendTimer: (taskId: string) => void;
  onContextMenu: (e: React.MouseEvent, task: TaskEntry) => void;
  onSortSection: (date: string, sectionId: string, sortBy: TaskSortBy) => void;
  onInvalidInput: (msg: string) => void;
}

export const DailyWorkspace: React.FC<DailyWorkspaceProps> = ({
  days,
  today,
  projects,
  timeFormat,
  notesEnabled,
  timerEnabled,
  hasTomorrow,
  loadingOlder,
  loadingTomorrow,
  autoFocusTaskId,
  onAutoFocusHandled,
  scrollContainerRef,
  dayRefs,
  onLoadOlderDays,
  onToggleTomorrow,
  onMoveOrCopyDrop,
  onInstantCreateTask,
  onLiveTitleSave,
  onDeleteEmptyTask,
  onUpdateTask,
  onCreateProject,
  onStartTimer,
  onPauseTimer,
  onStopTimer,
  onAppendTimer,
  onContextMenu,
  onSortSection,
  onInvalidInput
}) => {
  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);
  const [dropTarget, setDropTarget] = useState<{ date: string; sectionId: string; index: number } | null>(
    null
  );
  const dragRef = useRef<ActiveDragState | null>(null);

  const handleDragStart = useCallback((e: React.DragEvent, task: TaskEntry, mode: DragMode) => {
    const state: ActiveDragState = {
      taskId: task.id,
      mode,
      sourceSectionId: task.sectionId,
      sourceDate: task.date
    };
    dragRef.current = state;
    setActiveDrag(state);
    e.dataTransfer.effectAllowed = mode === 'copy' ? 'copy' : 'move';
    e.dataTransfer.setData('text/plain', `${mode}:${task.id}`);
  }, []);

  const handleDragEnd = useCallback(() => {
    dragRef.current = null;
    setActiveDrag(null);
    setDropTarget(null);
  }, []);

  const handleUpdateDropTarget = useCallback((date: string, sectionId: string, index: number) => {
    setDropTarget((prev) => {
      if (prev && prev.date === date && prev.sectionId === sectionId && prev.index === index) {
        return prev;
      }
      return { date, sectionId, index };
    });
  }, []);

  const handleDropInSection = useCallback(
    (targetDate: string, targetSectionId: string, rawIndex: number) => {
      const drag = dragRef.current;
      dragRef.current = null;
      setActiveDrag(null);
      setDropTarget(null);
      if (!drag) return;

      let adjustedIndex = rawIndex;
      if (
        drag.mode === 'move' &&
        drag.sourceDate === targetDate &&
        drag.sourceSectionId === targetSectionId
      ) {
        const day = days.find((d) => d.date === targetDate);
        const sec = day?.sections.find((s) => s.section.id === targetSectionId);
        const oldIdx = sec?.tasks.findIndex((t) => t.id === drag.taskId) ?? -1;
        if (oldIdx !== -1 && oldIdx < rawIndex) {
          adjustedIndex = Math.max(0, rawIndex - 1);
        }
      }

      onMoveOrCopyDrop(drag.taskId, drag.mode, targetDate, targetSectionId, adjustedIndex);
    },
    [days, onMoveOrCopyDrop]
  );

  return (
    <main className="workspace-shell">
      <button
        type="button"
        className="load-older-rail"
        onClick={onLoadOlderDays}
        disabled={loadingOlder}
        title="Load earlier days"
      >
        <ChevronLeftIcon />
        <span className="load-older-label">{loadingOlder ? 'Loading…' : 'Earlier days'}</span>
      </button>

      <div className="workspace-scroll" ref={scrollContainerRef}>
        {days.map((day) => (
          <DayColumn
            key={day.date}
            day={day}
            today={today}
            projects={projects}
            timeFormat={timeFormat}
            notesEnabled={notesEnabled}
            timerEnabled={timerEnabled}
            autoFocusTaskId={autoFocusTaskId}
            onAutoFocusHandled={onAutoFocusHandled}
            activeDrag={activeDrag}
            dropTarget={dropTarget}
            columnRef={(el) => {
              if (el) dayRefs.current.set(day.date, el);
              else dayRefs.current.delete(day.date);
            }}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onUpdateDropTarget={handleUpdateDropTarget}
            onDropInSection={handleDropInSection}
            onInstantCreateTask={onInstantCreateTask}
            onLiveTitleSave={onLiveTitleSave}
            onDeleteEmptyTask={onDeleteEmptyTask}
            onUpdateTask={onUpdateTask}
            onCreateProject={onCreateProject}
            onStartTimer={onStartTimer}
            onPauseTimer={onPauseTimer}
            onStopTimer={onStopTimer}
            onAppendTimer={onAppendTimer}
            onContextMenu={onContextMenu}
            onSortSection={onSortSection}
            onInvalidInput={onInvalidInput}
          />
        ))}
      </div>

      <button
        type="button"
        className={`load-older-rail is-future ${hasTomorrow ? 'is-active' : ''}`}
        onClick={onToggleTomorrow}
        disabled={loadingTomorrow}
        title={hasTomorrow ? 'Hide Tomorrow' : 'Show Tomorrow'}
      >
        {hasTomorrow ? <ChevronLeftIcon /> : <ChevronRightIcon />}
        <span className="load-older-label">
          {loadingTomorrow ? 'Loading…' : hasTomorrow ? 'Hide Tomorrow' : 'Tomorrow'}
        </span>
      </button>
    </main>
  );
};
