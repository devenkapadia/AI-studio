import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Combine, Loader2, Lock, RefreshCw, Scissors, Sparkles, Unlock, X } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { SERIES } from '@/data/series';
import { Field } from '@/components/ui';
import { ANIM_META, ROLE_LABEL } from '@/lib/scenes';
import { CATEGORIES, LAYOUT_LIST, LAYOUTS } from '@/lib/layouts/registry';
import { TRANSITIONS } from '@/lib/layouts/validate';
import { ANIMS, parseScriptJson, splitSentences } from '@/lib/scriptParser';
import { words } from '@/lib/format';
import { ReelCanvas } from '@/engine/Canvas';
import { Stage } from '@/engine/Stage';
import type { Project, Scene, SceneRole, SeriesId, VisualType } from '@/types';
import { aiGenerate, aiScene, aiStatus, AiRequestError } from '@/lib/ai/client';
import { seriesBrief } from '@/lib/ai/series';
import { dialogueFromJson, parseReference } from '@/lib/ai/source';
import { varietyFindings } from '@/lib/ai/variety';
import {
  blockersOf,
  briefOf,
  defaultSplitAt,
  dialogueIntact,
  editField,
  editOnScreen,
  editSpoken,
  editedCount,
  mergeDrafts,
  rawText,
  rawVisual,
  reassessAll,
  splitDraft,
  switchLayout,
  toBlocks,
  toggleLock,
  toImportJson,
} from '@/lib/ai/review';
import type { Common, DirectStats, DraftScene, ProviderStatus, StoryAnalysis } from '@/lib/ai/types';

/* A closed panel must not lose a 2-minute generation: the last result per reel is kept for the session. */
interface Saved {
  paragraph: string;
  json: string;
  series: SeriesId;
  instructions: string;
  drafts: DraftScene[];
  title: string;
  analysis: StoryAnalysis;
  notes: string[];
  stats?: DirectStats;
  original: string[];
}
const CACHE = new Map<string, Saved>();

const cls = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');

export default function AiDirector({
  project,
  reelId,
  existing,
  onClose,
  onApply,
}: {
  project: Project;
  reelId: string;
  existing: number;
  onClose: () => void;
  onApply: (scenes: Scene[], title: string | undefined, mode: 'replace' | 'append') => void;
}) {
  const settings = useStore((s) => s.settings);
  const saved = CACHE.get(reelId);

  const [paragraph, setParagraph] = useState(saved?.paragraph ?? '');
  const [json, setJson] = useState(saved?.json ?? '');
  const [series, setSeries] = useState<SeriesId>(saved?.series ?? project.series);
  const [instructions, setInstructions] = useState(saved?.instructions ?? '');
  const [drafts, setDrafts] = useState<DraftScene[]>(saved?.drafts ?? []);
  const [title, setTitle] = useState(saved?.title ?? '');
  const [analysis, setAnalysis] = useState<StoryAnalysis>(saved?.analysis ?? { hook: '', arc: [], approach: '' });
  const [notes, setNotes] = useState<string[]>(saved?.notes ?? []);
  const [stats, setStats] = useState<DirectStats | undefined>(saved?.stats);
  const [original, setOriginal] = useState<string[]>(saved?.original ?? []);

  const [provider, setProvider] = useState<ProviderStatus | null>(null);
  const [statusErr, setStatusErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [selId, setSelId] = useState<string | undefined>(drafts[0]?.id);
  const [mode, setMode] = useState<'replace' | 'append'>(existing ? 'append' : 'replace');
  const [replay, setReplay] = useState(0);
  const abort = useRef<AbortController | null>(null);

  const reviewing = drafts.length > 0;
  const extra = useMemo(() => ({ referenceJson: json, instructions }), [json, instructions]);

  useEffect(() => {
    CACHE.set(reelId, { paragraph, json, series, instructions, drafts, title, analysis, notes, stats, original });
  });

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, busy]);

  useEffect(() => {
    const ctl = new AbortController();
    aiStatus(ctl.signal)
      .then((r) => setProvider(r.providers.find((p) => p.id === r.default) ?? r.providers[0] ?? null))
      .catch((e: Error) => (e.name === 'AbortError' || (e as AiRequestError).code === 'cancelled' ? undefined : setStatusErr(e.message)));
    return () => ctl.abort();
  }, []);

  useEffect(() => {
    if (!busy) return;
    const t0 = Date.now();
    setElapsed(0);
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [busy]);

  /* ------------------------------ helpers ------------------------------ */

  const common = (): Common => ({ provider: provider?.id, series, seriesBrief: seriesBrief(series), instructions, referenceJson: json.trim() || undefined });
  const setAll = (next: DraftScene[]) => setDrafts(reassessAll(next, extra));
  const update = (id: string, fn: (d: DraftScene) => DraftScene) => setDrafts((cur) => reassessAll(cur.map((d) => (d.id === id ? fn(d) : d)), extra));
  const fail = (e: unknown) => setError(e instanceof AiRequestError && e.code === 'cancelled' ? '' : (e as Error).message);
  const ready = !!provider?.configured && !statusErr;

  const source = useMemo(() => {
    const ref = parseReference(json);
    if (paragraph.trim()) return { text: paragraph.trim(), error: ref.ok ? '' : ref.error };
    if (ref.ok && ref.value !== undefined) {
      const t = dialogueFromJson(ref.value);
      return { text: t ?? '', error: t ? '' : 'The JSON has no scenes with dialogue (expected {"scenes":[{"text": "..."}]}). Paste your paragraph instead.' };
    }
    return { text: '', error: ref.ok ? '' : ref.error };
  }, [paragraph, json]);

  /* ------------------------------ generate ----------------------------- */

  const generate = async () => {
    setError('');
    const sentences = splitSentences(source.text);
    if (!sentences.length) return;
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    try {
      const r = await aiGenerate({ ...common(), blocks: [{ kind: 'open', sentences }] }, ctl.signal);
      setOriginal(sentences);
      setTitle(r.title);
      setAnalysis(r.analysis);
      setNotes(r.notes);
      setStats(r.stats);
      setDrafts(reassessAll(r.drafts, { referenceJson: json, instructions }));
      setSelId(r.drafts[0]?.id);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  /** Regenerate everything except locked scenes (they pass through untouched). */
  const regenerateAll = async () => {
    if (drafts.every((d) => d.locked)) return setError('Every scene is locked, so there is nothing to regenerate. Unlock a scene first.');
    setError('');
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    try {
      const r = await aiGenerate({ ...common(), blocks: toBlocks(drafts) }, ctl.signal);
      setNotes(r.notes);
      setStats(r.stats);
      if (r.title) setTitle(r.title);
      if (r.analysis.hook) setAnalysis(r.analysis);
      setDrafts(reassessAll(r.drafts, extra));
      setSelId(r.drafts[0]?.id);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const redo = async (id: string, opts: { force?: VisualType; another?: boolean } = {}) => {
    const i = drafts.findIndex((d) => d.id === id);
    const d = drafts[i];
    if (!d || d.locked) return;
    setError('');
    setBusyIds((b) => [...b, id]);
    try {
      const r = await aiScene({
        ...common(),
        spoken: rawText(d),
        current: d.raw,
        index: i,
        total: drafts.length,
        before: drafts.slice(Math.max(0, i - 2), i).map(briefOf),
        after: drafts.slice(i + 1, i + 3).map(briefOf),
        forceLayout: opts.force,
        avoid: opts.another ? [rawVisual(d)] : undefined,
        authored: d.authored,
      });
      update(id, () => ({ ...r.draft, id }));
    } catch (e) {
      fail(e);
    } finally {
      setBusyIds((b) => b.filter((x) => x !== id));
    }
  };

  const redoStale = async () => {
    for (const d of drafts.filter((x) => x.stale && !x.locked)) await redo(d.id);
  };

  /* ------------------------------- edits ------------------------------- */

  const doSplit = (d: DraftScene) => {
    const ta = document.getElementById(`dlg-${d.id}`) as HTMLTextAreaElement | null;
    const caret = ta && ta.selectionStart > 0 && ta.selectionStart < ta.value.length ? ta.selectionStart : defaultSplitAt(rawText(d));
    const parts = splitDraft(d, caret);
    if (!parts) return setError('Place the cursor inside the dialogue where it should be split.');
    const i = drafts.findIndex((x) => x.id === d.id);
    const next = [...drafts];
    next.splice(i, 1, ...parts);
    setAll(next);
    setSelId(parts[0].id);
  };

  const doMerge = (i: number) => {
    const next = [...drafts];
    const m = mergeDrafts(drafts[i], drafts[i + 1]);
    next.splice(i, 2, m);
    setAll(next);
    setSelId(m.id);
  };

  const changeLayout = (d: DraftScene, v: VisualType) => {
    if (v === rawVisual(d)) return;
    if (ready) void redo(d.id, { force: v });
    else update(d.id, (x) => switchLayout(x, v));
  };

  /* ------------------------------- import ------------------------------ */

  const blocked = drafts.filter((d) => blockersOf(d).length);
  const intact = original.length ? dialogueIntact(original, drafts) : true;
  const missingTotal = drafts.reduce((a, d) => a + d.missing.length, 0);
  const staleCount = drafts.filter((d) => d.stale && !d.locked).length;
  const findings = useMemo(() => varietyFindings(drafts.map((d) => ({ visual: rawVisual(d), spoken: rawText(d), duration: Number(d.raw.duration) || undefined })), { sentenceCount: original.length }), [drafts, original]);

  const doImport = () => {
    setError('');
    if (blocked.length) return setError(`${blocked.length} scene${blocked.length > 1 ? 's have' : ' has'} errors (marked in red). Fix or regenerate ${blocked.length > 1 ? 'them' : 'it'} first. Nothing was imported.`);
    const res = parseScriptJson(toImportJson(title, drafts));
    if (!res.ok || res.scenes.length !== drafts.length) return setError(`The importer rejected the result: ${res.error ?? 'scene count changed'}. Nothing was imported.`);
    CACHE.delete(reelId);
    onApply(res.scenes, title || undefined, mode);
  };

  const startOver = () => {
    if (!confirm('Discard these generated scenes and go back to the script?')) return;
    CACHE.delete(reelId);
    setDrafts([]);
    setNotes([]);
    setError('');
  };

  /* ------------------------------- preview ----------------------------- */

  const sel = drafts.find((d) => d.id === selId) ?? drafts[0];
  const selIndex = sel ? drafts.indexOf(sel) : 0;
  const previewScene = useMemo(() => {
    if (!sel) return undefined;
    const r = parseScriptJson(JSON.stringify({ scenes: [sel.raw] }));
    return r.ok ? r.scenes[0] : undefined;
  }, [sel]);

  /* -------------------------------- view ------------------------------- */

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className={cls('card my-4 flex w-full flex-col shadow-2xl', reviewing ? 'max-w-[1240px]' : 'max-w-4xl')} data-testid="ai-director">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="h-display flex items-center gap-2 text-lg font-bold">
            <Sparkles size={17} className="text-yellow" /> AI SCRIPT DIRECTOR
          </h2>
          <div className="flex items-center gap-3 text-[12px] text-mute">
            {provider && <span>{provider.label} · {stats?.model ?? provider.defaultModel}</span>}
            <button className="btn-ghost !p-1.5" onClick={onClose} aria-label="Close" disabled={busy}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-5">
          {statusErr && (
            <div className="mb-4 rounded-md border border-red/50 bg-red/10 p-3 text-[12.5px] text-red" data-testid="ai-status-error">
              {statusErr}
            </div>
          )}
          {provider && !provider.configured && (
            <div className="mb-4 rounded-md border border-yellow/50 bg-yellow/10 p-3 text-[12.5px] text-yellow" data-testid="ai-not-configured">
              <b>{provider.label} is not configured.</b> {provider.hint}
            </div>
          )}
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-red/50 bg-red/10 p-3 text-[12.5px] text-red" data-testid="ai-error">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span className="flex-1">{error}</span>
              <button className="text-red/70 hover:text-red" onClick={() => setError('')} aria-label="Dismiss">
                <X size={13} />
              </button>
            </div>
          )}

          {!reviewing ? (
            /* ------------------------------ input ------------------------------ */
            <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-5">
              <div className="space-y-4">
                <Field label="Paragraph — your full Hinglish script" hint="The AI never rewrites this. It only decides where scenes begin and end and what they look like; your words are copied into the scenes exactly.">
                  <textarea className="input" rows={11} value={paragraph} onChange={(e) => setParagraph(e.target.value)} placeholder="Paste the whole script you will speak…" data-testid="ai-paragraph" />
                </Field>
                <Field label="JSON (optional)" hint="Paste a script JSON (its dialogue is used if the paragraph is empty) or facts you want the AI to use: numbers, quotes, sources. Nothing outside the script and this JSON is treated as fact.">
                  <textarea className="input font-mono !text-xs" rows={6} value={json} onChange={(e) => setJson(e.target.value)} spellCheck={false} placeholder='{"facts": {"supplier quote": "₹88 per pack", "source": "Supplier call, 12 May"}}' data-testid="ai-json" />
                </Field>
              </div>
              <div className="space-y-4">
                <Field label="Content series">
                  <select className="input" value={series} onChange={(e) => setSeries(e.target.value as SeriesId)} data-testid="ai-series">
                    {SERIES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Creative instructions (optional)" hint="e.g. “Fast and punchy”, “keep me on camera for the verdict”, “no screenshots”.">
                  <textarea className="input" rows={5} value={instructions} onChange={(e) => setInstructions(e.target.value)} data-testid="ai-instructions" />
                </Field>
                <div className="rounded-md border border-line bg-bg p-3 text-[12px] leading-relaxed text-mute">
                  {source.text ? (
                    <>
                      {splitSentences(source.text).length} sentences · {words(source.text)} words · about {Math.round(words(source.text) / 2.6)}s of speech.
                    </>
                  ) : (
                    'Add a paragraph (or JSON with dialogue) to begin.'
                  )}
                  {source.error && <div className="mt-1 text-red">{source.error}</div>}
                </div>
                <button className="btn-primary w-full justify-center" disabled={busy || !source.text || !!source.error || !ready} onClick={generate} data-testid="ai-generate">
                  {busy ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Directing… {elapsed}s
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} /> Generate scenes
                    </>
                  )}
                </button>
                {busy && (
                  <button className="btn w-full justify-center" onClick={() => abort.current?.abort()}>
                    Cancel
                  </button>
                )}
                <p className="text-[11.5px] leading-relaxed text-mute">Takes 30–150 seconds for a full script. You review every scene before anything is added to your reel. The API key stays on the server.</p>
              </div>
            </div>
          ) : (
            /* ------------------------------ review ----------------------------- */
            <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-5" data-testid="ai-review">
              <div className="min-w-0">
                <div className="mb-4 rounded-md border border-line bg-bg p-3 text-[12.5px]">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <input className="input !w-72 !py-1 font-semibold" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Script title" />
                    <span className="text-mute">
                      {drafts.length} scenes · {Math.round(drafts.reduce((a, d) => a + (Number(d.raw.duration) || 0), 0))}s · {new Set(drafts.map((d) => d.raw.visual)).size} layouts · {missingTotal} missing asset{missingTotal === 1 ? '' : 's'}
                    </span>
                    <span className={cls('chip', intact ? '!border-green/50 !text-green' : '!border-yellow/50 !text-yellow')} data-testid="ai-dialogue-status">
                      {intact ? <Check size={11} /> : <AlertTriangle size={11} />}
                      {intact ? 'Dialogue matches your script exactly' : `Dialogue edited in ${editedCount(drafts) || 'some'} scene${editedCount(drafts) === 1 ? '' : 's'}`}
                    </span>
                  </div>
                  {analysis.hook && (
                    <div className="space-y-0.5 text-[12px] text-mute">
                      <div>
                        <b className="text-ink">Hook:</b> {analysis.hook}
                      </div>
                      {analysis.arc.length > 0 && (
                        <div>
                          <b className="text-ink">Story:</b> {analysis.arc.join(' → ')}
                        </div>
                      )}
                      {analysis.approach && (
                        <div>
                          <b className="text-ink">Approach:</b> {analysis.approach}
                        </div>
                      )}
                    </div>
                  )}
                  {(notes.length > 0 || findings.length > 0) && (
                    <details className="mt-2 text-[11.5px] text-yellow">
                      <summary className="cursor-pointer">{new Set([...notes, ...findings.map((f) => f.message)]).size} note(s) about the cut</summary>
                      <ul className="mt-1 list-disc pl-5">
                        {[...new Set([...notes, ...findings.map((f) => f.message)])].map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>

                <div className="space-y-3" data-testid="ai-scenes">
                  {drafts.map((d, i) => (
                    <SceneCard
                      key={d.id}
                      d={d}
                      i={i}
                      last={i === drafts.length - 1}
                      selected={d.id === sel?.id}
                      busy={busyIds.includes(d.id) || busy}
                      canMergeNext={!d.locked && !drafts[i + 1]?.locked}
                      onSelect={() => setSelId(d.id)}
                      onSpoken={(t) => update(d.id, (x) => editSpoken(x, t))}
                      onScreen={(t) => update(d.id, (x) => editOnScreen(x, t))}
                      onField={(k, v) => update(d.id, (x) => editField(x, k, v))}
                      onLayout={(v) => changeLayout(d, v)}
                      onLock={() => update(d.id, toggleLock)}
                      onRedo={() => redo(d.id)}
                      onAnother={() => redo(d.id, { another: true })}
                      onSplit={() => doSplit(d)}
                      onMerge={() => doMerge(i)}
                      canAi={ready}
                    />
                  ))}
                </div>
              </div>

              <div className="sticky top-4 h-fit space-y-3">
                <div className="label">Preview — scene {selIndex + 1}</div>
                <div className="mx-auto w-full max-w-[300px]">
                  <ReelCanvas frame>
                    <Stage scene={previewScene} playKey={`${sel?.id}:${replay}:${String(sel?.raw.visual)}`} series={series} partLabel="PART 1" projectTitle={title || 'AI preview'} index={selIndex} total={drafts.length} settings={settings} />
                  </ReelCanvas>
                </div>
                <button className="btn w-full justify-center" onClick={() => setReplay((r) => r + 1)}>
                  <RefreshCw size={13} /> Replay
                </button>
                {sel && sel.missing.length > 0 && <p className="text-[11px] text-mute">A placeholder shows where media is still missing.</p>}
              </div>
            </div>
          )}
        </div>

        {reviewing && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3.5">
            <span className="mr-auto text-[12px] text-mute" data-testid="ai-import-status">
              {blocked.length ? <span className="text-red">{blocked.length} scene{blocked.length > 1 ? 's' : ''} with errors — fix before importing.</span> : staleCount ? <span className="text-yellow">{staleCount} scene{staleCount > 1 ? 's' : ''} changed since directing — regenerate to refit the visual.</span> : 'All scenes valid.'}
            </span>
            {staleCount > 0 && ready && (
              <button className="btn" disabled={busy || busyIds.length > 0} onClick={redoStale}>
                <RefreshCw size={13} /> Direct changed scenes ({staleCount})
              </button>
            )}
            <button className="btn" disabled={busy || !ready} onClick={regenerateAll} data-testid="ai-regenerate-all" title="Directs the whole script again. Locked scenes stay exactly as they are.">
              {busy ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Regenerate entire script{busy ? ` ${elapsed}s` : ''}
            </button>
            <button className="btn" disabled={busy} onClick={startOver}>
              Start over
            </button>
            {existing > 0 && (
              <select className="input !w-auto" value={mode} onChange={(e) => setMode(e.target.value as 'replace' | 'append')}>
                <option value="append">Add after existing scenes</option>
                <option value="replace">Replace existing scenes</option>
              </select>
            )}
            <button className="btn-primary" disabled={busy || busyIds.length > 0 || blocked.length > 0} onClick={doImport} data-testid="ai-import">
              Import {drafts.length} scenes
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------- scene card ------------------------------ */

function SceneCard(p: {
  d: DraftScene;
  i: number;
  last: boolean;
  selected: boolean;
  busy: boolean;
  canMergeNext: boolean;
  canAi: boolean;
  onSelect: () => void;
  onSpoken: (t: string) => void;
  onScreen: (t: string) => void;
  onField: (k: 'animation' | 'transition' | 'duration' | 'type', v: string | number) => void;
  onLayout: (v: VisualType) => void;
  onLock: () => void;
  onRedo: () => void;
  onAnother: () => void;
  onSplit: () => void;
  onMerge: () => void;
}) {
  const { d, i } = p;
  const visual = rawVisual(d);
  const def = LAYOUTS[visual];
  const errors = d.issues.filter((x) => x.level === 'error');
  const warns = d.issues.filter((x) => x.level === 'warn');
  const spoken = rawText(d);
  const locked = d.locked;

  return (
    <div
      onClick={p.onSelect}
      data-testid="ai-scene"
      data-visual={visual}
      className={cls('rounded-lg border bg-surface p-3', p.selected ? 'border-yellow' : errors.length ? 'border-red/60' : 'border-line', locked && 'opacity-95')}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] text-mute">{String(i + 1).padStart(2, '0')}</span>
        <span className="chip !text-ink">{def.label}</span>
        <span className="text-[11px] text-mute">{ROLE_LABEL[(d.raw.type as SceneRole) ?? 'explanation'] ?? ''}</span>
        {d.stale && !locked && <span className="chip !border-yellow/50 !text-yellow">changed — regenerate to refit</span>}
        {locked && (
          <span className="chip !border-green/50 !text-green">
            <Lock size={10} /> locked
          </span>
        )}
        {p.busy && <Loader2 size={13} className="animate-spin text-yellow" />}
        <div className="ml-auto flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button className="btn !px-2 !py-1 text-[11.5px]" title={locked ? 'Unlock' : 'Lock: kept exactly as is when you regenerate'} onClick={p.onLock} data-testid="ai-lock">
            {locked ? <Unlock size={12} /> : <Lock size={12} />} {locked ? 'Unlock' : 'Lock'}
          </button>
          <button className="btn !px-2 !py-1 text-[11.5px]" disabled={locked || p.busy || !p.canAi} onClick={p.onRedo} title="Direct this scene again" data-testid="ai-regen">
            <RefreshCw size={12} /> Regenerate
          </button>
          <button className="btn !px-2 !py-1 text-[11.5px]" disabled={locked || p.busy || !p.canAi} onClick={p.onAnother} title="Try a different layout for this scene">
            Another take
          </button>
          <button className="btn !px-2 !py-1 text-[11.5px]" disabled={locked} onClick={p.onSplit} title="Split the dialogue at the cursor (or in the middle)" data-testid="ai-split">
            <Scissors size={12} /> Split
          </button>
          {!p.last && (
            <button className="btn !px-2 !py-1 text-[11.5px]" disabled={!p.canMergeNext} onClick={p.onMerge} title="Merge with the next scene" data-testid="ai-merge">
              <Combine size={12} /> Merge ↓
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3" onClick={(e) => e.stopPropagation()}>
        <label className="block">
          <span className="label mb-1 block">Spoken dialogue</span>
          <textarea id={`dlg-${d.id}`} className="input" rows={Math.min(7, Math.max(3, Math.ceil(spoken.length / 46)))} value={spoken} disabled={locked} onChange={(e) => p.onSpoken(e.target.value)} data-testid="ai-dialogue" />
        </label>
        <div className="space-y-2">
          <label className="block">
            <span className="label mb-1 block">On-screen text</span>
            <textarea className="input" rows={2} value={String(d.raw.onScreen ?? '')} disabled={locked || def.text === 'none'} placeholder={def.text === 'none' ? 'Not shown in this layout' : ''} onChange={(e) => p.onScreen(e.target.value)} data-testid="ai-onscreen" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="label mb-1 block">Layout</span>
              <select className="input" value={visual} disabled={locked || p.busy} onChange={(e) => p.onLayout(e.target.value as VisualType)} data-testid="ai-layout">
                {CATEGORIES.map((c) => (
                  <optgroup key={c.id} label={c.label}>
                    {LAYOUT_LIST.filter((l) => l.category === c.id).map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label mb-1 block">Animation</span>
              <select className="input" value={String(d.raw.animation ?? def.defaultAnim)} disabled={locked} onChange={(e) => p.onField('animation', e.target.value)}>
                {ANIMS.map((a) => (
                  <option key={a} value={a}>
                    {ANIM_META[a]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label mb-1 block">Transition</span>
              <select className="input" value={String(d.raw.transition ?? def.defaultTransition)} disabled={locked} onChange={(e) => p.onField('transition', e.target.value)}>
                {TRANSITIONS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label mb-1 block">Duration (s)</span>
              <input className="input" type="number" min={1} max={60} value={Number(d.raw.duration) || 0} disabled={locked} onChange={(e) => p.onField('duration', Number(e.target.value))} />
            </label>
          </div>
        </div>
      </div>

      <div className="mt-2 space-y-1.5 text-[11.5px]" onClick={(e) => e.stopPropagation()}>
        {d.rationale && <div className="text-mute">Why: {d.rationale}</div>}
        {d.missing.length > 0 && (
          <div className="flex flex-wrap gap-1.5" data-testid="ai-missing">
            {d.missing.map((m, k) => (
              <span key={k} className="chip !border-yellow/40 !text-yellow" title={m.note}>
                Needs {m.kind}: {m.note}
              </span>
            ))}
          </div>
        )}
        {errors.map((x, k) => (
          <div key={`e${k}`} className="text-red" data-testid="ai-issue-error">
            ● {x.message}
          </div>
        ))}
        {warns.map((x, k) => (
          <div key={`w${k}`} className="text-yellow">
            ▲ {x.message}
          </div>
        ))}
        {d.fixes.length > 0 && (
          <details className="text-mute">
            <summary className="cursor-pointer">{d.fixes.length} automatic correction{d.fixes.length > 1 ? 's' : ''}</summary>
            <ul className="mt-1 list-disc pl-5">
              {d.fixes.map((f, k) => (
                <li key={k}>{f}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
