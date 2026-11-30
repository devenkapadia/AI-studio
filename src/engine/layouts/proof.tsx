import { motion } from 'framer-motion';
import type { EvidenceKind, Scene } from '@/types';
import { MediaLayer } from '../Backdrop';
import { Frame, type SceneCtx } from '../Frame';
import { COLORS, hexA } from '../theme';
import { layoutData } from '@/lib/layouts/registry';
import { EASE, EmptyHint, Heading, autoGap, itemAnim } from './shared';

/* ------------------------------ PRODUCT BREAKDOWN ------------------ */

export function ProductBreakdownScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'product_breakdown');
  const accent = ctx.theme.accent;
  const calls = d.callouts;
  const n = calls.length;
  const gap = autoGap(ctx, n);
  const imgH = n >= 5 ? 440 : n > 3 ? 520 : 680;
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={54} />
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: EASE }} style={{ position: 'relative', height: imgH, flex: 'none', background: COLORS.surface, border: `2px solid ${COLORS.line}`, overflow: 'hidden' }}>
          {scene.media ? (
            <MediaLayer media={scene.media} seconds={ctx.seconds} fit={scene.media.fit ?? 'contain'} style={{ position: 'absolute', inset: 0 }} />
          ) : (
            <div className="reel-mono" style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, color: COLORS.mute, textAlign: 'center', padding: 40 }}>
              <span style={{ fontSize: 56, fontWeight: 800, color: hexA(COLORS.ink, 0.5), letterSpacing: '0.04em' }} className="reel-font">
                {d.product || 'PRODUCT'}
              </span>
              <span style={{ fontSize: 26, letterSpacing: '0.1em' }}>Attach a product image in the editor</span>
            </div>
          )}
          {calls.map((c, i) => (
            <motion.div key={c.id} {...itemAnim(ctx, i, n, 'pop', { start: 0.7, gap })} style={{ position: 'absolute', left: `${Math.min(94, Math.max(6, c.x))}%`, top: `${Math.min(92, Math.max(8, c.y))}%`, width: 0, height: 0 }}>
              <span className="reel-condensed" style={{ position: 'absolute', left: -36, top: -36, width: 72, height: 72, borderRadius: 99, background: accent, color: '#101114', border: '6px solid #101114', boxShadow: `0 0 0 4px ${accent}, 0 12px 30px rgba(0,0,0,.5)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, fontWeight: 900, lineHeight: 1 }}>
                {i + 1}
              </span>
            </motion.div>
          ))}
        </motion.div>
        {n === 0 ? (
          <EmptyHint what="callouts" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: n > 3 ? 10 : 16 }}>
            {calls.map((c, i) => (
              <motion.div key={c.id} {...itemAnim(ctx, i, n, 'sequence', { start: 0.7, gap })} style={{ display: 'flex', alignItems: 'center', gap: 22, background: COLORS.surface, borderLeft: `8px solid ${accent}`, padding: n > 3 ? '10px 22px' : '16px 26px' }}>
                <span className="reel-condensed" style={{ fontSize: n > 3 ? 50 : 60, fontWeight: 900, color: accent, lineHeight: 1, width: 56, flex: 'none' }}>{i + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="reel-font" style={{ fontSize: n > 3 ? 34 : 42, fontWeight: 800, lineHeight: 1.1, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: n > 3 ? 1 : 2, WebkitBoxOrient: 'vertical' }}>{c.label}</div>
                  {c.detail && <div className="reel-font" style={{ fontSize: n > 3 ? 26 : 30, color: COLORS.mute, lineHeight: 1.2, marginTop: 2, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: n > 3 ? 1 : 2, WebkitBoxOrient: 'vertical' }}>{c.detail}</div>}
                </div>
                {c.value && <span className="reel-condensed" style={{ fontSize: n > 3 ? 48 : 60, fontWeight: 900, color: accent, flex: 'none' }}>{c.value}</span>}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------ EVIDENCE BOARD --------------------- */

const KIND: Record<EvidenceKind, { label: string; color: string }> = {
  verified: { label: 'VERIFIED', color: COLORS.green },
  reported: { label: 'REPORTED', color: COLORS.yellow },
  analysis: { label: 'ANALYSIS', color: '#8FB4FF' },
  claim: { label: 'CLAIM', color: COLORS.red },
};

export function EvidenceBoardScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const d = layoutData(scene, 'evidence_board');
  const accent = ctx.theme.accent;
  const items = d.items;
  const n = items.length;
  const gap = autoGap(ctx, n);
  const dense = n > 4;
  // two columns for 3+ cards, one column otherwise; a tiny alternating tilt makes it feel pinned
  const cols = n >= 3 ? 2 : 1;
  const tilt = (i: number) => (i % 2 ? 0.9 : -0.9);
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24, minHeight: 0 }}>
        <Heading scene={scene} ctx={ctx} title={d.title} color={accent} base={56} />
        {n === 0 ? (
          <EmptyHint what="evidence cards" color={accent} />
        ) : (
          <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: '1fr', gap: 22, alignContent: 'center' }}>
            {items.map((it, i) => {
              const k = KIND[it.kind];
              return (
                <motion.div key={it.id} {...itemAnim(ctx, i, n, 'pop', { start: 0.5, gap, from: { opacity: 0, scale: 0.5, rotate: tilt(i) * 6 } })} style={{ minHeight: 0, maxHeight: cols === 1 ? 300 : undefined }}>
                  <div style={{ position: 'relative', height: '100%', background: COLORS.surface2, borderTop: `10px solid ${k.color}`, padding: dense ? '26px 22px 16px' : '30px 26px 20px', display: 'flex', flexDirection: 'column', gap: 10, transform: `rotate(${tilt(i)}deg)`, boxShadow: '0 24px 50px rgba(0,0,0,.45)', overflow: 'hidden' }}>
                    <span style={{ position: 'absolute', top: -2, left: '50%', marginLeft: -13, width: 26, height: 26, borderRadius: 99, background: k.color, boxShadow: '0 4px 10px rgba(0,0,0,.5)' }} />
                    <span className="reel-mono" style={{ alignSelf: 'flex-start', fontSize: dense ? 20 : 22, fontWeight: 800, letterSpacing: '0.14em', color: k.color, border: `2px solid ${hexA(k.color, 0.7)}`, padding: '3px 10px' }}>
                      {k.label}
                    </span>
                    <div className="reel-font" style={{ fontSize: dense ? 32 : cols === 1 ? 46 : 38, fontWeight: 800, lineHeight: 1.1 }}>{it.label}</div>
                    {it.detail && <div className="reel-font" style={{ fontSize: dense ? 24 : 28, color: COLORS.mute, lineHeight: 1.22, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{it.detail}</div>}
                    {it.source && <div className="reel-mono" style={{ marginTop: 'auto', fontSize: dense ? 20 : 22, color: hexA(COLORS.ink, 0.55), letterSpacing: '0.04em' }}>↳ {it.source}</div>}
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
