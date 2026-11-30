/** Worst-case data for every new layout: every list at its max, every text at its max length.   node scripts/run.mjs make-stress */
import fs from 'node:fs';
import { LAYOUTS, NEW_LAYOUT_IDS } from '@/lib/layouts/registry';
import type { Field } from '@/lib/layouts/schema';

const WORDS = ['Cold', 'chain', 'margins', 'supplier', 'delivery', 'customers', 'packaging', 'wastage', 'repeat', 'orders'];
const text = (len: number, seed: number) => {
  let s = '';
  for (let i = 0; s.length < len; i++) s += (s ? ' ' : '') + WORDS[(i + seed) % WORDS.length];
  return s.slice(0, len).trim();
};

let seed = 0;
function fill(f: Field, key: string, big: boolean): unknown {
  seed++;
  switch (f.t) {
    case 'string':
      return text(f.max ?? 30, seed);
    case 'number': {
      // plain numbers wide enough to stress counters; ranged numbers vary within range
      if (f.max !== undefined) return f.min !== undefined ? Math.round(f.min + ((f.max - f.min) * ((seed % 7) + 1)) / 8) : f.max;
      return big ? 1234567 / (1 + (seed % 5)) : 1000 * ((seed % 7) + 1);
    }
    case 'boolean':
      return f.def ?? true;
    case 'enum':
      return f.values.filter(Boolean)[seed % f.values.filter(Boolean).length] ?? f.def;
    case 'object':
      return Object.fromEntries(Object.entries(f.shape).map(([k, sub]) => [k, fill(sub, k, big)]));
    case 'array': {
      const count = f.max ?? f.soft ?? 6;
      return Array.from({ length: count }, (_, i) => fill(f.of, `${key}[${i}]`, big));
    }
  }
}

const out: Record<string, Record<string, unknown>> = {};
for (const id of NEW_LAYOUT_IDS) {
  const l = LAYOUTS[id];
  seed = 0;
  out[id] = {
    text: text(120, 3),
    onScreen: text(60, 1),
    type: l.role,
    visual: id,
    duration: 12,
    [l.data!.key]: fill(l.data!.schema, l.data!.key, false),
  };
}
fs.mkdirSync('.bob/tmp', { recursive: true });
fs.writeFileSync('.bob/tmp/stress.json', JSON.stringify(out));
console.log(`stress data for ${Object.keys(out).length} layouts`);
