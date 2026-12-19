import React, { useEffect, useState } from 'react';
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
  projects: Project[];
  timeFormat: TimeFormat;
  notesEnabled: boolean;
  isDragging: boolean;
  onDragStart: (e: React.DragEvent, task: TaskEntry, mode: DragMode) => void;
  onDragEnd: () => void;
  onDragOverRow: (e: React.DragEvent) => void;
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
  projects,
  timeFormat,
  notesEnabled,
  isDragging,
  onDragStart,
  onDragEnd,
  onDragOverRow,
  onUpdateTask,
  onCreateProject,
  onStartTimer,
  onPauseTimer,
  onStopTimer,
  onAppendTimer,
  onContextMenu,
  onInvalidInput
}) => {
  const [editingField, setEditingField] = useState<'none' | 'title' | 'actual' | 'est' | 'notes'>('none');
  const [draft, setDraft] = useState('');

  const timer = task.timer;
  const isTimerRunning = isToday && !readOnly && timer?.status === 'running';
  const now = useNow(isTimerRunning);
  const elapsedMs = isToday && !readOnly ? computeElapsedMs(timer, now) : 0;

  useEffect(() => {
    setEditingField('none');
  }, [task.id]);

  const startEdit = (field: 'title' | 'actual' | 'est' | 'notes') => {
    if (readOnly) return;
    if (field === 'title') setDraft(task.title);
    else if (field === 'actual') setDraft(formatDurationOrEmpty(task.actualSeconds, timeFormat));
    else if (field === 'est') setDraft(formatDurationOrEmpty(task.estimatedSeconds, timeFormat));
    else if (field === 'notes') setDraft(task.notes);
    setEditingField(field);
  };

  const cancelEdit = () => {
    setEditingField('none');
    setDraft('');
  };

  const commitEdit = async () => {
    const field = editingField;
    const raw = draft;
    setEditingField('none');

    if (field === 'title') {
      const trimmed = raw.trim();
      if (!trimmed || trimmed === task.title) return;
      await onUpdateTask({ id: task.id, title: trimmed });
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

  const handleInputKey = (e: React.KeyboardEvent, isTextarea = false) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    } else if (e.key === 'Enter' && (!isTextarea || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void commitEdit();
    }
  };

  const actualText = formatDuration(task.actualSeconds, timeFormat);
  const estText = formatDurationOrEmpty(task.estimatedSeconds, timeFormat);

  return (
    <div
      className={`task-row ${readOnly ? 'is-readonly' : ''} ${isDragging ? 'is-dragging' : ''}`}
      data-task-id={task.id}
      onDragOver={readOnly ? undefined : onDragOverRow}
      onContextMenu={readOnly ? undefined : (e) => onContextMenu(e, task)}
    >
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
              <GripIcon />
            </span>
            <span
              className="drag-handle is-copy"
              draggable
              title="Drag to copy"
              aria-label="Drag to copy"
              onDragStart={(e) => onDragStart(e, task, 'copy')}
              onDragEnd={onDragEnd}
            >
              <CopyIcon />
            </span>
          </div>
        )}

        <div className="task-title-wrap">
          {editingField === 'title' ? (
            <input
              type="text"
              className="inline-input inline-input-title"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => void commitEdit()}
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

          <ProjectDropdown
            projectId={task.projectId}
            projectName={task.projectName}
            projectIsActive={task.projectIsActive}
            projects={projects}
            readOnly={readOnly}
            onSelect={(projectId) => {
              void onUpdateTask({ id: task.id, projectId });
            }}
            onCreateProject={onCreateProject}
          />
        </div>

        <div className="task-meta">
          {editingField === 'actual' ? (
            <input
              type="text"
              className="inline-input inline-input-time"
              value={draft}
              placeholder={timeFormat === 'decimal' ? '0.00' : '0:00'}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => void commitEdit()}
              onKeyDown={(e) => handleInputKey(e)}
              autoFocus
            />
          ) : (
            <button
              type="button"
              className={`time-chip tabular ${task.actualSeconds === 0 ? 'is-empty' : ''} ${readOnly ? 'is-readonly' : ''}`}
              onClick={() => startEdit('actual')}
              disabled={readOnly}
              title={readOnly ? 'Actual hours' : 'Actual hours (click to edit — overrides stored value)'}
            >
              {task.actualSeconds === 0 ? (readOnly ? '—' : actualText) : actualText}
            </button>
          )}

          {editingField === 'est' ? (
            <input
              type="text"
              className="inline-input inline-input-time"
              value={draft}
              placeholder="est"
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => void commitEdit()}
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
              {estText ? `/${estText}` : readOnly ? '' : 'est'}
            </button>
          )}
        </div>

        {isToday && !readOnly && (
          <div className="task-timer" title="Optional stopwatch — click Append to add elapsed time to actual hours">
            {(timer || elapsedMs > 0) && (
              <span
                className={`timer-readout tabular ${timer?.status === 'running' ? 'is-running' : timer?.status === 'paused' ? 'is-paused' : ''}`}
              >
                {formatStopwatch(elapsedMs)}
              </span>
            )}

            {timer?.status === 'running' ? (
              <button
                type="button"
                className="timer-btn is-pause"
                title="Pause timer"
                onClick={() => onPauseTimer(task.id)}
              >
                <PauseIcon />
              </button>
            ) : (
              <button
                type="button"
                className="timer-btn is-play"
                title={timer?.status === 'paused' ? 'Resume timer' : 'Start timer'}
                onClick={() => onStartTimer(task.id)}
              >
                <PlayIcon />
              </button>
            )}

            {timer && (
              <>
                <button
                  type="button"
                  className="timer-btn is-append"
                  title="Append elapsed time to actual hours and reset timer"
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
                  <StopIcon />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {notesEnabled && (editingField === 'notes' || task.notes || !readOnly) && (
        <div className="task-notes-line">
          {editingField === 'notes' ? (
            <textarea
              className="task-notes-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => void commitEdit()}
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
