import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import type { AnimationStyle, Tone } from '@/types';
import { Eyebrow, type SceneCtx } from '../Frame';
import { AnimText } from '../text';
import { COLORS, headlineSize, hexA } from '../theme';
import type { Scene } from '@/types';

export const EASE = [0.2, 0.8, 0.2, 1] as const;

export const toneColor = (t: Tone, accent: string) => (t === 'good' ? COLORS.green : t === 'bad' ? COLORS.red : t === 'warn' ? COLORS.yellow : accent);

/* ---------------------- item entrance + manual reveal --------------------- */

type From = Record<string, number>;

/** How an item enters, chosen by the scene's animation style. `i` alternates sides for the side-by-side sweep. */
function entryFor(anim: AnimationStyle, i: number): { from: From; spring: boolean } {
  switch (anim) {
    case 'pop':
      return { from: { opacity: 0, scale: 0.4 }, spring: true };
    case 'radial':
      return { from: { opacity: 0, scale: 0.3, rotate: -25 }, spring: true };
    case 'stack':
      return { from: { opacity: 0, y: 120 }, spring: false };
    case 'wipe_compare':
      return { from: { opacity: 0, x: i % 2 ? 90 : -90 }, spring: false };
    case 'sequence':
      return { from: { opacity: 0, x: -60 }, spring: false };
    case 'zoom_in':
      return { from: { opacity: 0, scale: 0.85 }, spring: false };
    case 'documentary_fade':
      return { from: { opacity: 0 }, spring: false };
    default:
      return { from: { opacity: 0, y: 40 }, spring: false };
  }
}

const restOf = (from: From): From => Object.fromEntries(Object.keys(from).map((k) => [k, k === 'opacity' || k.startsWith('scale') ? 1 : 0]));

/** True when manual reveal is on and item `i` has not been revealed yet. */
export const isHidden = (ctx: SceneCtx, i: number) => ctx.step !== undefined && i >= ctx.step;

export const autoGap = (ctx: SceneCtx, n: number) => Math.min(0.7, Math.max(0.22, (ctx.seconds * 0.55) / Math.max(n, 1)));

/**
 * Props to spread on a framer `motion.*` element so item `i` of `n` enters on a timer — or on a key press
 * when the scene uses manual reveal. This is what makes every new layout work with Recording Mode.
 */
export function itemAnim(
  ctx: SceneCtx,
  i: number,
  n: number,
  anim: AnimationStyle,
  o: { start?: number; gap?: number; from?: From; spring?: boolean; at?: number } = {},
): { initial: any; animate: any; transition: any } {
  const e = entryFor(anim, i);
  const from = o.from ?? e.from;
  const spring = o.spring ?? e.spring;
  const manual = ctx.step !== undefined;
  const hidden = manual && i >= (ctx.step ?? 0);
  const delay = o.at ?? (o.start ?? 0.4) + i * (o.gap ?? autoGap(ctx, n));
  return {
    initial: from,
    animate: hidden ? from : restOf(from),
    transition: (manual ? { duration: 0.45, ease: EASE } : spring ? { delay, type: 'spring', stiffness: 240, damping: 16 } : { delay, duration: 0.55, ease: EASE }),
  };
}

/* ------------------------------- pieces ---------------------------------- */

const TEXT_ANIMS: AnimationStyle[] = ['word_reveal', 'typewriter', 'keyword_highlight'];
export const textAnim = (a: AnimationStyle): AnimationStyle => (TEXT_ANIMS.includes(a) ? a : 'fade_slide');

/** Eyebrow + the scene's on-screen text, the standard head of a data layout. */
export function Heading({ scene, ctx, title, color, base = 62, delay = 0.1 }: { scene: Scene; ctx: SceneCtx; title?: string; color: string; base?: number; delay?: number }) {
  const text = scene.onScreen;
  return (
    <>
      {title && <Eyebrow color={color}>{title}</Eyebrow>}
      {text && <AnimText text={text} highlights={scene.highlights} anim={textAnim(scene.animation)} seconds={ctx.seconds} accent={color} size={headlineSize(text, base)} weight={800} delay={delay} />}
    </>
  );
}

/** Vertical connector with an arrowhead that draws top → bottom. */
export function Connector({ color, height, show, delay = 0, manual }: { color: string; height: number; show: boolean; delay?: number; manual?: boolean }) {
  return (
    <div style={{ height, display: 'flex', justifyContent: 'center', flex: 'none' }}>
      <motion.div
        initial={{ scaleY: 0, opacity: 0 }}
        animate={show ? { scaleY: 1, opacity: 1 } : { scaleY: 0, opacity: 0 }}
        transition={manual ? { duration: 0.3 } : { delay, duration: 0.35, ease: EASE }}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', transformOrigin: 'top', height: '100%' }}
      >
        <div style={{ flex: 1, width: 6, background: color }} />
        <div style={{ width: 0, height: 0, borderLeft: '14px solid transparent', borderRight: '14px solid transparent', borderTop: `18px solid ${color}`, marginTop: -2 }} />
      </motion.div>
    </div>
  );
}

/** Shown in place of a layout body when its required data is missing, so the editor never shows a blank screen. */
export function EmptyHint({ what, color }: { what: string; color: string }) {
  return (
    <div
      className="reel-mono"
      style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', border: `3px dashed ${hexA(color, 0.5)}`, color: COLORS.mute, fontSize: 34, letterSpacing: '0.08em', padding: 60, lineHeight: 1.4 }}
    >
      <span>
        <span style={{ color, fontWeight: 700 }}>NOTHING TO SHOW YET</span>
        <br />
        Add {what} in the editor
      </span>
    </div>
  );
}

/** Rounded surface card used by several layouts. */
export function Card({ children, color, style }: { children: ReactNode; color?: string; style?: React.CSSProperties }) {
  return (
    <div style={{ background: color ? hexA(color, 0.1) : COLORS.surface, border: `2px solid ${color ? hexA(color, 0.5) : COLORS.line}`, ...style }}>{children}</div>
  );
}

export const fmtN = (v: number, d = 0) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

/** Series-independent zone colour for a 0–1 ratio (bad → good). */
export const ratioColor = (r: number) => (r >= 0.7 ? COLORS.green : r >= 0.4 ? COLORS.yellow : COLORS.red);
