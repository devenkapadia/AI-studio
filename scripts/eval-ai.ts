/**
 * Live evaluation of the AI Script Director on three different content types.
 *   node scripts/run.mjs eval-ai            (uses the key from the environment / .env; never printed)
 * Scores scene count, layout variety, JSON validity (through the real importer) and dialogue preservation.
 * Raw results are written to .bob/tmp/eval-<name>.json for inspection.
 */
import fs from 'node:fs';
import path from 'node:path';
import { direct } from '../server/ai/director';
import { GeminiProvider } from '../server/ai/gemini';
import { splitSentences, parseScriptJson } from '../src/lib/scriptParser';
import { seriesBrief } from '../src/lib/ai/series';
import { dialoguePreserved } from '../src/lib/ai/source';
import { buildFacts } from '../src/lib/ai/grounding';
import { assess, blockers } from '../src/lib/ai/compose';
import { groupOf, varietyFindings } from '../src/lib/ai/variety';
import { LAYOUTS } from '../src/lib/layouts/registry';
import type { SeriesId } from '../src/types';
import type { Block } from '../src/lib/ai/types';

interface Case {
  name: string;
  series: SeriesId;
  sentences: string[];
  instructions: string;
}

const fruit = fs
  .readdirSync('content/frozen-fruit-bars')
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => (JSON.parse(fs.readFileSync(path.join('content/frozen-fruit-bars', f), 'utf8')).scenes as { text: string }[]).map((s) => s.text));

const text = (f: string) => fs.readFileSync(path.join('content/ai-eval', f), 'utf8');

const CASES: Case[] = [
  { name: 'reality-check-frozen-fruit-bars', series: 'reality-check', sentences: splitSentences(fruit.join(' ')), instructions: '' },
  { name: 'found-abroad-ramen-vending', series: 'found-abroad', sentences: splitSentences(text('found-abroad-ramen-vending.txt')), instructions: 'Fast, curious tone. Keep the creator on camera for the opinion and verdict.' },
  { name: 'autopsy-juicero', series: 'autopsy', sentences: splitSentences(text('autopsy-juicero.txt')), instructions: 'Documentary tone. Separate reported facts from my own analysis.' },
];

const only = process.argv[2];
const provider = new GeminiProvider();
if (!provider.configured()) {
  console.error('No Gemini key configured (GEMINI_API_KEY / GOOGLE_API_KEY). Cannot run the live evaluation.');
  process.exit(2);
}

let failed = 0;
const rows: Record<string, string | number>[] = [];
for (const c of CASES.filter((x) => !only || x.name.includes(only))) {
  const blocks: Block[] = [{ kind: 'open', sentences: c.sentences }];
  console.log(`\n=== ${c.name}  (${c.sentences.length} sentences, series ${c.series}) ===`);
  const r = await direct({ series: c.series, seriesBrief: seriesBrief(c.series), instructions: c.instructions, blocks }, provider);
  fs.mkdirSync('.bob/tmp', { recursive: true });
  fs.writeFileSync(`.bob/tmp/eval-${c.name}.json`, JSON.stringify(r, null, 2));

  const raws = r.drafts.map((d) => d.raw);
  const visuals = raws.map((x) => String(x.visual));
  const spoken = raws.map((x) => String(x.text));
  const preserved = dialoguePreserved(c.sentences, spoken);

  // JSON validity through the REAL importer, and the grounding/schema blockers through the shared assessor
  const imported = parseScriptJson(JSON.stringify({ title: r.title, scenes: raws }));
  const facts = buildFacts([...c.sentences, c.instructions].join('\n'));
  const blocked = raws.flatMap((raw, i) => blockers(assess(raw, facts)).map((m) => `scene ${i + 1}: ${m}`));
  const schemaWarn = imported.warnings.length;

  const distinct = new Set(visuals).size;
  let maxRun = 1;
  for (let i = 0, run = 1; i < visuals.length; i++) {
    run = i && visuals[i] === visuals[i - 1] ? run + 1 : 1;
    maxRun = Math.max(maxRun, run);
  }
  const groups = { camera: 0, type: 0, media: 0, structured: 0 };
  visuals.forEach((v) => groups[groupOf(v)]++);
  const findings = varietyFindings(raws.map((x) => ({ visual: String(x.visual), spoken: String(x.text), duration: Number(x.duration) })), { sentenceCount: c.sentences.length });
  const missing = r.drafts.reduce((a, d) => a + d.missing.length, 0);
  const fixes = r.drafts.reduce((a, d) => a + d.fixes.length, 0);
  const total = raws.reduce((a, x) => a + Number(x.duration), 0);

  console.log(`title: ${r.title}\nhook: ${r.analysis.hook}\napproach: ${r.analysis.approach}`);
  r.drafts.forEach((d, i) => {
    const x = d.raw;
    console.log(`${String(i + 1).padStart(2)}. ${String(x.visual).padEnd(18)} ${String(x.duration).padStart(2)}s  "${String(x.onScreen ?? '').slice(0, 44)}"  <- ${String(x.text).slice(0, 60)}…${d.fixes.length ? `  [fixes ${d.fixes.length}]` : ''}`);
  });
  console.log(`layouts: ${distinct} distinct, max same-in-a-row ${maxRun}, groups ${JSON.stringify(groups)}`);
  console.log(`calls ${r.stats.calls}, repair rounds ${r.stats.repairRounds}, ${Math.round(r.stats.ms / 1000)}s, model ${r.stats.model}`);
  if (r.notes.length) console.log('notes:\n  - ' + r.notes.join('\n  - '));
  if (blocked.length) console.log('BLOCKERS:\n  - ' + blocked.join('\n  - '));

  const ok = imported.ok && imported.scenes.length === raws.length && preserved && !blocked.length && maxRun <= 2 && raws.every((x) => LAYOUTS[x.visual as keyof typeof LAYOUTS]);
  if (!ok) failed++;
  rows.push({
    case: c.name,
    sentences: c.sentences.length,
    scenes: raws.length,
    layouts: distinct,
    maxRun,
    seconds: Math.round(total),
    dialogue: preserved ? 'exact' : 'CHANGED',
    importOk: imported.ok ? 'yes' : 'NO',
    importWarnings: schemaWarn,
    blockers: blocked.length,
    autoFixes: fixes,
    missingAssets: missing,
    varietyNotes: findings.length,
    result: ok ? 'PASS' : 'FAIL',
  });
}
console.log('\n');
console.table(rows);
process.exit(failed ? 1 : 0);
