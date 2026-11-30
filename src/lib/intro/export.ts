import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { FORMATS, FPS, FRAME_COUNT, type FormatId, type IntroConfig } from './config';
import type { Concept } from './concepts/types';
import { ensureFonts } from './draw';
import { paint, softCopy } from './render';
import { zipStore } from './zip';

export type ExportKind = 'mp4' | 'gif' | 'png';

export interface ExportJob {
  concept: Concept;
  fmt: FormatId;
  cfg: IntroConfig;
  dp: CanvasImageSource | null;
  kind: ExportKind;
  onProgress?: (fraction: number, label: string) => void;
  signal?: AbortSignal;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  /** Shown to the user when the browser could not do exactly what was asked (e.g. WebM instead of MP4). */
  note?: string;
}

export const GIF_WIDTH = 540; // a 1080-wide GIF would be tens of MB; 540 keeps it shareable

export const canEncodeMp4 = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

const frameTime = (i: number) => i / FPS;
const abortIf = (s?: AbortSignal) => {
  if (s?.aborted) throw new DOMException('Export cancelled', 'AbortError');
};
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/**
 * Export canvases use the software 2D path (willReadFrequently). GPU canvases may round a pixel by +-1 differently
 * from one paint to the next; software rasterisation is exact, so every export of a frame is identical.
 * paint() reuses this context, so the flag must be set here, before the first paint.
 */
function makeCanvas() {
  const c = document.createElement('canvas');
  c.getContext('2d', { willReadFrequently: true });
  return c;
}

export function exportFilename(job: Pick<ExportJob, 'concept' | 'fmt' | 'dp'>, ext: string) {
  const v = job.dp ? 'dp' : 'text';
  return `business-unfiltered_${String(job.concept.no).padStart(2, '0')}-${job.concept.id}_${job.fmt}_${v}.${ext}`;
}

export async function runExport(input: ExportJob): Promise<ExportResult> {
  await ensureFonts();
  const job: ExportJob = { ...input, dp: softCopy(input.dp) };
  if (job.kind === 'gif') return exportGif(job);
  if (job.kind === 'png') return exportPng(job);
  return canEncodeMp4() ? exportMp4(job) : exportWebm(job);
}

/* ------------------------------------------------------------------- MP4 */

const AVC_CANDIDATES = ['avc1.640029', 'avc1.64002A', 'avc1.4D4029', 'avc1.42E029']; // High/Main/Baseline @ L4.1

async function pickAvc(w: number, h: number) {
  for (const codec of AVC_CANDIDATES) {
    const cfg = { codec, width: w, height: h, bitrate: 12_000_000, framerate: FPS, avc: { format: 'avc' as const } };
    try {
      const s = await VideoEncoder.isConfigSupported(cfg);
      if (s.supported) return cfg;
    } catch {
      /* try the next profile */
    }
  }
  return null;
}

async function exportMp4(job: ExportJob): Promise<ExportResult> {
  const f = FORMATS[job.fmt];
  const cfg = await pickAvc(f.w, f.h);
  if (!cfg) return exportWebm(job, 'This browser has no H.264 encoder, so a WebM video was made instead.');

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: 'avc', width: f.w, height: f.h, frameRate: FPS }, fastStart: 'in-memory' });
  let error: Error | null = null;
  const enc = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      error = e;
    },
  });
  enc.configure(cfg);

  const canvas = makeCanvas();
  for (let i = 0; i < FRAME_COUNT; i++) {
    abortIf(job.signal);
    if (error) throw error;
    paint(canvas, { concept: job.concept, fmt: job.fmt, cfg: job.cfg, dp: job.dp, t: frameTime(i) });
    const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1_000_000) / FPS), duration: Math.round(1_000_000 / FPS) });
    enc.encode(frame, { keyFrame: i % 15 === 0 });
    frame.close();
    while (enc.encodeQueueSize > 6) await tick();
    job.onProgress?.((i + 1) / FRAME_COUNT, `Encoding frame ${i + 1}/${FRAME_COUNT}`);
    if (i % 4 === 3) await tick();
  }
  await enc.flush();
  enc.close();
  if (error) throw error;
  muxer.finalize();
  return { blob: new Blob([target.buffer], { type: 'video/mp4' }), filename: exportFilename(job, 'mp4') };
}

/* ------------------------------------------------- WebM fallback (no WebCodecs) */

async function exportWebm(job: ExportJob, note?: string): Promise<ExportResult> {
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('This browser can record neither MP4 (WebCodecs) nor WebM. Use a current Chrome or Edge, or export a PNG sequence.');
  const canvas = makeCanvas();
  paint(canvas, { concept: job.concept, fmt: job.fmt, cfg: job.cfg, dp: job.dp, t: 0 });
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.start();
  const start = performance.now();
  for (let i = 0; i < FRAME_COUNT; i++) {
    abortIf(job.signal);
    paint(canvas, { concept: job.concept, fmt: job.fmt, cfg: job.cfg, dp: job.dp, t: frameTime(i) });
    track.requestFrame?.();
    job.onProgress?.((i + 1) / FRAME_COUNT, `Recording frame ${i + 1}/${FRAME_COUNT}`);
    const wait = start + ((i + 1) * 1000) / FPS - performance.now(); // paced in real time: the recorder stamps frames by the clock
    await new Promise((r) => setTimeout(r, Math.max(0, wait)));
  }
  rec.stop();
  await stopped;
  return {
    blob: new Blob(chunks, { type: 'video/webm' }),
    filename: exportFilename(job, 'webm'),
    note: note ?? 'This browser cannot write MP4 directly, so a WebM video was recorded instead.',
  };
}

/* ------------------------------------------------------------------- GIF */

async function exportGif(job: ExportJob): Promise<ExportResult> {
  const f = FORMATS[job.fmt];
  const scale = GIF_WIDTH / f.w;
  const w = Math.round(f.w * scale);
  const h = Math.round(f.h * scale);
  const canvas = makeCanvas();
  const grab = (i: number) => {
    paint(canvas, { concept: job.concept, fmt: job.fmt, cfg: job.cfg, dp: job.dp, t: frameTime(i), scale });
    return canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  };

  // one palette for the whole clip (sampled across it) keeps colours steady: no flicker between frames
  const sampleFrames = [...Array.from({ length: 8 }, (_, k) => Math.round((k * (FRAME_COUNT - 1)) / 8)), FRAME_COUNT - 1];
  const parts: Uint8ClampedArray[] = [];
  for (const i of sampleFrames) {
    abortIf(job.signal);
    const d = grab(i);
    const sub = new Uint8ClampedArray(Math.ceil(d.length / 16 / 4) * 4);
    for (let p = 0, q = 0; p < d.length; p += 64, q += 4) {
      sub[q] = d[p];
      sub[q + 1] = d[p + 1];
      sub[q + 2] = d[p + 2];
      sub[q + 3] = 255;
    }
    parts.push(sub);
  }
  const all = new Uint8ClampedArray(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    all.set(p, o);
    o += p.length;
  }
  const palette = quantize(all, 256);
  job.onProgress?.(0.1, 'Building palette');
  await tick();

  const gif = GIFEncoder();
  for (let i = 0; i < FRAME_COUNT; i++) {
    abortIf(job.signal);
    const index = applyPalette(grab(i), palette);
    // 33.3ms per frame is not a whole number of centiseconds: 30/30/40 repeating gives exactly 2.00s in total
    gif.writeFrame(index, w, h, { palette, delay: i % 3 === 2 ? 40 : 30, repeat: 0 });
    job.onProgress?.(0.1 + (0.9 * (i + 1)) / FRAME_COUNT, `Encoding frame ${i + 1}/${FRAME_COUNT}`);
    if (i % 4 === 3) await tick();
  }
  gif.finish();
  const bytes = gif.bytes();
  return {
    blob: new Blob([bytes as BlobPart], { type: 'image/gif' }),
    filename: exportFilename(job, 'gif'),
    note: `GIF is exported at ${w}×${h} (half size) to keep the file shareable. MP4 is full ${f.w}×${f.h}.`,
  };
}

/* ---------------------------------------------------------- PNG sequence */

async function exportPng(job: ExportJob): Promise<ExportResult> {
  const canvas = makeCanvas();
  const files: { name: string; data: Uint8Array<ArrayBuffer> }[] = [];
  for (let i = 0; i < FRAME_COUNT; i++) {
    abortIf(job.signal);
    paint(canvas, { concept: job.concept, fmt: job.fmt, cfg: job.cfg, dp: job.dp, t: frameTime(i) });
    const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG encode failed'))), 'image/png'));
    files.push({ name: `frame_${String(i).padStart(4, '0')}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
    job.onProgress?.((i + 1) / FRAME_COUNT, `Frame ${i + 1}/${FRAME_COUNT}`);
  }
  return { blob: zipStore(files), filename: exportFilename(job, 'zip'), note: `${FRAME_COUNT} PNG frames at ${FPS} fps inside the zip.` };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
