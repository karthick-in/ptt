import React, { useEffect, useRef, useState } from 'react';
import type { Project, TaskEntry, TimeFormat } from '../../shared/types';
import {
  computeElapsedMs,
  formatDuration,
  formatDurationOrEmpty,
  formatStopwatch,
  parseDurationInput
} from '../../shared/time';
import { useNow } from '../utils/useNow';
import { CopyIcon, GripIcon, PauseIcon, PlayIcon, PlusIcon, StopIcon } from './Icons';
import { ProjectDropdown } from './ProjectDropdown';

export type DragMode = 'move' | 'copy';

export interface ActiveDragState {
  taskId: string;
  mode: DragMode;
  sourceSectionId: string;
  sourceDate: string;
}

interface TaskRowProps {
  task: TaskEntry;
  isToday: boolean;
  readOnly: boolean;
  showEstimate: boolean;
  timerEnabled: boolean;
  projects: Project[];
  timeFormat: TimeFormat;
  notesEnabled: boolean;
  isDragging: boolean;
  autoFocusTitle?: boolean;
  onAutoFocusHandled?: (taskId: string) => void;
  onTitleEnter?: () => void;
  onDragStart: (e: React.DragEvent, task: TaskEntry, mode: DragMode) => void;
  onDragEnd: () => void;
  onDragOverRow: (e: React.DragEvent) => void;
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
  onInvalidInput: (msg: string) => void;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  isToday,
  readOnly,
  showEstimate,
  timerEnabled,
  projects,
  timeFormat,
  notesEnabled,
  isDragging,
  autoFocusTitle = false,
  onAutoFocusHandled,
  onTitleEnter,
  onDragStart,
  onDragEnd,
  onDragOverRow,
  onLiveTitleSave,
  onDeleteEmptyTask,
  onUpdateTask,
  onCreateProject,
  onStartTimer,
  onPauseTimer,
  onStopTimer,
  onAppendTimer,
  onContextMenu,
  onInvalidInput
}) => {
  const [editingField, setEditingField] = useState<'none' | 'title' | 'actual' | 'est' | 'notes'>(
    () => (autoFocusTitle ? 'title' : 'none')
  );
  const [draft, setDraft] = useState(() => (autoFocusTitle ? task.title : ''));
  const [isFreshCreate, setIsFreshCreate] = useState(autoFocusTitle);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const committedRef = useRef(false);

  const showTimerRow = isToday && !readOnly && timerEnabled;
  const showSubLine = showEstimate || showTimerRow;

  const timer = task.timer;
  const isTimerRunning = showTimerRow && timer?.status === 'running';
  const now = useNow(isTimerRunning);
  const elapsedMs = showTimerRow ? computeElapsedMs(timer, now) : 0;

  useEffect(() => {
    if (autoFocusTitle) {
      committedRef.current = false;
      setIsFreshCreate(true);
      setEditingField('title');
      setDraft(task.title);
      requestAnimationFrame(() => {
        const el = titleInputRef.current;
        if (el) {
          el.focus();
          const len = el.value.length;
          el.setSelectionRange(len, len);
        }
        onAutoFocusHandled?.(task.id);
      });
    }
  }, [autoFocusTitle, task.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const clearDebounce = () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  };

  const startEdit = (field: 'title' | 'actual' | 'est' | 'notes') => {
    if (readOnly) return;
    committedRef.current = false;
    setIsFreshCreate(false);
    if (field === 'title') setDraft(task.title);
    else if (field === 'actual') setDraft(formatDurationOrEmpty(task.actualSeconds, timeFormat));
    else if (field === 'est') setDraft(formatDurationOrEmpty(task.estimatedSeconds, timeFormat));
    else if (field === 'notes') setDraft(task.notes);
    setEditingField(field);
  };

  const cancelEdit = () => {
    clearDebounce();
    committedRef.current = true;
    const wasFresh = isFreshCreate;
    setIsFreshCreate(false);
    setEditingField('none');
    setDraft('');
    if (wasFresh && draft.trim() === '') {
      void onDeleteEmptyTask(task.id);
    }
  };

  const commitEdit = async (fromEnter = false) => {
    if (committedRef.current) return;
    committedRef.current = true;
    clearDebounce();

    const field = editingField;
    const raw = draft;
    const wasFresh = isFreshCreate;
    setIsFreshCreate(false);
    setEditingField('none');

    if (field === 'title') {
      const trimmed = raw.trim();
      if (!trimmed) {
        if (wasFresh) {
          await onDeleteEmptyTask(task.id);
        }
        return;
      }
      if (trimmed !== task.title || wasFresh) {
        await onUpdateTask({ id: task.id, title: trimmed });
      }
      if (fromEnter) {
        onTitleEnter?.();
      }
      return;
    }

    if (field === 'actual') {
      const parsed = parseDurationInput(raw);
      if (parsed === null) {
        onInvalidInput(`Could not parse "${raw}". Try 2:30, 2.5, 90m, or 1h 30m.`);
        return;
      }
      if (parsed === task.actualSeconds) return;
      await onUpdateTask({ id: task.id, actualSeconds: parsed });
      return;
    }

    if (field === 'est') {
      const parsed = parseDurationInput(raw);
      if (parsed === null) {
        onInvalidInput(`Could not parse "${raw}". Try 2:30, 2.5, 90m, or 1h 30m.`);
        return;
      }
      if (parsed === task.estimatedSeconds) return;
      await onUpdateTask({ id: task.id, estimatedSeconds: parsed });
      return;
    }

    if (field === 'notes') {
      if (raw === task.notes) return;
      await onUpdateTask({ id: task.id, notes: raw });
    }
  };

  const handleTitleChange = (value: string) => {
    setDraft(value);
    clearDebounce();
    const trimmed = value.trim();
    if (trimmed) {
      saveTimerRef.current = window.setTimeout(() => {
        onLiveTitleSave(task.id, trimmed);
      }, 220);
    }
  };

  const handleInputKey = (e: React.KeyboardEvent, isTextarea = false) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    } else if (e.key === 'Enter' && (!isTextarea || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void commitEdit(editingField === 'title');
    }
  };

  const actualText = formatDuration(task.actualSeconds, timeFormat);
  const estText = formatDurationOrEmpty(task.estimatedSeconds, timeFormat);

  const rowStyle: React.CSSProperties = {
    borderLeftColor: task.projectColor ?? 'transparent'
  };

  return (
    <div
      className={`task-row ${readOnly ? 'is-readonly' : ''} ${isDragging ? 'is-dragging' : ''} ${task.projectColor ? 'has-project-color' : ''}`}
      style={rowStyle}
      data-task-id={task.id}
      onDragOver={readOnly ? undefined : onDragOverRow}
      onContextMenu={readOnly ? undefined : (e) => onContextMenu(e, task)}
    >
      {/* Line 1: Drag handles, Project dropdown, Task title, and Actual Hours on the SAME line */}
      <div className="task-main-line">
        {!readOnly && (
          <div className="drag-handles">
            <span
              className="drag-handle"
              draggable
              title="Drag to move / reorder"
              aria-label="Drag to move"
              onDragStart={(e) => onDragStart(e, task, 'move')}
              onDragEnd={onDragEnd}
            >
              <GripIcon size={13} />
            </span>
            <span
              className="drag-handle is-copy"
              draggable
              title="Drag to copy"
              aria-label="Drag to copy"
              onDragStart={(e) => onDragStart(e, task, 'copy')}
              onDragEnd={onDragEnd}
            >
              <CopyIcon size={12} />
            </span>
          </div>
        )}

        <ProjectDropdown
          projectId={task.projectId}
          projectName={task.projectName}
          projectColor={task.projectColor}
          projectIsActive={task.projectIsActive}
          projects={projects}
          readOnly={readOnly}
          onSelect={(projectId) => {
            void onUpdateTask({ id: task.id, projectId });
          }}
          onCreateProject={onCreateProject}
        />

        <div className="task-title-wrap">
          {editingField === 'title' ? (
            <input
              ref={titleInputRef}
              type="text"
              className="inline-input inline-input-title"
              value={draft}
              onChange={(e) => handleTitleChange(e.target.value)}
              onBlur={() => void commitEdit(false)}
              onKeyDown={(e) => handleInputKey(e)}
              autoFocus
            />
          ) : (
            <span
              className="task-title-text"
              onClick={() => startEdit('title')}
              title={readOnly ? task.title : 'Click to edit title'}
            >
              {task.title}
            </span>
          )}
        </div>

        <div className="task-hours-cell">
          {editingField === 'actual' ? (
            <input
              type="text"
              className="inline-input inline-input-time"
              value={draft}
              placeholder={timeFormat === 'decimal' ? '0.00' : '0:00'}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => void commitEdit(false)}
              onKeyDown={(e) => handleInputKey(e)}
              autoFocus
            />
          ) : (
            <button
              type="button"
              className={`time-chip tabular ${task.actualSeconds === 0 ? 'is-empty' : ''} ${readOnly ? 'is-readonly' : ''}`}
              onClick={() => startEdit('actual')}
              disabled={readOnly}
              title={
                readOnly
                  ? 'Actual hours'
                  : 'Actual hours (click to edit — accepts 2:30, 2.5, 90m, 1h 30m)'
              }
            >
              {task.actualSeconds === 0 ? (readOnly ? '—' : actualText) : actualText}
            </button>
          )}
        </div>
      </div>

      {/* Line 2 (only shown when Estimate is enabled for section OR Today's Timer is enabled) */}
      {showSubLine && (
        <div className="task-sub-line">
          <div className="task-est-wrap">
            {showEstimate && (
              <>
                <span className="meta-label">Est</span>
                {editingField === 'est' ? (
                  <input
                    type="text"
                    className="inline-input inline-input-time"
                    value={draft}
                    placeholder={timeFormat === 'decimal' ? '0.00' : '0:00'}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={() => void commitEdit(false)}
                    onKeyDown={(e) => handleInputKey(e)}
                    autoFocus
                  />
                ) : (
                  <button
                    type="button"
                    className={`time-chip is-est tabular ${!estText ? 'is-empty' : ''} ${readOnly ? 'is-readonly' : ''}`}
                    onClick={() => startEdit('est')}
                    disabled={readOnly}
                    title={readOnly ? 'Estimated hours' : 'Estimated hours (click to edit)'}
                  >
                    {estText || (readOnly ? '—' : '0:00')}
                  </button>
                )}
              </>
            )}
          </div>

          {showTimerRow && (
            <div
              className="task-timer"
              title="Optional stopwatch — click Add to append elapsed time to hours and reset"
            >
              <span
                className={`timer-readout tabular ${
                  timer?.status === 'running'
                    ? 'is-running'
                    : timer?.status === 'paused'
                      ? 'is-paused'
                      : ''
                }`}
              >
                {formatStopwatch(elapsedMs)}
              </span>

              {timer?.status === 'running' ? (
                <button
                  type="button"
                  className="timer-btn is-pause"
                  title="Pause timer"
                  onClick={() => onPauseTimer(task.id)}
                >
                  <PauseIcon size={10} />
                </button>
              ) : (
                <button
                  type="button"
                  className="timer-btn is-play"
                  title={timer?.status === 'paused' ? 'Resume timer' : 'Start timer'}
                  onClick={() => onStartTimer(task.id)}
                >
                  <PlayIcon size={10} />
                </button>
              )}

              {timer && (
                <>
                  <button
                    type="button"
                    className="timer-btn is-append"
                    title="Append elapsed time to actual hours and reset timer to 00:00:00"
                    onClick={() => onAppendTimer(task.id)}
                  >
                    <PlusIcon size={10} />
                    <span>Add</span>
                  </button>
                  <button
                    type="button"
                    className="timer-btn is-stop"
                    title="Stop & reset timer (discard without appending)"
                    onClick={() => onStopTimer(task.id)}
                  >
                    <StopIcon size={9} />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {notesEnabled && (editingField === 'notes' || task.notes || !readOnly) && (
        <div className="task-notes-line">
          {editingField === 'notes' ? (
            <textarea
              className="task-notes-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => void commitEdit(false)}
              onKeyDown={(e) => handleInputKey(e, true)}
              placeholder="Notes... (Ctrl+Enter to save, Esc to cancel)"
              autoFocus
            />
          ) : task.notes ? (
            <div
              className="task-notes-text"
              onClick={() => startEdit('notes')}
              title={readOnly ? undefined : 'Click to edit notes'}
            >
              {task.notes}
            </div>
          ) : !readOnly ? (
            <span className="task-notes-placeholder" onClick={() => startEdit('notes')}>
              + note
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
};
