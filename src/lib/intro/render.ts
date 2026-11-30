import { FORMATS, FINAL_T, PACE, type FormatId, type IntroConfig } from './config';
import type { Concept } from './concepts/types';
import type { DrawCtx } from './draw';

export interface PaintOpts {
  concept: Concept;
  fmt: FormatId;
  cfg: IntroConfig;
  /** Square, already cropped DP, or null for the text-only variant. */
  dp: CanvasImageSource | null;
  t: number;
  /** canvas pixels per logical pixel (1 = full resolution) */
  scale?: number;
}


/** The one function previews and exports share, so what you see is exactly what you export. */
export function paint(canvas: HTMLCanvasElement | OffscreenCanvas, o: PaintOpts) {
  const f = FORMATS[o.fmt];
  const scale = o.scale ?? 1;
  const w = Math.round(f.w * scale);
  const h = Math.round(f.h * scale);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  // start every frame from the default context state, so a frame depends only on its time and never on what was drawn before
  if (typeof g.reset === 'function') g.reset();
  else canvas.width = w;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = true;
  const dc: DrawCtx = { g, w: f.w, h: f.h, safe: f.safe, cfg: o.cfg, dp: o.dp, fmt: o.fmt };
  // isolate the frame: whatever a concept leaves behind (line width, caps, font...) must not reach the next frame,
  // otherwise a frame would depend on what was painted before it and exports would not match the preview
  g.save();
  try {
    o.concept.draw(dc, Math.min(Math.max(o.t, 0), FINAL_T) / PACE);
  } finally {
    g.restore();
  }
}

/* ------------------------------------------------------------------ DP */

/**
 * Framing of the uploaded picture. This only chooses which square of the original is shown:
 * the original file is never altered and no filter is applied.
 * zoom >= 1 (1 = largest square that fits); cx/cy = centre of the window as a 0..1 fraction of the image.
 */
export interface DpCrop {
  zoom: number;
  cx: number;
  cy: number;
}
export const DEFAULT_CROP: DpCrop = { zoom: 1, cx: 0.5, cy: 0.5 };

export const DP_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Window in source pixels for a given crop, always fully inside the image. */
export function cropWindow(imgW: number, imgH: number, crop: DpCrop) {
  const side = Math.min(imgW, imgH) / Math.max(1, crop.zoom);
  const x = Math.min(Math.max(crop.cx * imgW - side / 2, 0), imgW - side);
  const y = Math.min(Math.max(crop.cy * imgH - side / 2, 0), imgH - side);
  return { x, y, side };
}

export async function decodeImage(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob);
}

/** Cut the chosen square out of the original at (up to) 1200px, no processing. */
export function cropToSquare(src: ImageBitmap, crop: DpCrop): HTMLCanvasElement {
  const win = cropWindow(src.width, src.height, crop);
  const size = Math.max(256, Math.min(1200, Math.round(win.side)));
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true })!; // software-backed: see softCopy()
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, win.x, win.y, win.side, win.side, 0, 0, size, size);
  return c;
}

/**
 * Copy an image source into a software-backed canvas. Mixing GPU-backed sources with the software canvases used for
 * export changes how later text frames are rasterised (a +-1 shade difference), so exports normalise the DP first.
 */
export function softCopy(src: CanvasImageSource | null): CanvasImageSource | null {
  if (!src) return null;
  const w = (src as HTMLCanvasElement).width || (src as ImageBitmap).width;
  const h = (src as HTMLCanvasElement).height || (src as ImageBitmap).height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0);
  return c;
}
