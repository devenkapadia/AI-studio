/**
 * Variety rules: a professional editor does not use one visual for every sentence.
 * Pure and shared: the server uses it to ask the AI for a second take, the review panel uses it to show notes.
 * Layout families come from the registry's own categories — nothing is redefined here.
 */
import { LAYOUTS } from '../layouts/registry';
import type { VisualType } from '../../types';
import { words } from '../format';

export type Group = 'camera' | 'type' | 'media' | 'structured';

export function groupOf(visual: string): Group {
  const c = LAYOUTS[visual as VisualType]?.category;
  return c === 'camera' ? 'camera' : c === 'text' ? 'type' : c === 'media' ? 'media' : 'structured';
}

const GROUP_LABEL: Record<Group, string> = { camera: 'face-camera', type: 'text-only', media: 'media', structured: 'infographic' };
/** How many scenes of one family in a row start to feel monotonous. */
const RUN_LIMIT: Record<Group, number> = { camera: 3, type: 4, media: 4, structured: 6 };
export const MAX_SAME_LAYOUT_IN_A_ROW = 2;
export const MAX_SCENE_SECONDS = 20;

export interface Finding {
  code: 'repeat' | 'group_run' | 'few_layouts' | 'camera_heavy' | 'text_heavy' | 'ungrouped' | 'long_scene';
  /** 0-based scene indexes the finding points at */
  scenes: number[];
  message: string;
}

export interface VarietyScene {
  visual: string;
  spoken: string;
  duration?: number;
  locked?: boolean;
}

const label = (v: string) => LAYOUTS[v as VisualType]?.label ?? v;
const nums = (idx: number[]) => idx.map((i) => i + 1).join(', ');

export function varietyFindings(list: VarietyScene[], opts: { sentenceCount?: number } = {}): Finding[] {
  const out: Finding[] = [];
  const n = list.length;

  // the same layout more than twice in a row
  for (let i = 0; i < n; ) {
    let j = i;
    while (j + 1 < n && list[j + 1].visual === list[i].visual) j++;
    const len = j - i + 1;
    if (len > MAX_SAME_LAYOUT_IN_A_ROW) {
      const hit = Array.from({ length: len - MAX_SAME_LAYOUT_IN_A_ROW }, (_, k) => i + MAX_SAME_LAYOUT_IN_A_ROW + k);
      out.push({ code: 'repeat', scenes: hit, message: `Scenes ${i + 1}–${j + 1} all use "${label(list[i].visual)}". Use a different layout for scene${hit.length > 1 ? 's' : ''} ${nums(hit)}.` });
    }
    i = j + 1;
  }

  // a long run inside one family (all talking head, all plain text, ...)
  for (let i = 0; i < n; ) {
    const g = groupOf(list[i].visual);
    let j = i;
    while (j + 1 < n && groupOf(list[j + 1].visual) === g) j++;
    const len = j - i + 1;
    if (len >= RUN_LIMIT[g]) {
      const hit = Array.from({ length: len - RUN_LIMIT[g] + 1 }, (_, k) => i + RUN_LIMIT[g] - 1 + k);
      if (!out.some((f) => f.code === 'repeat' && hit.every((h) => f.scenes.includes(h)))) {
        out.push({ code: 'group_run', scenes: hit, message: `Scenes ${i + 1}–${j + 1} are all ${GROUP_LABEL[g]} scenes. Change the visual type of scene${hit.length > 1 ? 's' : ''} ${nums(hit)}.` });
      }
    }
    i = j + 1;
  }

  const distinct = new Set(list.map((s) => s.visual)).size;
  if (n >= 6) {
    const want = Math.min(8, Math.max(3, Math.round(n / 3)));
    if (distinct < want) out.push({ code: 'few_layouts', scenes: [], message: `Only ${distinct} different layouts across ${n} scenes (aim for at least ${want}).` });
    const cam = list.filter((s) => groupOf(s.visual) === 'camera').length;
    if (cam / n > 0.4) out.push({ code: 'camera_heavy', scenes: [], message: `${cam} of ${n} scenes are face-camera. Keep it to roughly a third and let graphics carry the rest.` });
  }
  if (n >= 8) {
    const plain = list.filter((s) => s.visual === 'animated_text').length;
    if (plain / n > 0.3) out.push({ code: 'text_heavy', scenes: [], message: `${plain} of ${n} scenes are plain animated text. Use infographics, comparisons or media where the dialogue allows it.` });
  }
  if (opts.sentenceCount && opts.sentenceCount >= 8 && n >= opts.sentenceCount) {
    out.push({ code: 'ungrouped', scenes: [], message: `Every sentence became its own scene (${n} scenes for ${opts.sentenceCount} sentences). Related sentences should share one visual moment.` });
  }
  list.forEach((s, i) => {
    const d = s.duration ?? 0;
    if (d > MAX_SCENE_SECONDS) out.push({ code: 'long_scene', scenes: [i], message: `Scene ${i + 1} runs ${Math.round(d)}s (${words(s.spoken)} words). Consider splitting it into two visual moments.` });
  });
  return out;
}

/** What the AI is told when it is asked to redo specific scenes for variety. Locked scenes are never included. */
export function repairNotes(findings: Finding[], list: VarietyScene[]): Map<number, string[]> {
  const m = new Map<number, string[]>();
  for (const f of findings) {
    if (f.code === 'few_layouts' || f.code === 'camera_heavy' || f.code === 'text_heavy' || f.code === 'ungrouped' || f.code === 'long_scene') continue;
    for (const i of f.scenes) {
      if (list[i]?.locked) continue;
      const near = [list[i - 1], list[i + 1]].filter(Boolean).map((s) => s.visual);
      m.set(i, [...(m.get(i) ?? []), `Variety: ${f.message} Neighbouring scenes use: ${near.join(', ') || 'none'}.`]);
    }
  }
  return m;
}
