import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Eye, EyeOff, Maximize2, Pause, Play, Plus, RotateCcw, SkipBack, Video } from 'lucide-react';
import { useProject, useStore } from '@/store/useStore';
import { getSeries } from '@/data/series';
import { ReelCanvas } from '@/engine/Canvas';
import { Stage } from '@/engine/Stage';
import { usePlayer } from '@/engine/usePlayer';
import { useVoiceAudio } from '@/engine/useVoiceAudio';
import { fmtDuration } from '@/lib/format';
import { createScene, totalDuration, VISUAL_META } from '@/lib/scenes';
import { Empty } from '@/components/ui';
import SceneInspector from './SceneInspector';
import AddSceneModal from './AddSceneModal';
import VoiceTimeline from './VoiceTimeline';
import { ResearchList } from './ResearchDesk';
import type { Scene } from '@/types';

export default function Studio() {
  const { pid, rid } = useParams();
  const project = useProject(pid);
  const reel = project?.reels.find((r) => r.id === rid);
  const settings = useStore((s) => s.settings);
  const setScenes = useStore((s) => s.setScenes);
  const navigate = useNavigate();
  const scenes = reel?.scenes ?? [];
  const audio = useVoiceAudio(reel?.voice);
  const player = usePlayer(scenes, { loop: false, audio });
  const [panel, setPanel] = useState<'edit' | 'research' | 'script'>('edit');
  const [adding, setAdding] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);

  // keyboard (only when not typing)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if (e.code === 'Space') (e.preventDefault(), player.toggle());
      else if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key.toLowerCase() === 'n') (e.preventDefault(), player.reveal());
      else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'b') (e.preventDefault(), player.unreveal());
      else if (e.key === 'ArrowRight') player.next();
      else if (e.key === 'ArrowLeft') player.prev();
      else if (e.key.toLowerCase() === 'r') player.replay();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [player]);

  useEffect(() => {
    stripRef.current?.querySelector<HTMLElement>(`[data-i="${player.index}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [player.index]);

  if (!project || !reel) return <Navigate to="/" replace />;
  const def = getSeries(project.series);
  const scene = player.scene;
  const patch = (p: Partial<Scene>) => scene && setScenes(project.id, reel.id, scenes.map((s) => (s.id === scene.id ? { ...s, ...p } : s)));
  /** New scene right after the one being edited; the player jumps to it. */
  const addScene = (p: Partial<Scene>) => {
    const s = createScene({ role: 'explanation', ...p });
    const next = [...scenes];
    next.splice(player.index + 1, 0, s);
    setScenes(project.id, reel.id, next);
    setAdding(false);
    setPanel('edit');
    setTimeout(() => player.goto(player.index + 1), 0);
  };

  if (!scenes.length) {
    return (
      <div className="mx-auto max-w-xl px-10 py-24">
        <Empty title="This reel has no scenes yet">Open the Script editor to paste a script, import JSON, or start from the {def.name} story skeleton.</Empty>
        <div className="mt-4 flex justify-center">
          <Link className="btn-primary" to={`/project/${project.id}`}>
            <ArrowLeft size={14} /> Back to project
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* top bar */}
      <div className="flex flex-none items-center gap-3 border-b border-line px-5 py-3">
        <Link to={`/project/${project.id}`} className="btn-ghost">
          <ArrowLeft size={14} /> {project.title}
        </Link>
        <select className="input !w-auto" value={reel.id} onChange={(e) => navigate(`/project/${project.id}/reel/${e.target.value}/studio`)}>
          {project.reels.map((r) => (
            <option key={r.id} value={r.id}>
              Part {r.part} — {r.title}
            </option>
          ))}
        </select>
        <span className="text-xs text-mute">
          {def.name} · {scenes.length} scenes · {fmtDuration(totalDuration(scenes))}
        </span>
        <div className="ml-auto flex gap-2">
          <Link className="btn-primary" to={`/project/${project.id}/reel/${reel.id}/record`}>
            <Video size={14} /> Recording Mode
          </Link>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_380px]">
        {/* stage */}
        <div className="flex min-h-0 flex-col">
          <div className="relative min-h-0 flex-1 bg-[#0a0a0c] p-6">
            <ReelCanvas frame>
              <Stage scene={scene} playKey={player.replayKey} step={player.step} series={project.series} partLabel={`PART ${reel.part}`} projectTitle={project.title} index={player.index} total={player.count} settings={settings} />
            </ReelCanvas>
            <div className="absolute left-6 top-6 rounded bg-black/60 px-2 py-1 font-mono text-[11px] text-mute">1080 × 1920</div>
          </div>

          {/* transport */}
          <div className="flex-none border-t border-line bg-surface px-5 py-3">
            <div className="mb-3 h-1 overflow-hidden rounded bg-line">
              <div className="h-full bg-yellow" style={{ width: `${player.progress * 100}%` }} />
            </div>
            <div className="flex items-center gap-2">
              <button className="btn" onClick={player.restart} title="Restart & play">
                <SkipBack size={14} />
              </button>
              <button className="btn" onClick={player.prev} title="Previous (←)">
                <ChevronLeft size={14} />
              </button>
              <button className="btn-primary !px-4" onClick={player.toggle} title="Play / pause (Space)">
                {player.playing ? <Pause size={14} /> : <Play size={14} />} {player.playing ? 'Pause' : 'Play'}
              </button>
              <button className="btn" onClick={player.next} title="Next (→)">
                <ChevronRight size={14} />
              </button>
              <button className="btn" onClick={player.replay} title="Replay scene (R)">
                <RotateCcw size={14} />
              </button>
              {player.timed && (
                <span className="rounded border border-line px-2 py-1 font-mono text-[11px] text-yellow" title="Items appear at the times set in the Scene panel">
                  timed reveal {player.step}/{player.stepTotal}
                </span>
              )}
              {player.manual && (
                <>
                  <button className="btn" onClick={player.unreveal} disabled={!player.step} title="Hide last item (↑)">
                    <EyeOff size={14} />
                  </button>
                  <button className="btn-primary" onClick={player.reveal} disabled={player.step === player.stepTotal} title="Reveal next item (Enter / ↓ / N)">
                    <Eye size={14} /> Reveal next {player.step}/{player.stepTotal}
                  </button>
                </>
              )}
              <span className="ml-2 font-mono text-xs text-mute">
                {player.index + 1}/{player.count} · {Math.min(player.elapsed, scene?.duration ?? 0).toFixed(1)}s / {scene?.duration}s
              </span>
              <button className="btn ml-auto" onClick={() => setAdding(true)} title="Add a scene after this one" data-testid="studio-add-scene">
                <Plus size={14} /> Add scene
              </button>
              <Link className="btn" to={`/project/${project.id}/reel/${reel.id}/record`}>
                <Maximize2 size={14} /> Full screen
              </Link>
            </div>
            <div ref={stripRef} className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {scenes.map((s, i) => (
                <button
                  key={s.id}
                  data-i={i}
                  onClick={() => player.goto(i)}
                  className={`flex-none rounded border px-2.5 py-1.5 text-left transition-colors ${i === player.index ? 'border-yellow bg-surface2' : 'border-line hover:border-mute/50'}`}
                  style={{ width: Math.max(88, Math.min(180, s.duration * 22)) }}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-mute">
                    <span>{i + 1}</span>
                    <span>{s.duration}s</span>
                  </div>
                  <div className="truncate text-[10.5px] font-semibold uppercase" style={{ color: s.visual.startsWith('face') ? '#F05B52' : undefined }}>
                    {VISUAL_META[s.visual].label}
                  </div>
                  <div className="truncate text-[11px] text-mute">{s.spoken || s.onScreen || '—'}</div>
                </button>
              ))}
            </div>
          </div>
          <VoiceTimeline project={project} reel={reel} player={player} audio={audio} />
        </div>

        {/* side panel */}
        <div className="flex min-h-0 flex-col border-l border-line bg-surface">
          <div className="flex flex-none border-b border-line">
            {(
              [
                ['edit', 'Scene'],
                ['script', 'Teleprompter'],
                ['research', 'Research'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} onClick={() => setPanel(k)} className={`flex-1 border-b-2 px-3 py-2.5 text-[13px] font-medium ${panel === k ? 'border-yellow text-ink' : 'border-transparent text-mute hover:text-ink'}`}>
                {l === 'Research' && <BookOpen size={12} className="mr-1 inline" />}
                {l}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
            {panel === 'edit' && scene && <SceneInspector scene={scene} onChange={patch} now={Math.round(player.elapsed * 10) / 10} />}
            {panel === 'research' && (
              <div className="pt-4">
                <ResearchList project={project} compact onUseSource={(t) => patch({ source: t })} />
              </div>
            )}
            {panel === 'script' && (
              <div className="flex flex-col gap-1 pt-4">
                {scenes.map((s, i) => (
                  <button key={s.id} onClick={() => player.goto(i)} className={`rounded-md border p-3 text-left ${i === player.index ? 'border-yellow bg-surface2' : 'border-transparent hover:bg-surface2'}`}>
                    <div className="mb-1 flex items-center gap-2 font-mono text-[10px] text-mute">
                      {i + 1} · {VISUAL_META[s.visual].label}
                    </div>
                    <div className={`leading-snug ${i === player.index ? 'text-[17px] font-medium' : 'text-[13px] text-mute'}`}>{s.spoken || <span className="italic text-mute">{s.direction || '(no dialogue)'}</span>}</div>
                    {i === player.index && s.direction && <div className="mt-2 text-[12px] text-yellow">▸ {s.direction}</div>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {adding && <AddSceneModal series={project.series} onAdd={addScene} onClose={() => setAdding(false)} />}
    </div>
  );
}
