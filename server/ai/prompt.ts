/**
 * Prompt construction. Judgement comes from docs/AI_SCRIPT_DIRECTOR.md (read at request time, so editing it changes
 * behaviour with no code change). Layout facts come from the live registry via buildCatalog(); they are never copied here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { animationTable, buildCatalog, TRANSITION_IDS } from '../../src/lib/ai/catalog';
import type { Common, SceneBody, SceneBrief } from '../../src/lib/ai/types';

const DOC = 'docs/AI_SCRIPT_DIRECTOR.md';
const BEGIN = '<!-- prompt:begin -->';
const END = '<!-- prompt:end -->';

let cached: { mtime: number; text: string } | null = null;

/** The standing instructions: the slice of the permanent instruction file between the prompt markers. */
export function instructionsDoc(): string {
  const file = path.resolve(process.cwd(), DOC);
  const mtime = fs.statSync(file).mtimeMs;
  if (cached && cached.mtime === mtime) return cached.text;
  const all = fs.readFileSync(file, 'utf8');
  const a = all.indexOf(BEGIN);
  const b = all.indexOf(END);
  if (a < 0 || b < a) throw new Error(`${DOC} is missing its ${BEGIN} / ${END} markers.`);
  const text = all.slice(a + BEGIN.length, b).trim();
  cached = { mtime, text };
  return text;
}

export function systemPrompt(): string {
  return [
    instructionsDoc(),
    '## 9. Layout catalog (live from the application registry — this is the only definition of the layouts)',
    `Animations: ${animationTable()}.`,
    `Transitions: ${TRANSITION_IDS.join(', ')}.`,
    buildCatalog(),
  ].join('\n\n');
}

/** Creator-supplied material every request carries. */
function material(c: Common): string {
  const out: string[] = [`## Content series: ${c.series}\n${c.seriesBrief}`];
  if (c.instructions.trim()) out.push(`## Creative instructions from the creator\n${c.instructions.trim()}`);
  if (c.referenceJson?.trim()) out.push(`## Reference JSON supplied by the creator (the only source of facts besides the script)\n${c.referenceJson.trim().slice(0, 20000)}`);
  return out.join('\n\n');
}

export type PromptBlock = { kind: 'locked'; layout: string; onScreen: string; spoken: string } | { kind: 'open'; sentences: string[] };

/** A full direct request. Sentences are numbered globally across open blocks; locked scenes appear as markers. */
export function directPrompt(c: Common, blocks: PromptBlock[]): { user: string; total: number } {
  let n = 0;
  const lines: string[] = [];
  for (const b of blocks) {
    if (b.kind === 'locked') {
      lines.push(`--- LOCKED SCENE (already directed; keep as is). Layout: ${b.layout}. On screen: "${b.onScreen}". It says: "${b.spoken.slice(0, 160)}". Never let a scene range cross this line. ---`);
    } else {
      for (const s of b.sentences) lines.push(`${++n}. ${s}`);
    }
  }
  const user = [
    '# Task: direct this reel',
    material(c),
    `## The script\nSentences are numbered; refer to them only by number (section 2, rule 1). ${n} sentence${n === 1 ? '' : 's'} to direct.\n\n${lines.join('\n')}`,
    'Reply with the JSON object of section 7 and nothing else. Cover every numbered sentence exactly once, in order. Group related sentences; do not make one scene per sentence.',
  ].join('\n\n');
  return { user, total: n };
}

export interface RepairItem {
  index: number;
  spoken: string;
  current: Record<string, unknown>;
  problems: string[];
}

const compact = (o: Record<string, unknown>) => {
  const { text: _t, spoken: _s, dialogue: _d, voiceover: _v, ...rest } = o;
  return JSON.stringify(rest);
};

/** Asks the model to redo specific scenes. Each keeps its own dialogue; only the visual treatment changes. */
export function repairPrompt(c: Common, items: RepairItem[]): string {
  const body = items
    .map((it) => `### Scene ${it.index + 1}\nIt says: "${it.spoken}"\nYour previous version: ${compact(it.current)}\nProblems to fix:\n${it.problems.map((p) => `- ${p}`).join('\n')}`)
    .join('\n\n');
  return [
    '# Task: correct these scenes',
    material(c),
    body,
    'Return one JSON object: {"scenes":[{"index":N, "role":…, "visual":…, "onScreen":…, … the layout data object …}]} with one entry per scene above (index = the number after "Scene"). Do not output "from"/"to" or dialogue. Never invent numbers, quotes, sources or names: pick a different layout that needs no missing figure, or use a visible placeholder plus a "missing" entry.',
  ].join('\n\n');
}

const brief = (b: SceneBrief, i: number) => `${i}. [${b.visual}] on screen "${b.onScreen}" — says "${b.spoken.slice(0, 120)}"`;

/** One scene (re)directed on its own, with its neighbours as context. */
export function scenePrompt(b: SceneBody): string {
  const parts = [
    '# Task: direct ONE scene of a reel',
    material(b),
    `## Neighbouring scenes (context only; do not repeat their layouts)\nBefore:\n${b.before.map((x, i) => brief(x, b.index - b.before.length + i + 1)).join('\n') || '(none — this is the opening scene)'}\nAfter:\n${b.after.map((x, i) => brief(x, b.index + i + 2)).join('\n') || '(none — this is the closing scene)'}`,
    `## This scene (scene ${b.index + 1} of ${b.total})\nIt says: "${b.spoken}"`,
  ];
  if (b.forceLayout) parts.push(`The creator chose the layout "${b.forceLayout}". Use exactly that layout and fill its data object from the dialogue.`);
  if (b.avoid?.length) parts.push(`The creator wants another take. Do not use: ${b.avoid.join(', ')}. Pick the next-best layout for this moment.`);
  if (b.current) parts.push(`Previous version (a hint, may be wrong): ${compact(b.current)}`);
  if (b.authored?.trim()) parts.push(`Text the creator typed during review (treat as supplied facts): ${b.authored.trim()}`);
  parts.push('Return one JSON object: {"scene":{ "role":…, "visual":…, "onScreen":…, "highlights":…, "animation":…, "transition":…, "duration":…, "direction":…, "rationale":…, "missing":[…], … the layout data object … }}. No "from"/"to", no dialogue, nothing else.');
  return parts.join('\n\n');
}

export const JSON_RETRY = 'Your last reply was not valid JSON. Reply again with exactly one JSON object in the requested shape: no markdown fences, no commentary.';
