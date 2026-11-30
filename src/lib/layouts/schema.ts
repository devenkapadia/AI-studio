/**
 * Tiny declarative schema engine for layout data.
 *
 * One `Field` description drives four things so they can never drift apart:
 *   - coerce()   tolerant read of raw/untrusted JSON into a safe, fully-defaulted value
 *   - validate() human-readable issues (error / warn / info) for raw or stored data
 *   - blank()    an empty value for the editor
 *   - describe() documentation rows for the gallery and docs/LAYOUTS.md
 *
 * Property names are matched as written, then as snake_case/camelCase, then via `aliases`
 * (so `variable_cost` and `variableCost` both work, as the original parser allowed).
 */
import { uid } from '../ids';

export type IssueLevel = 'error' | 'warn' | 'info';
export interface Issue {
  level: IssueLevel;
  /** dotted path inside the layout data, e.g. `steps[2].label` ('' = the whole value) */
  path: string;
  message: string;
}

interface Base {
  doc: string;
  /** Required: missing / empty is an error. */
  req?: boolean;
  /** Extra accepted spellings in raw JSON (snake/camel variants are automatic). */
  aliases?: string[];
}
export interface StrField extends Base {
  t: 'string';
  def?: string;
  long?: boolean;
  max?: number;
  ph?: string;
}
export interface NumField extends Base {
  t: 'number';
  def?: number;
  min?: number;
  max?: number;
  int?: boolean;
  ph?: string;
}
export interface BoolField extends Base {
  t: 'boolean';
  def?: boolean;
}
export interface EnumField extends Base {
  t: 'enum';
  values: readonly string[];
  def: string;
  labels?: Record<string, string>;
}
export interface ArrField extends Base {
  t: 'array';
  of: ObjField;
  min?: number;
  /** Hard cap: beyond this the 9:16 canvas cannot show items legibly; extra items are ignored by the renderer. */
  max?: number;
  /** Soft cap (existing layouts): the renderer shows every item but more than this may overflow the safe area. */
  soft?: number;
  /** Field that a bare string item maps to: `["a","b"]` ≡ `[{label:"a"},{label:"b"}]`. */
  primary?: string;
  addLabel?: string;
}
export interface ObjField extends Base {
  t: 'object';
  shape: Shape;
}
export type Field = StrField | NumField | BoolField | EnumField | ArrField | ObjField;
export type Shape = Record<string, Field>;

/* ------------------------------ builders ---------------------------- */
// terse constructors keep the layout definitions readable
export const s = (doc: string, o: Omit<StrField, 't' | 'doc'> = {}): StrField => ({ t: 'string', doc, ...o });
export const n = (doc: string, o: Omit<NumField, 't' | 'doc'> = {}): NumField => ({ t: 'number', doc, ...o });
export const b = (doc: string, o: Omit<BoolField, 't' | 'doc'> = {}): BoolField => ({ t: 'boolean', doc, ...o });
export const e = (doc: string, values: readonly string[], def: string, o: Omit<EnumField, 't' | 'doc' | 'values' | 'def'> = {}): EnumField => ({ t: 'enum', doc, values, def, ...o });
export const o = (doc: string, shape: Shape, x: Omit<ObjField, 't' | 'doc' | 'shape'> = {}): ObjField => ({ t: 'object', doc, shape, ...x });
export const a = (doc: string, of: ObjField, x: Omit<ArrField, 't' | 'doc' | 'of'> = {}): ArrField => ({ t: 'array', doc, of, ...x });

/* ------------------------------ helpers ----------------------------- */

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const normEnum = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');

/** All spellings accepted for a key. */
export function spellings(key: string, f: Field): string[] {
  return [key, snake(key), ...(f.aliases ?? [])];
}
function pick(raw: Record<string, unknown>, key: string, f: Field): unknown {
  for (const k of spellings(key, f)) if (raw[k] !== undefined) return raw[k];
  return undefined;
}

function toNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string' && v.trim() !== '') {
    // deliberately strict ("₹199", "62%", "1,000" are not numbers) — the legacy parser reads those as 0, so validation says so
    const x = Number(v.trim());
    return Number.isFinite(x) ? x : undefined;
  }
  return undefined;
}

/** An item is "empty" when none of its text fields has content (so half-filled editor rows are skipped when rendering). */
export function isEmptyItem(item: unknown): boolean {
  if (!isObj(item)) return true;
  return !Object.entries(item).some(([k, v]) => k !== 'id' && typeof v === 'string' && v.trim() !== '');
}

/* ------------------------------ coerce ------------------------------ */

export interface CoerceOpts {
  /** 'uid' = fresh random ids (import/editor). 'index' = stable positional ids (rendering). Existing ids are always kept. */
  ids?: 'uid' | 'index';
  /** Render mode: drop array items whose text fields are all empty and cap lists at their `max`. */
  render?: boolean;
}

export function coerce(f: Field, raw: unknown, opts: CoerceOpts = {}): any {
  switch (f.t) {
    case 'string': {
      if (typeof raw === 'string') return raw;
      if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
      return f.def ?? '';
    }
    case 'number': {
      let v = toNumber(raw) ?? f.def ?? 0;
      if (f.min !== undefined) v = Math.max(f.min, v);
      if (f.max !== undefined) v = Math.min(f.max, v);
      return f.int ? Math.round(v) : v;
    }
    case 'boolean':
      return raw === true || normEnum(raw) === 'true' ? true : raw === false || normEnum(raw) === 'false' ? false : (f.def ?? false);
    case 'enum': {
      const v = normEnum(raw);
      return f.values.includes(v) ? v : f.def;
    }
    case 'object': {
      const src = isObj(raw) ? raw : {};
      const out: Record<string, unknown> = {};
      for (const [k, sub] of Object.entries(f.shape)) out[k] = coerce(sub, pick(src, k, sub), opts);
      return out;
    }
    case 'array': {
      const list = Array.isArray(raw) ? raw : [];
      const items: Record<string, unknown>[] = [];
      list.forEach((item, i) => {
        let src: unknown = item;
        if ((typeof item === 'string' || typeof item === 'number') && f.primary) src = { [f.primary]: String(item) };
        if (!isObj(src)) return;
        const c = coerce(f.of, src, opts) as Record<string, unknown>;
        c.id = typeof src.id === 'string' && src.id ? src.id : opts.ids === 'index' ? String(i) : uid();
        if (opts.render && isEmptyItem(c)) return;
        items.push(c);
      });
      return opts.render && f.max ? items.slice(0, f.max) : items;
    }
  }
}

/* ------------------------------ blank ------------------------------- */

/** Empty value for the editor. Arrays start with their minimum number of empty rows. */
export function blank(f: Field): any {
  switch (f.t) {
    case 'string':
      return f.def ?? '';
    case 'number':
      return f.def ?? 0;
    case 'boolean':
      return f.def ?? false;
    case 'enum':
      return f.def;
    case 'object':
      return Object.fromEntries(Object.entries(f.shape).map(([k, sub]) => [k, blank(sub)]));
    case 'array':
      return Array.from({ length: f.min ?? (f.req ? 1 : 0) }, () => blankItem(f));
  }
}
export function blankItem(f: ArrField): Record<string, unknown> {
  return { ...blank(f.of), id: uid() };
}

/* ------------------------------ validate ---------------------------- */

export interface ValidateOpts {
  /** Warn about properties the schema does not know (import only; stored data carries ids etc.). */
  strictKeys?: boolean;
}

const label = (path: string) => (path ? `"${path}"` : 'value');
const typeName = (v: unknown) => (Array.isArray(v) ? 'a list' : v === null ? 'null' : isObj(v) ? 'an object' : `a ${typeof v}`);

export function validate(f: Field, raw: unknown, path = '', opts: ValidateOpts = {}, out: Issue[] = []): Issue[] {
  const add = (level: IssueLevel, message: string, p = path) => out.push({ level, path: p, message });
  const missing = raw === undefined || raw === null;
  switch (f.t) {
    case 'string': {
      if (!missing && typeof raw !== 'string' && typeof raw !== 'number' && typeof raw !== 'boolean') add('error', `${label(path)} must be text, got ${typeName(raw)}.`);
      else if (f.req && (missing || String(raw).trim() === '')) add('error', `${label(path)} is required.`);
      else if (f.max && typeof raw === 'string' && raw.length > f.max) add('warn', `${label(path)} is ${raw.length} characters; over ${f.max} it gets very small on a 9:16 screen.`);
      break;
    }
    case 'number': {
      if (missing) {
        if (f.req) add('error', `${label(path)} is required.`);
        break;
      }
      const v = toNumber(raw);
      if (v === undefined) add('error', `${label(path)} must be a number, got ${JSON.stringify(raw)}.`);
      else if ((f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max)) add('warn', `${label(path)} is ${v}; allowed range is ${f.min ?? '−∞'}–${f.max ?? '∞'} (it will be clamped).`);
      break;
    }
    case 'boolean':
      if (!missing && typeof raw !== 'boolean' && !['true', 'false'].includes(normEnum(raw))) add('warn', `${label(path)} should be true or false.`);
      break;
    case 'enum':
      if (missing || raw === '') {
        if (f.req) add('error', `${label(path)} is required (${f.values.filter(Boolean).join(' | ')}).`);
      } else if (!f.values.includes(normEnum(raw))) add('warn', `${label(path)} "${String(raw)}" is not one of ${f.values.filter(Boolean).join(' | ')}; using "${f.def || '(none)'}".`);
      break;
    case 'object': {
      if (missing) {
        if (f.req) add('error', `${label(path)} is required.`);
        break;
      }
      if (!isObj(raw)) {
        add('error', `${label(path)} must be an object, got ${typeName(raw)}.`);
        break;
      }
      const known = new Set<string>(['id']);
      for (const [k, sub] of Object.entries(f.shape)) {
        spellings(k, sub).forEach((x) => known.add(x));
        validate(sub, pick(raw, k, sub), path ? `${path}.${k}` : k, opts, out);
      }
      if (opts.strictKeys) for (const k of Object.keys(raw)) if (!known.has(k)) add('warn', `Unknown field "${path ? `${path}.` : ''}${k}" is ignored.`, path ? `${path}.${k}` : k);
      break;
    }
    case 'array': {
      if (missing) {
        if (f.req) add('error', `${label(path)} is required.`);
        break;
      }
      if (!Array.isArray(raw)) {
        add('error', `${label(path)} must be a list, got ${typeName(raw)}.`);
        break;
      }
      let filled = 0;
      raw.forEach((item, i) => {
        const p = `${path}[${i}]`;
        let src: unknown = item;
        if ((typeof item === 'string' || typeof item === 'number') && f.primary) src = { [f.primary]: String(item) };
        if (!isObj(src)) {
          add('error', `${label(p)} must be an object${f.primary ? ' or a text string' : ''}, got ${typeName(item)}.`, p);
          return;
        }
        if (!isEmptyItem(src)) filled++;
        validate(f.of, src, p, opts, out);
      });
      const min = f.min ?? (f.req ? 1 : 0);
      if (min && filled < min) add('error', `${label(path)} needs at least ${min} item${min > 1 ? 's' : ''} (has ${filled}).`);
      if (f.max && filled > f.max) add('warn', `${label(path)} has ${filled} items; only the first ${f.max} fit the 9:16 canvas and the rest are ignored.`);
      else if (f.soft && filled > f.soft) add('info', `${label(path)} has ${filled} items; more than ${f.soft} may be cramped on the 9:16 canvas.`);
      break;
    }
  }
  return out;
}

/* ------------------------------ describe ---------------------------- */

export interface DocRow {
  path: string;
  type: string;
  required: boolean;
  doc: string;
  detail: string;
}

export function describe(f: Field, path = '', out: DocRow[] = []): DocRow[] {
  const row = (type: string, detail = '') => out.push({ path: path || '(root)', type, required: !!f.req, doc: f.doc, detail });
  switch (f.t) {
    case 'string':
      row('text', [f.def ? `default "${f.def}"` : '', f.max ? `≤ ${f.max} chars recommended` : ''].filter(Boolean).join('; '));
      break;
    case 'number':
      row(f.int ? 'integer' : 'number', [f.min !== undefined || f.max !== undefined ? `${f.min ?? ''}–${f.max ?? ''}` : '', f.def !== undefined ? `default ${f.def}` : ''].filter(Boolean).join('; '));
      break;
    case 'boolean':
      row('true/false', `default ${f.def ?? false}`);
      break;
    case 'enum':
      row('one of', `${f.values.map((v) => (v === '' ? '""' : v)).join(' | ')}; default ${f.def === '' ? '""' : f.def}`);
      break;
    case 'object':
      if (path) row('object');
      for (const [k, sub] of Object.entries(f.shape)) describe(sub, path ? `${path}.${k}` : k, out);
      break;
    case 'array': {
      row('list', [f.min ? `min ${f.min}` : '', f.max ? `max ${f.max}` : f.soft ? `≤ ${f.soft} recommended` : '', f.primary ? `a bare string means { ${f.primary} }` : ''].filter(Boolean).join('; '));
      for (const [k, sub] of Object.entries(f.of.shape)) describe(sub, `${path || ''}[].${k}`, out);
      break;
    }
  }
  return out;
}
