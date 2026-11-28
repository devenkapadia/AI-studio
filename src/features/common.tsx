import { Link } from 'react-router-dom';
import { ArrowUpRight, Plus } from 'lucide-react';
import type { Project, SeriesId } from '@/types';
import { IN_PROGRESS } from '@/types';
import { SERIES, type SeriesDef } from '@/data/series';
import { StatusBadge } from '@/components/ui';
import { fmtDate } from '@/lib/format';
import { Backdrop } from '@/engine/Backdrop';

export function seriesStats(projects: Project[], id: SeriesId) {
  const ps = projects.filter((p) => p.series === id && p.status !== 'Archived');
  const reels = ps.flatMap((p) => p.reels);
  return {
    projects: ps.length,
    inProgress: ps.filter((p) => IN_PROGRESS.includes(p.status)).length,
    completed: reels.filter((r) => r.status === 'Published').length,
  };
}

export function SeriesCard({ def, stats, onCreate }: { def: SeriesDef; stats: { projects: number; inProgress: number; completed: number }; onCreate: () => void }) {
  return (
    <div className="group card relative overflow-hidden transition-colors hover:border-mute/40" style={{ minHeight: 252 }}>
      <div className="pointer-events-none absolute inset-0 opacity-70">
        <Backdrop pattern={def.pattern} accent={def.accent} dim={0.8} />
      </div>
      <div className="absolute left-0 top-0 h-full w-1" style={{ background: def.accent }} />
      <Link to={`/series/${def.id}`} className="absolute inset-0 z-10" aria-label={`Open ${def.name}`} />
      <div className="relative flex h-full flex-col p-5">
        <div className="flex items-start justify-between">
          <span className="h-display text-[44px] font-black leading-none" style={{ color: def.accent }}>
            {def.letter}
          </span>
          <ArrowUpRight size={18} className="text-mute transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
        </div>
        <h3 className="h-display mt-3 text-[19px] font-extrabold uppercase leading-tight tracking-tight">{def.short}</h3>
        <p className="mt-1.5 text-[13px] leading-snug text-mute">{def.description}</p>
        <div className="mt-auto grid grid-cols-3 gap-2 pt-5">
          {[
            ['Projects', stats.projects],
            ['In progress', stats.inProgress],
            ['Completed', stats.completed],
          ].map(([k, v]) => (
            <div key={k as string}>
              <div className="h-display text-2xl font-extrabold leading-none">{v}</div>
              <div className="mt-1 text-[10.5px] uppercase tracking-wider text-mute">{k}{k === 'Completed' ? ' reels' : ''}</div>
            </div>
          ))}
        </div>
        <button
          className="btn relative z-20 mt-4 w-full"
          onClick={(e) => {
            e.preventDefault();
            onCreate();
          }}
        >
          <Plus size={14} /> Create New
        </button>
      </div>
    </div>
  );
}

export function ProjectRow({ p }: { p: Project }) {
  const def = SERIES.find((s) => s.id === p.series)!;
  const published = p.reels.filter((r) => r.status === 'Published').length;
  return (
    <Link to={`/project/${p.id}`} className="flex items-center gap-4 rounded-md border border-line bg-surface px-4 py-3 transition-colors hover:border-mute/50">
      <span className="h-8 w-1 flex-none" style={{ background: def.accent }} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-semibold">{p.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-mute">
          <span>{def.name}</span>
          {p.location && <span>{p.location}</span>}
          {p.category && <span>{p.category}</span>}
          <span>
            {p.reels.length} {p.reels.length === 1 ? 'reel' : 'reels'}
            {published ? ` · ${published} published` : ''}
          </span>
          {p.tags.slice(0, 3).map((t) => (
            <span key={t} className="chip !py-0">
              {t}
            </span>
          ))}
        </div>
      </div>
      <span className="hidden text-[11.5px] text-mute md:block">{fmtDate(p.updatedAt)}</span>
      <StatusBadge status={p.status} />
    </Link>
  );
}
