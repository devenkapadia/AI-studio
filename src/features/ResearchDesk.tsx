import { useMemo, useRef, useState } from 'react';
import { ExternalLink, FileText, Link2, Plus, StickyNote, Trash2, Upload } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { RESEARCH_CATEGORIES, type Evidence, type Project, type ResearchCategory, type ResearchItem, type ResearchKind } from '@/types';
import { Field, Modal } from '@/components/ui';
import { Thumb } from '@/components/AssetPicker';
import { saveUpload, filesFromClipboard } from '@/lib/assets';
import { uid } from '@/lib/ids';
import { EvidenceBadge } from './TemplateFields';
import { useAssetUrl } from '@/lib/assets';

export const KIND_LABEL: Record<ResearchKind, string> = {
  note: 'Text note',
  url: 'Website URL',
  article: 'Article URL',
  screenshot: 'Screenshot',
  image: 'Image',
  pdf: 'PDF',
  quotation: 'Supplier quotation',
  assumption: 'Financial assumption',
  competitor: 'Competitor info',
};

const KIND_DEFAULT_CAT: Partial<Record<ResearchKind, ResearchCategory>> = {
  quotation: 'Sourcing',
  assumption: 'Financials',
  competitor: 'Competitors',
};

const isFile = (k: ResearchKind) => k === 'screenshot' || k === 'image' || k === 'pdf';
const isLink = (k: ResearchKind) => k === 'url' || k === 'article';

export default function ResearchDesk({ project }: { project: Project }) {
  return (
    <div>
      <p className="mb-4 max-w-3xl text-sm text-mute">
        Everything here is yours — nothing is auto-generated. Add evidence as you find it, tag it by area, and keep the Research panel open in the Script editor while you write.
      </p>
      <ResearchList project={project} />
    </div>
  );
}

export function ResearchList({ project, compact, onUseSource }: { project: Project; compact?: boolean; onUseSource?: (t: string) => void }) {
  const update = useStore((s) => s.updateProject);
  const [cat, setCat] = useState<ResearchCategory | 'All'>('All');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<ResearchItem | 'new' | null>(null);
  const [presetKind, setPresetKind] = useState<ResearchKind>('note');

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: project.research.length };
    for (const r of project.research) c[r.category] = (c[r.category] ?? 0) + 1;
    return c;
  }, [project.research]);

  const items = project.research
    .filter((r) => (cat === 'All' || r.category === cat) && (!q || (r.title + r.content + (r.url ?? '')).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.createdAt - a.createdAt);

  const save = (item: ResearchItem) => {
    const exists = project.research.some((r) => r.id === item.id);
    update(project.id, { research: exists ? project.research.map((r) => (r.id === item.id ? item : r)) : [item, ...project.research] });
    setEditing(null);
  };
  const remove = (id: string) => update(project.id, { research: project.research.filter((r) => r.id !== id) });

  // paste screenshots straight into the desk
  const onPaste = async (e: React.ClipboardEvent) => {
    const files = filesFromClipboard(e).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    const added: ResearchItem[] = [];
    for (const f of files) {
      const m = await saveUpload(new File([f], f.name === 'image.png' ? `screenshot-${Date.now()}.png` : f.name, { type: f.type }), 'miscellaneous');
      added.push({ id: uid(), category: cat === 'All' ? 'Other' : cat, kind: 'screenshot', title: 'Pasted screenshot', content: '', assetId: m.id, fileName: m.name, createdAt: Date.now() });
    }
    update(project.id, { research: [...added, ...project.research] });
  };

  return (
    <div onPaste={onPaste} tabIndex={-1} className="outline-none">
      <div className={`mb-3 flex flex-wrap gap-1.5 ${compact ? '' : ''}`}>
        {(['All', ...RESEARCH_CATEGORIES] as const).map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${cat === c ? 'border-yellow bg-yellow/10 text-yellow' : 'border-line text-mute hover:text-ink'}`}>
            {c}
            {counts[c] ? <span className="ml-1 opacity-70">{counts[c]}</span> : null}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input !w-auto min-w-[150px] flex-1" placeholder="Search research…" value={q} onChange={(e) => setQ(e.target.value)} />
        {!compact ? (
          (['note', 'url', 'article', 'screenshot', 'pdf', 'quotation', 'assumption', 'competitor'] as ResearchKind[]).map((k) => (
            <button
              key={k}
              className="btn !px-2.5 !py-1.5 !text-xs"
              onClick={() => {
                setPresetKind(k);
                setEditing('new');
              }}
            >
              <Plus size={12} /> {KIND_LABEL[k]}
            </button>
          ))
        ) : (
          <button className="btn" onClick={() => (setPresetKind('note'), setEditing('new'))}>
            <Plus size={13} /> Add
          </button>
        )}
      </div>
      {!compact && <div className="mb-3 text-[11.5px] text-mute">Tip: paste a screenshot from your clipboard anywhere on this page to add it.</div>}

      <div className={compact ? 'flex flex-col gap-2' : 'grid grid-cols-1 gap-3 xl:grid-cols-2'}>
        {items.map((r) => (
          <ResearchCard key={r.id} r={r} compact={compact} onEdit={() => setEditing(r)} onDelete={() => remove(r.id)} onUseSource={onUseSource} />
        ))}
      </div>
      {!items.length && <div className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-mute">{project.research.length ? 'No matches.' : 'No research yet. Add a note, link, screenshot or assumption.'}</div>}

      {editing && <ResearchModal initial={editing === 'new' ? undefined : editing} kind={presetKind} defaultCategory={cat === 'All' ? undefined : cat} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}

function ResearchCard({ r, compact, onEdit, onDelete, onUseSource }: { r: ResearchItem; compact?: boolean; onEdit: () => void; onDelete: () => void; onUseSource?: (t: string) => void }) {
  const src = useAssetUrl(r.assetId);
  const Icon = isLink(r.kind) ? Link2 : isFile(r.kind) ? FileText : StickyNote;
  return (
    <div className="card group p-3.5">
      <div className="flex items-start gap-3">
        {r.assetId && r.kind !== 'pdf' && (
          <button onClick={onEdit} className="flex-none">
            <Thumb assetId={r.assetId} kind="image" className={`${compact ? 'h-14 w-14' : 'h-20 w-20'} rounded border border-line`} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-mute">
            <Icon size={11} />
            <span className="uppercase tracking-wider">{KIND_LABEL[r.kind]}</span>
            <span>·</span>
            <span>{r.category}</span>
            {r.evidence && <EvidenceBadge kind={r.evidence} />}
          </div>
          <button onClick={onEdit} className="block w-full text-left text-[13.5px] font-semibold hover:text-yellow">
            {r.title || r.fileName || 'Untitled'}
          </button>
          {r.value && (
            <div className="mt-1 font-mono text-sm text-yellow">
              {r.value} <span className="text-mute">{r.unit}</span>
            </div>
          )}
          {r.content && <p className={`mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-mute ${compact ? 'line-clamp-3' : 'line-clamp-5'}`}>{r.content}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11.5px]">
            {r.url && (
              <a className="inline-flex items-center gap-1 text-yellow hover:underline" href={r.url} target="_blank" rel="noreferrer">
                <ExternalLink size={11} /> {r.url.replace(/^https?:\/\//, '').slice(0, 38)}
              </a>
            )}
            {r.kind === 'pdf' && src && (
              <a className="inline-flex items-center gap-1 text-yellow hover:underline" href={src} target="_blank" rel="noreferrer">
                <ExternalLink size={11} /> Open PDF
              </a>
            )}
            {onUseSource && (
              <button className="text-mute hover:text-ink" onClick={() => onUseSource(r.title || r.url || '')}>
                Use as source ↗
              </button>
            )}
            <button className="ml-auto text-mute opacity-0 hover:text-red group-hover:opacity-100" onClick={onDelete} aria-label="Delete">
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResearchModal({ initial, kind: presetKind, defaultCategory, onClose, onSave }: { initial?: ResearchItem; kind: ResearchKind; defaultCategory?: ResearchCategory; onClose: () => void; onSave: (r: ResearchItem) => void }) {
  const [kind, setKind] = useState<ResearchKind>(initial?.kind ?? presetKind);
  const [category, setCategory] = useState<ResearchCategory>(initial?.category ?? defaultCategory ?? KIND_DEFAULT_CAT[presetKind] ?? 'Other');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [content, setContent] = useState(initial?.content ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [value, setValue] = useState(initial?.value ?? '');
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [evidence, setEvidence] = useState<Evidence | ''>(initial?.evidence ?? '');
  const [assetId, setAssetId] = useState(initial?.assetId);
  const [fileName, setFileName] = useState(initial?.fileName);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    setBusy(true);
    const m = await saveUpload(f);
    setAssetId(m.id);
    setFileName(m.name);
    if (!title) setTitle(m.name);
    setBusy(false);
  };

  const submit = () =>
    onSave({
      id: initial?.id ?? uid(),
      category,
      kind,
      title: title.trim(),
      content,
      url: isLink(kind) || kind === 'competitor' || kind === 'quotation' || kind === 'assumption' ? url.trim() || undefined : undefined,
      assetId,
      fileName,
      value: kind === 'assumption' || kind === 'quotation' ? value || undefined : undefined,
      unit: kind === 'assumption' || kind === 'quotation' ? unit || undefined : undefined,
      evidence: evidence || undefined,
      createdAt: initial?.createdAt ?? Date.now(),
    });

  const canSave = title.trim() || content.trim() || url.trim() || assetId;

  return (
    <Modal
      title={initial ? 'Edit research item' : `Add ${KIND_LABEL[kind].toLowerCase()}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!canSave} onClick={submit}>
            Save
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Type">
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as ResearchKind)}>
            {(Object.keys(KIND_LABEL) as ResearchKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Area">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value as ResearchCategory)}>
            {RESEARCH_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Title" className="col-span-2">
          <input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        {(isLink(kind) || kind === 'competitor' || kind === 'quotation' || kind === 'assumption') && (
          <Field label={isLink(kind) ? 'URL' : 'Source URL (optional)'} className="col-span-2">
            <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
          </Field>
        )}
        {(kind === 'assumption' || kind === 'quotation') && (
          <>
            <Field label="Value">
              <input className="input" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. ₹75" />
            </Field>
            <Field label="Unit / basis">
              <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="per unit, per month…" />
            </Field>
          </>
        )}
        {(isFile(kind) || kind === 'quotation') && (
          <div className="col-span-2">
            <span className="label mb-1.5 block">{kind === 'pdf' ? 'PDF file' : 'File'}</span>
            <input ref={fileRef} type="file" accept={kind === 'pdf' ? 'application/pdf' : kind === 'quotation' ? 'image/*,application/pdf' : 'image/*'} className="hidden" onChange={(e) => void upload(e.target.files)} />
            <div className="flex items-center gap-3">
              {assetId && kind !== 'pdf' && <Thumb assetId={assetId} kind="image" className="h-16 w-16 rounded border border-line" />}
              <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
                <Upload size={14} /> {busy ? 'Saving…' : assetId ? 'Replace file' : 'Choose file'}
              </button>
              {fileName && <span className="truncate text-xs text-mute">{fileName}</span>}
            </div>
          </div>
        )}
        <Field label={kind === 'note' ? 'Note' : 'Notes'} className="col-span-2">
          <textarea className="input" rows={5} value={content} onChange={(e) => setContent(e.target.value)} />
        </Field>
        <Field label="Evidence class (optional)" className="col-span-2">
          <select className="input" value={evidence} onChange={(e) => setEvidence(e.target.value as Evidence | '')}>
            <option value="">Unspecified</option>
            <option value="verified">Verified fact</option>
            <option value="reported">Reported</option>
            <option value="analysis">My analysis</option>
          </select>
        </Field>
      </div>
    </Modal>
  );
}
