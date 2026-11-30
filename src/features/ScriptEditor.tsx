import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, BookOpen, ClipboardCopy, Clapperboard, Copy, FileJson, GripVertical, Plus, RotateCcw, Save, Sparkles, Trash2, Video, Wand2 } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { getSeries } from '@/data/series';
import { Field, Modal } from '@/components/ui';
import { createScene, ROLE_LABEL, totalDuration, VISUAL_META } from '@/lib/scenes';
import AddSceneModal from './AddSceneModal';
import { JSON_EXAMPLE, PARAGRAPH_EXAMPLE, parseParagraph, parseScriptJson, scenesToJson } from '@/lib/scriptParser';
import { fmtDuration, words } from '@/lib/format';
import { download } from '@/lib/backup';
import type { Project, Reel, Scene } from '@/types';
import SceneInspector from './SceneInspector';
import { ReelCanvas } from '@/engine/Canvas';
import { Stage } from '@/engine/Stage';
import { ResearchList } from './ResearchDesk';
import AiDirector from './AiDirector';

export default function ScriptEditor({ project, reel, onSelectReel }: { project: Project; reel: Reel; onSelectReel: (id: string) => void }) {
  const setScenes = useStore((s) => s.setScenes);
  const updateReel = useStore((s) => s.updateReel);
  const settings = useStore((s) => s.settings);
  const templates = useStore((s) => s.templates);
  const saveTemplate = useStore((s) => s.saveTemplate);
  const def = getSeries(project.series);

  const scenes = reel.scenes;
  const [selId, setSelId] = useState<string | undefined>(scenes[0]?.id);
  const [modal, setModal] = useState<null | 'import' | 'templates' | 'saveTpl' | 'add' | 'ai'>(null);
  const [showResearch, setShowResearch] = useState(false);
  const [replay, setReplay] = useState(0);
  const dragFrom = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const selIndex = Math.max(0, scenes.findIndex((s) => s.id === selId));
  const sel = scenes[selIndex];

  useEffect(() => {
    if (!scenes.find((s) => s.id === selId)) setSelId(scenes[0]?.id);
  }, [scenes, selId]);

  const commit = (next: Scene[]) => setScenes(project.id, reel.id, next);
  const patch = (id: string, p: Partial<Scene>) => commit(scenes.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= scenes.length || from === to) return;
    const next = [...scenes];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    commit(next);
  };
  const remove = (id: string) => commit(scenes.filter((s) => s.id !== id));
  const dup = (i: number) => {
    const c = { ...JSON.parse(JSON.stringify(scenes[i])), id: crypto.randomUUID() } as Scene;
    const next = [...scenes];
    next.splice(i + 1, 0, c);
    commit(next);
    setSelId(c.id);
  };
  const add = (p: Partial<Scene> = {}, at?: number) => {
    const s = createScene({ role: 'explanation', ...p });
    const next = [...scenes];
    next.splice(at === undefined ? selIndex + 1 : at, 0, s);
    if (!scenes.length) next.splice(0, next.length, s);
    commit(next);
    setSelId(s.id);
    setModal(null);
  };

  const dur = totalDuration(scenes);
  const spokenWords = scenes.reduce((a, s) => a + words(s.spoken), 0);

  return (
    <div>
      {/* toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className="input !w-auto" value={reel.id} onChange={(e) => onSelectReel(e.target.value)}>
          {project.reels.map((r) => (
            <option key={r.id} value={r.id}>
              Part {r.part} — {r.title}
            </option>
          ))}
        </select>
        <input className="input !w-64" value={reel.scriptTitle} onChange={(e) => updateReel(project.id, reel.id, { scriptTitle: e.target.value })} placeholder="Script title" />
        <span className="text-[12px] text-mute">
          {scenes.length} scenes · {fmtDuration(dur)} · {spokenWords} spoken words
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button className="btn !border-yellow/60 !text-yellow" onClick={() => setModal('ai')} data-testid="open-ai-director" title="Turn a full paragraph into a sequence of directed scenes">
            <Sparkles size={14} /> AI SCRIPT DIRECTOR
          </button>
          <button className="btn" onClick={() => setModal('import')}>
            <FileJson size={14} /> Import / paste
          </button>
          {scenes.length > 0 && (
            <button
              className="btn !text-red-400"
              title="Delete all scenes in this reel"
              onClick={() => {
                if (confirm(`Clear all ${scenes.length} scenes from this script? This cannot be undone.`)) commit([]);
              }}
            >
              <Trash2 size={14} /> Clear script
            </button>
          )}
          <button className="btn" onClick={() => setModal('templates')}>
            <Wand2 size={14} /> Templates
          </button>
          <button className={`btn ${showResearch ? '!border-yellow !text-yellow' : ''}`} onClick={() => setShowResearch((v) => !v)}>
            <BookOpen size={14} /> Research
          </button>
          {def.workspace === 'reel' && scenes.length > 0 && (
            <>
              <Link className="btn-primary" to={`/project/${project.id}/reel/${reel.id}/studio`}>
                <Clapperboard size={14} /> Studio
              </Link>
              <Link className="btn" to={`/project/${project.id}/reel/${reel.id}/record`} title="Open Recording Mode">
                <Video size={14} /> Record
              </Link>
            </>
          )}
        </div>
      </div>

      <div className={`grid gap-4 ${showResearch ? 'grid-cols-[250px_minmax(0,1fr)_300px_260px]' : 'grid-cols-[270px_minmax(0,1fr)_300px]'}`}>
        {/* scene list */}
        <div className="flex max-h-[calc(100vh-190px)] flex-col overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="label">Scenes</span>
            <button className="btn-ghost !px-2 !py-1" onClick={() => setModal('add')}>
              <Plus size={13} /> Add
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {scenes.map((s, i) => (
              <div
                key={s.id}
                draggable
                onDragStart={() => (dragFrom.current = i)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(i);
                }}
                onDragLeave={() => setDragOver(null)}
                onDrop={() => {
                  if (dragFrom.current !== null) move(dragFrom.current, i);
                  dragFrom.current = null;
                  setDragOver(null);
                }}
                onDragEnd={() => setDragOver(null)}
                onClick={() => setSelId(s.id)}
                className={`group mb-1.5 flex cursor-pointer gap-2 rounded-md border p-2 transition-colors ${s.id === sel?.id ? 'border-yellow bg-surface2' : 'border-transparent hover:bg-surface2'} ${dragOver === i ? '!border-t-yellow' : ''}`}
              >
                <div className="flex flex-col items-center gap-1 pt-0.5 text-mute">
                  <GripVertical size={13} className="cursor-grab" />
                  <span className="font-mono text-[10px]">{i + 1}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1">
                    <span className="rounded-sm px-1 py-px text-[9.5px] font-bold uppercase tracking-wide" style={{ background: s.visual.startsWith('face_camera') ? '#F05B52' : '#2A2D35', color: s.visual.startsWith('face_camera') ? '#101114' : '#A3A5AD' }}>
                      {VISUAL_META[s.visual].label}
                    </span>
                    <span className="text-[10px] text-mute">
                      {ROLE_LABEL[s.role]} · {s.duration}s
                    </span>
                  </div>
                  <div className="line-clamp-2 text-[12.5px] leading-snug">{s.spoken || s.onScreen || <span className="text-mute">{s.direction ? s.direction.slice(0, 70) : 'Empty scene'}</span>}</div>
                </div>
                <div className="flex flex-col opacity-0 group-hover:opacity-100">
                  <button className="text-mute hover:text-ink" onClick={(e) => (e.stopPropagation(), move(i, i - 1))} aria-label="Move up">
                    <ArrowUp size={13} />
                  </button>
                  <button className="text-mute hover:text-ink" onClick={(e) => (e.stopPropagation(), move(i, i + 1))} aria-label="Move down">
                    <ArrowDown size={13} />
                  </button>
                  <button className="text-mute hover:text-ink" onClick={(e) => (e.stopPropagation(), dup(i))} aria-label="Duplicate">
                    <Copy size={12} />
                  </button>
                  <button className="text-mute hover:text-red" onClick={(e) => (e.stopPropagation(), remove(s.id))} aria-label="Delete">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
            {!scenes.length && (
              <div className="p-4 text-center text-[12.5px] text-mute">
                No scenes yet.
                <div className="mt-3 flex flex-col gap-2">
                  <button className="btn-primary" onClick={() => setModal('import')}>
                    Paste a script
                  </button>
                  <button className="btn" onClick={() => add({}, 0)}>
                    Add blank scene
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* inspector */}
        <div className="card max-h-[calc(100vh-190px)] overflow-y-auto px-5 pb-6">{sel ? <SceneInspector scene={sel} onChange={(p) => patch(sel.id, p)} /> : <div className="py-16 text-center text-sm text-mute">Select or add a scene to edit it.</div>}</div>

        {/* preview */}
        <div className="flex flex-col gap-2">
          <div className="sticky top-4">
            <div className="overflow-hidden rounded-lg border border-line bg-black" style={{ aspectRatio: '9 / 16' }}>
              <ReelCanvas>
                <Stage scene={sel} playKey={`${sel?.id}:${replay}`} series={project.series} partLabel={`PART ${reel.part}`} projectTitle={project.title} index={selIndex} total={scenes.length} settings={settings} />
              </ReelCanvas>
            </div>
            <div className="mt-2 flex gap-2">
              <button className="btn flex-1" onClick={() => setReplay((r) => r + 1)}>
                <RotateCcw size={13} /> Replay scene
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              <button className="btn flex-1" onClick={() => setModal('saveTpl')} disabled={!scenes.length}>
                <Save size={13} /> Save as template
              </button>
              <button
                className="btn"
                disabled={!scenes.length}
                title="Export JSON"
                onClick={() => download(`${reel.scriptTitle || 'script'}.json`, scenesToJson(reel.scriptTitle, scenes), 'application/json')}
              >
                <FileJson size={13} />
              </button>
            </div>
          </div>
        </div>

        {showResearch && (
          <div className="card max-h-[calc(100vh-190px)] overflow-y-auto p-3">
            <div className="label mb-2">Research desk</div>
            <ResearchList project={project} compact onUseSource={(text) => sel && patch(sel.id, { source: text })} />
          </div>
        )}
      </div>

      {modal === 'ai' && (
        <AiDirector
          project={project}
          reelId={reel.id}
          existing={scenes.length}
          onClose={() => setModal(null)}
          onApply={(newScenes, title, mode) => {
            commit(mode === 'replace' ? newScenes : [...scenes, ...newScenes]);
            if (title) updateReel(project.id, reel.id, { scriptTitle: title });
            setSelId(newScenes[0]?.id);
            setModal(null);
          }}
        />
      )}
      {modal === 'import' && (
        <ImportModal
          existing={scenes.length}
          firstFace={def.workspace === 'reel'}
          onClose={() => setModal(null)}
          onApply={(newScenes, title, mode) => {
            commit(mode === 'replace' ? newScenes : [...scenes, ...newScenes]);
            if (title) updateReel(project.id, reel.id, { scriptTitle: title });
            setSelId(newScenes[0]?.id);
            setModal(null);
          }}
        />
      )}
      {modal === 'templates' && (
        <Modal title="Script templates" onClose={() => setModal(null)} wide>
          <TemplatesPane
            seriesId={project.series}
            templates={templates}
            onSkeleton={() => {
              commit([...scenes, ...getSeriesSkeleton(project.series)]);
              setModal(null);
            }}
            onLoad={(t, mode) => {
              const copy = t.scenes.map((s) => ({ ...JSON.parse(JSON.stringify(s)), id: crypto.randomUUID() }) as Scene);
              commit(mode === 'replace' ? copy : [...scenes, ...copy]);
              setModal(null);
            }}
          />
        </Modal>
      )}
      {modal === 'saveTpl' && <SaveTemplate onClose={() => setModal(null)} onSave={(n) => (saveTemplate(n, scenes, project.series), setModal(null))} defaultName={`${def.name} — ${reel.title}`} />}
      {modal === 'add' && <AddSceneModal series={project.series} onAdd={(p) => add(p)} onClose={() => setModal(null)} />}
    </div>
  );
}

import { beatScenes } from '@/data/series';
function getSeriesSkeleton(id: Project['series']) {
  return beatScenes(getSeries(id));
}

/* ----------------------------- import modal ------------------------ */

function ImportModal({ existing, firstFace, onClose, onApply }: { existing: number; firstFace: boolean; onClose: () => void; onApply: (s: Scene[], title: string | undefined, mode: 'replace' | 'append') => void }) {
  const [tab, setTab] = useState<'paragraph' | 'json'>('paragraph');
  const [text, setText] = useState('');
  const [json, setJson] = useState('');
  const [face, setFace] = useState(firstFace);
  const [merge, setMerge] = useState(false);
  const [mode, setMode] = useState<'replace' | 'append'>(existing ? 'append' : 'replace');

  const parsedP = useMemo(() => (text.trim() ? parseParagraph(text, { firstSceneFaceCamera: face, mergeShort: merge }) : []), [text, face, merge]);
  const parsedJ = useMemo(() => (json.trim() ? parseScriptJson(json) : null), [json]);
  const ready = tab === 'paragraph' ? parsedP.length > 0 : !!parsedJ?.ok;

  return (
    <Modal
      title="Import script"
      onClose={onClose}
      wide
      footer={
        <>
          {existing > 0 && (
            <select className="input !w-auto" value={mode} onChange={(e) => setMode(e.target.value as 'replace' | 'append')}>
              <option value="append">Add after existing scenes</option>
              <option value="replace">Replace existing scenes</option>
            </select>
          )}
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!ready} onClick={() => (tab === 'paragraph' ? onApply(parsedP, undefined, mode) : onApply(parsedJ!.scenes, parsedJ!.title, mode))}>
            Import {tab === 'paragraph' ? parsedP.length : parsedJ?.scenes.length ?? 0} scenes
          </button>
        </>
      }
    >
      <div className="mb-4 flex gap-1 rounded-md bg-bg p-1">
        {(['paragraph', 'json'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded px-3 py-1.5 text-[13px] font-medium ${tab === t ? 'bg-surface2 text-ink' : 'text-mute'}`}>
            {t === 'paragraph' ? 'Paragraph mode' : 'JSON mode'}
          </button>
        ))}
      </div>

      {tab === 'paragraph' ? (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Field label="Paste your full Hinglish script">
              <textarea className="input" rows={14} value={text} onChange={(e) => setText(e.target.value)} placeholder={PARAGRAPH_EXAMPLE} />
            </Field>
            <label className="mt-3 flex items-center gap-2 text-[13px] text-mute">
              <input type="checkbox" className="accent-[#F7D44A]" checked={face} onChange={(e) => setFace(e.target.checked)} /> Make scene 1 a face-camera scene
            </label>
            <label className="mt-2 flex items-center gap-2 text-[13px] text-mute">
              <input type="checkbox" className="accent-[#F7D44A]" checked={merge} onChange={(e) => setMerge(e.target.checked)} /> Merge very short sentences into the previous scene
            </label>
            <p className="mt-3 text-[12px] text-mute">Splits on . ? ! and ।, keeps decimals like 1.5 and “Rs.” intact. Edit, reorder and set visuals afterwards.</p>
          </div>
          <div>
            <div className="label mb-1.5">Preview — {parsedP.length} scenes</div>
            <div className="max-h-[360px] overflow-y-auto rounded-md border border-line bg-bg">
              {parsedP.map((s, i) => (
                <div key={s.id} className="flex gap-3 border-b border-line px-3 py-2 text-[12.5px] last:border-0">
                  <span className="w-5 font-mono text-[11px] text-mute">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div>{s.spoken}</div>
                    <div className="mt-0.5 text-[10.5px] text-mute">
                      {ROLE_LABEL[s.role]} · {VISUAL_META[s.visual].label} · {s.duration}s
                    </div>
                  </div>
                </div>
              ))}
              {!parsedP.length && <div className="p-6 text-center text-xs text-mute">Scenes appear here as you type.</div>}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Field label="Paste structured script JSON">
              <textarea className="input font-mono !text-xs" rows={16} value={json} onChange={(e) => setJson(e.target.value)} placeholder={JSON_EXAMPLE} spellCheck={false} />
            </Field>
            <button className="btn mt-2" onClick={() => setJson(JSON_EXAMPLE)}>
              <ClipboardCopy size={13} /> Load example
            </button>
          </div>
          <div>
            <div className="label mb-1.5">Result</div>
            {!parsedJ && <div className="rounded-md border border-dashed border-line p-6 text-center text-xs text-mute">Paste JSON to validate.</div>}
            {parsedJ && !parsedJ.ok && <div className="rounded-md border border-red/50 bg-red/10 p-3 text-[12.5px] text-red">{parsedJ.error}</div>}
            {parsedJ?.ok && (
              <div className="max-h-[360px] overflow-y-auto rounded-md border border-line bg-bg">
                {parsedJ.title && <div className="border-b border-line px-3 py-2 text-[13px] font-semibold">{parsedJ.title}</div>}
                {parsedJ.warnings.length > 0 && (
                  <div className="border-b border-line bg-yellow/10 px-3 py-2 text-[11.5px] text-yellow">
                    {parsedJ.warnings.map((w, i) => (
                      <div key={i}>{w}</div>
                    ))}
                  </div>
                )}
                {parsedJ.scenes.map((s, i) => (
                  <div key={s.id} className="flex gap-3 border-b border-line px-3 py-2 text-[12.5px] last:border-0">
                    <span className="w-5 font-mono text-[11px] text-mute">{i + 1}</span>
                    <div>
                      <div>{s.spoken || s.onScreen}</div>
                      <div className="mt-0.5 text-[10.5px] text-mute">
                        {ROLE_LABEL[s.role]} · {VISUAL_META[s.visual].label} · {s.duration}s
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-[11.5px] leading-relaxed text-mute">
              Per scene: <code>text</code> (spoken), <code>onScreen</code>, <code>type</code> (hook, explanation, question…), <code>visual</code> (any of the 30 layouts; the Layout gallery shows each one's data), <code>animation</code>, <code>transition</code>, <code>duration</code>, <code>direction</code>, <code>highlights</code>, <code>source</code>, <code>image</code>. Structured layouts take an object named after the layout (e.g. <code>funnel</code>, <code>rating</code>, <code>claim</code>).
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}

function TemplatesPane({ seriesId, templates, onLoad, onSkeleton }: { seriesId: Project['series']; templates: ReturnType<typeof useStore.getState>['templates']; onLoad: (t: ReturnType<typeof useStore.getState>['templates'][number], mode: 'replace' | 'append') => void; onSkeleton: () => void }) {
  const del = useStore((s) => s.deleteTemplate);
  const def = getSeries(seriesId);
  return (
    <div className="flex flex-col gap-5">
      <div className="card flex items-center justify-between p-4">
        <div>
          <div className="text-sm font-semibold">{def.name} story skeleton</div>
          <div className="text-[12px] text-mute">{def.beats.length} empty scenes following the series storytelling structure. No invented content.</div>
        </div>
        <button className="btn" onClick={onSkeleton}>
          Add to script
        </button>
      </div>
      <div>
        <div className="label mb-2">Your saved templates</div>
        {templates.length === 0 && <div className="rounded-md border border-dashed border-line p-6 text-center text-sm text-mute">Nothing saved yet. Use “Save as template” in the editor.</div>}
        <div className="flex flex-col gap-2">
          {templates.map((t) => (
            <div key={t.id} className="card flex items-center gap-3 p-3">
              <div className="flex-1">
                <div className="text-sm font-semibold">{t.name}</div>
                <div className="text-[11.5px] text-mute">{t.scenes.length} scenes</div>
              </div>
              <button className="btn" onClick={() => onLoad(t, 'append')}>Append</button>
              <button className="btn" onClick={() => onLoad(t, 'replace')}>Replace script</button>
              <button className="btn-ghost !text-red" onClick={() => del(t.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SaveTemplate({ onClose, onSave, defaultName }: { onClose: () => void; onSave: (n: string) => void; defaultName: string }) {
  const [n, setN] = useState(defaultName);
  return (
    <Modal
      title="Save script as template"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!n.trim()} onClick={() => onSave(n.trim())}>
            Save
          </button>
        </>
      }
    >
      <Field label="Template name">
        <input className="input" autoFocus value={n} onChange={(e) => setN(e.target.value)} />
      </Field>
    </Modal>
  );
}
