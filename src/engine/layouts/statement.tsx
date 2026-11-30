import { motion } from 'framer-motion';
import type { Scene } from '@/types';
import { Eyebrow, Frame, type SceneCtx } from '../Frame';
import { AnimText, Counter } from '../text';
import { COLORS, headlineSize, hexA } from '../theme';
import { screenText } from '@/lib/scenes';
import { layoutData } from '@/lib/layouts/registry';
import { EASE, EmptyHint, Heading, fmtN, itemAnim, ratioColor, textAnim, toneColor } from './shared';

/* ------------------------------ HEADLINE --------------------------- */

export function HeadlineScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'headline');
  const color = toneColor(d.tone, ctx.theme.accent);
  const text = d.headline.trim() || screenText(scene);
  const center = d.align === 'center';
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: center ? 'center' : 'flex-start', textAlign: center ? 'center' : 'left', gap: 44 }}>
        {d.kicker && <Eyebrow color={color}>{d.kicker}</Eyebrow>}
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.7, ease: EASE }} style={{ width: 150, height: 10, background: color, transformOrigin: center ? 'center' : 'left' }} />
        <AnimText text={text || '…'} highlights={scene.highlights} anim={scene.animation === 'sequence' ? 'word_reveal' : scene.animation} seconds={ctx.seconds} accent={color} size={headlineSize(text, 150)} align={center ? 'center' : 'left'} upper={text.length < 42} delay={0.2} />
        {d.subhead && (
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.6, ease: EASE }} className="reel-font" style={{ fontSize: d.subhead.length > 80 ? 40 : 52, color: COLORS.mute, fontWeight: 500, lineHeight: 1.25 }}>
            {d.subhead}
          </motion.div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ QUOTE ------------------------------ */

export function QuoteScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'quote');
  const color = toneColor(d.tone, ctx.theme.accent);
  const text = d.quote.trim() || screenText(scene);
  const hasWho = d.author || d.role;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 28 }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: EASE }}
          className="reel-condensed"
          style={{ fontSize: 340, lineHeight: 0.7, height: 170, color: hexA(color, 0.9), fontWeight: 900, transformOrigin: 'left top' }}
        >
          “
        </motion.div>
        <AnimText text={text || '…'} highlights={scene.highlights} anim={textAnim(scene.animation === 'documentary_fade' ? 'fade_slide' : scene.animation)} seconds={ctx.seconds} accent={color} size={headlineSize(text, 92)} weight={700} delay={0.4} lineHeight={1.12} />
        {(hasWho || d.source) && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(1.6, 0.5 + ctx.seconds * 0.25), duration: 0.6, ease: EASE }} style={{ display: 'flex', alignItems: 'stretch', gap: 28, marginTop: 14 }}>
            <div style={{ width: 8, background: color, flex: 'none' }} />
            <div>
              {d.author && <div className="reel-font" style={{ fontSize: 50, fontWeight: 800, lineHeight: 1.1 }}>{d.author}</div>}
              {d.role && <div className="reel-font" style={{ fontSize: 34, color: COLORS.mute, marginTop: 6, lineHeight: 1.2 }}>{d.role}</div>}
              {d.source && (
                <div className="reel-mono" style={{ fontSize: 26, color: COLORS.mute, marginTop: 14, letterSpacing: '0.06em' }}>
                  {d.source}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ PROS & CONS ------------------------ */

export function ProsConsScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'pros_cons');
  const accent = ctx.theme.accent;
  const total = d.pros.length + d.cons.length;
  const dense = Math.max(d.pros.length, d.cons.length) > 3;
  const panel = (title: string, items: { id: string; text: string }[], color: string, offset: number, side: -1 | 1, mark: string) => (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: hexA(color, 0.08), borderLeft: `10px solid ${color}`, padding: dense ? '18px 26px' : '26px 30px', gap: dense ? 10 : 18, overflow: 'hidden' }}>
      <motion.div initial={{ opacity: 0, x: side * 60 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: EASE }} className="reel-font" style={{ fontSize: dense ? 38 : 46, fontWeight: 900, letterSpacing: '0.14em', color, flex: 'none' }}>
        {title}
      </motion.div>
      {items.map((it, i) => (
        <motion.div key={it.id} {...itemAnim(ctx, offset + i, total, 'wipe_compare', { from: { opacity: 0, x: side * 90 }, start: 0.5, gap: 0.3 })} style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
          <span className="reel-condensed" style={{ fontSize: dense ? 38 : 46, fontWeight: 900, color, lineHeight: 1.05, width: 40, flex: 'none' }}>
            {mark}
          </span>
          <span className="reel-font" style={{ fontSize: dense ? 33 : it.text.length > 40 ? 38 : 44, fontWeight: 700, lineHeight: 1.15, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {it.text}
          </span>
        </motion.div>
      ))}
    </div>
  );
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 26, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={58} />
        {total === 0 ? (
          <EmptyHint what="pros and cons" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 22 }}>
            {panel(d.prosTitle || 'PROS', d.pros, COLORS.green, 0, -1, '+')}
            {panel(d.consTitle || 'CONS', d.cons, COLORS.red, d.pros.length, 1, '−')}
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ RATING ----------------------------- */

const STAR = 'M12 1.6l3.2 6.7 7.3.9-5.4 5 1.4 7.2L12 17.9 5.5 21.4l1.4-7.2-5.4-5 7.3-.9z';

function Stars({ fraction, color }: { fraction: number; color: string }) {
  return (
    <div style={{ display: 'flex', gap: 14 }}>
      {[0, 1, 2, 3, 4].map((i) => {
        const f = Math.max(0, Math.min(1, fraction * 5 - i));
        return (
          <motion.svg key={i} viewBox="0 0 24 24" width={128} height={128} initial={{ opacity: 0, scale: 0.3, rotate: -30 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ delay: 0.3 + i * 0.12, type: 'spring', stiffness: 260, damping: 14 }}>
            <defs>
              <clipPath id={`rs${i}`}>
                <rect x="0" y="0" width={24 * f} height="24" />
              </clipPath>
            </defs>
            <path d={STAR} fill="none" stroke={hexA(color, 0.5)} strokeWidth="1" strokeLinejoin="round" />
            <path d={STAR} fill={color} clipPath={`url(#rs${i})`} />
          </motion.svg>
        );
      })}
    </div>
  );
}

export function RatingScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'rating');
  const max = Math.max(3, d.max);
  const score = Math.min(max, Math.max(0, d.score));
  const color = ratioColor(score / max);
  const crit = d.criteria;
  const small = crit.length > 0;
  const decimals = Number.isInteger(score) ? 0 : 1;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: small ? 24 : 34, minHeight: 0 }}>
        <Eyebrow color={color}>{d.title || 'RATING'}</Eyebrow>
        {d.subject && (
          <div className="reel-font" style={{ fontSize: 50, fontWeight: 800, lineHeight: 1.1 }}>
            {d.subject}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 18 }}>
          <div className="reel-condensed" style={{ fontSize: small ? 230 : 320, fontWeight: 900, lineHeight: 0.9, letterSpacing: '-0.04em', color }}>
            <Counter to={score} decimals={decimals} seconds={Math.min(1.8, ctx.seconds * 0.45)} />
          </div>
          <div className="reel-condensed" style={{ fontSize: small ? 90 : 120, fontWeight: 800, color: COLORS.mute }}>/{max}</div>
        </div>
        {d.style === 'stars' ? (
          <Stars fraction={score / max} color={color} />
        ) : (
          <div style={{ display: 'flex', gap: 10 }}>
            {Array.from({ length: max }).map((_, i) => {
              const f = Math.max(0, Math.min(1, score - i));
              return (
                <div key={i} style={{ flex: 1, height: 58, background: COLORS.surface, overflow: 'hidden' }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${f * 100}%` }} transition={{ delay: 0.3 + i * 0.1, duration: 0.4, ease: EASE }} style={{ height: '100%', background: color }} />
                </div>
              );
            })}
          </div>
        )}
        {d.verdict && (
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1, duration: 0.6, ease: EASE }} className="reel-font" style={{ fontSize: d.verdict.length > 48 ? 46 : 58, fontWeight: 800, lineHeight: 1.12 }}>
            {d.verdict}
          </motion.div>
        )}
        {scene.onScreen && !d.verdict && <AnimText text={scene.onScreen} highlights={scene.highlights} anim={textAnim(scene.animation)} seconds={ctx.seconds} accent={color} size={headlineSize(scene.onScreen, 62)} weight={700} delay={1} />}
        {small && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {crit.map((c, i) => {
              const sc = Math.min(max, c.score);
              return (
                <motion.div key={c.id} {...itemAnim(ctx, i, crit.length, 'fade_slide', { start: 1.1, gap: 0.25 })}>
                  <div className="reel-font" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 34, fontWeight: 700, marginBottom: 6 }}>
                    <span>{c.label}</span>
                    <span className="reel-mono">{fmtN(sc, Number.isInteger(sc) ? 0 : 1)}/{max}</span>
                  </div>
                  <div style={{ height: 18, background: COLORS.surface }}>
                    <motion.div initial={{ width: 0 }} animate={{ width: `${(sc / max) * 100}%` }} transition={{ delay: 1.1 + i * 0.25, duration: 0.8, ease: EASE }} style={{ height: '100%', background: ratioColor(sc / max) }} />
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ BEFORE / AFTER --------------------- */

export function BeforeAfterScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'before_after');
  const color = toneColor(d.tone, ctx.theme.accent);
  const manual = ctx.step !== undefined;
  const showAfter = !manual || (ctx.step ?? 0) >= 2;
  const bigSize = (v: string) => (v.length > 12 ? 110 : v.length > 8 ? 150 : 200);
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={color} base={58} />
        <motion.div {...itemAnim(ctx, 0, 2, 'wipe_compare', { from: { opacity: 0, x: -90 }, at: 0.3 })} style={{ flex: 1, minHeight: 0, background: COLORS.surface, border: `2px solid ${COLORS.line}`, padding: '26px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, overflow: 'hidden' }}>
          <div className="reel-mono" style={{ fontSize: 30, letterSpacing: '0.18em', color: COLORS.mute }}>{d.beforeLabel || 'BEFORE'}</div>
          <div className="reel-condensed" style={{ fontSize: bigSize(d.beforeValue), fontWeight: 900, lineHeight: 0.95, color: COLORS.mute, letterSpacing: '-0.03em' }}>{d.beforeValue || '—'}</div>
          {d.beforeDetail && <div className="reel-font" style={{ fontSize: 36, color: COLORS.mute, lineHeight: 1.2 }}>{d.beforeDetail}</div>}
        </motion.div>
        <div style={{ height: 92, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
          <motion.svg viewBox="0 0 40 60" width={50} height={74} initial={{ opacity: 0, y: -20 }} animate={showAfter ? { opacity: 1, y: 0 } : { opacity: 0, y: -20 }} transition={{ delay: manual ? 0 : 0.8, duration: 0.4 }}>
            <path d="M20 2 V44 M6 32 L20 50 L34 32" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </motion.svg>
          {d.change && (
            <motion.div initial={{ opacity: 0, scale: 0.4 }} animate={showAfter ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }} transition={manual ? { duration: 0.4 } : { delay: 1, type: 'spring', stiffness: 220, damping: 14 }} className="reel-condensed" style={{ fontSize: 96, fontWeight: 900, color, lineHeight: 1 }}>
              {d.change}
            </motion.div>
          )}
        </div>
        <motion.div {...itemAnim(ctx, 1, 2, 'wipe_compare', { from: { opacity: 0, x: 90 }, at: 0.9 })} style={{ flex: 1.25, minHeight: 0, background: hexA(color, 0.1), border: `4px solid ${color}`, padding: '26px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, overflow: 'hidden' }}>
          <div className="reel-mono" style={{ fontSize: 30, letterSpacing: '0.18em', color }}>{d.afterLabel || 'AFTER'}</div>
          <div className="reel-condensed" style={{ fontSize: bigSize(d.afterValue) * 1.15, fontWeight: 900, lineHeight: 0.95, color, letterSpacing: '-0.03em' }}>{d.afterValue || '—'}</div>
          {d.afterDetail && <div className="reel-font" style={{ fontSize: 38, lineHeight: 1.2, fontWeight: 600 }}>{d.afterDetail}</div>}
        </motion.div>
      </div>
    </Frame>
  );
}
