import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { AnimationStyle } from '@/types';
import { hexA } from './theme';

/* ----------------------------- tokenizing --------------------------- */

export interface Tok {
  text: string;
  hl: boolean;
}

const clean = (w: string) => w.toLowerCase().replace(/^[^\p{L}\p{N}₹$]+|[^\p{L}\p{N}%]+$/gu, '');

export function tokenize(text: string, highlights: string[]): Tok[] {
  const raw = text.split(/\s+/).filter(Boolean);
  const cleaned = raw.map(clean);
  const marks: boolean[] = raw.map(() => false);
  for (const h of highlights) {
    const hw = h.split(/\s+/).filter(Boolean).map(clean).filter(Boolean);
    if (!hw.length) continue;
    for (let i = 0; i + hw.length <= raw.length; i++) {
      if (hw.every((w, k) => cleaned[i + k] === w)) for (let k = 0; k < hw.length; k++) marks[i + k] = true;
    }
  }
  return raw.map((t, i) => ({ text: t, hl: marks[i] }));
}

/* ------------------------------ hooks ------------------------------- */

export function useRaf(durationMs: number, delayMs = 0, deps: unknown[] = []): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const p = Math.min(1, Math.max(0, (now - start - delayMs) / durationMs));
      setT(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setT(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationMs, delayMs, ...deps]);
  return t;
}

const easeOutExpo = (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));

export function useCounter(to: number, seconds: number, delay = 0.2): number {
  const p = useRaf(seconds * 1000, delay * 1000, [to]);
  return to * easeOutExpo(p);
}

/* ---------------------------- components ---------------------------- */

export function Counter({
  to,
  seconds = 1.6,
  delay = 0.2,
  decimals = 0,
  prefix = '',
  suffix = '',
  format,
}: {
  to: number;
  seconds?: number;
  delay?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  format?: (n: number) => string;
}) {
  const v = useCounter(to, seconds, delay);
  const shown = format
    ? format(v)
    : new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v);
  return (
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
      {prefix}
      {shown}
      {suffix}
    </span>
  );
}

function Marker({ color, delay }: { color: string; delay: number }) {
  return (
    <motion.span
      aria-hidden
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ delay, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
      style={{
        position: 'absolute',
        left: '-0.08em',
        right: '-0.08em',
        bottom: '0.04em',
        height: '0.34em',
        background: hexA(color, 0.35),
        transformOrigin: 'left center',
        zIndex: 0,
      }}
    />
  );
}

export interface AnimTextProps {
  text: string;
  highlights?: string[];
  anim: AnimationStyle;
  seconds: number; // scene duration
  accent: string;
  size: number;
  weight?: number;
  align?: 'left' | 'center' | 'right';
  color?: string;
  delay?: number;
  upper?: boolean;
  lineHeight?: number;
  condensed?: boolean;
}

/**
 * Renders text with one of the reel animation styles. Mount it (keyed) to replay.
 */
export function AnimText({
  text,
  highlights = [],
  anim,
  seconds,
  accent,
  size,
  weight = 800,
  align = 'left',
  color = '#F5F3EE',
  delay = 0.15,
  upper,
  lineHeight = 1.04,
  condensed,
}: AnimTextProps) {
  const toks = tokenize(text, highlights);
  const base: React.CSSProperties = {
    fontSize: size,
    fontWeight: weight,
    textAlign: align,
    color,
    lineHeight,
    letterSpacing: '-0.025em',
    textTransform: upper ? 'uppercase' : undefined,
    fontStretch: condensed ? '75%' : undefined,
    wordBreak: 'break-word',
  };
  const hlColor = (hl: boolean) => (hl ? accent : color);

  if (anim === 'typewriter') return <Typewriter toks={toks} base={base} seconds={seconds} accent={accent} delay={delay} />;

  if (anim === 'word_reveal') {
    const span = Math.min(seconds * 0.55, Math.max(0.6, toks.length * 0.22));
    const step = toks.length > 1 ? span / (toks.length - 1) : 0;
    return (
      <div className="reel-font" style={base}>
        {toks.map((t, i) => {
          const d = delay + i * step;
          return (
            <span key={i} style={{ display: 'inline-block', position: 'relative', marginRight: '0.26em' }}>
              {t.hl && <Marker color={accent} delay={d + 0.25} />}
              <motion.span
                initial={{ opacity: 0, y: size * 0.35, filter: 'blur(10px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ delay: d, duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
                style={{ display: 'inline-block', position: 'relative', zIndex: 1, color: hlColor(t.hl) }}
              >
                {t.text}
              </motion.span>
            </span>
          );
        })}
      </div>
    );
  }

  // block animations: fade_slide, keyword_highlight, documentary_fade, zoom_in, others
  const slow = anim === 'documentary_fade';
  const hlDelay = anim === 'keyword_highlight' ? delay + 0.9 : delay + 0.5;
  const blockInitial =
    anim === 'zoom_in'
      ? { opacity: 0, scale: 0.9 }
      : slow
        ? { opacity: 0, filter: 'blur(6px)' }
        : { opacity: 0, y: size * 0.4 };
  const blockAnimate = anim === 'zoom_in' ? { opacity: 1, scale: 1 } : slow ? { opacity: 1, filter: 'blur(0px)' } : { opacity: 1, y: 0 };
  return (
    <motion.div
      className="reel-font"
      initial={blockInitial}
      animate={blockAnimate}
      transition={{ delay, duration: slow ? 1.4 : 0.7, ease: [0.2, 0.8, 0.2, 1] }}
      style={base}
    >
      {toks.map((t, i) => (
        <span key={i} style={{ display: 'inline-block', position: 'relative', marginRight: '0.26em' }}>
          {t.hl && <Marker color={accent} delay={hlDelay + i * 0.05} />}
          <motion.span
            initial={false}
            animate={{ color: hlColor(t.hl) }}
            transition={{ delay: hlDelay, duration: 0.3 }}
            style={{ position: 'relative', zIndex: 1 }}
          >
            {t.text}
          </motion.span>
        </span>
      ))}
    </motion.div>
  );
}

function Typewriter({
  toks,
  base,
  seconds,
  accent,
  delay,
}: {
  toks: Tok[];
  base: React.CSSProperties;
  seconds: number;
  accent: string;
  delay: number;
}) {
  const total = toks.reduce((a, t) => a + t.text.length + 1, 0);
  const span = Math.min(seconds * 0.7, Math.max(0.8, total * 0.045));
  const p = useRaf(span * 1000, delay * 1000, [total]);
  const count = Math.floor(p * total);
  const startedRef = useRef(false);
  startedRef.current = p > 0;
  let idx = 0;
  return (
    <div className="reel-font" style={base}>
      {toks.map((t, ti) => {
        const chars = [...t.text, ' '];
        return (
          <span key={ti} style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
            {chars.map((c, ci) => {
              const my = idx++;
              const visible = my < count;
              const isLast = my === count - 1 && p < 1;
              return (
                <span key={ci} style={{ opacity: visible ? 1 : 0, color: t.hl ? accent : undefined, whiteSpace: 'pre' }}>
                  {c}
                  {isLast && (
                    <span style={{ position: 'relative', display: 'inline-block', width: 0 }}>
                      <span className="caret" style={{ position: 'absolute', left: 0, top: '0.08em', width: '0.07em', height: '0.95em', margin: 0, background: accent }} />
                    </span>
                  )}
                </span>
              );
            })}
          </span>
        );
      })}
    </div>
  );
}
