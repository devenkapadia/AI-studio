import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Clapperboard, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '@/store/useStore';
import type { ConvoEntry, Project, Supplier } from '@/types';
import { Field, NumInput } from '@/components/ui';
import { inr } from '@/lib/format';
import { uid } from '@/lib/ids';
import { createScene, newFinance } from '@/lib/scenes';
import { useNavigate } from 'react-router-dom';

type Tab = 'suppliers' | 'questions' | 'compare';

const ENTRY_META: Record<ConvoEntry['kind'], { label: string; color: string }> = {
  qa: { label: 'Q & A', color: '#8FB4FF' },
  promise: { label: 'Promise made', color: '#F7D44A' },
  quotation: { label: 'Actual quotation', color: '#7BD6A2' },
  followup: { label: 'Follow-up', color: '#C79BFF' },
  redflag: { label: 'Red flag', color: '#F05B52' },
  note: { label: 'Note', color: '#A3A5AD' },
};

/** Cost per unit for a supplier at a given quantity (tier price if one matches, else base unit price). */
export function unitPriceAt(s: Supplier, qty: number): number {
  const tiers = [...s.tiers].filter((t) => t.qty > 0 && t.price > 0).sort((a, b) => a.qty - b.qty);
  let price = s.unitPrice;
  for (const t of tiers) if (qty >= t.qty) price = t.price;
  return price;
}

/** Landed cost per unit: unit + packaging + shipping spread over the order. */
export function landed(s: Supplier, qty: number): number {
  if (qty <= 0) return 0;
  return unitPriceAt(s, qty) + s.packagingCost + s.shipping / qty;
}

export default function SupplierWorkspace({ project, onConvert }: { project: Project; onConvert: (reelId: string) => void }) {
  const [tab, setTab] = useState<Tab>('suppliers');
  const addSupplier = useStore((s) => s.addSupplier);
  const [selId, setSelId] = useState<string | undefined>(project.suppliers[0]?.id);
  const sel = project.suppliers.find((s) => s.id === selId) ?? project.suppliers[0];

  return (
    <div>
      <div className="mb-5 flex items-center gap-2">
        {(
          [
            ['suppliers', `Suppliers (${project.suppliers.length})`],
            ['questions', 'Question bank'],
            ['compare', 'Comparison'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-md border px-3 py-1.5 text-[13px] font-medium ${tab === k ? 'border-green bg-green/10 text-green' : 'border-line text-mute hover:text-ink'}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'suppliers' && (
        <div className="grid grid-cols-[230px_minmax(0,1fr)] gap-5">
          <div className="flex flex-col gap-1.5">
            {project.suppliers.map((s) => (
              <button key={s.id} onClick={() => setSelId(s.id)} className={`rounded-md border px-3 py-2.5 text-left ${s.id === sel?.id ? 'border-green bg-surface2' : 'border-line bg-surface hover:border-mute/50'}`}>
                <div className="truncate text-[13px] font-semibold">{s.name || 'Unnamed'}</div>
                <div className="truncate text-[11px] text-mute">{s.location || '—'} {s.unitPrice ? `· ${inr(s.unitPrice)}/unit` : ''}</div>
                {s.convo.some((c) => c.kind === 'redflag') && (
                  <div className="mt-1 flex items-center gap-1 text-[10.5px] text-red">
                    <AlertTriangle size={10} /> {s.convo.filter((c) => c.kind === 'redflag').length} red flag(s)
                  </div>
                )}
              </button>
            ))}
            <button
              className="btn"
              onClick={() => {
                const s = addSupplier(project.id);
                if (s) setSelId(s.id);
              }}
            >
              <Plus size={14} /> Add supplier
            </button>
          </div>
          {sel ? <SupplierDetail key={sel.id} project={project} s={sel} onConvert={onConvert} /> : <div className="rounded-lg border border-dashed border-line p-12 text-center text-sm text-mute">Add your first supplier to start recording quotes and conversations.</div>}
        </div>
      )}
      {tab === 'questions' && <QuestionBank />}
      {tab === 'compare' && <Comparison project={project} />}
    </div>
  );
}

/* ------------------------------ detail ----------------------------- */

function SupplierDetail({ project, s, onConvert }: { project: Project; s: Supplier; onConvert: (id: string) => void }) {
  const update = useStore((st) => st.updateSupplier);
  const del = useStore((st) => st.deleteSupplier);
  const addReel = useStore((st) => st.addReel);
  const navigate = useNavigate();
  const set = (p: Partial<Supplier>) => update(project.id, s.id, p);
  const [sub, setSub] = useState<'profile' | 'convo'>('profile');

  const convert = () => {
    const scenes = [
      createScene({ role: 'hook', visual: 'face_camera', direction: `Intro: what I asked ${s.name || 'the supplier'} about ${s.product || 'the product'}.` }),
      ...(s.tiers.length || s.unitPrice
        ? [createScene({ role: 'data', visual: 'graph', graph: { kind: 'hbar', title: 'QUOTED PRICE PER UNIT', prefix: '₹', unit: '', items: [...(s.unitPrice ? [{ id: uid(), label: `Base${s.moq ? ` (MOQ ${s.moq})` : ''}`, value: s.unitPrice }] : []), ...s.tiers.filter((t) => t.price > 0).map((t) => ({ id: uid(), label: `${t.qty} units`, value: t.price }))] }, source: `Quotation from ${s.name}`, evidence: 'verified' as const })]
        : []),
      createScene({ role: 'data', visual: 'financial', finance: { ...newFinance('unit_economics'), title: 'REAL COST PER UNIT', items: [{ id: uid(), label: 'Unit price', value: s.unitPrice }, { id: uid(), label: 'Packaging', value: s.packagingCost }].filter((i) => i.value > 0), note: `Quoted by ${s.name}. Excludes my other costs.` } }),
      ...s.convo.filter((c) => c.kind === 'redflag').length ? [createScene({ role: 'reveal', visual: 'list', list: { style: 'cross', title: 'RED FLAGS', items: s.convo.filter((c) => c.kind === 'redflag').map((c) => ({ id: uid(), text: c.text.slice(0, 80), detail: '' })) } })] : [],
    ];
    const reel = addReel(project.id, `${s.name || 'Supplier'} findings`, scenes);
    if (reel) {
      onConvert(reel.id);
      navigate(`/project/${project.id}`);
    }
  };

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center gap-3">
        <input className="h-display flex-1 bg-transparent text-xl font-extrabold outline-none focus:text-green" value={s.name} onChange={(e) => set({ name: e.target.value })} />
        <button className="btn" onClick={convert} title="Creates a new reel in this project from the quote data. Review before use.">
          <Clapperboard size={14} /> Convert to reel
        </button>
        <button className="btn !text-red" onClick={() => del(project.id, s.id)}>
          <Trash2 size={14} />
        </button>
      </div>
      <div className="mb-5 flex gap-4 border-b border-line text-[13px]">
        {(['profile', 'convo'] as const).map((k) => (
          <button key={k} onClick={() => setSub(k)} className={`-mb-px border-b-2 pb-2 ${sub === k ? 'border-green text-ink' : 'border-transparent text-mute'}`}>
            {k === 'profile' ? 'Profile & pricing' : `Conversation notes (${s.convo.length})`}
          </button>
        ))}
      </div>

      {sub === 'profile' ? (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Contact details">
            <input className="input" value={s.contact} onChange={(e) => set({ contact: e.target.value })} placeholder="Name, phone, email" />
          </Field>
          <Field label="Website">
            <input className="input" value={s.website} onChange={(e) => set({ website: e.target.value })} />
          </Field>
          <Field label="Location">
            <input className="input" value={s.location} onChange={(e) => set({ location: e.target.value })} />
          </Field>
          <Field label="Product">
            <input className="input" value={s.product} onChange={(e) => set({ product: e.target.value })} />
          </Field>
          <Field label="MOQ (units)">
            <NumInput value={s.moq} onChange={(v) => set({ moq: v })} />
          </Field>
          <Field label="Unit price">
            <NumInput prefix="₹" value={s.unitPrice} onChange={(v) => set({ unitPrice: v })} />
          </Field>
          <Field label="Sample cost">
            <NumInput prefix="₹" value={s.sampleCost} onChange={(v) => set({ sampleCost: v })} />
          </Field>
          <Field label="Packaging cost / unit">
            <NumInput prefix="₹" value={s.packagingCost} onChange={(v) => set({ packagingCost: v })} />
          </Field>
          <Field label="Shipping charges (per order)">
            <NumInput prefix="₹" value={s.shipping} onChange={(v) => set({ shipping: v })} />
          </Field>
          <Field label="Lead time">
            <input className="input" value={s.leadTime} onChange={(e) => set({ leadTime: e.target.value })} placeholder="e.g. 15–20 days" />
          </Field>
          <Field label="Payment terms">
            <input className="input" value={s.paymentTerms} onChange={(e) => set({ paymentTerms: e.target.value })} />
          </Field>
          <Field label="Manufacturing capacity">
            <input className="input" value={s.capacity} onChange={(e) => set({ capacity: e.target.value })} />
          </Field>
          <Field label="Customization options" className="col-span-2">
            <textarea className="input" rows={2} value={s.customization} onChange={(e) => set({ customization: e.target.value })} />
          </Field>

          <div className="col-span-2">
            <div className="mb-2 flex items-center justify-between">
              <span className="label">Quotation table — price by quantity</span>
              <button className="btn-ghost" onClick={() => set({ tiers: [...s.tiers, { id: uid(), qty: 0, price: 0 }] })}>
                <Plus size={13} /> Add tier
              </button>
            </div>
            {s.tiers.length === 0 && <div className="text-[12px] text-mute">Add quotes such as 100 / 500 / 1,000 units. Only enter what the supplier actually quoted.</div>}
            <div className="flex flex-col gap-1.5">
              {s.tiers.map((t) => (
                <div key={t.id} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                  <NumInput value={t.qty} placeholder="Quantity" onChange={(v) => set({ tiers: s.tiers.map((x) => (x.id === t.id ? { ...x, qty: v } : x)) })} />
                  <NumInput prefix="₹" value={t.price} placeholder="Price / unit" onChange={(v) => set({ tiers: s.tiers.map((x) => (x.id === t.id ? { ...x, price: v } : x)) })} />
                  <button className="btn-ghost !text-red" onClick={() => set({ tiers: s.tiers.filter((x) => x.id !== t.id) })}>
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <Field label="Other notes" className="col-span-2">
            <textarea className="input" rows={3} value={s.notes} onChange={(e) => set({ notes: e.target.value })} />
          </Field>
        </div>
      ) : (
        <Conversation project={project} s={s} />
      )}
    </div>
  );
}

/* ----------------------------- conversation ------------------------ */

function Conversation({ project, s }: { project: Project; s: Supplier }) {
  const update = useStore((st) => st.updateSupplier);
  const questions = useStore((st) => st.questions);
  const [kind, setKind] = useState<ConvoEntry['kind']>('qa');
  const [question, setQuestion] = useState('');
  const [text, setText] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const set = (convo: ConvoEntry[]) => update(project.id, s.id, { convo });

  const add = () => {
    if (!text.trim() && !question.trim()) return;
    set([{ id: uid(), kind, question: kind === 'qa' ? question : '', text, date }, ...s.convo]);
    setText('');
    setQuestion('');
  };
  const asked = new Set(s.convo.filter((c) => c.kind === 'qa').map((c) => c.question));
  const pending = questions.filter((q) => !asked.has(q.text));

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-md border border-line bg-bg p-4">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(Object.keys(ENTRY_META) as ConvoEntry['kind'][]).map((k) => (
            <button key={k} onClick={() => setKind(k)} className="rounded-full border px-2.5 py-1 text-[11.5px]" style={kind === k ? { borderColor: ENTRY_META[k].color, color: ENTRY_META[k].color, background: ENTRY_META[k].color + '18' } : { borderColor: '#2A2D35', color: '#A3A5AD' }}>
              {ENTRY_META[k].label}
            </button>
          ))}
          <input type="date" className="input !ml-auto !w-auto !py-1 text-xs" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {kind === 'qa' && (
          <div className="mb-2">
            <input className="input" list="qbank" placeholder="Question asked (pick from your bank or type)" value={question} onChange={(e) => setQuestion(e.target.value)} />
            <datalist id="qbank">
              {questions.map((q) => (
                <option key={q.id} value={q.text} />
              ))}
            </datalist>
          </div>
        )}
        <textarea className="input" rows={3} placeholder={kind === 'qa' ? 'Answer received…' : kind === 'quotation' ? 'Exact quotation as given (qty, price, validity)…' : kind === 'redflag' ? 'What felt off?' : 'Details…'} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-2 flex justify-end">
          <button className="btn-primary" onClick={add}>
            <Plus size={14} /> Log entry
          </button>
        </div>
      </div>

      {pending.length > 0 && (
        <div>
          <div className="label mb-2">Not asked yet — click to log</div>
          <div className="flex flex-wrap gap-1.5">
            {pending.map((q) => (
              <button
                key={q.id}
                className="chip hover:!border-yellow hover:!text-yellow"
                onClick={() => {
                  setKind('qa');
                  setQuestion(q.text);
                }}
              >
                {q.text}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {s.convo.map((c) => {
          const m = ENTRY_META[c.kind];
          return (
            <div key={c.id} className="group rounded-md border border-line bg-surface p-3" style={{ borderLeft: `4px solid ${m.color}` }}>
              <div className="mb-1 flex items-center gap-2 text-[10.5px] uppercase tracking-wider" style={{ color: m.color }}>
                {m.label} <span className="text-mute normal-case tracking-normal">{c.date}</span>
                {c.kind === 'followup' && (
                  <button className={`ml-2 flex items-center gap-1 rounded border px-1.5 py-px text-[10px] ${c.done ? 'border-green text-green' : 'border-line text-mute'}`} onClick={() => set(s.convo.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}>
                    <Check size={10} /> {c.done ? 'Done' : 'Mark done'}
                  </button>
                )}
                <button className="ml-auto text-mute opacity-0 hover:text-red group-hover:opacity-100" onClick={() => set(s.convo.filter((x) => x.id !== c.id))}>
                  <Trash2 size={12} />
                </button>
              </div>
              {c.question && <div className="text-[13px] font-semibold">Q: {c.question}</div>}
              <div className={`whitespace-pre-wrap text-[13px] ${c.done ? 'text-mute line-through' : ''}`}>{c.text}</div>
            </div>
          );
        })}
        {!s.convo.length && <div className="rounded-md border border-dashed border-line p-8 text-center text-sm text-mute">Log questions asked, answers received, promises, quotations, follow-ups and red flags.</div>}
      </div>
    </div>
  );
}

/* ----------------------------- question bank ----------------------- */

function QuestionBank() {
  const questions = useStore((s) => s.questions);
  const setQuestions = useStore((s) => s.setQuestions);
  const [t, setT] = useState('');
  return (
    <div className="card max-w-2xl p-5">
      <div className="label mb-1">Supplier Question Bank</div>
      <p className="mb-4 text-[12.5px] text-mute">Reusable across every supplier project. Pick from these when logging a conversation.</p>
      <div className="mb-4 flex gap-2">
        <input
          className="input"
          placeholder="Add a question…"
          value={t}
          onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && t.trim()) {
              setQuestions([...questions, { id: uid(), text: t.trim() }]);
              setT('');
            }
          }}
        />
        <button
          className="btn-primary"
          disabled={!t.trim()}
          onClick={() => {
            setQuestions([...questions, { id: uid(), text: t.trim() }]);
            setT('');
          }}
        >
          Add
        </button>
      </div>
      <div className="flex flex-col divide-y divide-line rounded-md border border-line">
        {questions.map((q) => (
          <div key={q.id} className="flex items-center gap-3 px-3 py-2.5">
            <input className="flex-1 bg-transparent text-[13.5px] outline-none focus:text-yellow" value={q.text} onChange={(e) => setQuestions(questions.map((x) => (x.id === q.id ? { ...x, text: e.target.value } : x)))} />
            <button className="text-mute hover:text-red" onClick={() => setQuestions(questions.filter((x) => x.id !== q.id))}>
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------- comparison -------------------------- */

function Comparison({ project }: { project: Project }) {
  const sups = project.suppliers;
  const [qty, setQty] = useState(500);
  const rows = useMemo(
    () =>
      sups.map((s) => ({ s, unit: unitPriceAt(s, qty), landed: landed(s, qty), total: landed(s, qty) * qty + s.sampleCost, flags: s.convo.filter((c) => c.kind === 'redflag').length })),
    [sups, qty],
  );
  if (sups.length < 1) return <div className="rounded-lg border border-dashed border-line p-12 text-center text-sm text-mute">Add suppliers to compare them side by side.</div>;
  const priced = rows.filter((r) => r.landed > 0);
  const best = priced.length ? Math.min(...priced.map((r) => r.landed)) : 0;

  const fields: { label: string; get: (s: Supplier) => string }[] = [
    { label: 'Location', get: (s) => s.location || '—' },
    { label: 'Product', get: (s) => s.product || '—' },
    { label: 'MOQ', get: (s) => (s.moq ? String(s.moq) : '—') },
    { label: 'Base unit price', get: (s) => (s.unitPrice ? inr(s.unitPrice) : '—') },
    { label: 'Sample cost', get: (s) => (s.sampleCost ? inr(s.sampleCost) : '—') },
    { label: 'Packaging / unit', get: (s) => (s.packagingCost ? inr(s.packagingCost) : '—') },
    { label: 'Shipping / order', get: (s) => (s.shipping ? inr(s.shipping) : '—') },
    { label: 'Lead time', get: (s) => s.leadTime || '—' },
    { label: 'Payment terms', get: (s) => s.paymentTerms || '—' },
    { label: 'Capacity', get: (s) => s.capacity || '—' },
    { label: 'Customization', get: (s) => s.customization || '—' },
  ];
  const allQtys = Array.from(new Set(sups.flatMap((s) => s.tiers.filter((t) => t.qty > 0).map((t) => t.qty)))).sort((a, b) => a - b);

  return (
    <div className="flex flex-col gap-6">
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="w-44 px-4 py-3 label">Side by side</th>
              {sups.map((s) => (
                <th key={s.id} className="px-4 py-3 text-[14px] font-bold">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => (
              <tr key={f.label} className="border-b border-line/60 align-top">
                <td className="px-4 py-2.5 text-mute">{f.label}</td>
                {sups.map((s) => (
                  <td key={s.id} className="px-4 py-2.5">
                    {f.get(s)}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-b border-line/60">
              <td className="px-4 py-2.5 text-mute">Red flags</td>
              {sups.map((s) => {
                const n = s.convo.filter((c) => c.kind === 'redflag').length;
                return (
                  <td key={s.id} className={`px-4 py-2.5 ${n ? 'text-red' : 'text-mute'}`}>
                    {n || 'None logged'}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {allQtys.length > 0 && (
        <div className="card overflow-x-auto">
          <div className="label border-b border-line px-4 py-3">Quotation table — price per unit at quoted quantities</div>
          <table className="w-full min-w-[500px] text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-mute">
                <th className="px-4 py-2.5 font-medium">Quantity</th>
                {sups.map((s) => (
                  <th key={s.id} className="px-4 py-2.5 font-medium">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {allQtys.map((q) => {
                const vals = sups.map((s) => s.tiers.find((t) => t.qty === q)?.price ?? 0);
                const min = Math.min(...vals.filter((v) => v > 0));
                return (
                  <tr key={q} className="border-b border-line/60">
                    <td className="px-4 py-2.5 font-mono">{q.toLocaleString('en-IN')}</td>
                    {vals.map((v, i) => (
                      <td key={i} className={`px-4 py-2.5 font-mono ${v > 0 && v === min && vals.filter((x) => x > 0).length > 1 ? 'font-bold text-green' : ''}`}>
                        {v ? inr(v) : '—'}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="card overflow-x-auto">
        <div className="flex items-center gap-4 border-b border-line px-4 py-3">
          <span className="label">Landed cost for an order of</span>
          <div className="w-32">
            <NumInput value={qty} onChange={(v) => setQty(Math.max(1, v))} />
          </div>
          <span className="text-[12px] text-mute">units · unit price (tier-matched) + packaging + shipping ÷ qty · you enter all inputs</span>
        </div>
        <table className="w-full min-w-[640px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-mute">
              <th className="px-4 py-2.5 font-medium">Supplier</th>
              <th className="px-4 py-2.5 font-medium">Unit price</th>
              <th className="px-4 py-2.5 font-medium">Landed / unit</th>
              <th className="px-4 py-2.5 font-medium">Order total (incl. sample)</th>
              <th className="px-4 py-2.5 font-medium">MOQ ok?</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.s.id} className="border-b border-line/60">
                <td className="px-4 py-2.5 font-semibold">{r.s.name}</td>
                <td className="px-4 py-2.5 font-mono">{r.unit ? inr(r.unit) : '—'}</td>
                <td className={`px-4 py-2.5 font-mono ${r.landed > 0 && r.landed === best && priced.length > 1 ? 'font-bold text-green' : ''}`}>{r.landed ? inr(r.landed) : '—'}</td>
                <td className="px-4 py-2.5 font-mono">{r.landed ? inr(r.total) : '—'}</td>
                <td className="px-4 py-2.5">{!r.s.moq ? '—' : qty >= r.s.moq ? <span className="text-green">Yes</span> : <span className="text-red">Below MOQ {r.s.moq}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
