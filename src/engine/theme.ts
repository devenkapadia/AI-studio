import type { SeriesId } from '@/types';
import { getSeries, type Pattern } from '@/data/series';

export interface Theme {
  id: SeriesId;
  accent: string;
  accent2: string;
  pattern: Pattern;
  kicker: string;
}

export function themeFor(id: SeriesId): Theme {
  const s = getSeries(id);
  return { id, accent: s.accent, accent2: s.accent2, pattern: s.pattern, kicker: s.kicker };
}

export const COLORS = {
  bg: '#101114',
  surface: '#191B20',
  surface2: '#20232A',
  line: '#2A2D35',
  ink: '#F5F3EE',
  mute: '#A3A5AD',
  yellow: '#F7D44A',
  red: '#F05B52',
  green: '#7BD6A2',
};

export const EVIDENCE = {
  verified: { label: 'VERIFIED FACT', color: COLORS.green },
  reported: { label: 'REPORTED', color: COLORS.yellow },
  analysis: { label: 'MY ANALYSIS', color: '#8FB4FF' },
} as const;

export function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Headline size that fits 1080px canvas by text length. */
export function headlineSize(text: string, base = 124): number {
  const n = text.length;
  if (n <= 24) return base;
  if (n <= 48) return base * 0.84;
  if (n <= 90) return base * 0.68;
  if (n <= 150) return base * 0.54;
  if (n <= 230) return base * 0.44;
  return base * 0.37;
}
