import React, { useRef, useState } from 'react';
import type { DayBoardSection, Project, TaskEntry, TimeFormat } from '../../shared/types';
import { formatDuration, parseDurationInput } from '../../shared/time';
import { ProjectDropdown } from './ProjectDropdown';
import { TaskRow, type ActiveDragState, type DragMode } from './TaskRow';

export interface NewTaskDraft {
  date: string;
  sectionId: string;
  title: string;
  projectId: string | null;
  actualSeconds: number;
  estimatedSeconds: number;
}

interface SectionBlockProps {
  date: string;
  isToday: boolean;
  sectionIndex: number;
  boardSection: DayBoardSection;
  projects: Project[];
  timeFormat: TimeFormat;
  notesEnabled: boolean;
  autoFocusTaskId: string | null;
  onAutoFocusHandled: (taskId: string) => void;
  activeDrag: ActiveDragState | null;
  dropTarget: { date: string; sectionId: string; index: number } | null;
  onDragStart: (e: React.DragEvent, task: TaskEntry, mode: DragMode) => void;
  onDragEnd: () => void;
  onUpdateDropTarget: (date: string, sectionId: string, index: number) => void;
  onDropInSection: (date: string, sectionId: string, index: number) => void;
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
  onInvalidInput: (msg: string) => void;
}

export const SectionBlock: React.FC<SectionBlockProps> = ({
  date,
  isToday,
  sectionIndex,
  boardSection,
  projects,
  timeFormat,
  notesEnabled,
  autoFocusTaskId,
  onAutoFocusHandled,
  activeDrag,
  dropTarget,
  onDragStart,
  onDragEnd,
  onUpdateDropTarget,
  onDropInSection,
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
  onInvalidInput
}) => {
  const { section, readOnly, tasks, totalSeconds } = boardSection;
  const [newProjectId, setNewProjectId] = useState<string | null>(null);
  const [newActual, setNewActual] = useState('');
  const [newEst, setNewEst] = useState('');
  const addInputRef = useRef<HTMLInputElement>(null);

  const selectedProject = newProjectId ? projects.find((p) => p.id === newProjectId) ?? null : null;

  const isTargetHere =
    !readOnly &&
    activeDrag !== null &&
    dropTarget !== null &&
    dropTarget.date === date &&
    dropTarget.sectionId === section.id;

  const handlePlaceholderType = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.trim().length === 0) return;

    const actualSec = newActual.trim() ? parseDurationInput(newActual) : 0;
    const estSec = newEst.trim() ? parseDurationInput(newEst) : 0;

    if (actualSec === null) {
      onInvalidInput(`Could not parse "${newActual}". Try 2:30, 2.5, 90m, or 1h 30m.`);
      return;
    }
    if (estSec === null) {
      onInvalidInput(`Could not parse "${newEst}". Try 2:30, 2.5, 90m, or 1h 30m.`);
      return;
    }

    const projectId = newProjectId;
    setNewProjectId(null);
    setNewActual('');
    setNewEst('');

    onInstantCreateTask({
      date,
      sectionId: section.id,
      title: val,
      projectId,
      actualSeconds: actualSec,
      estimatedSeconds: estSec
    });
  };

  const handleSectionDragOver = (e: React.DragEvent) => {
    if (readOnly || !activeDrag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = activeDrag.mode === 'copy' ? 'copy' : 'move';
    const targetEl = e.target as HTMLElement;
    if (!targetEl.closest('[data-task-id]')) {
      onUpdateDropTarget(date, section.id, tasks.length);
    }
  };

  const handleRowDragOver = (e: React.DragEvent, index: number) => {
    if (readOnly || !activeDrag) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = activeDrag.mode === 'copy' ? 'copy' : 'move';
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    onUpdateDropTarget(date, section.id, after ? index + 1 : index);
  };

  const handleDrop = (e: React.DragEvent) => {
    if (readOnly || !activeDrag) return;
    e.preventDefault();
    e.stopPropagation();
    const idx = isTargetHere && dropTarget ? dropTarget.index : tasks.length;
    onDropInSection(date, section.id, idx);
  };

  const accentTone = readOnly ? 'muted' : `tone-${sectionIndex % 4}`;

  const blockClass = [
    'section-block',
    readOnly ? 'is-readonly' : accentTone,
    isTargetHere && activeDrag?.mode === 'move' ? 'is-drop-move' : '',
    isTargetHere && activeDrag?.mode === 'copy' ? 'is-drop-copy' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={blockClass} onDragOver={handleSectionDragOver} onDrop={handleDrop}>
      <div className="section-header">
        <div className="section-header-left">
          <span className="section-accent-dot" aria-hidden="true" />
          <span className="section-name">{section.name}</span>
          {readOnly ? (
            <span className="section-mode-pill" title="Deleted or inactive section — history is read-only">
              {section.isDeleted ? 'Deleted · Read-only' : 'Inactive · Read-only'}
            </span>
          ) : isTargetHere && activeDrag ? (
            <span className={`section-drop-badge ${activeDrag.mode === 'copy' ? 'is-copy' : 'is-move'}`}>
              {activeDrag.mode === 'copy' ? 'Copy' : 'Move'}
            </span>
          ) : null}
        </div>
        <span className="section-total tabular" title={`Total hours in ${section.name}`}>
          {formatDuration(totalSeconds, timeFormat)}
        </span>
      </div>

      <div className="section-tasks">
        {tasks.map((task, idx) => (
          <React.Fragment key={task.id}>
            {isTargetHere && dropTarget?.index === idx && (
              <div className={`drop-indicator-line ${activeDrag?.mode === 'copy' ? 'is-copy' : ''}`} />
            )}
            <TaskRow
              task={task}
              isToday={isToday}
              readOnly={readOnly}
              projects={projects}
              timeFormat={timeFormat}
              notesEnabled={notesEnabled}
              isDragging={activeDrag?.taskId === task.id}
              autoFocusTitle={autoFocusTaskId === task.id}
              onAutoFocusHandled={onAutoFocusHandled}
              onTitleEnter={() => {
                requestAnimationFrame(() => addInputRef.current?.focus());
              }}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onDragOverRow={(e) => handleRowDragOver(e, idx)}
              onLiveTitleSave={onLiveTitleSave}
              onDeleteEmptyTask={onDeleteEmptyTask}
              onUpdateTask={onUpdateTask}
              onCreateProject={onCreateProject}
              onStartTimer={onStartTimer}
              onPauseTimer={onPauseTimer}
              onStopTimer={onStopTimer}
              onAppendTimer={onAppendTimer}
              onContextMenu={onContextMenu}
              onInvalidInput={onInvalidInput}
            />
          </React.Fragment>
        ))}

        {isTargetHere && dropTarget?.index === tasks.length && (
          <div className={`drop-indicator-line ${activeDrag?.mode === 'copy' ? 'is-copy' : ''}`} />
        )}

        {!readOnly && (
          <div className="add-task-row">
            <ProjectDropdown
              projectId={newProjectId}
              projectName={selectedProject?.name ?? null}
              projectIsActive={selectedProject?.isActive ?? null}
              projects={projects}
              readOnly={false}
              onSelect={setNewProjectId}
              onCreateProject={onCreateProject}
            />
            <input
              ref={addInputRef}
              type="text"
              className="add-task-input"
              placeholder="Add a task..."
              value=""
              onChange={handlePlaceholderType}
            />
            <input
              type="text"
              className="add-time-input tabular"
              placeholder={timeFormat === 'decimal' ? 'hrs' : '0:00'}
              title="Optional starting hours (e.g. 1:30 or 1.5)"
              value={newActual}
              onChange={(e) => setNewActual(e.target.value)}
            />
            <input
              type="text"
              className="add-time-input tabular"
              placeholder="est"
              title="Optional estimated hours (e.g. 2:00 or 2)"
              value={newEst}
              onChange={(e) => setNewEst(e.target.value)}
            />
          </div>
        )}
      </div>
    </section>
  );
};
