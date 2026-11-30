import { CANVAS_H, CANVAS_W } from '@/engine/Canvas';
import { SAFE } from '@/engine/Frame';

/**
 * Brand intro: everything you may want to change later lives here (text, colours, formats, timing constants).
 * Per-concept timelines are the `T` constants at the top of each file in ./concepts.
 */

export const FPS = 30;
export const DURATION = 4; // seconds
export const FRAME_COUNT = FPS * DURATION; // 120 frames, t = 0 .. 119/30
export const FINAL_T = (FRAME_COUNT - 1) / FPS;
/**
 * Pace: the concepts' `T` timelines are written in "story seconds"; one story second lasts `PACE` real seconds.
 * Raise it to slow every beat and the brand reveal down, lower it to speed them up. The tail after the last beat is the final hold.
 */
export const PACE = 1.8;
/** Length of the clip in story seconds (what `t` runs to inside a concept). */
export const STORY_END = DURATION / PACE;

export type FormatId = 'vertical' | 'square';
export interface Safe {
  l: number;
  t: number;
  r: number;
  b: number;
}
export interface FormatDef {
  id: FormatId;
  label: string;
  w: number;
  h: number;
  safe: Safe;
}

/** Vertical re-uses the studio's Instagram safe area; square uses an even 90px margin. */
export const FORMATS: Record<FormatId, FormatDef> = {
  vertical: {
    id: 'vertical',
    label: 'Vertical 9:16',
    w: CANVAS_W,
    h: CANVAS_H,
    safe: { l: SAFE.side, r: SAFE.side, t: SAFE.top, b: SAFE.bottom },
  },
  square: { id: 'square', label: 'Square 1:1', w: 1080, h: 1080, safe: { l: 90, r: 90, t: 90, b: 90 } },
};

export interface IntroColors {
  bg: string;
  text: string;
  accent: string;
  muted: string;
}

export interface IntroConfig {
  brand: { line1: string; line2: string; by: string; handle: string; showHandle: boolean };
  colors: IntroColors;
  /** Words used by the concepts. Edit here to change the copy. */
  copy: {
    c1: string[];
    c3: { a: string; b: string; c: string; d: string };
    c4: { words: string[]; stamp: string };
    c5: string[];
  };
}

export const DEFAULT_CONFIG: IntroConfig = {
  brand: { line1: 'BUSINESS', line2: 'UNFILTERED', by: 'BY DEVEN', handle: '@businessunfilteredbydeven', showHandle: false },
  colors: { bg: '#111111', text: '#FFFFFF', accent: '#FFDE59', muted: '#BDBDBD' },
  copy: {
    c1: ['IDEA', 'INVESTMENT', 'EXECUTION', 'REALITY'],
    c3: { a: 'INVESTMENT', b: 'EXECUTION', c: 'GUARANTEED', d: 'PROFIT' },
    c4: { words: ['HYPE', 'CLAIMS', 'PROMISES'], stamp: 'UNFILTERED' },
    c5: ['IDEAS.', 'NUMBERS.', 'REALITY.'],
  },
};

/** Fill in any missing keys from older saved settings. */
export function mergeConfig(saved: Partial<IntroConfig> | undefined): IntroConfig {
  const d = DEFAULT_CONFIG;
  return {
    brand: { ...d.brand, ...(saved?.brand ?? {}) },
    colors: { ...d.colors, ...(saved?.colors ?? {}) },
    copy: {
      c1: saved?.copy?.c1?.length ? saved.copy.c1 : d.copy.c1,
      c3: { ...d.copy.c3, ...(saved?.copy?.c3 ?? {}) },
      c4: { ...d.copy.c4, ...(saved?.copy?.c4 ?? {}), words: saved?.copy?.c4?.words?.length ? saved.copy.c4.words : d.copy.c4.words },
      c5: saved?.copy?.c5?.length ? saved.copy.c5 : d.copy.c5,
    },
  };
}

export type ConceptId = 'idea-to-reality' | 'personal-brand' | 'business-equation' | 'unfiltered-stamp' | 'lens-reveal';
