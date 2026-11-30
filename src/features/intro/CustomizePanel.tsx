import type { IntroColors, IntroConfig } from '@/lib/intro/config';
import { DEFAULT_CONFIG } from '@/lib/intro/config';

interface Props {
  cfg: IntroConfig;
  onChange: (patch: (c: IntroConfig) => IntroConfig) => void;
  onReset: () => void;
  guides: boolean;
  onGuides: (v: boolean) => void;
}

const COLOR_FIELDS: { key: keyof IntroColors; label: string }[] = [
  { key: 'bg', label: 'Background' },
  { key: 'text', label: 'Text' },
  { key: 'accent', label: 'Accent' },
  { key: 'muted', label: 'Secondary' },
];

/** Colours and the optional handle line. The brand spelling is fixed in config.ts on purpose. */
export default function CustomizePanel({ cfg, onChange, onReset, guides, onGuides }: Props) {
  return (
    <section className="card p-4" aria-label="Look">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="h-display text-[15px] font-extrabold">Look</h2>
        <button className="btn-ghost !px-2 !py-1 text-[11.5px]" onClick={onReset}>Reset</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {COLOR_FIELDS.map((f) => (
          <label key={f.key} className="flex items-center gap-2 rounded-md border border-line px-2 py-1.5 text-[11.5px] text-mute">
            <input
              type="color"
              value={cfg.colors[f.key]}
              onChange={(e) => onChange((c) => ({ ...c, colors: { ...c.colors, [f.key]: e.target.value.toUpperCase() } }))}
              className="h-6 w-6 flex-none cursor-pointer border-0 bg-transparent p-0"
              aria-label={f.label}
            />
            <span className="min-w-0">
              <span className="block truncate">{f.label}</span>
              <span className="block text-[10px] text-mute/60">{cfg.colors[f.key]}</span>
            </span>
          </label>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-2 text-[12px] text-mute">
        <input type="checkbox" checked={cfg.brand.showHandle} onChange={(e) => onChange((c) => ({ ...c, brand: { ...c.brand, showHandle: e.target.checked } }))} className="accent-[#FFDE59]" />
        Show {DEFAULT_CONFIG.brand.handle} on the final screen
      </label>
      <label className="mt-2 flex items-center gap-2 text-[12px] text-mute">
        <input type="checkbox" checked={guides} onChange={(e) => onGuides(e.target.checked)} className="accent-[#FFDE59]" />
        Show safe-area guides on previews
      </label>
    </section>
  );
}
