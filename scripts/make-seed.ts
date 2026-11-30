/** Builds .bob/tmp/seed.json (projects for the browser end-to-end run).   node scripts/run.mjs make-seed */
import fs from 'node:fs';
import { LAYOUT_LIST } from '@/lib/layouts/registry';
import { parseScriptJson } from '@/lib/scriptParser';
import { revealCount } from '@/lib/scenes';
import type { Project, Scene } from '@/types';

const now = Date.now();
const mk = (id: string, title: string, scenes: Scene[]): Project =>
  ({
    id,
    title,
    businessName: title,
    location: '',
    category: '',
    series: 'reality-check',
    status: 'draft',
    tags: [],
    fields: {},
    researchNotes: '',
    research: [],
    attachments: [],
    timeline: [],
    suppliers: [],
    createdAt: now,
    updatedAt: now,
    reels: [{ id: `${id}-r`, part: 1, title, status: 'draft', scriptTitle: title, scenes, caption: '', sources: [], createdAt: now, updatedAt: now }],
  }) as unknown as Project;

const all = parseScriptJson(JSON.stringify({ scenes: LAYOUT_LIST.map((l) => ({ ...l.example, duration: 4 })) })).scenes;
const withManual = all.map((s) => ({ ...s, manualReveal: revealCount(s) > 0 }));

const real: Scene[] = [];
for (const f of fs.readdirSync('content/frozen-fruit-bars').filter((x) => x.endsWith('.json')).sort()) {
  const r = parseScriptJson(fs.readFileSync(`content/frozen-fruit-bars/${f}`, 'utf8'));
  real.push(...r.scenes);
}

fs.mkdirSync('.bob/tmp', { recursive: true });
fs.writeFileSync(
  '.bob/tmp/seed.json',
  JSON.stringify({ projects: [mk('p-all', 'All 30 layouts', withManual), mk('p-real', 'Frozen fruit bars (legacy scripts)', real)], counts: { all: withManual.length, real: real.length, manual: withManual.filter((s) => s.manualReveal).length } }),
);
console.log(`seed: ${withManual.length} layout scenes (${withManual.filter((s) => s.manualReveal).length} manual-reveal), ${real.length} legacy scenes`);
