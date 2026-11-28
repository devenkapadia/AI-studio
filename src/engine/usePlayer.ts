import { useCallback, useEffect, useRef, useState } from 'react';
import type { Scene } from '@/types';
import { revealCount } from '@/lib/scenes';

/**
 * Scene player: index, play/pause, auto-advance by scene duration.
 * `replayKey` increments to re-mount the current scene (restarts its animation).
 * `step` is the number of items shown so far in a scene with manual reveal.
 */
export function usePlayer(scenes: Scene[], opts: { loop?: boolean; autoplay?: boolean } = {}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!!opts.autoplay);
  const [replayKey, setReplayKey] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [step, setStep] = useState(0);
  const startRef = useRef(performance.now());
  const n = scenes.length;

  // keep index valid when scenes are edited
  useEffect(() => {
    if (index > Math.max(0, n - 1)) setIndex(Math.max(0, n - 1));
  }, [n, index]);

  const goto = useCallback(
    (i: number) => {
      if (!n) return;
      setIndex(Math.min(n - 1, Math.max(0, i)));
      setReplayKey((k) => k + 1);
      setStep(0);
      startRef.current = performance.now();
      setElapsed(0);
    },
    [n],
  );

  const next = useCallback(() => {
    if (index >= n - 1) {
      if (opts.loop) goto(0);
      else setPlaying(false);
      return;
    }
    goto(index + 1);
  }, [index, n, goto, opts.loop]);

  const prev = useCallback(() => goto(index - 1), [goto, index]);
  const replay = useCallback(() => goto(index), [goto, index]);
  const restart = useCallback(() => {
    goto(0);
    setPlaying(true);
  }, [goto]);
  const toggle = useCallback(() => {
    setPlaying((p) => {
      if (!p) {
        // resuming at the end restarts
        if (index >= n - 1 && elapsed >= (scenes[index]?.duration ?? 0)) {
          setTimeout(() => goto(0), 0);
        }
        startRef.current = performance.now() - elapsed * 1000;
      }
      return !p;
    });
  }, [elapsed, goto, index, n, scenes]);

  const scene = scenes[index];
  const manual = !!scene?.manualReveal && revealCount(scene) > 0;
  const total = manual ? revealCount(scene) : 0;
  const reveal = useCallback(() => setStep((s) => Math.min(total, s + 1)), [total]);
  const unreveal = useCallback(() => setStep((s) => Math.max(0, s - 1)), []);

  // clock
  useEffect(() => {
    if (!playing || !n) return;
    const dur = (scenes[index]?.duration ?? 4) * 1000;
    startRef.current = performance.now() - elapsed * 1000;
    let raf = 0;
    const tick = () => {
      const e = performance.now() - startRef.current;
      if (e >= dur) {
        setElapsed(dur / 1000);
        // a manual-reveal scene stays on screen until you move on yourself
        if (!manual) next();
        return;
      }
      setElapsed(e / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // elapsed intentionally excluded: only used to resume
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, index, replayKey, n, next, scenes, manual]);

  const duration = scenes[index]?.duration ?? 0;
  return {
    index,
    scene,
    playing,
    replayKey,
    elapsed,
    progress: duration ? Math.min(1, elapsed / duration) : 0,
    setPlaying,
    goto,
    next: () => goto(index + 1),
    prev,
    replay,
    restart,
    toggle,
    count: n,
    /** manual reveal: items shown so far, how many there are, and the controls */
    manual,
    step: manual ? step : undefined,
    stepTotal: total,
    reveal,
    unreveal,
  };
}
