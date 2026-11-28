import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { Check } from 'lucide-react';
import { Field, Modal } from './ui';
import { SERIES } from '@/data/series';
import { useStore } from '@/store/useStore';
import type { SeriesId } from '@/types';

interface UI {
  isOpen: boolean;
  series?: SeriesId;
  open: (s?: SeriesId) => void;
  close: () => void;
}
const useUI = create<UI>((set) => ({
  isOpen: false,
  open: (series) => set({ isOpen: true, series }),
  close: () => set({ isOpen: false }),
}));

export function openNewProject(series?: SeriesId) {
  useUI.getState().open(series);
}

export function useNewProject() {
  const { isOpen, open } = useUI();
  return { open, modal: isOpen ? <NewProjectModal /> : null };
}

function NewProjectModal() {
  const { series: preset, close } = useUI();
  const create_ = useStore((s) => s.createProject);
  const navigate = useNavigate();
  const [series, setSeries] = useState<SeriesId>(preset ?? 'reality-check');
  const def = SERIES.find((s) => s.id === series)!;
  const [title, setTitle] = useState('');
  const [business, setBusiness] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('');
  const [reels, setReels] = useState('');
  const [scaffold, setScaffold] = useState(true);

  const submit = () => {
    if (!title.trim()) return;
    const reelTitles = reels
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean);
    const p = create_({
      title: title.trim(),
      businessName: business.trim() || title.trim(),
      location: location.trim(),
      category: category.trim(),
      series,
      reelTitles: reelTitles.length ? reelTitles : undefined,
      scaffold,
    });
    close();
    navigate(`/project/${p.id}`);
  };

  return (
    <Modal
      title="New project"
      onClose={close}
      wide
      footer={
        <>
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!title.trim()} onClick={submit}>
            Create project
          </button>
        </>
      }
    >
      <div className="label mb-2">Content series</div>
      <div className="mb-5 grid grid-cols-3 gap-2">
        {SERIES.map((s) => (
          <button
            key={s.id}
            onClick={() => setSeries(s.id)}
            className={`relative rounded-md border p-3 text-left transition-colors ${series === s.id ? 'bg-surface2' : 'border-line hover:border-mute/50'}`}
            style={series === s.id ? { borderColor: s.accent } : undefined}
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2" style={{ background: s.accent }} />
              <span className="text-[12px] font-bold uppercase tracking-wide">{s.short}</span>
              {series === s.id && <Check size={13} className="ml-auto" style={{ color: s.accent }} />}
            </div>
            <div className="mt-1 text-[11.5px] leading-snug text-mute">{s.description}</div>
          </button>
        ))}
      </div>

      <div className="mb-4 rounded-md border border-line bg-bg p-3 text-[12.5px] text-mute">
        <span className="font-semibold text-ink">{def.name}</span> — {def.purpose}{' '}
        {def.workspace === 'supplier' ? 'Loads the Supplier Research Workspace.' : `Loads a ${def.beats.length}-beat story structure and ${def.visualTemplates.length} visual templates.`}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Project title" className="col-span-2">
          <input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Frozen Fruit Bars" onKeyDown={(e) => e.key === 'Enter' && submit()} />
        </Field>
        <Field label="Business name">
          <input className="input" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="Defaults to title" />
        </Field>
        <Field label="Country or location">
          <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="India, USA, Bengaluru…" />
        </Field>
        <Field label="Category">
          <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Food, B2B, Retail…" />
        </Field>
        <Field label="Reels / parts (one per line)" hint={`Blank = ${def.defaultReels.join(' · ')}`}>
          <textarea className="input" rows={3} value={reels} onChange={(e) => setReels(e.target.value)} placeholder={def.defaultReels.join('\n')} />
        </Field>
      </div>

      {def.workspace === 'reel' && (
        <label className="mt-4 flex cursor-pointer items-center gap-2 text-[13px] text-mute">
          <input type="checkbox" checked={scaffold} onChange={(e) => setScaffold(e.target.checked)} className="accent-[#F7D44A]" />
          Pre-fill Part 1 with the {def.name} story skeleton (empty scenes with visual direction — no invented content)
        </label>
      )}
    </Modal>
  );
}
