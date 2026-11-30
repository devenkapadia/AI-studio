import { useCallback, useEffect, useRef, useState } from 'react';
import type { Scene } from '@/types';
import { revealCount } from '@/lib/scenes';
import { locate, sceneStarts, timedStep } from '@/lib/voice';
import { totalDuration } from '@/lib/scenes';

/**
 * Scene player: index, play/pause, auto-advance by scene duration.
 * `replayKey` increments to re-mount the current scene (restarts its animation).
 * `step` is the number of items shown so far in a scene with manual or timed reveal.
 *
 * With `opts.audio` (a reel voice-over) the audio is the master clock: scene and offset are read from
 * `audio.currentTime` against the scene durations, so editing a duration moves the scene on the voice.
 */
export function usePlayer(scenes: Scene[], opts: { loop?: boolean; autoplay?: boolean; audio?: HTMLAudioElement | null } = {}) {
  const audio = opts.audio ?? null;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!!opts.autoplay);
  const [replayKey, setReplayKey] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [step, setStep] = useState(0);
  const startRef = useRef(performance.now());
  const indexRef = useRef(0);
  const n = scenes.length;
  indexRef.current = index;

  // keep index valid when scenes are edited
  useEffect(() => {
    if (index > Math.max(0, n - 1)) setIndex(Math.max(0, n - 1));
  }, [n, index]);

  const goto = useCallback(
    (i: number) => {
      if (!n) return;
      const k = Math.min(n - 1, Math.max(0, i));
      setIndex(k);
      setReplayKey((r) => r + 1);
      setStep(0);
      startRef.current = performance.now();
      setElapsed(0);
      if (audio) audio.currentTime = sceneStarts(scenes)[k] ?? 0;
    },
    [n, audio, scenes],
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

  /** Jump to `t` seconds into the current scene (audio follows). */
  const seek = useCallback(
    (t: number) => {
      const dur = scenes[index]?.duration ?? 0;
      const c = Math.min(dur, Math.max(0, t));
      setElapsed(c);
      startRef.current = performance.now() - c * 1000;
      if (audio) audio.currentTime = (sceneStarts(scenes)[index] ?? 0) + c;
    },
    [scenes, index, audio],
  );

  /** Jump to an absolute reel time (seconds): picks the scene and the offset inside it. */
  const seekAbs = useCallback(
    (t: number) => {
      if (!n) return;
      const loc = locate(scenes, Math.max(0, t));
      setIndex(loc.index);
      setReplayKey((r) => r + 1);
      setStep(0);
      const off = Math.min(loc.offset, scenes[loc.index]?.duration ?? loc.offset);
      setElapsed(off);
      startRef.current = performance.now() - off * 1000;
      if (audio) audio.currentTime = Math.max(0, t);
    },
    [n, scenes, audio],
  );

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
  const total = scene ? revealCount(scene) : 0;
  const manual = !!scene?.manualReveal && total > 0;
  const timed = !manual && total > 0 && !!scene?.revealAt?.length;
  const reveal = useCallback(() => setStep((s) => Math.min(total, s + 1)), [total]);
  const unreveal = useCallback(() => setStep((s) => Math.max(0, s - 1)), []);

  // voice: play/pause follows `playing`
  useEffect(() => {
    if (!audio) return;
    if (playing) void audio.play().catch(() => setPlaying(false));
    else audio.pause();
  }, [audio, playing]);
  useEffect(() => () => audio?.pause(), [audio]);

  // clock (no voice): wall clock against the scene duration
  useEffect(() => {
    if (audio || !playing || !n) return;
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
  }, [audio, playing, index, replayKey, n, next, scenes, manual]);

  // clock (voice): the audio position decides the scene and the offset inside it
  useEffect(() => {
    if (!audio || !playing || !n) return;
    let raf = 0;
    const tick = () => {
      const loc = locate(scenes, audio.currentTime);
      if (loc.index !== indexRef.current) {
        setIndex(loc.index);
        setReplayKey((r) => r + 1);
        setStep(0);
      }
      setElapsed(Math.min(loc.offset, scenes[loc.index]?.duration ?? loc.offset));
      if (audio.ended || audio.paused || audio.currentTime >= totalDuration(scenes)) {
        audio.pause();
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [audio, playing, n, scenes]);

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
    seek,
    seekAbs,
    next: () => goto(index + 1),
    prev,
    replay,
    restart,
    toggle,
    count: n,
    /** manual reveal: items shown so far, how many there are, and the controls */
    manual,
    /** timed reveal: items appear by themselves at the times in `scene.revealAt` */
    timed,
    step: manual ? step : timed ? timedStep(scene?.revealAt, total, duration, elapsed) : undefined,
    stepTotal: total,
    reveal,
    unreveal,
  };
}
