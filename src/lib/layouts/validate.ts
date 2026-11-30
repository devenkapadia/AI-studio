/**
 * Scene validation for ALL layouts (old and new), driven by the registry.
 *
 * Two entry points that share one implementation:
 *   validateRawScene(raw, visual)   untrusted script JSON (used by the importer)
 *   validateScene(scene)            a stored Scene (used by the inspector)
 *
 * Validation is advisory — it never blocks an import and never rewrites data, so existing scripts keep loading.
 */
import type { Scene, TransitionStyle, VisualType } from '@/types';
import { LAYOUTS } from './registry';
import type { LayoutDef } from './def';
import { coerce, validate, type Issue } from './schema';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export const TRANSITIONS: TransitionStyle[] = ['fade', 'slide', 'zoom', 'wipe', 'cut'];

/** Finds a layout's data inside a raw script-JSON scene, accepting every spelling the importer accepts. */
export function rawDataFor(def: LayoutDef, raw: Record<string, unknown>): unknown {
  const d = def.data;
  if (!d) return undefined;
  for (const k of [d.key, ...d.rawKeys]) if (raw[k] !== undefined) return raw[k];
  if (d.where === 'layoutData') {
    for (const holder of [raw.layoutData, raw.layout_data]) if (isObj(holder) && holder[def.id] !== undefined) return holder[def.id];
  }
  return undefined;
}

interface Input {
  def: LayoutDef;
  data: unknown;
  spoken: string;
  onScreen: string;
  hasMedia: boolean;
  transition?: string;
  /** import = expected to be incomplete (media is attached afterwards); stored = in the editor */
  mode: 'import' | 'stored';
}

function run(i: Input): Issue[] {
  const { def } = i;
  const out: Issue[] = [];
  const add = (level: Issue['level'], message: string, path = '') => out.push({ level, message, path });
  const d = def.data;

  if (d) {
    const missing = i.data === undefined || i.data === null;
    if (missing) {
      if (d.required) add('error', `Visual "${def.id}" needs a "${d.key}" object, otherwise it renders empty.`, d.key);
    } else {
      validate(d.schema, i.data, d.key, { strictKeys: def.isNew }, out);
    }
  }

  if (def.text === 'required' && !i.spoken.trim() && !i.onScreen.trim()) {
    add('warn', `"${def.label}" shows the scene's on-screen text (or spoken line) — both are empty.`, 'onScreen');
  }
  if (def.needsMedia && !i.hasMedia) add(i.mode === 'stored' ? 'warn' : 'info', `"${def.label}" needs an image or video — attach one in the editor (a placeholder shows until then).`, 'media');

  if (i.transition && (TRANSITIONS as string[]).includes(i.transition) && !def.transitions.includes(i.transition as TransitionStyle)) {
    add('info', `Transition "${i.transition}" is unusual for "${def.label}"; suggested: ${def.transitions.join(', ')}.`, 'transition');
  }

  if (def.check) {
    const present = !(i.data === undefined || i.data === null);
    const coerced = d && present ? coerce(d.schema, i.data, { ids: 'index' }) : undefined;
    def.check({ data: coerced, spoken: i.spoken, onScreen: i.onScreen, hasMedia: i.hasMedia }, add);
  }
  return out;
}

export function validateRawScene(raw: Record<string, unknown>, visual: VisualType): Issue[] {
  const def = LAYOUTS[visual];
  const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
  return run({
    def,
    data: rawDataFor(def, raw),
    spoken: str(raw.spoken ?? raw.text ?? raw.dialogue ?? raw.voiceover),
    onScreen: str(raw.onScreen ?? raw.on_screen ?? raw.screenText ?? raw.screen_text ?? raw.overlay),
    hasMedia: !!(raw.image ?? raw.media ?? raw.video),
    transition: typeof raw.transition === 'string' ? raw.transition.trim().toLowerCase() : undefined,
    mode: 'import',
  });
}

export function validateScene(scene: Scene): Issue[] {
  const def = LAYOUTS[scene.visual];
  if (!def) return [{ level: 'error', path: 'visual', message: `Unknown visual "${scene.visual}".` }];
  const data = !def.data ? undefined : def.data.where === 'layoutData' ? (scene.layoutData as Record<string, unknown> | undefined)?.[def.id] : (scene as unknown as Record<string, unknown>)[def.data.key];
  return run({
    def,
    data,
    spoken: scene.spoken ?? '',
    onScreen: scene.onScreen ?? '',
    hasMedia: !!(scene.media || scene.media2),
    transition: scene.transition,
    mode: 'stored',
  });
}

