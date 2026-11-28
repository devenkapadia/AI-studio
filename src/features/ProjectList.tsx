import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { SERIES } from '@/data/series';
import { useStore } from '@/store/useStore';
import { Empty, PageHeader } from '@/components/ui';
import { STATUSES, type Project, type Status, type SeriesId } from '@/types';
import { ProjectRow } from './common';

export interface Filters {
  q: string;
  series: SeriesId | 'all';
  status: Status | 'all';
  tag: string;
  sort: 'updated' | 'created' | 'title';
}
export const defaultFilters: Filters = { q: '', series: 'all', status: 'all', tag: 'all', sort: 'updated' };

export function applyFilters(list: Project[], f: Filters): Project[] {
  const q = f.q.trim().toLowerCase();
  const out = list.filter((p) => {
    if (f.series !== 'all' && p.series !== f.series) return false;
    if (f.status !== 'all' && p.status !== f.status) return false;
    if (f.tag !== 'all' && !p.tags.includes(f.tag)) return false;
    if (!q) return true;
    const hay = [p.title, p.businessName, p.location, p.category, p.tags.join(' '), p.researchNotes, ...p.reels.map((r) => r.title + ' ' + r.scenes.map((s) => s.spoken).join(' '))].join(' ').toLowerCase();
    return hay.includes(q);
  });
  return out.sort((a, b) => (f.sort === 'title' ? a.title.localeCompare(b.title) : f.sort === 'created' ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
}

export function ProjectFilters({ filters, setFilters, hideSeries }: { filters: Filters; setFilters: (f: Filters) => void; hideSeries?: boolean }) {
  const projects = useStore((s) => s.projects);
  const tags = useMemo(() => Array.from(new Set(projects.flatMap((p) => p.tags))).sort(), [projects]);
  const set = (patch: Partial<Filters>) => setFilters({ ...filters, ...patch });
  return (
    <div className="flex flex-wrap gap-2">
      <div className="relative min-w-[220px] flex-1">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
        <input className="input !pl-8" placeholder="Search titles, notes, scripts…" value={filters.q} onChange={(e) => set({ q: e.target.value })} />
      </div>
      {!hideSeries && (
        <select className="input !w-48" value={filters.series} onChange={(e) => set({ series: e.target.value as Filters['series'] })}>
          <option value="all">All series</option>
          {SERIES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
      <select className="input !w-44" value={filters.status} onChange={(e) => set({ status: e.target.value as Filters['status'] })}>
        <option value="all">Any status</option>
        {STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <select className="input !w-36" value={filters.tag} onChange={(e) => set({ tag: e.target.value })}>
        <option value="all">Any tag</option>
        {tags.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
      <select className="input !w-40" value={filters.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })}>
        <option value="updated">Recently updated</option>
        <option value="created">Recently created</option>
        <option value="title">Title A–Z</option>
      </select>
    </div>
  );
}

export default function ProjectList({ mode }: { mode: 'all' | 'drafts' | 'published' }) {
  const projects = useStore((s) => s.projects);
  const [filters, setFilters] = useState(defaultFilters);
  const base = useMemo(() => {
    if (mode === 'drafts') return projects.filter((p) => !['Published', 'Archived'].includes(p.status));
    if (mode === 'published') return projects.filter((p) => p.status === 'Published' || p.reels.some((r) => r.status === 'Published'));
    return projects;
  }, [projects, mode]);
  const list = useMemo(() => applyFilters(base, filters), [base, filters]);
  const title = mode === 'all' ? 'All Projects' : mode === 'drafts' ? 'Drafts' : 'Published Content';
  const sub = mode === 'drafts' ? 'Everything not yet published or archived.' : mode === 'published' ? 'Projects with at least one published reel.' : undefined;

  return (
    <div className="mx-auto max-w-[1100px] px-10 py-10">
      <PageHeader eyebrow={sub} title={title} />
      <ProjectFilters filters={filters} setFilters={setFilters} />
      <div className="mt-4 flex flex-col gap-2">
        {list.map((p) => (
          <ProjectRow key={p.id} p={p} />
        ))}
        {mode === 'published' && list.length > 0 && <PublishedReels />}
        {!list.length && <Empty title="Nothing here">{base.length ? 'No projects match these filters.' : 'No projects in this view yet.'}</Empty>}
      </div>
    </div>
  );
}

function PublishedReels() {
  const projects = useStore((s) => s.projects);
  const rows = projects.flatMap((p) => p.reels.filter((r) => r.status === 'Published').map((r) => ({ p, r })));
  if (!rows.length) return null;
  return (
    <div className="mt-8">
      <h2 className="h-display mb-3 text-lg font-extrabold">Published reels</h2>
      <div className="card divide-y divide-line">
        {rows.map(({ p, r }) => (
          <div key={r.id} className="flex items-center gap-4 px-4 py-3 text-sm">
            <span className="w-12 font-mono text-xs text-mute">P{r.part}</span>
            <span className="flex-1 truncate">
              {p.title} — {r.title}
            </span>
            <span className="text-xs text-mute">{r.publishedAt}</span>
            {r.instagramUrl && (
              <a className="text-xs text-yellow hover:underline" href={r.instagramUrl} target="_blank" rel="noreferrer">
                Instagram ↗
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
