import { dbGetAll } from './db';
import { useStore } from '@/store/useStore';
import type { AssetMeta, Project, Question, ScriptTemplate, Settings } from '@/types';

/** `app` and the IndexedDB name keep the original id 'business-actually' on purpose: renaming them would orphan saved data and old backups. */
interface BackupFile {
  app: 'business-actually';
  version: 1;
  exportedAt: string;
  projects: Project[];
  questions: Question[];
  templates: ScriptTemplate[];
  settings: Settings;
  assets: (AssetMeta & { data?: string })[];
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

async function dataUrlToBlob(u: string): Promise<Blob> {
  return (await fetch(u)).blob();
}

export function download(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function exportBackup(includeAssets = true): Promise<number> {
  const s = useStore.getState();
  const assets: BackupFile['assets'] = [];
  if (includeAssets) {
    const blobs = await dbGetAll<{ id: string; blob: Blob }>('blobs');
    const byId = new Map(blobs.map((b) => [b.id, b.blob]));
    for (const meta of s.assets) {
      const b = byId.get(meta.id);
      assets.push({ ...meta, data: b ? await blobToDataUrl(b) : undefined });
    }
  } else {
    assets.push(...s.assets);
  }
  const file: BackupFile = {
    app: 'business-actually',
    version: 1,
    exportedAt: new Date().toISOString(),
    projects: s.projects,
    questions: s.questions,
    templates: s.templates,
    settings: s.settings,
    assets,
  };
  const stamp = new Date().toISOString().slice(0, 10);
  download(`business-unfiltered-backup-${stamp}.json`, JSON.stringify(file), 'application/json');
  return s.projects.length;
}

export async function importBackup(text: string, mode: 'replace' | 'merge'): Promise<{ projects: number; assets: number }> {
  const data = JSON.parse(text) as BackupFile;
  if (data.app !== 'business-actually' || !Array.isArray(data.projects)) throw new Error('Not a BUSINESS UNFILTERED backup file.');
  const store = useStore.getState();

  let assetCount = 0;
  const known = new Set(store.assets.map((a) => a.id));
  for (const a of data.assets ?? []) {
    if (!a.data || known.has(a.id)) continue;
    const { data: d, ...meta } = a;
    await store.addAsset(meta, await dataUrlToBlob(d!));
    assetCount++;
  }

  if (mode === 'replace') {
    await store.replaceAll({ projects: data.projects, questions: data.questions, templates: data.templates, settings: data.settings });
  } else {
    const have = new Set(store.projects.map((p) => p.id));
    const merged = [...store.projects, ...data.projects.filter((p) => !have.has(p.id))];
    await store.replaceAll({ projects: merged });
  }
  return { projects: data.projects.length, assets: assetCount };
}
