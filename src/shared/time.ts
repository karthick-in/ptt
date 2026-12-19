import type { TimeFormat, TaskTimerState } from './types';

/**
 * Formats integer seconds into either H:MM (e.g. 2:30) or decimal hours (e.g. 2.50).
 */
export function formatDuration(seconds: number, format: TimeFormat): string {
  const safe = Math.max(0, Math.round(seconds));
  if (format === 'decimal') {
    return (safe / 3600).toFixed(2);
  }
  const totalMinutes = Math.round(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Formats integer seconds for compact task display, returning '' for zero when requested.
 */
export function formatDurationOrEmpty(seconds: number, format: TimeFormat): string {
  if (!seconds || seconds <= 0) return '';
  return formatDuration(seconds, format);
}

/**
 * Formats elapsed milliseconds into HH:MM:SS for the stopwatch readout.
 */
export function formatStopwatch(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Computes current elapsed milliseconds for a timer state given current epoch ms.
 */
export function computeElapsedMs(
  timer: Pick<TaskTimerState, 'status' | 'accumulatedMs' | 'startedAt'> | null | undefined,
  nowMs: number
): number {
  if (!timer) return 0;
  if (timer.status === 'running' && timer.startedAt != null) {
    return timer.accumulatedMs + Math.max(0, nowMs - timer.startedAt);
  }
  return timer.accumulatedMs;
}

/**
 * Flexibly parses user-entered durations into integer seconds.
 * Accepts:
 *  - "" or "0" -> 0
 *  - "2:30", "0:45", ":45" -> H:MM
 *  - "1:02:30" -> H:MM:SS
 *  - "2.5", "0.75", "3" -> decimal hours
 *  - "90m", "45min", "45mins" -> minutes
 *  - "2h", "2hr", "2h 30m", "1h15m", "1h 15m 20s" -> compound units
 *  - "120s" -> seconds
 * Returns null if input cannot be parsed.
 */
export function parseDurationInput(raw: string): number | null {
  const input = raw.trim().toLowerCase();
  if (input === '') return 0;

  // Colon formats: H:MM, :MM, H:MM:SS
  if (input.includes(':')) {
    const parts = input.split(':');
    if (parts.length === 2) {
      const hStr = parts[0].trim();
      const mStr = parts[1].trim();
      const h = hStr === '' ? 0 : Number(hStr);
      const m = Number(mStr);
      if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0) return null;
      return Math.round(h * 3600 + m * 60);
    }
    if (parts.length === 3) {
      const h = parts[0].trim() === '' ? 0 : Number(parts[0].trim());
      const m = Number(parts[1].trim());
      const s = Number(parts[2].trim());
      if (!Number.isFinite(h) || !Number.isFinite(m) || !Number.isFinite(s) || h < 0 || m < 0 || s < 0) {
        return null;
      }
      return Math.round(h * 3600 + m * 60 + s);
    }
    return null;
  }

  // Compound unit formats: 1h 30m, 90m, 2h, 45s
  if (/[hms]/.test(input)) {
    const unitRegex = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)/g;
    let total = 0;
    let matchedAny = false;
    let leftover = input;
    let match: RegExpExecArray | null;
    while ((match = unitRegex.exec(input)) !== null) {
      matchedAny = true;
      const value = Number(match[1]);
      if (!Number.isFinite(value) || value < 0) return null;
      const unit = match[2];
      if (unit.startsWith('h')) total += value * 3600;
      else if (unit.startsWith('m')) total += value * 60;
      else if (unit.startsWith('s')) total += value;
      leftover = leftover.replace(match[0], '');
    }
    if (!matchedAny || leftover.replace(/\s+/g, '') !== '') return null;
    return Math.round(total);
  }

  // Plain decimal hours: "2.5", "3", "0.25"
  if (/^\d+(?:\.\d+)?$/.test(input)) {
    const hours = Number(input);
    if (!Number.isFinite(hours) || hours < 0) return null;
    return Math.round(hours * 3600);
  }

  return null;
}
