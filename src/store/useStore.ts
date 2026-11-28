import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  type AssetMeta,
  type Project,
  type Question,
  type Reel,
  type Scene,
  type ScriptTemplate,
  type SeriesId,
  type Settings,
  type Status,
  type Supplier,
} from '@/types';
import { dbDelete, dbGetAll, dbPut, kvGet, kvSet } from '@/lib/db';
import { uid } from '@/lib/ids';
import { beatScenes, getSeries } from '@/data/series';
import { createScene } from '@/lib/scenes';

export const DEFAULT_QUESTIONS = [
  'What is your minimum order quantity?',
  'Can you provide samples?',
  'What is the price for 100, 500 and 1,000 units?',
  'Can you customize the product?',
  'Do you provide private labelling?',
  'What are the packaging costs?',
  'What are the delivery timelines?',
  'Do you have any existing clients?',
];

interface State {
  ready: boolean;
  projects: Project[];
  assets: AssetMeta[];
  questions: Question[];
  templates: ScriptTemplate[];
  settings: Settings;
  saving: boolean;
  lastSaved: number | null;

  init: () => Promise<void>;

  createProject: (p: {
    title: string;
    businessName: string;
    location: string;
    category: string;
    series: SeriesId;
    reelTitles?: string[];
    scaffold?: boolean;
    tags?: string[];
  }) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  setField: (id: string, key: string, value: string) => void;
  deleteProject: (id: string) => void;
  duplicateProject: (id: string) => Project | undefined;
  setStatus: (id: string, status: Status) => void;

  addReel: (projectId: string, title?: string, scenes?: Scene[]) => Reel | undefined;
  updateReel: (projectId: string, reelId: string, patch: Partial<Reel>) => void;
  deleteReel: (projectId: string, reelId: string) => void;
  duplicateReel: (projectId: string, reelId: string) => Reel | undefined;
  setScenes: (projectId: string, reelId: string, scenes: Scene[]) => void;

  addSupplier: (projectId: string, partial?: Partial<Supplier>) => Supplier | undefined;
  updateSupplier: (projectId: string, supplierId: string, patch: Partial<Supplier>) => void;
  deleteSupplier: (projectId: string, supplierId: string) => void;

  addAsset: (meta: AssetMeta, blob: Blob) => Promise<void>;
  removeAsset: (id: string) => Promise<void>;

  setQuestions: (q: Question[]) => void;
  saveTemplate: (name: string, scenes: Scene[], series?: SeriesId) => void;
  deleteTemplate: (id: string) => void;
  setSettings: (patch: Partial<Settings>) => void;

  replaceAll: (data: { projects: Project[]; questions?: Question[]; templates?: ScriptTemplate[]; settings?: Settings }) => Promise<void>;
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();

export const useStore = create<State>((set, get) => {
  const touchSaved = () => set({ saving: false, lastSaved: Date.now() });

  const persistProject = (id: string) => {
    set({ saving: true });
    clearTimeout(timers.get(id));
    timers.set(
      id,
      setTimeout(async () => {
        const p = get().projects.find((x) => x.id === id);
        try {
          if (p) await dbPut('projects', p);
        } finally {
          touchSaved();
        }
      }, 350),
    );
  };

  const mutate = (id: string, fn: (p: Project) => Project) => {
    set((s) => ({
      projects: s.projects.map((p) => (p.id === id ? { ...fn(p), updatedAt: Date.now() } : p)),
    }));
    persistProject(id);
  };

  const mutateReel = (pid: string, rid: string, fn: (r: Reel) => Reel) =>
    mutate(pid, (p) => ({ ...p, reels: p.reels.map((r) => (r.id === rid ? { ...fn(r), updatedAt: Date.now() } : r)) }));

  return {
    ready: false,
    projects: [],
    assets: [],
    questions: DEFAULT_QUESTIONS.map((text) => ({ id: uid(), text })),
    templates: [],
    settings: DEFAULT_SETTINGS,
    saving: false,
    lastSaved: null,

    async init() {
      if (get().ready) return;
      try {
        const [projects, assets, questions, templates, settings] = await Promise.all([
          dbGetAll<Project>('projects'),
          dbGetAll<AssetMeta>('assetMeta'),
          kvGet<Question[]>('questions'),
          kvGet<ScriptTemplate[]>('templates'),
          kvGet<Settings>('settings'),
        ]);
        set({
          projects: projects.sort((a, b) => b.updatedAt - a.updatedAt),
          assets: assets.sort((a, b) => b.createdAt - a.createdAt),
          questions: questions ?? get().questions,
          templates: templates ?? [],
          settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}) },
          ready: true,
        });
        if (!questions) void kvSet('questions', get().questions);
      } catch (e) {
        console.error('Failed to load local database', e);
        set({ ready: true });
      }
    },

    createProject({ title, businessName, location, category, series, reelTitles, scaffold = true, tags = [] }) {
      const def = getSeries(series);
      const now = Date.now();
      const titles = reelTitles?.length ? reelTitles : def.defaultReels;
      const reels: Reel[] = titles.map((t, i) => ({
        id: uid(),
        part: i + 1,
        title: t,
        status: 'Idea',
        scriptTitle: title,
        scenes: scaffold && def.workspace === 'reel' && i === 0 ? beatScenes(def) : [],
        caption: '',
        sources: [],
        createdAt: now,
        updatedAt: now,
      }));
      const project: Project = {
        id: uid(),
        title,
        businessName,
        location,
        category,
        series,
        status: 'Idea',
        tags,
        fields: {},
        researchNotes: '',
        research: [],
        attachments: [],
        timeline: [],
        reels,
        suppliers: [],
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({ projects: [project, ...s.projects] }));
      persistProject(project.id);
      return project;
    },

    updateProject: (id, patch) => mutate(id, (p) => ({ ...p, ...patch })),
    setField: (id, key, value) => mutate(id, (p) => ({ ...p, fields: { ...p.fields, [key]: value } })),
    setStatus: (id, status) => mutate(id, (p) => ({ ...p, status })),

    deleteProject(id) {
      clearTimeout(timers.get(id));
      set((s) => ({ projects: s.projects.filter((p) => p.id !== id) }));
      void dbDelete('projects', id);
    },

    duplicateProject(id) {
      const src = get().projects.find((p) => p.id === id);
      if (!src) return;
      const now = Date.now();
      const copy: Project = JSON.parse(JSON.stringify(src));
      copy.id = uid();
      copy.title = `${src.title} (copy)`;
      copy.status = 'Idea';
      copy.createdAt = now;
      copy.updatedAt = now;
      copy.reels = copy.reels.map((r) => ({
        ...r,
        id: uid(),
        status: 'Idea' as Status,
        publishedAt: undefined,
        instagramUrl: undefined,
        scenes: r.scenes.map((s) => ({ ...s, id: uid() })),
        createdAt: now,
        updatedAt: now,
      }));
      set((s) => ({ projects: [copy, ...s.projects] }));
      persistProject(copy.id);
      return copy;
    },

    addReel(projectId, title, scenes) {
      const p = get().projects.find((x) => x.id === projectId);
      if (!p) return;
      const now = Date.now();
      const part = Math.max(0, ...p.reels.map((r) => r.part)) + 1;
      const reel: Reel = {
        id: uid(),
        part,
        title: title ?? `Part ${part}`,
        status: 'Idea',
        scriptTitle: p.title,
        scenes: scenes ?? [],
        caption: '',
        sources: [],
        createdAt: now,
        updatedAt: now,
      };
      mutate(projectId, (x) => ({ ...x, reels: [...x.reels, reel] }));
      return reel;
    },
    updateReel: (pid, rid, patch) => mutateReel(pid, rid, (r) => ({ ...r, ...patch })),
    deleteReel: (pid, rid) => mutate(pid, (p) => ({ ...p, reels: p.reels.filter((r) => r.id !== rid) })),
    duplicateReel(pid, rid) {
      const p = get().projects.find((x) => x.id === pid);
      const src = p?.reels.find((r) => r.id === rid);
      if (!p || !src) return;
      const now = Date.now();
      const copy: Reel = {
        ...JSON.parse(JSON.stringify(src)),
        id: uid(),
        part: Math.max(...p.reels.map((r) => r.part)) + 1,
        title: `${src.title} (copy)`,
        status: 'Idea',
        publishedAt: undefined,
        instagramUrl: undefined,
        createdAt: now,
        updatedAt: now,
      };
      copy.scenes = copy.scenes.map((s) => ({ ...s, id: uid() }));
      mutate(pid, (x) => ({ ...x, reels: [...x.reels, copy] }));
      return copy;
    },
    setScenes: (pid, rid, scenes) => mutateReel(pid, rid, (r) => ({ ...r, scenes })),

    addSupplier(projectId, partial) {
      const sup: Supplier = {
        id: uid(),
        name: 'New supplier',
        contact: '',
        website: '',
        location: '',
        product: '',
        moq: 0,
        unitPrice: 0,
        sampleCost: 0,
        customization: '',
        packagingCost: 0,
        shipping: 0,
        leadTime: '',
        paymentTerms: '',
        capacity: '',
        notes: '',
        tiers: [],
        convo: [],
        createdAt: Date.now(),
        ...partial,
      };
      mutate(projectId, (p) => ({ ...p, suppliers: [...p.suppliers, sup] }));
      return sup;
    },
    updateSupplier: (pid, sid, patch) =>
      mutate(pid, (p) => ({ ...p, suppliers: p.suppliers.map((s) => (s.id === sid ? { ...s, ...patch } : s)) })),
    deleteSupplier: (pid, sid) => mutate(pid, (p) => ({ ...p, suppliers: p.suppliers.filter((s) => s.id !== sid) })),

    async addAsset(meta, blob) {
      await dbPut('blobs', { id: meta.id, blob });
      await dbPut('assetMeta', meta);
      set((s) => ({ assets: [meta, ...s.assets] }));
    },
    async removeAsset(id) {
      await dbDelete('blobs', id);
      await dbDelete('assetMeta', id);
      set((s) => ({ assets: s.assets.filter((a) => a.id !== id) }));
    },

    setQuestions(q) {
      set({ questions: q });
      void kvSet('questions', q);
    },
    saveTemplate(name, scenes, series) {
      const t: ScriptTemplate = {
        id: uid(),
        name,
        series,
        scenes: JSON.parse(JSON.stringify(scenes)),
        createdAt: Date.now(),
      };
      const templates = [t, ...get().templates];
      set({ templates });
      void kvSet('templates', templates);
    },
    deleteTemplate(id) {
      const templates = get().templates.filter((t) => t.id !== id);
      set({ templates });
      void kvSet('templates', templates);
    },
    setSettings(patch) {
      const settings = { ...get().settings, ...patch };
      set({ settings });
      void kvSet('settings', settings);
    },

    async replaceAll(data) {
      for (const p of get().projects) await dbDelete('projects', p.id);
      for (const p of data.projects) await dbPut('projects', p);
      const questions = data.questions ?? get().questions;
      const templates = data.templates ?? get().templates;
      const settings = data.settings ?? get().settings;
      await kvSet('questions', questions);
      await kvSet('templates', templates);
      await kvSet('settings', settings);
      set({ projects: data.projects, questions, templates, settings });
    },
  };
});

export function useProject(id: string | undefined): Project | undefined {
  return useStore((s) => s.projects.find((p) => p.id === id));
}

export { createScene };
