import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Film, Image as ImageIcon, Search, Upload } from 'lucide-react';
import { Modal } from './ui';
import { useStore } from '@/store/useStore';
import { fetchManifest, saveUpload, useAssetUrl, uploadToFolder, type LibraryFile } from '@/lib/assets';
import { ASSET_FOLDERS } from '@/types';
import { defaultMedia } from '@/lib/scenes';
import type { MediaRef } from '@/types';

export function Thumb({ assetId, url, kind, className = '' }: { assetId?: string; url?: string; kind: 'image' | 'video' | 'pdf' | 'file'; className?: string }) {
  const src = useAssetUrl(assetId, url);
  if (kind === 'pdf' || kind === 'file') {
    return (
      <div className={`flex items-center justify-center bg-surface2 text-mute ${className}`}>
        <FileText size={22} />
      </div>
    );
  }
  if (!src) return <div className={`bg-surface2 ${className}`} />;
  if (kind === 'video') return <video src={src} className={`object-cover ${className}`} muted preload="metadata" />;
  return <img src={src} alt="" className={`object-cover ${className}`} loading="lazy" draggable={false} />;
}

interface Item {
  key: string;
  name: string;
  kind: 'image' | 'video' | 'pdf' | 'file';
  folder: string;
  assetId?: string;
  url?: string;
  source: 'library' | 'upload';
}

export function useAllAssets(): { items: Item[]; refresh: () => void; loading: boolean } {
  const uploads = useStore((s) => s.assets);
  const [lib, setLib] = useState<LibraryFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setLoading(true);
    void fetchManifest().then((l) => {
      setLib(l);
      setLoading(false);
    });
  }, [tick]);
  const items = useMemo<Item[]>(
    () => [
      ...uploads.filter((a) => a.folder !== 'voice').map((a) => ({ key: 'u:' + a.id, name: a.name, kind: a.kind, folder: a.folder, assetId: a.id, source: 'upload' as const })),
      ...lib.map((l) => ({ key: 'l:' + l.url, name: l.name, kind: l.kind, folder: l.folder, url: l.url, source: 'library' as const })),
    ],
    [uploads, lib],
  );
  return { items, refresh: () => setTick((t) => t + 1), loading };
}

export function AssetGrid({
  items,
  onPick,
  filterKinds,
  selected,
}: {
  items: Item[];
  onPick: (i: Item) => void;
  filterKinds?: ('image' | 'video' | 'pdf' | 'file')[];
  selected?: string;
}) {
  const [folder, setFolder] = useState('all');
  const [q, setQ] = useState('');
  const shown = items.filter((i) => (!filterKinds || filterKinds.includes(i.kind)) && (folder === 'all' || i.folder === folder) && i.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input className="input !pl-8" placeholder="Search assets…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !w-44" value={folder} onChange={(e) => setFolder(e.target.value)}>
          <option value="all">All folders</option>
          {ASSET_FOLDERS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      {shown.length === 0 ? (
        <div className="rounded-md border border-dashed border-line py-10 text-center text-sm text-mute">No assets here yet.</div>
      ) : (
        <div className="grid max-h-[52vh] grid-cols-4 gap-2.5 overflow-y-auto pr-1">
          {shown.map((i) => (
            <button
              key={i.key}
              onClick={() => onPick(i)}
              className={`group relative aspect-square overflow-hidden rounded-md border bg-surface2 text-left transition-colors hover:border-yellow ${selected === (i.assetId ?? i.url) ? 'border-yellow' : 'border-line'}`}
              title={i.name}
            >
              <Thumb assetId={i.assetId} url={i.url} kind={i.kind} className="h-full w-full" />
              <div className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-5 text-[10.5px]">{i.name}</div>
              {i.kind === 'video' && <Film size={14} className="absolute right-1.5 top-1.5 text-ink drop-shadow" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Pick (or upload) an image/video and return a MediaRef. */
export function MediaPickerModal({ onClose, onPick, kinds = ['image', 'video'] }: { onClose: () => void; onPick: (m: MediaRef) => void; kinds?: ('image' | 'video')[] }) {
  const { items, refresh } = useAllAssets();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const accept = kinds.map((k) => `${k}/*`).join(',');

  const pick = (i: Item) => onPick(defaultMedia(i.name, i.kind === 'video' ? 'video' : 'image', { assetId: i.assetId, url: i.url }));

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const f = files[0];
    const meta = await saveUpload(f, 'miscellaneous');
    setBusy(false);
    refresh();
    onPick(defaultMedia(meta.name, meta.kind === 'video' ? 'video' : 'image', { assetId: meta.id }));
  };

  return (
    <Modal
      title="Choose image or video"
      onClose={onClose}
      wide
      footer={
        <>
          <input ref={fileRef} type="file" accept={accept} className="hidden" onChange={(e) => void upload(e.target.files)} />
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload size={14} /> {busy ? 'Uploading…' : 'Upload from computer'}
          </button>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <AssetGrid items={items} onPick={pick} filterKinds={kinds} />
    </Modal>
  );
}

export function KindIcon({ kind, size = 14 }: { kind: string; size?: number }) {
  if (kind === 'video') return <Film size={size} />;
  if (kind === 'image') return <ImageIcon size={size} />;
  return <FileText size={size} />;
}

export { uploadToFolder };
