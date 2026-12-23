/** Small sums everybody needs. */

export const TAU = Math.PI * 2;

/** An angle difference, brought into -π..π. */
export const wrap = (d: number): number => d - TAU * Math.round(d / TAU);

export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Frame-rate independent easing toward a target. */
export const damp = (cur: number, to: number, rate: number, dt: number): number =>
  to + (cur - to) * Math.exp(-rate * dt);
