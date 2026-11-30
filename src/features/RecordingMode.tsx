import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useProject, useStore } from '@/store/useStore';
import { ReelCanvas } from '@/engine/Canvas';
import { Stage } from '@/engine/Stage';
import { usePlayer } from '@/engine/usePlayer';
import { useVoiceAudio } from '@/engine/useVoiceAudio';

/**
 * Recording Mode: only the 9:16 canvas. No navigation, no editor chrome.
 * Space play/pause · ←/→ scenes · R replay · Escape exit · F fullscreen · H hints
 */
export default function RecordingMode() {
  const { pid, rid } = useParams();
  const project = useProject(pid);
  const reel = project?.reels.find((r) => r.id === rid);
  const settings = useStore((s) => s.settings);
  const navigate = useNavigate();
  const scenes = reel?.scenes ?? [];
  const audio = useVoiceAudio(reel?.voice);
  const player = usePlayer(scenes, { loop: false, audio });
  const [hint, setHint] = useState(true);
  const cursorTimer = useRef<ReturnType<typeof setTimeout>>();

  // the hint card never lingers into a recording: it auto-hides after a few seconds
  useEffect(() => {
    const t = setTimeout(() => setHint(false), 5000);
    return () => clearTimeout(t);
  }, []);

  const exit = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    navigate(`/project/${pid}/reel/${rid}/studio`);
  }, [navigate, pid, rid]);

  useEffect(() => {
    document.body.classList.add('recording');
    return () => document.body.classList.remove('recording', 'show-cursor');
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.code === 'Space') (e.preventDefault(), player.toggle());
      else if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key.toLowerCase() === 'n') (e.preventDefault(), player.reveal());
      else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key.toLowerCase() === 'b') (e.preventDefault(), player.unreveal());
      else if (e.key === 'ArrowRight') (e.preventDefault(), player.next());
      else if (e.key === 'ArrowLeft') (e.preventDefault(), player.prev());
      else if (e.key.toLowerCase() === 'r') player.replay();
      else if (e.key === 'Escape') exit();
      else if (e.key.toLowerCase() === 'f') {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.();
      } else if (e.key.toLowerCase() === 'h') setHint((v) => !v);
      else if (e.key.toLowerCase() === 'a') player.restart();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [player, exit]);

  // cursor only appears briefly while moving, so it never ends up in a screen recording
  useEffect(() => {
    const m = () => {
      document.body.classList.add('show-cursor');
      clearTimeout(cursorTimer.current);
      cursorTimer.current = setTimeout(() => {
        document.body.classList.remove('show-cursor');
      }, 1200);
    };
    window.addEventListener('mousemove', m);
    return () => window.removeEventListener('mousemove', m);
  }, []);

  if (!project || !reel) return <Navigate to="/" replace />;

  return (
    <div className="fixed inset-0 bg-black" onClick={() => setHint(false)}>
      <ReelCanvas>
        <Stage scene={player.scene} playKey={player.replayKey} step={player.step} series={project.series} partLabel={`PART ${reel.part}`} projectTitle={project.title} index={player.index} total={player.count} settings={settings} />
      </ReelCanvas>

      {/* hint card: visible until first key/click, toggle with H. Sits outside the canvas area. */}
      {hint && (
        <div className="pointer-events-none fixed left-4 top-4 rounded-md border border-line bg-black/85 px-4 py-3 font-mono text-[11.5px] leading-relaxed text-mute">
          <div className="mb-1 font-bold text-yellow">RECORDING MODE</div>
          Space play/pause · ← → scenes · R replay
          <br />Enter / ↓ / N reveal next item · ↑ / B hide last
          <br />A restart · F fullscreen · Esc exit · H hide this
          <br />
          Scene {player.index + 1}/{player.count} · {player.playing ? 'playing' : 'paused'}
          {(player.manual || player.timed) && <span className="text-yellow"> · revealed {player.step}/{player.stepTotal}{player.timed ? ' (timed)' : ''}</span>}
          {audio && <span className="text-yellow"> · voice-over on</span>}
          <div className="mt-1 text-[10.5px]">Press F, then screen-record. Hide this panel with H first.</div>
        </div>
      )}
    </div>
  );
}
