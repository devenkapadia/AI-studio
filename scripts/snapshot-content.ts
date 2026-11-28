/**
 * Parses every content/**\/*.json script with the current parser and writes a
 * normalised snapshot (ids stripped). Used to prove that parser changes do not
 * alter existing scripts:   node scripts/run.mjs snapshot-content <out.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseScriptJson } from '@/lib/scriptParser';

const strip = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(strip);
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([k]) => k !== 'id')
        .map(([k, x]) => [k, strip(x)]),
    );
  }
  return v;
};

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith('.json') ? [p] : [];
  });
}

const out: Record<string, unknown> = {};
for (const f of walk('content').sort()) {
  const r = parseScriptJson(fs.readFileSync(f, 'utf8'));
  out[f.replace(/\\/g, '/')] = { ok: r.ok, title: r.title, scenes: strip(r.scenes) };
}
fs.writeFileSync(process.argv[2] ?? '.bob/tmp/snapshot.json', JSON.stringify(out, null, 2));
console.log(`snapshot: ${Object.keys(out).length} files, ${Object.values(out).reduce((a: number, x) => a + ((x as { scenes: unknown[] }).scenes?.length ?? 0), 0)} scenes`);
