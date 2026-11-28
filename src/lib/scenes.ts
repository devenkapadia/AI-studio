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

export const VISUAL_META: Record<VisualType, { label: string; hint: string; defaultAnim: AnimationStyle; needsMedia?: boolean }> = {
  face_camera: { label: 'Face camera', hint: 'Record on camera — no animation', defaultAnim: 'fade_slide' },
  face_camera_overlay: { label: 'Face camera + text', hint: 'On camera with on-screen text overlay', defaultAnim: 'fade_slide' },
  animated_text: { label: 'Animated text', hint: 'Typography-only scene', defaultAnim: 'word_reveal' },
  product_image: { label: 'Product image', hint: 'Hero image with caption', defaultAnim: 'zoom_in', needsMedia: true },
  screenshot: { label: 'Screenshot', hint: 'Website / Instagram / document screenshot', defaultAnim: 'documentary_fade', needsMedia: true },
  full_video: { label: 'Full-screen video', hint: 'B-roll or clip, full frame', defaultAnim: 'documentary_fade', needsMedia: true },
  split_screen: { label: 'Split screen', hint: 'Two images revealed side by side', defaultAnim: 'split_reveal', needsMedia: true },
  big_number: { label: 'Big number', hint: 'One huge animated figure', defaultAnim: 'number_counter' },
  claim: { label: 'Instagram claim', hint: 'The viral claim as a social card', defaultAnim: 'fade_slide' },
  comparison: { label: 'Comparison', hint: 'Reality vs expectation, A vs B', defaultAnim: 'comparison' },
  graph: { label: 'Graph', hint: 'Animated bar / line chart', defaultAnim: 'graph' },
  financial: { label: 'Financial calculation', hint: 'Unit economics, break-even, margins', defaultAnim: 'graph' },
  timeline: { label: 'Timeline', hint: 'Animated chronological events', defaultAnim: 'timeline' },
  list: { label: 'List / factors', hint: 'Numbered points, checks or red flags', defaultAnim: 'fade_slide' },
  verdict: { label: 'Verdict / scorecard', hint: 'Final verdict or feasibility scorecard', defaultAnim: 'zoom_in' },
  map: { label: 'Location map', hint: 'Neighbourhood / city location screen', defaultAnim: 'fade_slide' },
};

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
};

export const FINANCE_META: Record<FinanceKind, { label: string; fields: ('price' | 'variableCost' | 'fixedCost' | 'targetProfit' | 'items')[]; itemsLabel?: string }> = {
  investment: { label: 'Investment breakdown', fields: ['items'], itemsLabel: 'Investment items (₹)' },
  unit_economics: { label: 'Unit economics', fields: ['price', 'items'], itemsLabel: 'Cost per unit items (₹)' },
  price_vs_cost: { label: 'Selling price vs cost', fields: ['price', 'variableCost'] },
  gross_margin: { label: 'Gross margin', fields: ['price', 'variableCost'] },
  opex: { label: 'Monthly operating expenses', fields: ['items'], itemsLabel: 'Monthly expenses (₹)' },
  revenue_profit: { label: 'Revenue vs profit', fields: ['price', 'variableCost', 'fixedCost', 'items'], itemsLabel: 'Monthly volumes (units)' },
  break_even: { label: 'Break-even quantity', fields: ['price', 'variableCost', 'fixedCost'] },
  sales_target: { label: 'Monthly sales target', fields: ['price', 'variableCost', 'fixedCost', 'targetProfit'] },
  scenarios: { label: 'Profit scenarios', fields: ['price', 'variableCost', 'fixedCost', 'items'], itemsLabel: 'Scenarios — monthly units' },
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
    transition: 'fade',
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
  return 0;
}

/** Text shown on screen: explicit on-screen text, else spoken. */
export function screenText(s: Scene): string {
  return s.onScreen.trim() || s.spoken.trim();
}

export function totalDuration(scenes: Scene[]): number {
  return scenes.reduce((a, s) => a + (s.duration || 0), 0);
}
