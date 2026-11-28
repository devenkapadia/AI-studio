import { motion } from 'framer-motion';
import { useState } from 'react';
import type { Scene } from '@/types';
import { Eyebrow, Frame, type SceneCtx } from '../Frame';
import { AnimText, Counter, useRaf } from '../text';
import { COLORS, EVIDENCE, headlineSize, hexA } from '../theme';
import { screenText } from '@/lib/scenes';

const EASE = [0.2, 0.8, 0.2, 1] as const;
const toneColor = (t: 'neutral' | 'bad' | 'good', accent: string) => (t === 'bad' ? COLORS.red : t === 'good' ? COLORS.green : accent);

/* ------------------------------ BIG NUMBER ------------------------- */

export function BigNumberScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const b = scene.bigNumber ?? { prefix: '', value: 0, suffix: '', decimals: 0, label: '', sublabel: '', tone: 'neutral' as const };
  const color = toneColor(b.tone, ctx.theme.accent);
  const long = `${b.prefix}${b.value}${b.suffix}`.length;
  const size = long > 10 ? 190 : long > 7 ? 250 : 320;
  const text = scene.onScreen;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 34 }}>
        {b.label && <Eyebrow color={color}>{b.label}</Eyebrow>}
        <div className="reel-condensed" style={{ fontSize: size, fontWeight: 900, lineHeight: 0.92, letterSpacing: '-0.04em', color }}>
          <Counter to={b.value} seconds={Math.min(2.4, ctx.seconds * 0.55)} decimals={b.decimals} prefix={b.prefix} suffix={b.suffix} />
        </div>
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.5, duration: 0.8, ease: EASE }} style={{ height: 8, background: color, transformOrigin: 'left', width: 260 }} />
        {b.sublabel && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="reel-font" style={{ fontSize: 46, color: COLORS.mute, fontWeight: 500, lineHeight: 1.25 }}>
            {b.sublabel}
          </motion.div>
        )}
        {text && (
          <AnimText text={text} highlights={scene.highlights} anim="fade_slide" seconds={ctx.seconds} accent={color} size={headlineSize(text, 68)} delay={1.1} weight={700} />
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ CLAIM ------------------------------ */

export function ClaimScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const c = scene.claim ?? { handle: '@viral.business', platform: 'Instagram', stat: '' };
  const text = screenText(scene);
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 40 }}>
        <Eyebrow color={COLORS.red}>The claim</Eyebrow>
        <motion.div
          initial={{ opacity: 0, y: 80, rotate: -2.5 }}
          animate={{ opacity: 1, y: 0, rotate: -1.2 }}
          transition={{ duration: 0.9, ease: EASE }}
          style={{ background: '#F5F3EE', color: '#101114', padding: 56, boxShadow: '0 50px 100px rgba(0,0,0,.6)', position: 'relative' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 22, marginBottom: 34 }}>
            <div style={{ width: 84, height: 84, borderRadius: 99, background: `linear-gradient(135deg, ${ctx.theme.accent}, ${ctx.theme.accent2})` }} />
            <div>
              <div className="reel-font" style={{ fontSize: 38, fontWeight: 800 }}>{c.handle}</div>
              <div className="reel-mono" style={{ fontSize: 26, color: '#6b6d75' }}>{c.platform}</div>
            </div>
          </div>
          <AnimText text={text || '“Start this business with ₹50,000 and earn ₹1 lakh a month.”'} highlights={scene.highlights} anim={scene.animation === 'fade_slide' ? 'word_reveal' : scene.animation} seconds={ctx.seconds} accent="#d93f36" color="#101114" size={headlineSize(text, 78)} delay={0.6} weight={800} />
          {c.stat && (
            <div className="reel-mono" style={{ marginTop: 36, fontSize: 28, color: '#6b6d75' }}>
              {c.stat}
            </div>
          )}
        </motion.div>
        <motion.div
          initial={{ opacity: 0, scale: 1.6, rotate: -14 }}
          animate={{ opacity: 1, scale: 1, rotate: -8 }}
          transition={{ delay: Math.min(ctx.seconds * 0.6, 2.4), type: 'spring', stiffness: 220, damping: 14 }}
          className="reel-condensed"
          style={{ alignSelf: 'flex-end', border: `8px solid ${COLORS.red}`, color: COLORS.red, padding: '10px 36px', fontSize: 96, fontWeight: 900, letterSpacing: '0.04em', marginTop: -10 }}
        >
          CLAIMED
        </motion.div>
      </div>
    </Frame>
  );
}

/* ------------------------------ COMPARISON ------------------------- */

export function ComparisonScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const c = scene.comparison ?? { leftTitle: 'LEFT', rightTitle: 'RIGHT', rows: [] };
  const rows = c.rows.filter((r) => r.label || r.left || r.right);
  const text = scene.onScreen;
  const stagger = Math.min(0.55, Math.max(0.25, (ctx.seconds * 0.5) / Math.max(rows.length, 1)));
  const manual = ctx.step !== undefined;
  // Shrink type and spacing as rows increase so the last row is never clipped by the safe area.
  const dense = rows.length >= 4;
  const cellBig = dense ? 46 : 62;
  const cellSmall = dense ? 36 : 42;
  const cellPad = dense ? '14px 22px' : '22px 26px';
  const rowGap = dense ? 14 : 22;
  const leftC = COLORS.mute;
  const rightC = ctx.theme.accent;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: dense ? 24 : 36, minHeight: 0 }}>
        {text && <AnimText text={text} highlights={scene.highlights} anim="fade_slide" seconds={ctx.seconds} accent={ctx.theme.accent} size={headlineSize(text, 64)} weight={800} />}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          {[c.leftTitle, c.rightTitle].map((t, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: -30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.12, duration: 0.5, ease: EASE }}
              className="reel-font"
              style={{ fontSize: dense ? 38 : 44, fontWeight: 900, letterSpacing: '0.1em', padding: dense ? '12px 0' : '22px 0', borderBottom: `8px solid ${i ? rightC : leftC}`, color: i ? rightC : leftC }}
            >
              {t}
            </motion.div>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: rowGap, minHeight: 0 }}>
          {rows.map((r, i) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 40 }}
              animate={manual && i >= (ctx.step ?? 0) ? { opacity: 0, y: 40 } : { opacity: 1, y: 0 }}
              transition={manual ? { duration: 0.45, ease: EASE } : { delay: 0.5 + i * stagger, duration: 0.5, ease: EASE }}
            >
              {r.label && (
                <div className="reel-mono" style={{ fontSize: dense ? 22 : 24, letterSpacing: '0.14em', color: COLORS.mute, marginBottom: dense ? 6 : 8, textTransform: 'uppercase' }}>
                  {r.label}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                <div className="reel-font" style={{ fontSize: r.left.length > 18 ? cellSmall : cellBig, fontWeight: 800, color: COLORS.ink, background: COLORS.surface, padding: cellPad, lineHeight: 1.1 }}>
                  {r.left || '—'}
                </div>
                <div className="reel-font" style={{ fontSize: r.right.length > 18 ? cellSmall : cellBig, fontWeight: 800, color: rightC, background: hexA(rightC, 0.1), border: `2px solid ${hexA(rightC, 0.4)}`, padding: cellPad, lineHeight: 1.1 }}>
                  {r.right || '—'}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------ LIST ------------------------------- */

export function ListScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const l = scene.list ?? { style: 'numbered' as const, title: '', items: [] };
  const items = l.items.filter((i) => i.text);
  const color = l.style === 'cross' ? COLORS.red : l.style === 'check' ? COLORS.green : ctx.theme.accent;
  const text = scene.onScreen;
  const stagger = Math.min(0.7, Math.max(0.3, (ctx.seconds * 0.55) / Math.max(items.length, 1)));
  const manual = ctx.step !== undefined;
  const mark = (i: number) => (l.style === 'numbered' ? String(i + 1).padStart(2, '0') : l.style === 'check' ? '✓' : l.style === 'cross' ? '✕' : '●');
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 36 }}>
        {l.title && <Eyebrow color={color}>{l.title}</Eyebrow>}
        {text && <AnimText text={text} highlights={scene.highlights} anim="fade_slide" seconds={ctx.seconds} accent={color} size={headlineSize(text, 76)} weight={800} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          {items.map((it, i) => (
            <motion.div
              key={it.id}
              initial={{ opacity: 0, x: -70 }}
              animate={manual && i >= (ctx.step ?? 0) ? { opacity: 0, x: -70 } : { opacity: 1, x: 0 }}
              transition={manual ? { duration: 0.45, ease: EASE } : { delay: 0.4 + i * stagger, duration: 0.55, ease: EASE }}
              style={{ display: 'flex', gap: 30, alignItems: 'flex-start', padding: '26px 30px', background: COLORS.surface, borderLeft: `10px solid ${color}` }}
            >
              <span className="reel-condensed" style={{ fontSize: l.style === 'numbered' ? 74 : 62, fontWeight: 900, color, lineHeight: 1, minWidth: 90 }}>
                {mark(i)}
              </span>
              <div>
                <div className="reel-font" style={{ fontSize: it.text.length > 40 ? 44 : 54, fontWeight: 800, lineHeight: 1.1 }}>
                  {it.text}
                </div>
                {it.detail && (
                  <div className="reel-font" style={{ fontSize: 34, color: COLORS.mute, marginTop: 10, lineHeight: 1.3 }}>
                    {it.detail}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------ TIMELINE --------------------------- */

export function TimelineScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const events = (scene.timeline ?? []).filter((e) => e.title || e.date);
  const accent = ctx.theme.accent;
  const text = scene.onScreen;
  const step = Math.min(1, Math.max(0.35, (ctx.seconds * 0.7) / Math.max(events.length, 1)));
  const manual = ctx.step !== undefined;
  const autoLine = useRaf(Math.max(1, events.length * step) * 1000, 300);
  const lineP = manual ? Math.min(1, (ctx.step ?? 0) / Math.max(events.length, 1)) : autoLine;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 40, minHeight: 0 }}>
        <Eyebrow color={accent}>Timeline</Eyebrow>
        {text && <AnimText text={text} highlights={scene.highlights} anim="fade_slide" seconds={ctx.seconds} accent={accent} size={headlineSize(text, 70)} weight={800} />}
        <div style={{ position: 'relative', flex: 1, paddingLeft: 90, display: 'flex', flexDirection: 'column', justifyContent: 'space-around', minHeight: 0 }}>
          <div style={{ position: 'absolute', left: 21, top: 14, bottom: 14, width: 6, background: COLORS.line }} />
          <div style={{ position: 'absolute', left: 21, top: 14, width: 6, height: `calc((100% - 28px) * ${lineP})`, background: accent }} />
          {events.map((e, i) => {
            const ev = e.evidence ? EVIDENCE[e.evidence] : null;
            return (
              <motion.div
                key={e.id}
                initial={{ opacity: 0, x: 60 }}
                animate={manual && i >= (ctx.step ?? 0) ? { opacity: 0, x: 60 } : { opacity: 1, x: 0 }}
                transition={manual ? { duration: 0.45, ease: EASE } : { delay: 0.3 + i * step, duration: 0.5, ease: EASE }}
                style={{ position: 'relative' }}
              >
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: manual && i >= (ctx.step ?? 0) ? 0 : 1 }}
                  transition={manual ? { duration: 0.3 } : { delay: 0.3 + i * step, type: 'spring', stiffness: 300, damping: 15 }}
                  style={{ position: 'absolute', left: -81, top: 10, width: 40, height: 40, borderRadius: 99, background: COLORS.bg, border: `8px solid ${accent}` }}
                />
                <div className="reel-mono" style={{ fontSize: 34, color: accent, fontWeight: 700, letterSpacing: '0.06em', display: 'flex', gap: 20, alignItems: 'center' }}>
                  {e.date}
                  {ev && <span style={{ fontSize: 20, border: `2px solid ${ev.color}`, color: ev.color, padding: '2px 10px', letterSpacing: '0.1em' }}>{ev.label}</span>}
                </div>
                <div className="reel-font" style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.1, marginTop: 6 }}>{e.title}</div>
                {e.detail && <div className="reel-font" style={{ fontSize: 32, color: COLORS.mute, marginTop: 6, lineHeight: 1.3 }}>{e.detail}</div>}
              </motion.div>
            );
          })}
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------ GRAPH ------------------------------ */

export function GraphScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const g = scene.graph ?? { kind: 'bar' as const, title: '', prefix: '', unit: '', items: [] };
  const accent = ctx.theme.accent;
  const text = scene.onScreen;
  const items = g.items.filter((i) => i.label);
  const max = Math.max(1, ...items.map((i) => i.value));
  const val = (v: number) => `${g.prefix}${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(v)}${g.unit}`;
  const stagger = 0.18;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 40, minHeight: 0 }}>
        {g.title && <Eyebrow color={accent}>{g.title}</Eyebrow>}
        {text && <AnimText text={text} highlights={scene.highlights} anim="fade_slide" seconds={ctx.seconds} accent={accent} size={headlineSize(text, 70)} weight={800} />}
        {g.kind === 'hbar' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 30, justifyContent: 'center', flex: 1 }}>
            {items.map((it, i) => (
              <div key={it.id}>
                <div className="reel-font" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 42, fontWeight: 700, marginBottom: 10 }}>
                  <span>{it.label}</span>
                  <Counter to={it.value} seconds={1.2} delay={0.3 + i * stagger} format={val} />
                </div>
                <div style={{ height: 40, background: COLORS.surface }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${(it.value / max) * 100}%` }} transition={{ delay: 0.3 + i * stagger, duration: 1.1, ease: EASE }} style={{ height: '100%', background: i === 0 ? accent : hexA(accent, 0.55) }} />
                </div>
              </div>
            ))}
          </div>
        )}
        {g.kind === 'bar' && <VBars items={items} max={max} accent={accent} val={val} stagger={stagger} />}
        {g.kind === 'line' && <LineChart items={items} max={max} accent={accent} val={val} />}
      </div>
    </Frame>
  );
}

function VBars({ items, max, accent, val, stagger }: { items: { id: string; label: string; value: number }[]; max: number; accent: string; val: (n: number) => string; stagger: number }) {
  const H = 780;
  return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: 26, borderBottom: `4px solid ${COLORS.line}`, paddingBottom: 0 }}>
      {items.map((it, i) => (
        <div key={it.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: H + 150 }}>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 + i * stagger }} className="reel-font" style={{ fontSize: items.length > 4 ? 30 : 38, fontWeight: 800, marginBottom: 12 }}>
            {val(it.value)}
          </motion.div>
          <motion.div initial={{ height: 0 }} animate={{ height: (it.value / max) * H }} transition={{ delay: 0.3 + i * stagger, duration: 1.1, ease: EASE }} style={{ width: '100%', background: i === 0 ? accent : hexA(accent, 0.6) }} />
        </div>
      ))}
      <div style={{ position: 'absolute' }} />
    </div>
  );
}

function LineChart({ items, max, accent, val }: { items: { id: string; label: string; value: number }[]; max: number; accent: string; val: (n: number) => string }) {
  const W = 912;
  const H = 700;
  const n = items.length;
  const pts = items.map((it, i) => [n === 1 ? W / 2 : (i / (n - 1)) * W, H - (it.value / max) * (H - 40) - 20] as const);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ');
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <svg viewBox={`-30 -20 ${W + 60} ${H + 40}`} style={{ width: '100%', overflow: 'visible' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1="0" x2={W} y1={H - f * (H - 40) - 20} y2={H - f * (H - 40) - 20} stroke={COLORS.line} strokeWidth="2" />
        ))}
        <motion.path d={d} fill="none" stroke={accent} strokeWidth="10" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.3, duration: 1.6, ease: EASE }} />
        {pts.map((p, i) => (
          <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + (i / Math.max(1, n - 1)) * 1.6 }}>
            <circle cx={p[0]} cy={p[1]} r="14" fill={COLORS.bg} stroke={accent} strokeWidth="8" />
            <text x={p[0]} y={p[1] - 32} textAnchor="middle" fill={COLORS.ink} fontSize="34" fontWeight="800" className="reel-font">
              {val(items[i].value)}
            </text>
          </motion.g>
        ))}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }} className="reel-mono">
        {items.map((it) => (
          <span key={it.id} style={{ fontSize: 28, color: COLORS.mute }}>
            {it.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ VERDICT / SCORECARD ---------------- */

export function VerdictScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const s = scene.scorecard ?? { title: 'VERDICT', items: [], verdict: '' as const, verdictLabel: '' };
  const vcol = s.verdict === 'go' ? COLORS.green : s.verdict === 'nogo' ? COLORS.red : s.verdict === 'maybe' ? COLORS.yellow : ctx.theme.accent;
  const defaultLabel = s.verdict === 'go' ? 'WORKS' : s.verdict === 'nogo' ? 'DOES NOT WORK' : s.verdict === 'maybe' ? 'IT DEPENDS' : '';
  const label = s.verdictLabel || defaultLabel;
  const items = s.items.filter((i) => i.label);
  const avg = items.length ? items.reduce((a, b) => a + b.score, 0) / items.length : 0;
  const text = scene.onScreen;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 38 }}>
        <Eyebrow color={vcol}>{s.title}</Eyebrow>
        {label && (
          <motion.div
            initial={{ opacity: 0, scale: 1.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: items.length ? 0.4 + items.length * 0.25 : 0.2, type: 'spring', stiffness: 160, damping: 16 }}
            className="reel-condensed"
            style={{ fontSize: label.length > 12 ? 170 : 230, fontWeight: 900, lineHeight: 0.92, color: vcol, letterSpacing: '-0.02em' }}
          >
            {label}
          </motion.div>
        )}
        {text && <AnimText text={text} highlights={scene.highlights} anim="fade_slide" seconds={ctx.seconds} accent={vcol} size={headlineSize(text, 66)} delay={0.8} weight={700} />}
        {items.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {items.map((it, i) => (
              <div key={it.id}>
                <div className="reel-font" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 38, fontWeight: 700, marginBottom: 8 }}>
                  <span>{it.label}</span>
                  <Counter to={it.score} seconds={0.9} delay={0.2 + i * 0.25} suffix="/10" />
                </div>
                <div style={{ height: 22, background: COLORS.surface }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${(it.score / 10) * 100}%` }} transition={{ delay: 0.2 + i * 0.25, duration: 0.9, ease: EASE }} style={{ height: '100%', background: it.score >= 7 ? COLORS.green : it.score >= 4 ? COLORS.yellow : COLORS.red }} />
                </div>
              </div>
            ))}
            <div className="reel-mono" style={{ fontSize: 28, color: COLORS.mute }}>
              OVERALL {avg.toFixed(1)}/10 · my subjective scoring
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ MAP -------------------------------- */

export function MapScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const m = scene.map ?? { area: '', city: '', note: '', pins: [] };
  const accent = ctx.theme.accent;
  const text = scene.onScreen;
  const [seed] = useState(() => Math.random());
  const pinPos = (i: number) => {
    const a = (i * 2.399 + seed * 0.6) % (Math.PI * 2);
    const r = 120 + ((i * 97) % 240);
    return { x: 540 + Math.cos(a) * r * 1.5, y: 560 + Math.sin(a) * r * 1.1 };
  };
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 36, minHeight: 0 }}>
        <Eyebrow color={accent}>{m.note || 'Location'}</Eyebrow>
        <div style={{ position: 'relative', height: 1000, background: '#14161a', border: `2px solid ${COLORS.line}`, overflow: 'hidden' }}>
          <svg viewBox="0 0 912 1000" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
            <g stroke="#262a32" strokeWidth="2" fill="none">
              {Array.from({ length: 14 }).map((_, i) => (
                <line key={'h' + i} x1="0" x2="912" y1={i * 80} y2={i * 80 + (i % 3) * 14} />
              ))}
              {Array.from({ length: 12 }).map((_, i) => (
                <line key={'v' + i} y1="0" y2="1000" x1={i * 82} x2={i * 82 - (i % 4) * 16} />
              ))}
            </g>
            <g stroke="#363a44" strokeWidth="10" fill="none" strokeLinecap="round">
              <path d="M -20 700 C 250 620, 500 760, 940 520" />
              <path d="M 280 -20 C 340 300, 520 480, 560 1020" />
              <path d="M -20 260 C 300 300, 560 180, 940 300" />
            </g>
            <motion.circle cx="456" cy="500" r="260" fill={hexA(accent, 0.07)} stroke={accent} strokeWidth="4" strokeDasharray="14 14" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1, ease: EASE }} style={{ transformOrigin: '456px 500px' }} />
          </svg>
          <motion.div
            initial={{ opacity: 0, scale: 0.4, y: -60 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.5, type: 'spring', stiffness: 200, damping: 12 }}
            style={{ position: 'absolute', left: 456 - 36, top: 500 - 90, width: 72, textAlign: 'center' }}
          >
            <svg viewBox="0 0 24 32" width="72" height="96">
              <path d="M12 0C5.4 0 0 5.2 0 11.6 0 20 12 32 12 32S24 20 24 11.6C24 5.2 18.6 0 12 0Z" fill={accent} />
              <circle cx="12" cy="11.5" r="4.6" fill="#101114" />
            </svg>
          </motion.div>
          {m.pins.map((p, i) => {
            const pos = pinPos(i);
            const col = p.kind === 'competitor' ? COLORS.red : p.kind === 'supplier' ? COLORS.green : accent;
            return (
              <motion.div key={p.id} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1 + i * 0.25, type: 'spring' }} style={{ position: 'absolute', left: pos.x * 0.8 - 100, top: pos.y * 0.9 - 24, display: 'flex', alignItems: 'center', gap: 10, transformOrigin: 'left center' }}>
                <span style={{ width: 26, height: 26, borderRadius: 99, background: col, border: '5px solid #101114', boxShadow: `0 0 0 3px ${col}` }} />
                <span className="reel-font" style={{ fontSize: 30, fontWeight: 700, background: 'rgba(16,17,20,.85)', padding: '4px 12px', whiteSpace: 'nowrap' }}>{p.label}</span>
              </motion.div>
            );
          })}
        </div>
        <div>
          <div className="reel-condensed" style={{ fontSize: m.area.length > 14 ? 120 : 160, fontWeight: 900, lineHeight: 0.95, letterSpacing: '-0.03em' }}>{(m.area || m.city || 'LOCATION').toUpperCase()}</div>
          {m.area && m.city && <div className="reel-mono" style={{ fontSize: 34, color: COLORS.mute, letterSpacing: '0.14em', marginTop: 10 }}>{m.city.toUpperCase()}</div>}
        </div>
        {text && <AnimText text={text} highlights={scene.highlights} anim="fade_slide" seconds={ctx.seconds} accent={accent} size={headlineSize(text, 56)} weight={700} delay={0.8} />}
      </div>
    </Frame>
  );
}
