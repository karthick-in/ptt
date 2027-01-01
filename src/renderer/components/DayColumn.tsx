import React, { useState } from 'react';
import { formatDayHeading } from '../../shared/dates';
import { formatDuration } from '../../shared/time';
import type { DayBoard, Project, TaskEntry, TaskSortBy, TimeFormat } from '../../shared/types';
import { SectionBlock, type NewTaskDraft } from './SectionBlock';
import type { ActiveDragState, DragMode } from './TaskRow';

interface DayColumnProps {
  day: DayBoard;
  today: string;
  projects: Project[];
  timeFormat: TimeFormat;
  notesEnabled: boolean;
  timerEnabled: boolean;
  activeDrag: ActiveDragState | null;
  dropTarget: { date: string; sectionId: string; index: number } | null;
  autoFocusTaskId: string | null;
  onAutoFocusHandled: (taskId: string) => void;
  columnRef?: (el: HTMLDivElement | null) => void;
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
  onSortSection: (date: string, sectionId: string, sortBy: TaskSortBy) => void;
  onInvalidInput: (msg: string) => void;
}

export const DayColumn: React.FC<DayColumnProps> = ({
  day,
  today,
  projects,
  timeFormat,
  notesEnabled,
  timerEnabled,
  activeDrag,
  dropTarget,
  autoFocusTaskId,
  onAutoFocusHandled,
  columnRef,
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
  onSortSection,
  onInvalidInput
}) => {
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<Set<string>>(() => new Set());
  const heading = formatDayHeading(day.date, today);
  const isToday = day.date === today;
  const dayTotalSeconds = day.sections.reduce((sum, s) => sum + s.totalSeconds, 0);

  const toggleSectionCollapse = (sectionId: string) => {
    setCollapsedSectionIds((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  return (
    <div
      className={`day-column ${isToday ? 'is-today' : ''}`}
      data-date={day.date}
      ref={columnRef}
    >
      <div className="day-column-header">
        <div className="day-heading-left">
          <span className="day-heading-title">{heading.label}</span>
          <span className="day-heading-sub">{heading.sublabel}</span>
        </div>
        <div className="day-heading-right">
          {heading.relation === 'tomorrow' && <span className="day-heading-badge">Planned</span>}
          <span className="day-total tabular" title={`Total hours across all sections on ${day.date}`}>
            {formatDuration(dayTotalSeconds, timeFormat)}
          </span>
        </div>
      </div>

      <div className="day-column-body">
        {day.sections.length === 0 ? (
          <div style={{ padding: '16px 8px', color: 'var(--text-muted)', fontSize: '12px' }}>
            No active sections. Create one in Settings.
          </div>
        ) : (
          day.sections.map((boardSection) => (
            <SectionBlock
              key={boardSection.section.id}
              date={day.date}
              isToday={isToday}
              isCollapsed={collapsedSectionIds.has(boardSection.section.id)}
              onToggleCollapse={() => toggleSectionCollapse(boardSection.section.id)}
              boardSection={boardSection}
              projects={projects}
              timeFormat={timeFormat}
              notesEnabled={notesEnabled}
              timerEnabled={timerEnabled}
              autoFocusTaskId={autoFocusTaskId}
              onAutoFocusHandled={onAutoFocusHandled}
              activeDrag={activeDrag}
              dropTarget={dropTarget}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onUpdateDropTarget={onUpdateDropTarget}
              onDropInSection={onDropInSection}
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
          ))
        )}
      </div>
    </div>
  );
};
