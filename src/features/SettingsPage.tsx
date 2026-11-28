import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { useStore } from '@/store/useStore';
import { exportBackup, importBackup } from '@/lib/backup';

export default function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const projects = useStore((s) => s.projects);
  const assets = useStore((s) => s.assets);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [withAssets, setWithAssets] = useState(true);
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    setBusy(true);
    try {
      const n = await exportBackup(withAssets);
      setMsg({ ok: true, text: `Exported ${n} projects${withAssets ? ` and ${assets.length} uploaded assets` : ''}.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  };

  const doImport = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    if (mode === 'replace' && !confirm('Replace ALL current projects with the backup contents?')) return;
    setBusy(true);
    try {
      const r = await importBackup(await f.text(), mode);
      setMsg({ ok: true, text: `Imported ${r.projects} projects (${r.assets} new assets).` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-[760px] px-10 py-10">
      <PageHeader eyebrow="Local-first · no account" title="Settings & backup" />

      <section className="card mb-6 p-5">
        <div className="label mb-1">Backup & restore</div>
        <p className="mb-4 text-[13px] text-mute">
          Everything lives in this browser's IndexedDB ({projects.length} projects, {assets.length} uploaded assets). Export a single JSON file to back up, move machines, or keep a copy in git. Uploaded images and videos are embedded, so large libraries make large files.
        </p>
        <label className="mb-4 flex items-center gap-2 text-[13px]">
          <input type="checkbox" className="accent-[#F7D44A]" checked={withAssets} onChange={(e) => setWithAssets(e.target.checked)} /> Include uploaded assets
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" onClick={() => void doExport()} disabled={busy}>
            <Download size={14} /> Export backup
          </button>
          <div className="mx-2 h-6 w-px bg-line" />
          <select className="input !w-auto" value={mode} onChange={(e) => setMode(e.target.value as 'merge' | 'replace')}>
            <option value="merge">Import: merge (keep existing)</option>
            <option value="replace">Import: replace everything</option>
          </select>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => (void doImport(e.target.files), (e.target.value = ''))} />
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload size={14} /> Import backup
          </button>
        </div>
        {msg && <div className={`mt-4 rounded-md border px-3 py-2 text-[13px] ${msg.ok ? 'border-green/40 bg-green/10 text-green' : 'border-red/40 bg-red/10 text-red'}`}>{msg.text}</div>}
      </section>

      <section className="card p-5">
        <div className="label mb-4">Reel canvas</div>
        <div className="flex flex-col gap-4 text-[13px]">
          <label className="flex items-center justify-between gap-4">
            <span>
              Face-camera background
              <span className="block text-[11.5px] text-mute">Chroma green is handy if you plan to key your footage in an editor.</span>
            </span>
            <select className="input !w-40" value={settings.faceCamBg} onChange={(e) => setSettings({ faceCamBg: e.target.value as 'dark' | 'chroma' })}>
              <option value="dark">Dark</option>
              <option value="chroma">Chroma green</option>
            </select>
          </label>
          <label className="flex items-center justify-between gap-4">
            <span>
              Show brand bar on reel
              <span className="block text-[11.5px] text-mute">Series label and part number at the top of every scene.</span>
            </span>
            <input type="checkbox" className="accent-[#F7D44A]" checked={settings.showChrome} onChange={(e) => setSettings({ showChrome: e.target.checked })} />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span>
              Show evidence chips
              <span className="block text-[11.5px] text-mute">Verified / Reported / My analysis labels on scenes that carry one.</span>
            </span>
            <input type="checkbox" className="accent-[#F7D44A]" checked={settings.showEvidenceChips} onChange={(e) => setSettings({ showEvidenceChips: e.target.checked })} />
          </label>
        </div>
      </section>
    </div>
  );
}
