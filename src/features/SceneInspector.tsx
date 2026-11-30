import { useState } from 'react';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import type { ComparisonData, FinanceData, GraphData, LabeledNumber, ListData, MapData, MediaRef, Scene, ScorecardData, TimelineEvent } from '@/types';
import { Field, NumInput } from '@/components/ui';
import { MediaPickerModal, Thumb } from '@/components/AssetPicker';
import SchemaForm from './SchemaForm';
import { blankLayoutData, CATEGORIES, exampleLayoutData, LAYOUT_LIST, LAYOUTS, NEW_LAYOUT_IDS } from '@/lib/layouts/registry';
import { TRANSITIONS, validateScene } from '@/lib/layouts/validate';
import type { NewLayoutId } from '@/types';
import { ANIM_META, FINANCE_META, newFinance, revealCount, revealLabels, ROLE_LABEL, VISUAL_META } from '@/lib/scenes';
import { evenReveal, round1 } from '@/lib/voice';
import { uid } from '@/lib/ids';
import { breakEven } from '@/lib/finance';
import { inr } from '@/lib/format';
import type { AnimationStyle, FinanceKind, SceneRole, TransitionStyle, VisualType } from '@/types';

type Patch = (p: Partial<Scene>) => void;

/* --------------------------- generic helpers ------------------------ */

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-line py-4">
      <button className="label mb-3 flex w-full items-center justify-between hover:text-ink" onClick={() => setOpen(!open)}>
        {title}
        <span>{open ? '−' : '+'}</span>
      </button>
      {open && <div className="flex flex-col gap-3">{children}</div>}
    </div>
  );
}

function LabeledRows({ rows, onChange, labelPh, valuePh, prefix, addLabel = 'Add row' }: { rows: LabeledNumber[]; onChange: (r: LabeledNumber[]) => void; labelPh: string; valuePh: string; prefix?: string; addLabel?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((r) => (
        <div key={r.id} className="grid grid-cols-[1fr_110px_auto] gap-1.5">
          <input className="input" placeholder={labelPh} value={r.label} onChange={(e) => onChange(rows.map((x) => (x.id === r.id ? { ...x, label: e.target.value } : x)))} />
          <NumInput value={r.value} prefix={prefix} placeholder={valuePh} onChange={(v) => onChange(rows.map((x) => (x.id === r.id ? { ...x, value: v } : x)))} />
          <button className="btn-ghost !px-1.5 !text-red" onClick={() => onChange(rows.filter((x) => x.id !== r.id))}>
            <X size={13} />
          </button>
        </div>
      ))}
      <button className="btn-ghost self-start" onClick={() => onChange([...rows, { id: uid(), label: '', value: 0 }])}>
        <Plus size={13} /> {addLabel}
      </button>
    </div>
  );
}

/* ------------------------------ media ------------------------------- */

export function MediaEditor({ media, onChange, label = 'Image / video' }: { media?: MediaRef; onChange: (m?: MediaRef) => void; label?: string }) {
  const [picking, setPicking] = useState(false);
  const set = (p: Partial<MediaRef>) => media && onChange({ ...media, ...p });
  return (
    <div className="flex flex-col gap-3">
      {!media ? (
        <button className="btn" onClick={() => setPicking(true)}>
          <ImagePlus size={14} /> Attach {label.toLowerCase()}
        </button>
      ) : (
        <>
          <div className="flex gap-3">
            <Thumb assetId={media.assetId} url={media.url} kind={media.kind} className="h-20 w-20 flex-none rounded-md border border-line" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px]">{media.name}</div>
              <div className="mt-2 flex gap-1.5">
                <button className="btn !px-2 !py-1 !text-xs" onClick={() => setPicking(true)}>Replace</button>
                <button className="btn !px-2 !py-1 !text-xs !text-red" onClick={() => onChange(undefined)}>Remove</button>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fit">
              <select className="input" value={media.fit ?? 'cover'} onChange={(e) => set({ fit: e.target.value as 'cover' | 'contain' })}>
                <option value="cover">Fill (cover)</option>
                <option value="contain">Fit (contain)</option>
              </select>
            </Field>
            <Field label="Motion">
              <select className="input" value={media.motion} onChange={(e) => set({ motion: e.target.value as MediaRef['motion'] })}>
                <option value="none">None</option>
                <option value="zoom_in">Slow zoom in</option>
                <option value="zoom_out">Slow zoom out</option>
                <option value="pan_left">Pan left</option>
                <option value="pan_right">Pan right</option>
                <option value="pan_up">Pan up</option>
                <option value="pan_down">Pan down</option>
              </select>
            </Field>
          </div>
          <Slider label={`Zoom ${media.zoom.toFixed(2)}×`} min={1} max={3} step={0.05} value={media.zoom} onChange={(v) => set({ zoom: v })} />
          <div className="grid grid-cols-2 gap-3">
            <Slider label={`Focus X ${media.x}%`} min={0} max={100} step={1} value={media.x} onChange={(v) => set({ x: v })} />
            <Slider label={`Focus Y ${media.y}%`} min={0} max={100} step={1} value={media.y} onChange={(v) => set({ y: v })} />
          </div>
          <div className="label">Crop (% trimmed)</div>
          <div className="grid grid-cols-4 gap-2">
            {(['t', 'r', 'b', 'l'] as const).map((k) => (
              <Field key={k} label={{ t: 'Top', r: 'Right', b: 'Bottom', l: 'Left' }[k]}>
                <input type="number" min={0} max={45} className="input" value={media.crop[k]} onChange={(e) => set({ crop: { ...media.crop, [k]: Math.min(45, Math.max(0, Number(e.target.value) || 0)) } })} />
              </Field>
            ))}
          </div>
        </>
      )}
      {picking && (
        <MediaPickerModal
          onClose={() => setPicking(false)}
          onPick={(m) => {
            // keep adjustments when replacing
            onChange(media ? { ...m, zoom: media.zoom, x: media.x, y: media.y, motion: media.motion, crop: media.crop, fit: media.fit } : m);
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}

function Slider({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="label mb-1 block normal-case tracking-normal">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#F7D44A]" />
    </label>
  );
}

/* ------------------------------ data editors ------------------------ */

function FinanceEditor({ f, onChange }: { f: FinanceData; onChange: (f: FinanceData) => void }) {
  const meta = FINANCE_META[f.kind];
  const has = (k: (typeof meta.fields)[number]) => meta.fields.includes(k);
  const be = breakEven(f.price, f.variableCost, f.fixedCost);
  return (
    <div className="flex flex-col gap-3">
      <Field label="Graphic">
        <select
          className="input"
          value={f.kind}
          onChange={(e) => {
            const kind = e.target.value as FinanceKind;
            onChange({ ...f, kind, title: f.title === FINANCE_META[f.kind].label ? FINANCE_META[kind].label : f.title });
          }}
        >
          {(Object.keys(FINANCE_META) as FinanceKind[]).map((k) => (
            <option key={k} value={k}>
              {FINANCE_META[k].label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Heading">
        <input className="input" value={f.title} onChange={(e) => onChange({ ...f, title: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {has('price') && (
          <Field label="Selling price">
            <NumInput prefix="₹" value={f.price} onChange={(v) => onChange({ ...f, price: v })} />
          </Field>
        )}
        {has('variableCost') && (
          <Field label="Variable cost / unit">
            <NumInput prefix="₹" value={f.variableCost} onChange={(v) => onChange({ ...f, variableCost: v })} />
          </Field>
        )}
        {has('fixedCost') && (
          <Field label="Monthly fixed cost">
            <NumInput prefix="₹" value={f.fixedCost} onChange={(v) => onChange({ ...f, fixedCost: v })} />
          </Field>
        )}
        {has('targetProfit') && (
          <Field label="Target monthly profit">
            <NumInput prefix="₹" value={f.targetProfit} onChange={(v) => onChange({ ...f, targetProfit: v })} />
          </Field>
        )}
      </div>
      {has('items') && (
        <Field label={meta.itemsLabel ?? 'Items'}>
          <LabeledRows rows={f.items} onChange={(items) => onChange({ ...f, items })} labelPh="Label" valuePh="0" prefix={f.kind === 'investment' || f.kind === 'opex' || f.kind === 'unit_economics' ? '₹' : undefined} />
        </Field>
      )}
      {(f.kind === 'break_even' || f.kind === 'sales_target') && f.price > 0 && (
        <div className="rounded-md border border-line bg-bg p-3 text-[12px] text-mute">
          {be.valid ? (
            <>
              Contribution {inr(be.contribution)}/unit ({Math.round(be.margin * 100)}% margin) → break-even <b className="text-ink">{be.units} units</b> / {inr(be.revenue)} revenue.
            </>
          ) : (
            <span className="text-red">Price must exceed variable cost.</span>
          )}
        </div>
      )}
      <label className="flex items-center gap-2 text-[13px]">
        <input type="checkbox" className="accent-[#F7D44A]" checked={f.isEstimate} onChange={(e) => onChange({ ...f, isEstimate: e.target.checked })} />
        Label as estimate on screen
      </label>
      <Field label="Assumption note shown on screen">
        <input className="input" value={f.note} onChange={(e) => onChange({ ...f, note: e.target.value })} />
      </Field>
    </div>
  );
}

function TimelineEditor({ events, onChange }: { events: TimelineEvent[]; onChange: (e: TimelineEvent[]) => void }) {
  const upd = (id: string, p: Partial<TimelineEvent>) => onChange(events.map((e) => (e.id === id ? { ...e, ...p } : e)));
  return (
    <div className="flex flex-col gap-2">
      {events.map((e) => (
        <div key={e.id} className="rounded-md border border-line bg-bg p-2.5">
          <div className="grid grid-cols-[110px_1fr_auto] gap-1.5">
            <input className="input" placeholder="Date / year" value={e.date} onChange={(ev) => upd(e.id, { date: ev.target.value })} />
            <input className="input" placeholder="What happened" value={e.title} onChange={(ev) => upd(e.id, { title: ev.target.value })} />
            <button className="btn-ghost !px-1.5 !text-red" onClick={() => onChange(events.filter((x) => x.id !== e.id))}>
              <X size={13} />
            </button>
          </div>
          <div className="mt-1.5 grid grid-cols-[1fr_130px] gap-1.5">
            <input className="input" placeholder="Detail (optional)" value={e.detail} onChange={(ev) => upd(e.id, { detail: ev.target.value })} />
            <select className="input" value={e.evidence ?? ''} onChange={(ev) => upd(e.id, { evidence: (ev.target.value || undefined) as TimelineEvent['evidence'] })}>
              <option value="">No label</option>
              <option value="verified">Verified</option>
              <option value="reported">Reported</option>
              <option value="analysis">My analysis</option>
            </select>
          </div>
        </div>
      ))}
      <button className="btn-ghost self-start" onClick={() => onChange([...events, { id: uid(), date: '', title: '', detail: '', evidence: 'verified' }])}>
        <Plus size={13} /> Add event
      </button>
    </div>
  );
}

function ComparisonEditor({ c, onChange }: { c: ComparisonData; onChange: (c: ComparisonData) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <input className="input" placeholder="Left title" value={c.leftTitle} onChange={(e) => onChange({ ...c, leftTitle: e.target.value })} />
        <input className="input" placeholder="Right title" value={c.rightTitle} onChange={(e) => onChange({ ...c, rightTitle: e.target.value })} />
      </div>
      {c.rows.map((r) => (
        <div key={r.id} className="rounded-md border border-line bg-bg p-2">
          <div className="flex gap-1.5">
            <input className="input" placeholder="Row label (e.g. Investment)" value={r.label} onChange={(e) => onChange({ ...c, rows: c.rows.map((x) => (x.id === r.id ? { ...x, label: e.target.value } : x)) })} />
            <button className="btn-ghost !px-1.5 !text-red" onClick={() => onChange({ ...c, rows: c.rows.filter((x) => x.id !== r.id) })}>
              <X size={13} />
            </button>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            <input className="input" placeholder="Left value" value={r.left} onChange={(e) => onChange({ ...c, rows: c.rows.map((x) => (x.id === r.id ? { ...x, left: e.target.value } : x)) })} />
            <input className="input" placeholder="Right value" value={r.right} onChange={(e) => onChange({ ...c, rows: c.rows.map((x) => (x.id === r.id ? { ...x, right: e.target.value } : x)) })} />
          </div>
        </div>
      ))}
      <button className="btn-ghost self-start" onClick={() => onChange({ ...c, rows: [...c.rows, { id: uid(), label: '', left: '', right: '' }] })}>
        <Plus size={13} /> Add row
      </button>
    </div>
  );
}

function GraphEditor({ g, onChange }: { g: GraphData; onChange: (g: GraphData) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type">
          <select className="input" value={g.kind} onChange={(e) => onChange({ ...g, kind: e.target.value as GraphData['kind'] })}>
            <option value="bar">Vertical bars</option>
            <option value="hbar">Horizontal bars</option>
            <option value="line">Line</option>
          </select>
        </Field>
        <Field label="Heading">
          <input className="input" value={g.title} onChange={(e) => onChange({ ...g, title: e.target.value })} />
        </Field>
        <Field label="Value prefix">
          <input className="input" placeholder="₹" value={g.prefix} onChange={(e) => onChange({ ...g, prefix: e.target.value })} />
        </Field>
        <Field label="Value unit">
          <input className="input" placeholder="%, L, units…" value={g.unit} onChange={(e) => onChange({ ...g, unit: e.target.value })} />
        </Field>
      </div>
      <LabeledRows rows={g.items} onChange={(items) => onChange({ ...g, items })} labelPh="Label" valuePh="0" />
    </div>
  );
}

function ListEditor({ l, onChange }: { l: ListData; onChange: (l: ListData) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-[1fr_130px] gap-2">
        <input className="input" placeholder="Heading" value={l.title} onChange={(e) => onChange({ ...l, title: e.target.value })} />
        <select className="input" value={l.style} onChange={(e) => onChange({ ...l, style: e.target.value as ListData['style'] })}>
          <option value="numbered">Numbered</option>
          <option value="check">Checks</option>
          <option value="cross">Crosses / red flags</option>
          <option value="dots">Dots</option>
        </select>
      </div>
      {l.items.map((it) => (
        <div key={it.id} className="grid grid-cols-[1fr_auto] gap-1.5 rounded-md border border-line bg-bg p-2">
          <input className="input" placeholder="Point" value={it.text} onChange={(e) => onChange({ ...l, items: l.items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)) })} />
          <button className="btn-ghost !px-1.5 !text-red" onClick={() => onChange({ ...l, items: l.items.filter((x) => x.id !== it.id) })}>
            <X size={13} />
          </button>
          <input className="input col-span-2" placeholder="Detail (optional)" value={it.detail} onChange={(e) => onChange({ ...l, items: l.items.map((x) => (x.id === it.id ? { ...x, detail: e.target.value } : x)) })} />
        </div>
      ))}
      <button className="btn-ghost self-start" onClick={() => onChange({ ...l, items: [...l.items, { id: uid(), text: '', detail: '' }] })}>
        <Plus size={13} /> Add point
      </button>
    </div>
  );
}

function ScorecardEditor({ s, onChange }: { s: ScorecardData; onChange: (s: ScorecardData) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Heading">
          <input className="input" value={s.title} onChange={(e) => onChange({ ...s, title: e.target.value })} />
        </Field>
        <Field label="Verdict">
          <select className="input" value={s.verdict} onChange={(e) => onChange({ ...s, verdict: e.target.value as ScorecardData['verdict'] })}>
            <option value="">None</option>
            <option value="go">Works</option>
            <option value="maybe">It depends</option>
            <option value="nogo">Does not work</option>
          </select>
        </Field>
      </div>
      <Field label="Custom verdict text (optional)">
        <input className="input" value={s.verdictLabel} onChange={(e) => onChange({ ...s, verdictLabel: e.target.value })} placeholder="e.g. NOT FOR BEGINNERS" />
      </Field>
      <div className="label">Scores (0–10, your subjective rating)</div>
      {s.items.map((it) => (
        <div key={it.id} className="grid grid-cols-[1fr_70px_auto] gap-1.5">
          <input className="input" placeholder="Criterion" value={it.label} onChange={(e) => onChange({ ...s, items: s.items.map((x) => (x.id === it.id ? { ...x, label: e.target.value } : x)) })} />
          <input type="number" min={0} max={10} className="input" value={it.score} onChange={(e) => onChange({ ...s, items: s.items.map((x) => (x.id === it.id ? { ...x, score: Math.min(10, Math.max(0, Number(e.target.value) || 0)) } : x)) })} />
          <button className="btn-ghost !px-1.5 !text-red" onClick={() => onChange({ ...s, items: s.items.filter((x) => x.id !== it.id) })}>
            <X size={13} />
          </button>
        </div>
      ))}
      <button className="btn-ghost self-start" onClick={() => onChange({ ...s, items: [...s.items, { id: uid(), label: '', score: 5 }] })}>
        <Plus size={13} /> Add criterion
      </button>
    </div>
  );
}

function MapEditor({ m, onChange }: { m: MapData; onChange: (m: MapData) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <Field label="Neighbourhood / place">
          <input className="input" value={m.area} onChange={(e) => onChange({ ...m, area: e.target.value })} placeholder="Indiranagar" />
        </Field>
        <Field label="City / country">
          <input className="input" value={m.city} onChange={(e) => onChange({ ...m, city: e.target.value })} placeholder="Bengaluru" />
        </Field>
      </div>
      <Field label="Label above map">
        <input className="input" value={m.note} onChange={(e) => onChange({ ...m, note: e.target.value })} placeholder="TARGET LOCATION" />
      </Field>
      <div className="label">Pins (stylised — not to scale)</div>
      {m.pins.map((p) => (
        <div key={p.id} className="grid grid-cols-[1fr_110px_auto] gap-1.5">
          <input className="input" value={p.label} placeholder="Competitor / supplier name" onChange={(e) => onChange({ ...m, pins: m.pins.map((x) => (x.id === p.id ? { ...x, label: e.target.value } : x)) })} />
          <select className="input" value={p.kind} onChange={(e) => onChange({ ...m, pins: m.pins.map((x) => (x.id === p.id ? { ...x, kind: e.target.value as MapData['pins'][number]['kind'] } : x)) })}>
            <option value="target">Target</option>
            <option value="competitor">Competitor</option>
            <option value="supplier">Supplier</option>
          </select>
          <button className="btn-ghost !px-1.5 !text-red" onClick={() => onChange({ ...m, pins: m.pins.filter((x) => x.id !== p.id) })}>
            <X size={13} />
          </button>
        </div>
      ))}
      <button className="btn-ghost self-start" onClick={() => onChange({ ...m, pins: [...m.pins, { id: uid(), label: '', kind: 'competitor' }] })}>
        <Plus size={13} /> Add pin
      </button>
    </div>
  );
}

/* ------------------------------ main inspector --------------------- */

const isNewLayout = (v: VisualType): v is NewLayoutId => (NEW_LAYOUT_IDS as string[]).includes(v);

/** Schema-driven editor for the 14 layouts that keep their data in scene.layoutData. */
function NewLayoutEditor({ scene, onChange }: { scene: Scene; onChange: Patch }) {
  const id = scene.visual as NewLayoutId;
  const def = LAYOUTS[id];
  const value = (scene.layoutData as Record<string, unknown> | undefined)?.[id] ?? blankLayoutData(id);
  const set = (v: unknown) => onChange({ layoutData: { ...(scene.layoutData ?? {}), [id]: v } });
  return (
    <Section title={def.label}>
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={() => set(exampleLayoutData(id))}>
          Load example data
        </button>
        <button className="btn-ghost" onClick={() => set(blankLayoutData(id))}>
          Clear
        </button>
      </div>
      {def.data && <SchemaForm schema={def.data.schema} value={value} onChange={set} />}
    </Section>
  );
}

function IssuesPanel({ scene }: { scene: Scene }) {
  const issues = validateScene(scene);
  if (!issues.length) return null;
  const color = { error: 'text-red', warn: 'text-amber-400', info: 'text-mute' } as const;
  return (
    <Section title={`Checks (${issues.filter((i) => i.level !== 'info').length})`} defaultOpen={issues.some((i) => i.level !== 'info')}>
      <ul className="flex flex-col gap-1 text-[12px]">
        {issues.map((i, n) => (
          <li key={n} className={color[i.level]}>
            <b className="uppercase">{i.level}</b> {i.message}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** How the items of a list / comparison / timeline scene appear: all at once, on a key press, or at set times. */
function RevealEditor({ scene, onChange, now }: { scene: Scene; onChange: Patch; now?: number }) {
  const labels = revealLabels(scene);
  const mode = scene.manualReveal ? 'manual' : scene.revealAt?.length ? 'timed' : 'auto';
  const times = labels.map((_, i) => scene.revealAt?.[i] ?? 0);
  const setTimes = (t: number[]) => onChange({ revealAt: t.map((x) => Math.max(0, round1(x))) });
  const setMode = (m: string) => {
    if (m === 'manual') onChange({ manualReveal: true });
    else if (m === 'timed') onChange({ manualReveal: false, revealAt: scene.revealAt?.length ? scene.revealAt : evenReveal(labels.length, scene.duration) });
    else onChange({ manualReveal: false, revealAt: undefined });
  };
  return (
    <div className="rounded-md border border-line bg-bg p-2.5 text-[12.5px]" data-testid="reveal-editor">
      <div className="mb-1.5 font-semibold">Show items one by one</div>
      <select className="input" value={mode} onChange={(e) => setMode(e.target.value)} data-testid="reveal-mode">
        <option value="auto">All together (default)</option>
        <option value="timed">At set times (follows the timeline / voice)</option>
        <option value="manual">On my key press</option>
      </select>
      <div className="mt-1.5 text-mute">
        {mode === 'auto' && 'Items appear on their own animation timing.'}
        {mode === 'timed' && 'Each item appears at the second you set, counted from the start of this scene. Play with a voice-over and use “Set to now” to catch the exact word.'}
        {mode === 'manual' && 'Starts with nothing shown. Press Enter, ↓ or N (or the Reveal button) to show the next item while you speak, ↑ or B to hide the last. The scene waits for you instead of moving on by itself.'}
      </div>
      {mode === 'timed' && (
        <div className="mt-2 flex flex-col gap-1.5">
          {labels.map((l, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-5 text-center font-mono text-[10px] text-mute">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{l}</span>
              <input type="number" min={0} max={scene.duration} step={0.1} className="input !w-[70px] !py-1" value={times[i]} onChange={(e) => setTimes(times.map((x, k) => (k === i ? Number(e.target.value) || 0 : x)))} aria-label={`Item ${i + 1} appears at (s)`} />
              <span className="text-[11px] text-mute">s</span>
              <button className="btn-ghost !px-1.5 !py-1 text-[11px]" disabled={now === undefined} title="Use the current playhead position in this scene" onClick={() => now !== undefined && setTimes(times.map((x, k) => (k === i ? now : x)))}>
                Set to now
              </button>
            </div>
          ))}
          <button className="btn-ghost self-start text-[11px]" onClick={() => setTimes(evenReveal(labels.length, scene.duration))}>
            Spread evenly
          </button>
        </div>
      )}
    </div>
  );
}

export default function SceneInspector({ scene, onChange, compact, now }: { scene: Scene; onChange: Patch; compact?: boolean; now?: number }) {
  const v = scene.visual;
  const mediaVisual = ['product_image', 'screenshot', 'full_video', 'split_screen'].includes(v);

  const changeVisual = (visual: VisualType) => {
    const p: Partial<Scene> = { visual, animation: VISUAL_META[visual].defaultAnim };
    if (scene.transition === LAYOUTS[scene.visual].defaultTransition) p.transition = LAYOUTS[visual].defaultTransition;
    if (isNewLayout(visual) && !(scene.layoutData as Record<string, unknown> | undefined)?.[visual]) p.layoutData = { ...(scene.layoutData ?? {}), [visual]: blankLayoutData(visual) };
    if (visual === 'financial' && !scene.finance) p.finance = newFinance('break_even');
    if (visual === 'comparison' && !scene.comparison) p.comparison = { leftTitle: 'EXPECTATION', rightTitle: 'REALITY', rows: [{ id: uid(), label: '', left: '', right: '' }] };
    if (visual === 'timeline' && !scene.timeline) p.timeline = [{ id: uid(), date: '', title: '', detail: '', evidence: 'verified' }];
    if (visual === 'list' && !scene.list) p.list = { style: 'numbered', title: '', items: [{ id: uid(), text: '', detail: '' }] };
    if (visual === 'graph' && !scene.graph) p.graph = { kind: 'bar', title: '', prefix: '₹', unit: '', items: [] };
    if (visual === 'big_number' && !scene.bigNumber) p.bigNumber = { prefix: '₹', value: 0, suffix: '', decimals: 0, label: '', sublabel: '', tone: 'neutral' };
    if (visual === 'verdict' && !scene.scorecard) p.scorecard = { title: 'VERDICT', items: [], verdict: '', verdictLabel: '' };
    if (visual === 'map' && !scene.map) p.map = { area: '', city: '', note: '', pins: [] };
    if (visual === 'claim' && !scene.claim) p.claim = { handle: '', platform: 'Instagram', stat: '' };
    onChange(p);
  };

  return (
    <div className={compact ? '' : ''}>
      <Section title="Words">
        <Field label="Spoken dialogue (voice-over / what you say)">
          <textarea className="input" rows={3} value={scene.spoken} onChange={(e) => onChange({ spoken: e.target.value })} placeholder="Hinglish dialogue…" />
        </Field>
        <Field label="On-screen text" hint="Leave blank to reuse the spoken line. Different from dialogue is fine — e.g. spoken ‘fifty thousand’, on screen ‘₹50,000’.">
          <textarea className="input" rows={2} value={scene.onScreen} onChange={(e) => onChange({ onScreen: e.target.value })} />
        </Field>
        <Field label="Highlighted words" hint="Comma separated. Matched against on-screen text.">
          <input
            className="input"
            value={scene.highlights.join(', ')}
            onChange={(e) =>
              onChange({
                highlights: e.target.value
                  .split(',')
                  .map((x) => x.trim())
                  .filter(Boolean),
              })
            }
          />
        </Field>
        <Field label="Visual direction (notes to self)">
          <textarea className="input" rows={2} value={scene.direction} onChange={(e) => onChange({ direction: e.target.value })} />
        </Field>
      </Section>

      <Section title="Scene">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Scene visual">
            <select className="input" value={scene.visual} onChange={(e) => changeVisual(e.target.value as VisualType)}>
              {CATEGORIES.map((c) => (
                <optgroup key={c.id} label={c.label}>
                  {LAYOUT_LIST.filter((l) => l.category === c.id).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}{l.isNew ? ' (new)' : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Scene type">
            <select className="input" value={scene.role} onChange={(e) => onChange({ role: e.target.value as SceneRole })}>
              {(Object.keys(ROLE_LABEL) as SceneRole[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Animation style">
            <select className="input" value={scene.animation} onChange={(e) => onChange({ animation: e.target.value as AnimationStyle })}>
              {(Object.keys(ANIM_META) as AnimationStyle[]).map((a) => (
                <option key={a} value={a}>
                  {ANIM_META[a]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Transition in">
            <select className="input" value={scene.transition} onChange={(e) => onChange({ transition: e.target.value as TransitionStyle })}>
              {TRANSITIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                  {LAYOUTS[v].transitions.includes(t) ? (t === LAYOUTS[v].defaultTransition ? ' (default)' : ' (suits)') : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Duration (seconds)">
            <input type="number" min={1} max={60} step={0.5} className="input" value={scene.duration} onChange={(e) => onChange({ duration: Math.max(1, Number(e.target.value) || 1) })} />
          </Field>
          <Field label="Evidence label">
            <select className="input" value={scene.evidence ?? ''} onChange={(e) => onChange({ evidence: (e.target.value || undefined) as Scene['evidence'] })}>
              <option value="">None</option>
              <option value="verified">Verified fact</option>
              <option value="reported">Reported</option>
              <option value="analysis">My analysis</option>
            </select>
          </Field>
        </div>
        <Field label="Source reference (shown on screen)">
          <input className="input" value={scene.source} onChange={(e) => onChange({ source: e.target.value })} placeholder="e.g. Company filing, Mar 2023" />
        </Field>
        {revealCount(scene) > 0 && <RevealEditor scene={scene} onChange={onChange} now={now} />}
        {VISUAL_META[v].hint && <div className="text-[11.5px] text-mute">{VISUAL_META[v].hint}</div>}
      </Section>

      {(mediaVisual || v === 'face_camera_overlay') && (
        <Section title={v === 'split_screen' ? 'Top image' : 'Media'}>
          {v === 'face_camera_overlay' ? <div className="text-xs text-mute">Face camera scenes use your live footage. No media needed.</div> : <MediaEditor media={scene.media} onChange={(media) => onChange({ media })} />}
        </Section>
      )}
      {v === 'split_screen' && (
        <Section title="Bottom image">
          <MediaEditor media={scene.media2} onChange={(media2) => onChange({ media2 })} />
        </Section>
      )}
      {!mediaVisual && !['face_camera', 'face_camera_overlay'].includes(v) && (
        <Section title="Background / supporting image" defaultOpen={false}>
          <div className="text-[11.5px] text-mute">Stored with the scene; shown on image-based scene types.</div>
          <MediaEditor media={scene.media} onChange={(media) => onChange({ media })} />
        </Section>
      )}

      {v === 'financial' && scene.finance && (
        <Section title="Financial graphic">
          <FinanceEditor f={scene.finance} onChange={(finance) => onChange({ finance })} />
        </Section>
      )}
      {v === 'timeline' && (
        <Section title="Timeline events">
          <TimelineEditor events={scene.timeline ?? []} onChange={(timeline) => onChange({ timeline })} />
        </Section>
      )}
      {v === 'comparison' && scene.comparison && (
        <Section title="Comparison">
          <ComparisonEditor c={scene.comparison} onChange={(comparison) => onChange({ comparison })} />
        </Section>
      )}
      {v === 'graph' && scene.graph && (
        <Section title="Graph data">
          <GraphEditor g={scene.graph} onChange={(graph) => onChange({ graph })} />
        </Section>
      )}
      {v === 'list' && scene.list && (
        <Section title="List">
          <ListEditor l={scene.list} onChange={(list) => onChange({ list })} />
        </Section>
      )}
      {v === 'verdict' && scene.scorecard && (
        <Section title="Verdict / scorecard">
          <ScorecardEditor s={scene.scorecard} onChange={(scorecard) => onChange({ scorecard })} />
        </Section>
      )}
      {v === 'map' && scene.map && (
        <Section title="Location">
          <MapEditor m={scene.map} onChange={(map) => onChange({ map })} />
        </Section>
      )}
      <IssuesPanel scene={scene} />
      {isNewLayout(v) && <NewLayoutEditor scene={scene} onChange={onChange} />}
      {v === 'big_number' && scene.bigNumber && (
        <Section title="Big number">
          <div className="grid grid-cols-3 gap-2">
            <Field label="Prefix">
              <input className="input" value={scene.bigNumber.prefix} onChange={(e) => onChange({ bigNumber: { ...scene.bigNumber!, prefix: e.target.value } })} />
            </Field>
            <Field label="Value">
              <input type="number" className="input" value={scene.bigNumber.value} onChange={(e) => onChange({ bigNumber: { ...scene.bigNumber!, value: Number(e.target.value) || 0 } })} />
            </Field>
            <Field label="Suffix">
              <input className="input" placeholder="L, Cr, M, %" value={scene.bigNumber.suffix} onChange={(e) => onChange({ bigNumber: { ...scene.bigNumber!, suffix: e.target.value } })} />
            </Field>
            <Field label="Decimals">
              <input type="number" min={0} max={3} className="input" value={scene.bigNumber.decimals} onChange={(e) => onChange({ bigNumber: { ...scene.bigNumber!, decimals: Math.min(3, Math.max(0, Number(e.target.value) || 0)) } })} />
            </Field>
            <Field label="Tone" className="col-span-2">
              <select className="input" value={scene.bigNumber.tone} onChange={(e) => onChange({ bigNumber: { ...scene.bigNumber!, tone: e.target.value as 'neutral' | 'bad' | 'good' } })}>
                <option value="neutral">Series accent</option>
                <option value="bad">Red — bad news</option>
                <option value="good">Green — good news</option>
              </select>
            </Field>
          </div>
          <Field label="Label above">
            <input className="input" value={scene.bigNumber.label} onChange={(e) => onChange({ bigNumber: { ...scene.bigNumber!, label: e.target.value } })} />
          </Field>
          <Field label="Sub-label below">
            <input className="input" value={scene.bigNumber.sublabel} onChange={(e) => onChange({ bigNumber: { ...scene.bigNumber!, sublabel: e.target.value } })} />
          </Field>
        </Section>
      )}
      {v === 'claim' && scene.claim && (
        <Section title="Claim card">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Handle">
              <input className="input" value={scene.claim.handle} onChange={(e) => onChange({ claim: { ...scene.claim!, handle: e.target.value } })} />
            </Field>
            <Field label="Platform">
              <input className="input" value={scene.claim.platform} onChange={(e) => onChange({ claim: { ...scene.claim!, platform: e.target.value } })} />
            </Field>
          </div>
          <Field label="Stat line (likes, views…)">
            <input className="input" value={scene.claim.stat} onChange={(e) => onChange({ claim: { ...scene.claim!, stat: e.target.value } })} />
          </Field>
          <div className="text-[11.5px] text-mute">The claim text itself is the scene's on-screen text.</div>
        </Section>
      )}
    </div>
  );
}

export { Trash2 };
