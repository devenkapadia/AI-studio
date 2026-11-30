/**
 * Layout Gallery: every layout in the registry, rendered live on the real 9:16 Stage with its example data.
 * Edit the example JSON to test your own data; it is parsed and validated exactly like an import.
 */
import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, RotateCcw, Search } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PageHeader, Tabs } from '@/components/ui';
import { ReelCanvas } from '@/engine/Canvas';
import { SAFE } from '@/engine/Frame';
import { Stage } from '@/engine/Stage';
import { SERIES } from '@/data/series';
import { useStore } from '@/store/useStore';
import { CATEGORIES, LAYOUT_LIST, LAYOUTS } from '@/lib/layouts/registry';
import { describe } from '@/lib/layouts/schema';
import { TRANSITIONS, validateRawScene } from '@/lib/layouts/validate';
import { ANIM_META, revealCount } from '@/lib/scenes';
import { parseScriptJson } from '@/lib/scriptParser';
import type { AnimationStyle, Scene, SeriesId, TransitionStyle, VisualType } from '@/types';

const pretty = (o: unknown) => JSON.stringify(o, null, 2);

/** Parse gallery JSON the same way an import does. Returns the scene (if any) plus every issue found. */
function build(text: string, visual: VisualType) {
  let obj: Record<string, unknown>;
  try {
    const v = JSON.parse(text);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { scene: undefined, issues: ['The JSON must be a single scene object, { ... }.'], fatal: true };
    obj = v as Record<string, unknown>;
  } catch (e) {
    return { scene: undefined, issues: [`Invalid JSON: ${(e as Error).message}`], fatal: true };
  }
  obj = { ...obj, visual };
  const r = parseScriptJson(JSON.stringify({ scenes: [obj] }));
  const raw = validateRawScene(obj, visual).map((i) => `${i.level.toUpperCase()} ${i.message}`);
  return { scene: r.scenes[0] as Scene | undefined, issues: r.ok ? raw : [r.error ?? 'Could not import.'], fatal: !r.ok };
}

/* ------------------------------ thumbnail ---------------------------- */

function Thumb({ id, active, onPick }: { id: VisualType; active: boolean; onPick: () => void }) {
  const def = LAYOUTS[id];
  const settings = useStore((s) => s.settings);
  const scene = useMemo(() => build(pretty(def.example), id).scene, [def, id]);
  return (
    <button onClick={onPick} className={`group flex flex-col gap-2 rounded-lg border p-2 text-left transition-colors ${active ? 'border-yellow bg-surface2' : 'border-line bg-surface hover:border-mute/50'}`}>
      <div className="w-full overflow-hidden rounded" style={{ aspectRatio: '9 / 16' }}>
        <ReelCanvas>
          <Stage scene={scene} playKey={id} series="reality-check" partLabel="PART 1" projectTitle="Preview" index={0} total={1} settings={settings} />
        </ReelCanvas>
      </div>
      <div className="flex items-center gap-1.5 px-0.5">
        <span className="truncate text-[12.5px] font-medium">{def.label}</span>
        {def.isNew && <span className="rounded-sm bg-yellow px-1 text-[9px] font-bold uppercase text-bg">new</span>}
      </div>
    </button>
  );
}

/* ------------------------------ detail ------------------------------- */

function Detail({ id }: { id: VisualType }) {
  const def = LAYOUTS[id];
  const settings = useStore((s) => s.settings);
  const [text, setText] = useState(() => pretty(def.example));
  const [key, setKey] = useState(0);
  const [series, setSeries] = useState<SeriesId>('reality-check');
  const [transition, setTransition] = useState<TransitionStyle | ''>('');
  const [animation, setAnimation] = useState<AnimationStyle | ''>('');
  const [safe, setSafe] = useState(false);
  const [manual, setManual] = useState(false);
  const [step, setStep] = useState(0);

  // switching layouts resets everything to that layout's own example
  useEffect(() => {
    setText(pretty(def.example));
    setTransition('');
    setAnimation('');
    setManual(false);
    setStep(0);
    setKey((k) => k + 1);
  }, [id, def]);

  const built = useMemo(() => build(text, id), [text, id]);
  const scene = useMemo(() => {
    if (!built.scene) return undefined;
    return { ...built.scene, ...(transition ? { transition } : {}), ...(animation ? { animation } : {}), manualReveal: manual } as Scene;
  }, [built.scene, transition, animation, manual]);
  const total = scene ? revealCount(scene) : 0;
  const canManual = total > 0;
  const rows = useMemo(() => (def.data ? describe(def.data.schema) : []), [def]);
  const edited = text !== pretty(def.example);

  const replay = () => (setStep(0), setKey((k) => k + 1));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="h-display text-[26px] font-black leading-none">{def.label}</h2>
          {def.isNew && <span className="rounded-sm bg-yellow px-1.5 py-0.5 text-[10px] font-bold uppercase text-bg">new</span>}
          <code className="rounded bg-surface2 px-1.5 py-0.5 text-[11.5px] text-mute">{def.id}</code>
        </div>
        <p className="mt-2 max-w-[640px] text-[13.5px] leading-relaxed text-mute">{def.description}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[12.5px]">
          <span>
            <span className="text-mute">Default animation </span>
            <b>{ANIM_META[def.defaultAnim]}</b>
          </span>
          <span>
            <span className="text-mute">Default transition </span>
            <b>{def.defaultTransition}</b>
          </span>
          <span>
            <span className="text-mute">Suits </span>
            <b>{def.transitions.join(', ')}</b>
          </span>
          <span>
            <span className="text-mute">Manual reveal </span>
            <b>{def.reveal ? 'yes' : 'no'}</b>
          </span>
          <span>
            <span className="text-mute">Scene text </span>
            <b>{{ none: 'not used', optional: 'optional', required: 'required', fallback: 'fallback' }[def.text]}</b>
          </span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        {/* preview */}
        <div className="flex flex-col gap-3">
          <div className="relative mx-auto w-full max-w-[380px]" style={{ aspectRatio: '9 / 16' }}>
            <ReelCanvas frame>
              <Stage scene={scene} playKey={`${id}:${key}`} series={series} partLabel="PART 1" projectTitle="Layout preview" index={0} total={1} settings={settings} step={scene?.manualReveal && canManual ? step : undefined} />
              {safe && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute border border-dashed border-cyan-300/80 bg-cyan-300/5" style={{ left: SAFE.side, right: SAFE.side, top: SAFE.top, bottom: SAFE.bottom }} />
                  <div className="absolute left-0 right-0 top-0 bg-red/15" style={{ height: SAFE.top }} />
                  <div className="absolute bottom-0 left-0 right-0 bg-red/15" style={{ height: SAFE.bottom }} />
                </div>
              )}
            </ReelCanvas>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn" onClick={replay}>
              <RotateCcw size={13} /> Replay
            </button>
            <label className="flex items-center gap-1.5 text-[12px] text-mute">
              <input type="checkbox" className="accent-[#F7D44A]" checked={safe} onChange={(e) => setSafe(e.target.checked)} /> Safe area
            </label>
            <label className={`flex items-center gap-1.5 text-[12px] ${canManual ? 'text-mute' : 'text-mute/40'}`}>
              <input type="checkbox" className="accent-[#F7D44A]" disabled={!canManual} checked={manual && canManual} onChange={(e) => (setManual(e.target.checked), setStep(0), setKey((k) => k + 1))} /> Manual reveal
            </label>
          </div>
          {manual && canManual && (
            <div className="flex items-center gap-2">
              <button className="btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
                <EyeOff size={13} /> Hide
              </button>
              <button className="btn-primary" disabled={step >= total} onClick={() => setStep((s) => Math.min(total, s + 1))}>
                <Eye size={13} /> Reveal next
              </button>
              <span className="text-[12px] text-mute">
                {step}/{total}
              </span>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-mute">
              Transition
              <select className="input mt-1" value={transition} onChange={(e) => (setTransition(e.target.value as TransitionStyle | ''), setKey((k) => k + 1))}>
                <option value="">default ({def.defaultTransition})</option>
                {TRANSITIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] text-mute">
              Animation
              <select className="input mt-1" value={animation} onChange={(e) => (setAnimation(e.target.value as AnimationStyle | ''), setKey((k) => k + 1))}>
                <option value="">default</option>
                {(Object.keys(ANIM_META) as AnimationStyle[]).map((a) => (
                  <option key={a} value={a}>
                    {ANIM_META[a]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] text-mute">
              Series theme
              <select className="input mt-1" value={series} onChange={(e) => setSeries(e.target.value as SeriesId)}>
                {SERIES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* data */}
        <div className="flex min-w-0 flex-col gap-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <div className="label">Example data (editable)</div>
              <div className="flex gap-2">
                <button className="btn-ghost" disabled={!edited} onClick={() => (setText(pretty(def.example)), replay())}>
                  Reset
                </button>
                <button className="btn-ghost" onClick={() => void navigator.clipboard?.writeText(text)}>
                  Copy JSON
                </button>
              </div>
            </div>
            <textarea className="input font-mono !text-[11.5px] leading-relaxed" rows={18} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} onBlur={replay} />
            <div className="mt-2 flex flex-col gap-1 text-[12px]">
              {built.issues.every((m) => /^INFO/.test(m)) && <span className="text-green-400">Valid: imports with no warnings.</span>}
              {built.issues.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {built.issues.map((m, i) => (
                    <li key={i} className={built.fatal || /^ERROR/.test(m) ? 'text-red' : /^INFO/.test(m) ? 'text-mute' : 'text-amber-400'}>
                      {m}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div>
            <div className="label mb-1.5">Data requirements</div>
            {rows.length === 0 ? (
              <div className="rounded-md border border-line bg-surface p-3 text-[12.5px] text-mute">
                This layout has no structured data. {def.text === 'none' ? 'It uses only your camera or media.' : 'It is driven by the scene text (text / onScreen) and any media you attach.'}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-surface text-[10.5px] uppercase tracking-wide text-mute">
                    <tr>
                      <th className="px-2.5 py-1.5">Field</th>
                      <th className="px-2.5 py-1.5">Type</th>
                      <th className="px-2.5 py-1.5">Req.</th>
                      <th className="px-2.5 py-1.5">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-line bg-surface/50">
                      <td colSpan={4} className="px-2.5 py-1.5 text-mute">
                        Put these under a <code className="text-ink">&quot;{def.data!.key}&quot;</code> property{def.data!.required ? ' (required).' : '.'}
                      </td>
                    </tr>
                    {rows.map((r, i) => (
                      <tr key={i} className="border-t border-line align-top">
                        <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[11.5px]">{r.path}</td>
                        <td className="whitespace-nowrap px-2.5 py-1.5 text-mute">{r.type}</td>
                        <td className="px-2.5 py-1.5">{r.required ? 'yes' : ''}</td>
                        <td className="px-2.5 py-1.5 text-mute">
                          {r.doc}
                          {r.detail && <span className="block text-[11px] opacity-80">{r.detail}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ page --------------------------------- */

/** Bare full-screen preview of one layout (no chrome): /layouts/frame/:id?step=N&safe=1 */
export function LayoutFrame() {
  const { id } = useParams();
  const [q] = useSearchParams();
  const settings = useStore((s) => s.settings);
  const def = id && id in LAYOUTS ? LAYOUTS[id as VisualType] : undefined;
  const jsonQ = q.get('json');
  const scene = useMemo(() => (def ? build(jsonQ ? decodeURIComponent(jsonQ) : pretty(def.example), def.id).scene : undefined), [def, jsonQ]);
  if (!def || !scene) return <div className="p-10 text-mute">Unknown layout. <Link className="text-yellow" to="/layouts">Back to gallery</Link></div>;
  const stepQ = q.get('step');
  const shown = { ...scene, manualReveal: stepQ !== null && revealCount(scene) > 0 } as Scene;
  return (
    <div className="fixed inset-0 bg-black" data-layout-frame={def.id}>
      <ReelCanvas>
        <Stage scene={shown} playKey={def.id} series={(q.get('series') as SeriesId) || 'reality-check'} partLabel="PART 1" projectTitle="Layout preview" index={0} total={1} settings={settings} step={stepQ !== null ? Number(stepQ) : undefined} />
        {q.get('safe') && (
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute border-2 border-dashed border-cyan-300" style={{ left: SAFE.side, right: SAFE.side, top: SAFE.top, bottom: SAFE.bottom }} />
          </div>
        )}
      </ReelCanvas>
    </div>
  );
}

export default function LayoutGallery() {
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get('layout') as VisualType | null;
  const selected: VisualType = fromUrl && fromUrl in LAYOUTS ? fromUrl : 'headline';
  const setSelected = (id: VisualType) => setParams({ layout: id }, { replace: true });
  const [filter, setFilter] = useState<'all' | 'new' | 'existing'>('all');
  const [q, setQ] = useState('');

  const shown = LAYOUT_LIST.filter((l) => (filter === 'all' || (filter === 'new') === l.isNew) && (!q || `${l.label} ${l.id} ${l.description}`.toLowerCase().includes(q.toLowerCase())));
  const newCount = LAYOUT_LIST.filter((l) => l.isNew).length;

  return (
    <div className="mx-auto max-w-[1500px] px-8 py-8">
      <PageHeader eyebrow="Visual engine" title="Layout gallery">
        <span className="text-[13px] text-mute">
          {LAYOUT_LIST.length} layouts · {newCount} new · live on the 9:16 canvas
        </span>
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Tabs
          tabs={[
            { id: 'all', label: 'All', count: LAYOUT_LIST.length },
            { id: 'new', label: 'New', count: newCount },
            { id: 'existing', label: 'Existing', count: LAYOUT_LIST.length - newCount },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <div className="relative">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-mute" />
          <input className="input !pl-8" placeholder="Search layouts…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-8 2xl:grid-cols-[560px_1fr] xl:grid-cols-[480px_1fr] lg:grid-cols-1">
        <div className="max-h-[calc(100vh-190px)] overflow-y-auto pr-2">
          {CATEGORIES.map((c) => {
            const items = shown.filter((l) => l.category === c.id);
            if (!items.length) return null;
            return (
              <section key={c.id} className="mb-6">
                <div className="mb-2 flex items-baseline gap-2">
                  <h3 className="label">{c.label}</h3>
                  <span className="text-[11px] text-mute">{c.blurb}</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {items.map((l) => (
                    <Thumb key={l.id} id={l.id} active={selected === l.id} onPick={() => setSelected(l.id)} />
                  ))}
                </div>
              </section>
            );
          })}
          {shown.length === 0 && <div className="text-[13px] text-mute">No layout matches.</div>}
        </div>
        <Detail id={selected} />
      </div>
    </div>
  );
}
