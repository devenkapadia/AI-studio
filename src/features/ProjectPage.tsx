import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Clapperboard, Copy, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useProject, useStore } from '@/store/useStore';
import { getSeries } from '@/data/series';
import { Empty, Field, Modal, StatusBadge, StatusSelect, Tabs, TagInput } from '@/components/ui';
import { fmtDate, fmtDuration } from '@/lib/format';
import { totalDuration } from '@/lib/scenes';
import ResearchDesk from './ResearchDesk';
import SupplierWorkspace from './SupplierWorkspace';
import ScriptEditor from './ScriptEditor';
import TemplateFields from './TemplateFields';
import type { Project, Reel } from '@/types';

type Tab = 'overview' | 'reels' | 'script' | 'research' | 'suppliers';

export default function ProjectPage() {
  const { pid } = useParams();
  const project = useProject(pid);
  const [tab, setTab] = useState<Tab>('overview');
  const [reelId, setReelId] = useState<string | undefined>();
  const update = useStore((s) => s.updateProject);
  const setStatus = useStore((s) => s.setStatus);
  const duplicate = useStore((s) => s.duplicateProject);
  const del = useStore((s) => s.deleteProject);
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);

  if (!project) return <Navigate to="/" replace />;
  const def = getSeries(project.series);
  const isSupplier = def.workspace === 'supplier';
  const activeReel = project.reels.find((r) => r.id === reelId) ?? project.reels[0];

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'overview', label: isSupplier ? 'Brief' : 'Template' },
    ...(isSupplier ? [{ id: 'suppliers' as Tab, label: 'Supplier Workspace', count: project.suppliers.length }] : []),
    { id: 'reels', label: 'Reels / Parts', count: project.reels.length },
    { id: 'script', label: 'Script' },
    { id: 'research', label: 'Research Desk', count: project.research.length },
  ];

  const openScript = (id: string) => {
    setReelId(id);
    setTab('script');
  };

  return (
    <div className="mx-auto max-w-[1200px] px-10 py-8">
      <div className="mb-1 flex items-center gap-2 text-xs text-mute">
        <Link to="/" className="hover:text-ink">Dashboard</Link>/
        <Link to={`/series/${def.id}`} className="hover:text-ink" style={{ color: def.accent }}>
          {def.name}
        </Link>
      </div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <input
            className="h-display w-full bg-transparent text-3xl font-extrabold tracking-tight outline-none placeholder:text-mute/40 focus:text-yellow"
            value={project.title}
            onChange={(e) => update(project.id, { title: e.target.value })}
            placeholder="Project title"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px] text-mute">
            <StatusBadge status={project.status} />
            <span>Updated {fmtDate(project.updatedAt)}</span>
            <span>
              {project.reels.length} {project.reels.length === 1 ? 'reel' : 'reels'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusSelect value={project.status} onChange={(s) => setStatus(project.id, s)} />
          {!isSupplier && activeReel && (
            <Link className="btn-primary" to={`/project/${project.id}/reel/${activeReel.id}/studio`}>
              <Clapperboard size={15} /> Studio
            </Link>
          )}
          <button
            className="btn"
            title="Duplicate project"
            onClick={() => {
              const c = duplicate(project.id);
              if (c) navigate(`/project/${c.id}`);
            }}
          >
            <Copy size={14} />
          </button>
          <button className="btn !text-red" title="Delete project" onClick={() => setConfirm(true)}>
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <Tabs tabs={tabs} value={tab} onChange={setTab} accent={def.accent} />

      <div className="pt-6">
        {tab === 'overview' && <Overview project={project} />}
        {tab === 'suppliers' && <SupplierWorkspace project={project} onConvert={openScript} />}
        {tab === 'reels' && <ReelsTab project={project} onOpenScript={openScript} />}
        {tab === 'script' && activeReel && <ScriptEditor project={project} reel={activeReel} onSelectReel={setReelId} />}
        {tab === 'script' && !activeReel && <Empty title="No reels yet">Add a reel in the Reels / Parts tab first.</Empty>}
        {tab === 'research' && <ResearchDesk project={project} />}
      </div>

      {confirm && (
        <Modal
          title="Delete project?"
          onClose={() => setConfirm(false)}
          footer={
            <>
              <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
              <button
                className="btn-primary !border-red !bg-red"
                onClick={() => {
                  del(project.id);
                  navigate('/');
                }}
              >
                Delete permanently
              </button>
            </>
          }
        >
          <p className="text-sm text-mute">
            “{project.title}” and all of its reels, research and suppliers will be removed from this browser. Export a backup first if you might need it.
          </p>
        </Modal>
      )}
    </div>
  );
}

/* ----------------------------- overview ---------------------------- */

function Overview({ project }: { project: Project }) {
  const update = useStore((s) => s.updateProject);
  const def = getSeries(project.series);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-6">
        <section className="card p-5">
          <div className="label mb-4">Project basics</div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Business name">
              <input className="input" value={project.businessName} onChange={(e) => update(project.id, { businessName: e.target.value })} />
            </Field>
            <Field label="Country or location">
              <input className="input" value={project.location} onChange={(e) => update(project.id, { location: e.target.value })} />
            </Field>
            <Field label="Category">
              <input className="input" value={project.category} onChange={(e) => update(project.id, { category: e.target.value })} />
            </Field>
            <Field label="Content series">
              <select className="input" value={project.series} onChange={(e) => update(project.id, { series: e.target.value as Project['series'] })}>
                {(['reality-check', 'found-abroad', 'supplier', 'autopsy', 'bengaluru', 'boring'] as const).map((id) => (
                  <option key={id} value={id}>
                    {getSeries(id).name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tags" className="col-span-2">
              <TagInput tags={project.tags} onChange={(tags) => update(project.id, { tags })} />
            </Field>
          </div>
        </section>
        <TemplateFields project={project} />
        <section className="card p-5">
          <div className="label mb-3">Research notes (quick scratchpad)</div>
          <textarea className="input" rows={6} value={project.researchNotes} onChange={(e) => update(project.id, { researchNotes: e.target.value })} placeholder="Loose notes. Structured evidence goes in the Research Desk tab." />
        </section>
      </div>
      <aside className="flex flex-col gap-4">
        <div className="card p-4" style={{ borderTop: `3px solid ${def.accent}` }}>
          <div className="label mb-2">Story structure</div>
          <ol className="flex flex-col gap-1.5 text-[12.5px]">
            {def.beats.map((b, i) => (
              <li key={i} className="flex gap-2">
                <span className="w-5 font-mono text-[11px] text-mute">{i + 1}</span>
                <span>{b.title}</span>
              </li>
            ))}
          </ol>
          <div className="label mb-1 mt-4">Tone</div>
          <div className="text-[12.5px] text-mute">{def.tone}</div>
        </div>
      </aside>
    </div>
  );
}

/* ------------------------------ reels ------------------------------ */

function ReelsTab({ project, onOpenScript }: { project: Project; onOpenScript: (id: string) => void }) {
  const addReel = useStore((s) => s.addReel);
  const updateReel = useStore((s) => s.updateReel);
  const deleteReel = useStore((s) => s.deleteReel);
  const duplicateReel = useStore((s) => s.duplicateReel);
  const def = getSeries(project.series);
  const isSupplier = def.workspace === 'supplier';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-mute">All reels below belong to the same parent business project and share its research.</p>
        <button className="btn" onClick={() => addReel(project.id)}>
          <Plus size={14} /> Add reel / part
        </button>
      </div>
      {project.reels.map((r) => (
        <ReelCard key={r.id} project={project} reel={r} isSupplier={isSupplier} onOpenScript={() => onOpenScript(r.id)} onUpdate={(p) => updateReel(project.id, r.id, p)} onDelete={() => deleteReel(project.id, r.id)} onDuplicate={() => duplicateReel(project.id, r.id)} />
      ))}
      {!project.reels.length && <Empty title="No reels yet">Add Part 1 to start scripting.</Empty>}
    </div>
  );
}

function ReelCard({ project, reel, isSupplier, onOpenScript, onUpdate, onDelete, onDuplicate }: { project: Project; reel: Reel; isSupplier: boolean; onOpenScript: () => void; onUpdate: (p: Partial<Reel>) => void; onDelete: () => void; onDuplicate: () => void }) {
  const [open, setOpen] = useState(false);
  const def = getSeries(project.series);
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="h-display flex h-12 w-12 flex-none items-center justify-center text-lg font-black" style={{ background: def.accent, color: '#101114' }}>
          P{reel.part}
        </div>
        <div className="min-w-[200px] flex-1">
          <input className="w-full bg-transparent text-[15px] font-semibold outline-none focus:text-yellow" value={reel.title} onChange={(e) => onUpdate({ title: e.target.value })} />
          <div className="text-[11.5px] text-mute">
            {reel.scenes.length} scenes · {fmtDuration(totalDuration(reel.scenes))}
            {reel.scenes.length === 0 ? ' · empty' : ''}
          </div>
        </div>
        <StatusSelect value={reel.status} onChange={(status) => onUpdate({ status, ...(status === 'Published' && !reel.publishedAt ? { publishedAt: new Date().toISOString().slice(0, 10) } : {}) })} />
        <button className="btn" onClick={onOpenScript}>Script</button>
        {!isSupplier && (
          <Link to={`/project/${project.id}/reel/${reel.id}/studio`} className="btn-primary">
            <Clapperboard size={14} /> Studio
          </Link>
        )}
        <button className="btn-ghost" onClick={() => setOpen((o) => !o)}>{open ? 'Less' : 'Details'}</button>
        <button className="btn-ghost" title="Duplicate reel" onClick={onDuplicate}><Copy size={14} /></button>
        <button className="btn-ghost !text-red" title="Delete reel" onClick={onDelete}><Trash2 size={14} /></button>
      </div>
      {open && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-line pt-4 md:grid-cols-3">
          <Field label="Reel number / part">
            <input type="number" className="input" value={reel.part} onChange={(e) => onUpdate({ part: Number(e.target.value) || 1 })} />
          </Field>
          <Field label="Publishing date">
            <input type="date" className="input" value={reel.publishedAt ?? ''} onChange={(e) => onUpdate({ publishedAt: e.target.value })} />
          </Field>
          <Field label="Instagram post URL">
            <div className="flex gap-2">
              <input className="input" value={reel.instagramUrl ?? ''} onChange={(e) => onUpdate({ instagramUrl: e.target.value })} placeholder="https://instagram.com/reel/…" />
              {reel.instagramUrl && (
                <a className="btn" href={reel.instagramUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /></a>
              )}
            </div>
          </Field>
          <Field label="Caption" className="md:col-span-3">
            <textarea className="input" rows={4} value={reel.caption} onChange={(e) => onUpdate({ caption: e.target.value })} placeholder="Instagram caption…" />
          </Field>
          <ReelSources reel={reel} onUpdate={onUpdate} />
        </div>
      )}
    </div>
  );
}

function ReelSources({ reel, onUpdate }: { reel: Reel; onUpdate: (p: Partial<Reel>) => void }) {
  return (
    <div className="md:col-span-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="label">Relevant sources for this reel</span>
        <button className="btn-ghost" onClick={() => onUpdate({ sources: [...reel.sources, { id: crypto.randomUUID(), title: '', url: '', note: '' }] })}>
          <Plus size={13} /> Add
        </button>
      </div>
      <div className="flex flex-col gap-2">
        {reel.sources.map((s) => (
          <div key={s.id} className="grid grid-cols-[1fr_1.4fr_1fr_auto] gap-2">
            <input className="input" placeholder="Title" value={s.title} onChange={(e) => onUpdate({ sources: reel.sources.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)) })} />
            <input className="input" placeholder="URL" value={s.url} onChange={(e) => onUpdate({ sources: reel.sources.map((x) => (x.id === s.id ? { ...x, url: e.target.value } : x)) })} />
            <input className="input" placeholder="Note" value={s.note} onChange={(e) => onUpdate({ sources: reel.sources.map((x) => (x.id === s.id ? { ...x, note: e.target.value } : x)) })} />
            <button className="btn-ghost !text-red" onClick={() => onUpdate({ sources: reel.sources.filter((x) => x.id !== s.id) })}><Trash2 size={13} /></button>
          </div>
        ))}
        {!reel.sources.length && <div className="text-xs text-mute">No sources yet. Add the links you will cite in this reel.</div>}
      </div>
    </div>
  );
}
