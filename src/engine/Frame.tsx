import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import type { Scene, Settings } from '@/types';
import { Backdrop } from './Backdrop';
import { EVIDENCE, hexA, type Theme } from './theme';

export interface SceneCtx {
  theme: Theme;
  seconds: number;
  /** Manual reveal: number of items currently shown. undefined = items appear on their own timer. */
  step?: number;
  partLabel: string;
  projectTitle: string;
  index: number;
  total: number;
  settings: Settings;
}

export const SAFE = { top: 210, bottom: 400, side: 84 };

/** Common frame: backdrop, brand bar, evidence chip, source line. */
export function Frame({
  scene,
  ctx,
  children,
  noBackdrop,
  pad = true,
}: {
  scene: Scene;
  ctx: SceneCtx;
  children: ReactNode;
  noBackdrop?: boolean;
  pad?: boolean;
}) {
  const { theme, settings } = ctx;
  const ev = scene.evidence && settings.showEvidenceChips ? EVIDENCE[scene.evidence] : null;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {!noBackdrop && <Backdrop pattern={theme.pattern} accent={theme.accent} />}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          padding: pad ? `${SAFE.top}px ${SAFE.side}px ${SAFE.bottom}px` : 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {children}
      </div>
      {settings.showChrome && <BrandBar ctx={ctx} />}
      {(scene.source || ev) && (
        <div
          style={{
            position: 'absolute',
            left: SAFE.side,
            right: SAFE.side,
            bottom: SAFE.bottom - 120,
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            fontSize: 26,
            letterSpacing: '0.04em',
          }}
          className="reel-mono"
        >
          {ev && (
            <span
              style={{
                color: ev.color,
                border: `2px solid ${hexA(ev.color, 0.6)}`,
                padding: '6px 14px',
                fontWeight: 700,
                fontSize: 22,
                letterSpacing: '0.12em',
              }}
            >
              {ev.label}
            </span>
          )}
          {scene.source && <span style={{ color: '#A3A5AD', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>SOURCE: {scene.source}</span>}
        </div>
      )}
    </div>
  );
}

function BrandBar({ ctx }: { ctx: SceneCtx }) {
  const { theme } = ctx;
  return (
    <div
      className="reel-font"
      style={{ position: 'absolute', left: SAFE.side, right: SAFE.side, top: 96, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <span style={{ width: 22, height: 22, background: theme.accent, display: 'inline-block' }} />
        <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: '0.16em', color: '#F5F3EE' }}>{theme.kicker}</span>
      </div>
      <span className="reel-mono" style={{ fontSize: 26, color: '#A3A5AD', letterSpacing: '0.1em' }}>
        {ctx.partLabel}
      </span>
    </div>
  );
}

/** Small uppercase label above a scene's content. */
export function Eyebrow({ children, color }: { children: ReactNode; color: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -30 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
      className="reel-font"
      style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 32, fontWeight: 800, letterSpacing: '0.18em', color, textTransform: 'uppercase' }}
    >
      <span style={{ width: 56, height: 4, background: color }} />
      {children}
    </motion.div>
  );
}

export function EstimateTag({ isEstimate, note, accent }: { isEstimate: boolean; note?: string; accent: string }) {
  if (!isEstimate && !note) return null;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.8 }}
      className="reel-mono"
      style={{ display: 'flex', gap: 16, alignItems: 'center', fontSize: 26, color: '#A3A5AD', lineHeight: 1.3 }}
    >
      {isEstimate && (
        <span style={{ border: `2px solid ${accent}`, color: accent, padding: '4px 12px', fontWeight: 700, letterSpacing: '0.1em', fontSize: 22, flex: 'none' }}>ESTIMATE</span>
      )}
      <span>{note}</span>
    </motion.div>
  );
}
