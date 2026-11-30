import { motion } from 'framer-motion';
import type { Scene } from '@/types';
import { Frame, type SceneCtx } from '../Frame';
import { Counter } from '../text';
import { COLORS, hexA } from '../theme';
import { layoutData } from '@/lib/layouts/registry';
import { EASE, EmptyHint, Heading, autoGap, fmtN, itemAnim, toneColor } from './shared';

/* ------------------------------ 2x2 MATRIX ------------------------- */

export function MatrixScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'matrix');
  const accent = ctx.theme.accent;
  const items = d.items;
  const n = items.length;
  const q = d.quadrants;
  const gap = autoGap(ctx, n);
  const corner = (text: string, pos: React.CSSProperties) =>
    text ? (
      <div className="reel-mono" style={{ position: 'absolute', fontSize: 26, letterSpacing: '0.14em', color: hexA(COLORS.ink, 0.38), fontWeight: 700, ...pos }}>
        {text}
      </div>
    ) : null;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={56} />
        {n === 0 ? (
          <EmptyHint what="dots to plot" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 16 }}>
            {/* y axis */}
            <div className="reel-mono" style={{ width: 52, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: 26, letterSpacing: '0.14em', color: COLORS.mute }}>
              <span>{d.yLow} {'\u2192'}</span>
              <span style={{ color: accent }}>{d.yHigh}</span>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ position: 'relative', flex: 1, minHeight: 0, background: COLORS.surface, border: `3px solid ${COLORS.line}` }}>
                <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 3, background: COLORS.line }} />
                <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 3, background: COLORS.line }} />
                {corner(q.topLeft, { left: 18, top: 14 })}
                {corner(q.topRight, { right: 18, top: 14, textAlign: 'right' })}
                {corner(q.bottomLeft, { left: 18, bottom: 14 })}
                {corner(q.bottomRight, { right: 18, bottom: 14, textAlign: 'right' })}
                {items.map((it, i) => {
                  const c = toneColor(it.tone, accent);
                  const left = it.x > 50;
                  // keep dots off the border so labels stay inside
                  const px = 6 + (it.x / 100) * 88;
                  const py = 8 + ((100 - it.y) / 100) * 84;
                  return (
                    <motion.div
                      key={it.id}
                      {...itemAnim(ctx, i, n, 'pop', { start: 0.5, gap })}
                      style={{ position: 'absolute', left: `${px}%`, top: `${py}%`, width: 0, height: 0 }}
                    >
                      <div style={{ position: 'absolute', left: -22, top: -22, width: 44, height: 44, borderRadius: 99, background: c, border: '6px solid #101114', boxShadow: `0 0 0 4px ${c}` }} />
                      <div className="reel-font" style={{ position: 'absolute', top: -24, [left ? 'right' : 'left']: 40, width: 'max-content', maxWidth: 330, fontSize: 34, fontWeight: 800, lineHeight: 1.05, background: 'rgba(16,17,20,.88)', padding: '4px 14px', color: COLORS.ink, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                        {it.label}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
              <div className="reel-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, letterSpacing: '0.14em', color: COLORS.mute, flex: 'none' }}>
                <span>{'\u2190'} {d.xLow}</span>
                <span style={{ color: accent }}>{d.xHigh} {'\u2192'}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ COST STACK ------------------------- */

const H = 760;
const MIN_SEG = 48;

/** Segment heights proportional to value, never below MIN_SEG, shrinking the scale until everything fits in H. */
function segmentHeights(values: number[], top: number): number[] {
  let scale = H / Math.max(top, 1);
  let hs = values.map((v) => Math.max(MIN_SEG, v * scale));
  for (let k = 0; k < 12 && hs.reduce((a, b) => a + b, 0) > H; k++) {
    scale *= 0.92;
    hs = values.map((v) => Math.max(MIN_SEG, v * scale));
  }
  return hs;
}

/** shrink long money strings so they never push the label out of the 560px stack */
const moneyFont = (chars: number, base: number) => (chars <= 7 ? base : Math.max(20, Math.floor((base * 7.5) / chars)));

export function CostStackScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'cost_stack');
  const accent = ctx.theme.accent;
  const items = d.items;
  const n = items.length;
  const total = items.reduce((a, b) => a + b.value, 0);
  const hasPrice = d.price > 0;
  const manual = ctx.step !== undefined;
  const gap = autoGap(ctx, n);
  const money = (v: number) => `${d.prefix}${fmtN(v, Number.isInteger(v) ? 0 : 2)}${d.unit}`;
  const hs = segmentHeights(items.map((i) => i.value), Math.max(total, hasPrice ? d.price : 0));
  const stackH = hs.reduce((a, b) => a + b, 0);
  // price line sits where the price falls on the same scale as the stack
  const unit = total > 0 ? stackH / total : 0;
  const priceH = hasPrice && unit ? Math.min(H + 40, d.price * unit) : 0;
  const allShown = !manual || (ctx.step ?? 0) >= n;
  const profit = d.price - total;
  const totalAt = 0.4 + n * gap + 0.2;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={56} />
        {n === 0 ? (
          <EmptyHint what="cost items" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 34, alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 10 }}>
            <div style={{ position: 'relative', width: 560, height: H + 40, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', flex: 'none' }}>
              {/* total sits on top of the stack */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: allShown ? 1 : 0 }}
                transition={manual ? { duration: 0.4 } : { delay: totalAt, duration: 0.5 }}
                className="reel-condensed"
                style={{ position: 'absolute', left: 0, right: 0, bottom: stackH + 14, textAlign: 'center', fontSize: moneyFont(money(total).length, 76) * 1, fontWeight: 900, lineHeight: 1, color: COLORS.ink, whiteSpace: 'nowrap' }}
              >
                <Counter to={total} seconds={0.9} delay={manual ? 0 : totalAt} format={money} />
              </motion.div>
              <div style={{ display: 'flex', flexDirection: 'column-reverse', borderTop: `0 solid ${COLORS.line}` }}>
                {items.map((it, i) => (
                  <motion.div
                    key={it.id}
                    {...itemAnim(ctx, i, n, 'stack', { start: 0.4, gap })}
                    style={{ height: hs[i], display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '0 22px', background: hexA(accent, 0.95 - (i / Math.max(n, 1)) * 0.6), color: '#101114', borderTop: i < n - 1 ? '3px solid #101114' : undefined, overflow: 'hidden' }}
                  >
                    <span className="reel-font" style={{ fontSize: hs[i] < 70 ? 28 : 36, fontWeight: 800, lineHeight: 1.05, minWidth: 0, overflow: 'hidden', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: Math.max(1, Math.floor((hs[i] - 10) / ((hs[i] < 70 ? 28 : 36) * 1.05))), wordBreak: 'break-word' }}>
                      {it.label}
                    </span>
                    <span className="reel-font" style={{ fontSize: moneyFont(money(it.value).length, hs[i] < 70 ? 28 : 36), fontWeight: 900, flex: 'none' }}>
                      {money(it.value)}
                    </span>
                  </motion.div>
                ))}
              </div>
              {hasPrice && (
                <motion.div
                  initial={{ opacity: 0, scaleX: 0 }}
                  animate={{ opacity: allShown ? 1 : 0, scaleX: allShown ? 1 : 0 }}
                  transition={manual ? { duration: 0.4 } : { delay: totalAt + 0.5, duration: 0.6, ease: EASE }}
                  style={{ position: 'absolute', left: -24, right: -24, bottom: priceH, borderTop: `6px dashed ${COLORS.yellow}`, transformOrigin: 'left' }}
                />
              )}
            </div>
            <div style={{ width: 300, flex: 'none', height: H + 40, position: 'relative' }}>
              {hasPrice && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: allShown ? 1 : 0, x: allShown ? 0 : -20 }}
                  transition={manual ? { duration: 0.4 } : { delay: totalAt + 0.6, duration: 0.5 }}
                  style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(150, priceH - 50) }}
                >
                  <div className="reel-mono" style={{ fontSize: 24, letterSpacing: '0.1em', color: COLORS.yellow }}>{d.priceLabel}</div>
                  <div className="reel-condensed" style={{ fontSize: moneyFont(money(d.price).length, 80) * 1, fontWeight: 900, lineHeight: 1, color: COLORS.yellow, whiteSpace: 'nowrap' }}>{money(d.price)}</div>
                </motion.div>
              )}
              {hasPrice && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: allShown ? 1 : 0 }}
                  transition={manual ? { duration: 0.4 } : { delay: totalAt + 1.1, duration: 0.5 }}
                  style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
                >
                  <div className="reel-mono" style={{ fontSize: 24, letterSpacing: '0.1em', color: COLORS.mute }}>{profit >= 0 ? 'LEFT OVER' : 'LOSS PER UNIT'}</div>
                  <div className="reel-condensed" style={{ fontSize: moneyFont(money(Math.abs(profit)).length + (profit < 0 ? 1 : 0), 80), fontWeight: 900, lineHeight: 1, color: profit >= 0 ? COLORS.green : COLORS.red, whiteSpace: 'nowrap' }}>
                    {profit < 0 ? '\u2212' : ''}
                    {money(Math.abs(profit))}
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ RISK MATRIX ------------------------ */

const zone = (score: number) => (score >= 15 ? COLORS.red : score >= 8 ? COLORS.yellow : COLORS.green);

export function RiskMatrixScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'risk_matrix');
  const accent = ctx.theme.accent;
  const risks = d.risks;
  const n = risks.length;
  const gap = autoGap(ctx, n);
  const G = 700; // grid side
  const cell = G / 5;
  // spread risks that share a cell so every dot stays visible
  const seen = new Map<string, number>();
  const pos = risks.map((r) => {
    const key = `${r.likelihood}:${r.impact}`;
    const k = seen.get(key) ?? 0;
    seen.set(key, k + 1);
    const off = [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1], [0, 1]][k % 6];
    return { x: (r.likelihood - 0.5) * cell + off[0] * 24, y: (5 - r.impact + 0.5) * cell + off[1] * 24 };
  });
  const cols = n > 3 ? 2 : 1;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={54} />
        {n === 0 ? (
          <EmptyHint what="risks" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'stretch', flex: 'none' }}>
              <div className="reel-mono" style={{ width: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: 26, letterSpacing: '0.18em', color: COLORS.mute }}>
                {d.impactLabel} {'\u2191'}
              </div>
              <div>
                <div style={{ position: 'relative', width: G, height: G, display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gridTemplateRows: 'repeat(5,1fr)', gap: 4 }}>
                  {Array.from({ length: 25 }).map((_, k) => {
                    const lk = (k % 5) + 1;
                    const im = 5 - Math.floor(k / 5);
                    const c = zone(lk * im);
                    return (
                      <motion.div key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: (k % 5) * 0.05 + Math.floor(k / 5) * 0.04, duration: 0.4 }} style={{ background: hexA(c, 0.22), border: `2px solid ${hexA(c, 0.35)}` }} />
                    );
                  })}
                  {risks.map((r, i) => {
                    const c = zone(r.likelihood * r.impact);
                    return (
                      <motion.div key={r.id} {...itemAnim(ctx, i, n, 'pop', { start: 0.6, gap })} style={{ position: 'absolute', left: pos[i].x - 33, top: pos[i].y - 33, width: 66, height: 66, borderRadius: 99, background: c, border: '6px solid #101114', boxShadow: `0 0 0 4px ${c}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span className="reel-condensed" style={{ fontSize: 40, fontWeight: 900, color: '#101114', lineHeight: 1 }}>{i + 1}</span>
                      </motion.div>
                    );
                  })}
                </div>
                <div className="reel-mono" style={{ textAlign: 'center', marginTop: 10, fontSize: 26, letterSpacing: '0.18em', color: COLORS.mute }}>{d.likelihoodLabel} {'\u2192'}</div>
              </div>
            </div>
            <div style={{ width: '100%', display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, columnGap: 28, rowGap: 6, flex: 'none' }}>
              {risks.map((r, i) => {
                const c = zone(r.likelihood * r.impact);
                return (
                  <motion.div key={r.id} {...itemAnim(ctx, i, n, 'fade_slide', { start: 0.6, gap, from: { opacity: 0, x: -30 } })} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <span className="reel-condensed" style={{ width: 44, height: 44, borderRadius: 99, background: c, color: '#101114', fontSize: 30, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{i + 1}</span>
                    <span className="reel-font" style={{ fontSize: cols === 2 ? 30 : 38, fontWeight: 700, lineHeight: 1.1, minWidth: 0 }}>{r.label}</span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}
