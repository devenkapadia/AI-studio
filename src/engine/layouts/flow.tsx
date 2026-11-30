import { motion } from 'framer-motion';
import type { Scene } from '@/types';
import { Frame, type SceneCtx } from '../Frame';
import { Counter } from '../text';
import { COLORS, hexA } from '../theme';
import { layoutData } from '@/lib/layouts/registry';
import { Connector, EASE, EmptyHint, Heading, autoGap, fmtN, isHidden, itemAnim, toneColor } from './shared';

/* ------------------------------ PROCESS FLOW ----------------------- */

export function ProcessFlowScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'process_flow');
  const accent = ctx.theme.accent;
  const n = d.steps.length;
  const manual = ctx.step !== undefined;
  const gap = autoGap(ctx, n);
  const dense = n >= 5;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 28, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={60} />
        {n === 0 ? (
          <EmptyHint what="steps" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            {d.steps.map((st, i) => (
              <div key={st.id} style={{ display: 'contents' }}>
                {i > 0 && <Connector color={accent} height={n >= 6 ? 24 : dense ? 34 : 46} show={!isHidden(ctx, i)} delay={0.4 + i * gap - 0.2} manual={manual} />}
                <motion.div
                  {...itemAnim(ctx, i, n, 'sequence', { start: 0.4, gap })}
                  style={{ flex: '0 1 auto', minHeight: 0, display: 'flex', alignItems: 'center', gap: 28, background: COLORS.surface, borderLeft: `10px solid ${accent}`, padding: n >= 6 ? '12px 28px' : dense ? '16px 28px' : '24px 32px' }}
                >
                  {d.showNumbers && (
                    <span className="reel-condensed" style={{ fontSize: dense ? 64 : 80, fontWeight: 900, color: accent, lineHeight: 1, minWidth: 84 }}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div className="reel-font" style={{ fontSize: dense ? 42 : st.label.length > 24 ? 46 : 56, fontWeight: 800, lineHeight: 1.08 }}>
                      {st.label}
                    </div>
                    {st.detail && (
                      <div className="reel-font" style={{ fontSize: dense ? 28 : 34, color: COLORS.mute, marginTop: 6, lineHeight: 1.22 }}>
                        {st.detail}
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ FUNNEL ----------------------------- */

export function FunnelScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'funnel');
  const accent = ctx.theme.accent;
  const st = d.stages;
  const n = st.length;
  const max = Math.max(1, ...st.map((x) => x.value));
  const gap = autoGap(ctx, n);
  const val = (v: number) => `${d.prefix}${fmtN(v, Number.isInteger(v) ? 0 : 1)}${d.unit}`;
  const dense = n >= 5;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 26, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={60} />
        {n === 0 ? (
          <EmptyHint what="funnel stages" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: dense ? 8 : 14 }}>
            {st.map((s, i) => {
              const pct = Math.max(0.3, s.value / max);
              const prev = i > 0 ? st[i - 1].value : 0;
              const lost = prev > 0 ? Math.round((1 - s.value / prev) * 100) : 0;
              const shade = hexA(accent, 1 - (i / Math.max(1, n)) * 0.55);
              return (
                <div key={s.id} style={{ display: 'contents' }}>
                  {i > 0 && d.showDropOff && prev > 0 && (
                    <motion.div {...itemAnim(ctx, i, n, 'fade_slide', { start: 0.4, gap, from: { opacity: 0 } })} className="reel-mono" style={{ textAlign: 'center', fontSize: dense ? 26 : 30, color: lost > 0 ? COLORS.red : COLORS.mute, letterSpacing: '0.08em', flex: 'none' }}>
                      {lost > 0 ? `▼ ${lost}% DROP OFF` : '▼ NO DROP'}
                    </motion.div>
                  )}
                  <motion.div {...itemAnim(ctx, i, n, 'sequence', { start: 0.4, gap, from: { opacity: 0, y: -30 } })} style={{ flex: '0 1 auto', minHeight: 0 }}>
                    <div className="reel-font" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: dense ? 32 : 40, fontWeight: 800, marginBottom: 6, gap: 20 }}>
                      <span style={{ minWidth: 0, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }}>{s.label}</span>
                      <span style={{ color: accent, flex: 'none', maxWidth: 380, whiteSpace: 'nowrap', fontSize: val(s.value).length > 9 ? '0.8em' : undefined }}>
                        <Counter to={s.value} seconds={1} delay={0.4 + i * gap} format={val} />
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: isHidden(ctx, i) ? 0 : `${pct * 100}%` }}
                        transition={ctx.step !== undefined ? { duration: 0.5, ease: EASE } : { delay: 0.4 + i * gap, duration: 0.8, ease: EASE }}
                        style={{ height: n >= 6 ? 38 : dense ? 46 : 62, background: shade, clipPath: 'polygon(0 0, 100% 0, 94% 100%, 6% 100%)' }}
                      />
                    </div>
                    {s.note && (
                      <div className="reel-mono" style={{ textAlign: 'center', fontSize: 24, color: COLORS.mute, marginTop: 4 }}>
                        {s.note}
                      </div>
                    )}
                  </motion.div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ FLYWHEEL --------------------------- */

const R = 320;
const C = 456; // centre of the 912 × 912 drawing area
const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (deg: number, r = R) => ({ x: C + r * Math.cos(rad(deg)), y: C + r * Math.sin(rad(deg)) });

export function FlywheelScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'flywheel');
  const accent = ctx.theme.accent;
  const nodes = d.nodes;
  const n = nodes.length;
  const manual = ctx.step !== undefined;
  const gap = Math.min(0.6, Math.max(0.3, (ctx.seconds * 0.55) / Math.max(n, 1)));
  const wide = n <= 4 ? 250 : 210;
  const tall = n <= 4 ? 116 : 104;
  const pad = n <= 4 ? 20 : 17; // degrees trimmed from each end of an arc so it clears the node boxes
  // the centre label must fit between the left/right nodes: size it from its longest word (~0.85 em per capital)
  const longest = Math.max(1, ...d.center.split(/\s+/).map((w) => w.length));
  const centerSize = Math.max(34, Math.min(70, Math.floor(320 / (longest * 0.85))));
  const stepDeg = 360 / Math.max(n, 1);
  const angle = (i: number) => -90 + i * stepDeg;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={58} />
        {n === 0 ? (
          <EmptyHint what="nodes" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ position: 'relative', width: 912, height: 912, flex: 'none' }}>
              <svg viewBox="0 0 912 912" style={{ position: 'absolute', inset: 0, width: 912, height: 912, overflow: 'visible' }}>
                <circle cx={C} cy={C} r={R} fill="none" stroke={COLORS.line} strokeWidth="3" strokeDasharray="6 14" />
                {nodes.map((_, i) => {
                  // arc i runs clockwise from node i to node i+1 (the last arc closes the loop back to node 0)
                  const a0 = angle(i) + pad;
                  const a1 = angle(i) + stepDeg - pad;
                  const p0 = polar(a0);
                  const p1 = polar(a1);
                  const large = a1 - a0 > 180 ? 1 : 0;
                  // arrowhead at p1: tangent (direction of travel, clockwise) and its normal
                  const tx = -Math.sin(rad(a1));
                  const ty = Math.cos(rad(a1));
                  const nx = Math.cos(rad(a1));
                  const ny = Math.sin(rad(a1));
                  const len = 34;
                  const half = 22;
                  const tip = { x: p1.x + tx * len, y: p1.y + ty * len };
                  const l = { x: p1.x + nx * half, y: p1.y + ny * half };
                  const r = { x: p1.x - nx * half, y: p1.y - ny * half };
                  // appears once its destination node is on screen
                  const dest = (i + 1) % n;
                  const visible = !manual || (ctx.step ?? 0) > (dest === 0 ? n - 1 : dest);
                  const delay = 0.4 + (dest === 0 ? n : dest) * gap - 0.15;
                  return (
                    <g key={i}>
                      <motion.path
                        d={`M ${p0.x} ${p0.y} A ${R} ${R} 0 ${large} 1 ${p1.x} ${p1.y}`}
                        fill="none"
                        stroke={accent}
                        strokeWidth="9"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: visible ? 1 : 0 }}
                        transition={manual ? { duration: 0.4 } : { delay, duration: 0.45, ease: EASE }}
                      />
                      <motion.polygon
                        points={`${tip.x},${tip.y} ${l.x},${l.y} ${r.x},${r.y}`}
                        fill={accent}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: visible ? 1 : 0 }}
                        transition={manual ? { duration: 0.2 } : { delay: delay + 0.35, duration: 0.2 }}
                      />
                    </g>
                  );
                })}
              </svg>
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15, duration: 0.6, ease: EASE }}
                className="reel-condensed"
                style={{ position: 'absolute', left: C - 170, top: C - 150, width: 340, height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: centerSize, fontWeight: 900, lineHeight: 0.98, color: accent, letterSpacing: '-0.01em', padding: 20 }}
              >
                {d.center}
              </motion.div>
              {nodes.map((nd, i) => {
                const p = polar(angle(i));
                return (
                  <motion.div
                    key={nd.id}
                    {...itemAnim(ctx, i, n, 'radial', { start: 0.4, gap })}
                    className="reel-font"
                    style={{ position: 'absolute', left: p.x - wide / 2, top: p.y - tall / 2, width: wide, height: tall, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: COLORS.surface2, border: `4px solid ${accent}`, fontSize: nd.label.length > 16 ? 32 : 38, fontWeight: 800, lineHeight: 1.08, padding: '0 14px' }}
                  >
                    {nd.label}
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

/* ------------------------------ DECISION TREE ---------------------- */

function Pill({ text, tone, accent, size }: { text: string; tone: Parameters<typeof toneColor>[0]; accent: string; size: number }) {
  const c = toneColor(tone, accent);
  return (
    <div className="reel-font" style={{ alignSelf: 'center', fontSize: size, fontWeight: 900, letterSpacing: '0.1em', color: '#101114', background: c, padding: '6px 22px', lineHeight: 1.1, textAlign: 'center' }}>
      {text}
    </div>
  );
}

export function DecisionTreeScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'decision_tree');
  const accent = ctx.theme.accent;
  const br = d.branches;
  const n = br.length;
  const wide = n === 2;
  const kids = br.some((b) => b.children.length > 0);
  const f = wide ? (kids ? 0.9 : 1) : kids ? 0.66 : 0.78; // type scale
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22, minHeight: 0 }}>
        {scene.onScreen && <Heading scene={scene} ctx={ctx} color={accent} base={54} />}
        {!d.question && n === 0 ? (
          <EmptyHint what="a question and its answers" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <motion.div initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} className="reel-font" style={{ background: hexA(accent, 0.12), border: `4px solid ${accent}`, padding: '26px 32px', fontSize: d.question.length > 70 ? 42 : 52, fontWeight: 800, lineHeight: 1.12, textAlign: 'center', flex: 'none' }}>
              {d.question}
            </motion.div>
            <div style={{ height: 40, display: 'flex', justifyContent: 'center', flex: 'none' }}>
              <div style={{ width: 6, background: accent }} />
            </div>
            <div style={{ display: 'flex', gap: 16, alignItems: 'stretch', minHeight: 0 }}>
              {br.map((b, i) => {
                const c = toneColor(b.tone, accent);
                const hasKids = b.children.length > 0;
                return (
                  <motion.div key={b.id} {...itemAnim(ctx, i, n, 'sequence', { start: 0.6, gap: 0.6, from: { opacity: 0, y: 40 } })} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
                    <div style={{ height: 34, position: 'relative', flex: 'none' }}>
                      <div style={{ position: 'absolute', top: 0, height: 6, background: accent, left: i === 0 ? '50%' : -8, right: i === n - 1 ? '50%' : -8 }} />
                      <div style={{ position: 'absolute', top: 0, bottom: 0, left: 'calc(50% - 3px)', width: 6, background: accent }} />
                    </div>
                    <Pill text={b.label} tone={b.tone} accent={accent} size={Math.round(40 * f)} />
                    <div style={{ height: 22, width: 6, background: c, alignSelf: 'center', flex: 'none' }} />
                    <div className="reel-font" style={{ background: COLORS.surface, border: `3px solid ${c}`, padding: wide ? '18px 22px' : '12px 10px', fontSize: Math.round((hasKids ? 40 : 44) * f), fontWeight: hasKids ? 700 : 800, lineHeight: 1.12, textAlign: 'center', color: hasKids ? COLORS.ink : c }}>
                      {b.outcome}
                    </div>
                    {hasKids &&
                      b.children.map((ch) => {
                        const cc = toneColor(ch.tone, accent);
                        return (
                          <div key={ch.id} style={{ display: 'flex', flexDirection: 'column', marginTop: 0 }}>
                            <div style={{ height: 22, width: 6, background: cc, alignSelf: 'center' }} />
                            <Pill text={ch.label} tone={ch.tone} accent={accent} size={Math.round(32 * f)} />
                            <div style={{ height: 16, width: 6, background: cc, alignSelf: 'center' }} />
                            <div className="reel-font" style={{ background: hexA(cc, 0.12), border: `3px solid ${cc}`, padding: wide ? '12px 18px' : '10px 8px', fontSize: Math.round(38 * f), fontWeight: 800, lineHeight: 1.12, textAlign: 'center', color: cc }}>
                              {ch.outcome}
                            </div>
                          </div>
                        );
                      })}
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
