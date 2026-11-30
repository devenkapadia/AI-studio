import { STORY_END } from '../config';
import { E, prog } from '../ease';
import { area, capHeight, drawBrandScene, drawCrosses, drawText, drawWipe, drift, fillBg, fitSize, maskText, type DrawCtx, type TextStyle } from '../draw';
import type { Concept } from './types';

/** Timeline (seconds). Edit these to retime the concept. */
const T = { step: 0.22, wipe: [0.9, 1.04, 1.18] as const, brand: 1.1 };
const WORD: TextStyle = { stretch: 'condensed' };

function wordSize(dc: DrawCtx, word: string) {
  const a = area(dc);
  const fit = fitSize(dc.g, word, a.w, WORD);
  const maxCap = a.h * 0.3;
  const cap = capHeight(dc.g, fit, WORD);
  return cap > maxCap ? fit * (maxCap / cap) : fit;
}

function draw(dc: DrawCtx, t: number) {
  const { g, cfg } = dc;
  const c = cfg.colors;
  const a = area(dc);
  const words = cfg.copy.c1;
  const n = words.length;
  fillBg(dc);

  if (t < T.wipe[1]) {
    drawCrosses(dc, 0.5 * prog(t, 0, 0.1));
    // progress rule + step counter
    g.fillStyle = c.accent;
    g.fillRect(a.x, a.y + 52, a.w * prog(t, 0, T.wipe[0]), 6);
    const idx = Math.min(n - 1, Math.floor(t / T.step));
    drawText(g, `0${idx + 1} / 0${n}`, a.x, a.y + 34, 30, { mono: true, tracking: 0.1, color: c.muted, align: 'left' });

    words.forEach((word, i) => {
      const u = t - i * T.step;
      const pIn = prog(u, 0, 0.12, E.outQuart);
      const pOut = i < n - 1 ? prog(u, T.step - 0.07, T.step, E.inCubic) : 0;
      const off = (1 - pIn) * 1.3 - pOut * 1.3;
      const fs = wordSize(dc, word);
      const cap = capHeight(g, fs, WORD);
      const skid = (1 - pIn) * 24 * (i % 2 ? 1 : -1); // tiny horizontal skid on entry
      maskText(dc, word, a.cx + skid, a.cy + cap / 2, fs, { ...WORD, color: i === n - 1 ? c.accent : c.text }, off);
    });
  }

  // brand sits under the wipe so it is revealed as the colour block leaves, never over it
  if (t >= T.brand - 0.02) {
    g.save();
    drift(dc, 1 + 0.025 * prog(t, T.brand, STORY_END, E.outCubic));
    drawBrandScene(dc, t, T.brand, 'mask');
    g.restore();
  }

  drawWipe(dc, t, T.wipe[0], T.wipe[1], T.wipe[2], c.accent, 'y');
}

export const ideaToReality: Concept = {
  id: 'idea-to-reality',
  no: 1,
  name: 'Idea to Reality',
  blurb: 'Fast kinetic type. IDEA, INVESTMENT, EXECUTION, REALITY cut hard, then an accent wipe lands the brand.',
  image: 'optional',
  draw,
};
