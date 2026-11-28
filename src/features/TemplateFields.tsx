import { useRef } from 'react';
import { FileText, Paperclip, Trash2 } from 'lucide-react';
import { getSeries, type FieldDef } from '@/data/series';
import { useStore } from '@/store/useStore';
import { Field } from '@/components/ui';
import { Thumb } from '@/components/AssetPicker';
import { saveUpload } from '@/lib/assets';
import { uid } from '@/lib/ids';
import { EVIDENCE } from '@/engine/theme';
import type { Project } from '@/types';

export function EvidenceBadge({ kind }: { kind: 'verified' | 'reported' | 'analysis' }) {
  const e = EVIDENCE[kind];
  return (
    <span className="ml-2 rounded-sm border px-1.5 py-px align-middle text-[9px] font-bold tracking-wider" style={{ color: e.color, borderColor: e.color + '66' }}>
      {e.label}
    </span>
  );
}

function FieldInput({ def, value, onChange }: { def: FieldDef; value: string; onChange: (v: string) => void }) {
  if (def.type === 'textarea') return <textarea className="input" rows={def.wide ? 4 : 3} value={value} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} />;
  return <input className="input" type={def.type === 'date' ? 'date' : def.type === 'number' ? 'number' : 'text'} value={value} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} />;
}

export default function TemplateFields({ project }: { project: Project }) {
  const setField = useStore((s) => s.setField);
  const update = useStore((s) => s.updateProject);
  const def = getSeries(project.series);
  const fileRef = useRef<HTMLInputElement>(null);

  const attach = async (files: FileList | null) => {
    if (!files) return;
    const added = [];
    for (const f of Array.from(files)) {
      const m = await saveUpload(f, 'miscellaneous');
      added.push({ id: uid(), name: m.name, kind: m.kind, assetId: m.id });
    }
    update(project.id, { attachments: [...project.attachments, ...added] });
  };

  return (
    <>
      {def.fieldGroups.map((g) => (
        <section key={g.title} className="card p-5">
          <div className="label mb-4" style={{ color: def.accent }}>
            {def.short} · {g.title}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {g.fields.map((f) => (
              <label key={f.key} className={`block ${f.wide ? 'col-span-2' : ''}`}>
                <span className="label mb-1.5 block">
                  {f.label}
                  {f.evidence && <EvidenceBadge kind={f.evidence} />}
                </span>
                <FieldInput def={f} value={project.fields[f.key] ?? ''} onChange={(v) => setField(project.id, f.key, v)} />
              </label>
            ))}
          </div>
          {def.id === 'autopsy' && g.title === 'Evidence ledger' && (
            <p className="mt-4 rounded-md border border-line bg-bg p-3 text-[12px] text-mute">
              Keep these three separate. On screen, tag scenes as <b className="text-green">Verified fact</b>, <b className="text-yellow">Reported</b> or <b className="text-[#8FB4FF]">My analysis</b> in the Script editor — the badge is rendered on the reel.
            </p>
          )}
        </section>
      ))}

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="label">Images & attachments</div>
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => void attach(e.target.files)} />
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Paperclip size={14} /> Attach files
          </button>
        </div>
        {project.attachments.length ? (
          <div className="grid grid-cols-5 gap-2.5">
            {project.attachments.map((a) => (
              <div key={a.id} className="group relative aspect-square overflow-hidden rounded-md border border-line bg-surface2">
                <Thumb assetId={a.assetId} kind={a.kind} className="h-full w-full" />
                <div className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-2 py-1 text-[10.5px]">{a.name}</div>
                <button className="absolute right-1 top-1 hidden rounded bg-black/70 p-1 text-red group-hover:block" onClick={() => update(project.id, { attachments: project.attachments.filter((x) => x.id !== a.id) })}>
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[12.5px] text-mute">
            <FileText size={14} /> Screenshots, product images, PDFs — stored locally in IndexedDB.
          </div>
        )}
      </section>
    </>
  );
}
