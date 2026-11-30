import { useEffect, useMemo, useRef, useState } from 'react';
import { AudioLines, Mic, Square, Trash2, Undo2, Upload, Flag, Scaling, TextCursorInput } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { dbGet } from '@/lib/db';
import { fmtDuration } from '@/lib/format';
import { totalDuration } from '@/lib/scenes';
import { decode, encodeWav, fitByWords, moveBoundary, peaksOf, removeVoice, round1, saveVoice, scaleTo, sceneStarts, MIN_SCENE } from '@/lib/voice';
import type { Project, Reel, Scene } from '@/types';
import type { usePlayer } from '@/engine/usePlayer';

type Player = ReturnType<typeof usePlayer>;

/**
 * Voice-over + timeline. The audio is the reel's master clock; every scene block is its duration.
 * Drag a boundary to retime two neighbouring scenes, "Mark end" (T) while listening to cut scenes live,
 * or fit all scenes to the voice length. Total length stays the voice length when dragging boundaries.
 */
export default function VoiceTimeline({ project, reel, player, audio }: { project: Project; reel: Reel; player: Player; audio: HTMLAudioElement | null }) {
  const setScenes = useStore((s) => s.setScenes);
  const scenes = reel.scenes;
  const voice = reel.voice;
  const total = totalDuration(scenes);
  const span = Math.max(total, voice?.duration ?? 0, 1);
  const starts = useMemo(() => sceneStarts(scenes), [scenes]);

  const [peaks, setPeaks] = useState<number[]>([]);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [rec, setRec] = useState<{ at: number } | null>(null);
  const [recSec, setRecSec] = useState(0);
  const [undo, setUndo] = useState<number[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const recorder = useRef<{ mr: MediaRecorder; chunks: Blob[]; stream: MediaStream } | null>(null);

  const apply = (durations: number[], remember = true) => {
    if (remember) setUndo(scenes.map((s) => s.duration));
    setScenes(project.id, reel.id, scenes.map((s, i) => ({ ...s, duration: durations[i] ?? s.duration }) as Scene));
  };

  /* waveform */
  useEffect(() => {
    setPeaks([]);
    if (!voice) return;
    let live = true;
    void (async () => {
      const row = await dbGet<{ id: string; blob: Blob }>('blobs', voice.assetId);
      if (!row) return;
      try {
        const p = peaksOf(await decode(row.blob), 800);
        if (live) setPeaks(p);
      } catch {
        /* waveform is decoration only */
      }
    })();
    return () => {
      live = false;
    };
  }, [voice?.assetId]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const w = (c.width = c.clientWidth * 2);
    const h = (c.height = c.clientHeight * 2);
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    if (!voice || !peaks.length) return;
    const vw = (voice.duration / span) * w;
    g.fillStyle = '#F7D44A';
    for (let x = 0; x < vw; x += 3) {
      const p = peaks[Math.min(peaks.length - 1, Math.floor((x / vw) * peaks.length))] ?? 0;
      const bh = Math.max(2, p * h * 0.9);
      g.fillRect(x, (h - bh) / 2, 2, bh);
    }
  }, [peaks, voice, span]);

  /* upload / record */
  const store = async (blob: Blob, name: string) => {
    setBusy('Reading audio…');
    setErr('');
    try {
      await saveVoice(project.id, reel, blob, name);
    } catch {
      setErr('Could not read that audio file. Try WAV, MP3, M4A or WebM.');
    } finally {
      setBusy('');
    }
  };

  const startRec = async () => {
    setErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        void (async () => {
          setBusy('Processing recording…');
          try {
            const wav = encodeWav(await decode(new Blob(chunks, { type: mr.mimeType })));
            await saveVoice(project.id, reel, wav, `Recording ${new Date().toLocaleTimeString()}.wav`);
          } catch {
            setErr('The recording could not be processed.');
          } finally {
            setBusy('');
          }
        })();
      };
      recorder.current = { mr, chunks, stream };
      mr.start();
      setRec({ at: performance.now() });
    } catch {
      setErr('Microphone not available. Allow microphone access in the browser, or upload a file instead.');
    }
  };
  const stopRec = () => {
    recorder.current?.mr.stop();
    recorder.current = null;
    setRec(null);
  };
  useEffect(() => {
    if (!rec) return;
    const t = setInterval(() => setRecSec((performance.now() - rec.at) / 1000), 200);
    return () => clearInterval(t);
  }, [rec]);
  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  /* timeline interaction */
  const tAt = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect();
    return Math.min(span, Math.max(0, ((clientX - r.left) / r.width) * span));
  };
  const dragBoundary = (i: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const base = scenes.map((s) => ({ duration: s.duration }));
    setUndo(scenes.map((s) => s.duration));
    const move = (ev: PointerEvent) => {
      const d = moveBoundary(base, i, round1(tAt(ev.clientX)));
      setScenes(project.id, reel.id, scenes.map((s, k) => ({ ...s, duration: d[k] }) as Scene));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  /** Tap while listening: the current scene ends here. */
  const markEnd = () => {
    if (!audio) return;
    const i = player.index;
    const d = scenes.map((s) => s.duration);
    d[i] = Math.max(MIN_SCENE, round1(audio.currentTime - starts[i]));
    apply(d);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || e.metaKey || e.ctrlKey) return;
      if (e.key.toLowerCase() === 't' && audio && player.playing) (e.preventDefault(), markEnd());
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const playhead = (starts[player.index] ?? 0) + player.elapsed;

  return (
    <div className="border-t border-line bg-surface px-5 py-3" data-testid="voice-timeline">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="label flex items-center gap-1.5">
          <AudioLines size={13} /> Voice-over
        </span>
        <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => (e.target.files?.[0] && void store(e.target.files[0], e.target.files[0].name), (e.target.value = ''))} />
        {rec ? (
          <button className="btn !border-red/60 !text-red" onClick={stopRec}>
            <Square size={13} /> Stop · {recSec.toFixed(1)}s
          </button>
        ) : (
          <>
            <button className="btn" onClick={() => fileRef.current?.click()} disabled={!!busy}>
              <Upload size={13} /> {voice ? 'Replace file' : 'Upload voice'}
            </button>
            <button className="btn" onClick={() => void startRec()} disabled={!!busy} title="Record from the microphone">
              <Mic size={13} /> Record
            </button>
          </>
        )}
        {voice && !rec && (
          <>
            <span className="font-mono text-[11px] text-mute">
              {voice.name} · voice {fmtDuration(voice.duration)} ({voice.duration}s) · scenes {fmtDuration(total)} ({round1(total)}s)
            </span>
            <div className="ml-auto flex flex-wrap gap-2">
              <button className="btn" onClick={markEnd} disabled={!player.playing} title="While the voice plays: the current scene ends right now (T)">
                <Flag size={13} /> Mark end of scene (T)
              </button>
              <button className="btn" onClick={() => apply(scaleTo(scenes, voice.duration))} title="Scale every scene so the reel is exactly as long as the voice">
                <Scaling size={13} /> Fit to voice
              </button>
              <button className="btn" onClick={() => apply(fitByWords(scenes, voice.duration))} title="Split the voice length across scenes by how many words each one speaks (an estimate)">
                <TextCursorInput size={13} /> Split by words
              </button>
              <button className="btn" onClick={() => undo && (apply(undo, false), setUndo(null))} disabled={!undo} title="Undo the last timing change">
                <Undo2 size={13} /> Undo
              </button>
              <button className="btn !text-red-400" onClick={() => confirm('Remove the voice-over from this reel? Scene timings are kept.') && void removeVoice(project.id, reel)} title="Remove voice">
                <Trash2 size={13} />
              </button>
            </div>
          </>
        )}
      </div>
      {busy && <div className="mb-2 text-[12px] text-mute">{busy}</div>}
      {err && <div className="mb-2 text-[12px] text-red-400">{err}</div>}

      {!voice && !rec && <div className="text-[12px] text-mute">Add your voice-over to retime scenes against it: drag the scene boundaries on the waveform, or play it and press T at the end of each scene.</div>}

      {voice && (
        <div ref={trackRef} className="relative select-none" onPointerDown={(e) => player.seekAbs(tAt(e.clientX))} style={{ cursor: 'pointer' }}>
          <canvas ref={canvasRef} className="block h-14 w-full rounded-t bg-bg" />
          <div className="relative flex h-9 w-full overflow-hidden rounded-b border border-line">
            {scenes.map((s, i) => (
              <div
                key={s.id}
                className={`relative flex-none overflow-hidden border-r border-line px-1.5 py-1 ${i === player.index ? 'bg-yellow/25' : 'bg-surface2'}`}
                style={{ width: `${(s.duration / span) * 100}%` }}
                title={`Scene ${i + 1} · ${s.duration}s`}
              >
                <div className="truncate font-mono text-[10px] text-ink">
                  {i + 1} · {s.duration}s
                </div>
                <div className="truncate text-[10px] text-mute">{s.spoken || s.onScreen}</div>
              </div>
            ))}
          </div>
          {/* draggable boundaries */}
          {scenes.map(
            (_, i) =>
              i > 0 && (
                <div
                  key={i}
                  onPointerDown={dragBoundary(i)}
                  className="absolute top-0 z-10 h-[92px] w-3 -translate-x-1/2 cursor-ew-resize after:absolute after:left-1/2 after:top-0 after:h-full after:w-[2px] after:-translate-x-1/2 after:bg-yellow/70 hover:after:bg-yellow"
                  style={{ left: `${(starts[i] / span) * 100}%` }}
                  title={`Drag to retime scenes ${i} and ${i + 1}`}
                />
              ),
          )}
          <div className="pointer-events-none absolute top-0 z-20 h-[92px] w-[2px] bg-white" style={{ left: `${(Math.min(playhead, span) / span) * 100}%` }} />
        </div>
      )}
    </div>
  );
}
