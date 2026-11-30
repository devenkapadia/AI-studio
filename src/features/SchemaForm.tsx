/**
 * Generic form generated from a layout schema (src/lib/layouts/schema.ts).
 * The 14 new layouts use it, so adding a field to a schema adds it to the editor automatically.
 */
import { Plus, X } from 'lucide-react';
import { Field as FormField, NumInput } from '@/components/ui';
import { blankItem, type ArrField, type Field, type ObjField } from '@/lib/layouts/schema';

const title = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

function Leaf({ k, f, value, onChange }: { k: string; f: Exclude<Field, ObjField | ArrField>; value: any; onChange: (v: any) => void }) {
  const label = f.req ? `${title(k)} *` : title(k);
  switch (f.t) {
    case 'string':
      return (
        <FormField label={label} hint={f.doc}>
          {f.long ? (
            <textarea className="input" rows={2} value={value ?? ''} placeholder={f.ph} onChange={(e) => onChange(e.target.value)} />
          ) : (
            <input className="input" value={value ?? ''} placeholder={f.ph} onChange={(e) => onChange(e.target.value)} />
          )}
          {f.max && (value ?? '').length > f.max && <div className="mt-1 text-[11px] text-amber-400">{(value ?? '').length} characters, which is long for a 9:16 screen. Aim for {f.max} or fewer.</div>}
        </FormField>
      );
    case 'number':
      return (
        <FormField label={label} hint={f.doc}>
          <NumInput value={value ?? 0} placeholder={f.ph} onChange={(v) => onChange(v)} />
        </FormField>
      );
    case 'boolean':
      return (
        <label className="flex items-start gap-2 text-[12.5px]">
          <input type="checkbox" className="mt-0.5 accent-[#F7D44A]" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          <span>
            <b>{title(k)}</b>
            <span className="block text-mute">{f.doc}</span>
          </span>
        </label>
      );
    case 'enum':
      return (
        <FormField label={label} hint={f.doc}>
          <select className="input" value={value ?? f.def} onChange={(e) => onChange(e.target.value)}>
            {f.values.map((v) => (
              <option key={v} value={v}>
                {f.labels?.[v] ?? (v === '' ? '(none)' : v.replace(/_/g, ' '))}
              </option>
            ))}
          </select>
        </FormField>
      );
  }
}

function ObjectFields({ shape, value, onChange }: { shape: ObjField['shape']; value: any; onChange: (v: any) => void }) {
  const v = value ?? {};
  const entries = Object.entries(shape);
  const simple = entries.filter(([, f]) => f.t !== 'object' && f.t !== 'array');
  const complex = entries.filter(([, f]) => f.t === 'object' || f.t === 'array');
  const set = (k: string, x: any) => onChange({ ...v, [k]: x });
  return (
    <div className="flex flex-col gap-3">
      {simple.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {simple.map(([k, f]) => (
            <div key={k} className={f.t === 'string' && f.long ? 'col-span-2' : ''}>
              <Leaf k={k} f={f as any} value={v[k]} onChange={(x) => set(k, x)} />
            </div>
          ))}
        </div>
      )}
      {complex.map(([k, f]) => (
        <Node key={k} k={k} f={f} value={v[k]} onChange={(x) => set(k, x)} />
      ))}
    </div>
  );
}

function ArrayRows({ k, f, value, onChange }: { k: string; f: ArrField; value: any[]; onChange: (v: any[]) => void }) {
  const rows = Array.isArray(value) ? value : [];
  const atMax = !!f.max && rows.length >= f.max;
  return (
    <div className="flex flex-col gap-2">
      <div className="label">
        {title(k)}
        {f.req ? ' *' : ''} <span className="font-normal normal-case text-mute">{f.doc}</span>
      </div>
      {rows.map((row, i) => (
        <div key={row.id ?? i} className="rounded-md border border-line bg-bg p-2.5">
          <div className="mb-2 flex items-center justify-between text-[11px] text-mute">
            <span>#{i + 1}</span>
            <button className="btn-ghost !px-1.5 !text-red" title="Remove" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
              <X size={13} />
            </button>
          </div>
          <ObjectFields shape={f.of.shape} value={row} onChange={(x) => onChange(rows.map((r, j) => (j === i ? { ...x, id: r.id } : r)))} />
        </div>
      ))}
      <button className="btn-ghost self-start" disabled={atMax} onClick={() => onChange([...rows, blankItem(f)])}>
        <Plus size={13} /> {f.addLabel ?? 'Add row'}
        {f.max ? ` (${rows.length}/${f.max})` : ''}
      </button>
    </div>
  );
}

function Node({ k, f, value, onChange }: { k: string; f: Field; value: any; onChange: (v: any) => void }) {
  if (f.t === 'array') return <ArrayRows k={k} f={f} value={value} onChange={onChange} />;
  if (f.t === 'object')
    return (
      <div className="flex flex-col gap-2">
        <div className="label">
          {title(k)} <span className="font-normal normal-case text-mute">{f.doc}</span>
        </div>
        <div className="rounded-md border border-line bg-bg p-2.5">
          <ObjectFields shape={f.shape} value={value} onChange={onChange} />
        </div>
      </div>
    );
  return <Leaf k={k} f={f} value={value} onChange={onChange} />;
}

export default function SchemaForm({ schema, value, onChange }: { schema: Field; value: any; onChange: (v: any) => void }) {
  if (schema.t !== 'object') return <Node k="value" f={schema} value={value} onChange={onChange} />;
  return <ObjectFields shape={schema.shape} value={value} onChange={onChange} />;
}
