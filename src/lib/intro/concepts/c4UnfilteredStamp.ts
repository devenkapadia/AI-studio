import { STORY_END } from '../config';
import { E, mulberry32, prog } from '../ease';
import { area, capHeight, drawBrandScene, drawCrosses, drawText, drawWipe, drift, fillBg, fitSize, hexA, maskText, textWidth, type DrawCtx, type TextStyle } from '../draw';
import type { Concept } from './types';

/** Timeline (seconds). Edit these to retime the concept. */
const T = { word: 0.14, wordStart: 0.02, stamp: 0.5, wipe: [0.88, 1.0, 1.12] as const, brand: 1.04 };
const WORD: TextStyle = { stretch: 'condensed' };
const STAMP: TextStyle = { stretch: 'condensed' };
const ROT = (-7 * Math.PI) / 180;

function draw(dc: DrawCtx, t: number) {
  const { g, cfg } = dc;
  const c = cfg.colors;
  const a = area(dc);
  const words = cfg.copy.c4.words;
  const stampText = cfg.copy.c4.stamp;
  fillBg(dc);

  if (t < T.wipe[1]) {
    // screen shake on impact, seeded per frame so every replay is identical
    const since = t - T.stamp;
    const shakeK = since > 0 && since < 0.14 ? 1 - since / 0.14 : 0;
    const rnd = mulberry32(Math.round(t * 30) * 977 + 11);
    g.save();
    g.translate((rnd() - 0.5) * 22 * shakeK, (rnd() - 0.5) * 22 * shakeK);

    drawCrosses(dc, 0.45 * prog(t, 0, 0.1));

    // newspaper masthead: dateline + double rule
    const mast = prog(t, 0, 0.14, E.outCubic);
    g.save();
    g.globalAlpha *= mast;
    drawText(g, 'THE BUSINESS BULLETIN', a.x, a.y + 30, 26, { mono: true, tracking: 0.14, color: c.muted, align: 'left' });
    drawText(g, 'NO. 01', a.x + a.w, a.y + 30, 26, { mono: true, tracking: 0.14, color: c.muted, align: 'right' });
    g.fillStyle = c.text;
    g.fillRect(a.x, a.y + 48, a.w * mast, 5);
    g.fillRect(a.x, a.y + 60, a.w * mast, 2);
    g.restore();

    // three headline lines, stacked top to bottom
    const n = words.length;
    const widest = words.reduce((w, s) => (textWidth(g, s, 100, WORD) > textWidth(g, w, 100, WORD) ? s : w), words[0]);
    let fs = fitSize(g, widest, a.w, WORD);
    const maxRowH = (a.h * 0.58) / n;
    if (capHeight(g, fs, WORD) * 1.35 > maxRowH) fs *= maxRowH / (capHeight(g, fs, WORD) * 1.35);
    const cap = capHeight(g, fs, WORD);
    const rowH = cap * 1.35;
    const stackH = n * rowH;
    const top = Math.max(a.y + 96, a.cy - stackH / 2 - rowH * 0.1);
    const y0 = top + cap;
    const struck = prog(t, T.stamp, T.stamp + 0.1, E.outCubic);
    words.forEach((word, i) => {
      const t0 = T.wordStart + i * T.word;
      const off = (1 - prog(t, t0, t0 + 0.14, E.outQuart)) * 1.3;
      const y = y0 + i * rowH;
      const color = struck > 0 ? hexA(c.text, 1 - 0.55 * struck) : c.text;
      maskText(dc, word, a.x, y, fs, { ...WORD, color, align: 'left' }, off);
      if (i < n - 1) {
        const rp = prog(t, t0 + 0.1, t0 + 0.3, E.outCubic);
        g.fillStyle = c.muted;
        g.globalAlpha = 0.45;
        g.fillRect(a.x, y + (rowH - cap) * 0.5, a.w * rp, 2);
        g.globalAlpha = 1;
      }
    });

    // the stamp
    const sp = prog(t, T.stamp, T.stamp + 0.09, E.outExpo);
    if (sp > 0) {
      const sFs = fitSize(g, stampText, a.w * 0.74, STAMP);
      const sCap = capHeight(g, sFs, STAMP);
      const sW = textWidth(g, stampText, sFs, STAMP);
      const padX = sCap * 0.34;
      const padY = sCap * 0.3;
      const bw = sW + padX * 2;
      const bh = sCap + padY * 2;
      const cy = top + stackH * 0.68; // lands across the lower headlines
      const scale = 1 + (1 - sp) * 1.4;
      g.save();
      g.translate(a.cx, cy);
      g.rotate(ROT);
      g.scale(scale, scale);
      g.globalAlpha *= Math.min(1, sp * 2.2);
      g.fillStyle = c.accent;
      g.fillRect(-bw / 2, -bh / 2, bw, bh);
      g.strokeStyle = c.accent;
      g.lineWidth = Math.max(4, sCap * 0.05);
      g.strokeRect(-bw / 2 - sCap * 0.1, -bh / 2 - sCap * 0.1, bw + sCap * 0.2, bh + sCap * 0.2);
      drawText(g, stampText, 0, sCap / 2, sFs, { ...STAMP, color: c.bg });
      g.restore();

      // impact ring
      const ip = prog(t, T.stamp + 0.06, T.stamp + 0.34, E.outCubic);
      if (ip > 0 && ip < 1) {
        g.save();
        g.strokeStyle = c.accent;
        g.globalAlpha = 0.5 * (1 - ip);
        g.lineWidth = 6;
        g.beginPath();
        g.ellipse(a.cx, cy, bw * (0.45 + ip * 0.35), bh * (0.8 + ip * 1.0), ROT, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }
    g.restore();
  }

  // brand sits under the wipe so the white sheet reveals it as it leaves
  if (t >= T.brand - 0.02) {
    g.save();
    drift(dc, 1 + 0.025 * prog(t, T.brand, STORY_END, E.outCubic));
    drawBrandScene(dc, t, T.brand, 'box');
    g.restore();
  }
  drawWipe(dc, t, T.wipe[0], T.wipe[1], T.wipe[2], c.text, 'x');
}

export const unfilteredStamp: Concept = {
  id: 'unfiltered-stamp',
  no: 4,
  name: 'The Unfiltered Stamp',
  blurb: 'Newspaper front page. HYPE, CLAIMS, PROMISES stack up, then an UNFILTERED stamp slams across them before the brand lands.',
  image: 'optional',
  draw,
};
