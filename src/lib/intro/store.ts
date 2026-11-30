import { create } from 'zustand';
import { kvGet, kvSet } from '@/lib/db';
import { DEFAULT_CONFIG, mergeConfig, type ConceptId, type FormatId, type IntroConfig } from './config';
import { DEFAULT_CROP, type DpCrop } from './render';

const KEY = 'introStudio.v1';

/** Bundled default picture (public/intro/dp.jpeg), used until the user uploads or removes one. */
const DEFAULT_DP = { url: `${import.meta.env.BASE_URL}intro/dp.jpeg`, name: 'dp.jpeg' };
/** Head and shoulders of the bundled photo inside the circle (the face sits near x 0.47, y 0.15 of the file). */
export const DEFAULT_DP_CROP: DpCrop = { zoom: 2.3, cx: 0.47, cy: 0.2 };

async function loadDefaultDp(): Promise<{ blob: Blob; name: string } | null> {
  try {
    const r = await fetch(DEFAULT_DP.url);
    if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) return null;
    return { blob: await r.blob(), name: DEFAULT_DP.name };
  } catch {
    return null;
  }
}

/** What is saved in the browser (IndexedDB `kv`). The original upload is kept untouched next to the crop choice. */
interface Persisted {
  cfg: IntroConfig;
  fmt: FormatId;
  selected: ConceptId | null;
  useDp: Partial<Record<ConceptId, boolean>>;
  crop: DpCrop;
  dp?: { blob: Blob; name: string };
  /** True once the user removed the picture, so the bundled default is not put back on the next load. */
  dpRemoved?: boolean;
}

interface IntroState {
  ready: boolean;
  cfg: IntroConfig;
  fmt: FormatId;
  /** The favourite concept. */
  selected: ConceptId | null;
  /** Per-concept: show the image variant (only matters when an image is uploaded). */
  useDp: Partial<Record<ConceptId, boolean>>;
  crop: DpCrop;
  dp: { blob: Blob; name: string } | null;
  dpRemoved: boolean;
  load: () => Promise<void>;
  setCfg: (patch: (c: IntroConfig) => IntroConfig) => void;
  resetCfg: () => void;
  setFmt: (f: FormatId) => void;
  select: (id: ConceptId | null) => void;
  setUseDp: (id: ConceptId, on: boolean) => void;
  setAllUseDp: (on: boolean) => void;
  setDp: (dp: { blob: Blob; name: string } | null) => void;
  setCrop: (c: DpCrop) => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;
function persist(s: IntroState) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const p: Persisted = { cfg: s.cfg, fmt: s.fmt, selected: s.selected, useDp: s.useDp, crop: s.crop, dp: s.dp ?? undefined, dpRemoved: s.dpRemoved };
    void kvSet(KEY, p).catch(() => undefined);
  }, 250);
}

export const useIntro = create<IntroState>((set, get) => {
  const upd = (patch: Partial<IntroState>) => {
    set(patch);
    persist(get());
  };
  return {
    ready: false,
    cfg: DEFAULT_CONFIG,
    fmt: 'vertical',
    selected: null,
    useDp: {},
    crop: DEFAULT_CROP,
    dp: null,
    dpRemoved: false,
    async load() {
      if (get().ready) return;
      let p: Persisted | undefined;
      try {
        p = await kvGet<Persisted>(KEY);
      } catch {
        /* first run, or storage unavailable: defaults are fine */
      }
      if (p) {
        set({
          cfg: mergeConfig(p.cfg),
          fmt: p.fmt === 'square' ? 'square' : 'vertical',
          selected: p.selected ?? null,
          useDp: p.useDp ?? {},
          crop: { ...DEFAULT_CROP, ...(p.crop ?? {}) },
          dp: p.dp?.blob ? p.dp : null,
          dpRemoved: !!p.dpRemoved,
        });
      }
      if (!get().dp && !get().dpRemoved) {
        const d = await loadDefaultDp();
        if (d) set({ dp: d, crop: DEFAULT_DP_CROP });
      }
      set({ ready: true });
    },
    setCfg: (patch) => upd({ cfg: patch(get().cfg) }),
    resetCfg: () => upd({ cfg: DEFAULT_CONFIG }),
    setFmt: (fmt) => upd({ fmt }),
    select: (selected) => upd({ selected }),
    setUseDp: (id, on) => upd({ useDp: { ...get().useDp, [id]: on } }),
    setAllUseDp: (on) =>
      upd({ useDp: { 'idea-to-reality': on, 'personal-brand': on, 'business-equation': on, 'unfiltered-stamp': on, 'lens-reveal': on } }),
    setDp: (dp) => upd({ dp, crop: DEFAULT_CROP, dpRemoved: dp === null }),
    setCrop: (crop) => upd({ crop }),
  };
});

/** Whether a concept should draw the image: an image exists and the concept's toggle is on (default on). */
export const wantsDp = (useDp: IntroState['useDp'], id: ConceptId) => useDp[id] !== false;
