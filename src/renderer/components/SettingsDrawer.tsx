import React, { useEffect, useState } from 'react';
import {
  pickDefaultSectionColor,
  PROJECT_COLOR_PRESETS,
  SECTION_COLOR_PRESETS
} from '../../shared/colors';
import type { AppSettings, Profile, Project, Section, ThemeSetting, TimeFormat } from '../../shared/types';
import { ColorPicker } from './ColorPicker';
import { CloseIcon } from './Icons';

type Tab = 'sections' | 'projects' | 'profiles' | 'general' | 'about';

interface SettingsDrawerProps {
  activeProfileId: string | null;
  profiles: Profile[];
  sections: Section[];
  projects: Project[];
  settings: AppSettings;
  backupsDir: string;
  appVersion: string;
  onClose: () => void;
  onUpdateSettings: (
    partial: Partial<Pick<AppSettings, 'theme' | 'timeFormat' | 'notesEnabled' | 'timerEnabled'>>
  ) => Promise<void>;
  onOpenBackupsFolder: () => Promise<void>;
  onCreateProfile: (name: string) => Promise<void>;
  onRenameProfile: (id: string, name: string) => Promise<void>;
  onSwitchProfile: (id: string) => Promise<void>;
  onRequestDeleteProfile: (profile: Profile) => void;
  onCreateSection: (
    name: string,
    startFreshDaily: boolean,
    color: string,
    showEstimate: boolean
  ) => Promise<void>;
  onUpdateSection: (
    id: string,
    patch: Partial<Pick<Section, 'name' | 'isActive' | 'startFreshDaily' | 'showEstimate' | 'color'>>
  ) => Promise<void>;
  onReorderSections: (orderedIds: string[]) => Promise<void>;
  onRequestDeleteSection: (section: Section) => void;
  onCreateProject: (name: string) => Promise<void>;
  onUpdateProject: (
    id: string,
    patch: Partial<Pick<Project, 'name' | 'isActive' | 'color'>>
  ) => Promise<void>;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  activeProfileId,
  profiles,
  sections,
  projects,
  settings,
  backupsDir,
  appVersion,
  onClose,
  onUpdateSettings,
  onOpenBackupsFolder,
  onCreateProfile,
  onRenameProfile,
  onSwitchProfile,
  onRequestDeleteProfile,
  onCreateSection,
  onUpdateSection,
  onReorderSections,
  onRequestDeleteSection,
  onCreateProject,
  onUpdateProject
}) => {
  const [tab, setTab] = useState<Tab>(activeProfileId ? 'sections' : 'general');
  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionFresh, setNewSectionFresh] = useState(true);
  const [newSectionShowEst, setNewSectionShowEst] = useState(false);
  const [newSectionColor, setNewSectionColor] = useState(
    () => pickDefaultSectionColor('', sections.length)
  );
  const [newProjectName, setNewProjectName] = useState('');
  const [newProfileName, setNewProfileName] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && editingId === null) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, editingId]);

  const beginRename = (id: string, currentName: string) => {
    setEditingId(id);
    setEditingName(currentName);
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingName('');
  };

  const moveSection = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const ordered = sections.map((s) => s.id);
    const [item] = ordered.splice(index, 1);
    ordered.splice(target, 0, item);
    await onReorderSections(ordered);
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSectionName.trim();
    if (!trimmed) return;
    await onCreateSection(trimmed, newSectionFresh, newSectionColor, newSectionShowEst);
    setNewSectionName('');
    setNewSectionShowEst(false);
    setNewSectionColor(pickDefaultSectionColor('', sections.length + 1));
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    await onCreateProject(trimmed);
    setNewProjectName('');
  };

  const handleAddProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    await onCreateProfile(trimmed);
    setNewProfileName('');
  };

  return (
    <div className="overlay is-drawer" onMouseDown={onClose}>
      <div className="drawer" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h3 className="modal-title">Settings</h3>
          <button type="button" className="topbar-btn" onClick={onClose} aria-label="Close settings">
            <CloseIcon />
          </button>
        </div>

        <div className="tabs">
          {activeProfileId && (
            <>
              <button
                type="button"
                className={`tab-btn ${tab === 'sections' ? 'is-active' : ''}`}
                onClick={() => {
                  cancelRename();
                  setTab('sections');
                }}
              >
                Sections
              </button>
              <button
                type="button"
                className={`tab-btn ${tab === 'projects' ? 'is-active' : ''}`}
                onClick={() => {
                  cancelRename();
                  setTab('projects');
                }}
              >
                Projects
              </button>
            </>
          )}
          <button
            type="button"
            className={`tab-btn ${tab === 'profiles' ? 'is-active' : ''}`}
            onClick={() => {
              cancelRename();
              setTab('profiles');
            }}
          >
            Profiles
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'general' ? 'is-active' : ''}`}
            onClick={() => {
              cancelRename();
              setTab('general');
            }}
          >
            General
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'about' ? 'is-active' : ''}`}
            onClick={() => {
              cancelRename();
              setTab('about');
            }}
          >
            About
          </button>
        </div>

        <div className="modal-body">
          {tab === 'sections' && activeProfileId && (
            <>
              <p className="hint-text" style={{ marginTop: 0, marginBottom: 10 }}>
                Configure sections for the current profile. Changing <strong>Start fresh daily</strong>{' '}
                only affects newly initialized days going forward.
              </p>

              <div className="settings-list">
                {sections.map((sec, idx) => (
                  <div key={sec.id} className="settings-item">
                    <div className="settings-item-main">
                      {editingId === sec.id ? (
                        <input
                          type="text"
                          className="field-input"
                          style={{ height: 26 }}
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onBlur={() => {
                            const t = editingName.trim();
                            if (t && t !== sec.name) void onUpdateSection(sec.id, { name: t });
                            cancelRename();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const t = editingName.trim();
                              if (t && t !== sec.name) void onUpdateSection(sec.id, { name: t });
                              cancelRename();
                            } else if (e.key === 'Escape') {
                              cancelRename();
                            }
                          }}
                          autoFocus
                        />
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <ColorPicker
                            value={sec.color}
                            presets={SECTION_COLOR_PRESETS}
                            title={`Color for ${sec.name}`}
                            onChange={(color) => void onUpdateSection(sec.id, { color })}
                          />
                          <strong style={{ fontSize: 13 }}>{sec.name}</strong>
                          {!sec.isActive && (
                            <span className="section-mode-pill">Inactive</span>
                          )}
                        </div>
                      )}

                      <div className="settings-item-meta">
                        <label className="toggle-label">
                          <input
                            type="checkbox"
                            checked={sec.isActive}
                            onChange={(e) =>
                              void onUpdateSection(sec.id, { isActive: e.target.checked })
                            }
                          />
                          Active
                        </label>
                        <label
                          className="toggle-label"
                          title="If checked, starts empty each day. If unchecked, deep-copies the most recent day with entries."
                        >
                          <input
                            type="checkbox"
                            checked={sec.startFreshDaily}
                            onChange={(e) =>
                              void onUpdateSection(sec.id, { startFreshDaily: e.target.checked })
                            }
                          />
                          Start fresh daily
                        </label>
                        <label
                          className="toggle-label"
                          title="Show or hide estimated hours field for tasks in this section."
                        >
                          <input
                            type="checkbox"
                            checked={sec.showEstimate}
                            onChange={(e) =>
                              void onUpdateSection(sec.id, { showEstimate: e.target.checked })
                            }
                          />
                          Show estimate
                        </label>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={idx === 0}
                        title="Move up"
                        onClick={() => void moveSection(idx, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={idx === sections.length - 1}
                        title="Move down"
                        onClick={() => void moveSection(idx, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => beginRename(sec.id, sec.name)}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => onRequestDeleteSection(sec)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="dropdown-sep" />
              <form onSubmit={(e) => void handleAddSection(e)} style={{ marginTop: 10 }}>
                <label className="field-label">Add new section</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <ColorPicker
                    value={newSectionColor}
                    presets={SECTION_COLOR_PRESETS}
                    title="Pick color for new section"
                    onChange={setNewSectionColor}
                  />
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Section name (e.g. IN PROGRESS)"
                    value={newSectionName}
                    onChange={(e) => setNewSectionName(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={!newSectionName.trim()}>
                    Add
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label className="toggle-label" style={{ color: 'var(--text-secondary)' }}>
                    <input
                      type="checkbox"
                      checked={newSectionFresh}
                      onChange={(e) => setNewSectionFresh(e.target.checked)}
                    />
                    Start fresh daily (unchecked = deep-copy previous day)
                  </label>
                  <label className="toggle-label" style={{ color: 'var(--text-secondary)' }}>
                    <input
                      type="checkbox"
                      checked={newSectionShowEst}
                      onChange={(e) => setNewSectionShowEst(e.target.checked)}
                    />
                    Show estimate hours field
                  </label>
                </div>
              </form>
            </>
          )}

          {tab === 'projects' && activeProfileId && (
            <>
              <p className="hint-text" style={{ marginTop: 0, marginBottom: 10 }}>
                Each project gets a random color automatically (shown on the left border of tasks).
                Inactive projects are hidden from new task assignments while preserving history.
              </p>

              <div className="settings-list">
                {projects.length === 0 ? (
                  <p className="hint-text">No projects yet.</p>
                ) : (
                  projects.map((proj) => (
                    <div key={proj.id} className="settings-item">
                      <div className="settings-item-main">
                        {editingId === proj.id ? (
                          <input
                            type="text"
                            className="field-input"
                            style={{ height: 26 }}
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onBlur={() => {
                              const t = editingName.trim();
                              if (t && t !== proj.name) void onUpdateProject(proj.id, { name: t });
                              cancelRename();
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const t = editingName.trim();
                                if (t && t !== proj.name) void onUpdateProject(proj.id, { name: t });
                                cancelRename();
                              } else if (e.key === 'Escape') {
                                cancelRename();
                              }
                            }}
                            autoFocus
                          />
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <ColorPicker
                              value={proj.color}
                              presets={PROJECT_COLOR_PRESETS}
                              title={`Color for ${proj.name}`}
                              onChange={(color) => void onUpdateProject(proj.id, { color })}
                            />
                            <strong style={{ fontSize: 13 }}>{proj.name}</strong>
                            {!proj.isActive && <span className="section-mode-pill">Inactive</span>}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <label className="toggle-label">
                          <input
                            type="checkbox"
                            checked={proj.isActive}
                            onChange={(e) =>
                              void onUpdateProject(proj.id, { isActive: e.target.checked })
                            }
                          />
                          Active
                        </label>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => beginRename(proj.id, proj.name)}
                        >
                          Rename
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="dropdown-sep" />
              <form onSubmit={(e) => void handleAddProject(e)} style={{ marginTop: 10 }}>
                <label className="field-label">Add new project</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Project name"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={!newProjectName.trim()}>
                    Add
                  </button>
                </div>
              </form>
            </>
          )}

          {tab === 'profiles' && (
            <>
              <div className="settings-list">
                {profiles.length === 0 ? (
                  <p className="hint-text">No profiles yet. Create one below.</p>
                ) : (
                  profiles.map((p) => (
                    <div key={p.id} className="settings-item">
                      <div className="settings-item-main">
                        {editingId === p.id ? (
                          <input
                            type="text"
                            className="field-input"
                            style={{ height: 26 }}
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onBlur={() => {
                              const t = editingName.trim();
                              if (t && t !== p.name) void onRenameProfile(p.id, t);
                              cancelRename();
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const t = editingName.trim();
                                if (t && t !== p.name) void onRenameProfile(p.id, t);
                                cancelRename();
                              } else if (e.key === 'Escape') {
                                cancelRename();
                              }
                            }}
                            autoFocus
                          />
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: 13 }}>{p.name}</strong>
                            {p.id === activeProfileId && (
                              <span
                                className="section-mode-pill"
                                style={{ color: 'var(--accent)', borderColor: 'var(--accent-border)' }}
                              >
                                Current
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 4 }}>
                        {p.id !== activeProfileId && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => void onSwitchProfile(p.id)}
                          >
                            Switch
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => beginRename(p.id, p.name)}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => onRequestDeleteProfile(p)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="dropdown-sep" />
              <form onSubmit={(e) => void handleAddProfile(e)} style={{ marginTop: 10 }}>
                <label className="field-label">Create new profile</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Profile name"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={!newProfileName.trim()}>
                    Create
                  </button>
                </div>
                <p className="hint-text">
                  New profiles start with TODO (deep-copy daily) and DONE (start fresh).
                </p>
              </form>
            </>
          )}

          {tab === 'general' && (
            <>
              <div className="form-group">
                <label className="field-label">Theme</label>
                <div className="radio-group">
                  {(['light', 'dark', 'system'] as ThemeSetting[]).map((option) => (
                    <label key={option} className="radio-label">
                      <input
                        type="radio"
                        name="theme"
                        checked={settings.theme === option}
                        onChange={() => void onUpdateSettings({ theme: option })}
                      />
                      {option === 'light' ? 'Light' : option === 'dark' ? 'Dark' : 'Follow system'}
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="field-label">Time display format</label>
                <div className="radio-group">
                  {(
                    [
                      ['hhmm', 'Hours & minutes (2:30)'],
                      ['decimal', 'Decimal hours (2.50)']
                    ] as Array<[TimeFormat, string]>
                  ).map(([value, label]) => (
                    <label key={value} className="radio-label">
                      <input
                        type="radio"
                        name="timeFormat"
                        checked={settings.timeFormat === value}
                        onChange={() => void onUpdateSettings({ timeFormat: value })}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="field-label">Optional features</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label className="toggle-label" style={{ fontSize: 12.5 }}>
                    <input
                      type="checkbox"
                      checked={settings.timerEnabled}
                      onChange={(e) => void onUpdateSettings({ timerEnabled: e.target.checked })}
                    />
                    Show stopwatch timer on Today&apos;s tasks
                  </label>
                  <p className="hint-text" style={{ marginTop: -3, marginLeft: 18 }}>
                    Turning this off immediately stops any running or paused timer.
                  </p>

                  <label className="toggle-label" style={{ fontSize: 12.5 }}>
                    <input
                      type="checkbox"
                      checked={settings.notesEnabled}
                      onChange={(e) => void onUpdateSettings({ notesEnabled: e.target.checked })}
                    />
                    Show optional Notes field on tasks
                  </label>
                  <p className="hint-text" style={{ marginTop: -3, marginLeft: 18 }}>
                    When enabled, tasks display an inline note line and Notes are included in CSV exports.
                  </p>
                </div>
              </div>

              <div className="dropdown-sep" />

              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="field-label">Automatic local backups</label>
                <p className="hint-text" style={{ marginTop: 0, marginBottom: 8 }}>
                  PTT copies <code>ptt.db</code> once per day on startup and keeps the most recent
                  14 daily backups at:
                </p>
                <div
                  style={{
                    fontSize: 11.5,
                    padding: '6px 8px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    wordBreak: 'break-all',
                    marginBottom: 8
                  }}
                >
                  {backupsDir}
                </div>
                <button type="button" className="btn" onClick={() => void onOpenBackupsFolder()}>
                  Open backups folder
                </button>
              </div>
            </>
          )}

          {tab === 'about' && (
            <div className="about-panel">
              <div className="about-header">
                <div className="about-title-row">
                  <strong className="about-app-name">PTT</strong>
                  {appVersion && <span className="about-version-pill tabular">v{appVersion}</span>}
                </div>
                <div className="about-subtitle">Personal Task Tracker</div>
              </div>

              <p className="about-desc">
                A compact, local-first daily notepad with configurable sections, optional stopwatch
                tracking, reports, and CSV export.
              </p>

              <div className="about-meta-list">
                <div className="about-meta-row">
                  <span className="about-meta-label">Version</span>
                  <span className="about-meta-value tabular">{appVersion || '—'}</span>
                </div>
                <div className="about-meta-row">
                  <span className="about-meta-label">Storage</span>
                  <span className="about-meta-value">Local SQLite (offline)</span>
                </div>
                <div className="about-meta-row">
                  <span className="about-meta-label">Backups</span>
                  <span className="about-meta-value">Daily, last 14 kept</span>
                </div>
              </div>

              <button type="button" className="btn" onClick={() => void onOpenBackupsFolder()}>
                Open backups folder
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
