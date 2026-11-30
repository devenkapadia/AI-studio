import type { FormatId, IntroConfig, Safe } from './config';
import { E, lerp, prog } from './ease';

/** Everything a concept needs to paint one frame. Always in the format's logical pixels (1080 wide). */
export interface DrawCtx {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  safe: Safe;
  cfg: IntroConfig;
  /** Square, already cropped DP. null = text-only variant. */
  dp: CanvasImageSource | null;
  fmt: FormatId;
}

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

/** The safe content rectangle. All important text stays inside it. */
export function area(dc: DrawCtx): Area {
  const x = dc.safe.l;
  const y = dc.safe.t;
  const w = dc.w - dc.safe.l - dc.safe.r;
  const h = dc.h - dc.safe.t - dc.safe.b;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

/* ------------------------------------------------------------------ text */

export const FONT_DISPLAY = '"Archivo Variable", Inter, "Arial Narrow", sans-serif';
export const FONT_MONO = '"JetBrains Mono Variable", ui-monospace, Consolas, monospace';

const STRETCH = { condensed: 'condensed ', semi: 'semi-condensed ', normal: '', expanded: 'expanded ' } as const;

export interface TextStyle {
  color?: string;
  align?: 'left' | 'center' | 'right';
  stretch?: keyof typeof STRETCH;
  weight?: number;
  /** letter spacing in em */
  tracking?: number;
  alpha?: number;
  mono?: boolean;
}

const LS_OK = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;

export function setFont(g: CanvasRenderingContext2D, size: number, s: TextStyle = {}) {
  const px = Math.max(1, size);
  const stretch = s.mono ? '' : STRETCH[s.stretch ?? 'condensed'];
  g.font = `${s.weight ?? (s.mono ? 600 : 900)} ${stretch}${px}px ${s.mono ? FONT_MONO : FONT_DISPLAY}`;
  if (LS_OK) (g as unknown as { letterSpacing: string }).letterSpacing = `${(s.tracking ?? 0) * px}px`;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
}

/** Ink width of the text (the trailing letter-space is excluded so centring is exact). */
export function textWidth(g: CanvasRenderingContext2D, text: string, size: number, s: TextStyle = {}) {
  setFont(g, size, s);
  const trail = LS_OK ? (s.tracking ?? 0) * Math.max(1, size) : 0;
  return g.measureText(text).width - trail;
}

/** Font size at which `text` is exactly `targetW` wide. */
export function fitSize(g: CanvasRenderingContext2D, text: string, targetW: number, s: TextStyle = {}) {
  const w = textWidth(g, text, 100, s);
  return w > 0 ? (100 * targetW) / w : 100;
}

export function capHeight(g: CanvasRenderingContext2D, size: number, s: TextStyle = {}) {
  setFont(g, size, s);
  return g.measureText('H').actualBoundingBoxAscent || size * 0.7;
}

export function drawText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, s: TextStyle = {}) {
  g.save();
  const w = textWidth(g, text, size, s);
  const x0 = s.align === 'left' ? x : s.align === 'right' ? x - w : x - w / 2;
  g.fillStyle = s.color ?? '#fff';
  g.globalAlpha *= s.alpha ?? 1;
  g.fillText(text, x0, y);
  g.restore();
}

/**
 * Text that slides inside a clipping band around its own cap-height.
 * off = 0 shown, +1.3 hidden below, -1.3 hidden above (in cap heights).
 */
export function maskText(dc: DrawCtx, text: string, x: number, y: number, size: number, s: TextStyle, off: number) {
  if (Math.abs(off) >= 1.3) return;
  const g = dc.g;
  const cap = capHeight(g, size, s);
  g.save();
  g.beginPath();
  g.rect(0, y - cap * 1.1, dc.w, cap * 1.22);
  g.clip();
  drawText(g, text, x, y + off * cap, size, s);
  g.restore();
}

/* ------------------------------------------------------------- primitives */

export function ring(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, sweep: number, width: number, color: string, alpha = 1) {
  if (sweep <= 0 || alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, sweep));
  g.stroke();
  g.restore();
}

/** Small registration marks on the safe-area corners: an editorial detail, very low contrast. */
export function drawCrosses(dc: DrawCtx, alpha: number) {
  if (alpha <= 0) return;
  const g = dc.g;
  const a = area(dc);
  const len = 18;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = dc.cfg.colors.muted;
  g.lineWidth = 2;
  for (const [x, y] of [
    [a.x, a.y],
    [a.x + a.w, a.y],
    [a.x, a.y + a.h],
    [a.x + a.w, a.y + a.h],
  ]) {
    g.beginPath();
    g.moveTo(x - len, y);
    g.lineTo(x + len, y);
    g.moveTo(x, y - len);
    g.lineTo(x, y + len);
    g.stroke();
  }
  g.restore();
}

export function initials(cfg: IntroConfig) {
  return `${cfg.brand.line1.trim()[0] ?? ''}${cfg.brand.line2.trim()[0] ?? ''}`;
}

/** Circular DP (or a monogram when there is no image). `clipR` lets a concept grow the reveal. */
export function drawPlate(dc: DrawCtx, cx: number, cy: number, r: number, o: { clipR?: number; monogram?: boolean } = {}) {
  const g = dc.g;
  const clipR = o.clipR ?? r;
  if (clipR <= 0) return;
  g.save();
  g.beginPath();
  g.arc(cx, cy, clipR, 0, Math.PI * 2);
  g.clip();
  if (dc.dp) {
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(dc.dp, cx - r, cy - r, r * 2, r * 2); // no filters, no tint, no distortion: the crop is already square
  } else {
    g.fillStyle = dc.cfg.colors.accent;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (o.monogram !== false) {
      const m = initials(dc.cfg);
      const st: TextStyle = { stretch: 'semi' };
      const fs = fitSize(g, m, r * 1.05, st);
      const cap = capHeight(g, fs, st);
      drawText(g, m, cx, cy + cap / 2, fs, { ...st, color: dc.cfg.colors.bg });
    }
  }
  g.restore();
}

/* ---------------------------------------------------------------- lockup */

export interface Lockup {
  cx: number;
  fs: number;
  cap: number;
  l1: number;
  l2: number;
  byY: number;
  bySize: number;
  handleY: number;
  badge: { cx: number; cy: number; r: number } | null;
}

export const BY_STYLE: TextStyle = { stretch: 'normal', weight: 700, tracking: 0.42 };

/**
 * The final brand screen: [badge] / BUSINESS / UNFILTERED / — BY DEVEN —. One layout, reused by every concept so
 * the identity stays consistent. `wantR` = badge radius (0 = no badge). Shrinks to fit the safe area.
 */
export function layoutLockup(dc: DrawCtx, wantR: number): Lockup {
  const { g, cfg } = dc;
  const a = area(dc);
  const b = cfg.brand;
  const st: TextStyle = { stretch: 'condensed' };
  let fs = Math.min(fitSize(g, b.line1, a.w * 0.98, st), fitSize(g, b.line2, a.w * 0.98, st), a.h * 0.2);
  let r = wantR;
  let out!: Lockup;
  for (let i = 0; i < 12; i++) {
    const cap = capHeight(g, fs, st);
    const lineGap = cap * 0.3;
    const byGap = cap * 0.42;
    const bySize = Math.max(26, fs * 0.3);
    const byCap = capHeight(g, bySize, BY_STYLE);
    const handleH = b.showHandle ? bySize * 1.9 : 0;
    const textH = cap + lineGap + cap + byGap + byCap + handleH;
    const badgeGap = cap * 0.55;
    const H = textH + (r > 0 ? r * 2 + badgeGap : 0);
    if (H > a.h * 0.96 && i < 11) {
      if (r > 40) r *= 0.92;
      else fs *= 0.94;
      continue;
    }
    const top = a.cy - H / 2;
    const l1 = top + (r > 0 ? r * 2 + badgeGap : 0) + cap;
    const l2 = l1 + lineGap + cap;
    const byY = l2 + byGap + byCap;
    out = {
      cx: a.cx,
      fs,
      cap,
      l1,
      l2,
      byY,
      bySize,
      handleY: byY + bySize * 1.9,
      badge: r > 0 ? { cx: a.cx, cy: top + r, r } : null,
    };
    break;
  }
  return out;
}

export type LockupStyle = 'mask' | 'box';

/** Brand name + BY DEVEN. `t0` = the time the first line starts moving. */
export function drawLockupText(dc: DrawCtx, L: Lockup, t: number, t0: number, style: LockupStyle = 'mask') {
  const { g, cfg } = dc;
  const c = cfg.colors;
  const b = cfg.brand;
  const st: TextStyle = { stretch: 'condensed' };
  const p1 = prog(t, t0, t0 + 0.34, E.outQuart);
  const p2 = prog(t, t0 + 0.08, t0 + 0.42, E.outQuart);
  const p3 = prog(t, t0 + 0.3, t0 + 0.56, E.outCubic);

  maskText(dc, b.line1, L.cx, L.l1, L.fs, { ...st, color: c.text }, (1 - p1) * 1.3);

  if (style === 'mask') {
    maskText(dc, b.line2, L.cx, L.l2, L.fs, { ...st, color: c.accent }, (1 - p2) * 1.3);
  } else if (p2 > 0) {
    const w = textWidth(g, b.line2, L.fs, st);
    const padX = L.fs * 0.14;
    const padY = L.cap * 0.16;
    const bx = L.cx - w / 2 - padX;
    const bw = w + padX * 2;
    const by = L.l2 - L.cap - padY;
    const bh = L.cap + padY * 2;
    g.save();
    g.fillStyle = c.accent;
    g.fillRect(bx, by, bw * p2, bh);
    g.beginPath();
    g.rect(bx, by, bw * p2, bh);
    g.clip();
    drawText(g, b.line2, L.cx, L.l2, L.fs, { ...st, color: c.bg });
    g.restore();
  }

  if (p3 > 0) {
    const w = textWidth(g, b.by, L.bySize, BY_STYLE);
    const ruleGap = L.bySize * 0.9;
    const ruleLen = Math.min(L.fs * 0.9, (area(dc).w - w) / 2 - ruleGap);
    g.save();
    g.strokeStyle = c.accent;
    g.lineWidth = Math.max(3, L.bySize * 0.12);
    g.beginPath();
    const yy = L.byY - capHeight(g, L.bySize, BY_STYLE) / 2;
    const ext = Math.max(0, ruleLen) * p3;
    g.moveTo(L.cx - w / 2 - ruleGap, yy);
    g.lineTo(L.cx - w / 2 - ruleGap - ext, yy);
    g.moveTo(L.cx + w / 2 + ruleGap, yy);
    g.lineTo(L.cx + w / 2 + ruleGap + ext, yy);
    g.stroke();
    g.restore();
    drawText(g, b.by, L.cx, L.byY + (1 - p3) * L.bySize * 0.5, L.bySize, { ...BY_STYLE, color: c.muted, alpha: p3 });
  }

  if (b.showHandle) {
    const p4 = prog(t, t0 + 0.4, t0 + 0.66, E.outCubic);
    if (p4 > 0) {
      const hs = Math.max(20, L.bySize * 0.72);
      const hst: TextStyle = { mono: true, tracking: 0.02 };
      const hsz = Math.min(hs, fitSize(g, b.handle, area(dc).w, hst));
      drawText(g, b.handle, L.cx, L.handleY, hsz, { ...hst, color: c.muted, alpha: p4 * 0.9 });
    }
  }
}

/** Small DP badge that pops in above the lockup (used by concepts whose hero is typography). */
export function drawPopBadge(dc: DrawCtx, L: Lockup, t: number, t0: number) {
  if (!L.badge) return;
  const s = prog(t, t0, t0 + 0.4, E.outBack);
  if (s <= 0) return;
  const { g } = dc;
  const { cx, cy, r } = L.badge;
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.globalAlpha *= Math.min(1, prog(t, t0, t0 + 0.12));
  drawPlate(dc, 0, 0, r);
  ring(g, 0, 0, r + r * 0.07, 1, Math.max(4, r * 0.025), dc.cfg.colors.accent);
  g.restore();
}

/** Radius of the small badge used under typography-led concepts. */
export function smallBadgeR(dc: DrawCtx) {
  const a = area(dc);
  return Math.min(a.w * 0.15, a.h * 0.12);
}

/** Row of mono labels spread across the width: "A   B   C" with the active one highlighted. */
export function drawStepper(dc: DrawCtx, labels: string[], active: number, y: number, size: number) {
  const g = dc.g;
  const a = area(dc);
  const st: TextStyle = { mono: true, tracking: 0.08 };
  const widths = labels.map((l) => textWidth(g, l, size, st));
  const gap = labels.length > 1 ? Math.max(8, (a.w - widths.reduce((s, v) => s + v, 0)) / (labels.length - 1)) : 0;
  let x = a.x;
  labels.forEach((l, i) => {
    drawText(g, l, x, y, size, { ...st, align: 'left', color: i === active ? dc.cfg.colors.accent : dc.cfg.colors.muted, alpha: i === active ? 1 : 0.55 });
    x += widths[i] + gap;
  });
}

/** Linear interpolation helper re-exported for concept files. */
export { lerp };

/* ---------------------------------------------------------------- misc */

export function fillBg(dc: DrawCtx) {
  dc.g.fillStyle = dc.cfg.colors.bg;
  dc.g.fillRect(0, 0, dc.w, dc.h);
}

export function hexA(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * Colour block that sweeps across the frame and out again.
 * axis 'y': enters from the bottom, leaves through the top. axis 'x': enters from the left, leaves to the right.
 * Fully covers the frame at t1; gone by t2.
 */
export function drawWipe(dc: DrawCtx, t: number, t0: number, t1: number, t2: number, color: string, axis: 'x' | 'y') {
  const pIn = prog(t, t0, t1, E.inOutCubic);
  const pOut = prog(t, t1, t2, E.inOutCubic);
  if (pIn <= 0 || pOut >= 1) return;
  const g = dc.g;
  g.save();
  g.fillStyle = color;
  if (axis === 'y') {
    const top = dc.h * (1 - pIn);
    const bottom = dc.h * (1 - pOut);
    g.fillRect(0, top, dc.w, bottom - top);
  } else {
    const left = dc.w * pOut;
    const right = dc.w * pIn;
    g.fillRect(left, 0, right - left, dc.h);
  }
  g.restore();
}

/** Canvas text only uses a web font once it is loaded, so load every face the intros draw with. */
export async function ensureFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  const sample = 'BUSINESS UNFILTERED BY DEVEN IDEAS NUMBERS REALITY 0123456789 .?@';
  await Promise.all([
    document.fonts.load(`900 condensed 100px "Archivo Variable"`, sample),
    document.fonts.load(`900 semi-condensed 100px "Archivo Variable"`, sample),
    document.fonts.load(`700 100px "Archivo Variable"`, sample),
    document.fonts.load(`600 100px "JetBrains Mono Variable"`, sample),
  ]);
}

/** The shared final screen: optional DP badge + brand lockup. Every typography-led concept ends here. */
export function drawBrandScene(dc: DrawCtx, t: number, t0: number, style: LockupStyle = 'mask') {
  const L = layoutLockup(dc, dc.dp ? smallBadgeR(dc) : 0);
  drawPopBadge(dc, L, t, t0 + 0.12);
  drawLockupText(dc, L, t, t0, style);
}

/** Very slow push-in about the safe-area centre. Keeps the held brand frame alive instead of freezing. */
export function drift(dc: DrawCtx, scale: number) {
  const a = area(dc);
  dc.g.translate(a.cx, a.cy);
  dc.g.scale(scale, scale);
  dc.g.translate(-a.cx, -a.cy);
}
