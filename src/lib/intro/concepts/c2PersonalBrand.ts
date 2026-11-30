import { STORY_END } from '../config';
import { E, lerp, prog } from '../ease';
import { area, drawCrosses, drawLockupText, drawPlate, drift, fillBg, layoutLockup, ring, type DrawCtx } from '../draw';
import type { Concept } from './types';

/** Timeline (seconds). Edit these to retime the concept. */
const T = { ring: [0.0, 0.5] as const, reveal: [0.08, 0.6] as const, text: 0.62, settle: [0.55, 0.95] as const };

function draw(dc: DrawCtx, t: number) {
  const { g, cfg } = dc;
  const c = cfg.colors;
  const a = area(dc);
  fillBg(dc);
  drawCrosses(dc, 0.45 * prog(t, 0, 0.2));

  // The DP is the hero here. Without an image the accent monogram plate stands in, so the layout never changes.
  const R = Math.min(a.w * 0.3, a.h * 0.22);
  const L = layoutLockup(dc, R);
  const badge = L.badge!;

  // 1) outline draws itself, 2) the circle opens inside it
  const sweep = prog(t, T.ring[0], T.ring[1], E.inOutCubic);
  const open = prog(t, T.reveal[0], T.reveal[1], E.outQuart);
  const scale = lerp(0.9, 1, E.outCubic(prog(t, 0, 0.7)));

  g.save();
  g.translate(badge.cx, badge.cy);
  g.scale(scale, scale);
  drawPlate(dc, 0, 0, badge.r, { clipR: badge.r * open });
  const gap = badge.r * 0.07;
  ring(g, 0, 0, badge.r + gap, sweep, Math.max(5, badge.r * 0.03), c.accent);
  // a second, fainter outline that eases out and fades: the "subtle outline animation"
  const echo = prog(t, 0.3, 0.95, E.outCubic);
  ring(g, 0, 0, badge.r + gap + badge.r * 0.22 * echo, 1, 3, c.muted, 0.55 * (1 - echo) * prog(t, 0.3, 0.4));
  g.restore();

  // 3) brand name slides up, BY DEVEN follows
  g.save();
  drift(dc, 1 + 0.02 * prog(t, T.settle[0], STORY_END, E.outCubic));
  drawLockupText(dc, L, t, T.text, 'mask');
  g.restore();
}

export const personalBrand: Concept = {
  id: 'personal-brand',
  no: 2,
  name: 'Personal Brand Reveal',
  blurb: 'Your DP in a circular frame. The outline draws, the circle opens, the name slides in beneath it.',
  image: 'featured',
  draw,
};
