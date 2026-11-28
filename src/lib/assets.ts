import { useEffect, useState } from 'react';
import { dbGet } from './db';
import { uid } from './ids';
import { useStore } from '@/store/useStore';
import type { AssetMeta, MediaRef } from '@/types';

const urlCache = new Map<string, string>();

/** Resolves an uploaded asset (IndexedDB blob) to an object URL. */
export async function assetUrl(assetId: string): Promise<string | undefined> {
  const hit = urlCache.get(assetId);
  if (hit) return hit;
  const row = await dbGet<{ id: string; blob: Blob }>('blobs', assetId);
  if (!row) return undefined;
  const u = URL.createObjectURL(row.blob);
  urlCache.set(assetId, u);
  return u;
}

export function invalidateAssetUrl(assetId: string) {
  const u = urlCache.get(assetId);
  if (u) URL.revokeObjectURL(u);
  urlCache.delete(assetId);
}

export function useAssetUrl(assetId?: string, url?: string): string | undefined {
  const [resolved, setResolved] = useState<string | undefined>(() => (assetId ? urlCache.get(assetId) : url));
  useEffect(() => {
    let live = true;
    if (assetId) {
      void assetUrl(assetId).then((u) => live && setResolved(u));
    } else {
      setResolved(url);
    }
    return () => {
      live = false;
    };
  }, [assetId, url]);
  return resolved;
}

export function useMediaUrl(m?: MediaRef): string | undefined {
  return useAssetUrl(m?.assetId, m?.url);
}

export function kindFromMime(mime: string, name = ''): AssetMeta['kind'] {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  return 'file';
}

export async function saveUpload(file: File, folder = 'miscellaneous'): Promise<AssetMeta> {
  const meta: AssetMeta = {
    id: uid(),
    name: file.name,
    folder,
    kind: kindFromMime(file.type, file.name),
    mime: file.type || 'application/octet-stream',
    size: file.size,
    createdAt: Date.now(),
  };
  await useStore.getState().addAsset(meta, file);
  return meta;
}

/** Read an image from the clipboard (paste screenshots straight in). */
export function filesFromClipboard(e: ClipboardEvent | React.ClipboardEvent): File[] {
  const items = (e as ClipboardEvent).clipboardData?.items;
  const out: File[] = [];
  if (!items) return out;
  for (const it of Array.from(items)) {
    if (it.kind === 'file') {
      const f = it.getAsFile();
      if (f) out.push(f);
    }
  }
  return out;
}

/* ------------------- public/assets manifest (library) --------------- */

export interface LibraryFile {
  name: string;
  url: string;
  kind: 'image' | 'video' | 'pdf';
  folder: string;
}

export async function fetchManifest(): Promise<LibraryFile[]> {
  try {
    const r = await fetch('/assets-manifest.json', { cache: 'no-store' });
    if (!r.ok) return [];
    const j = (await r.json()) as { folders: Record<string, { name: string; url: string; kind: LibraryFile['kind'] }[]> };
    return Object.entries(j.folders).flatMap(([folder, files]) => files.map((f) => ({ ...f, folder })));
  } catch {
    return [];
  }
}

/** Dev only: write a file directly into public/assets/<folder>. */
export async function uploadToFolder(file: File, folder: string): Promise<string | null> {
  try {
    const r = await fetch(`/__upload?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(file.name)}`, {
      method: 'POST',
      body: file,
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { url: string };
    return j.url;
  } catch {
    return null;
  }
}
