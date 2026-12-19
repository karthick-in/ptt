import React, { useEffect, useRef, useState } from 'react';
import { formatDayHeading } from '../../shared/dates';
import type { Section, TaskEntry } from '../../shared/types';

interface ContextMenuProps {
  x: number;
  y: number;
  task: TaskEntry;
  today: string;
  dates: string[];
  sections: Section[];
  onMove: (targetDate: string, targetSectionId: string) => void;
  onCopy: (targetDate: string, targetSectionId: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  task,
  today,
  dates,
  sections,
  onMove,
  onCopy,
  onDelete,
  onClose
}) => {
  const [subMode, setSubMode] = useState<'none' | 'move' | 'copy'>('none');
  const menuRef = useRef<HTMLDivElement>(null);

  const activeSections = sections.filter((s) => s.isActive && !s.isDeleted);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const clampedX = Math.min(x, window.innerWidth - 220);
  const clampedY = Math.min(y, window.innerHeight - 280);

  return (
    <div
      ref={menuRef}
      className="context-menu"
      style={{ left: Math.max(8, clampedX), top: Math.max(8, clampedY) }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {subMode === 'none' && (
        <>
          <div className="context-menu-label" title={task.title}>
            {task.title.length > 22 ? `${task.title.slice(0, 22)}…` : task.title}
          </div>
          <button type="button" className="context-menu-item" onClick={() => setSubMode('move')}>
            <span>Move to…</span>
            <span>›</span>
          </button>
          <button type="button" className="context-menu-item" onClick={() => setSubMode('copy')}>
            <span>Copy to…</span>
            <span>›</span>
          </button>
          <button
            type="button"
            className="context-menu-item"
            onClick={() => {
              onCopy(task.date, task.sectionId);
              onClose();
            }}
          >
            <span>Duplicate here</span>
          </button>
          <div className="dropdown-sep" />
          <button
            type="button"
            className="context-menu-item is-danger"
            onClick={() => {
              onDelete();
              onClose();
            }}
          >
            <span>Delete task</span>
          </button>
        </>
      )}

      {(subMode === 'move' || subMode === 'copy') && (
        <>
          <button type="button" className="context-menu-item" onClick={() => setSubMode('none')}>
            <span>‹ {subMode === 'move' ? 'Move to…' : 'Copy to…'}</span>
          </button>
          <div className="dropdown-sep" />
          <div className="context-menu-sub">
            {dates.map((d) => {
              const heading = formatDayHeading(d, today);
              return (
                <div key={d}>
                  <div className="context-menu-label">{heading.label}</div>
                  {activeSections.map((sec) => {
                    const isSameSpot = subMode === 'move' && d === task.date && sec.id === task.sectionId;
                    if (isSameSpot) return null;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        className="context-menu-item"
                        onClick={() => {
                          if (subMode === 'move') onMove(d, sec.id);
                          else onCopy(d, sec.id);
                          onClose();
                        }}
                      >
                        <span>{sec.name}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
