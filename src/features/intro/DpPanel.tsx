import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { cropWindow, DEFAULT_CROP, DP_TYPES, type DpCrop } from '@/lib/intro/render';

interface Props {
  bitmap: ImageBitmap | null;
  name?: string;
  error: string | null;
  crop: DpCrop;
  onCrop: (c: DpCrop) => void;
  onUpload: (file: File) => void;
  onRemove: () => void;
  notice: string | null;
}

const BOX = 220;

/**
 * Upload + circular crop. The crop only chooses which square of the ORIGINAL is shown (pan + zoom);
 * the stored upload is never re-encoded and no filter is applied.
 */
export default function DpPanel({ bitmap, name, error, crop, onCrop, onUpload, onRemove, notice }: Props) {
  const pad = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const c = pad.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = BOX * dpr;
    c.height = BOX * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, BOX, BOX);
    if (!bitmap) return;
    // square window of the original, drawn 1:1 aspect
    const w = cropWindow(bitmap.width, bitmap.height, crop);
    g.save();
    g.beginPath();
    g.arc(BOX / 2, BOX / 2, BOX / 2 - 2, 0, Math.PI * 2);
    g.clip();
    g.imageSmoothingQuality = 'high';
    g.drawImage(bitmap, w.x, w.y, w.side, w.side, 0, 0, BOX, BOX);
    g.restore();
    g.strokeStyle = '#FFDE59';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(BOX / 2, BOX / 2, BOX / 2 - 2, 0, Math.PI * 2);
    g.stroke();
  }, [bitmap, crop]);

  const take = (f: File | undefined | null) => f && onUpload(f);

  const onDown = (e: React.PointerEvent) => {
    if (!bitmap) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, cx: crop.cx, cy: crop.cy };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !bitmap) return;
    const win = cropWindow(bitmap.width, bitmap.height, crop);
    const k = win.side / BOX; // image px per screen px
    onCrop({ ...crop, cx: d.cx - ((e.clientX - d.x) * k) / bitmap.width, cy: d.cy - ((e.clientY - d.y) * k) / bitmap.height });
  };
  const nonSquare = bitmap && Math.abs(bitmap.width - bitmap.height) > 2;

  return (
    <section className="card p-4" aria-label="Your image">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="h-display text-[15px] font-extrabold">Your image</h2>
        <span className="label">Optional</span>
      </div>
      <input ref={input} type="file" accept={DP_TYPES.join(',')} className="hidden" data-testid="dp-input" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />

      {!bitmap ? (
        <button
          className={`flex h-[170px] w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed text-[12.5px] transition-colors ${over ? 'border-yellow text-yellow' : 'border-line text-mute hover:border-mute/60 hover:text-ink'}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}
        >
          <ImagePlus size={22} />
          <span className="font-semibold">Upload a square photo or logo</span>
          <span className="text-[11px] text-mute/70">PNG, JPG or WEBP · or drag it here</span>
        </button>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <canvas
            ref={pad}
            data-testid="dp-crop"
            style={{ width: BOX, height: BOX, touchAction: 'none', cursor: 'grab' }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            title="Drag to reposition"
          />
          <label className="flex w-full items-center gap-3 text-[11px] text-mute">
            Zoom
            <input type="range" min={1} max={4} step={0.01} value={crop.zoom} className="flex-1 accent-[#FFDE59]" onChange={(e) => onCrop({ ...crop, zoom: Number(e.target.value) })} />
          </label>
          <div className="flex w-full items-center justify-between gap-2 text-[11px] text-mute">
            <span className="min-w-0 truncate" title={name}>{name}</span>
            <span className="flex-none text-mute/70">{bitmap.width}×{bitmap.height}</span>
          </div>
          {nonSquare && <p className="w-full text-[11px] text-mute/80">Not square: drag to choose the part that shows. Nothing is stretched.</p>}
          <div className="flex w-full gap-2">
            <button className="btn flex-1" onClick={() => input.current?.click()}>Replace</button>
            <button className="btn-ghost" onClick={() => onCrop(DEFAULT_CROP)} title="Reset framing">Reset</button>
            <button className="btn-ghost !text-red" onClick={onRemove} title="Remove image" aria-label="Remove image"><Trash2 size={15} /></button>
          </div>
        </div>
      )}
      {(error || notice) && <p className={`mt-3 text-[11.5px] ${error ? 'text-red' : 'text-mute'}`} role="status">{error ?? notice}</p>}
      <p className="mt-3 text-[10.5px] leading-relaxed text-mute/70">The original is stored untouched in this browser. Only the visible circle is cropped. No filters or colour changes.</p>
    </section>
  );
}
