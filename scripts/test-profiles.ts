/**
 * Project-profile + golden-prompt tests (P1).   node scripts/run.mjs test-profiles
 * Offline, no network, no key. Reads nothing from IndexedDB. Writes nothing.
 *
 *  1. The BUSINESS UNFILTERED profile validates and mirrors the values already in the code (anti-drift).
 *  2. Layout-policy precedence/validation cannot be ambiguous.
 *  3. Registry lookup + fallback rules.
 *  4. GOLDEN: the prompts the Director builds today equal the tracked fixtures in profiles/business-unfiltered/golden/ byte-for-byte.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { instructionsDoc, systemPrompt, directPrompt, scenePrompt, repairPrompt, JSON_RETRY } from '../server/ai/prompt';
import { GeminiProvider } from '../server/ai/gemini';
import { buildCatalog, layoutQuickRef, animationTable, TRANSITION_IDS } from '../src/lib/ai/catalog';
import { seriesBrief } from '../src/lib/ai/series';
import { MAX_SCENE_WORDS } from '../src/lib/ai/source';
import { SERIES } from '../src/data/series';
import { ASSET_FOLDERS, DEFAULT_SETTINGS } from '../src/types';
import { LAYOUT_IDS } from '../src/lib/layouts/registry';
import { DEFAULT_CONFIG } from '../src/lib/intro/config';
import { CANVAS_W, CANVAS_H } from '../src/engine/Canvas';
import { DEFAULT_PROFILE_ID, businessUnfiltered, getProfile, listProfiles, resolveProfile } from '../profiles';
import { DEFAULT_MAX_SCENE_WORDS, FALLBACK_LAYOUT, normalizeProfile, resolveLayouts, validateLayoutPolicy, validateProfile, type LayoutPolicy, type ProfileInput } from '../profiles/schema';

let pass = 0;
const fails: string[] = [];
function t(name: string, fn: () => void) {
  try {
    fn();
    pass++;
  } catch (e) {
    fails.push(`${name}: ${(e as Error).message}`);
  }
}
const eq = (a: unknown, b: unknown, m = '') => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`);
};
const ok = (c: unknown, m: string) => {
  if (!c) throw new Error(m);
};
const has = (errs: string[], frag: string) => ok(errs.some((e) => e.includes(frag)), `expected an error containing "${frag}", got ${JSON.stringify(errs)}`);

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const GOLD = 'profiles/business-unfiltered/golden';

/* ------------------------- 1. profile mirrors the code ------------------------ */

t('BU profile validates', () => eq(validateProfile(businessUnfiltered, LAYOUT_IDS), []));
t('BU id/name/tagline', () => {
  eq(businessUnfiltered.id, 'business-unfiltered');
  eq(businessUnfiltered.name, 'BUSINESS UNFILTERED');
  ok(read('src/components/Shell.tsx').includes(businessUnfiltered.tagline!), 'tagline not found in Shell.tsx');
  ok(read('src/features/Dashboard.tsx').includes(businessUnfiltered.tagline!), 'tagline not found in Dashboard.tsx');
});
t('series mirror src/data/series.ts (ids, names, short, kicker, workspace, order)', () => {
  eq(
    businessUnfiltered.series,
    SERIES.map((s) => ({ id: s.id, name: s.name, short: s.short, kicker: s.kicker, workspace: s.workspace })),
  );
});
t('brand.handle mirrors DEFAULT_SETTINGS.creatorHandle and the intro default', () => {
  eq(businessUnfiltered.brand.handle, DEFAULT_SETTINGS.creatorHandle);
  eq(businessUnfiltered.brand.handle, DEFAULT_CONFIG.brand.handle);
});
t('brand.introBrand mirrors DEFAULT_CONFIG.brand', () => eq(businessUnfiltered.brand.introBrand, [DEFAULT_CONFIG.brand.line1, DEFAULT_CONFIG.brand.line2, DEFAULT_CONFIG.brand.by]));
t('assetFolders mirror ASSET_FOLDERS (types.ts) and vite.config.ts', () => {
  eq(businessUnfiltered.assetFolders, [...ASSET_FOLDERS]);
  const vite = read('vite.config.ts');
  for (const f of ASSET_FOLDERS) ok(vite.includes(`'${f}'`), `vite.config.ts lacks folder ${f}`);
});
t('maxSceneWords mirrors MAX_SCENE_WORDS (40) and the schema default', () => {
  eq(businessUnfiltered.director.maxSceneWords, MAX_SCENE_WORDS);
  eq(MAX_SCENE_WORDS, 40);
  eq(DEFAULT_MAX_SCENE_WORDS, MAX_SCENE_WORDS);
});
t('doc still says "about 35 spoken words" (advisory) while code enforces 40: both pinned, neither changed', () => {
  ok(read('docs/AI_SCRIPT_DIRECTOR.md').includes('never cover more than about 35 spoken words'), 'advisory 35 text changed');
});
t('modelChain mirrors GeminiProvider.models', () => eq(businessUnfiltered.ai.modelChain, [...new GeminiProvider().models]));
t('storage ids unchanged ("business-actually")', () => {
  eq(businessUnfiltered.storage, { legacyDb: 'business-actually', backupApp: 'business-actually' });
  ok(/const DB_NAME = 'business-actually';/.test(read('src/lib/db.ts')), 'db.ts DB_NAME changed');
  ok(/const DB_VERSION = 1;/.test(read('src/lib/db.ts')), 'db.ts DB_VERSION changed');
  ok(/app: 'business-actually';/.test(read('src/lib/backup.ts')) && /version: 1;/.test(read('src/lib/backup.ts')), 'backup.ts identifiers changed');
});
t('output mirrors the canvas', () => eq(businessUnfiltered.output, { aspect: '9:16', width: CANVAS_W, height: CANVAS_H }));
t('locale: Hinglish / en-IN / INR', () => {
  eq(businessUnfiltered.locale.language, 'Hinglish');
  eq(businessUnfiltered.locale.numberLocale, 'en-IN');
  eq(businessUnfiltered.locale.currency, { symbol: '\u20B9', code: 'INR' });
});
t('BU keeps catalogExamples "registry", layouts "all", instruction file = the existing doc', () => {
  eq(businessUnfiltered.director.catalogExamples, 'registry');
  eq(businessUnfiltered.layouts, { mode: 'all' });
  eq(businessUnfiltered.director.instructionsFile, 'docs/AI_SCRIPT_DIRECTOR.md');
  ok(fs.existsSync(path.join(ROOT, businessUnfiltered.director.instructionsFile)), 'instruction file missing');
});
t('BU declares no writer (Writer is new, P7)', () => ok(businessUnfiltered.writer === undefined, 'writer must be absent'));
t('no "script-lab" profile exists; it is a workspace id', () => {
  ok(getProfile('script-lab') === undefined, 'script-lab profile registered');
  has(validateProfile({ ...businessUnfiltered, id: 'script-lab' }, LAYOUT_IDS), 'reserved');
  ok(businessUnfiltered.workspaces.includes('script-lab'), 'script-lab workspace not declared');
});
t('profile object is deterministic and JSON-serialisable', () => eq(JSON.parse(JSON.stringify(businessUnfiltered)), businessUnfiltered));

/* ------------------------------ normalize defaults ----------------------------- */

const minimal: ProfileInput = {
  id: 'example-project',
  name: 'Example',
  brand: { logoText: 'EXAMPLE', handle: '@example' },
  locale: { language: 'English', numberLocale: 'en-GB', currency: { symbol: '£', code: 'GBP' } },
  workspaces: ['reel-studio', 'script-lab'],
  series: [],
  director: { instructionsFile: 'profiles/example-project/director.md' },
  output: { aspect: '9:16', width: 1080, height: 1920 },
  storage: { legacyDb: 'business-actually', backupApp: 'business-actually' },
  ai: { provider: 'gemini' },
};
t('new profile defaults: layouts all, maxSceneWords 40, catalogExamples neutral (D-2)', () => {
  const p = normalizeProfile(minimal);
  eq(p.layouts, { mode: 'all' });
  eq(p.director.maxSceneWords, 40);
  eq(p.director.catalogExamples, 'neutral');
  eq(validateProfile(p, LAYOUT_IDS), []);
});
t('explicit values are not overridden by defaults', () => {
  const p = normalizeProfile({ ...minimal, director: { ...minimal.director, maxSceneWords: 35, catalogExamples: 'registry' }, layouts: { mode: 'prefer', prefer: ['quote'] } });
  eq(p.director.maxSceneWords, 35);
  eq(p.director.catalogExamples, 'registry');
  eq(p.layouts, { mode: 'prefer', prefer: ['quote'] });
});
t("catalogExamples 'profile' requires layoutExamples; other modes forbid them", () => {
  const base = normalizeProfile(minimal);
  has(validateProfile({ ...base, director: { ...base.director, catalogExamples: 'profile' } }, LAYOUT_IDS), 'layoutExamples is required');
  has(validateProfile({ ...base, director: { ...base.director, layoutExamples: { quote: {} } } }, LAYOUT_IDS), 'only allowed when');
  eq(validateProfile({ ...base, director: { ...base.director, catalogExamples: 'profile', layoutExamples: { quote: {} } } }, LAYOUT_IDS), []);
  has(validateProfile({ ...base, director: { ...base.director, catalogExamples: 'profile', layoutExamples: { nope: {} } } }, LAYOUT_IDS), 'unknown layout "nope"');
});
t('profile validation catches bad fields', () => {
  const base = normalizeProfile(minimal);
  has(validateProfile({ ...base, id: 'Bad_Id' }, LAYOUT_IDS), 'kebab');
  has(validateProfile({ ...base, workspaces: ['reel-studio', 'reel-studio'] }, LAYOUT_IDS), 'more than once');
  has(validateProfile({ ...base, workspaces: ['nope' as never] }, LAYOUT_IDS), 'unknown workspace');
  has(validateProfile({ ...base, director: { ...base.director, maxSceneWords: 2 } }, LAYOUT_IDS), 'maxSceneWords');
  has(validateProfile({ ...base, output: { aspect: '9:16', width: 1920, height: 1080 } }, LAYOUT_IDS), 'portrait');
  has(validateProfile({ ...base, ai: { provider: 'gemini', timeoutMs: 5 } }, LAYOUT_IDS), 'timeoutMs');
  const s = { id: 'a', name: 'A', short: 'A', kicker: 'A', workspace: 'reel' as const };
  has(validateProfile({ ...base, series: [s, s] }, LAYOUT_IDS), 'duplicated');
});

/* ------------------------- 2. layout policy precedence ------------------------- */

const R = (p: LayoutPolicy) => resolveLayouts(p, LAYOUT_IDS);
t("mode 'all': every registry layout allowed, none preferred", () => {
  const r = R({ mode: 'all' });
  eq(r.allowed, [...LAYOUT_IDS]);
  eq(r.preferred, []);
  eq(r.allowed.length, 30);
});
t("mode 'allow': hard whitelist + fallback always added, registry order", () => {
  const r = R({ mode: 'allow', allow: ['verdict', 'quote'] });
  ok(r.allowed.includes(FALLBACK_LAYOUT), 'fallback missing');
  eq(r.allowed, LAYOUT_IDS.filter((i) => ['verdict', 'quote', FALLBACK_LAYOUT].includes(i)));
  ok(!r.allowed.includes('claim'), 'non-listed layout leaked');
  eq(r.preferred, []);
});
t("mode 'allow': fallback may be listed explicitly without duplication", () => {
  const r = R({ mode: 'allow', allow: [FALLBACK_LAYOUT, 'quote'] });
  eq(r.allowed.filter((i) => i === FALLBACK_LAYOUT).length, 1);
});
t("mode 'allow' + prefer: preferred is a subset of allowed, in registry order", () => {
  const r = R({ mode: 'allow', allow: ['verdict', 'quote', 'list'], prefer: ['verdict', 'quote'] });
  eq(r.preferred, LAYOUT_IDS.filter((i) => ['verdict', 'quote'].includes(i)));
  ok(r.preferred.every((i) => r.allowed.includes(i)), 'preferred outside allowed');
});
t("mode 'allow': prefer outside allow is an error (except the fallback)", () => {
  has(validateLayoutPolicy({ mode: 'allow', allow: ['quote'], prefer: ['claim'] }, LAYOUT_IDS), 'not in layouts.allow');
  eq(validateLayoutPolicy({ mode: 'allow', allow: ['quote'], prefer: [FALLBACK_LAYOUT] }, LAYOUT_IDS), []);
});
t("mode 'prefer': never restricts; all allowed, preferred hint kept", () => {
  const r = R({ mode: 'prefer', prefer: ['quote', 'verdict'] });
  eq(r.allowed, [...LAYOUT_IDS]);
  eq(r.preferred, LAYOUT_IDS.filter((i) => ['quote', 'verdict'].includes(i)));
});
t("ambiguity is rejected: 'all' with allow/prefer; 'prefer' with allow; 'allow' without/with empty allow", () => {
  has(validateLayoutPolicy({ mode: 'all', allow: ['quote'] }, LAYOUT_IDS), "not allowed when mode is 'all'");
  has(validateLayoutPolicy({ mode: 'all', prefer: ['quote'] }, LAYOUT_IDS), "not allowed when mode is 'all'");
  has(validateLayoutPolicy({ mode: 'prefer', prefer: ['quote'], allow: ['quote'] }, LAYOUT_IDS), 'a hint never restricts');
  has(validateLayoutPolicy({ mode: 'prefer' }, LAYOUT_IDS), 'required and must be non-empty');
  has(validateLayoutPolicy({ mode: 'prefer', prefer: [] }, LAYOUT_IDS), 'required and must be non-empty');
  has(validateLayoutPolicy({ mode: 'allow' }, LAYOUT_IDS), 'required and must be non-empty');
  has(validateLayoutPolicy({ mode: 'allow', allow: [] }, LAYOUT_IDS), 'required and must be non-empty');
});
t('unknown ids, duplicates, unknown mode and a deny list are all rejected', () => {
  has(validateLayoutPolicy({ mode: 'allow', allow: ['nope'] }, LAYOUT_IDS), 'unknown layout "nope"');
  has(validateLayoutPolicy({ mode: 'allow', allow: ['quote', 'quote'] }, LAYOUT_IDS), 'more than once');
  has(validateLayoutPolicy({ mode: 'bogus' as never }, LAYOUT_IDS), "mode must be 'all'");
  // there is no deny list: an unknown key is an error, never silently ignored
  const withDeny = { mode: 'all', deny: ['quote'] } as unknown as LayoutPolicy;
  has(validateLayoutPolicy(withDeny, LAYOUT_IDS), 'layouts.deny is not a recognised key');
  has(validateLayoutPolicy({ mode: 'allow', allow: ['quote'], deny: ['claim'] } as unknown as LayoutPolicy, LAYOUT_IDS), 'no deny list');
});
t('resolveLayouts throws on an invalid policy; it never resolves an ambiguous one', () => {
  let threw = false;
  try {
    R({ mode: 'all', allow: ['quote'] });
  } catch {
    threw = true;
  }
  ok(threw, 'did not throw');
});
t('registry without the fallback layout is reported', () => has(validateLayoutPolicy({ mode: 'all' }, LAYOUT_IDS.filter((i) => i !== FALLBACK_LAYOUT)), 'no fallback layout'));
t('fallback layout is a real registry layout', () => ok((LAYOUT_IDS as readonly string[]).includes(FALLBACK_LAYOUT), 'animated_text not in registry'));

/* --------------------------------- 3. registry -------------------------------- */

t('registry: default is BU, listProfiles has exactly BU', () => {
  eq(DEFAULT_PROFILE_ID, 'business-unfiltered');
  eq(listProfiles().map((p) => p.id), ['business-unfiltered']);
  ok(getProfile('business-unfiltered') === businessUnfiltered, 'lookup mismatch');
});
t('registry: every registered profile validates; ids unique', () => {
  const ids = listProfiles().map((p) => p.id);
  eq(new Set(ids).size, ids.length);
  for (const p of listProfiles()) eq(validateProfile(p, LAYOUT_IDS), [], p.id);
});
t('resolveProfile: missing id => default without warning (legacy projects)', () => {
  for (const v of [undefined, null, '']) {
    const r = resolveProfile(v);
    ok(r.profile.id === 'business-unfiltered' && !r.fellBack, `bad result for ${String(v)}`);
  }
});
t('resolveProfile: known id resolves; unknown id falls back with fellBack=true and never throws', () => {
  ok(resolveProfile('business-unfiltered').profile === businessUnfiltered && !resolveProfile('business-unfiltered').fellBack, 'known');
  const r = resolveProfile('does-not-exist');
  ok(r.profile === businessUnfiltered && r.fellBack, 'unknown id did not fall back');
});

/* ------------------------------- 4. GOLDEN prompts ------------------------------ */

const manifest = JSON.parse(read(`${GOLD}/MANIFEST.json`)) as { capturedFrom: string; layouts: number; files: { file: string; bytes: number; lines: number; sha256: string }[] };

// Rebuilt exactly as the P0.5 capture did (same inputs).
const common = { series: 'reality-check' as const, seriesBrief: seriesBrief('reality-check'), instructions: 'Keep it punchy.', referenceJson: undefined };
const direct = directPrompt(common, [
  { kind: 'open', sentences: ['Pehle ye video dekho.', 'Sirf \u20B950,000 lagao.'] },
  { kind: 'locked', layout: 'claim', onScreen: 'INVEST \u20B950K', spoken: 'Sirf \u20B950,000 lagao.' },
  { kind: 'open', sentences: ['Lekin asli numbers suno.'] },
]);
const live: Record<string, string> = {
  'system-prompt.txt': systemPrompt(),
  'instructions-doc-slice.txt': instructionsDoc(),
  'layout-catalog.txt': buildCatalog(),
  'layout-quickref.md': layoutQuickRef(),
  'animations-transitions.txt': `${animationTable()}\n${TRANSITION_IDS.join(', ')}\n`,
  'user-direct.txt': direct.user,
  'user-scene.txt': scenePrompt({ ...common, spoken: 'Lekin asli numbers suno.', index: 1, total: 3, before: [{ visual: 'claim', onScreen: 'INVEST \u20B950K', spoken: 'Sirf \u20B950,000 lagao.' }], after: [], forceLayout: 'list', avoid: ['headline'], authored: 'cost 88' }),
  'user-repair.txt': repairPrompt(common, [{ index: 0, spoken: 'Sirf \u20B950,000 lagao.', current: { visual: 'claim', text: 'x', onScreen: 'A' }, problems: ['example problem'] }]),
  'json-retry.txt': JSON_RETRY,
  'layout-ids.json': JSON.stringify(LAYOUT_IDS, null, 2),
};
for (const s of SERIES) live[`series-brief-${s.id}.txt`] = seriesBrief(s.id);

t('golden: manifest is for the P0.5 baseline and lists 17-1 fixtures', () => {
  eq(manifest.capturedFrom, 'studio @ e86f81f');
  eq(manifest.layouts, 30);
  eq(manifest.files.length, Object.keys(live).length);
});
t('golden: every fixture file exists, is LF-only, and matches its manifest bytes/lines/sha256', () => {
  for (const f of manifest.files) {
    const buf = fs.readFileSync(path.join(ROOT, GOLD, f.file));
    ok(!buf.includes(13), `${f.file} contains CR`);
    const s = buf.toString('utf8');
    eq(buf.length, f.bytes, `${f.file} bytes`);
    eq(s.split('\n').length, f.lines, `${f.file} lines`);
    eq(sha(s), f.sha256, `${f.file} sha256`);
  }
});
for (const [name, text] of Object.entries(live)) {
  t(`golden: ${name} is byte-identical to the live prompt builder`, () => {
    const gold = read(`${GOLD}/${name}`);
    if (gold !== text) {
      let i = 0;
      while (i < gold.length && gold[i] === text[i]) i++;
      throw new Error(`differs at char ${i} (golden ${gold.length} vs live ${text.length}): golden "${gold.slice(i, i + 40)}" vs live "${text.slice(i, i + 40)}"`);
    }
  });
}
t('golden: system prompt is the pinned size and contains 30 layouts', () => {
  const sp = read(`${GOLD}/system-prompt.txt`);
  eq(Buffer.byteLength(sp), 45253);
  eq(sha(sp).slice(0, 16), '0328348740e577b8');
  eq(JSON.parse(read(`${GOLD}/layout-ids.json`)).length, 30);
});
t('golden: the BU profile is what produced it (catalogExamples registry => the leaked-example catalog is intentionally kept)', () => {
  const cat = read(`${GOLD}/layout-catalog.txt`);
  ok(cat.includes('\u20B9'), 'registry examples should still carry the rupee sign');
  eq(businessUnfiltered.director.catalogExamples, 'registry');
});
t('profile files are not imported by the application (P1 adds no wiring)', () => {
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (/\.(ts|tsx)$/.test(e.name) && /from\s+['"][^'"]*profiles[/'"]/.test(read(rel))) offenders.push(rel);
    }
  };
  for (const d of ['src', 'server']) walk(d);
  eq(offenders, []);
  ok(!/profiles/.test(read('vite.config.ts')), 'vite.config.ts references profiles');
});

console.log(`\ntest-profiles: ${pass} passed, ${fails.length} failed`);
if (fails.length) {
  console.log('\nFAILURES:');
  fails.forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
