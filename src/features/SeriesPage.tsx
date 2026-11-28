import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { getSeries, SERIES_MAP } from '@/data/series';
import { useStore } from '@/store/useStore';
import { openNewProject } from '@/components/NewProject';
import { Empty, PageHeader } from '@/components/ui';
import { ProjectRow, seriesStats } from './common';
import { ProjectFilters, applyFilters, defaultFilters } from './ProjectList';
import type { SeriesId } from '@/types';

export default function SeriesPage() {
  const { id } = useParams();
  const projects = useStore((s) => s.projects);
  const [filters, setFilters] = useState(defaultFilters);
  const def = id && id in SERIES_MAP ? getSeries(id as SeriesId) : undefined;
  const mine = useMemo(() => projects.filter((p) => p.series === id), [projects, id]);
  const list = useMemo(() => applyFilters(mine, filters), [mine, filters]);
  if (!def) return <Navigate to="/" replace />;
  const st = seriesStats(projects, def.id);

  return (
    <div className="mx-auto max-w-[1100px] px-10 py-10">
      <PageHeader eyebrow={`Series ${def.letter}`} title={def.name} accent={def.accent}>
        <button className="btn-primary" onClick={() => openNewProject(def.id)}>
          <Plus size={15} /> New {def.workspace === 'supplier' ? 'supplier project' : 'project'}
        </button>
      </PageHeader>

      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-[1.3fr_1fr]">
        <div className="card p-5" style={{ borderLeft: `4px solid ${def.accent}` }}>
          <div className="label mb-2">Purpose</div>
          <p className="text-[15px]">{def.purpose}</p>
          <div className="label mb-2 mt-4">Tone</div>
          <p className="text-[13px] text-mute">{def.tone}</p>
          <div className="label mb-2 mt-4">Story structure</div>
          <ol className="grid grid-cols-1 gap-x-6 gap-y-1 text-[12.5px] text-mute md:grid-cols-2">
            {def.beats.map((b, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono text-[11px]" style={{ color: def.accent }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                {b.title}
              </li>
            ))}
          </ol>
        </div>
        <div className="card p-5">
          <div className="label mb-3">Visual templates</div>
          <div className="flex flex-wrap gap-1.5">
            {def.visualTemplates.map((t) => (
              <span key={t.id} className="chip !text-ink">
                {t.label}
              </span>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
            {[
              ['Projects', st.projects],
              ['In progress', st.inProgress],
              ['Completed reels', st.completed],
            ].map(([k, v]) => (
              <div key={k as string}>
                <div className="h-display text-2xl font-extrabold leading-none">{v}</div>
                <div className="mt-1 text-[10.5px] uppercase tracking-wider text-mute">{k}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ProjectFilters filters={filters} setFilters={setFilters} hideSeries />
      <div className="mt-4 flex flex-col gap-2">
        {list.map((p) => (
          <ProjectRow key={p.id} p={p} />
        ))}
        {!list.length && (
          <Empty title={mine.length ? 'No projects match' : `No ${def.name} projects yet`}>
            {mine.length ? 'Try clearing the filters.' : 'Create one and the series template loads automatically.'}{' '}
            {!mine.length && (
              <Link to="/" className="hidden" />
            )}
          </Empty>
        )}
      </div>
    </div>
  );
}
