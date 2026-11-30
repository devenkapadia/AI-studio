import type {
  AnimationStyle,
  FinanceData,
  FinanceKind,
  Scene,
  SceneRole,
  VisualType,
} from '@/types';
import { uid } from './ids';
import { words } from './format';
import { LAYOUTS, LAYOUT_IDS } from './layouts/registry';
import { FINANCE_META } from './layouts/financeMeta';

export { FINANCE_META };

/**
 * Per-visual metadata. Derived from the layout registry (lib/layouts/registry.ts) — edit layouts there, not here.
 * The shape is unchanged so existing callers (inspector, Studio, ScriptEditor, parser) keep working.
 */
export const VISUAL_META = Object.fromEntries(
  LAYOUT_IDS.map((id) => {
    const l = LAYOUTS[id];
    return [id, { label: l.label, hint: l.hint, defaultAnim: l.defaultAnim, needsMedia: l.needsMedia }];
  }),
) as Record<VisualType, { label: string; hint: string; defaultAnim: AnimationStyle; needsMedia?: boolean }>;

export const ROLE_LABEL: Record<SceneRole, string> = {
  hook: 'Hook',
  explanation: 'Explanation',
  question: 'Question',
  claim: 'Claim',
  reveal: 'Reveal',
  data: 'Data',
  comparison: 'Comparison',
  verdict: 'Verdict',
  lesson: 'Lesson',
  cta: 'Call to action',
};

export const ANIM_META: Record<AnimationStyle, string> = {
  fade_slide: 'Fade & slide',
  word_reveal: 'Word-by-word reveal',
  typewriter: 'Typewriter',
  keyword_highlight: 'Keyword highlight',
  number_counter: 'Number counter',
  split_reveal: 'Split-screen reveal',
  zoom_in: 'Zoom-in',
  documentary_fade: 'Documentary fade',
  timeline: 'Timeline animation',
  comparison: 'Animated comparison',
  graph: 'Graph animation',
  sequence: 'Sequence (step by step)',
  pop: 'Pop-in',
  stack: 'Stack build',
  radial: 'Radial spin-in',
  wipe_compare: 'Side-by-side sweep',
};

export function newFinance(kind: FinanceKind = 'break_even'): FinanceData {
  return {
    kind,
    title: FINANCE_META[kind].label,
    price: 0,
    variableCost: 0,
    fixedCost: 0,
    targetProfit: 0,
    items: [],
    isEstimate: true,
    note: 'Estimates based on my assumptions.',
  };
}

export function estimateDuration(text: string): number {
  const w = words(text);
  return Math.min(15, Math.max(3, Math.round(w / 2.6 + 0.8)));
}

export function createScene(input: Partial<Scene> = {}): Scene {
  const p = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Partial<Scene>;
  const visual = p.visual ?? 'animated_text';
  const spoken = p.spoken ?? '';
  return {
    id: uid(),
    role: 'explanation',
    visual,
    spoken,
    onScreen: '',
    direction: '',
    animation: VISUAL_META[visual].defaultAnim,
    transition: LAYOUTS[visual].defaultTransition,
    duration: estimateDuration(spoken || p.onScreen || ''),
    highlights: [],
    source: '',
    ...p,
  };
}

export function defaultMedia(name: string, kind: 'image' | 'video', ref: { assetId?: string; url?: string }) {
  return {
    ...ref,
    name,
    kind,
    fit: 'cover' as const,
    zoom: 1,
    x: 50,
    y: 50,
    motion: 'none' as const,
    crop: { t: 0, r: 0, b: 0, l: 0 },
  };
}

/** How many items a scene can reveal one at a time (list items, comparison rows, timeline events). 0 = not revealable. */
export function revealCount(s: Scene | undefined): number {
  if (!s) return 0;
  if (s.visual === 'list') return (s.list?.items ?? []).filter((i) => i.text).length;
  if (s.visual === 'comparison') return (s.comparison?.rows ?? []).filter((r) => r.label || r.left || r.right).length;
  if (s.visual === 'timeline') return (s.timeline ?? []).filter((e) => e.title || e.date).length;
  return LAYOUTS[s.visual]?.reveal?.(s) ?? 0;
}

/** Short labels of the revealable items, in reveal order (for the timing editor). Falls back to "Item N". */
export function revealLabels(s: Scene): string[] {
  const n = revealCount(s);
  let labels: string[] = [];
  if (s.visual === 'list') labels = (s.list?.items ?? []).filter((i) => i.text).map((i) => i.text);
  else if (s.visual === 'comparison') labels = (s.comparison?.rows ?? []).filter((r) => r.label || r.left || r.right).map((r) => r.label || r.left || r.right);
  else if (s.visual === 'timeline') labels = (s.timeline ?? []).filter((e) => e.title || e.date).map((e) => e.title || e.date);
  return Array.from({ length: n }, (_, i) => labels[i] || `Item ${i + 1}`);
}

/** Text shown on screen: explicit on-screen text, else spoken. */
export function screenText(s: Scene): string {
  return s.onScreen.trim() || s.spoken.trim();
}

export function totalDuration(scenes: Scene[]): number {
  return scenes.reduce((a, s) => a + (s.duration || 0), 0);
}
