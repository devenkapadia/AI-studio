import { E, mulberry32, prog } from '../ease';
import { area, capHeight, drawBrandScene, drawCrosses, drawText, fillBg, fitSize, maskText, textWidth, type DrawCtx, type TextStyle } from '../draw';
import type { Concept } from './types';

/** Timeline (seconds). Edit these to retime the concept. */
const T = { start: 0.05, row: 0.13, rowDur: 0.2, notEqual: 0.31, count: [0, 0.45] as const, struck: 0.5, strike: 0.62, exit: 0.8, brand: 0.98 };
const WORD: TextStyle = { stretch: 'condensed' };
const MONO: TextStyle = { mono: true, tracking: 0.04 };

/** Vector operators: the display face has no ≠ glyph, and shapes stay identical in every browser. */
function drawOp(dc: DrawCtx, kind: '+' | '≠', cx: number, cy: number, size: number, color: string, k: number) {
  if (k <= 0) return;
  const g = dc.g;
  const th = size * 0.17;
  g.save();
  g.translate(cx, cy);
  g.scale(k, k);
  g.fillStyle = color;
  if (kind === '+') {
    g.fillRect(-size / 2, -th / 2, size, th);
    g.fillRect(-th / 2, -size / 2, th, size);
  } else {
    g.fillRect(-size / 2, -size * 0.27 - th / 2, size, th);
    g.fillRect(-size / 2, size * 0.27 - th / 2, size, th);
    g.strokeStyle = color;
    g.lineWidth = th;
    g.beginPath();
    g.moveTo(size * 0.3, -size * 0.62);
    g.lineTo(-size * 0.3, size * 0.62);
    g.stroke();
  }
  g.restore();
}

function draw(dc: DrawCtx, t: number) {
  const { g, cfg } = dc;
  const c = cfg.colors;
  const a = area(dc);
  const q = cfg.copy.c3;
  fillBg(dc);

  if (t < T.brand) {
    drawCrosses(dc, 0.45 * prog(t, 0, 0.1));
    const words = [q.a, q.b, q.c, q.d];
    const ops: (null | '+' | '≠')[] = [null, '+', '≠', null];
    const widest = words.reduce((w, s) => (textWidth(g, s, 100, WORD) > textWidth(g, w, 100, WORD) ? s : w), words[0]);

    // one shared size so the equation reads as a single block; the left column holds the operators
    let fs = fitSize(g, widest, a.w, WORD);
    for (let i = 0; i < 24; i++) {
      const cap = capHeight(g, fs, WORD);
      const fitsW = cap * 1.25 + textWidth(g, widest, fs, WORD) <= a.w;
      const fitsH = cap * 4 + cap * 0.3 * 3 <= a.h * 0.72;
      if (fitsW && fitsH) break;
      fs *= 0.95;
    }
    const cap = capHeight(g, fs, WORD);
    const gap = cap * 0.3;
    const col = cap * 1.25;
    const top = a.cy - (cap * 4 + gap * 3) / 2;
    const x0 = a.x + (a.w - (col + textWidth(g, widest, fs, WORD))) / 2;
    const exitP = (i: number) => prog(t, T.exit + i * 0.02, T.exit + i * 0.02 + 0.14, E.inCubic);
    const exitAll = 1 - prog(t, T.exit, T.exit + 0.1);

    // a claimed "100%" counts up, then gets struck through
    const label = `${Math.round(100 * prog(t, T.count[0], T.count[1], E.outCubic))}%`;
    const ly = a.y + 40;
    const struck = prog(t, T.struck, T.struck + 0.08, E.outCubic);
    g.save();
    g.globalAlpha *= prog(t, 0, 0.06) * exitAll;
    drawText(g, 'RETURN', a.x, ly, 28, { mono: true, tracking: 0.12, color: c.muted, align: 'left' });
    drawText(g, label, a.x + a.w, ly, 44, { ...MONO, color: struck > 0 ? c.muted : c.accent, align: 'right' });
    if (struck > 0) {
      const w = textWidth(g, label, 44, MONO);
      g.strokeStyle = c.accent;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(a.x + a.w, ly - 14);
      g.lineTo(a.x + a.w - w * struck, ly - 14);
      g.stroke();
    }
    g.restore();

    words.forEach((word, i) => {
      const t0 = T.start + i * T.row;
      const off = (1 - prog(t, t0, t0 + T.rowDur, E.outQuart)) * 1.3 - exitP(i) * 1.3;
      const y = top + cap + i * (cap + gap);
      maskText(dc, word, x0 + col, y, fs, { ...WORD, color: c.text, align: 'left' }, off);

      const op = ops[i];
      if (op) {
        const k = E.outBack(prog(t, op === '≠' ? T.notEqual : t0 + 0.04, (op === '≠' ? T.notEqual : t0 + 0.04) + 0.16));
        const since = t - T.notEqual;
        const shake = op === '≠' && since > 0 ? Math.sin(since * 90) * 8 * (1 - prog(t, T.notEqual, T.notEqual + 0.2)) : 0;
        drawOp(dc, op, x0 + cap * 0.5 + shake, y - cap / 2, cap * 0.78, op === '≠' ? c.accent : c.muted, Math.max(0, k) * (1 - exitP(i)));
      }

      // the claim ("guaranteed profit") gets struck out
      if (i >= 2) {
        const s0 = T.strike + (i - 2) * 0.08;
        const s = prog(t, s0, s0 + 0.12, E.outQuart);
        if (s > 0) {
          g.save();
          g.globalAlpha = 1 - exitP(i);
          g.fillStyle = c.accent;
          g.fillRect(x0 + col - cap * 0.08, y - cap * 0.57, (textWidth(g, word, fs, WORD) + cap * 0.16) * s, cap * 0.14);
          g.restore();
        }
      }
    });

    // ticking digits that settle to zeros: subtle number texture, deterministic per frame
    const rnd = mulberry32(Math.round(t * 30) + 7);
    const live = prog(t, 0.05, 0.6) < 1;
    const digits = Array.from({ length: 12 }, () => (live ? Math.floor(rnd() * 10) : 0)).join(' ');
    drawText(g, digits, a.x, a.y + a.h - 8, 26, { mono: true, tracking: 0.1, color: c.muted, align: 'left', alpha: 0.5 * exitAll });
  }

  if (t >= T.brand - 0.02) drawBrandScene(dc, t, T.brand, 'box');
}

export const businessEquation: Concept = {
  id: 'business-equation',
  no: 3,
  name: 'The Business Equation',
  blurb: 'INVESTMENT + EXECUTION ≠ GUARANTEED PROFIT. A claimed 100% counts up and gets struck, then the equation collapses into the brand.',
  image: 'optional',
  draw,
};
