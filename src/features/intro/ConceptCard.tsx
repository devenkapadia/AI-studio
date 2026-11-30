import { useEffect, useRef } from 'react';
import { Check, Maximize2, Play, RotateCcw, Star } from 'lucide-react';
import type { Concept } from '@/lib/intro/concepts';
import type { FormatId, IntroConfig } from '@/lib/intro/config';
import { FORMATS, FRAME_COUNT } from '@/lib/intro/config';
import { IntroCanvas, useIntroPlayer } from './IntroCanvas';

export interface ConceptCardProps {
  concept: Concept;
  fmt: FormatId;
  cfg: IntroConfig;
  /** square DP, or null when none has been uploaded */
  dpSquare: CanvasImageSource | null;
  /** this concept currently uses the image */
  useDp: boolean;
  onUseDp: (on: boolean) => void;
  favourite: boolean;
  onFavourite: () => void;
  exportTarget: boolean;
  onExport: () => void;
  onFullscreen: () => void;
  guides: boolean;
  /** bump to start every card at once */
  playAllKey: number;
}

export default function ConceptCard(p: ConceptCardProps) {
  const { concept } = p;
  const player = useIntroPlayer();
  const hasDp = !!p.dpSquare;
  const shown = hasDp && p.useDp ? p.dpSquare : null;
  const f = FORMATS[p.fmt];

  // "Play all" restarts every card from the same moment
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    player.play();
  }, [p.playAllKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <article className={`card flex flex-col overflow-hidden ${p.favourite ? 'border-yellow' : ''}`} data-concept={concept.id}>
      <header className="flex items-start justify-between gap-2 px-4 pb-3 pt-4">
        <div className="min-w-0">
          <div className="label mb-1 flex items-center gap-2">
            <span className="text-yellow">{String(concept.no).padStart(2, '0')}</span>
            {p.favourite && <span className="chip !border-yellow/60 !text-yellow">Favourite</span>}
          </div>
          <h3 className="h-display text-[17px] font-extrabold leading-tight">{concept.name}</h3>
        </div>
        <button className={`btn-ghost !p-1.5 ${p.favourite ? '!text-yellow' : ''}`} onClick={p.onFavourite} title={p.favourite ? 'Unselect favourite' : 'Select as favourite'} aria-pressed={p.favourite}>
          <Star size={17} fill={p.favourite ? 'currentColor' : 'none'} />
        </button>
      </header>

      <div className="px-4">
        <div className="overflow-hidden rounded-md border border-line bg-black">
          <IntroCanvas concept={concept} fmt={p.fmt} cfg={p.cfg} dp={shown} t={player.t} scale={p.fmt === 'vertical' ? 0.4 : 0.5} guides={p.guides} className="mx-auto w-full" />
        </div>
        <div className="mt-2 flex items-center gap-2 text-[11px] text-mute">
          <div className="h-[3px] flex-1 bg-line">
            <div className="h-full bg-yellow" style={{ width: `${(player.frame / (FRAME_COUNT - 1)) * 100}%` }} />
          </div>
          <span className="tabular-nums">{(player.t).toFixed(2)}s</span>
        </div>
      </div>

      <p className="px-4 pt-3 text-[12px] leading-relaxed text-mute">{concept.blurb}</p>

      <div className="mt-auto space-y-3 px-4 pb-4 pt-3">
        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={player.play} data-action="play">
            {player.playing ? <RotateCcw size={14} /> : <Play size={14} />}
            {player.playing ? 'Replay' : 'Play preview'}
          </button>
          <button className="btn !px-2.5" onClick={p.onFullscreen} title="Fullscreen preview" aria-label="Fullscreen preview" data-action="fullscreen">
            <Maximize2 size={15} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex overflow-hidden rounded-md border border-line text-[11.5px]" role="group" aria-label="Image variant">
            <button className={`px-2.5 py-1.5 ${!shown ? 'bg-surface2 text-ink' : 'text-mute hover:text-ink'}`} onClick={() => p.onUseDp(false)} data-variant="text">
              {concept.image === 'featured' ? 'Monogram' : 'Text only'}
            </button>
            <button
              className={`px-2.5 py-1.5 ${shown ? 'bg-surface2 text-ink' : 'text-mute hover:text-ink'} disabled:opacity-40`}
              onClick={() => p.onUseDp(true)}
              disabled={!hasDp}
              title={hasDp ? '' : 'Upload an image first'}
              data-variant="image"
            >
              With image
            </button>
          </div>
          <button className={`btn !px-2.5 !py-1.5 text-[11.5px] ${p.exportTarget ? '!border-yellow/60 !text-yellow' : ''}`} onClick={p.onExport} data-action="export-target">
            {p.exportTarget ? <Check size={13} /> : null}
            {p.exportTarget ? 'Export target' : 'Export this'}
          </button>
        </div>
        <div className="text-[10.5px] text-mute/70">
          {f.label} · {f.w}×{f.h}
        </div>
      </div>
    </article>
  );
}
