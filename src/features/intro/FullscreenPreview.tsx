import { useEffect, useRef } from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import type { Concept } from '@/lib/intro/concepts';
import { FORMATS, FRAME_COUNT, type FormatId, type IntroConfig } from '@/lib/intro/config';
import { IntroCanvas, useIntroPlayer } from './IntroCanvas';

interface Props {
  concept: Concept;
  fmt: FormatId;
  cfg: IntroConfig;
  dp: CanvasImageSource | null;
  onClose: () => void;
  onFmt: (f: FormatId) => void;
}

/** Fullscreen preview. Space replays, Esc closes, Left/Right scrub one frame. Auto-plays on open. */
export default function FullscreenPreview({ concept, fmt, cfg, dp, onClose, onFmt }: Props) {
  const player = useIntroPlayer();
  const root = useRef<HTMLDivElement>(null);
  const f = FORMATS[fmt];

  useEffect(() => {
    player.play();
    void root.current?.requestFullscreen?.().catch(() => undefined); // best effort: the overlay already fills the window
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === ' ') {
        e.preventDefault();
        player.play();
      } else if (e.key === 'ArrowRight') {
        player.stop();
        player.setFrame((v) => Math.min(FRAME_COUNT - 1, v + 1));
      } else if (e.key === 'ArrowLeft') {
        player.stop();
        player.setFrame((v) => Math.max(0, v - 1));
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // fit the canvas inside the viewport, keeping the aspect ratio
  const maxH = 'calc(100vh - 96px)';
  const w = `min(calc(${maxH} * ${f.w / f.h}), 100vw - 32px)`;

  return (
    <div ref={root} className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#050505]" data-testid="fullscreen" role="dialog" aria-label={`${concept.name} fullscreen preview`}>
      <div className="absolute left-0 right-0 top-0 flex items-center justify-between px-5 py-3 text-[12px] text-mute">
        <div><span className="text-yellow">{String(concept.no).padStart(2, '0')}</span> · {concept.name}</div>
        <div className="flex items-center gap-2">
          {(Object.keys(FORMATS) as FormatId[]).map((id) => (
            <button key={id} className={`btn !py-1 text-[11.5px] ${fmt === id ? '!border-yellow !text-yellow' : ''}`} onClick={() => { onFmt(id); }}>{id === 'vertical' ? '9:16' : '1:1'}</button>
          ))}
          <button className="btn-ghost !p-1.5" onClick={onClose} aria-label="Close fullscreen"><X size={18} /></button>
        </div>
      </div>
      <div style={{ width: w }}>
        <IntroCanvas concept={concept} fmt={fmt} cfg={cfg} dp={dp} t={player.t} scale={fmt === 'vertical' ? 0.6 : 0.8} className="w-full" />
      </div>
      <div className="absolute bottom-4 flex items-center gap-3 text-[12px] text-mute">
        <button className="btn !py-1.5" onClick={player.playing ? player.stop : player.play}>
          {player.playing ? <Pause size={14} /> : player.frame >= FRAME_COUNT - 1 ? <RotateCcw size={14} /> : <Play size={14} />}
          {player.playing ? 'Pause' : 'Replay'}
        </button>
        <span className="tabular-nums">frame {player.frame + 1}/{FRAME_COUNT} · {player.t.toFixed(2)}s</span>
        <span className="hidden text-mute/60 md:inline">Space replay · ← → frame · Esc close</span>
      </div>
    </div>
  );
}
