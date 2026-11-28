import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { SERIES } from '@/data/series';
import { useStore } from '@/store/useStore';
import { openNewProject } from '@/components/NewProject';
import { Empty } from '@/components/ui';
import { ProjectRow, SeriesCard, seriesStats } from './common';
import { Logo } from '@/components/Shell';

export default function Dashboard() {
  const projects = useStore((s) => s.projects);
  const recent = projects.slice(0, 5);
  const published = projects.reduce((a, p) => a + p.reels.filter((r) => r.status === 'Published').length, 0);
  const active = projects.filter((p) => !['Idea', 'Published', 'Archived'].includes(p.status)).length;

  return (
    <div className="mx-auto max-w-[1280px] px-10 py-10">
      <header className="mb-10 flex items-end justify-between gap-6 border-b border-line pb-8">
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="h-[3px] w-10 bg-yellow" />
            <span className="label">Content operating system</span>
          </div>
          <Logo size="lg" />
          <p className="mt-4 text-lg text-mute">The business behind the business.</p>
        </div>
        <div className="flex flex-col items-end gap-5">
          <div className="flex gap-8">
            {[
              ['Projects', projects.length],
              ['Active', active],
              ['Reels published', published],
            ].map(([k, v]) => (
              <div key={k as string} className="text-right">
                <div className="h-display text-3xl font-extrabold leading-none">{v}</div>
                <div className="mt-1.5 text-[10.5px] uppercase tracking-wider text-mute">{k}</div>
              </div>
            ))}
          </div>
          <button className="btn-primary" onClick={() => openNewProject()}>
            <Plus size={15} /> New Project
          </button>
        </div>
      </header>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="h-display text-xl font-extrabold">Content Series</h2>
          <span className="text-xs text-mute">Six formats · one production system</span>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SERIES.map((s) => (
            <SeriesCard key={s.id} def={s} stats={seriesStats(projects, s.id)} onCreate={() => openNewProject(s.id)} />
          ))}
        </div>
      </section>

      <section className="mt-12">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="h-display text-xl font-extrabold">Recently updated</h2>
          <Link to="/projects" className="text-xs text-mute hover:text-ink">
            All projects →
          </Link>
        </div>
        {recent.length ? (
          <div className="flex flex-col gap-2">
            {recent.map((p) => (
              <ProjectRow key={p.id} p={p} />
            ))}
          </div>
        ) : (
          <Empty title="No projects yet">Pick a series above and hit Create New. Nothing is pre-filled with invented research or numbers — everything starts blank.</Empty>
        )}
      </section>
    </div>
  );
}
