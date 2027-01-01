import React, { useEffect, useState } from 'react';
import { getMonthBounds, toMonthString } from '../../shared/dates';
import type { CsvExportOptions, Project, Section, TimeFormat } from '../../shared/types';
import { CloseIcon } from './Icons';

interface ExportCsvModalProps {
  profileId: string;
  profileName: string;
  today: string;
  timeFormat: TimeFormat;
  projects: Project[];
  onClose: () => void;
  onExported: (message: string) => void;
  onError: (message: string) => void;
}

export const ExportCsvModal: React.FC<ExportCsvModalProps> = ({
  profileId,
  profileName,
  today,
  timeFormat,
  projects,
  onClose,
  onExported,
  onError
}) => {
  const defaultMonth = toMonthString(today);
  const defaultBounds = getMonthBounds(defaultMonth);

  const [mode, setMode] = useState<'month' | 'range'>('month');
  const [month, setMonth] = useState(defaultMonth);
  const [startDate, setStartDate] = useState(defaultBounds.startDate);
  const [endDate, setEndDate] = useState(today);
  const [allSections, setAllSections] = useState<Section[]>([]);
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [groupBy, setGroupBy] = useState<'task' | 'project-daily'>('task');
  const [alwaysDecimal, setAlwaysDecimal] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    void window.ptt.getExportSections(profileId).then(setAllSections);
  }, [profileId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggleItem = (list: string[], id: string, setter: (next: string[]) => void) => {
    if (list.includes(id)) setter(list.filter((x) => x !== id));
    else setter([...list, id]);
  };

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'range' && startDate > endDate) {
      onError('Start date cannot be after end date.');
      return;
    }
    setExporting(true);
    try {
      const options: CsvExportOptions = {
        profileId,
        mode,
        month,
        startDate,
        endDate,
        projectIds: selectedProjectIds,
        sectionIds: selectedSectionIds,
        alwaysDecimal,
        groupBy
      };
      const result = await window.ptt.exportCsv(options);
      if (!result.canceled) {
        const count = result.rowCount ?? 0;
        const unit = groupBy === 'project-daily' ? 'daily project row' : 'task row';
        onExported(`Exported ${count} ${unit}${count === 1 ? '' : 's'} to CSV.`);
        onClose();
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="overlay" onMouseDown={onClose}>
      <form
        className="modal"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => void handleExport(e)}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <h3 className="modal-title">Export CSV — {profileName}</h3>
          <button type="button" className="topbar-btn" onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label className="field-label">Date range</label>
            <div className="radio-group" style={{ marginBottom: 8 }}>
              <label className="radio-label">
                <input
                  type="radio"
                  name="exportMode"
                  checked={mode === 'month'}
                  onChange={() => setMode('month')}
                />
                Month
              </label>
              <label className="radio-label">
                <input
                  type="radio"
                  name="exportMode"
                  checked={mode === 'range'}
                  onChange={() => setMode('range')}
                />
                Custom range
              </label>
            </div>

            {mode === 'month' ? (
              <input
                type="month"
                className="field-input"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                required
              />
            ) : (
              <div className="form-row">
                <div>
                  <label className="hint-text" style={{ marginBottom: 3, display: 'block' }}>
                    From
                  </label>
                  <input
                    type="date"
                    className="field-input"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="hint-text" style={{ marginBottom: 3, display: 'block' }}>
                    To
                  </label>
                  <input
                    type="date"
                    className="field-input"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="field-label">
              Sections{' '}
              <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>
                ({selectedSectionIds.length === 0 ? 'All sections' : `${selectedSectionIds.length} selected`})
              </span>
            </label>
            <div className="check-list">
              {allSections.map((sec) => (
                <label key={sec.id} className="toggle-label">
                  <input
                    type="checkbox"
                    checked={selectedSectionIds.includes(sec.id)}
                    onChange={() => toggleItem(selectedSectionIds, sec.id, setSelectedSectionIds)}
                  />
                  <span>
                    {sec.name}
                    {sec.isDeleted ? ' (deleted)' : !sec.isActive ? ' (inactive)' : ''}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="field-label">
              Projects{' '}
              <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>
                ({selectedProjectIds.length === 0 ? 'All projects' : `${selectedProjectIds.length} selected`})
              </span>
            </label>
            <div className="check-list">
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={selectedProjectIds.includes('__none__')}
                  onChange={() => toggleItem(selectedProjectIds, '__none__', setSelectedProjectIds)}
                />
                <span style={{ color: 'var(--text-secondary)' }}>Unassigned (no project)</span>
              </label>
              {projects.map((p) => (
                <label key={p.id} className="toggle-label">
                  <input
                    type="checkbox"
                    checked={selectedProjectIds.includes(p.id)}
                    onChange={() => toggleItem(selectedProjectIds, p.id, setSelectedProjectIds)}
                  />
                  <span>
                    {p.name}
                    {!p.isActive ? ' (inactive)' : ''}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="field-label">Export format</label>
            <div className="radio-group">
              <label className="radio-label">
                <input
                  type="radio"
                  name="exportGroupBy"
                  checked={groupBy === 'task'}
                  onChange={() => setGroupBy('task')}
                />
                Task rows
              </label>
              <label className="radio-label">
                <input
                  type="radio"
                  name="exportGroupBy"
                  checked={groupBy === 'project-daily'}
                  onChange={() => setGroupBy('project-daily')}
                />
                Daily project totals
              </label>
            </div>
            {groupBy === 'project-daily' && (
              <p className="hint-text">
                Groups tasks by date and project across selected sections (ignores task titles and
                notes). Columns: Profile, Date, Project, Task Count, Estimated Hours, Actual Hours.
              </p>
            )}
          </div>

          <div className="form-group" style={{ marginBottom: 4 }}>
            <label className="toggle-label" style={{ fontSize: 12.5 }}>
              <input
                type="checkbox"
                checked={alwaysDecimal}
                onChange={(e) => setAlwaysDecimal(e.target.checked)}
              />
              Always export decimal hours for Excel
            </label>
            <p className="hint-text">
              {alwaysDecimal
                ? 'Hours will be exported as decimals (e.g. 2.50).'
                : `Hours will follow your current UI format (${timeFormat === 'decimal' ? '2.50' : '2:30'}).`}{' '}
              {groupBy === 'project-daily'
                ? 'Sums hours per project per day.'
                : 'Each daily task entry is exported as-is (no session logs).'}
            </p>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={exporting}>
            {exporting ? 'Exporting…' : 'Export CSV…'}
          </button>
        </div>
      </form>
    </div>
  );
};
