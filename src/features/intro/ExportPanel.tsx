import { useRef, useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import { CONCEPTS, type Concept } from '@/lib/intro/concepts';
import { FORMATS, FPS, FRAME_COUNT, type FormatId, type IntroConfig } from '@/lib/intro/config';
import { canEncodeMp4, downloadBlob, GIF_WIDTH, runExport, type ExportKind } from '@/lib/intro/export';

interface Props {
  concept: Concept;
  fmt: FormatId;
  cfg: IntroConfig;
  dp: CanvasImageSource | null;
  onConcept: (id: Concept['id']) => void;
  onFmt: (f: FormatId) => void;
}

const KINDS: { id: ExportKind; label: string; hint: string }[] = [
  { id: 'mp4', label: 'MP4', hint: 'H.264 video, full resolution' },
  { id: 'gif', label: 'GIF', hint: `Loops, ${GIF_WIDTH}px wide` },
  { id: 'png', label: 'PNG sequence', hint: `${FRAME_COUNT} frames in a .zip` },
];

export default function ExportPanel({ concept, fmt, cfg, dp, onConcept, onFmt }: Props) {
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [pct, setPct] = useState(0);
  const [label, setLabel] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const f = FORMATS[fmt];

  const go = async (kind: ExportKind) => {
    setMsg(null);
    setBusy(kind);
    setPct(0);
    abort.current = new AbortController();
    try {
      const r = await runExport({ concept, fmt, cfg, dp, kind, signal: abort.current.signal, onProgress: (p, l) => { setPct(p); setLabel(l); } });
      downloadBlob(r.blob, r.filename);
      setMsg({ ok: true, text: `Saved ${r.filename} (${(r.blob.size / 1024 / 1024).toFixed(2)} MB). ${r.note ?? ''}`.trim() });
    } catch (e) {
      if ((e as Error).name === 'AbortError') setMsg({ ok: false, text: 'Export cancelled.' });
      else setMsg({ ok: false, text: `Export failed: ${(e as Error).message}` });
    } finally {
      setBusy(null);
      abort.current = null;
    }
  };

  return (
    <section className="card p-4" aria-label="Export">
      <h2 className="h-display mb-3 text-[15px] font-extrabold">Export</h2>

      <label className="label mb-1.5 block">Concept</label>
      <select className="input mb-3" value={concept.id} onChange={(e) => onConcept(e.target.value as Concept['id'])} data-testid="export-concept">
        {CONCEPTS.map((c) => (
          <option key={c.id} value={c.id}>{`${String(c.no).padStart(2, '0')} · ${c.name}`}</option>
        ))}
      </select>

      <div className="label mb-1.5">Format</div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {(Object.keys(FORMATS) as FormatId[]).map((id) => (
          <button key={id} className={`btn !justify-start !py-2 ${fmt === id ? '!border-yellow !text-yellow' : ''}`} onClick={() => onFmt(id)} aria-pressed={fmt === id} data-format={id}>
            <span className="text-left">
              <span className="block text-[12.5px] font-semibold">{id === 'vertical' ? 'Vertical' : 'Square'}</span>
              <span className="block text-[10.5px] font-normal text-mute">{FORMATS[id].w}×{FORMATS[id].h}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {KINDS.map((k) => (
          <button key={k.id} className="btn w-full !justify-between !py-2.5" disabled={!!busy} onClick={() => go(k.id)} data-export={k.id}>
            <span className="text-left">
              <span className="block text-[13px] font-semibold">{k.label}</span>
              <span className="block text-[10.5px] font-normal text-mute">{k.hint}</span>
            </span>
            {busy === k.id ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          </button>
        ))}
      </div>

      {busy && (
        <div className="mt-3" role="progressbar" aria-valuenow={Math.round(pct * 100)}>
          <div className="h-1.5 w-full bg-line"><div className="h-full bg-yellow transition-[width]" style={{ width: `${pct * 100}%` }} /></div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-mute">
            <span>{label}</span>
            <button className="btn-ghost !p-1" onClick={() => abort.current?.abort()} aria-label="Cancel export"><X size={13} /></button>
          </div>
        </div>
      )}
      {msg && <p className={`mt-3 text-[11.5px] leading-relaxed ${msg.ok ? 'text-green' : 'text-red'}`} role="status" data-testid="export-msg">{msg.text}</p>}

      <p className="mt-3 text-[10.5px] leading-relaxed text-mute/70">
        {f.w}×{f.h} · {FPS} fps · {(FRAME_COUNT / FPS).toFixed(1)} s · identical frames to the preview.
        {!canEncodeMp4() && ' This browser has no H.264 encoder; MP4 falls back to WebM.'}
      </p>
    </section>
  );
}
