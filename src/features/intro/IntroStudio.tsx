import { useCallback, useEffect, useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { CONCEPTS, conceptById } from '@/lib/intro/concepts';
import { DURATION, FORMATS, FPS, type ConceptId, type FormatId } from '@/lib/intro/config';
import { DP_TYPES } from '@/lib/intro/render';
import { useIntro, wantsDp } from '@/lib/intro/store';
import { useDpSource } from '@/lib/intro/useDp';
import ConceptCard from './ConceptCard';
import CustomizePanel from './CustomizePanel';
import DpPanel from './DpPanel';
import ExportPanel from './ExportPanel';
import FullscreenPreview from './FullscreenPreview';

const MAX_BYTES = 25 * 1024 * 1024;

export default function IntroStudio() {
  const s = useIntro();
  const [exportId, setExportId] = useState<ConceptId>('idea-to-reality');
  const [fullscreen, setFullscreen] = useState<ConceptId | null>(null);
  const [playAll, setPlayAll] = useState(0);
  const [guides, setGuides] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void s.load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the favourite becomes the export target when chosen
  useEffect(() => {
    if (s.selected) setExportId(s.selected);
  }, [s.selected]);

  const { bitmap, square, error } = useDpSource(s.dp?.blob, s.crop);

  const upload = useCallback(
    (file: File) => {
      setNotice(null);
      if (!DP_TYPES.includes(file.type)) return setNotice('Please choose a PNG, JPG or WEBP image.');
      if (file.size > MAX_BYTES) return setNotice('That image is over 25 MB. Please choose a smaller one.');
      s.setDp({ blob: file, name: file.name });
      s.setAllUseDp(true);
    },
    [s],
  );

  const exportConcept = useMemo(() => conceptById(exportId), [exportId]);
  const exportDp = square && wantsDp(s.useDp, exportId) ? square : null;
  const fsConcept = fullscreen ? conceptById(fullscreen) : null;

  if (!s.ready) return <div className="p-10 text-mute">Loading…</div>;

  return (
    <div className="mx-auto max-w-[1400px] px-8 py-8">
      <PageHeader eyebrow={`Brand intro \u00B7 ${DURATION} seconds \u00B7 ${FPS} fps`} title="Intro Studio">
        <div className="inline-flex overflow-hidden rounded-md border border-line text-[12px]" role="group" aria-label="Preview format">
          {(Object.keys(FORMATS) as FormatId[]).map((id) => (
            <button key={id} className={`px-3 py-2 ${s.fmt === id ? 'bg-surface2 text-ink' : 'text-mute hover:text-ink'}`} onClick={() => s.setFmt(id)} aria-pressed={s.fmt === id} data-format-toggle={id}>
              {id === 'vertical' ? 'Vertical 9:16' : 'Square 1:1'}
            </button>
          ))}
        </div>
        <button className="btn-primary" onClick={() => setPlayAll((n) => n + 1)} data-action="play-all">
          <Play size={14} /> Play all
        </button>
      </PageHeader>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
          {CONCEPTS.map((c) => (
            <ConceptCard
              key={c.id}
              concept={c}
              fmt={s.fmt}
              cfg={s.cfg}
              dpSquare={square}
              useDp={wantsDp(s.useDp, c.id)}
              onUseDp={(on) => s.setUseDp(c.id, on)}
              favourite={s.selected === c.id}
              onFavourite={() => s.select(s.selected === c.id ? null : c.id)}
              exportTarget={exportId === c.id}
              onExport={() => setExportId(c.id)}
              onFullscreen={() => setFullscreen(c.id)}
              guides={guides}
              playAllKey={playAll}
            />
          ))}
        </div>

        <aside className="space-y-5 xl:sticky xl:top-6">
          <DpPanel bitmap={bitmap} name={s.dp?.name} error={error} notice={notice} crop={s.crop} onCrop={s.setCrop} onUpload={upload} onRemove={() => { s.setDp(null); setNotice(null); }} />
          <ExportPanel concept={exportConcept} fmt={s.fmt} cfg={s.cfg} dp={exportDp} onConcept={setExportId} onFmt={s.setFmt} />
          <CustomizePanel cfg={s.cfg} onChange={s.setCfg} onReset={s.resetCfg} guides={guides} onGuides={setGuides} />
        </aside>
      </div>

      {fsConcept && (
        <FullscreenPreview
          concept={fsConcept}
          fmt={s.fmt}
          cfg={s.cfg}
          dp={square && wantsDp(s.useDp, fsConcept.id) ? square : null}
          onClose={() => setFullscreen(null)}
          onFmt={s.setFmt}
        />
      )}
    </div>
  );
}
