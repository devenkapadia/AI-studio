import type { AnimationStyle, LayoutData, Scene, SceneRole, TransitionStyle, VisualType } from '@/types';
import { createScene, estimateDuration, newFinance, VISUAL_META } from './scenes';
import { uid } from './ids';
import { LAYOUTS, NEW_LAYOUT_IDS } from './layouts/registry';
import { coerce } from './layouts/schema';
import { rawDataFor, TRANSITIONS, validateRawScene } from './layouts/validate';

export const ROLES: SceneRole[] = ['hook', 'explanation', 'question', 'claim', 'reveal', 'data', 'comparison', 'verdict', 'lesson', 'cta'];
const VISUALS = Object.keys(VISUAL_META) as VisualType[];
export const ANIMS: AnimationStyle[] = [
  'fade_slide',
  'word_reveal',
  'typewriter',
  'keyword_highlight',
  'number_counter',
  'split_reveal',
  'zoom_in',
  'documentary_fade',
  'timeline',
  'comparison',
  'graph',
  'sequence',
  'pop',
  'stack',
  'radial',
  'wipe_compare',
];

const VISUAL_ALIASES: Record<string, VisualType> = {
  face: 'face_camera',
  camera: 'face_camera',
  facecam: 'face_camera',
  face_cam: 'face_camera',
  face_camera_text: 'face_camera_overlay',
  text: 'animated_text',
  product: 'product_image',
  image: 'product_image',
  video: 'full_video',
  split: 'split_screen',
  number: 'big_number',
  instagram_claim: 'claim',
  chart: 'graph',
  calculation: 'financial',
  finance: 'financial',
  scorecard: 'verdict',
  // P1 layouts
  title: 'headline',
  heading: 'headline',
  testimonial: 'quote',
  flow: 'process_flow',
  process: 'process_flow',
  steps: 'process_flow',
  processflow: 'process_flow',
  loop: 'flywheel',
  growth_loop: 'flywheel',
  pros_and_cons: 'pros_cons',
  proscons: 'pros_cons',
  quadrant: 'matrix',
  two_by_two: 'matrix',
  '2x2': 'matrix',
  cost_breakdown: 'cost_stack',
  costs: 'cost_stack',
  coststack: 'cost_stack',
  tree: 'decision_tree',
  decisiontree: 'decision_tree',
  risk: 'risk_matrix',
  riskmatrix: 'risk_matrix',
  anatomy: 'product_breakdown',
  breakdown: 'product_breakdown',
  productbreakdown: 'product_breakdown',
  evidence: 'evidence_board',
  proof: 'evidence_board',
  evidenceboard: 'evidence_board',
  score: 'rating',
  stars: 'rating',
  before_and_after: 'before_after',
  beforeafter: 'before_after',
};

export const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');

export function asVisual(v: unknown): VisualType | undefined {
  const n = norm(v);
  if (!n) return undefined;
  if ((VISUALS as string[]).includes(n)) return n as VisualType;
  return VISUAL_ALIASES[n];
}
export function asRole(v: unknown): SceneRole | undefined {
  const n = norm(v);
  return (ROLES as string[]).includes(n) ? (n as SceneRole) : undefined;
}
export function asAnim(v: unknown): AnimationStyle | undefined {
  const n = norm(v);
  return (ANIMS as string[]).includes(n) ? (n as AnimationStyle) : undefined;
}

/* ------------------------- paragraph mode -------------------------- */

const ABBR = /\b(?:Rs|Mr|Mrs|Dr|vs|etc|approx|No|Inc|Ltd|Pvt|Co|St|e\.g|i\.e)\.$/i;

export function splitSentences(text: string): string[] {
  const out: string[] = [];
  const blocks = text
    .replace(/\r/g, '')
    .split(/\n+/)
    .map((b) => b.trim())
    .filter(Boolean);
  for (const block of blocks) {
    let buf = '';
    for (let i = 0; i < block.length; i++) {
      const ch = block[i];
      buf += ch;
      const isEnd = ch === '.' || ch === '?' || ch === '!' || ch === '।' || ch === '…';
      if (!isEnd) continue;
      const next = block[i + 1];
      // keep decimals like 1.5, and swallow runs of punctuation (?!, ...)
      if (ch === '.' && next && /\d/.test(next)) continue;
      if (next && /[.?!।…"')\]]/.test(next)) continue;
      if (ch === '.' && ABBR.test(buf.trim())) continue;
      if (next && !/\s/.test(next)) continue;
      out.push(buf.trim());
      buf = '';
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out;
}

function guessRole(sentence: string, index: number, total: number): SceneRole {
  if (index === 0) return 'hook';
  if (/\?\s*$/.test(sentence)) return 'question';
  if (index === total - 1 && total > 2) return 'verdict';
  return 'explanation';
}

export interface ParagraphOptions {
  firstSceneFaceCamera: boolean;
  /** Merge very short sentences into the previous scene */
  mergeShort: boolean;
}

export function parseParagraph(text: string, opts: ParagraphOptions): Scene[] {
  let parts = splitSentences(text);
  if (opts.mergeShort) {
    const merged: string[] = [];
    for (const p of parts) {
      if (merged.length && p.split(/\s+/).length < 4) merged[merged.length - 1] += ' ' + p;
      else merged.push(p);
    }
    parts = merged;
  }
  return parts.map((p, i) => {
    const role = guessRole(p, i, parts.length);
    const faceCam = i === 0 && opts.firstSceneFaceCamera;
    return createScene({
      spoken: p,
      role,
      visual: faceCam ? 'face_camera' : 'animated_text',
      animation: role === 'question' ? 'typewriter' : 'word_reveal',
    });
  });
}

/* ---------------------------- JSON mode ---------------------------- */

export interface JsonParseResult {
  ok: boolean;
  error?: string;
  title?: string;
  scenes: Scene[];
  warnings: string[];
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : v == null ? '' : String(v);
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : d);
const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T => (allowed.includes(norm(v) as T) ? (norm(v) as T) : d);

/** Reads the structured per-visual data (comparison rows, list items, finance values …) from a scene object. */
function applyStructured(scene: Scene, s: Record<string, unknown>, warnings: string[], n: number) {
  if (isObj(s.comparison)) {
    const c = s.comparison;
    scene.comparison = {
      leftTitle: str(c.leftTitle ?? c.left_title ?? c.left) || 'EXPECTATION',
      rightTitle: str(c.rightTitle ?? c.right_title ?? c.right) || 'REALITY',
      rows: arr(c.rows).filter(isObj).map((r) => ({ id: uid(), label: str(r.label), left: str(r.left), right: str(r.right) })),
    };
  }
  if (isObj(s.list)) {
    const l = s.list;
    scene.list = {
      style: pick(l.style, ['numbered', 'check', 'cross', 'dots'] as const, 'numbered'),
      title: str(l.title),
      items: arr(l.items).map((i) => (isObj(i) ? { id: uid(), text: str(i.text), detail: str(i.detail) } : { id: uid(), text: str(i), detail: '' })),
    };
  }
  if (isObj(s.bigNumber ?? s.big_number)) {
    const b = (s.bigNumber ?? s.big_number) as Record<string, unknown>;
    scene.bigNumber = {
      prefix: str(b.prefix),
      value: num(b.value),
      suffix: str(b.suffix),
      decimals: num(b.decimals),
      label: str(b.label),
      sublabel: str(b.sublabel),
      tone: pick(b.tone, ['neutral', 'bad', 'good'] as const, 'neutral'),
    };
  }
  if (isObj(s.claim)) {
    scene.claim = { handle: str(s.claim.handle) || '@viral.business', platform: str(s.claim.platform) || 'Instagram', stat: str(s.claim.stat) };
  }
  if (isObj(s.scorecard)) {
    const c = s.scorecard;
    scene.scorecard = {
      title: str(c.title) || 'VERDICT',
      items: arr(c.items).filter(isObj).map((i) => ({ id: uid(), label: str(i.label), score: num(i.score) })),
      verdict: pick(c.verdict, ['', 'go', 'maybe', 'nogo'] as const, ''),
      verdictLabel: str(c.verdictLabel ?? c.verdict_label),
    };
  }
  if (isObj(s.finance)) {
    const f = s.finance;
    const kinds = ['investment', 'unit_economics', 'price_vs_cost', 'gross_margin', 'opex', 'revenue_profit', 'break_even', 'sales_target', 'scenarios'] as const;
    const kind = pick(f.kind, kinds, 'break_even');
    if (f.kind && norm(f.kind) !== kind) warnings.push(`Scene ${n}: unknown finance kind "${str(f.kind)}", using break_even.`);
    const base = newFinance(kind);
    scene.finance = {
      ...base,
      title: str(f.title) || base.title,
      price: num(f.price),
      variableCost: num(f.variableCost ?? f.variable_cost),
      fixedCost: num(f.fixedCost ?? f.fixed_cost),
      targetProfit: num(f.targetProfit ?? f.target_profit),
      items: arr(f.items).filter(isObj).map((i) => ({ id: uid(), label: str(i.label), value: num(i.value) })),
      isEstimate: f.isEstimate === undefined ? true : f.isEstimate !== false,
      note: str(f.note) || base.note,
    };
  }
  if (isObj(s.graph)) {
    const g = s.graph;
    scene.graph = {
      kind: pick(g.kind, ['bar', 'hbar', 'line'] as const, 'bar'),
      title: str(g.title),
      prefix: str(g.prefix),
      unit: str(g.unit),
      items: arr(g.items).filter(isObj).map((i) => ({ id: uid(), label: str(i.label), value: num(i.value) })),
    };
  }
  if (Array.isArray(s.timeline)) {
    scene.timeline = s.timeline.filter(isObj).map((e) => ({ id: uid(), date: str(e.date), title: str(e.title), detail: str(e.detail) }));
  }
  if (isObj(s.map)) {
    const m = s.map;
    scene.map = {
      area: str(m.area),
      city: str(m.city),
      note: str(m.note),
      pins: arr(m.pins).filter(isObj).map((p) => ({ id: uid(), label: str(p.label), kind: pick(p.kind, ['target', 'competitor', 'supplier'] as const, 'competitor') })),
    };
  }

  // P1 layouts: data is kept under scene.layoutData[<layout id>], normalised against the registry schema.
  const ld: LayoutData = {};
  for (const id of NEW_LAYOUT_IDS) {
    const raw = rawDataFor(LAYOUTS[id], s);
    if (raw !== undefined && raw !== null) (ld as Record<string, unknown>)[id] = coerce(LAYOUTS[id].data!.schema, raw, { ids: 'uid' });
  }
  if (Object.keys(ld).length) scene.layoutData = ld;

  // Registry-driven validation (all layouts). Advisory only: it adds warnings, it never drops a scene.
  for (const issue of validateRawScene(s, scene.visual)) {
    if (issue.level !== 'info') warnings.push(`Scene ${n}: ${issue.message}`);
  }
}

export function parseScriptJson(raw: string): JsonParseResult {
  const warnings: string[] = [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: `Invalid JSON: ${(e as Error).message}`, scenes: [], warnings };
  }
  const obj = data as Record<string, unknown>;
  const list = Array.isArray(data) ? data : Array.isArray(obj?.scenes) ? (obj.scenes as unknown[]) : null;
  if (!list) return { ok: false, error: 'Expected an object with a "scenes" array (or a bare array of scenes).', scenes: [], warnings };

  const scenes: Scene[] = [];
  list.forEach((item, i) => {
    if (!item || typeof item !== 'object') {
      warnings.push(`Scene ${i + 1}: skipped (not an object).`);
      return;
    }
    const s = item as Record<string, unknown>;
    const spoken = str(s.spoken ?? s.text ?? s.dialogue ?? s.voiceover);
    const onScreen = str(s.onScreen ?? s.on_screen ?? s.screenText ?? s.screen_text ?? s.overlay);
    if (!spoken && !onScreen) warnings.push(`Scene ${i + 1}: no text.`);

    // "type" is the narrative role in the spec; tolerate it holding a visual name too.
    const typeVal = s.type ?? s.role;
    let role = asRole(typeVal);
    let visual = asVisual(s.visual);
    if (!visual && !role) visual = asVisual(typeVal);
    if (!visual) {
      if (s.visual) warnings.push(`Scene ${i + 1}: unknown visual "${str(s.visual)}", using animated_text.`);
      visual = 'animated_text';
    }
    if (typeVal && !role && !asVisual(typeVal)) warnings.push(`Scene ${i + 1}: unknown type "${str(typeVal)}".`);
    role = role ?? guessRole(spoken, i, list.length);

    const anim = asAnim(s.animation ?? s.anim);
    if ((s.animation ?? s.anim) && !anim) warnings.push(`Scene ${i + 1}: unknown animation "${str(s.animation ?? s.anim)}".`);
    const trRaw = s.transition ?? s.transition_in ?? s.transitionIn;
    const tr = norm(trRaw);
    const transition = (TRANSITIONS as string[]).includes(tr) ? (tr as TransitionStyle) : undefined;
    if (trRaw && !transition) warnings.push(`Scene ${i + 1}: unknown transition "${str(trRaw)}" (use ${TRANSITIONS.join(', ')}).`);
    const dur = Number(s.duration);
    const hl = s.highlights ?? s.highlight;
    const highlights = Array.isArray(hl) ? hl.map(str).filter(Boolean) : typeof hl === 'string' && hl ? hl.split(',').map((x) => x.trim()).filter(Boolean) : [];

    const scene = createScene({
      id: uid(),
      role,
      visual,
      spoken,
      onScreen,
      direction: str(s.direction ?? s.visual_direction ?? s.visualDirection ?? s.note),
      animation: anim ?? VISUAL_META[visual].defaultAnim,
      transition: transition ?? LAYOUTS[visual].defaultTransition,
      duration: Number.isFinite(dur) && dur > 0 ? dur : estimateDuration(spoken || onScreen),
      highlights,
      source: str(s.source),
    });
    const img = str(s.image ?? s.media ?? s.video);
    if (img) {
      const isVid = /\.(mp4|webm|mov)$/i.test(img);
      scene.media = { url: img, name: img.split('/').pop() ?? img, kind: isVid ? 'video' : 'image', fit: 'cover', zoom: 1, x: 50, y: 50, motion: 'none', crop: { t: 0, r: 0, b: 0, l: 0 } };
    }
    applyStructured(scene, s, warnings, i + 1);
    const mr = s.manualReveal ?? s.manual_reveal ?? s.manual;
    if (mr === true || norm(mr) === 'true') scene.manualReveal = true;
    const ra = s.revealAt ?? s.reveal_at;
    if (Array.isArray(ra)) {
      const times = ra.map(Number).filter((x) => Number.isFinite(x) && x >= 0);
      if (times.length) scene.revealAt = times;
    }
    scenes.push(scene);
  });

  if (!scenes.length) return { ok: false, error: 'No scenes found.', scenes, warnings };
  return { ok: true, title: obj && !Array.isArray(obj) ? str(obj.title) : '', scenes, warnings };
}

export function scenesToJson(title: string, scenes: Scene[]): string {
  return JSON.stringify(
    {
      title,
      scenes: scenes.map((s) => ({
        text: s.spoken,
        onScreen: s.onScreen || undefined,
        type: s.role,
        visual: s.visual,
        animation: s.animation,
        transition: s.transition,
        duration: s.duration,
        direction: s.direction || undefined,
        highlights: s.highlights.length ? s.highlights : undefined,
        source: s.source || undefined,
        manualReveal: s.manualReveal || undefined,
        revealAt: s.revealAt?.length ? s.revealAt : undefined,
        comparison: s.comparison,
        list: s.list,
        bigNumber: s.bigNumber,
        claim: s.claim,
        scorecard: s.scorecard,
        finance: s.finance,
        graph: s.graph,
        timeline: s.timeline,
        map: s.map,
        ...(s.layoutData ?? {}),
      })),
    },
    null,
    2,
  );
}

export const JSON_EXAMPLE = `{
  "title": "Can This Work in Bengaluru?",
  "scenes": [
    {
      "text": "I found this interesting business in the US.",
      "type": "hook",
      "visual": "face_camera",
      "duration": 4
    },
    {
      "text": "They are selling this product through subscription.",
      "onScreen": "SUBSCRIPTION model",
      "type": "explanation",
      "visual": "product_image",
      "highlights": ["subscription"],
      "duration": 5
    },
    {
      "text": "But will Indian customers actually pay for it?",
      "type": "question",
      "visual": "animated_text",
      "animation": "typewriter",
      "duration": 4
    }
  ]
}`;

export const PARAGRAPH_EXAMPLE = `Aaj ek business dekhte hain jo Instagram pe viral hai. Claim hai ki sirf 50,000 mein shuru karo aur lakhon kamao. Lekin kya ye sach hai? Chalo numbers dekhte hain.`;
