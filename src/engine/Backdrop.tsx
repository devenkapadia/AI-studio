import { motion } from 'framer-motion';
import type { MediaRef } from '@/types';
import type { Pattern } from '@/data/series';
import { useMediaUrl } from '@/lib/assets';
import { hexA } from './theme';

export function Backdrop({ pattern, accent, dim = 1 }: { pattern: Pattern; accent: string; dim?: number }) {
  const line = hexA('#F5F3EE', 0.045 * dim);
  const bg: React.CSSProperties = { position: 'absolute', inset: 0 };
  let layer: React.CSSProperties = {};
  switch (pattern) {
    case 'grid':
      layer = { backgroundImage: `linear-gradient(${line} 2px, transparent 2px), linear-gradient(90deg, ${line} 2px, transparent 2px)`, backgroundSize: '90px 90px' };
      break;
    case 'dots':
      layer = { backgroundImage: `radial-gradient(${hexA('#F5F3EE', 0.1 * dim)} 3px, transparent 3.5px)`, backgroundSize: '60px 60px' };
      break;
    case 'lines':
      layer = { backgroundImage: `repeating-linear-gradient(0deg, ${line} 0 2px, transparent 2px 64px)` };
      break;
    case 'diag':
      layer = { backgroundImage: `repeating-linear-gradient(135deg, ${line} 0 2px, transparent 2px 46px)` };
      break;
    case 'blueprint':
      layer = {
        backgroundImage: `linear-gradient(${hexA(accent, 0.07 * dim)} 2px, transparent 2px), linear-gradient(90deg, ${hexA(accent, 0.07 * dim)} 2px, transparent 2px), linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
        backgroundSize: '270px 270px, 270px 270px, 54px 54px, 54px 54px',
      };
      break;
    case 'rings':
      layer = {
        backgroundImage: `repeating-radial-gradient(circle at 85% 12%, transparent 0 120px, ${line} 120px 122px)`,
      };
      break;
  }
  return (
    <div style={{ ...bg, background: '#101114' }}>
      <div style={{ ...bg, ...layer }} />
      <div style={{ ...bg, background: `radial-gradient(900px 700px at 0% 0%, ${hexA(accent, 0.13)}, transparent 70%)` }} />
      <div style={{ ...bg, background: 'radial-gradient(1200px 900px at 50% 120%, rgba(0,0,0,.55), transparent 70%)' }} />
    </div>
  );
}

/** Image/video with crop, zoom, focus point and optional Ken Burns motion. */
export function MediaLayer({
  media,
  seconds,
  style,
  kenBurns,
  fit,
  muted = true,
}: {
  media?: MediaRef;
  seconds: number;
  style?: React.CSSProperties;
  kenBurns?: boolean;
  fit?: 'cover' | 'contain';
  muted?: boolean;
}) {
  const url = useMediaUrl(media);
  if (!media) return null;
  if (!url) {
    return (
      <div style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#191B20', color: '#A3A5AD', fontSize: 34 }}>
        Loading media…
      </div>
    );
  }
  const c = media.crop;
  const clip = `inset(${c.t}% ${c.r}% ${c.b}% ${c.l}%)`;
  const z = media.zoom || 1;
  let m = media.motion;
  if (m === 'none' && kenBurns) m = 'zoom_in';
  const from = { scale: z, x: 0, y: 0 };
  const to = { scale: z, x: 0, y: 0 };
  const pan = 3.5;
  if (m === 'zoom_in') {
    to.scale = z * 1.14;
  } else if (m === 'zoom_out') {
    from.scale = z * 1.14;
  } else if (m !== 'none') {
    from.scale = to.scale = z * 1.12;
    const dx = m === 'pan_left' ? -pan : m === 'pan_right' ? pan : 0;
    const dy = m === 'pan_up' ? -pan : m === 'pan_down' ? pan : 0;
    (from as { x: number }).x = -dx;
    (to as { x: number }).x = dx;
    (from as { y: number }).y = -dy;
    (to as { y: number }).y = dy;
  }
  const f = fit ?? media.fit ?? 'cover';
  const common: React.CSSProperties = { width: '100%', height: '100%', objectFit: f, objectPosition: `${media.x}% ${media.y}%`, display: 'block' };
  return (
    <div style={{ position: 'relative', overflow: 'hidden', ...style }}>
      <div style={{ position: 'absolute', inset: 0, clipPath: clip }}>
        <motion.div
          style={{ position: 'absolute', inset: 0, transformOrigin: `${media.x}% ${media.y}%` }}
          initial={{ scale: from.scale, x: `${from.x}%`, y: `${from.y}%` }}
          animate={{ scale: to.scale, x: `${to.x}%`, y: `${to.y}%` }}
          transition={{ duration: Math.max(1, seconds), ease: 'linear' }}
        >
          {media.kind === 'video' ? (
            <video src={url} autoPlay loop muted={muted} playsInline style={common} />
          ) : (
            <img src={url} alt="" style={common} draggable={false} />
          )}
        </motion.div>
      </div>
    </div>
  );
}
