/**
 * Review-panel logic, kept pure so it can be tested without a browser or an AI.
 * Every operation returns new drafts that have been re-assessed by the same registry validator + grounding guard the
 * server uses, so what the panel shows is what import will enforce.
 */
import { uid } from '../ids';
import { LAYOUTS } from '../layouts/registry';
import { blank } from '../layouts/schema';
import { asVisual, splitSentences } from '../scriptParser';
import type { VisualType } from '../../types';
import { allIssues, assess, durationFloor } from './compose';
import { buildFacts, type Facts } from './grounding';
import { collapse, dialoguePreserved } from './source';
import type { Block, DraftScene, SceneBrief } from './types';

export const rawText = (d: DraftScene) => String(d.raw.text ?? '');
export const rawVisual = (d: DraftScene): VisualType => asVisual(d.raw.visual) ?? 'animated_text';

/** Everything the author supplied: the dialogue (as currently edited), their typed on-screen text, the JSON and the instructions. */
export function factsFor(drafts: DraftScene[], extra: { referenceJson?: string; instructions?: string }): Facts {
  return buildFacts([...drafts.flatMap((d) => [rawText(d), d.authored]), extra.referenceJson ?? '', extra.instructions ?? ''].join('\n'));
}

/** Re-runs validation and grounding on one draft. `fixes` and `missing` are kept. */
export function reassess(d: DraftScene, facts: Facts): DraftScene {
  return { ...d, issues: allIssues(assess(d.raw, facts)) };
}
export const reassessAll = (drafts: DraftScene[], extra: { referenceJson?: string; instructions?: string }) => {
  const facts = factsFor(drafts, extra);
  return drafts.map((d) => reassess(d, facts));
};

/** Why a scene cannot be imported yet (schema errors and unsupported facts). Empty = importable. */
export function blockersOf(d: DraftScene): string[] {
  return d.issues.filter((i) => i.level === 'error').map((i) => i.message);
}

/* ------------------------------- edits -------------------------------- */

export function editSpoken(d: DraftScene, text: string): DraftScene {
  const raw: Record<string, unknown> = { ...d.raw, text };
  // never let a typed edit shrink the duration below what the dialogue needs
  const dur = Number(raw.duration) || 0;
  raw.duration = Math.max(dur, durationFloor(text));
  return { ...d, raw, stale: d.stale || collapse(text) !== collapse(d.originalSpoken) };
}

/** On-screen text typed by the creator is author-supplied material: it is added to `authored`, so it is never flagged as invented. */
export function editOnScreen(d: DraftScene, text: string): DraftScene {
  const raw = { ...d.raw };
  if (text.trim()) raw.onScreen = text;
  else delete raw.onScreen;
  return { ...d, raw, authored: text.trim() };
}

export function editField(d: DraftScene, key: 'animation' | 'transition' | 'duration' | 'type', value: string | number): DraftScene {
  return { ...d, raw: { ...d.raw, [key]: value } };
}

export const toggleLock = (d: DraftScene): DraftScene => ({ ...d, locked: !d.locked });

/**
 * Changes the layout without the AI (used when the server is unavailable): drops the old layout's data object, seeds the
 * new one from the registry's own blank value, and applies the new layout's default animation/transition. The scene is
 * marked changed; required fields are left empty so validation asks for them rather than the app inventing content.
 */
export function switchLayout(d: DraftScene, to: VisualType): DraftScene {
  const from = rawVisual(d);
  const raw: Record<string, unknown> = { ...d.raw, visual: to };
  const old = LAYOUTS[from].data;
  if (old) {
    for (const k of [old.key, ...old.rawKeys]) delete raw[k];
    if (old.where === 'layoutData') delete raw.layoutData;
  }
  const def = LAYOUTS[to];
  if (def.data) raw[def.data.key] = blank(def.data.schema);
  if (def.text === 'none') delete raw.onScreen;
  raw.animation = def.defaultAnim;
  raw.transition = def.defaultTransition;
  return { ...d, raw, stale: true, rationale: '', missing: [], fixes: [] };
}

/* ---------------------------- split / merge --------------------------- */

/** A scene to be directed from scratch: plain animated text carrying the given dialogue. */
export function placeholderDraft(spoken: string, from?: DraftScene): DraftScene {
  const dur = Math.max(durationFloor(spoken), 3);
  return {
    id: uid(),
    raw: { text: spoken, visual: 'animated_text', animation: 'fade_slide', transition: LAYOUTS.animated_text.defaultTransition, duration: dur, ...(from?.raw.type ? { type: from.raw.type } : {}) },
    rationale: '',
    missing: [],
    locked: false,
    stale: true,
    originalSpoken: spoken,
    authored: '',
    fixes: [],
    issues: [],
  };
}

/** Splits one scene's dialogue at a character position. The first half keeps the layout; both halves are marked for re-direction. */
export function splitDraft(d: DraftScene, at: number): [DraftScene, DraftScene] | null {
  const text = rawText(d);
  let cut = Math.max(0, Math.min(text.length, at));
  // snap to the nearest word boundary so no word is cut in half
  while (cut > 0 && cut < text.length && !/\s/.test(text[cut - 1]) && !/\s/.test(text[cut])) cut--;
  const a = text.slice(0, cut).trim();
  const b = text.slice(cut).trim();
  if (!a || !b) return null;
  const first: DraftScene = { ...d, raw: { ...d.raw, text: a, duration: durationFloor(a) }, originalSpoken: a, stale: true, locked: false };
  return [first, placeholderDraft(b, d)];
}

/** Where a split should go by default: the middle sentence boundary (or the middle word if the scene is one sentence). */
export function defaultSplitAt(text: string): number {
  const ss = splitSentences(text);
  if (ss.length > 1) return ss.slice(0, Math.ceil(ss.length / 2)).join(' ').length;
  const w = text.split(/\s+/);
  return w.slice(0, Math.ceil(w.length / 2)).join(' ').length;
}

export function mergeDrafts(a: DraftScene, b: DraftScene): DraftScene {
  const text = collapse(`${rawText(a)} ${rawText(b)}`);
  return {
    ...a,
    raw: { ...a.raw, text, duration: Math.max(Number(a.raw.duration) || 0, durationFloor(text)) },
    originalSpoken: text,
    stale: true,
    locked: false,
    missing: [...a.missing, ...b.missing],
    authored: [a.authored, b.authored].filter(Boolean).join(' '),
  };
}

/* ------------------------------ AI hand-off --------------------------- */

export const briefOf = (d: DraftScene): SceneBrief => ({ visual: String(d.raw.visual ?? ''), onScreen: String(d.raw.onScreen ?? ''), spoken: rawText(d) });

/** Locked scenes pass through untouched; consecutive unlocked scenes become one block of sentences to direct again. */
export function toBlocks(drafts: DraftScene[]): Block[] {
  const out: Block[] = [];
  let run: string[] = [];
  const flush = () => {
    if (!run.length) return;
    const sentences = splitSentences(run.join(' '));
    if (sentences.length) out.push({ kind: 'open', sentences });
    run = [];
  };
  for (const d of drafts) {
    if (d.locked) {
      flush();
      out.push({ kind: 'locked', draft: d });
    } else run.push(rawText(d));
  }
  flush();
  return out;
}

/* -------------------------------- import ------------------------------ */

/** The scenes as script JSON, ready for the existing importer. Missing-asset notes are kept in `direction` so they are not lost. */
export function toImportJson(title: string, drafts: DraftScene[]): string {
  const scenes = drafts.map((d) => {
    const raw = { ...d.raw };
    if (d.missing.length) {
      const todo = d.missing.map((m) => `NEEDS ${m.kind.toUpperCase()}: ${m.note}`).join('\n');
      raw.direction = [String(raw.direction ?? '').trim(), todo].filter(Boolean).join('\n');
    }
    return raw;
  });
  return JSON.stringify({ title, scenes });
}

/** True when the dialogue, read in order, is exactly the author's original script. */
export function dialogueIntact(original: string[] | string, drafts: DraftScene[]): boolean {
  return dialoguePreserved(original, drafts.map(rawText));
}

/** Count of scenes whose dialogue differs from what was generated (the creator edited it). */
export const editedCount = (drafts: DraftScene[]) => drafts.filter((d) => collapse(rawText(d)) !== collapse(d.originalSpoken)).length;
