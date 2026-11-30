import { useCallback, useEffect, useRef, useState } from 'react';
import { FINAL_T, FORMATS, FPS, FRAME_COUNT, type FormatId, type IntroConfig } from '@/lib/intro/config';
import type { Concept } from '@/lib/intro/concepts';
import { ensureFonts } from '@/lib/intro/draw';
import { paint } from '@/lib/intro/render';

/** Repaint once the canvas fonts have actually loaded (canvas text silently falls back until then). */
let fontsDone = false;
let fontsPromise: Promise<void> | null = null;
function useFontsReady() {
  const [ready, setReady] = useState(fontsDone);
  useEffect(() => {
    if (fontsDone) return;
    fontsPromise ??= ensureFonts().then(() => {
      fontsDone = true;
    });
    let live = true;
    void fontsPromise.then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);
  return ready;
}

/**
 * Deterministic player: time only ever takes whole-frame values (n / 30), so the pixels shown for a given frame
 * are identical on every replay and identical to what the exporter writes for that frame.
 */
export function useIntroPlayer() {
  const [frame, setFrame] = useState(FRAME_COUNT - 1); // rest on the final brand frame
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    cancelAnimationFrame(raf.current);
    setPlaying(true);
    setFrame(0);
    const start = performance.now();
    const step = (now: number) => {
      const f = Math.floor(((now - start) / 1000) * FPS);
      if (f >= FRAME_COUNT - 1) {
        setFrame(FRAME_COUNT - 1);
        setPlaying(false);
        return;
      }
      setFrame(Math.max(0, f));
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { frame, t: Math.min(frame / FPS, FINAL_T), playing, play, stop, setFrame };
}

export function IntroCanvas({
  concept,
  fmt,
  cfg,
  dp,
  t,
  scale = 0.5,
  guides = false,
  className = '',
}: {
  concept: Concept;
  fmt: FormatId;
  cfg: IntroConfig;
  dp: CanvasImageSource | null;
  t: number;
  scale?: number;
  guides?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fonts = useFontsReady();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // software-backed 2D context, same as the exporter: a preview frame is then pixel-identical to the exported frame
    el.getContext('2d', { willReadFrequently: true });
    paint(el, { concept, fmt, cfg, dp, t, scale });
  }, [concept, fmt, cfg, dp, t, scale, fonts]);

  const f = FORMATS[fmt];
  return (
    <div className={`relative ${className}`} style={{ aspectRatio: `${f.w} / ${f.h}` }}>
      <canvas ref={ref} data-intro-canvas={concept.id} className="block h-full w-full" />
      {guides && (
        <div
          className="pointer-events-none absolute border border-dashed border-sky-400/80"
          style={{ left: `${(f.safe.l / f.w) * 100}%`, right: `${(f.safe.r / f.w) * 100}%`, top: `${(f.safe.t / f.h) * 100}%`, bottom: `${(f.safe.b / f.h) * 100}%` }}
        />
      )}
    </div>
  );
}
