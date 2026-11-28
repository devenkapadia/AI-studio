import { useMemo, useRef, useState } from 'react';
import { Copy, Download, FolderOpen, Trash2, Upload } from 'lucide-react';
import { PageHeader, Empty, Modal } from '@/components/ui';
import { AssetGrid, Thumb, useAllAssets } from '@/components/AssetPicker';
import { useStore } from '@/store/useStore';
import { saveUpload, uploadToFolder, assetUrl } from '@/lib/assets';
import { ASSET_FOLDERS } from '@/types';
import { fmtDate } from '@/lib/format';

export default function AssetLibrary() {
  const { items, refresh, loading } = useAllAssets();
  const removeAsset = useStore((s) => s.removeAsset);
  const assets = useStore((s) => s.assets);
  const [folder, setFolder] = useState<string>('miscellaneous');
  const [msg, setMsg] = useState('');
  const [preview, setPreview] = useState<(typeof items)[number] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of items) c[i.folder] = (c[i.folder] ?? 0) + 1;
    return c;
  }, [items]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    let toDisk = 0;
    for (const f of Array.from(files)) {
      // In dev we can also write the file into public/assets/<folder>, so it lives in your project folder.
      const url = import.meta.env.DEV ? await uploadToFolder(f, folder) : null;
      if (url) toDisk++;
      else await saveUpload(f, folder);
    }
    refresh();
    setMsg(toDisk ? `${toDisk} file(s) saved into public/assets/${folder}/` : `${files.length} file(s) saved in this browser (IndexedDB)`);
    setTimeout(() => setMsg(''), 5000);
  };

  const openPreview = (i: (typeof items)[number]) => setPreview(i);

  return (
    <div className="mx-auto max-w-[1100px] px-10 py-10">
      <PageHeader eyebrow="Reusable across every project" title="Asset Library">
        <input ref={fileRef} type="file" multiple accept="image/*,video/*,application/pdf" className="hidden" onChange={(e) => (void upload(e.target.files), (e.target.value = ''))} />
        <select className="input !w-44" value={folder} onChange={(e) => setFolder(e.target.value)} title="Upload destination">
          {ASSET_FOLDERS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <button className="btn-primary" onClick={() => fileRef.current?.click()}>
          <Upload size={14} /> Upload to {folder}
        </button>
      </PageHeader>
      {msg && <div className="mb-4 rounded-md border border-green/40 bg-green/10 px-3 py-2 text-[13px] text-green">{msg}</div>}

      <div className="mb-6 grid grid-cols-4 gap-2 md:grid-cols-6">
        {ASSET_FOLDERS.map((f) => (
          <div key={f} className="rounded-md border border-line bg-surface px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[12px] font-medium">
              <FolderOpen size={12} className="text-mute" /> {f}
            </div>
            <div className="mt-0.5 text-[11px] text-mute">{counts[f] ?? 0} files</div>
          </div>
        ))}
      </div>

      <div className="mb-5 rounded-md border border-line bg-surface p-4 text-[12.5px] leading-relaxed text-mute">
        <b className="text-ink">Two sources, one library.</b> Files you drop into <code className="rounded bg-bg px-1 py-0.5">public/assets/&lt;folder&gt;/</code> appear here automatically (refresh to rescan). Files uploaded here are kept in your browser's IndexedDB
        — and during <code className="rounded bg-bg px-1 py-0.5">npm run dev</code> they are also written into the matching <code className="rounded bg-bg px-1 py-0.5">public/assets</code> folder so they travel with your project.
        {loading && ' Scanning…'}
        <button className="ml-2 text-yellow hover:underline" onClick={refresh}>
          Rescan
        </button>
      </div>

      <AssetGrid items={items} onPick={openPreview} />

      {!items.length && <div className="mt-4"><Empty title="Library is empty">Upload images, screenshots and video above, or drop files into the public/assets folders.</Empty></div>}

      {preview && (
        <Modal
          title={preview.name}
          onClose={() => setPreview(null)}
          wide
          footer={
            <>
              {preview.url && (
                <button className="btn" onClick={() => void navigator.clipboard.writeText(preview.url!)}>
                  <Copy size={13} /> Copy path
                </button>
              )}
              {preview.assetId && (
                <>
                  <button
                    className="btn"
                    onClick={async () => {
                      const u = await assetUrl(preview.assetId!);
                      if (!u) return;
                      const a = document.createElement('a');
                      a.href = u;
                      a.download = preview.name;
                      a.click();
                    }}
                  >
                    <Download size={13} /> Download
                  </button>
                  <button
                    className="btn !text-red"
                    onClick={async () => {
                      await removeAsset(preview.assetId!);
                      setPreview(null);
                    }}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </>
              )}
            </>
          }
        >
          <div className="flex max-h-[60vh] items-center justify-center overflow-hidden rounded-md bg-black">
            {preview.kind === 'video' ? <PreviewVideo assetId={preview.assetId} url={preview.url} /> : <Thumb assetId={preview.assetId} url={preview.url} kind={preview.kind} className="max-h-[60vh] w-full !object-contain" />}
          </div>
          <div className="mt-3 text-xs text-mute">
            Folder: {preview.folder} · {preview.source === 'upload' ? `Uploaded ${fmtDate(assets.find((a) => a.id === preview.assetId)?.createdAt)} (browser storage)` : 'From public/assets'}
          </div>
        </Modal>
      )}
    </div>
  );
}

import { useAssetUrl } from '@/lib/assets';
function PreviewVideo({ assetId, url }: { assetId?: string; url?: string }) {
  const src = useAssetUrl(assetId, url);
  return <video src={src} controls className="max-h-[60vh]" />;
}
