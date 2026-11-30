import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BookOpen, Clapperboard, FileEdit, FolderKanban, Images, LayoutDashboard, LayoutGrid, Megaphone, Plus, Settings as SettingsIcon } from 'lucide-react';
import { SERIES } from '@/data/series';
import { useStore } from '@/store/useStore';
import { SavedIndicator } from './ui';
import { useNewProject } from './NewProject';

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'All Projects', icon: FolderKanban },
  { to: '/research', label: 'Research Library', icon: BookOpen },
  { to: '/assets', label: 'Asset Library', icon: Images },
  { to: '/layouts', label: 'Layout Gallery', icon: LayoutGrid },
  { to: '/intro', label: 'Intro Studio', icon: Clapperboard },
  { to: '/drafts', label: 'Drafts', icon: FileEdit },
  { to: '/published', label: 'Published Content', icon: Megaphone },
];

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <div className="h-display leading-none" style={{ fontStretch: '100%' }}>
      <div className={`${size === 'lg' ? 'text-[44px]' : 'text-[19px]'} font-black tracking-tight`}>
        BUSINESS
        <br />
        UNFILTERED<span className="text-yellow">.</span>
      </div>
    </div>
  );
}

export default function Shell() {
  const init = useStore((s) => s.init);
  const saving = useStore((s) => s.saving);
  const last = useStore((s) => s.lastSaved);
  const ready = useStore((s) => s.ready);
  const { open, modal } = useNewProject();
  const navigate = useNavigate();

  useEffect(() => {
    void init();
  }, [init]);

  return (
    <div className="flex h-full">
      <aside className="flex w-[244px] flex-none flex-col border-r border-line bg-[#0c0d10] px-4 py-5">
        <button onClick={() => navigate('/')} className="mb-6 px-1 text-left">
          <Logo />
          <div className="mt-2 text-[11px] text-mute">The business behind the business.</div>
        </button>
        <button className="btn-primary mb-5 w-full" onClick={() => open()}>
          <Plus size={15} /> New Project
        </button>
        <nav className="flex flex-col gap-0.5">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors ${isActive ? 'bg-surface2 text-ink' : 'text-mute hover:bg-surface hover:text-ink'}`}
            >
              <n.icon size={15} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="label mb-2 mt-6 px-2.5">Series</div>
        <nav className="flex flex-col gap-0.5">
          {SERIES.map((s) => (
            <NavLink
              key={s.id}
              to={`/series/${s.id}`}
              className={({ isActive }) => `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors ${isActive ? 'bg-surface2 text-ink' : 'text-mute hover:bg-surface hover:text-ink'}`}
            >
              <span className="h-2 w-2 flex-none" style={{ background: s.accent }} />
              <span className="truncate">{s.name}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between px-1 pt-5">
          <SavedIndicator saving={saving} last={last} />
          <NavLink to="/settings" className="btn-ghost !p-1.5" title="Settings & backup">
            <SettingsIcon size={15} />
          </NavLink>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto">{ready ? <Outlet /> : <div className="p-10 text-mute">Loading workspace…</div>}</main>
      {modal}
    </div>
  );
}
