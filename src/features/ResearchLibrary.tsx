import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, Empty } from '@/components/ui';
import { useStore } from '@/store/useStore';
import { RESEARCH_CATEGORIES } from '@/types';
import { SERIES_MAP } from '@/data/series';
import { KIND_LABEL } from './ResearchDesk';
import { Thumb } from '@/components/AssetPicker';
import { EvidenceBadge } from './TemplateFields';

export default function ResearchLibrary() {
  const projects = useStore((s) => s.projects);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const rows = useMemo(
    () =>
      projects
        .flatMap((p) => p.research.map((r) => ({ p, r })))
        .filter(({ r }) => (cat === 'all' || r.category === cat) && (!q || (r.title + r.content + (r.url ?? '') + (r.value ?? '')).toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => b.r.createdAt - a.r.createdAt),
    [projects, q, cat],
  );
  const total = projects.reduce((a, p) => a + p.research.length, 0);
  return (
    <div className="mx-auto max-w-[1100px] px-10 py-10">
      <PageHeader eyebrow={`${total} items across ${projects.length} projects`} title="Research Library" />
      <div className="mb-5 flex gap-2">
        <input className="input" placeholder="Search all research — notes, URLs, assumptions…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-48" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="all">All areas</option>
          {RESEARCH_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      {rows.length === 0 ? (
        <Empty title="No research found">{total ? 'No items match.' : 'Research you add inside any project appears here, searchable across everything.'}</Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map(({ p, r }) => (
            <Link key={r.id} to={`/project/${p.id}`} className="card flex gap-3 p-3.5 transition-colors hover:border-mute/50">
              <span className="w-1 flex-none" style={{ background: SERIES_MAP[p.series].accent }} />
              {r.assetId && r.kind !== 'pdf' && <Thumb assetId={r.assetId} kind="image" className="h-14 w-14 flex-none rounded border border-line" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[10.5px] uppercase tracking-wider text-mute">
                  {KIND_LABEL[r.kind]} · {r.category} · <span className="normal-case tracking-normal">{p.title}</span>
                  {r.evidence && <EvidenceBadge kind={r.evidence} />}
                </div>
                <div className="text-[13.5px] font-semibold">{r.title || r.fileName || 'Untitled'}</div>
                {r.value && <div className="font-mono text-sm text-yellow">{r.value} <span className="text-mute">{r.unit}</span></div>}
                {r.content && <p className="line-clamp-2 text-[12.5px] text-mute">{r.content}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
