/**
 * Script source handling for the AI Script Director.
 *
 * Dialogue preservation is structural: the AI never writes spoken text. It only returns *ranges of sentence numbers*;
 * the app builds every scene's `text` from the author's own sentences. Coverage is therefore a bookkeeping problem
 * (every sentence in exactly one scene, in order), which `fixCoverage` guarantees.
 */
import { splitSentences } from '../scriptParser';

export const collapse = (t: string) => t.replace(/\s+/g, ' ').trim();
export const joinSentences = (s: string[]) => s.join(' ');
export const sentenceCount = (t: string) => splitSentences(t).length;

/** "1. First sentence\n2. Second …" — what the model sees. */
export function numbered(sentences: string[]): string {
  return sentences.map((s, i) => `${i + 1}. ${s}`).join('\n');
}

export interface Span {
  from: number;
  to: number;
}

/**
 * Forces spans to tile start..end exactly: ordered, no gap, no overlap, nothing empty.
 * Extra properties on a span (e.g. the AI scene it came from) are preserved.
 * Returns the repaired spans plus a human-readable log of what had to change.
 */
export function fixCoverage<T extends Span>(spans: T[], end: number, start = 1): { spans: T[]; fixes: string[] } {
  const fixes: string[] = [];
  const one = 'No usable scene ranges; the whole script was kept as one scene.';
  if (end < start) return { spans: [], fixes };
  const clean = spans
    .map((s) => ({ ...s, from: Math.round(Number(s.from)), to: Math.round(Number(s.to)) }))
    .filter((s) => Number.isFinite(s.from) && Number.isFinite(s.to))
    .map((s) => (s.to < s.from ? { ...s, from: s.to, to: s.from } : s))
    .map((s) => ({ ...s, from: Math.max(start, Math.min(end, s.from)), to: Math.max(start, Math.min(end, s.to)) }));
  const whole = (): { spans: T[]; fixes: string[] } => ({ spans: [{ ...(spans[0] ?? {}), from: start, to: end } as T], fixes: [one] });
  if (!clean.length) return whole();

  const out: T[] = [];
  let next = start;
  for (const s of clean) {
    if (next > end) {
      fixes.push(`Scene range ${s.from}–${s.to} was past the end of the script and was dropped.`);
      continue;
    }
    let from = s.from;
    if (from > next) {
      // gap: the sentences in between belong to the previous scene (or to this one if it is the first)
      if (out.length) {
        out[out.length - 1].to = from - 1;
        fixes.push(`Sentences ${next}–${from - 1} were not assigned to any scene; added to the previous scene.`);
      } else {
        fixes.push(`Sentences ${next}–${from - 1} were not assigned to any scene; added to the first scene.`);
        from = next;
      }
    } else if (from < next) {
      fixes.push(`Scene range ${s.from}–${s.to} overlapped the previous scene; trimmed to start at sentence ${next}.`);
      from = next;
    }
    if (s.to < from) continue;
    out.push({ ...s, from, to: s.to });
    next = s.to + 1;
  }
  if (!out.length) return whole();
  if (next <= end) {
    out[out.length - 1].to = end;
    fixes.push(`Sentences ${next}–${end} were not assigned to any scene; added to the last scene.`);
  }
  return { spans: out, fixes };
}

/** A scene should not carry more spoken words than this (about 15 seconds). Longer ones are split at sentence boundaries. */
export const MAX_SCENE_WORDS = 40;

/**
 * Splits spans whose dialogue is too long for one visual moment into balanced runs of whole sentences.
 * Sentences are never cut in the middle, so a single very long sentence stays whole. `sentences` is 0-based, spans 1-based.
 * `fresh` marks the pieces of a split span: they need new visual treatment (the original no longer fits them).
 */
export function splitLong<T extends Span>(spans: T[], sentences: string[], count: (s: string) => number, limit = MAX_SCENE_WORDS): { spans: (T & { fresh?: boolean })[]; fixes: string[] } {
  const out: (T & { fresh?: boolean })[] = [];
  const fixes: string[] = [];
  for (const sp of spans) {
    const w = sentences.slice(sp.from - 1, sp.to).map(count);
    const total = w.reduce((a, b) => a + b, 0);
    if (total <= limit || sp.to === sp.from) {
      out.push(sp);
      continue;
    }
    const parts = Math.min(sp.to - sp.from + 1, Math.ceil(total / limit));
    const target = total / parts;
    let from = sp.from;
    let acc = 0;
    let made = 0;
    for (let i = sp.from; i <= sp.to; i++) {
      acc += w[i - sp.from];
      const left = sp.to - i;
      const needMore = parts - made - 1;
      if (made < parts - 1 && acc >= target * 0.85 && left >= needMore) {
        out.push({ ...sp, from, to: i, fresh: true });
        from = i + 1;
        acc = 0;
        made++;
      }
    }
    if (from <= sp.to) out.push({ ...sp, from, to: sp.to, fresh: true });
    fixes.push(`Sentences ${sp.from}–${sp.to} were one scene of ${total} words (too long for one visual); split into ${made + 1} scenes.`);
  }
  return { spans: out, fixes };
}

/** True when the scenes, read in order, say exactly the original script (whitespace aside). */
export function dialoguePreserved(original: string[] | string, sceneSpoken: string[]): boolean {
  const a = collapse(Array.isArray(original) ? original.join(' ') : original);
  const b = collapse(sceneSpoken.join(' '));
  return a === b;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Pulls spoken text out of an author-supplied script JSON ({ scenes: [{ text | spoken | dialogue | voiceover }] }). */
export function dialogueFromJson(json: unknown): string | null {
  const list = Array.isArray(json) ? json : isObj(json) && Array.isArray(json.scenes) ? json.scenes : null;
  if (!list) return null;
  const parts = list
    .filter(isObj)
    .map((s) => String(s.spoken ?? s.text ?? s.dialogue ?? s.voiceover ?? '').trim())
    .filter(Boolean);
  return parts.length ? parts.join('\n') : null;
}

/** Parses the optional JSON box. Returns a friendly error instead of throwing. */
export function parseReference(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  const t = text.trim();
  if (!t) return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(t) };
  } catch (e) {
    return { ok: false, error: `The JSON box is not valid JSON (${(e as Error).message}). Fix it or clear the box.` };
  }
}
