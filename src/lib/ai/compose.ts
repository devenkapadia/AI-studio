/**
 * Turns one AI scene object into a scene in script-JSON form, and assesses it with the P1 registry validator.
 * Pure and shared: the server pipeline and the review panel both use it, so a scene is built and judged in one place.
 * Nothing about any layout is defined here: ids, data keys, defaults, transitions and validation all come from the registry.
 */
import type { VisualType } from '../../types';
import { LAYOUTS } from '../layouts/registry';
import { rawDataFor, TRANSITIONS, validateRawScene } from '../layouts/validate';
import type { Issue } from '../layouts/schema';
import { asAnim, asRole, asVisual, norm } from '../scriptParser';
import { words } from '../format';
import { collapse } from './source';
import { checkGrounding, type Facts, type Violation } from './grounding';
import { ASSET_KINDS, type AssetKind, type MissingAsset } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());

/** The shortest sensible duration for a line (about 2.6 words/s plus a second). Not capped at 15 like the importer's estimate. */
export function durationFloor(spoken: string): number {
  return Math.max(3, Math.round(words(spoken) / 2.6 + 0.8));
}

export interface Composed {
  raw: Record<string, unknown>;
  visual: VisualType;
  rationale: string;
  missing: MissingAsset[];
  /** what the app changed or defaulted while composing (shown to the user) */
  fixes: string[];
  /** things the AI got wrong that it should be asked to correct (unknown layout, ...) */
  problems: string[];
}

function parseMissing(v: unknown): MissingAsset[] {
  if (!Array.isArray(v)) return [];
  const out: MissingAsset[] = [];
  for (const m of v) {
    if (typeof m === 'string' && m.trim()) out.push({ kind: 'other', note: m.trim() });
    else if (isObj(m) && str(m.note)) {
      const k = norm(m.kind) as AssetKind;
      out.push({ kind: ASSET_KINDS.includes(k) ? k : 'other', note: str(m.note) });
    }
  }
  return out.slice(0, 6);
}

/** Adds an entry for the picture/clip a media layout cannot show without one (the AI is not trusted to remember). */
export function withMediaNeed(visual: VisualType, missing: MissingAsset[], hasMedia = false): MissingAsset[] {
  const def = LAYOUTS[visual];
  if (!def?.needsMedia || hasMedia) return missing;
  const kind: AssetKind = visual === 'full_video' ? 'video' : visual === 'screenshot' ? 'screenshot' : 'image';
  const wanted: AssetKind[] = kind === 'video' ? ['video'] : kind === 'screenshot' ? ['screenshot', 'image'] : ['image', 'screenshot', 'video'];
  if (missing.some((m) => wanted.includes(m.kind))) return missing;
  return [...missing, { kind, note: `${def.label}: attach the ${kind === 'video' ? 'clip' : kind === 'screenshot' ? 'screenshot' : 'image'} for this scene.` }];
}

export function composeScene(ai: Record<string, unknown>, spoken: string): Composed {
  const fixes: string[] = [];
  const problems: string[] = [];

  let visual = asVisual(ai.visual);
  if (!visual) {
    problems.push(str(ai.visual) ? `visual "${str(ai.visual)}" is not one of the available layouts. Use one id from the catalog.` : 'No layout has been chosen for this scene yet. Choose the best layout for its dialogue and fill its data object.');
    visual = 'animated_text';
  }
  const def = LAYOUTS[visual];

  const raw: Record<string, unknown> = { text: spoken };
  const onScreen = collapse(str(ai.onScreen ?? ai.on_screen));
  if (onScreen && def.text !== 'none') raw.onScreen = onScreen;

  const role = asRole(ai.role ?? ai.type);
  if (role) raw.type = role;
  raw.visual = visual;

  const animIn = ai.animation ?? ai.anim;
  const anim = asAnim(animIn);
  if (animIn && !anim) fixes.push(`Unknown animation "${str(animIn)}"; used ${def.defaultAnim}.`);
  raw.animation = anim ?? def.defaultAnim;

  const trIn = norm(ai.transition);
  const transition = (TRANSITIONS as string[]).includes(trIn) ? trIn : undefined;
  if (ai.transition && !transition) fixes.push(`Unknown transition "${str(ai.transition)}"; used ${def.defaultTransition}.`);
  raw.transition = transition ?? def.defaultTransition;

  const floor = durationFloor(spoken);
  const asked = Number(ai.duration);
  const dur = Number.isFinite(asked) && asked > 0 ? asked : floor;
  if (dur < floor) fixes.push(`Duration raised from ${Math.round(dur)}s to ${floor}s so the dialogue fits.`);
  raw.duration = Math.min(40, Math.max(dur, floor));

  const direction = str(ai.direction);
  if (direction) raw.direction = direction;

  const shown = (raw.onScreen as string | undefined)?.toLowerCase() ?? '';
  const hl = (Array.isArray(ai.highlights) ? ai.highlights : typeof ai.highlights === 'string' ? ai.highlights.split(',') : []).map(str).filter((h) => h && shown.includes(h.toLowerCase()));
  if (hl.length) raw.highlights = hl.slice(0, 3);

  const source = str(ai.source);
  if (source) raw.source = source;

  if (def.data) {
    const d = rawDataFor(def, ai);
    if (d !== undefined && d !== null) raw[def.data.key] = d;
  }

  return { raw, visual, rationale: str(ai.rationale), missing: withMediaNeed(visual, parseMissing(ai.missing)), fixes, problems };
}

export interface Assessment {
  issues: Issue[];
  /** unsupported facts that must be fixed before import */
  hard: Violation[];
  /** the AI's own judgement calls, flagged for the creator */
  soft: Violation[];
}

/** Registry validation + grounding for one raw scene. `facts` is built from everything the author supplied. */
export function assess(raw: Record<string, unknown>, facts: Facts): Assessment {
  const visual = asVisual(raw.visual) ?? 'animated_text';
  const issues = validateRawScene(raw, visual);
  const violations = checkGrounding(raw as Record<string, never>, visual, LAYOUTS[visual].data?.key, facts);
  const hard = violations.filter((v) => v.severity === 'hard');
  const soft = violations.filter((v) => v.severity === 'soft');
  return { issues, hard, soft };
}

/** What stops a scene from being imported: schema errors and unsupported facts. Warnings never block. */
export function blockers(a: Assessment): string[] {
  return [...a.issues.filter((i) => i.level === 'error').map((i) => i.message), ...a.hard.map((v) => v.message)];
}

/** Issues as shown in the review panel: registry issues plus the AI's judgement calls as warnings. */
export function allIssues(a: Assessment): Issue[] {
  return [...a.issues, ...a.hard.map((v): Issue => ({ level: 'error', path: v.path, message: v.message })), ...a.soft.map((v): Issue => ({ level: 'warn', path: v.path, message: v.message }))];
}
