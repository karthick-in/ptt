import React, { useEffect, useRef, useState } from 'react';
import type { ActiveTimerPill, Profile } from '../../shared/types';
import { computeElapsedMs, formatStopwatch } from '../../shared/time';
import { useNow } from '../utils/useNow';
import {
  ChartIcon,
  ChevronDownIcon,
  DownloadIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SettingsIcon,
  StopIcon
} from './Icons';

interface TopBarProps {
  profiles: Profile[];
  activeProfileId: string | null;
  activeView: 'board' | 'reports';
  appVersion: string;
  timerEnabled: boolean;
  activeTimerPill: ActiveTimerPill | null;
  onSwitchProfile: (profileId: string) => void;
  onCreateProfile: (name: string) => Promise<void>;
  onJumpToTimer: (pill: ActiveTimerPill) => void;
  onTimerPause: (taskId: string) => void;
  onTimerResume: (taskId: string) => void;
  onTimerStop: (taskId: string) => void;
  onJumpToday: () => void;
  onToggleView: (view: 'board' | 'reports') => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  profiles,
  activeProfileId,
  activeView,
  appVersion,
  timerEnabled,
  activeTimerPill,
  onSwitchProfile,
  onCreateProfile,
  onJumpToTimer,
  onTimerPause,
  onTimerResume,
  onTimerStop,
  onJumpToday,
  onToggleView,
  onOpenExport,
  onOpenSettings
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  const isRunning = activeTimerPill?.status === 'running';
  const now = useNow(isRunning);
  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? null;

  useEffect(() => {
    if (!menuOpen) return;
    const onDocDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDocDown);
    return () => window.removeEventListener('mousedown', onDocDown);
  }, [menuOpen]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    await onCreateProfile(trimmed);
    setNewProfileName('');
    setMenuOpen(false);
  };

  return (
    <header className="topbar">
      <span className="topbar-brand">
        PTT
        {appVersion && <span className="topbar-version">v{appVersion}</span>}
      </span>

      {profiles.length > 0 && (
        <div className="profile-switcher" ref={menuRef}>
          <button
            type="button"
            className="profile-trigger"
            onClick={() => setMenuOpen((o) => !o)}
            title="Switch profile"
          >
            <span className="profile-trigger-name">{activeProfile?.name ?? 'Select profile'}</span>
            <ChevronDownIcon />
          </button>

          {menuOpen && (
            <div className="dropdown-popover">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`dropdown-item ${p.id === activeProfileId ? 'is-selected' : ''}`}
                  onClick={() => {
                    setMenuOpen(false);
                    if (p.id !== activeProfileId) onSwitchProfile(p.id);
                  }}
                >
                  <span>{p.name}</span>
                </button>
              ))}
              <div className="dropdown-sep" />
              <form className="dropdown-add-row" onSubmit={handleCreate}>
                <input
                  type="text"
                  className="dropdown-add-input"
                  placeholder="New profile..."
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-sm btn-primary"
                  disabled={!newProfileName.trim()}
                  title="Create profile"
                >
                  <PlusIcon size={11} />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {timerEnabled && activeTimerPill && (
        <div
          className={`timer-pill ${activeTimerPill.status === 'running' ? 'is-running' : ''}`}
          title={`${activeTimerPill.profileName} · ${activeTimerPill.sectionName} · ${activeTimerPill.title}`}
        >
          <span className="timer-pill-dot" />
          <span
            className="timer-pill-title"
            onClick={() => onJumpToTimer(activeTimerPill)}
          >
            {activeTimerPill.title}
          </span>
          {activeTimerPill.profileId !== activeProfileId && (
            <span className="timer-pill-profile">({activeTimerPill.profileName})</span>
          )}
          <span className="timer-pill-time tabular">
            {formatStopwatch(computeElapsedMs(activeTimerPill, now))}
          </span>
          {activeTimerPill.status === 'running' ? (
            <button
              type="button"
              className="timer-pill-btn"
              title="Pause timer"
              onClick={() => onTimerPause(activeTimerPill.taskEntryId)}
            >
              <PauseIcon size={10} />
            </button>
          ) : (
            <button
              type="button"
              className="timer-pill-btn"
              title="Resume timer"
              onClick={() => onTimerResume(activeTimerPill.taskEntryId)}
            >
              <PlayIcon size={10} />
            </button>
          )}
          <button
            type="button"
            className="timer-pill-btn"
            title="Stop & reset timer (discard)"
            onClick={() => onTimerStop(activeTimerPill.taskEntryId)}
          >
            <StopIcon size={9} />
          </button>
        </div>
      )}

      <div className="topbar-spacer" />

      {activeProfileId && (
        <>
          {activeView === 'board' && (
            <button type="button" className="topbar-btn topbar-btn-accent" onClick={onJumpToday} title="Jump to Today (Ctrl+T)">
              Today
            </button>
          )}
          <button
            type="button"
            className={`topbar-btn ${activeView === 'reports' ? 'topbar-btn-accent' : ''}`}
            onClick={() => onToggleView(activeView === 'reports' ? 'board' : 'reports')}
            title={activeView === 'reports' ? 'Back to daily board' : 'Open Reports Dashboard'}
          >
            <ChartIcon />
            {activeView === 'reports' ? 'Board' : 'Reports'}
          </button>
          <button type="button" className="topbar-btn" onClick={onOpenExport} title="Export CSV">
            <DownloadIcon />
            Export CSV
          </button>
        </>
      )}

      <button type="button" className="topbar-btn" onClick={onOpenSettings} title="Settings">
        <SettingsIcon />
        Settings
      </button>
    </header>
  );
};
