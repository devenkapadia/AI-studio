/**
 * AI Script Director — offline tests (no network, no key).   node scripts/run.mjs test-ai
 * A scripted mock provider plays the "model", so every guarantee is checked deterministically:
 * dialogue preservation, coverage, grounding, correction loop, locks, errors, secrets, doc/registry consistency.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { direct, directScene, parseJsonReply } from '../server/ai/director';
import { handleAi } from '../server/ai/http';
import { instructionsDoc, systemPrompt } from '../server/ai/prompt';
import { ProviderError, type AiProvider, type GenerateRequest, type GenerateResponse } from '../server/ai/provider';
import { LAYOUT_IDS, LAYOUT_LIST, LAYOUTS } from '../src/lib/layouts/registry';
import { parseScriptJson } from '../src/lib/scriptParser';
import { buildCatalog, catalogEntry, layoutQuickRef } from '../src/lib/ai/catalog';
import { buildFacts, checkGrounding, sanitize } from '../src/lib/ai/grounding';
import { dialoguePreserved, fixCoverage, splitLong } from '../src/lib/ai/source';
import { assess, blockers, composeScene, durationFloor } from '../src/lib/ai/compose';
import { groupOf, varietyFindings } from '../src/lib/ai/variety';
import { words } from '../src/lib/format';
import { seriesBrief } from '../src/lib/ai/series';
import { SERIES } from '../src/data/series';
import { blockersOf, defaultSplitAt, dialogueIntact, editOnScreen, editSpoken, mergeDrafts, placeholderDraft, rawText, reassessAll, splitDraft, switchLayout, toBlocks, toImportJson } from '../src/lib/ai/review';
import type { Common, DraftScene } from '../src/lib/ai/types';

let pass = 0;
const fails: string[] = [];
const queue: (() => Promise<void>)[] = [];
function t(name: string, fn: () => void | Promise<void>) {
  queue.push(async () => {
    try {
      await fn();
      pass++;
    } catch (e) {
      fails.push(`${name}\n      ${(e as Error).message}`);
    }
  });
}
function eq(a: unknown, b: unknown, msg = '') {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}
function ok(c: unknown, msg: string) {
  if (!c) throw new Error(msg);
}

/* ------------------------------ mock provider ----------------------------- */

class Mock implements AiProvider {
  readonly id = 'mock';
  readonly label = 'Mock';
  readonly defaultModel = 'mock-1';
  readonly models = ['mock-1'];
  calls: GenerateRequest[] = [];
  constructor(private replies: (string | Error)[]) {}
  configured() {
    return true;
  }
  hint() {
    return undefined;
  }
  async generate(req: GenerateRequest): Promise<GenerateResponse> {
    this.calls.push(req);
    const r = this.replies[Math.min(this.calls.length - 1, this.replies.length - 1)];
    if (r instanceof Error) throw r;
    return { text: r, model: 'mock-1', inputTokens: 10, outputTokens: 5 };
  }
}

const base: Common = { series: 'reality-check', seriesBrief: seriesBrief('reality-check'), instructions: '' };
const SCRIPT = [
  'Sirf ₹50,000 lagao aur ₹2 lakh kamao.',
  'Lekin kya ye sach hai?',
  'Packaging mein ₹30 lagte hain.',
  'Delivery mein ₹25 lagte hain.',
  'Mera verdict: pehle chhote level pe test karo.',
];
const open = (s: string[]) => [{ kind: 'open' as const, sentences: s }];
const J = (o: unknown) => JSON.stringify(o);
const spokenOf = (ds: DraftScene[]) => ds.map((d) => String(d.raw.text));

/* ---------------------------------- docs ---------------------------------- */

t('instruction file exists with prompt markers and a section for every series', () => {
  const doc = fs.readFileSync('docs/AI_SCRIPT_DIRECTOR.md', 'utf8');
  ok(doc.includes('<!-- prompt:begin -->') && doc.includes('<!-- prompt:end -->'), 'prompt markers');
  for (const s of SERIES) ok(doc.includes(`### ${s.id}`), `series section for ${s.id}`);
  ok(instructionsDoc().includes('Never invent facts'), 'hard rules are in the prompt slice');
});

t('every layout id in the instruction file\'s selection table exists, and all 30 are named there', () => {
  const doc = fs.readFileSync('docs/AI_SCRIPT_DIRECTOR.md', 'utf8');
  const sec = doc.slice(doc.indexOf('## 5. Choosing a layout'), doc.indexOf('## 6.'));
  const rows = sec.split('\n').filter((l) => l.startsWith('|') && !l.startsWith('|---') && !l.startsWith('| The moment'));
  const used = rows.flatMap((r) => [...(r.split('|')[2] ?? '').matchAll(/`([a-z_]+)`/g)].map((x) => x[1]));
  eq(used.filter((u) => !(LAYOUT_IDS as string[]).includes(u)), [], 'unknown layout ids in section 5');
  eq(LAYOUT_IDS.filter((id) => !used.includes(id)), [], 'layouts never offered to the AI in section 5');
});

t('generated layout table in the doc is current (regenerate with gen-ai-docs)', () => {
  const doc = fs.readFileSync('docs/AI_SCRIPT_DIRECTOR.md', 'utf8');
  ok(doc.includes(layoutQuickRef()), 'table out of date');
  eq(layoutQuickRef().split('\n').length, 32, '30 rows + 2 header lines');
});

t('live catalog has all 30 layouts with their registry examples (nothing duplicated by hand)', () => {
  const cat = buildCatalog();
  for (const l of LAYOUT_LIST) {
    ok(cat.includes(`### ${l.id} — ${l.label}`), `catalog missing ${l.id}`);
    ok(catalogEntry(l.id).includes(JSON.stringify(l.example)), `${l.id} example not from registry`);
  }
  const sys = systemPrompt();
  ok(sys.includes(cat), 'system prompt embeds the live catalog');
  ok(sys.includes('Never invent facts'), 'system prompt embeds the instruction file');
});

t('catalog follows the registry: a changed description appears with no other edit', () => {
  const l = LAYOUTS.headline;
  const old = l.description;
  l.description = 'ZZ-TEST-DESCRIPTION';
  try {
    ok(buildCatalog().includes('ZZ-TEST-DESCRIPTION'), 'catalog did not pick up the registry change');
  } finally {
    l.description = old;
  }
});

/* ------------------------------- source / coverage ------------------------ */

t('fixCoverage: gaps, overlaps, reversed and out-of-range ranges become an exact tiling', () => {
  const c = fixCoverage([{ from: 1, to: 2 }, { from: 2, to: 3 }, { from: 6, to: 5 }, { from: 9, to: 12 }], 8);
  let next = 1;
  for (const s of c.spans) {
    eq(s.from, next, 'contiguous');
    ok(s.to >= s.from, 'non-empty');
    next = s.to + 1;
  }
  eq(next, 9, 'covers 1..8');
  ok(c.fixes.length > 0, 'reported what it changed');
});

t('fixCoverage: nonsense input still yields one scene covering everything', () => {
  eq(fixCoverage([], 4).spans.map((s) => [s.from, s.to]), [[1, 4]]);
  eq(fixCoverage([{ from: NaN, to: NaN }], 4).spans.map((s) => [s.from, s.to]), [[1, 4]]);
});

t('splitLong: over-long scenes split on sentence boundaries only; nothing cut or lost', () => {
  const s = Array.from({ length: 8 }, (_, i) => `Sentence number ${i + 1} has exactly ten words in it, honestly speaking really.`);
  const r = splitLong([{ from: 1, to: 8 }], s, words, 30);
  ok(r.spans.length >= 3, `expected at least 3 pieces, got ${r.spans.length}`);
  let next = 1;
  for (const sp of r.spans) {
    eq(sp.from, next);
    next = sp.to + 1;
  }
  eq(next, 9);
  ok(r.spans.every((x) => x.fresh), 'pieces are marked for fresh direction');
  eq(splitLong([{ from: 1, to: 1 }], [s.join(' ')], words, 5).spans.length, 1, 'a single long sentence is never cut');
});

t('parseJsonReply tolerates fences and chatter, rejects non-JSON', () => {
  eq(parseJsonReply('```json\n{"a":1}\n```'), { a: 1 });
  eq(parseJsonReply('Sure! Here you go: {"a":1} hope it helps'), { a: 1 });
  eq(parseJsonReply('no json at all'), undefined);
});

/* --------------------------------- grounding ------------------------------ */

t('grounding: numbers in the script (₹, K, lakh, derived sums) are accepted; invented ones are caught', () => {
  const facts = buildFacts('Paanch hazaar lagao. ₹50,000 invest karo, 2 lakh kamao. Delivery ₹25 aur packaging ₹30.');
  const g = (raw: Record<string, unknown>, v: string) => checkGrounding(raw as never, v, LAYOUTS[v as 'big_number'].data?.key, facts);
  eq(g({ onScreen: 'INVEST ₹50K. EARN ₹2 LAKH' }, 'headline').length, 0, '50K/2 lakh are in the script');
  eq(g({ onScreen: 'EARN ₹5 LAKH' }, 'headline').length, 1, '5 lakh is invented');
  eq(checkGrounding({ onScreen: 'TOTAL ₹55', cost_stack: { title: 'C', items: [{ label: 'Packaging', value: 25 }, { label: 'Delivery', value: 30 }] } } as never, 'cost_stack', 'cost_stack', facts).length, 0, '25+30 = 55 follows from the scene\'s own items');
  eq(g({ bigNumber: { prefix: '₹', value: 55, suffix: '', label: 'TOTAL' } }, 'big_number').filter((v) => v.severity === 'hard').length, 1, 'a lone 55 with no items is not derivable');
  eq(g({ bigNumber: { prefix: '₹', value: 99, suffix: '', label: 'X' } }, 'big_number').filter((v) => v.severity === 'hard').length, 1, '99 invented');
  eq(g({ onScreen: '3 PROBLEMS' }, 'headline').length, 0, 'structural counts are allowed');
});

t('grounding: quotes must be verbatim; sources and handles must be in the script', () => {
  const facts = buildFacts('Founder ne kaha: "Hum customer ko pehle rakhte hain". Source: Bloomberg report.');
  const q = (quote: string) => checkGrounding({ quote: { quote, author: '', role: '', source: '' } } as never, 'quote', 'quote', facts);
  eq(q('Hum customer ko pehle rakhte hain').length, 0, 'verbatim');
  ok(q('We always put customers first').some((v) => v.kind === 'quote'), 'paraphrase rejected');
  ok(checkGrounding({ source: 'McKinsey 2023 study' } as never, 'animated_text', undefined, facts).some((v) => v.kind === 'source'), 'invented source rejected');
  eq(checkGrounding({ source: 'Bloomberg report' } as never, 'animated_text', undefined, facts).length, 0, 'named source accepted');
  eq(checkGrounding({ source: 'ESTIMATE — illustrative' } as never, 'animated_text', undefined, facts).length, 0, 'honest tag accepted');
});

t('grounding: evidence_board cannot mark an item verified/reported without a named source', () => {
  const facts = buildFacts('Bloomberg ne report publish ki.');
  const mk = (kind: string, source: string) => ({ evidence_board: { title: 'E', items: [{ text: 'x', kind, source }] } });
  ok(checkGrounding(mk('verified', '') as never, 'evidence_board', 'evidence_board', facts).some((v) => v.kind === 'evidence'), 'verified w/o source');
  eq(checkGrounding(mk('verified', 'Bloomberg') as never, 'evidence_board', 'evidence_board', facts).length, 0, 'verified with named source');
  eq(checkGrounding(mk('claim', '') as never, 'evidence_board', 'evidence_board', facts).length, 0, 'claim needs no source');
});

t('sanitize removes every hard violation, never invents, and reports what it did', () => {
  const facts = buildFacts('Sirf ₹50,000 lagao.');
  const raw = { onScreen: 'EARN ₹7 LAKH', source: 'Forbes 2022', bigNumber: { prefix: '₹', value: 700000, suffix: '', label: 'PROFIT' } };
  const s = sanitize(raw as never, 'big_number', 'bigNumber', facts);
  eq(checkGrounding(s.raw as never, 'big_number', 'bigNumber', facts).filter((v) => v.severity === 'hard').length, 0, 'clean after sanitize');
  ok(s.fixes.length >= 3 && s.missing.length >= 3, 'reports fixes and what is missing');
  ok(String(s.raw.onScreen).includes('[…]'), 'visible placeholder');
  eq((s.raw.bigNumber as { value: number }).value, 0, 'figure zeroed, not guessed');
});

/* --------------------------------- compose -------------------------------- */

t('composeScene: dialogue comes from the app; unknown layout/animation/transition are defaulted and reported', () => {
  const c = composeScene({ visual: 'hologram', onScreen: 'HI', text: 'AI REWRITE', animation: 'sparkle', transition: 'melt', duration: 1 }, 'Original line of dialogue yahan hai.');
  eq(c.raw.text, 'Original line of dialogue yahan hai.', 'AI text ignored');
  eq(c.problems.length, 1, 'unknown layout is a problem for the AI to fix');
  ok(c.fixes.some((f) => f.includes('animation')) && c.fixes.some((f) => f.includes('transition')), 'defaults reported');
  ok(Number(c.raw.duration) >= durationFloor('Original line of dialogue yahan hai.'), 'duration floor');
});

t('composeScene: no on-screen text for face_camera; media layouts always list the missing asset', () => {
  eq(composeScene({ visual: 'face_camera', onScreen: 'NOPE' }, 'Hello').raw.onScreen, undefined);
  ok(composeScene({ visual: 'product_image', onScreen: 'BAR' }, 'Dekho ye product.').missing.some((x) => x.kind === 'image'), 'image requirement added');
  ok(composeScene({ visual: 'full_video' }, 'x y z').missing.some((x) => x.kind === 'video'), 'video requirement');
  ok(composeScene({ visual: 'screenshot' }, 'x y z').missing.some((x) => x.kind === 'screenshot'), 'screenshot requirement');
});

t('every layout example from the registry composes into a scene the real importer accepts', () => {
  for (const l of LAYOUT_LIST) {
    const c = composeScene({ ...l.example, text: undefined }, 'Ek line.');
    const r = parseScriptJson(J({ scenes: [c.raw] }));
    ok(r.ok && r.scenes[0].visual === l.id, `${l.id} did not import`);
  }
});

t('assess: schema errors are blockers (a funnel without stages)', () => {
  const a = assess({ text: 'x', visual: 'funnel', funnel: { stages: [] } }, buildFacts('x'));
  ok(blockers(a).length > 0, 'empty funnel must block import');
});

/* ---------------------------------- director ------------------------------ */

const goodScenes = {
  title: 'Test reel',
  analysis: { hook: 'Sirf ₹50,000 lagao', arc: ['claim', 'costs', 'verdict'], approach: 'mixed' },
  scenes: [
    { from: 1, to: 2, role: 'hook', visual: 'claim', onScreen: 'INVEST ₹50,000. EARN ₹2 LAKH?', animation: 'fade_slide', transition: 'fade', duration: 6, claim: { handle: '@viral.business', platform: 'Instagram', stat: 'UNVERIFIED' }, rationale: 'viral claim', missing: [] },
    { from: 3, to: 4, role: 'data', visual: 'cost_stack', onScreen: 'HIDDEN COSTS', duration: 7, cost_stack: { title: 'COSTS', items: [{ label: 'Packaging', value: 30 }, { label: 'Delivery', value: 25 }] } },
    { from: 5, to: 5, role: 'verdict', visual: 'face_camera', duration: 4 },
  ],
};

t('direct: happy path — dialogue is the author\'s own, exact, in order; every scene is valid', async () => {
  const p = new Mock([J(goodScenes)]);
  const r = await direct({ ...base, blocks: open(SCRIPT) }, p);
  eq(r.drafts.length, 3);
  ok(dialoguePreserved(SCRIPT, spokenOf(r.drafts)), 'dialogue preserved');
  ok(r.drafts.every((d) => blockersOf(d).length === 0), 'no blockers');
  eq(r.analysis.hook, 'Sirf ₹50,000 lagao');
  eq(r.stats.calls, 1, 'no repair needed');
  const imp = parseScriptJson(toImportJson(r.title, r.drafts));
  ok(imp.ok && imp.scenes.length === 3, 'real importer accepts it');
  ok(p.calls[0].json === true, 'JSON mode requested');
});

t('direct: the AI cannot change dialogue — text it sends is ignored', async () => {
  const bad = { ...goodScenes, scenes: goodScenes.scenes.map((s) => ({ ...s, text: 'REWRITTEN BY THE AI', spoken: 'ALSO REWRITTEN' })) };
  const r = await direct({ ...base, blocks: open(SCRIPT) }, new Mock([J(bad)]));
  ok(dialoguePreserved(SCRIPT, spokenOf(r.drafts)), 'dialogue still the author\'s');
  ok(!spokenOf(r.drafts).join(' ').includes('REWRITTEN'), 'no AI text leaked');
});

t('direct: bad ranges (gap, overlap) are repaired and reported; no sentence lost or doubled', async () => {
  const gappy = { ...goodScenes, scenes: [{ ...goodScenes.scenes[0], from: 1, to: 1 }, { ...goodScenes.scenes[1], from: 3, to: 4 }, { ...goodScenes.scenes[2], from: 4, to: 5 }] };
  const r = await direct({ ...base, blocks: open(SCRIPT) }, new Mock([J(gappy)]));
  ok(dialoguePreserved(SCRIPT, spokenOf(r.drafts)), 'every sentence exactly once');
  ok(r.notes.some((n) => /not assigned|overlapped/.test(n)), 'coverage fix reported');
});

t('direct: invalid JSON is retried once, then succeeds', async () => {
  const p = new Mock(['this is not json', J(goodScenes)]);
  const r = await direct({ ...base, blocks: open(SCRIPT) }, p);
  eq(r.drafts.length, 3);
  ok(p.calls[1].user.includes('not valid JSON'), 'retry message sent');
});

t('direct: JSON that never parses gives an understandable error, not a crash or a silent import', async () => {
  let err: unknown;
  try {
    await direct({ ...base, blocks: open(SCRIPT) }, new Mock(['nope', 'still nope']));
  } catch (e) {
    err = e;
  }
  ok(err instanceof ProviderError && err.code === 'bad_json', 'ProviderError bad_json');
  ok(/valid JSON/.test((err as Error).message), 'message is readable');
});

t('direct: provider failure surfaces as a ProviderError with a readable message', async () => {
  let err: unknown;
  try {
    await direct({ ...base, blocks: open(SCRIPT) }, new Mock([new ProviderError('rate_limited', 'Gemini rate limit reached.', true)]));
  } catch (e) {
    err = e;
  }
  ok(err instanceof ProviderError && err.code === 'rate_limited' && err.retryable, 'passes through');
});

t('direct: invented numbers trigger an AI repair round; the corrected scene is imported', async () => {
  const invented = { ...goodScenes, scenes: goodScenes.scenes.map((s, i) => (i === 0 ? { ...s, onScreen: 'EARN ₹9 LAKH GUARANTEED' } : s)) };
  const fixed = { scenes: [{ index: 1, role: 'hook', visual: 'claim', onScreen: 'INVEST ₹50,000. EARN ₹2 LAKH?', claim: { handle: '@viral.business', platform: 'Instagram', stat: 'UNVERIFIED' } }] };
  const p = new Mock([J(invented), J(fixed)]);
  const r = await direct({ ...base, blocks: open(SCRIPT) }, p);
  eq(r.stats.repairRounds, 1);
  ok(!String(r.drafts[0].raw.onScreen).includes('9 LAKH'), 'invented figure gone');
  ok(String(r.drafts[0].raw.onScreen).includes('2 LAKH'), 'AI correction used');
  ok(p.calls[1].user.includes('9'), 'repair prompt told the AI what was wrong');
  ok(r.drafts[0].fixes.some((f) => f.startsWith('Corrected automatically')), 'correction reported to the user');
});

t('direct: if the AI cannot fix it, the deterministic floor blanks the figure — never imports an invented one', async () => {
  const invented = { ...goodScenes, scenes: goodScenes.scenes.map((s, i) => (i === 0 ? { ...s, onScreen: 'EARN ₹9 LAKH' } : s)) };
  const r = await direct({ ...base, blocks: open(SCRIPT) }, new Mock([J(invented)])); // every repair round repeats the invented scene
  ok(!String(r.drafts[0].raw.onScreen).includes('9 LAKH'), 'invented figure removed');
  ok(r.drafts.every((d) => blockersOf(d).length === 0), 'nothing broken is left');
  ok(r.drafts[0].fixes.length > 0 && r.drafts[0].missing.some((m) => m.kind === 'data'), 'the gap is reported as missing data');
});

t('direct: a layout the data cannot support falls back to a valid scene; dialogue intact', async () => {
  const funnelNoData = { ...goodScenes, scenes: [{ from: 1, to: 5, role: 'data', visual: 'funnel', onScreen: 'FUNNEL', funnel: { stages: [] } }] };
  const r = await direct({ ...base, blocks: open(SCRIPT) }, new Mock([J(funnelNoData)]));
  ok(r.drafts.every((d) => blockersOf(d).length === 0), 'valid');
  ok(dialoguePreserved(SCRIPT, spokenOf(r.drafts)), 'dialogue intact');
  ok(r.drafts.every((d) => d.raw.visual !== 'funnel'), 'no empty funnel imported');
  ok(r.drafts.some((d) => d.fixes.some((f) => /Switched to Animated text/.test(f))), 'fallback is explained');
});

t('direct: unknown layout id from the AI is corrected, not imported', async () => {
  const bad = { ...goodScenes, scenes: goodScenes.scenes.map((s, i) => (i === 1 ? { ...s, visual: 'hologram' } : s)) };
  const fixed = { scenes: [{ index: 2, role: 'data', visual: 'list', onScreen: 'HIDDEN COSTS', list: { style: 'cross', title: 'COSTS', items: [{ text: 'Packaging' }, { text: 'Delivery' }] } }] };
  const r = await direct({ ...base, blocks: open(SCRIPT) }, new Mock([J(bad), J(fixed)]));
  eq(r.drafts[1].raw.visual, 'list');
});

t('direct: locked scenes pass through untouched and are never inside an AI range', async () => {
  const locked: DraftScene = { ...placeholderDraft('Ye scene lock hai.'), locked: true, stale: false };
  locked.raw = { ...locked.raw, visual: 'headline', onScreen: 'LOCKED', headline: { kicker: '', headline: 'LOCKED', subhead: '', align: 'center', tone: 'neutral' } };
  const reply = J({ title: 't', analysis: {}, scenes: [{ from: 1, to: 2, visual: 'animated_text', onScreen: 'A' }, { from: 3, to: 4, visual: 'face_camera' }] });
  const p = new Mock([reply]);
  const r = await direct({ ...base, blocks: [{ kind: 'open', sentences: SCRIPT.slice(0, 2) }, { kind: 'locked', draft: locked }, { kind: 'open', sentences: SCRIPT.slice(2, 4) }] }, p);
  eq(r.drafts.length, 3);
  eq(r.drafts[1], locked, 'locked scene returned unchanged');
  eq(spokenOf(r.drafts).join(' '), [...SCRIPT.slice(0, 2), 'Ye scene lock hai.', ...SCRIPT.slice(2, 4)].join(' '), 'order and dialogue kept');
  ok(p.calls[0].user.includes('LOCKED SCENE'), 'AI told about the lock');
});

t('direct: only locked scenes → nothing is sent to the AI', async () => {
  const p = new Mock(['unused']);
  const r = await direct({ ...base, blocks: [{ kind: 'locked', draft: { ...placeholderDraft('Sirf ek line.'), locked: true } }] }, p);
  eq(p.calls.length, 0);
  eq(r.drafts.length, 1);
});

t('direct: an empty script is refused with a clear message', async () => {
  let err: unknown;
  try {
    await direct({ ...base, blocks: [] }, new Mock(['x']));
  } catch (e) {
    err = e;
  }
  ok(err instanceof ProviderError && err.code === 'empty_script', 'empty_script');
});

t('direct: one scene per sentence is flagged; repeated layouts are re-directed', async () => {
  const sentences = Array.from({ length: 9 }, (_, i) => `Line number ${i + 1} yahan hai.`);
  const oneEach = { title: 't', analysis: {}, scenes: sentences.map((_, i) => ({ from: i + 1, to: i + 1, visual: 'animated_text', onScreen: `L${i + 1}`, duration: 3 })) };
  const variety = { scenes: [3, 4, 5, 6, 7, 8, 9].map((n) => ({ index: n, visual: n % 2 ? 'headline' : 'face_camera', onScreen: n % 2 ? `H${n}` : undefined })) };
  const p = new Mock([J(oneEach), J(variety)]);
  const r = await direct({ ...base, blocks: open(sentences) }, p);
  ok(p.calls.length >= 2, 'variety repair requested');
  ok(dialoguePreserved(sentences, spokenOf(r.drafts)), 'dialogue intact');
  const v = r.drafts.map((d) => String(d.raw.visual));
  let max = 1;
  for (let i = 1, c = 1; i < v.length; i++) {
    c = v[i] === v[i - 1] ? c + 1 : 1;
    max = Math.max(max, c);
  }
  ok(max <= 2, `no layout more than twice in a row (got ${max})`);
});

t('directScene: a forced layout is requested; if the AI ignores it, it is told again', async () => {
  const p = new Mock([J({ scene: { visual: 'headline', onScreen: 'X' } }), J({ scenes: [{ index: 1, visual: 'quote', quote: { quote: '[QUOTE NEEDED]', author: '', role: '', source: '' } }] })]);
  const r = await directScene({ ...base, spoken: 'Ek line.', index: 0, total: 1, before: [], after: [], forceLayout: 'quote' }, p);
  eq(p.calls.length, 2, 'asked twice');
  eq(r.draft.raw.visual, 'quote');
  eq(r.draft.raw.text, 'Ek line.', 'dialogue untouched');
});

t('directScene: "another take" avoids the previous layout', async () => {
  const p = new Mock([J({ scene: { visual: 'list', onScreen: 'A', list: { style: 'check', title: 'T', items: [{ text: 'a' }, { text: 'b' }] } } })]);
  const r = await directScene({ ...base, spoken: 'Do cheezein.', index: 1, total: 3, before: [], after: [], avoid: ['headline'] }, p);
  ok(p.calls[0].user.includes('Do not use: headline'), 'prompt tells the AI what to avoid');
  eq(r.draft.raw.visual, 'list');
});

t('directScene: text the creator typed counts as supplied facts', async () => {
  const withFact = J({ scene: { visual: 'big_number', onScreen: '₹88', bigNumber: { prefix: '₹', value: 88, suffix: '', decimals: 0, label: 'COST', sublabel: '', tone: 'neutral' } } });
  const r = await directScene({ ...base, spoken: 'Cost kitna hai?', index: 0, total: 1, before: [], after: [], authored: 'Supplier quote ₹88', forceLayout: 'big_number' }, new Mock([withFact]));
  eq((r.draft.raw.bigNumber as { value: number }).value, 88, 'authored figure is allowed');
  eq(r.draft.authored, 'Supplier quote ₹88');
});

t('the author\'s JSON supplies facts; without it the same number is not imported', async () => {
  const reply = J({ title: 't', analysis: {}, scenes: [{ from: 1, to: 5, visual: 'big_number', onScreen: '₹88', bigNumber: { prefix: '₹', value: 88, suffix: '', decimals: 0, label: 'COST', sublabel: '', tone: 'neutral' } }] });
  const without = await direct({ ...base, blocks: open(SCRIPT) }, new Mock([reply]));
  ok(!JSON.stringify(without.drafts.map((d) => d.raw)).includes('88'), '88 is not in the script, so it must not reach the import');
  const withJson = await direct({ ...base, referenceJson: '{"supplier quote":"₹88 per pack"}', blocks: open(SCRIPT) }, new Mock([reply]));
  eq((withJson.drafts[0].raw.bigNumber as { value: number }).value, 88, '88 supplied by the author');
});

t('the prompt carries the series brief, instructions and reference JSON', async () => {
  const p = new Mock([J(goodScenes)]);
  await direct({ ...base, series: 'autopsy', seriesBrief: seriesBrief('autopsy'), instructions: 'KEEP-IT-PUNCHY', referenceJson: '{"fact":"REF-FACT"}', blocks: open(SCRIPT) }, p);
  const u = p.calls[0].user;
  ok(u.includes('Business Autopsy') && u.includes('KEEP-IT-PUNCHY') && u.includes('REF-FACT'), 'material is in the prompt');
  ok(p.calls[0].system.includes('### autopsy'), 'series guidance in the standing instructions');
});

/* --------------------------------- variety -------------------------------- */

t('variety: repeats, family runs, camera-heavy, ungrouped and long scenes are all detected', () => {
  const mk = (v: string[]) => v.map((visual) => ({ visual, spoken: 'a b c d e f g h' }));
  ok(varietyFindings(mk(['headline', 'headline', 'headline'])).some((f) => f.code === 'repeat'), 'repeat');
  ok(varietyFindings(mk(['face_camera', 'face_camera_overlay', 'face_camera', 'face_camera'])).some((f) => f.code === 'group_run'), 'camera run');
  ok(varietyFindings(mk(['face_camera', 'face_camera_overlay', 'face_camera', 'headline', 'face_camera', 'list'])).some((f) => f.code === 'camera_heavy'), 'camera heavy');
  ok(varietyFindings(mk(Array.from({ length: 9 }, (_, i) => ['headline', 'list'][i % 2])), { sentenceCount: 9 }).some((f) => f.code === 'ungrouped'), 'ungrouped');
  ok(varietyFindings([{ visual: 'list', spoken: 'x', duration: 30 }]).some((f) => f.code === 'long_scene'), 'long');
  eq(varietyFindings(mk(['face_camera', 'headline', 'list', 'comparison', 'product_image', 'verdict'])).length, 0, 'a varied cut raises nothing');
  eq(groupOf('face_camera'), 'camera');
  eq(groupOf('funnel'), 'structured');
});

/* ---------------------------------- review -------------------------------- */

const mkDraft = (spoken: string, visual = 'animated_text', extra: Record<string, unknown> = {}): DraftScene => ({ ...placeholderDraft(spoken), stale: false, raw: { text: spoken, visual, duration: 5, ...extra } });

t('review: editing dialogue marks the scene changed and keeps the duration long enough', () => {
  const d = editSpoken(mkDraft('Chhota.'), 'Ye ab ek bahut lamba dialogue hai jisme kaafi saare words hain aur duration badhni chahiye.');
  ok(d.stale, 'stale');
  ok(Number(d.raw.duration) >= durationFloor(rawText(d)), 'duration floor');
});

t('review: typed on-screen text is author-supplied (a number the creator types is not "invented")', () => {
  const d0 = mkDraft('Cost kya hai?', 'headline', { headline: { kicker: '', headline: 'X', subhead: '', align: 'center', tone: 'neutral' } });
  const [after] = reassessAll([editOnScreen(d0, 'COST: ₹777')], {});
  ok(!after.issues.some((i) => /777/.test(i.message)), 'authored number accepted');
  const [bad] = reassessAll([{ ...d0, raw: { ...d0.raw, onScreen: 'COST: ₹777' } }], {});
  ok(bad.issues.some((i) => i.level === 'error' && /777/.test(i.message)), 'the same number from the AI is an error');
});

t('review: split keeps every word in order and never cuts a word in half', () => {
  const text = 'Pehla vaakya yahan hai. Doosra vaakya yahan hai. Teesra vaakya bhi hai.';
  const d = mkDraft(text);
  const parts = splitDraft(d, defaultSplitAt(text))!;
  eq(parts.length, 2);
  ok(dialoguePreserved(text, parts.map(rawText)), 'dialogue preserved across split');
  const mid = splitDraft(d, 5)!; // inside "Pehla"
  ok(dialoguePreserved(text, mid.map(rawText)), 'preserved when the cursor is mid-word');
  eq(splitDraft(d, 0), null, 'cannot split at the very start');
  ok(parts.every((p) => p.stale), 'both halves flagged for re-direction');
});

t('review: merge joins dialogue in order and combines missing assets', () => {
  const a = { ...mkDraft('Pehli line.'), missing: [{ kind: 'image' as const, note: 'a' }] };
  const b = { ...mkDraft('Doosri line.'), missing: [{ kind: 'video' as const, note: 'b' }] };
  const m = mergeDrafts(a, b);
  eq(rawText(m), 'Pehli line. Doosri line.');
  eq(m.missing.length, 2);
  ok(m.stale && !m.locked, 'flagged, unlocked');
});

t('review: switchLayout swaps data objects via the registry schema (no stale data from the old layout)', () => {
  const d = mkDraft('Teen problems.', 'list', { list: { style: 'cross', title: 'T', items: [{ text: 'a' }] } });
  const f = switchLayout(d, 'funnel');
  eq(f.raw.visual, 'funnel');
  ok(f.raw.list === undefined, 'old list data removed');
  ok(typeof f.raw.funnel === 'object', 'funnel seeded from registry blank');
  eq(f.raw.animation, LAYOUTS.funnel.defaultAnim);
  const [r] = reassessAll([f], {});
  ok(r.issues.some((i) => i.level === 'error'), 'blank funnel is flagged, not silently accepted');
});

t('review: toBlocks groups unlocked scenes into open runs and keeps locked scenes in place', () => {
  const b = toBlocks([mkDraft('A ek. A do.'), { ...mkDraft('B.'), locked: true }, mkDraft('C ek.'), mkDraft('C do.')]);
  eq(b.map((x) => x.kind), ['open', 'locked', 'open']);
  eq((b[2] as { sentences: string[] }).sentences, ['C ek.', 'C do.']);
});

t('review: import JSON carries missing-asset notes into the scene direction; the real importer accepts it', () => {
  const d = { ...mkDraft('Dekho product.', 'product_image'), missing: [{ kind: 'image' as const, note: 'Photo of the bar' }] };
  const r = parseScriptJson(toImportJson('T', [d]));
  ok(r.ok, 'imports');
  ok(r.scenes[0].direction.includes('NEEDS IMAGE: Photo of the bar'), 'note preserved for the editor');
  eq(r.title, 'T');
  ok(dialogueIntact('Dekho product.', [d]), 'intact');
});

t('review: invalid scenes are reported as blockers', () => {
  const [r] = reassessAll([mkDraft('x y', 'funnel', { funnel: { stages: [] } })], {});
  ok(blockersOf(r).length > 0, 'blocker');
});

/* ----------------------------------- http --------------------------------- */

function fakeRes() {
  return { statusCode: 0, headers: {} as Record<string, string>, body: '', setHeader(k: string, v: string) { this.headers[k] = v; }, end(b: string) { this.body = b; } };
}
function fakeReq(method: string, body?: unknown) {
  const s = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]) as unknown as IncomingMessage;
  s.method = method;
  return s;
}

t('http: status never contains a key; unknown endpoint is 404', async () => {
  const res = fakeRes();
  await handleAi(fakeReq('GET'), res as never, 'status');
  const j = JSON.parse(res.body);
  ok(j.ok && Array.isArray(j.providers) && j.providers[0].id === 'gemini', 'gemini listed');
  ok(!/AIza|apikey|api_key/i.test(res.body), 'no key material');
  const nf = fakeRes();
  await handleAi(fakeReq('GET'), nf as never, 'nope');
  eq(nf.statusCode, 404);
});

t('http: bad requests give a 400 with a readable message, not a stack trace', async () => {
  const res = fakeRes();
  await handleAi(fakeReq('POST', { provider: 'nope', blocks: [] }), res as never, 'generate');
  eq(res.statusCode, 400);
  ok(JSON.parse(res.body).error.message.includes('Unknown AI provider'), 'readable');
});

t('security: no key or provider endpoint is referenced from anything the browser bundle can import', () => {
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const src = walk('src').filter((f) => /\.(ts|tsx)$/.test(f));
  eq(src.filter((f) => /GEMINI_API_KEY|GOOGLE_API_KEY|x-goog-api-key|generativelanguage\.googleapis/.test(fs.readFileSync(f, 'utf8'))), [], 'provider secrets/endpoints appear in src/');
  eq(src.filter((f) => /from ['"][./]*server\//.test(fs.readFileSync(f, 'utf8'))), [], 'src/ must not import server/');
  ok(/^\.env$/m.test(fs.readFileSync('.gitignore', 'utf8')), '.env is git-ignored');
});

t('security: the Gemini provider sends the key only in a header, never in a URL or a log', () => {
  const g = fs.readFileSync('server/ai/gemini.ts', 'utf8');
  ok(g.includes("'x-goog-api-key': key"), 'header auth');
  ok(!/\?key=|&key=/.test(g), 'key never in a URL');
  ok(!/console\.(log|error|warn)\([^)]*key/i.test(g), 'key never logged');
});

t('provider interface: a second provider is one class (the mock proves nothing is Gemini-specific)', async () => {
  const r = await direct({ ...base, provider: 'mock', blocks: open(SCRIPT) }, new Mock([J(goodScenes)]));
  eq(r.stats.provider, 'mock');
});

/* ----------------------------------- run ---------------------------------- */

for (const job of queue) await job();
console.log(`\ntest-ai: ${pass} passed, ${fails.length} failed`);
if (fails.length) {
  console.log('\nFAILURES:');
  fails.forEach((f) => console.log(' ✗ ' + f));
  process.exit(1);
}
