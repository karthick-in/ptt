/**
 * Returns local calendar date string YYYY-MM-DD for a Date object (default: now).
 */
export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a local Date at midday (avoids DST edge cases).
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

/**
 * Adds deltaDays to a YYYY-MM-DD string and returns YYYY-MM-DD.
 */
export function addDays(dateStr: string, deltaDays: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateString(d);
}

/**
 * Builds an inclusive list of YYYY-MM-DD dates from startDate to endDate.
 */
export function dateRange(startDate: string, endDate: string): string[] {
  const result: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    result.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return result;
}

/**
 * Returns YYYY-MM for a YYYY-MM-DD date string.
 */
export function toMonthString(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/**
 * Returns startDate and endDate (YYYY-MM-DD) for a given YYYY-MM month string.
 */
export function getMonthBounds(monthStr: string): { startDate: string; endDate: string } {
  const [y, m] = monthStr.split('-').map(Number);
  const first = new Date(y, m - 1, 1, 12, 0, 0, 0);
  const last = new Date(y, m, 0, 12, 0, 0, 0);
  return {
    startDate: toLocalDateString(first),
    endDate: toLocalDateString(last)
  };
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats a YYYY-MM-DD string for a day column heading.
 */
export function formatDayHeading(
  dateStr: string,
  todayStr: string
): { label: string; sublabel: string; relation: 'past' | 'today' | 'tomorrow' | 'future' } {
  const d = parseLocalDate(dateStr);
  const sublabel = `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  const yesterdayStr = addDays(todayStr, -1);
  const tomorrowStr = addDays(todayStr, 1);

  if (dateStr === todayStr) {
    return { label: 'Today', sublabel, relation: 'today' };
  }
  if (dateStr === yesterdayStr) {
    return { label: 'Yesterday', sublabel, relation: 'past' };
  }
  if (dateStr === tomorrowStr) {
    return { label: 'Tomorrow', sublabel, relation: 'tomorrow' };
  }
  return {
    label: `${MONTHS[d.getMonth()]} ${d.getDate()}`,
    sublabel: `${WEEKDAYS[d.getDay()]}, ${d.getFullYear()}`,
    relation: dateStr < todayStr ? 'past' : 'future'
  };
}
