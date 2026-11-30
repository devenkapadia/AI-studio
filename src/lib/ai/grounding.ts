/**
 * Grounding guard: nothing the AI puts on screen may be a number, quote, source, handle or place that is not in
 * material the author supplied (the script, the optional JSON, the creative instructions).
 *
 * What is machine-checked: numbers (digits, ₹/K/L/Cr/lakh/crore scaling, Hinglish number words), quotations,
 * source citations, social handles and place names. Everything else (paraphrased claims) depends on the prompt and on
 * the author's review — see docs/AI_SCRIPT_DIRECTOR.md, "Limits".
 */
import type { MissingAsset } from './types';

/* ------------------------------ numbers ------------------------------ */

const WORDS: Record<string, number> = {
  ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5,
  chhe: 6, che: 6, chhah: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10,
  bees: 20, tees: 30, chalis: 40, pachaas: 50, pachas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90, sau: 100, hundred: 100, hazaar: 1e3, hazar: 1e3, thousand: 1e3, lakh: 1e5, lac: 1e5, crore: 1e7, karod: 1e7, million: 1e6, billion: 1e9,
};
const UNIT = /^\s?(crore|cr|karod|lakh|lac|l|k|thousand|hazaar|hazar|million|mn|m|billion|bn|b)s?(?![a-z])/i;
const SCALE: Record<string, number> = { crore: 1e7, cr: 1e7, karod: 1e7, lakh: 1e5, lac: 1e5, l: 1e5, k: 1e3, thousand: 1e3, hazaar: 1e3, hazar: 1e3, million: 1e6, mn: 1e6, m: 1e6, billion: 1e9, bn: 1e9, b: 1e9 };
const NUM = /\d[\d,]*(?:\.\d+)?/g;

export interface NumTok {
  /** the digits as written, e.g. 50000 for "50,000" */
  raw: number;
  /** raw × unit, e.g. 50000 for "50K" */
  value: number;
  start: number;
  end: number;
}

/** Every number written in digits, with its attached unit (K / L / Cr / lakh …) applied. */
export function numbersIn(text: string): NumTok[] {
  const out: NumTok[] = [];
  for (const m of text.matchAll(NUM)) {
    const digits = m[0].replace(/,+$/, '');
    const raw = Number(digits.replace(/,/g, ''));
    if (!Number.isFinite(raw)) continue;
    const start = m.index ?? 0;
    let end = start + digits.length;
    const unit = UNIT.exec(text.slice(end));
    let value = raw;
    if (unit) {
      value = raw * (SCALE[unit[1].toLowerCase()] ?? 1);
      end += unit[0].length;
    }
    out.push({ raw, value, start, end });
  }
  return out;
}

const norm = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export interface Facts {
  raw: Set<number>;
  values: Set<number>;
  /** normalised corpus for substring tests */
  norm: string;
}

/** Builds the set of allowed facts from everything the author supplied. */
export function buildFacts(corpus: string): Facts {
  const raw = new Set<number>();
  const values = new Set<number>();
  for (const n of numbersIn(corpus)) {
    raw.add(n.raw);
    values.add(n.value);
  }
  const toks = corpus.toLowerCase().match(/\p{L}+/gu) ?? [];
  toks.forEach((w, i) => {
    const v = WORDS[w];
    if (v === undefined) return;
    raw.add(v);
    values.add(v);
    // "teen lakh" = 3 × 1,00,000; "do crore" = 2 × 1,00,00,000
    const unit = WORDS[toks[i + 1] ?? ''];
    if (unit !== undefined && unit >= 1e3 && v < 1e3) values.add(v * unit);
  });
  return { raw, values, norm: norm(corpus) };
}

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const has = (set: Set<number>, n: number) => {
  if (set.has(n)) return true;
  for (const x of set) if (near(x, n)) return true;
  return false;
};

const COUNT_AFTER = /^\s*(problems?|steps?|reasons?|mistakes?|ways?|rules?|points?|things?|parts?|questions?|lessons?|factors?|risks?|signs?|tips?|stages?|phases?|pillars?|options?)\b/i;
const COUNT_BEFORE = /\b(part|step|problem|number|no\.?|stage|phase|reason|rule|lesson|point|factor|risk|option)\s*#?$|#$/i;

/**
 * "3 PROBLEMS", "STEP 2", "PART 2": a structural count or ordinal the layout itself creates, not a fact.
 * Deliberately narrow — "9 out of 10 customers" or "5 years" are facts and must come from the script.
 */
function isSmallCount(text: string, t: NumTok): boolean {
  if (!Number.isInteger(t.raw) || t.raw < 1 || t.raw > 10 || t.value !== t.raw) return false;
  return COUNT_AFTER.test(text.slice(t.end)) || COUNT_BEFORE.test(text.slice(0, t.start));
}

/**
 * `0` is the placeholder value and is always allowed; pass `text` to also allow small counts / ordinals.
 * A figure written with a unit ("5 lakh", "50K") must match on its scaled value: the bare digit appearing elsewhere
 * in the script ("paanch hazaar") does not make "5 lakh" a supported claim.
 */
export const numberGrounded = (t: Pick<NumTok, 'raw' | 'value'> & Partial<NumTok>, f: Facts, extra: Set<number>, text?: string) => {
  if (t.raw === 0) return true;
  const scaled = t.value !== t.raw;
  const byRaw = !scaled && (has(f.raw, t.raw) || has(extra, t.raw));
  const byValue = has(f.values, t.value) || has(extra, t.value);
  const small = !scaled && text !== undefined && t.start !== undefined && t.end !== undefined && isSmallCount(text, t as NumTok);
  return byRaw || byValue || small;
};

/** True when `s` (case, punctuation and spacing aside) appears in the corpus. */
export const textGrounded = (s: string, f: Facts) => {
  const n = norm(s);
  return n === '' || f.norm.includes(n);
};

/* ------------------------------ walking ------------------------------ */

type Json = unknown;
const isObj = (v: Json): v is Record<string, Json> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Immutable deep map over every string / number leaf, with a dotted path (ids are skipped). */
export function mapLeaves(v: Json, fn: (leaf: string | number, path: string, key: string) => Json, path = '', key = ''): Json {
  if (typeof v === 'string' || typeof v === 'number') return fn(v, path, key);
  if (Array.isArray(v)) return v.map((x, i) => mapLeaves(x, fn, `${path}[${i}]`, key));
  if (isObj(v)) {
    const out: Record<string, Json> = {};
    for (const [k, x] of Object.entries(v)) out[k] = k === 'id' ? x : mapLeaves(x, fn, path ? `${path}.${k}` : k, k);
    return out;
  }
  return v;
}

/** Numbers that follow from the scene's own data: item counts, sums of item values, price − sum. */
function derived(data: Json): Set<number> {
  const out = new Set<number>();
  const visit = (v: Json) => {
    if (Array.isArray(v)) {
      out.add(v.length);
      const vals = v.filter(isObj).map((o) => o.value).filter((x): x is number => typeof x === 'number');
      if (vals.length > 1) out.add(vals.reduce((a, b) => a + b, 0));
      v.forEach(visit);
    } else if (isObj(v)) {
      const price = v.price;
      const items = v.items;
      if (typeof price === 'number' && Array.isArray(items)) {
        const sum = items.filter(isObj).reduce((a, o) => a + (typeof o.value === 'number' ? o.value : 0), 0);
        out.add(sum);
        out.add(Math.abs(price - sum));
      }
      Object.values(v).forEach(visit);
    }
  };
  visit(data);
  return out;
}

/* ------------------------------ checking ----------------------------- */

export interface Violation {
  path: string;
  kind: 'number' | 'quote' | 'source' | 'handle' | 'place' | 'evidence';
  /** hard = would put an unsupported fact on screen (must be fixed); soft = an AI judgement to review */
  severity: 'hard' | 'soft';
  message: string;
}

/** Number fields that are layout geometry or the author's own judgement, not facts. */
const GEOMETRY = new Set(['x', 'y', 'decimals', 'max', 'min']);
/** The author's own opinion (scores, risk ratings): never a fact, but the AI's guess must be flagged for review. */
const JUDGEMENT = new Set(['score', 'likelihood', 'impact']);
const PLACEHOLDER = /\[[^\]]*\]/g;
const OK_SOURCE = /^\s*(estimate|estimated|unverified|claim|claimed|reported|analysis|author|my |source needed|\[)/i;

export function checkGrounding(raw: Record<string, Json>, visual: string, dataKey: string | undefined, facts: Facts): Violation[] {
  const out: Violation[] = [];
  const data = dataKey ? raw[dataKey] : undefined;
  const extra = derived(data);
  const push = (v: Violation) => out.push(v);

  const checkString = (s: string, path: string) => {
    const text = s.replace(PLACEHOLDER, ' ');
    for (const n of numbersIn(text)) {
      if (!numberGrounded(n, facts, extra, text)) push({ path, kind: 'number', severity: 'hard', message: `"${text.slice(n.start, n.end).trim()}" in ${path} is not in the script or the supplied JSON.` });
    }
  };

  if (typeof raw.onScreen === 'string') checkString(raw.onScreen, 'onScreen');
  if (typeof raw.source === 'string') checkString(raw.source, 'source');

  if (data !== undefined) {
    mapLeaves(data, (leaf, path, key) => {
      const p = path ? `${dataKey}.${path}` : String(dataKey);
      if (typeof leaf === 'string') checkString(leaf, p);
      else if (!GEOMETRY.has(key)) {
        const ok = numberGrounded({ raw: leaf, value: leaf }, facts, extra);
        if (!ok) push({ path: p, kind: 'number', severity: JUDGEMENT.has(key) ? 'soft' : 'hard', message: JUDGEMENT.has(key) ? `${p} = ${leaf} is the AI's own judgement — set it to your view.` : `${p} = ${leaf} is not in the script or the supplied JSON.` });
      }
      return leaf;
    });
  }

  const str = (v: Json) => (typeof v === 'string' ? v : '');
  const bracket = (s: string) => /\[[^\]]*\]/.test(s);
  const grounded = (s: string) => !s.trim() || bracket(s) || textGrounded(s, facts);
  const d = isObj(data) ? data : undefined;

  if (typeof raw.source === 'string' && raw.source.trim() && !OK_SOURCE.test(raw.source) && !grounded(raw.source)) {
    push({ path: 'source', kind: 'source', severity: 'hard', message: `source "${raw.source}" is not named in the script or the supplied JSON.` });
  }

  if (visual === 'quote' && d) {
    if (!grounded(str(d.quote))) push({ path: 'quote.quote', kind: 'quote', severity: 'hard', message: 'The quotation is not word-for-word in the script or the supplied JSON. Quotes must be verbatim.' });
    for (const k of ['author', 'role', 'source']) if (!grounded(str(d[k]))) push({ path: `quote.${k}`, kind: 'source', severity: 'hard', message: `quote.${k} "${str(d[k])}" is not in the script or the supplied JSON.` });
  }
  if (visual === 'claim' && d && str(d.handle) && str(d.handle) !== '@viral.business' && !grounded(str(d.handle))) {
    push({ path: 'claim.handle', kind: 'handle', severity: 'hard', message: `claim.handle "${str(d.handle)}" is not in the script or the supplied JSON.` });
  }
  if (visual === 'map' && d) {
    for (const k of ['area', 'city']) if (!grounded(str(d[k]))) push({ path: `map.${k}`, kind: 'place', severity: 'hard', message: `map.${k} "${str(d[k])}" is not named in the script or the supplied JSON.` });
    (Array.isArray(d.pins) ? d.pins : []).forEach((p, i) => isObj(p) && !grounded(str(p.label)) && push({ path: `map.pins[${i}].label`, kind: 'place', severity: 'hard', message: `map.pins[${i}].label "${str(p.label)}" is not named in the script or the supplied JSON.` }));
  }
  if (visual === 'evidence_board' && d && Array.isArray(d.items)) {
    d.items.forEach((it, i) => {
      if (!isObj(it)) return;
      const src = str(it.source);
      const srcOk = !!src.trim() && (bracket(src) || textGrounded(src, facts));
      if (src.trim() && !srcOk) push({ path: `evidence_board.items[${i}].source`, kind: 'source', severity: 'hard', message: `evidence_board.items[${i}].source "${src}" is not in the script or the supplied JSON.` });
      if ((it.kind === 'verified' || it.kind === 'reported') && !srcOk) push({ path: `evidence_board.items[${i}].kind`, kind: 'evidence', severity: 'hard', message: `evidence_board.items[${i}] is marked ${String(it.kind).toUpperCase()} but has no source from the script or the supplied JSON.` });
    });
  }
  return out;
}

/* ------------------------------ sanitising --------------------------- */

const BLANKED = '[…]';

/** Replaces ungrounded number tokens inside a string with a visible placeholder. */
function scrub(s: string, f: Facts, extra: Set<number>): string {
  const parts: string[] = [];
  let last = 0;
  const masked = s.replace(PLACEHOLDER, (m) => ' '.repeat(m.length));
  for (const n of numbersIn(masked)) {
    if (numberGrounded(n, f, extra, masked)) continue;
    parts.push(s.slice(last, n.start), BLANKED);
    last = n.end;
  }
  parts.push(s.slice(last));
  return parts.join('');
}

/**
 * Deterministic floor: removes every hard violation by blanking it to a visible placeholder.
 * Used when the AI could not fix the scene itself. Never invents anything; never throws.
 */
export function sanitize(raw: Record<string, Json>, visual: string, dataKey: string | undefined, facts: Facts): { raw: Record<string, Json>; fixes: string[]; missing: MissingAsset[] } {
  const fixes: string[] = [];
  const missing: MissingAsset[] = [];
  const out: Record<string, Json> = { ...raw };
  const extra = derived(dataKey ? raw[dataKey] : undefined);
  const bad = new Set(checkGrounding(raw, visual, dataKey, facts).filter((v) => v.severity === 'hard').map((v) => v.path));
  if (!bad.size) return { raw: out, fixes, missing };

  if (bad.has('onScreen') && typeof out.onScreen === 'string') {
    out.onScreen = scrub(out.onScreen, facts, extra);
    fixes.push('Replaced an unsupported number in the on-screen text with […].');
    missing.push({ kind: 'data', note: 'On-screen text has a blank […] where the script gave no figure.' });
  }
  if (bad.has('source')) {
    out.source = 'SOURCE NEEDED';
    fixes.push('Replaced an unsupported source with "SOURCE NEEDED".');
    missing.push({ kind: 'source', note: 'Add the source for this scene.' });
  }
  if (dataKey && out[dataKey] !== undefined) {
    out[dataKey] = mapLeaves(out[dataKey], (leaf, path, key) => {
      const p = path ? `${dataKey}.${path}` : dataKey;
      if (typeof leaf === 'string') {
        if (bad.has(p)) {
          if (visual === 'quote' && path === 'quote') {
            fixes.push('Replaced an unverifiable quotation with a placeholder.');
            missing.push({ kind: 'source', note: 'Paste the exact quotation and who said it.' });
            return '[QUOTE NEEDED — paste the exact words]';
          }
          if (visual === 'claim' && path === 'handle') return '@viral.business';
          if (/^(source|author|role|area|city)$/.test(key) || /pins\[\d+\]\.label$/.test(path)) {
            fixes.push(`Cleared an unsupported ${p}.`);
            missing.push({ kind: 'source', note: `Fill in ${p} from your research.` });
            return '';
          }
          fixes.push(`Replaced an unsupported number in ${p} with […].`);
          missing.push({ kind: 'data', note: `Fill in ${p} from your research.` });
          return scrub(leaf, facts, extra);
        }
        return leaf;
      }
      if (bad.has(p)) {
        fixes.push(`Set unsupported ${p} to 0 (placeholder).`);
        missing.push({ kind: 'data', note: `Enter the real figure for ${p}.` });
        return 0;
      }
      return leaf;
    });
    if (visual === 'evidence_board' && isObj(out[dataKey]) && Array.isArray((out[dataKey] as Record<string, Json>).items)) {
      (out[dataKey] as Record<string, Json[]>).items = ((out[dataKey] as Record<string, Json[]>).items as Json[]).map((it, i) => {
        if (!isObj(it) || !bad.has(`evidence_board.items[${i}].kind`)) return it;
        fixes.push(`Downgraded evidence item ${i + 1} to CLAIM (no source).`);
        missing.push({ kind: 'source', note: `Add a source for evidence item ${i + 1} before marking it verified.` });
        return { ...it, kind: 'claim' };
      });
    }
  }
  return { raw: out, fixes, missing };
}
