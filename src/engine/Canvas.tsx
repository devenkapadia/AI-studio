import { useEffect, useRef, useState, type ReactNode } from 'react';

export const CANVAS_W = 1080;
export const CANVAS_H = 1920;

/**
 * Renders children on a fixed 1080×1920 logical canvas and scales it (CSS transform)
 * to fit its parent. Layout inside always happens at 1080×1920 so nothing reflows.
 */
export function ReelCanvas({
  children,
  className = '',
  frame = false,
  onScale,
}: {
  children: ReactNode;
  className?: string;
  frame?: boolean;
  onScale?: (s: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const s = Math.floor(Math.min(w / CANVAS_W, h / CANVAS_H) * 1000) / 1000;
      setScale(s);
      onScale?.(s);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={host} className={`flex h-full w-full items-center justify-center ${className}`}>
      <div
        style={{
          width: CANVAS_W * scale,
          height: CANVAS_H * scale,
          position: 'relative',
          overflow: 'hidden',
          background: '#101114',
          boxShadow: frame ? '0 0 0 1px #2A2D35, 0 30px 80px rgba(0,0,0,.6)' : undefined,
          flex: 'none',
        }}
      >
        <div
          style={{
            width: CANVAS_W,
            height: CANVAS_H,
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
            position: 'absolute',
            left: 0,
            top: 0,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
