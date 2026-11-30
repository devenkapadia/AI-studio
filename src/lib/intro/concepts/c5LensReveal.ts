import { STORY_END } from '../config';
import { E, lerp, prog } from '../ease';
import { area, capHeight, drawCrosses, drawLockupText, drawPlate, drift, fillBg, fitSize, hexA, layoutLockup, maskText, smallBadgeR, textWidth, type DrawCtx, type TextStyle } from '../draw';
import type { Concept } from './types';

/** Timeline (seconds). Edit these to retime the concept. */
const T = { open: [0, 0.45] as const, words: [0.3, 0.5, 0.7] as const, wordDur: 0.2, settle: [0.98, 1.28] as const, text: 1.12, openMid: 0.62 };
const WORD: TextStyle = { stretch: 'condensed' };
const BLADES = 6;

/**
 * Aperture lens: the DP (or accent disc) sits behind six iris blades. open 0 = shut, 1 = fully open.
 * The hexagonal opening is cut with an even-odd path so the content shows through exactly where the iris is open.
 */
function drawLens(dc: DrawCtx, cx: number, cy: number, r: number, open: number, rot: number, content: number) {
  const { g, cfg } = dc;
  const c = cfg.colors;
  g.save();
  g.translate(cx, cy);
  drawPlate(dc, 0, 0, r, { clipR: r * Math.min(1, content), monogram: false });

  if (open < 0.999) {
    const hr = r * 1.16 * open; // 1.16 is about 1/cos(30deg): a fully open hexagon covers the circle
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.clip();
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    for (let i = 0; i < BLADES; i++) {
      const ang = rot + (i * Math.PI * 2) / BLADES;
      const x = Math.cos(ang) * hr;
      const y = Math.sin(ang) * hr;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillStyle = c.bg;
    g.fill('evenodd');
    g.fillStyle = hexA(c.muted, 0.2);
    g.fill('evenodd');
    // blade seams: from each opening vertex out to the rim, with a swirl
    g.strokeStyle = hexA(c.muted, 0.55);
    g.lineWidth = Math.max(2, r * 0.012);
    for (let i = 0; i < BLADES; i++) {
      const ang = rot + (i * Math.PI * 2) / BLADES;
      g.beginPath();
      g.moveTo(Math.cos(ang) * hr, Math.sin(ang) * hr);
      const out = ang + 1.15;
      g.lineTo(Math.cos(out) * r * 1.05, Math.sin(out) * r * 1.05);
      g.stroke();
    }
    g.restore();
  }

  g.strokeStyle = c.accent;
  g.lineWidth = Math.max(5, r * 0.035);
  g.beginPath();
  g.arc(0, 0, r + g.lineWidth * 1.4, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

function draw(dc: DrawCtx, t: number) {
  const { g, cfg } = dc;
  const c = cfg.colors;
  const a = area(dc);
  const words = cfg.copy.c5;
  fillBg(dc);
  drawCrosses(dc, 0.45 * prog(t, 0, 0.12));

  // start geometry: lens above centre, words underneath
  const R0 = Math.min(a.w * 0.34, a.h * 0.2);
  const widest = words.reduce((w, s) => (textWidth(g, s, 100, WORD) > textWidth(g, w, 100, WORD) ? s : w), words[0]);
  const fs = Math.min(fitSize(g, widest, a.w * 0.9, WORD), (a.h * 0.12) / 0.72);
  const cap = capHeight(g, fs, WORD);
  const gap = cap * 0.6;
  const cy0 = a.cy - (R0 * 2 + gap + cap) / 2 + R0;
  const wordY = cy0 + R0 + gap + cap;

  // end geometry: the badge slot of the final lockup
  const L = layoutLockup(dc, Math.max(smallBadgeR(dc), 60));
  const end = L.badge!;

  const settle = prog(t, T.settle[0], T.settle[1], E.inOutCubic);
  const cx = lerp(a.cx, end.cx, settle);
  const cy = lerp(cy0, end.cy, settle);
  const r = lerp(R0, end.r, settle);

  // iris opens part-way and breathes while the words play, then opens fully as the lens settles
  const opened = E.outBack(prog(t, T.open[0], T.open[1]));
  const breathe = Math.sin(t * 9) * 0.02 * (1 - settle);
  // with a photo the lens finishes fully open on it; without one it settles as a recognisable aperture mark
  const endOpen = dc.dp ? 1 : 0.8;
  const open = lerp(Math.min(1, Math.max(0, opened * T.openMid + breathe)), endOpen, settle);
  const rot = lerp(-0.9, 0, E.outCubic(prog(t, 0, 0.6))) + prog(t, 0.6, 1.1) * 0.12;
  drawLens(dc, cx, cy, r, open, rot, prog(t, 0.04, 0.3, E.outCubic));

  // words flash up one by one beneath the lens
  const lastOut = prog(t, T.settle[0] - 0.04, T.settle[0] + 0.12, E.inCubic);
  if (lastOut < 1) {
    words.forEach((w, i) => {
      const t0 = T.words[i] ?? T.words[T.words.length - 1];
      const next = i < words.length - 1 ? (T.words[i + 1] ?? t0 + T.wordDur) : T.settle[0];
      const inP = prog(t, t0, t0 + T.wordDur * 0.6, E.outQuart);
      const outP = i < words.length - 1 ? prog(t, next - 0.06, next, E.inCubic) : lastOut;
      maskText(dc, w, a.cx, wordY, fs, { ...WORD, color: i === words.length - 1 ? c.accent : c.text }, (1 - inP) * 1.3 - outP * 1.3);
    });
  }

  g.save();
  drift(dc, 1 + 0.02 * prog(t, T.settle[1], STORY_END, E.outCubic));
  drawLockupText(dc, L, t, T.text, 'mask');
  g.restore();
}

export const lensReveal: Concept = {
  id: 'lens-reveal',
  no: 5,
  name: 'The Lens Reveal',
  blurb: 'A six-blade aperture opens, IDEAS. NUMBERS. REALITY. flash beneath it, then the lens settles above the brand. Your DP can sit inside.',
  image: 'optional',
  draw,
};
