import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { STATUSES, type Status } from '@/types';

export function Modal({ title, onClose, children, wide, footer }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-6 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`card my-8 w-full ${wide ? 'max-w-4xl' : 'max-w-xl'} shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="h-display text-lg font-bold">{title}</h2>
          <button className="btn-ghost !p-1.5" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint, className = '' }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-mute/70">{hint}</span>}
    </label>
  );
}

export const STATUS_COLOR: Record<Status, string> = {
  Idea: '#A3A5AD',
  Researching: '#8FB4FF',
  'Script Writing': '#C79BFF',
  'Ready to Record': '#F7D44A',
  Recording: '#F05B52',
  Editing: '#FF9F6B',
  Published: '#7BD6A2',
  Archived: '#5b5e66',
};

export function StatusBadge({ status }: { status: Status }) {
  const c = STATUS_COLOR[status];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium" style={{ borderColor: c + '55', color: c }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
      {status}
    </span>
  );
}

export function StatusSelect({ value, onChange, className = '' }: { value: Status; onChange: (s: Status) => void; className?: string }) {
  return (
    <select className={`input !w-auto ${className}`} value={value} onChange={(e) => onChange(e.target.value as Status)}>
      {STATUSES.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );
}

export function Empty({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line px-6 py-14 text-center">
      {icon && <div className="mb-3 text-mute">{icon}</div>}
      <div className="h-display text-base font-semibold">{title}</div>
      {children && <div className="mt-1.5 max-w-md text-sm text-mute">{children}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children, accent }: { eyebrow?: string; title: string; children?: ReactNode; accent?: string }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <div className="label mb-2 flex items-center gap-2" style={{ color: accent }}>
            {accent && <span className="inline-block h-2 w-2" style={{ background: accent }} />}
            {eyebrow}
          </div>
        )}
        <h1 className="h-display text-3xl font-extrabold tracking-tight">{title}</h1>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, accent }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void; accent?: string }) {
  return (
    <div className="flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`-mb-px border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors ${value === t.id ? 'text-ink' : 'border-transparent text-mute hover:text-ink'}`}
          style={value === t.id ? { borderColor: accent ?? '#F7D44A' } : undefined}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-[11px] text-mute">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-line bg-bg px-2 py-1.5 focus-within:border-yellow/70">
      {tags.map((t) => (
        <span key={t} className="chip !text-ink">
          {t}
          <button className="text-mute hover:text-red" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}>
            <X size={11} />
          </button>
        </span>
      ))}
      <input
        className="min-w-[80px] flex-1 bg-transparent px-1 py-0.5 text-sm outline-none placeholder:text-mute/50"
        placeholder={tags.length ? '' : 'Add tag, press Enter'}
        onKeyDown={(e) => {
          const v = e.currentTarget.value.trim().replace(/,$/, '');
          if ((e.key === 'Enter' || e.key === ',') && v) {
            e.preventDefault();
            if (!tags.includes(v)) onChange([...tags, v]);
            e.currentTarget.value = '';
          } else if (e.key === 'Backspace' && !e.currentTarget.value && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
      />
    </div>
  );
}

/** Number input that allows empty/partial typing, commits numbers. */
export function NumInput({ value, onChange, prefix, className = '', placeholder, step }: { value: number; onChange: (n: number) => void; prefix?: string; className?: string; placeholder?: string; step?: number }) {
  return (
    <div className="relative">
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-mute">{prefix}</span>}
      <input
        type="number"
        step={step}
        className={`input ${prefix ? '!pl-7' : ''} ${className}`}
        value={Number.isFinite(value) && value !== 0 ? value : value === 0 ? 0 : ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      />
    </div>
  );
}

export function SavedIndicator({ saving, last }: { saving: boolean; last: number | null }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-mute">
      <span className={`h-1.5 w-1.5 rounded-full ${saving ? 'bg-yellow' : 'bg-green'}`} />
      {saving ? 'Saving…' : last ? 'Saved locally' : 'Local storage ready'}
    </span>
  );
}
