export interface ColorPreset {
  name: string;
  hex: string;
}

export const SECTION_COLOR_PRESETS: ColorPreset[] = [
  { name: 'Blue', hex: '#3b66d4' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Slate', hex: '#64748b' }
];

export const PROJECT_COLOR_PRESETS: ColorPreset[] = [
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Purple', hex: '#7c3aed' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Cyan', hex: '#0891b2' },
  { name: 'Orange', hex: '#ea580c' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Lime', hex: '#65a30d' },
  { name: 'Pink', hex: '#db2777' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Slate', hex: '#475569' }
];

export const DEFAULT_TODO_COLOR = '#3b66d4';
export const DEFAULT_DONE_COLOR = '#16a34a';

export function normalizeHexColor(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  return fallback;
}

export function pickDefaultSectionColor(name: string, index: number): string {
  const upper = name.trim().toUpperCase();
  if (upper === 'TODO' || upper === 'TO DO') return DEFAULT_TODO_COLOR;
  if (upper === 'DAILY DONE' || upper === 'DONE') return DEFAULT_DONE_COLOR;
  return SECTION_COLOR_PRESETS[index % SECTION_COLOR_PRESETS.length].hex;
}

export function pickRandomProjectColor(existingColors: string[]): string {
  const used = new Set(existingColors.map((c) => c.toLowerCase()));
  const unused = PROJECT_COLOR_PRESETS.filter((p) => !used.has(p.hex.toLowerCase()));
  const pool = unused.length > 0 ? unused : PROJECT_COLOR_PRESETS;
  return pool[Math.floor(Math.random() * pool.length)].hex;
}

/**
 * Converts a #rrggbb hex string into an rgba() CSS string for soft tints & borders.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const safe = normalizeHexColor(hex, DEFAULT_TODO_COLOR);
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
