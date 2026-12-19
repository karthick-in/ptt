import React, { useState } from 'react';
import type { DayBoardSection, Project, TaskEntry, TimeFormat } from '../../shared/types';
import { formatDuration } from '../../shared/time';
import { TaskRow, type ActiveDragState, type DragMode } from './TaskRow';

interface SectionBlockProps {
  date: string;
  isToday: boolean;
  boardSection: DayBoardSection;
  projects: Project[];
  timeFormat: TimeFormat;
  notesEnabled: boolean;
  activeDrag: ActiveDragState | null;
  dropTarget: { date: string; sectionId: string; index: number } | null;
  onDragStart: (e: React.DragEvent, task: TaskEntry, mode: DragMode) => void;
  onDragEnd: () => void;
  onUpdateDropTarget: (date: string, sectionId: string, index: number) => void;
  onDropInSection: (date: string, sectionId: string, index: number) => void;
  onCreateTask: (date: string, sectionId: string, title: string) => Promise<void>;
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
  boardSection,
  projects,
  timeFormat,
  notesEnabled,
  activeDrag,
  dropTarget,
  onDragStart,
  onDragEnd,
  onUpdateDropTarget,
  onDropInSection,
  onCreateTask,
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
  const [newTitle, setNewTitle] = useState('');

  const isTargetHere =
    !readOnly &&
    activeDrag !== null &&
    dropTarget !== null &&
    dropTarget.date === date &&
    dropTarget.sectionId === section.id;

  const handleAddKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      setNewTitle('');
      await onCreateTask(date, section.id, trimmed);
    } else if (e.key === 'Escape') {
      setNewTitle('');
      e.currentTarget.blur();
    }
  };

  const handleSectionDragOver = (e: React.DragEvent) => {
    if (readOnly || !activeDrag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = activeDrag.mode === 'copy' ? 'copy' : 'move';
    // Only default to end of section if hovering below tasks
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

  const blockClass = [
    'section-block',
    readOnly ? 'is-readonly' : '',
    isTargetHere && activeDrag?.mode === 'move' ? 'is-drop-move' : '',
    isTargetHere && activeDrag?.mode === 'copy' ? 'is-drop-copy' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      className={blockClass}
      onDragOver={handleSectionDragOver}
      onDrop={handleDrop}
    >
      <div className="section-header">
        <div className="section-header-left">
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
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onDragOverRow={(e) => handleRowDragOver(e, idx)}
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
            <input
              type="text"
              className="add-task-input"
              placeholder="Add a task..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => void handleAddKeyDown(e)}
            />
          </div>
        )}
      </div>
    </section>
  );
};
