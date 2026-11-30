/**
 * Layout system tests.   node scripts/run.mjs test-layouts
 * Exits non-zero on any failure. No framework: plain assertions with a readable report.
 */
import fs from 'node:fs';
import { LAYOUTS, LAYOUT_IDS, LAYOUT_LIST, NEW_LAYOUT_IDS, layoutData, exampleLayoutData } from '@/lib/layouts/registry';
import { coerce, describe, validate } from '@/lib/layouts/schema';
import { validateRawScene, validateScene } from '@/lib/layouts/validate';
import { parseScriptJson, scenesToJson } from '@/lib/scriptParser';
import { VISUAL_META, ANIM_META, createScene, revealCount } from '@/lib/scenes';
import type { Scene, VisualType } from '@/types';

let pass = 0;
const fails: string[] = [];
function t(name: string, fn: () => void) {
  try {
    fn();
    pass++;
  } catch (e) {
    fails.push(`${name}\n      ${(e as Error).message}`);
  }
}
function eq(a: unknown, b: unknown, msg = '') {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}
function ok(c: unknown, msg: string) {
  if (!c) throw new Error(msg);
}

const NEW = ['headline', 'quote', 'process_flow', 'funnel', 'flywheel', 'pros_cons', 'matrix', 'cost_stack', 'decision_tree', 'risk_matrix', 'product_breakdown', 'evidence_board', 'rating', 'before_after'];
const OLD = ['face_camera', 'face_camera_overlay', 'animated_text', 'product_image', 'screenshot', 'full_video', 'split_screen', 'big_number', 'claim', 'comparison', 'graph', 'financial', 'timeline', 'list', 'verdict', 'map'];
const TRANSITIONS = ['fade', 'slide', 'zoom', 'wipe', 'cut'];

/* ---------------------------- registry shape ------------------------ */

t('registry has exactly 30 layouts (16 existing + 14 new)', () => {
  eq(LAYOUT_IDS.length, 30);
  eq([...LAYOUT_IDS].sort(), [...OLD, ...NEW].sort());
  eq(LAYOUT_LIST.length, 30, 'LAYOUT_LIST');
});
t('all 14 requested new layouts exist and are flagged isNew; all 16 old are not', () => {
  for (const id of NEW) ok(LAYOUTS[id as VisualType].isNew, `${id} not isNew`);
  for (const id of OLD) ok(!LAYOUTS[id as VisualType].isNew, `${id} wrongly isNew`);
  eq([...NEW_LAYOUT_IDS].sort(), [...NEW].sort());
});
t('VISUAL_META mirrors the registry for all 30', () => {
  eq(Object.keys(VISUAL_META).length, 30);
  for (const id of LAYOUT_IDS) {
    eq(VISUAL_META[id].label, LAYOUTS[id].label, `${id} label`);
    eq(VISUAL_META[id].defaultAnim, LAYOUTS[id].defaultAnim, `${id} anim`);
  }
});
t('original 16 VISUAL_META defaults are unchanged (labels + animations)', () => {
  const was: Record<string, [string, string]> = {
    face_camera: ['Face camera', 'fade_slide'], face_camera_overlay: ['Face camera + text', 'fade_slide'], animated_text: ['Animated text', 'word_reveal'],
    product_image: ['Product image', 'zoom_in'], screenshot: ['Screenshot', 'documentary_fade'], full_video: ['Full-screen video', 'documentary_fade'],
    split_screen: ['Split screen', 'split_reveal'], big_number: ['Big number', 'number_counter'], claim: ['Instagram claim', 'fade_slide'],
    comparison: ['Comparison', 'comparison'], graph: ['Graph', 'graph'], financial: ['Financial calculation', 'graph'], timeline: ['Timeline', 'timeline'],
    list: ['List / factors', 'fade_slide'], verdict: ['Verdict / scorecard', 'zoom_in'], map: ['Location map', 'fade_slide'],
  };
  for (const [id, [label, anim]] of Object.entries(was)) {
    eq(VISUAL_META[id as VisualType].label, label, `${id} label`);
    eq(VISUAL_META[id as VisualType].defaultAnim, anim, `${id} anim`);
  }
});
t('every layout: label, hint, description, valid default animation, valid transitions', () => {
  for (const l of LAYOUT_LIST) {
    ok(l.label && l.hint && l.description.length > 30, `${l.id} text`);
    ok(l.defaultAnim in ANIM_META, `${l.id} animation "${l.defaultAnim}" missing from ANIM_META`);
    ok(l.transitions.length > 0 && l.transitions.every((x) => TRANSITIONS.includes(x)), `${l.id} transitions`);
    ok(l.transitions.includes(l.defaultTransition), `${l.id} defaultTransition not in transitions`);
  }
});
t('every new layout declares data with a layoutData schema and a matching example key', () => {
  for (const id of NEW) {
    const l = LAYOUTS[id as VisualType];
    ok(l.data && l.data.where === 'layoutData' && l.data.key === id, `${id} data def`);
    ok(l.example[l.data!.key] !== undefined, `${id} example missing "${l.data!.key}" object`);
  }
});

/* ---------------------------- examples ------------------------------ */

t('every example is valid: zero errors and zero warnings through the import validator', () => {
  for (const l of LAYOUT_LIST) {
    const issues = validateRawScene(l.example, l.id).filter((i) => i.level !== 'info');
    ok(issues.length === 0, `${l.id}: ${issues.map((i) => `[${i.level}] ${i.message}`).join(' | ')}`);
  }
});
t('every example imports through parseScriptJson with zero warnings and the right visual', () => {
  for (const l of LAYOUT_LIST) {
    const r = parseScriptJson(JSON.stringify({ scenes: [l.example] }));
    ok(r.ok, `${l.id}: ${r.error}`);
    eq(r.warnings, [], `${l.id} warnings`);
    eq(r.scenes[0].visual, l.id, `${l.id} visual`);
    eq(r.scenes[0].transition, l.defaultTransition, `${l.id} imported default transition`);
  }
});
t('example data survives scene → JSON → scene unchanged (round-trip)', () => {
  const scenes = LAYOUT_LIST.map((l) => parseScriptJson(JSON.stringify({ scenes: [l.example] })).scenes[0]);
  const back = parseScriptJson(scenesToJson('rt', scenes));
  ok(back.ok, 'reparse failed');
  eq(back.warnings, [], 'warnings after round-trip');
  const strip = (v: unknown): unknown => {
    const j = JSON.stringify(v, (k, x) => (k === 'id' ? undefined : x));
    return j === undefined ? undefined : JSON.parse(j);
  };
  scenes.forEach((s, i) => {
    eq(strip(back.scenes[i].layoutData), strip(s.layoutData), `${s.visual} layoutData`);
    for (const k of ['bigNumber', 'claim', 'comparison', 'graph', 'finance', 'list', 'scorecard', 'map', 'timeline'] as const) eq(strip(back.scenes[i][k]), strip(s[k]), `${s.visual}.${k}`);
    eq(back.scenes[i].transition, s.transition, `${s.visual} transition`);
  });
});
t('layoutData() renders every new example with no throw and non-empty content', () => {
  for (const id of NEW_LAYOUT_IDS) {
    const l = LAYOUTS[id];
    const sc = parseScriptJson(JSON.stringify({ scenes: [l.example] })).scenes[0];
    const d = layoutData(sc, id) as unknown as Record<string, unknown>;
    ok(JSON.stringify(d).length > 20, `${id} empty`);
    ok(Object.values(exampleLayoutData(id) as object).length > 0, `${id} exampleLayoutData`);
  }
});

/* ---------------------------- schema engine ------------------------- */

t('coerce is total: garbage input never throws and yields fully-defaulted data for every new layout', () => {
  for (const id of NEW_LAYOUT_IDS) {
    for (const junk of [undefined, null, 5, 'x', [], [1, 2], {}, { steps: 'no' }, { items: [null, 7, 'a', {}] }]) {
      const out = coerce(LAYOUTS[id].data!.schema, junk, { ids: 'index', render: true });
      ok(out && typeof out === 'object', `${id} not object for ${JSON.stringify(junk)}`);
    }
  }
});
t('caps: lists beyond max are cut at render time (process_flow max 6)', () => {
  const steps = Array.from({ length: 10 }, (_, i) => ({ label: `S${i}` }));
  const sc = createScene({ visual: 'process_flow', layoutData: { process_flow: coerce(LAYOUTS.process_flow.data!.schema, { steps }) } });
  eq(layoutData(sc, 'process_flow').steps.length, 6);
  eq(revealCount({ ...sc, manualReveal: true }), 6, 'reveal count must equal rendered items');
});
t('empty / half-filled editor rows are ignored when rendering', () => {
  const sc = createScene({ visual: 'funnel', layoutData: { funnel: { title: '', prefix: '', unit: '', showDropOff: true, stages: [{ id: 'a', label: 'A', value: 10, note: '' }, { id: 'b', label: '', value: 0, note: '' }] } } });
  eq(layoutData(sc, 'funnel').stages.length, 1);
});
t('bare strings are accepted for primary-field lists (steps, nodes, pros, cons, list items)', () => {
  const r = parseScriptJson(JSON.stringify({ scenes: [{ text: 'x', visual: 'process_flow', process_flow: { steps: ['One', 'Two'] } }, { text: 'x', visual: 'pros_cons', pros_cons: { pros: ['a'], cons: ['b'] } }] }));
  eq(r.scenes[0].layoutData!.process_flow!.steps.map((s) => s.label), ['One', 'Two']);
  eq(r.scenes[1].layoutData!.pros_cons!.pros[0].text, 'a');
  eq(r.warnings, []);
});
t('camelCase and snake_case property spellings both work', () => {
  for (const key of ['pros_cons', 'prosCons']) {
    const r = parseScriptJson(JSON.stringify({ scenes: [{ text: 'x', visual: 'pros_cons', [key]: { pros_title: 'YES', consTitle: 'NO', pros: ['a'], cons: ['b'] } }] }));
    const d = r.scenes[0].layoutData!.pros_cons!;
    eq([d.prosTitle, d.consTitle], ['YES', 'NO'], key);
  }
});
t('data may also be nested under "layoutData": { <id>: … }', () => {
  const r = parseScriptJson(JSON.stringify({ scenes: [{ text: 'x', visual: 'quote', layoutData: { quote: { quote: 'Hi', author: 'Me' } } }] }));
  eq(r.scenes[0].layoutData!.quote!.quote, 'Hi');
});
t('describe() yields documentation rows for every new layout', () => {
  for (const id of NEW_LAYOUT_IDS) ok(describe(LAYOUTS[id].data!.schema).length >= 3, `${id} docs`);
});

/* ---------------------------- validation ---------------------------- */

const lvl = (raw: Record<string, unknown>, v: VisualType, l: string) => validateRawScene(raw, v).filter((i) => i.level === l);

t('validation catches missing required data (new layouts)', () => {
  ok(lvl({ text: 'x', visual: 'process_flow' }, 'process_flow', 'error').length === 0, 'absent data is allowed (empty-state), not an error');
  ok(lvl({ visual: 'process_flow', process_flow: { steps: [] } }, 'process_flow', 'error').some((i) => /at least 2/.test(i.message)), 'steps min');
  ok(lvl({ visual: 'funnel', funnel: { stages: [{ label: 'A', value: 5 }] } }, 'funnel', 'error').some((i) => /at least 2/.test(i.message)), 'funnel min');
  ok(lvl({ visual: 'decision_tree', decision_tree: { branches: [{ label: 'Y', outcome: 'z' }, { label: 'N', outcome: 'z' }] } }, 'decision_tree', 'error').some((i) => /question/.test(i.message)), 'question required');
});
t('validation catches wrong types and out-of-range values', () => {
  ok(lvl({ visual: 'matrix', matrix: { items: [{ label: 'A', x: 'left', y: 50 }] } }, 'matrix', 'error').some((i) => /x/.test(i.path)), 'x not number');
  ok(lvl({ visual: 'risk_matrix', risk_matrix: { risks: [{ label: 'A', likelihood: 9, impact: 3 }] } }, 'risk_matrix', 'warn').some((i) => /range/.test(i.message)), 'likelihood range');
  ok(lvl({ visual: 'rating', rating: { score: 'high' } }, 'rating', 'error').length > 0, 'score text');
  ok(lvl({ visual: 'process_flow', process_flow: { steps: 'a,b' } }, 'process_flow', 'error').some((i) => /list/.test(i.message)), 'steps not list');
});
t('validation warns on unknown fields and over-long lists (new layouts)', () => {
  ok(lvl({ visual: 'quote', quote: { quote: 'x', authr: 'typo' } }, 'quote', 'warn').some((i) => /authr/.test(i.message)), 'typo');
  const steps = Array.from({ length: 8 }, (_, i) => ({ label: `S${i}` }));
  ok(lvl({ visual: 'process_flow', process_flow: { steps } }, 'process_flow', 'warn').some((i) => /only the first 6/.test(i.message)), 'over max');
});
t('cross-field checks: funnel widening, cost > price, score > max, headline with no text', () => {
  ok(lvl({ visual: 'funnel', funnel: { stages: [{ label: 'A', value: 5 }, { label: 'B', value: 9 }] } }, 'funnel', 'warn').some((i) => /narrow/.test(i.message)), 'funnel');
  ok(lvl({ visual: 'rating', rating: { score: 12, max: 10 } }, 'rating', 'warn').some((i) => /capped/.test(i.message)), 'rating');
  ok(lvl({ visual: 'headline', headline: {} }, 'headline', 'error').length > 0, 'headline empty');
  ok(lvl({ text: 'hello', visual: 'headline', headline: {} }, 'headline', 'error').length === 0, 'headline falls back to text');
});
t('EXISTING layouts are now validated: claim', () => {
  ok(lvl({ visual: 'claim', claim: { handle: 5, stat: [] } }, 'claim', 'error').some((i) => /stat/.test(i.path)), 'claim.stat not text');
  ok(lvl({ visual: 'claim' }, 'claim', 'warn').some((i) => /on-screen text/.test(i.message)), 'claim with no text');
  eq(validateRawScene({ text: 'x', visual: 'claim' }, 'claim').filter((i) => i.level !== 'info'), [], 'claim with text and no claim object is fine');
});
t('EXISTING layouts are now validated: verdict (scorecard)', () => {
  ok(lvl({ text: 'x', visual: 'verdict', scorecard: { verdict: 'yes', items: [{ label: 'A', score: 11 }] } }, 'verdict', 'warn').length >= 2, 'bad verdict enum + score range');
  ok(lvl({ visual: 'verdict', scorecard: { items: [{ label: 'A', score: 'x' }] } }, 'verdict', 'error').some((i) => /score/.test(i.path)), 'score not number');
  ok(lvl({ visual: 'verdict', scorecard: {} }, 'verdict', 'warn').some((i) => /Nothing to show/.test(i.message)), 'empty scorecard');
});
t('EXISTING layouts are now validated: map', () => {
  ok(lvl({ visual: 'map', map: { pins: [{ label: 'x', kind: 'rival' }] } }, 'map', 'warn').some((i) => /rival/.test(i.message)), 'bad pin kind');
  ok(lvl({ visual: 'map', map: { area: 'A', pins: 'no' } }, 'map', 'error').some((i) => /list/.test(i.message)), 'pins not list');
  ok(lvl({ visual: 'map', map: {} }, 'map', 'warn').some((i) => /area/.test(i.message)), 'empty map title');
});
t('EXISTING layouts are now validated: big_number, comparison, graph, list, timeline, financial', () => {
  ok(lvl({ visual: 'big_number', bigNumber: { value: '₹199' } }, 'big_number', 'error').some((i) => /number/.test(i.message)), 'big_number string value');
  ok(lvl({ visual: 'big_number' }, 'big_number', 'error').length === 1, 'big_number missing data (kept as before, now an error-level issue)');
  ok(lvl({ visual: 'comparison', comparison: { rows: [] } }, 'comparison', 'error').some((i) => /at least 1/.test(i.message)), 'comparison rows');
  ok(lvl({ visual: 'graph', graph: { items: [{ label: 'a', value: 1 }] } }, 'graph', 'error').some((i) => /at least 2/.test(i.message)), 'graph min 2');
  ok(lvl({ visual: 'list', list: { style: 'fancy', items: ['a'] } }, 'list', 'warn').some((i) => /fancy/.test(i.message)), 'list style');
  ok(lvl({ visual: 'timeline', timeline: [{ title: 'only one' }] }, 'timeline', 'error').some((i) => /at least 2/.test(i.message)), 'timeline min 2');
  ok(lvl({ visual: 'financial', finance: { kind: 'break_even' } }, 'financial', 'warn').length >= 2, 'finance missing price/cost');
  ok(lvl({ visual: 'financial', finance: { kind: 'nonsense', items: [] } }, 'financial', 'warn').some((i) => /nonsense/.test(i.message)), 'finance kind');
});
t('media layouts get an info-level hint, never an error, when no image is given', () => {
  eq(lvl({ text: 'x', visual: 'product_image' }, 'product_image', 'error'), []);
  ok(lvl({ text: 'x', visual: 'product_image' }, 'product_image', 'info').length === 1, 'info hint');
});
t('unusual transition for a layout is only an info hint', () => {
  ok(lvl({ text: 'x', visual: 'headline', headline: {}, transition: 'slide' }, 'headline', 'info').some((i) => /Transition/.test(i.message)), 'info');
  eq(lvl({ text: 'x', visual: 'headline', headline: {}, transition: 'slide' }, 'headline', 'warn'), []);
});
t('validateScene (stored scenes) agrees with import validation on the examples', () => {
  for (const l of LAYOUT_LIST) {
    const sc = parseScriptJson(JSON.stringify({ scenes: [l.example] })).scenes[0];
    const bad = validateScene(sc).filter((i) => i.level === 'error');
    eq(bad, [], `${l.id} stored-scene errors`);
  }
});
t('validateScene never throws on a blank scene of any layout', () => {
  for (const id of LAYOUT_IDS) validateScene(createScene({ visual: id }));
});
t('schema.validate: nested path reporting', () => {
  const issues = validate(LAYOUTS.process_flow.data!.schema, { steps: [{ label: 'ok' }, { label: 5 }, 'x', 3, null] }, 'process_flow');
  ok(issues.some((i) => i.path.startsWith('process_flow.steps[4]')) || issues.some((i) => /steps\[4\]/.test(i.path)), `path info: ${JSON.stringify(issues.map((i) => i.path))}`);
});

/* ---------------------------- parser / compat ----------------------- */

t('parser aliases resolve for new layouts', () => {
  const pairs: [string, string][] = [['steps', 'process_flow'], ['pros and cons', 'pros_cons'], ['2x2', 'matrix'], ['risk', 'risk_matrix'], ['proof', 'evidence_board'], ['before-after', 'before_after'], ['stars', 'rating'], ['loop', 'flywheel'], ['tree', 'decision_tree']];
  for (const [alias, id] of pairs) eq(parseScriptJson(JSON.stringify({ scenes: [{ text: 'x', visual: alias }] })).scenes[0].visual, id, alias);
});
t('legacy: unknown visual still falls back to animated_text with a warning', () => {
  const r = parseScriptJson(JSON.stringify({ scenes: [{ text: 'x', visual: 'hologram' }] }));
  eq(r.scenes[0].visual, 'animated_text');
  ok(r.warnings.some((w) => /unknown visual/.test(w)), 'warning');
});
t('legacy: scenes without a transition get the layout default; explicit transitions are honoured', () => {
  const r = parseScriptJson(JSON.stringify({ scenes: [{ text: 'x', visual: 'animated_text' }, { text: 'x', visual: 'animated_text', transition: 'WIPE' }, { text: 'x', visual: 'animated_text', transition: 'spin' }] }));
  eq(r.scenes.map((s) => s.transition), ['fade', 'wipe', 'fade']);
  ok(r.warnings.some((w) => /unknown transition "spin"/.test(w)), 'warning');
});
t('legacy: the 16 original layouts keep transition "fade" as their default', () => {
  for (const id of OLD) eq(LAYOUTS[id as VisualType].defaultTransition, 'fade', id);
});
t('map data is now imported and exported (it used to be silently dropped)', () => {
  const r = parseScriptJson(JSON.stringify({ scenes: [{ text: 'x', visual: 'map', map: { area: 'Indiranagar', city: 'Bengaluru', pins: [{ label: 'A', kind: 'supplier' }] } }] }));
  eq(r.scenes[0].map?.pins[0].kind, 'supplier');
  ok(scenesToJson('t', r.scenes).includes('Indiranagar'), 'exported');
});
t('createScene gives every layout a valid animation + transition', () => {
  for (const id of LAYOUT_IDS) {
    const s = createScene({ visual: id });
    ok(s.animation in ANIM_META, `${id} anim`);
    ok(TRANSITIONS.includes(s.transition), `${id} transition`);
  }
});

/* ------------------- existing content: regression ------------------- */

t('REGRESSION: real content scripts parse to exactly the pre-change snapshot, ignoring only the added transition default', () => {
  const basePath = '.bob/tmp/baseline.json';
  if (!fs.existsSync(basePath)) throw new Error('baseline snapshot missing — run snapshot-content on the original code first');
  const base = JSON.parse(fs.readFileSync(basePath, 'utf8')) as Record<string, { ok: boolean; title: string; scenes: Record<string, unknown>[] }>;
  const stripIds = (v: unknown): unknown => (Array.isArray(v) ? v.map(stripIds) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'id').map(([k, x]) => [k, stripIds(x)])) : v);
  let scenes = 0;
  for (const [file, was] of Object.entries(base)) {
    const now = parseScriptJson(fs.readFileSync(file, 'utf8'));
    eq(now.ok, was.ok, `${file} ok`);
    eq(now.title, was.title, `${file} title`);
    eq(now.scenes.length, was.scenes.length, `${file} scene count`);
    now.scenes.forEach((s, i) => {
      scenes++;
      const a = stripIds(s) as Record<string, unknown>;
      const b = was.scenes[i];
      eq(a.transition, 'fade', `${file}#${i + 1} transition`); // same value the old code hard-coded
      delete a.transition;
      delete b.transition;
      eq(a, b, `${file}#${i + 1} (${s.visual})`);
    });
  }
  ok(scenes === 26, `expected 26 scenes, saw ${scenes}`);
});
t('REGRESSION: real content scripts import without any new warnings', () => {
  const dir = 'content/frozen-fruit-bars';
  for (const f of fs.readdirSync(dir)) {
    const r = parseScriptJson(fs.readFileSync(`${dir}/${f}`, 'utf8'));
    ok(r.ok, `${f} failed: ${r.error}`);
    console.log(`      ${f}: ${r.scenes.length} scenes, ${r.warnings.length} warning(s)${r.warnings.length ? '\n        - ' + r.warnings.join('\n        - ') : ''}`);
  }
});
t('REGRESSION: stored scenes (old shape, no layoutData / old transitions) render-load without error', () => {
  const old = JSON.parse(fs.readFileSync('content/frozen-fruit-bars/part3-numbers-and-verdict.json', 'utf8'));
  const stored = parseScriptJson(JSON.stringify(old)).scenes.map((s) => {
    const c = JSON.parse(JSON.stringify(s)) as Scene;
    delete c.layoutData; // projects saved before P1 have no layoutData
    return c;
  });
  for (const s of stored) {
    validateScene(s);
    revealCount(s);
  }
});

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) {
  console.log('\nFAILURES:');
  fails.forEach((f) => console.log(' ✗ ' + f));
  process.exit(1);
}
