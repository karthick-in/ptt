import React, { useEffect, useMemo, useState } from 'react';
import { addDays, getMonthBounds, parseLocalDate, toMonthString } from '../../shared/dates';
import { formatDuration } from '../../shared/time';
import type {
  Project,
  ReportDailyPoint,
  ReportData,
  ReportProjectBreakdown,
  TimeFormat
} from '../../shared/types';

type DatePreset = 'this-month' | 'last-month' | '7d' | '30d' | 'this-year' | 'custom';
type TaskSortCol = 'actual' | 'date' | 'project' | 'title';

interface ReportsViewProps {
  profileId: string;
  profileName: string;
  today: string;
  timeFormat: TimeFormat;
  projects: Project[];
  onError: (msg: string) => void;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

function getPresetBounds(preset: DatePreset, today: string): { startDate: string; endDate: string } {
  const currMonth = toMonthString(today);
  if (preset === 'this-month') {
    const b = getMonthBounds(currMonth);
    return { startDate: b.startDate, endDate: today < b.endDate ? today : b.endDate };
  }
  if (preset === 'last-month') {
    const d = parseLocalDate(`${currMonth}-15`);
    d.setMonth(d.getMonth() - 1);
    const prevMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return getMonthBounds(prevMonth);
  }
  if (preset === '7d') {
    return { startDate: addDays(today, -6), endDate: today };
  }
  if (preset === '30d') {
    return { startDate: addDays(today, -29), endDate: today };
  }
  if (preset === 'this-year') {
    const year = today.slice(0, 4);
    return { startDate: `${year}-01-01`, endDate: today };
  }
  return getMonthBounds(currMonth);
}

interface ChartBucket {
  key: string;
  label: string;
  tooltipTitle: string;
  totalSeconds: number;
  taskCount: number;
  segments: Array<{ name: string; color: string; seconds: number }>;
}

function bucketDailyPoints(daily: ReportDailyPoint[]): { buckets: ChartBucket[]; modeLabel: string } {
  if (daily.length <= 62) {
    return {
      modeLabel: 'Daily hours',
      buckets: daily.map((d) => ({
        key: d.date,
        label: formatShortDate(d.date),
        tooltipTitle: formatShortDate(d.date),
        totalSeconds: d.totalSeconds,
        taskCount: d.taskCount,
        segments: d.byProject.map((p) => ({ name: p.name, color: p.color, seconds: p.seconds }))
      }))
    };
  }

  // Group by month when spanning more than 2 months
  const byMonth = new Map<string, ChartBucket & { projMap: Map<string, { name: string; color: string; seconds: number }> }>();
  for (const d of daily) {
    const mKey = d.date.slice(0, 7);
    const monthNum = Number(mKey.slice(5, 7)) - 1;
    let bucket = byMonth.get(mKey);
    if (!bucket) {
      bucket = {
        key: mKey,
        label: SHORT_MONTHS[monthNum] ?? mKey,
        tooltipTitle: `${SHORT_MONTHS[monthNum] ?? ''} ${mKey.slice(0, 4)}`,
        totalSeconds: 0,
        taskCount: 0,
        segments: [],
        projMap: new Map()
      };
      byMonth.set(mKey, bucket);
    }
    bucket.totalSeconds += d.totalSeconds;
    bucket.taskCount += d.taskCount;
    for (const p of d.byProject) {
      const pk = p.projectId ?? '__none__';
      const existing = bucket.projMap.get(pk) ?? { name: p.name, color: p.color, seconds: 0 };
      existing.seconds += p.seconds;
      bucket.projMap.set(pk, existing);
    }
  }

  return {
    modeLabel: 'Monthly hours',
    buckets: Array.from(byMonth.values()).map(({ projMap, ...rest }) => ({
      ...rest,
      segments: Array.from(projMap.values()).sort((a, b) => b.seconds - a.seconds)
    }))
  };
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  profileId,
  profileName,
  today,
  timeFormat,
  projects,
  onError
}) => {
  const initial = getPresetBounds('this-month', today);
  const [preset, setPreset] = useState<DatePreset>('this-month');
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);

  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);
  const [hoveredProjKey, setHoveredProjKey] = useState<string | null>(null);
  const [hoveredHeatDate, setHoveredHeatDate] = useState<{
    date: string;
    totalSeconds: number;
    taskCount: number;
  } | null>(null);
  const [sortCol, setSortCol] = useState<TaskSortCol>('actual');
  const [sortAsc, setSortAsc] = useState(false);
  const [showAllTasks, setShowAllTasks] = useState(false);

  const applyPreset = (next: DatePreset) => {
    setPreset(next);
    if (next !== 'custom') {
      const b = getPresetBounds(next, today);
      setStartDate(b.startDate);
      setEndDate(b.endDate);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void window.ptt
      .getReportData({
        profileId,
        startDate,
        endDate,
        sectionIds: selectedSectionIds,
        projectIds: selectedProjectIds
      })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          onError(err instanceof Error ? err.message : 'Failed to load reports.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [profileId, startDate, endDate, selectedSectionIds, selectedProjectIds, onError]);

  const toggleSection = (id: string) => {
    setSelectedSectionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleProject = (id: string) => {
    setSelectedProjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const { buckets, modeLabel } = useMemo(
    () => (data ? bucketDailyPoints(data.daily) : { buckets: [], modeLabel: 'Daily hours' }),
    [data]
  );

  const maxBucketSeconds = useMemo(() => {
    const maxVal = Math.max(0, ...buckets.map((b) => b.totalSeconds));
    return maxVal > 0 ? maxVal * 1.12 : 3600;
  }, [buckets]);

  const avgBucketSeconds = useMemo(() => {
    if (buckets.length === 0) return 0;
    return buckets.reduce((s, b) => s + b.totalSeconds, 0) / buckets.length;
  }, [buckets]);

  // Build SVG Donut arcs
  const donutSlices = useMemo(() => {
    if (!data || data.totalActualSeconds <= 0) return [];
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return data.byProject
      .filter((p) => p.actualSeconds > 0)
      .map((p) => {
        const key = p.projectId ?? '__none__';
        const frac = p.actualSeconds / data.totalActualSeconds;
        const len = frac * circumference;
        const slice = { key, project: p, dashArray: `${len} ${circumference}`, dashOffset: -offset };
        offset += len;
        return slice;
      });
  }, [data]);

  const hoveredProject: ReportProjectBreakdown | null = useMemo(() => {
    if (!data || !hoveredProjKey) return null;
    return data.byProject.find((p) => (p.projectId ?? '__none__') === hoveredProjKey) ?? null;
  }, [data, hoveredProjKey]);

  // Build Heatmap weeks (columns of 7 days Mon..Sun)
  const heatmapWeeks = useMemo(() => {
    if (!data || data.heatmap.length === 0) return [];
    const firstDate = parseLocalDate(data.heatmap[0].date);
    const padBefore = (firstDate.getDay() + 6) % 7; // Mon=0..Sun=6
    const cells: Array<{ date: string; totalSeconds: number; taskCount: number } | null> = [
      ...Array.from({ length: padBefore }, () => null),
      ...data.heatmap
    ];
    const weeks: Array<typeof cells> = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [data]);

  const maxHeatSeconds = useMemo(() => {
    if (!data) return 3600;
    return Math.max(3600, ...data.heatmap.map((h) => h.totalSeconds));
  }, [data]);

  const getHeatLevel = (seconds: number): number => {
    if (seconds <= 0) return 0;
    const ratio = seconds / maxHeatSeconds;
    if (ratio < 0.25) return 1;
    if (ratio < 0.5) return 2;
    if (ratio < 0.78) return 3;
    return 4;
  };

  // Delta vs previous equal period
  const periodDelta = useMemo(() => {
    if (!data) return null;
    const diff = data.totalActualSeconds - data.prevPeriodActualSeconds;
    if (data.prevPeriodActualSeconds === 0) {
      if (data.totalActualSeconds === 0) return { text: 'No change vs prev', tone: 'neutral' as const };
      return { text: 'New vs prev period', tone: 'up' as const };
    }
    const pct = Math.round((diff / data.prevPeriodActualSeconds) * 100);
    if (pct === 0) return { text: 'Same as prev period', tone: 'neutral' as const };
    return {
      text: `${pct > 0 ? '▲ +' : '▼ '}${pct}% vs prev`,
      tone: pct > 0 ? ('up' as const) : ('down' as const)
    };
  }, [data]);

  const hasEstimates = Boolean(data && data.totalEstimatedSeconds > 0);
  const maxWeekdaySeconds = useMemo(() => {
    if (!data) return 3600;
    return Math.max(1, ...data.weekdays.map((w) => w.totalSeconds));
  }, [data]);

  const sortedTasks = useMemo(() => {
    if (!data) return [];
    const copy = [...data.tasks];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortCol === 'actual') cmp = a.actualSeconds - b.actualSeconds;
      else if (sortCol === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortCol === 'project') cmp = a.projectName.localeCompare(b.projectName);
      else cmp = a.title.localeCompare(b.title);
      return sortAsc ? cmp : -cmp;
    });
    return showAllTasks ? copy : copy.slice(0, 25);
  }, [data, sortCol, sortAsc, showAllTasks]);

  const handleSortHeader = (col: TaskSortCol) => {
    if (sortCol === col) setSortAsc((a) => !a);
    else {
      setSortCol(col);
      setSortAsc(col === 'project' || col === 'title');
    }
  };

  const hasActiveFilters = selectedSectionIds.length > 0 || selectedProjectIds.length > 0;
  const maxTaskSeconds = data ? Math.max(1, ...data.tasks.map((t) => t.actualSeconds)) : 1;

  return (
    <main className="reports-shell">
      <div className="reports-container">
        {/* Header & Filters */}
        <div className="reports-header-card">
          <div className="reports-title-row">
            <div>
              <h1 className="reports-title">Reports &amp; Insights</h1>
              <p className="reports-subtitle">
                {profileName} · {formatShortDate(startDate)} – {formatShortDate(endDate)}
                {hasActiveFilters && ' · Filtered'}
              </p>
            </div>

            <div className="reports-presets">
              {(
                [
                  ['this-month', 'This Month'],
                  ['last-month', 'Last Month'],
                  ['7d', '7 Days'],
                  ['30d', '30 Days'],
                  ['this-year', 'This Year'],
                  ['custom', 'Custom']
                ] as Array<[DatePreset, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`preset-btn ${preset === key ? 'is-active' : ''}`}
                  onClick={() => applyPreset(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {preset === 'custom' && (
            <div className="reports-custom-dates">
              <label>
                <span>From</span>
                <input
                  type="date"
                  className="field-input"
                  value={startDate}
                  onChange={(e) => e.target.value && setStartDate(e.target.value)}
                />
              </label>
              <label>
                <span>To</span>
                <input
                  type="date"
                  className="field-input"
                  value={endDate}
                  onChange={(e) => e.target.value && setEndDate(e.target.value)}
                />
              </label>
            </div>
          )}

          <div className="reports-filter-rows">
            <div className="filter-group">
              <span className="filter-label">Sections</span>
              <div className="filter-chips">
                <button
                  type="button"
                  className={`filter-chip ${selectedSectionIds.length === 0 ? 'is-selected' : ''}`}
                  onClick={() => setSelectedSectionIds([])}
                >
                  All
                </button>
                {(data?.availableSections ?? []).map((sec) => {
                  const active = selectedSectionIds.includes(sec.id);
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      className={`filter-chip ${active ? 'is-selected' : ''}`}
                      onClick={() => toggleSection(sec.id)}
                    >
                      <span className="project-color-dot" style={{ backgroundColor: sec.color }} />
                      <span>
                        {sec.name}
                        {sec.isDeleted ? ' (del)' : !sec.isActive ? ' (off)' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="filter-group">
              <span className="filter-label">Projects</span>
              <div className="filter-chips">
                <button
                  type="button"
                  className={`filter-chip ${selectedProjectIds.length === 0 ? 'is-selected' : ''}`}
                  onClick={() => setSelectedProjectIds([])}
                >
                  All
                </button>
                <button
                  type="button"
                  className={`filter-chip ${selectedProjectIds.includes('__none__') ? 'is-selected' : ''}`}
                  onClick={() => toggleProject('__none__')}
                >
                  <span className="project-color-dot" style={{ backgroundColor: '#94a3b8' }} />
                  <span>Unassigned</span>
                </button>
                {projects.map((p) => {
                  const active = selectedProjectIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`filter-chip ${active ? 'is-selected' : ''}`}
                      onClick={() => toggleProject(p.id)}
                    >
                      <span className="project-color-dot" style={{ backgroundColor: p.color }} />
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {loading && !data ? (
          <div className="report-card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
            Loading report data…
          </div>
        ) : data ? (
          <>
            {/* KPI Summary Cards */}
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Total Hours</span>
                <span className="kpi-value tabular">{formatDuration(data.totalActualSeconds, timeFormat)}</span>
                {periodDelta && (
                  <span className={`kpi-delta is-${periodDelta.tone}`}>{periodDelta.text}</span>
                )}
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Active Days</span>
                <span className="kpi-value tabular">
                  {data.activeDays}
                  <span className="kpi-value-sub"> / {data.totalDays}</span>
                </span>
                <div className="kpi-mini-bar">
                  <div
                    className="kpi-mini-fill"
                    style={{ width: `${Math.min(100, (data.activeDays / data.totalDays) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Avg / Active Day</span>
                <span className="kpi-value tabular">
                  {formatDuration(data.avgPerActiveDaySeconds, timeFormat)}
                </span>
                <span className="kpi-meta tabular">
                  {formatDuration(data.avgPerCalendarDaySeconds, timeFormat)} / calendar day
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Tasks Logged</span>
                <span className="kpi-value tabular">{data.taskCount}</span>
                <span className="kpi-meta">
                  {data.byProject.filter((p) => p.actualSeconds > 0).length} active project
                  {data.byProject.filter((p) => p.actualSeconds > 0).length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Top Project</span>
                {data.topProject && data.topProject.actualSeconds > 0 ? (
                  <>
                    <span className="kpi-value kpi-value-text">
                      <span
                        className="project-color-dot"
                        style={{ backgroundColor: data.topProject.color, width: 9, height: 9 }}
                      />
                      <span>{data.topProject.name}</span>
                    </span>
                    <span className="kpi-meta tabular">
                      {formatDuration(data.topProject.actualSeconds, timeFormat)} (
                      {data.topProject.sharePercent.toFixed(0)}%)
                    </span>
                  </>
                ) : (
                  <>
                    <span className="kpi-value kpi-value-text" style={{ color: 'var(--text-muted)' }}>—</span>
                    <span className="kpi-meta">No hours logged yet</span>
                  </>
                )}
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Busiest Day &amp; Streak</span>
                {data.busiestDay ? (
                  <>
                    <span className="kpi-value tabular">
                      {formatDuration(data.busiestDay.seconds, timeFormat)}
                    </span>
                    <span className="kpi-meta">
                      {formatShortDate(data.busiestDay.date)} · {data.longestStreakDays}d streak
                    </span>
                  </>
                ) : (
                  <>
                    <span className="kpi-value kpi-value-text" style={{ color: 'var(--text-muted)' }}>—</span>
                    <span className="kpi-meta">0d streak</span>
                  </>
                )}
              </div>
            </div>

            {/* Daily / Monthly Stacked Trend Chart */}
            <div className="report-card">
              <div className="report-card-head">
                <div>
                  <h2 className="report-card-title">{modeLabel} by Project</h2>
                  <p className="report-card-sub">
                    Stacked actual hours · Dashed line marks average (
                    {formatDuration(Math.round(avgBucketSeconds), timeFormat)})
                  </p>
                </div>
                {hoveredBucketIdx !== null && buckets[hoveredBucketIdx] && (
                  <div className="chart-hover-summary">
                    <strong>{buckets[hoveredBucketIdx].tooltipTitle}:</strong>{' '}
                    <span className="tabular">
                      {formatDuration(buckets[hoveredBucketIdx].totalSeconds, timeFormat)}
                    </span>{' '}
                    <span style={{ color: 'var(--text-muted)' }}>
                      ({buckets[hoveredBucketIdx].taskCount} task
                      {buckets[hoveredBucketIdx].taskCount === 1 ? '' : 's'})
                    </span>
                    {buckets[hoveredBucketIdx].segments.slice(0, 3).map((s) => (
                      <span key={s.name} className="hover-seg">
                        <span className="project-color-dot" style={{ backgroundColor: s.color }} />
                        {s.name} {formatDuration(s.seconds, timeFormat)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="trend-chart-wrap">
                <svg viewBox="0 0 920 220" className="trend-svg" preserveAspectRatio="none">
                  {/* Horizontal guide lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = 18 + (1 - t) * 168;
                    return (
                      <line
                        key={t}
                        x1="44"
                        y1={y}
                        x2="908"
                        y2={y}
                        stroke="var(--border)"
                        strokeWidth="1"
                        strokeDasharray={t === 0 ? undefined : '3 3'}
                      />
                    );
                  })}

                  {/* Y-axis labels */}
                  {[0, 0.5, 1].map((t) => {
                    const y = 18 + (1 - t) * 168 + 4;
                    return (
                      <text
                        key={t}
                        x="38"
                        y={y}
                        textAnchor="end"
                        fontSize="10"
                        fill="var(--text-muted)"
                      >
                        {formatDuration(Math.round(maxBucketSeconds * t), timeFormat)}
                      </text>
                    );
                  })}

                  {/* Bars */}
                  {buckets.map((b, i) => {
                    const slotW = (908 - 48) / Math.max(1, buckets.length);
                    const barW = Math.max(4, Math.min(34, slotW * 0.68));
                    const x = 48 + i * slotW + (slotW - barW) / 2;
                    let currY = 186;
                    const labelEvery = buckets.length <= 12 ? 1 : buckets.length <= 20 ? 2 : Math.ceil(buckets.length / 10);

                    return (
                      <g
                        key={b.key}
                        onMouseEnter={() => setHoveredBucketIdx(i)}
                        onMouseLeave={() => setHoveredBucketIdx(null)}
                        style={{ cursor: 'pointer' }}
                      >
                        <rect
                          x={48 + i * slotW}
                          y={14}
                          width={slotW}
                          height={176}
                          fill={hoveredBucketIdx === i ? 'var(--bg-hover)' : 'transparent'}
                          opacity={0.7}
                          rx="3"
                        />
                        {b.segments.map((seg) => {
                          const h = (seg.seconds / maxBucketSeconds) * 168;
                          currY -= h;
                          return (
                            <rect
                              key={seg.name}
                              x={x}
                              y={currY}
                              width={barW}
                              height={Math.max(1, h)}
                              fill={seg.color}
                              rx="1.5"
                            />
                          );
                        })}
                        {(i % labelEvery === 0 || i === buckets.length - 1) && (
                          <text
                            x={x + barW / 2}
                            y={204}
                            textAnchor="middle"
                            fontSize="9.5"
                            fill="var(--text-muted)"
                          >
                            {b.label}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Average line */}
                  {avgBucketSeconds > 0 && (
                    <line
                      x1="44"
                      y1={186 - (avgBucketSeconds / maxBucketSeconds) * 168}
                      x2="908"
                      y2={186 - (avgBucketSeconds / maxBucketSeconds) * 168}
                      stroke="var(--accent)"
                      strokeWidth="1.5"
                      strokeDasharray="5 4"
                      opacity="0.85"
                    />
                  )}
                </svg>
              </div>
            </div>

            {/* Project Breakdown: Donut + Ranked List */}
            <div className="report-card">
              <div className="report-card-head">
                <div>
                  <h2 className="report-card-title">Hours by Project</h2>
                  <p className="report-card-sub">
                    Hover a slice to inspect · Click a project row to filter the dashboard
                  </p>
                </div>
              </div>

              {data.byProject.length === 0 ? (
                <p className="hint-text" style={{ padding: '16px 0' }}>
                  No tasks match the selected filters.
                </p>
              ) : (
                <div className="project-split">
                  <div className="donut-wrap">
                    <svg viewBox="0 0 150 150" className="donut-svg">
                      <circle
                        cx="75"
                        cy="75"
                        r="58"
                        fill="none"
                        stroke="var(--bg-hover)"
                        strokeWidth="18"
                      />
                      {donutSlices.map((s) => (
                        <circle
                          key={s.key}
                          cx="75"
                          cy="75"
                          r="58"
                          fill="none"
                          stroke={s.project.color}
                          strokeWidth={hoveredProjKey === s.key ? 22 : 18}
                          strokeDasharray={s.dashArray}
                          strokeDashoffset={s.dashOffset}
                          transform="rotate(-90 75 75)"
                          style={{
                            transition: 'stroke-width 0.14s ease, opacity 0.14s ease',
                            opacity: hoveredProjKey && hoveredProjKey !== s.key ? 0.45 : 1,
                            cursor: 'pointer'
                          }}
                          onMouseEnter={() => setHoveredProjKey(s.key)}
                          onMouseLeave={() => setHoveredProjKey(null)}
                          onClick={() => toggleProject(s.key)}
                        />
                      ))}
                    </svg>
                    <div className="donut-center">
                      <span className="donut-total tabular">
                        {formatDuration(
                          hoveredProject ? hoveredProject.actualSeconds : data.totalActualSeconds,
                          timeFormat
                        )}
                      </span>
                      <span className="donut-caption">
                        {hoveredProject
                          ? `${hoveredProject.name} (${hoveredProject.sharePercent.toFixed(0)}%)`
                          : 'Total hours'}
                      </span>
                    </div>
                  </div>

                  <div className="rank-list">
                    {data.byProject.map((p) => {
                      const key = p.projectId ?? '__none__';
                      const isFiltered = selectedProjectIds.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`rank-row ${isFiltered ? 'is-selected' : ''}`}
                          onMouseEnter={() => setHoveredProjKey(key)}
                          onMouseLeave={() => setHoveredProjKey(null)}
                          onClick={() => toggleProject(key)}
                        >
                          <div className="rank-row-top">
                            <span className="rank-name">
                              <span className="project-color-dot" style={{ backgroundColor: p.color }} />
                              <span>{p.name}</span>
                              <span className="rank-count">{p.taskCount} tasks</span>
                            </span>
                            <span className="rank-vals tabular">
                              <strong>{formatDuration(p.actualSeconds, timeFormat)}</strong>
                              <span className="rank-pct">{p.sharePercent.toFixed(1)}%</span>
                            </span>
                          </div>
                          <div className="rank-bar-track">
                            <div
                              className="rank-bar-fill"
                              style={{
                                width: `${Math.max(p.actualSeconds > 0 ? 1.5 : 0, p.sharePercent)}%`,
                                backgroundColor: p.color
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Section Breakdown + Weekday Pattern */}
            <div className="report-two-col">
              <div className="report-card">
                <div className="report-card-head">
                  <div>
                    <h2 className="report-card-title">Hours by Section</h2>
                    <p className="report-card-sub">Distribution across workflow sections</p>
                  </div>
                </div>

                {data.totalActualSeconds > 0 && (
                  <div className="stacked-pill-bar">
                    {data.bySection
                      .filter((s) => s.actualSeconds > 0)
                      .map((s) => (
                        <div
                          key={s.sectionId}
                          style={{ width: `${s.sharePercent}%`, backgroundColor: s.color }}
                          title={`${s.name}: ${formatDuration(s.actualSeconds, timeFormat)} (${s.sharePercent.toFixed(1)}%)`}
                        />
                      ))}
                  </div>
                )}

                <div className="rank-list">
                  {data.bySection.length === 0 ? (
                    <p className="hint-text">No section data in this range.</p>
                  ) : (
                    data.bySection.map((s) => (
                      <div key={s.sectionId} className="rank-row is-static">
                        <div className="rank-row-top">
                          <span className="rank-name">
                            <span className="project-color-dot" style={{ backgroundColor: s.color }} />
                            <span>
                              {s.name}
                              {s.isDeleted ? ' (del)' : !s.isActive ? ' (off)' : ''}
                            </span>
                            <span className="rank-count">{s.taskCount} tasks</span>
                          </span>
                          <span className="rank-vals tabular">
                            <strong>{formatDuration(s.actualSeconds, timeFormat)}</strong>
                            <span className="rank-pct">{s.sharePercent.toFixed(1)}%</span>
                          </span>
                        </div>
                        <div className="rank-bar-track">
                          <div
                            className="rank-bar-fill"
                            style={{
                              width: `${Math.max(s.actualSeconds > 0 ? 1.5 : 0, s.sharePercent)}%`,
                              backgroundColor: s.color
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="report-card">
                <div className="report-card-head">
                  <div>
                    <h2 className="report-card-title">Weekday Pattern</h2>
                    <p className="report-card-sub">Total hours logged per day of the week</p>
                  </div>
                </div>

                <div className="weekday-chart">
                  {data.weekdays.map((w) => {
                    const pct = (w.totalSeconds / maxWeekdaySeconds) * 100;
                    const isPeak = w.totalSeconds > 0 && w.totalSeconds === maxWeekdaySeconds;
                    return (
                      <div
                        key={w.label}
                        className="weekday-col"
                        title={`${w.label}: ${formatDuration(w.totalSeconds, timeFormat)} total (${formatDuration(w.avgSeconds, timeFormat)} avg)`}
                      >
                        <span className="weekday-val tabular">
                          {w.totalSeconds > 0 ? formatDuration(w.totalSeconds, timeFormat) : ''}
                        </span>
                        <div className="weekday-bar-track">
                          <div
                            className={`weekday-bar ${isPeak ? 'is-peak' : ''}`}
                            style={{ height: `${Math.max(w.totalSeconds > 0 ? 4 : 0, pct)}%` }}
                          />
                        </div>
                        <span className="weekday-label">{w.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Activity Heatmap (16 weeks) */}
            <div className="report-card">
              <div className="report-card-head">
                <div>
                  <h2 className="report-card-title">Activity Heatmap</h2>
                  <p className="report-card-sub">Last 16 weeks of logged hours</p>
                </div>
                {hoveredHeatDate && (
                  <div className="chart-hover-summary">
                    <strong>{formatShortDate(hoveredHeatDate.date)}:</strong>{' '}
                    <span className="tabular">
                      {formatDuration(hoveredHeatDate.totalSeconds, timeFormat)}
                    </span>{' '}
                    <span style={{ color: 'var(--text-muted)' }}>
                      ({hoveredHeatDate.taskCount} task{hoveredHeatDate.taskCount === 1 ? '' : 's'})
                    </span>
                  </div>
                )}
              </div>

              <div className="heatmap-scroll">
                <div className="heatmap-grid">
                  {heatmapWeeks.map((week, wi) => (
                    <div key={wi} className="heatmap-week">
                      {week.map((cell, di) =>
                        cell ? (
                          <div
                            key={cell.date}
                            className={`heatmap-cell lvl-${getHeatLevel(cell.totalSeconds)}`}
                            onMouseEnter={() => setHoveredHeatDate(cell)}
                            onMouseLeave={() => setHoveredHeatDate(null)}
                            title={`${cell.date}: ${formatDuration(cell.totalSeconds, timeFormat)} (${cell.taskCount} tasks)`}
                          />
                        ) : (
                          <div key={`pad-${wi}-${di}`} className="heatmap-cell is-pad" />
                        )
                      )}
                    </div>
                  ))}
                </div>
                <div className="heatmap-legend">
                  <span>Less</span>
                  {[0, 1, 2, 3, 4].map((lvl) => (
                    <span key={lvl} className={`heatmap-cell lvl-${lvl}`} />
                  ))}
                  <span>More</span>
                </div>
              </div>
            </div>

            {/* Estimate vs Actual (only when estimates exist) */}
            {hasEstimates && (
              <div className="report-card">
                <div className="report-card-head">
                  <div>
                    <h2 className="report-card-title">Estimated vs. Actual</h2>
                    <p className="report-card-sub">
                      Total Est: <strong className="tabular">{formatDuration(data.totalEstimatedSeconds, timeFormat)}</strong>{' '}
                      · Total Actual: <strong className="tabular">{formatDuration(data.totalActualSeconds, timeFormat)}</strong>
                    </p>
                  </div>
                  {(() => {
                    const diff = data.totalActualSeconds - data.totalEstimatedSeconds;
                    const label =
                      diff === 0
                        ? 'On target'
                        : diff < 0
                          ? `Under by ${formatDuration(Math.abs(diff), timeFormat)}`
                          : `Over by ${formatDuration(diff, timeFormat)}`;
                    return (
                      <span className={`variance-pill ${diff <= 0 ? 'is-under' : 'is-over'}`}>
                        {label}
                      </span>
                    );
                  })()}
                </div>

                <div className="est-compare-list">
                  {data.byProject
                    .filter((p) => p.estimatedSeconds > 0 || p.actualSeconds > 0)
                    .map((p) => {
                      const maxVal = Math.max(1, p.estimatedSeconds, p.actualSeconds);
                      return (
                        <div key={p.projectId ?? '__none__'} className="est-compare-row">
                          <div className="est-compare-label">
                            <span className="project-color-dot" style={{ backgroundColor: p.color }} />
                            <span>{p.name}</span>
                          </div>
                          <div className="est-compare-bars">
                            <div className="est-bar-line">
                              <span className="est-bar-tag">Est</span>
                              <div className="rank-bar-track">
                                <div
                                  className="rank-bar-fill is-est-bar"
                                  style={{ width: `${(p.estimatedSeconds / maxVal) * 100}%` }}
                                />
                              </div>
                              <span className="est-bar-val tabular">
                                {formatDuration(p.estimatedSeconds, timeFormat)}
                              </span>
                            </div>
                            <div className="est-bar-line">
                              <span className="est-bar-tag">Act</span>
                              <div className="rank-bar-track">
                                <div
                                  className="rank-bar-fill"
                                  style={{
                                    width: `${(p.actualSeconds / maxVal) * 100}%`,
                                    backgroundColor: p.color
                                  }}
                                />
                              </div>
                              <span className="est-bar-val tabular">
                                {formatDuration(p.actualSeconds, timeFormat)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Top Tasks Table */}
            <div className="report-card">
              <div className="report-card-head">
                <div>
                  <h2 className="report-card-title">Tasks Breakdown</h2>
                  <p className="report-card-sub">
                    Showing {sortedTasks.length} of {data.tasks.length} task entries
                  </p>
                </div>
                {data.tasks.length > 25 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowAllTasks((v) => !v)}
                  >
                    {showAllTasks ? 'Show top 25' : `Show all (${data.tasks.length})`}
                  </button>
                )}
              </div>

              {data.tasks.length === 0 ? (
                <p className="hint-text">No tasks found for this period.</p>
              ) : (
                <div className="report-table-wrap">
                  <table className="report-table">
                    <thead>
                      <tr>
                        <th onClick={() => handleSortHeader('date')}>
                          Date {sortCol === 'date' ? (sortAsc ? '↑' : '↓') : ''}
                        </th>
                        <th onClick={() => handleSortHeader('project')}>
                          Project {sortCol === 'project' ? (sortAsc ? '↑' : '↓') : ''}
                        </th>
                        <th>Section</th>
                        <th onClick={() => handleSortHeader('title')}>
                          Task {sortCol === 'title' ? (sortAsc ? '↑' : '↓') : ''}
                        </th>
                        {hasEstimates && <th className="num">Est</th>}
                        <th className="num" onClick={() => handleSortHeader('actual')}>
                          Hours {sortCol === 'actual' ? (sortAsc ? '↑' : '↓') : ''}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedTasks.map((t) => (
                        <tr key={t.id}>
                          <td className="tabular nowrap" style={{ color: 'var(--text-secondary)' }}>
                            {formatShortDate(t.date)}
                          </td>
                          <td className="nowrap">
                            <span className="dropdown-project-option">
                              <span
                                className="project-color-dot"
                                style={{ backgroundColor: t.projectColor }}
                              />
                              <span>{t.projectName}</span>
                            </span>
                          </td>
                          <td className="nowrap">
                            <span
                              className="report-sec-pill"
                              style={{
                                borderColor: t.sectionColor,
                                color: 'var(--text-primary)'
                              }}
                            >
                              {t.sectionName}
                            </span>
                          </td>
                          <td>{t.title}</td>
                          {hasEstimates && (
                            <td className="num tabular" style={{ color: 'var(--text-muted)' }}>
                              {t.estimatedSeconds > 0
                                ? formatDuration(t.estimatedSeconds, timeFormat)
                                : '—'}
                            </td>
                          )}
                          <td className="num tabular">
                            <div className="table-hour-cell">
                              <div className="table-hour-bar">
                                <div
                                  style={{
                                    width: `${(t.actualSeconds / maxTaskSeconds) * 100}%`,
                                    backgroundColor: t.projectColor
                                  }}
                                />
                              </div>
                              <strong>{formatDuration(t.actualSeconds, timeFormat)}</strong>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
};
