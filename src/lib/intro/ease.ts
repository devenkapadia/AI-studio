/** Easing + deterministic helpers. Nothing here depends on wall-clock time. */
export type Ease = (x: number) => number;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, x: number) => a + (b - a) * x;

export const E = {
  linear: ((x) => x) as Ease,
  inCubic: ((x) => x * x * x) as Ease,
  outCubic: ((x) => 1 - Math.pow(1 - x, 3)) as Ease,
  inOutCubic: ((x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)) as Ease,
  outQuart: ((x) => 1 - Math.pow(1 - x, 4)) as Ease,
  outQuint: ((x) => 1 - Math.pow(1 - x, 5)) as Ease,
  outExpo: ((x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x))) as Ease,
  inExpo: ((x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10))) as Ease,
  outBack: ((x) => {
    const c1 = 1.5;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }) as Ease,
};

/** Progress of `t` through [a, b], clamped to 0..1 and eased. */
export const prog = (t: number, a: number, b: number, e: Ease = E.linear) => e(clamp((t - a) / (b - a)));

/** Small seeded PRNG so any "random" motion is identical on every replay and export. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
