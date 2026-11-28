import { motion } from 'framer-motion';
import type { Scene } from '@/types';
import { Frame, SAFE, type SceneCtx } from '../Frame';
import { MediaLayer } from '../Backdrop';
import { AnimText } from '../text';
import { hexA } from '../theme';
import { screenText } from '@/lib/scenes';
import { headlineSize } from '../theme';

/* ------------------------------------------------------------------ */
/* FACE CAMERA — placeholder + direction, optionally with text overlay */
/* ------------------------------------------------------------------ */

export function FaceCameraScene({ scene, ctx, overlay }: { scene: Scene; ctx: SceneCtx; overlay: boolean }) {
  const { theme, settings } = ctx;
  const chroma = settings.faceCamBg === 'chroma';
  const text = screenText(scene);
  const bg = chroma ? '#00B140' : '#0B0C0F';
  return (
    <div style={{ position: 'absolute', inset: 0, background: bg, overflow: 'hidden' }}>
      {/* corner brackets = framing guide */}
      {(
        [
          { left: 60, top: 60, borderLeftWidth: 6, borderTopWidth: 6 },
          { right: 60, top: 60, borderRightWidth: 6, borderTopWidth: 6 },
          { left: 60, bottom: 60, borderLeftWidth: 6, borderBottomWidth: 6 },
          { right: 60, bottom: 60, borderRightWidth: 6, borderBottomWidth: 6 },
        ] as React.CSSProperties[]
      ).map((c, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            width: 110,
            height: 110,
            borderStyle: 'solid',
            borderColor: hexA(chroma ? '#000' : theme.accent, 0.8),
            borderWidth: 0,
            ...c,
          }}
        />
      ))}

      {/* head/shoulders guide */}
      <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <g fill="none" stroke={chroma ? 'rgba(0,0,0,.35)' : 'rgba(245,243,238,.14)'} strokeWidth="4" strokeDasharray="14 14">
          <ellipse cx="540" cy="700" rx="190" ry="240" />
          <path d="M 140 1300 C 140 1050, 340 1000, 540 1000 C 740 1000, 940 1050, 940 1300" />
        </g>
      </svg>

      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', justifyContent: 'center' }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="reel-font"
          style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '14px 28px', border: `3px solid ${theme.accent}`, color: chroma ? '#000' : theme.accent, fontWeight: 800, fontSize: 32, letterSpacing: '0.2em' }}
        >
          <motion.span
            animate={{ opacity: [1, 0.2, 1] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            style={{ width: 22, height: 22, borderRadius: 999, background: '#F05B52' }}
          />
          RECORD ON CAMERA
        </motion.div>
      </div>

      {!overlay && (
        <div style={{ position: 'absolute', left: 120, right: 120, top: 1340, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="reel-mono" style={{ fontSize: 26, letterSpacing: '0.14em', color: chroma ? '#000' : '#A3A5AD' }}>
            VISUAL DIRECTION
          </div>
          <div className="reel-font" style={{ fontSize: 44, lineHeight: 1.25, fontWeight: 600, color: chroma ? '#000' : '#F5F3EE' }}>
            {scene.direction || 'Look into the lens. Speak this line directly to camera.'}
          </div>
        </div>
      )}

      {overlay && text && (
        <div style={{ position: 'absolute', left: SAFE.side, right: SAFE.side, bottom: SAFE.bottom + 20 }}>
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ background: 'rgba(16,17,20,.88)', borderLeft: `10px solid ${theme.accent}`, padding: '34px 40px' }}
          >
            <AnimText text={text} highlights={scene.highlights} anim={scene.animation === 'fade_slide' ? 'word_reveal' : scene.animation} seconds={ctx.seconds} accent={theme.accent} size={headlineSize(text, 76)} delay={0.4} />
          </motion.div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ANIMATED TEXT                                                       */
/* ------------------------------------------------------------------ */

export function TextScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const { theme } = ctx;
  const text = screenText(scene);
  const isQuestion = scene.role === 'question';
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 44 }}>
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ width: 150, height: 10, background: theme.accent, transformOrigin: 'left' }}
        />
        <AnimText
          text={text || '…'}
          highlights={scene.highlights}
          anim={scene.animation}
          seconds={ctx.seconds}
          accent={theme.accent}
          size={headlineSize(text, isQuestion ? 120 : 130)}
          upper={text.length < 42}
        />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* IMAGE / SCREENSHOT / VIDEO                                          */
/* ------------------------------------------------------------------ */

function MediaPlaceholder({ label, accent }: { label: string; accent: string }) {
  return (
    <div
      className="reel-mono"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        color: '#A3A5AD',
        fontSize: 34,
        letterSpacing: '0.1em',
        border: `3px dashed ${hexA(accent, 0.5)}`,
        background: 'rgba(25,27,32,.7)',
        textAlign: 'center',
        padding: 60,
      }}
    >
      <span style={{ color: accent, fontWeight: 700 }}>{label}</span>
      <span style={{ fontSize: 28 }}>Attach an image in the inspector</span>
    </div>
  );
}

export function MediaScene({ scene, ctx, variant }: { scene: Scene; ctx: SceneCtx; variant: 'product' | 'screenshot' | 'video' }) {
  const { theme } = ctx;
  const text = screenText(scene);
  const label = variant === 'product' ? 'PRODUCT IMAGE' : variant === 'screenshot' ? 'SCREENSHOT' : 'FULL-SCREEN VIDEO';

  if (variant === 'video' || (variant === 'product' && scene.media && scene.animation === 'documentary_fade')) {
    // full-bleed
    return (
      <Frame scene={scene} ctx={ctx} noBackdrop pad={false}>
        <div style={{ position: 'absolute', inset: 0 }}>
          {scene.media ? <MediaLayer media={scene.media} seconds={ctx.seconds} style={{ position: 'absolute', inset: 0 }} kenBurns={variant !== 'video'} /> : <MediaPlaceholder label={label} accent={theme.accent} />}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(16,17,20,.7) 0%, rgba(16,17,20,0) 22%, rgba(16,17,20,0) 52%, rgba(16,17,20,.92) 100%)' }} />
        </div>
        {text && (
          <div style={{ position: 'absolute', left: SAFE.side, right: SAFE.side, bottom: SAFE.bottom }}>
            <AnimText text={text} highlights={scene.highlights} anim={scene.animation === 'documentary_fade' ? 'documentary_fade' : scene.animation} seconds={ctx.seconds} accent={theme.accent} size={headlineSize(text, 84)} delay={0.5} />
          </div>
        )}
      </Frame>
    );
  }

  const isShot = variant === 'screenshot';
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 44, minHeight: 0 }}>
        <motion.div
          initial={{ opacity: 0, y: 60, scale: isShot ? 0.96 : 1.05 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
          style={{
            flex: 1,
            minHeight: 0,
            position: 'relative',
            border: isShot ? '2px solid #3a3d46' : undefined,
            boxShadow: isShot ? '0 40px 90px rgba(0,0,0,.55)' : undefined,
            background: isShot ? '#0b0c0f' : undefined,
          }}
        >
          {isShot && (
            <div style={{ height: 54, background: '#20232A', display: 'flex', alignItems: 'center', gap: 12, padding: '0 22px' }}>
              {['#F05B52', '#F7D44A', '#7BD6A2'].map((c) => (
                <span key={c} style={{ width: 16, height: 16, borderRadius: 99, background: c, opacity: 0.85 }} />
              ))}
            </div>
          )}
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: isShot ? 54 : 0 }}>
            {scene.media ? (
              <MediaLayer
                media={scene.media}
                seconds={ctx.seconds}
                kenBurns={!isShot}
                fit={isShot ? (scene.media.fit ?? 'contain') : undefined}
                style={{ position: 'absolute', inset: 0 }}
              />
            ) : (
              <MediaPlaceholder label={label} accent={theme.accent} />
            )}
          </div>
        </motion.div>
        {text && (
          <AnimText text={text} highlights={scene.highlights} anim={scene.animation} seconds={ctx.seconds} accent={theme.accent} size={headlineSize(text, 70)} delay={0.5} weight={700} />
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* SPLIT SCREEN                                                        */
/* ------------------------------------------------------------------ */

export function SplitScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const { theme } = ctx;
  const text = screenText(scene);
  return (
    <Frame scene={scene} ctx={ctx} noBackdrop pad={false}>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
        {[scene.media, scene.media2].map((m, i) => (
          <motion.div
            key={i}
            initial={{ y: i === 0 ? '-100%' : '100%' }}
            animate={{ y: 0 }}
            transition={{ duration: 0.8, delay: i * 0.15, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ flex: 1, position: 'relative', overflow: 'hidden', background: i === 0 ? '#191B20' : '#20232A' }}
          >
            {m ? <MediaLayer media={m} seconds={ctx.seconds} kenBurns style={{ position: 'absolute', inset: 0 }} /> : <MediaPlaceholder label={i === 0 ? 'TOP IMAGE' : 'BOTTOM IMAGE'} accent={theme.accent} />}
          </motion.div>
        ))}
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.7, duration: 0.5 }}
          style={{ position: 'absolute', left: 0, right: 0, top: 956, height: 8, background: theme.accent }}
        />
      </div>
      {text && (
        <div style={{ position: 'absolute', left: SAFE.side, right: SAFE.side, bottom: SAFE.bottom - 20 }}>
          <div style={{ background: 'rgba(16,17,20,.86)', padding: '30px 36px', borderLeft: `10px solid ${theme.accent}` }}>
            <AnimText text={text} highlights={scene.highlights} anim={scene.animation === 'split_reveal' ? 'fade_slide' : scene.animation} seconds={ctx.seconds} accent={theme.accent} size={headlineSize(text, 70)} delay={0.9} weight={700} />
          </div>
        </div>
      )}
    </Frame>
  );
}
