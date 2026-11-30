import { Modal } from '@/components/ui';
import { getSeries } from '@/data/series';
import { blankLayoutData, CATEGORIES, LAYOUT_LIST } from '@/lib/layouts/registry';
import type { NewLayoutId, Scene, SeriesId } from '@/types';

/** Pick a series visual template or any of the registry's layouts; calls `onAdd` with the partial scene to create. */
export default function AddSceneModal({ series, onAdd, onClose }: { series: SeriesId; onAdd: (p: Partial<Scene>) => void; onClose: () => void }) {
  const def = getSeries(series);
  return (
    <Modal title="Add scene" onClose={onClose} wide>
      <div className="label mb-2">{def.name} visual templates</div>
      <div className="mb-5 grid grid-cols-4 gap-2">
        {def.visualTemplates.map((t) => (
          <button key={t.id} className="btn !justify-start !py-3 text-left" onClick={() => onAdd(t.make())}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="label mb-2">Any scene type</div>
      {CATEGORIES.map((c) => (
        <div key={c.id} className="mb-4">
          <div className="mb-1.5 text-[11px] text-mute">{c.label}</div>
          <div className="grid grid-cols-4 gap-2">
            {LAYOUT_LIST.filter((l) => l.category === c.id).map((l) => (
              <button
                key={l.id}
                className="btn !justify-start !py-3 text-left"
                title={l.hint}
                onClick={() => onAdd({ visual: l.id, role: l.id.startsWith('face') ? 'hook' : l.role, ...(l.isNew ? { layoutData: { [l.id]: blankLayoutData(l.id as NewLayoutId) } } : {}) })}
              >
                {l.label}
                {l.isNew && <span className="ml-1.5 rounded-sm bg-yellow px-1 text-[9px] font-bold uppercase text-bg">new</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
    </Modal>
  );
}
