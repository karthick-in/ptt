import React, { useEffect, useRef, useState } from 'react';
import type { Project } from '../../shared/types';
import { ChevronDownIcon, PlusIcon } from './Icons';

interface ProjectDropdownProps {
  projectId: string | null;
  projectName: string | null;
  projectColor: string | null;
  projectIsActive: boolean | null;
  projects: Project[];
  readOnly: boolean;
  onSelect: (projectId: string | null) => void;
  onCreateProject: (name: string) => Promise<Project>;
}

export const ProjectDropdown: React.FC<ProjectDropdownProps> = ({
  projectId,
  projectName,
  projectColor,
  projectIsActive,
  projects,
  readOnly,
  onSelect,
  onCreateProject
}) => {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (readOnly) {
    if (!projectName) return null;
    return (
      <span
        className="project-badge is-readonly"
        title={projectIsActive === false ? `${projectName} (inactive)` : projectName}
      >
        {projectColor && (
          <span className="project-color-dot" style={{ backgroundColor: projectColor }} />
        )}
        <span className="project-badge-text">{projectName}</span>
      </span>
    );
  }

  const activeProjects = projects.filter((p) => p.isActive);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || creating) return;
    setCreating(true);
    try {
      const created = await onCreateProject(trimmed);
      setNewName('');
      onSelect(created.id);
      setOpen(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="project-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`project-badge ${!projectName ? 'is-empty' : ''} ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        title={
          projectName
            ? projectIsActive === false
              ? `${projectName} (inactive — click to change)`
              : `Project: ${projectName} (click to change)`
            : 'Select or add project'
        }
      >
        {projectColor && (
          <span className="project-color-dot" style={{ backgroundColor: projectColor }} />
        )}
        <span className="project-badge-text">{projectName ?? 'Project'}</span>
        <ChevronDownIcon size={10} />
      </button>

      {open && (
        <div className="project-popover">
          <div className="project-list">
            <button
              type="button"
              className={`dropdown-item ${projectId === null ? 'is-selected' : ''}`}
              onClick={() => {
                onSelect(null);
                setOpen(false);
              }}
            >
              <span style={{ color: 'var(--text-muted)' }}>No project</span>
            </button>

            {activeProjects.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`dropdown-item ${p.id === projectId ? 'is-selected' : ''}`}
                onClick={() => {
                  onSelect(p.id);
                  setOpen(false);
                }}
              >
                <span className="dropdown-project-option">
                  <span className="project-color-dot" style={{ backgroundColor: p.color }} />
                  <span>{p.name}</span>
                </span>
              </button>
            ))}

            {projectId !== null && projectIsActive === false && projectName && (
              <div className="dropdown-item is-selected" style={{ opacity: 0.75, cursor: 'default' }}>
                <span className="dropdown-project-option">
                  {projectColor && (
                    <span className="project-color-dot" style={{ backgroundColor: projectColor }} />
                  )}
                  <span>{projectName} (inactive)</span>
                </span>
              </div>
            )}
          </div>

          <div className="dropdown-sep" />
          <form className="dropdown-add-row" onSubmit={handleCreate}>
            <input
              type="text"
              className="dropdown-add-input"
              placeholder="New project..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
            />
            <button
              type="submit"
              className="btn btn-sm btn-primary"
              disabled={!newName.trim() || creating}
              title="Create and assign project"
            >
              <PlusIcon size={11} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
