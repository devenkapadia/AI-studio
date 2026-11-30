/**
 * The AI Script Director pipeline (provider-independent).
 *
 *   ask the model for scene RANGES + visual treatment  ->  app writes the dialogue from the author's own sentences
 *   -> compose each scene -> validate with the P1 registry -> grounding check -> ask the model to repair (<= 2 rounds)
 *   -> deterministic sanitise -> last resort: plain animated text. A broken scene is never returned as importable.
 */
import { uid } from '../../src/lib/ids';
import { LAYOUTS } from '../../src/lib/layouts/registry';
import { asVisual } from '../../src/lib/scriptParser';
import { assess, allIssues, blockers, composeScene, withMediaNeed, type Assessment, type Composed } from '../../src/lib/ai/compose';
import { buildFacts, sanitize, type Facts } from '../../src/lib/ai/grounding';
import { fixCoverage, splitLong } from '../../src/lib/ai/source';
import { words } from '../../src/lib/format';
import { repairNotes, varietyFindings, type VarietyScene } from '../../src/lib/ai/variety';
import type { Common, DirectResult, DirectStats, DraftScene, GenerateBody, MissingAsset, SceneBody, SceneResult, StoryAnalysis } from '../../src/lib/ai/types';
import { ProviderError, type AiProvider } from './provider';
import { directPrompt, JSON_RETRY, repairPrompt, scenePrompt, systemPrompt, type PromptBlock, type RepairItem } from './prompt';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const MAX_REPAIR_ROUNDS = 2;

/* ------------------------------- JSON -------------------------------- */

/** Reads a model reply as JSON: tolerates ```json fences and chatter around the object. Returns undefined if it cannot. */
export function parseJsonReply(text: string): unknown {
  let t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(t);
  } catch {
    /* fall through */
  }
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a >= 0 && b > a) {
    t = t.slice(a, b + 1);
    try {
      return JSON.parse(t);
    } catch {
      /* give up */
    }
  }
  return undefined;
}

/* ------------------------------ session ------------------------------ */

class Session {
  calls = 0;
  repairRounds = 0;
  inTokens = 0;
  outTokens = 0;
  model: string;
  private t0 = Date.now();
  constructor(
    private provider: AiProvider,
    private requested: string | undefined,
    private system: string,
  ) {
    this.model = requested || provider.defaultModel;
  }

  /** One JSON question; one automatic retry if the reply is not JSON. */
  async ask(user: string): Promise<Record<string, unknown>> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await this.provider.generate({ system: this.system, user: attempt ? `${user}\n\n${JSON_RETRY}` : user, model: this.requested, json: true });
      this.calls++;
      this.model = res.model;
      this.inTokens += res.inputTokens ?? 0;
      this.outTokens += res.outputTokens ?? 0;
      const parsed = parseJsonReply(res.text);
      if (isObj(parsed)) return parsed;
    }
    throw new ProviderError('bad_json', 'The AI did not return valid JSON, even after a retry. Please try again.', true);
  }

  stats(): DirectStats {
    return { provider: this.provider.id, model: this.model, calls: this.calls, repairRounds: this.repairRounds, ms: Date.now() - this.t0, inputTokens: this.inTokens || undefined, outputTokens: this.outTokens || undefined };
  }
}

/* ------------------------------- works ------------------------------- */

interface Work {
  /** position in the final scene list (0-based) */
  pos: number;
  spoken: string;
  ai: Record<string, unknown>;
  c: Composed;
  a: Assessment;
  fixes: string[];
  missing: MissingAsset[];
  /** extra instructions for the next repair round (variety) */
  extra: string[];
}

interface Rules {
  force?: string;
  avoid?: string[];
}

function makeWork(pos: number, spoken: string, ai: Record<string, unknown>, facts: Facts): Work {
  const c = composeScene(ai, spoken);
  return { pos, spoken, ai, c, a: assess(c.raw, facts), fixes: [...c.fixes], missing: [...c.missing], extra: [] };
}

/** Everything wrong with a scene that the AI itself is asked to fix. */
function problemsOf(w: Work, rules: Rules): string[] {
  const out = [...w.c.problems, ...blockers(w.a)];
  const force = rules.force ? asVisual(rules.force) : undefined;
  if (force && w.c.visual !== force) out.push(`The creator chose the layout "${force}". Use exactly that layout.`);
  if (rules.avoid?.includes(w.c.visual)) out.push(`The creator asked for a different take: do not use "${w.c.visual}".`);
  return out;
}

const hardCount = (w: Work, rules: Rules) => problemsOf(w, rules).length;

/* ------------------------------ refine ------------------------------- */

/** Repair rounds with the model, then the deterministic floor. Mutates and returns the works. */
async function refine(works: Work[], sess: Session, common: Common, facts: Facts, rules: Rules, notes: string[]): Promise<void> {
  for (let round = 1; round <= MAX_REPAIR_ROUNDS; round++) {
    const todo = works.filter((w) => problemsOf(w, rules).length || (round === 1 && w.extra.length));
    if (!todo.length) break;
    const items: RepairItem[] = todo.map((w) => ({ index: w.pos, spoken: w.spoken, current: w.c.raw, problems: [...problemsOf(w, rules), ...(round === 1 ? w.extra : [])] }));
    let reply: Record<string, unknown>;
    try {
      sess.repairRounds++;
      reply = await sess.ask(repairPrompt(common, items));
    } catch (e) {
      notes.push(`Automatic correction round ${round} could not run (${(e as Error).message}); the built-in safety net was used instead.`);
      break;
    }
    const list = Array.isArray(reply.scenes) ? reply.scenes.filter(isObj) : isObj(reply.scene) ? [reply.scene] : [];
    for (const w of todo) {
      const before = items.find((i) => i.index === w.pos)!;
      const entry = list.find((s) => Number(s.index) === w.pos + 1) ?? (todo.length === 1 && list.length === 1 ? list[0] : undefined);
      if (!entry) continue;
      const next = makeWork(w.pos, w.spoken, entry, facts);
      if (hardCount(next, rules) <= hardCount(w, rules)) {
        const first = before.problems.find((p) => !p.startsWith('No layout has been chosen'));
        w.ai = next.ai;
        w.c = next.c;
        w.a = next.a;
        w.fixes = [...next.fixes, ...(first && problemsOf(w, rules).length === 0 && hardCount(next, rules) < before.problems.length ? [`Corrected automatically: ${first}`] : [])];
        w.missing = next.missing;
      }
    }
    works.forEach((w) => (w.extra = []));
  }

  // deterministic floor — never invents anything
  for (const w of works) {
    if (!blockers(w.a).length && !w.c.problems.length) continue;
    const def = LAYOUTS[w.c.visual];
    const s = sanitize(w.c.raw, w.c.visual, def.data?.key, facts);
    w.c.raw = s.raw;
    w.fixes.push(...s.fixes);
    w.missing.push(...s.missing);
    w.a = assess(w.c.raw, facts);
    if (blockers(w.a).length) {
      // the layout could not be filled correctly from this dialogue: use plain animated text and say so
      const why = blockers(w.a)[0];
      const plain = sanitize({ text: w.spoken, visual: 'animated_text', type: w.c.raw.type, onScreen: w.c.raw.onScreen ?? '', animation: 'fade_slide', transition: 'fade', duration: w.c.raw.duration }, 'animated_text', undefined, facts);
      w.fixes.push(`The "${def.label}" layout could not be filled correctly from this dialogue (${why}). Switched to Animated text. Pick another layout in review if you want one.`);
      w.missing.push(...plain.missing);
      w.c = { ...w.c, visual: 'animated_text', raw: plain.raw };
      w.a = assess(w.c.raw, facts);
    }
  }
  // asked-for layout not achievable: say so (not a blocker; the result is valid)
  for (const w of works) {
    const force = rules.force ? asVisual(rules.force) : undefined;
    if (force && w.c.visual !== force) w.fixes.push(`The AI could not use "${LAYOUTS[force].label}" for this dialogue without inventing information; kept "${LAYOUTS[w.c.visual].label}".`);
  }
}

/* ------------------------------- drafts ------------------------------ */

function dedupe(m: MissingAsset[]): MissingAsset[] {
  const seen = new Set<string>();
  return m.filter((x) => {
    const k = `${x.kind}|${x.note}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function draftOf(w: Work): DraftScene {
  return {
    id: uid(),
    raw: w.c.raw,
    rationale: w.c.rationale,
    missing: dedupe(withMediaNeed(w.c.visual, w.missing)),
    locked: false,
    stale: false,
    originalSpoken: w.spoken,
    authored: '',
    fixes: [...new Set(w.fixes)],
    issues: allIssues(w.a),
  };
}

const varietyOf = (works: (Work | DraftScene)[]): VarietyScene[] =>
  works.map((x) => {
    if ('c' in x) return { visual: x.c.visual, spoken: x.spoken, duration: Number(x.c.raw.duration) || undefined };
    return { visual: asVisual(x.raw.visual) ?? 'animated_text', spoken: String(x.raw.text ?? ''), duration: Number(x.raw.duration) || undefined, locked: true };
  });

/* ------------------------------- direct ------------------------------ */

export async function direct(body: GenerateBody, provider: AiProvider): Promise<DirectResult> {
  const sess = new Session(provider, body.model, systemPrompt());
  const blocks = body.blocks ?? [];
  const sentences = blocks.flatMap((b) => (b.kind === 'open' ? b.sentences : []));
  if (!blocks.length) throw new ProviderError('empty_script', 'There is no script to direct. Paste your paragraph first.');

  const lockedOnly = !sentences.length;
  const promptBlocks: PromptBlock[] = blocks.map((b) =>
    b.kind === 'open' ? b : { kind: 'locked', layout: String(b.draft.raw.visual ?? ''), onScreen: String(b.draft.raw.onScreen ?? ''), spoken: String(b.draft.raw.text ?? '') },
  );
  const corpus = [
    ...sentences,
    ...blocks.flatMap((b) => (b.kind === 'locked' ? [String(b.draft.raw.text ?? ''), b.draft.authored] : [])),
    body.referenceJson ?? '',
    body.instructions,
  ].join('\n');
  const facts = buildFacts(corpus);

  const notes: string[] = [];
  let title = '';
  let analysis: StoryAnalysis = { hook: '', arc: [], approach: '' };
  const slots: (Work | DraftScene)[] = [];

  if (lockedOnly) {
    for (const b of blocks) if (b.kind === 'locked') slots.push(b.draft);
  } else {
    const { user, total } = directPrompt(body, promptBlocks);
    const reply = await sess.ask(user);
    title = str(reply.title).slice(0, 60);
    const an = isObj(reply.analysis) ? reply.analysis : {};
    analysis = { hook: str(an.hook), arc: Array.isArray(an.arc) ? an.arc.map(str).filter(Boolean) : [], approach: str(an.approach) };

    const aiScenes = (Array.isArray(reply.scenes) ? reply.scenes : []).filter(isObj);
    const cov0 = fixCoverage(aiScenes.map((s) => ({ ai: s, from: Number(s.from), to: Number(s.to) })), total);
    notes.push(...cov0.fixes);
    const cov = splitLong(cov0.spans, sentences, words);
    notes.push(...cov.fixes);

    // global sentence ranges of each open block, so no scene crosses a locked scene
    let n = 0;
    let pos = 0;
    for (const b of blocks) {
      if (b.kind === 'locked') {
        slots.push(b.draft);
        pos++;
        continue;
      }
      const a = n + 1;
      const z = n + b.sentences.length;
      n = z;
      let any = false;
      for (const sp of cov.spans) {
        const from = Math.max(sp.from, a);
        const to = Math.min(sp.to, z);
        if (to < from) continue;
        if (any && sp.from < a) notes.push('A scene range crossed a locked scene and was split at it.');
        any = true;
        // pieces of a split scene get no inherited treatment (it was written for different dialogue): the repair round directs them
        slots.push(makeWork(pos++, sentences.slice(from - 1, to).join(' '), sp.fresh ? {} : (sp.ai ?? {}), facts));
      }
      if (!any) slots.push(makeWork(pos++, b.sentences.join(' '), {}, facts));
    }

    const works = slots.filter((x): x is Work => 'c' in x);
    const findings = varietyFindings(varietyOf(slots), { sentenceCount: total });
    const vn = repairNotes(findings, varietyOf(slots));
    for (const w of works) w.extra = vn.get(w.pos) ?? [];
    await refine(works, sess, body, facts, {}, notes);
  }

  const drafts = slots.map((x) => ('c' in x ? draftOf(x) : x));
  const final = varietyFindings(varietyOf(slots), { sentenceCount: sentences.length });
  notes.push(...final.map((f) => f.message));
  return { title, analysis, drafts, notes, stats: sess.stats() };
}

/* ------------------------------- scene ------------------------------- */

export async function directScene(body: SceneBody, provider: AiProvider): Promise<SceneResult> {
  if (!body.spoken.trim()) throw new ProviderError('empty_scene', 'This scene has no dialogue to direct.');
  const sess = new Session(provider, body.model, systemPrompt());
  const corpus = [body.spoken, ...body.before.map((b) => b.spoken), ...body.after.map((b) => b.spoken), body.authored ?? '', body.referenceJson ?? '', body.instructions].join('\n');
  const facts = buildFacts(corpus);
  const rules: Rules = { force: body.forceLayout, avoid: body.avoid };

  const reply = await sess.ask(scenePrompt(body));
  const ai = isObj(reply.scene) ? reply.scene : reply;
  const w = makeWork(body.index, body.spoken, ai, facts);
  await refine([w], sess, body, facts, rules, []);
  const draft = draftOf(w);
  draft.authored = body.authored ?? '';
  return { draft, stats: sess.stats() };
}
