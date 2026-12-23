/**
 * src/world/canyon/trace.ts: tracing the painting. L1 is measured on a sheet 1280 wide and 720 high, seen by its own camera (index.ts, `painting`).
 *   at(px, py, z)   the point at depth z that covers that spot of the painting        seen('#5a6f77')   the light that comes out as this colour on the screen
 */
// @ts-nocheck
import { Color, Vector3 } from 'three/webgpu';
export const EYE = { pos: [3.2, 3.1, 19], to: [3.2, 2.75, 0], fov: 27 } as const;
const T = Math.tan((EYE.fov * Math.PI) / 360),
  PITCH = (EYE.to[1] - EYE.pos[1]) / 19;
export const at = (px: number, py: number, z: number): [number, number, number] => {
  const d = EYE.pos[2] - z;
  return [EYE.pos[0] + (px / 640 - 1) * T * (16 / 9) * d, EYE.pos[1] + ((1 - py / 360) * T + PITCH) * d, z];
};
/** How many units one pixel of the sheet is at depth z. */
export const unit = (z: number) => (T * (EYE.pos[2] - z)) / 360;
/** Straight lines through points [x, y], smoothed a little: y at x. */
export const line = (p: [number, number][]) => (x: number) => {
  let i = 0;
  while (i < p.length - 2 && x > p[i + 1][0]) i++;
  const [a, b] = [p[i], p[i + 1]],
    A = p[Math.max(0, i - 1)],
    B = p[Math.min(p.length - 1, i + 2)],
    w = b[0] - a[0],
    t = Math.min(1, Math.max(0, (x - a[0]) / w)),
    m0 = ((b[1] - A[1]) / (b[0] - A[0] || 1)) * w,
    m1 = ((B[1] - a[1]) / (B[0] - a[0] || 1)) * w,
    t2 = t * t,
    t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * m1;
};
// the film curve of the finishing pass, backwards: for things without light on them (sky, rays)
const inv = (m) => {
    const [a, b, c, d, e, f, g, h, i] = m,
      D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    return [
      e * i - f * h,
      c * h - b * i,
      b * f - c * e,
      f * g - d * i,
      a * i - c * g,
      c * d - a * f,
      d * h - e * g,
      b * g - a * h,
      a * e - b * d,
    ].map((v) => v / D);
  },
  mul = (m, v) => [0, 3, 6].map((r) => m[r] * v[0] + m[r + 1] * v[1] + m[r + 2] * v[2]);
const IN = inv([0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777]),
  OUT = inv([1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602]);
export const seen = (c: string): Color => {
  const k = new Color(c),
    v = mul(OUT, [k.r, k.g, k.b]).map((y) => {
      const A = 0.983729 * y - 1,
        B = 0.432951 * y - 0.0245786,
        C = 0.238081 * y + 0.000090537;
      return (-B - Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
    }),
    o = mul(IN, v).map((q) => Math.max(0, q * 0.6));
  return new Color().setRGB(o[0], o[1], o[2]);
};
