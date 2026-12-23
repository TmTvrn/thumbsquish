/** src/geom.ts: where things are on the pot. Shared by the sim, the views and the tools. */
import { mix, clamp, wrap, TAU, type Door, type Shell, type Ledge, type World } from './types';

/** How far in front of the bare wall he walks. */
export const WALK = 0.62;

/** The wall's radius at a height: a smooth curve through the profile (monotone cubic, so it never overshoots). */
export function wallR(s: Shell, y: number): number {
  const p = s.profile,
    n = p.length;
  if (y <= p[0][0]) return p[0][1];
  if (y >= p[n - 1][0]) return p[n - 1][1];
  let i = 1;
  while (p[i][0] < y) i++;
  const [y0, r0] = p[i - 1],
    [y1, r1] = p[i],
    h = y1 - y0,
    d = (r1 - r0) / h;
  const slope = (k: number) => {
    if (k <= 0 || k >= n - 1)
      return k <= 0
        ? (p[1][1] - p[0][1]) / (p[1][0] - p[0][0])
        : (p[n - 1][1] - p[n - 2][1]) / (p[n - 1][0] - p[n - 2][0]);
    const a = (p[k][1] - p[k - 1][1]) / (p[k][0] - p[k - 1][0]),
      b = (p[k + 1][1] - p[k][1]) / (p[k + 1][0] - p[k][0]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const m0 = slope(i - 1),
    m1 = slope(i),
    t = (y - y0) / h,
    t2 = t * t,
    t3 = t2 * t;
  void d;
  return (2 * t3 - 3 * t2 + 1) * r0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * r1 + (t3 - t2) * h * m1;
}
/** The radius he moves along at a height: turns units into radians (du = dx / walkR). Flat places: 1. */
export const walkR = (s: Shell, y: number): number => (s.flat ? 1 : Math.max(1.2, wallR(s, y) + s.side * WALK));
/** From b to a along a shell, the short way round. Never subtract two u's by hand. */
export const delta = (s: Shell, a: number, b: number): number => (s.flat ? a - b : wrap(a - b));
/** Where the wall we can see ends. */
export const wallTop = (s: Shell, grow: number): number =>
  s.top ? mix(s.top[0], s.top[1], grow) : s.profile[s.profile.length - 1][0];

/** The angle on the turning pot (its own frame, looking down the axis, +a toward +x) of a place u on a shell. */
export const wallAngle = (s: Shell, u: number): number => s.side * u;
/** Position in the pot's own frame (flat places: in the room). r: distance from the axis (flat: from the back wall). */
export const place = (s: Shell, u: number, y: number, r: number): [number, number, number] => {
  if (s.flat) return [s.flat.x + u, y, s.flat.z + r];
  const a = wallAngle(s, u);
  return [r * Math.sin(a), y, r * Math.cos(a)];
};

/** Is u within a ledge's reach (with `pad` radians to spare)? Returns the matching unwrapped angle, or null. */
export function within(s: Shell, u0: number, u1: number, u: number, pad = 0): number | null {
  if (s.flat) return u >= u0 - pad && u <= u1 + pad ? u : null;
  if (u1 - u0 >= TAU - 1e-6) return u0 + ((((u - u0) % TAU) + TAU) % TAU);
  const mid = (u0 + u1) / 2,
    v = mid + wrap(u - mid);
  return v >= u0 - pad && v <= u1 + pad ? v : null;
}
/** The height of a ledge's top at u, or null if it is not there. Checks every turn of a long spiral and returns the one nearest `near`. */
export function ledgeY(
  s: Shell,
  l: Ledge,
  u: number,
  pad = 0,
  near = Infinity,
  g?: World['groups'][string],
): number | null {
  const p = l.path,
    n = p.length,
    a = p[0][0],
    b = p[n - 1][0],
    v = u - (g?.du ?? 0);
  let best: number | null = null;
  for (let k = s.flat ? 0 : Math.ceil((a - pad - v) / TAU); (!s.flat || !k) && v + k * TAU <= b + pad; k++) {
    if (v + k * TAU < a - pad) break;
    const x = clamp(v + k * TAU, a, b);
    let i = 1;
    while (i < n - 1 && p[i][0] < x) i++;
    const y =
      mix(p[i - 1][1], p[i][1], clamp((x - p[i - 1][0]) / Math.max(1e-6, p[i][0] - p[i - 1][0]), 0, 1)) + (g?.dy ?? 0);
    if (best === null || (near === Infinity ? y > best : Math.abs(y - near) < Math.abs(best - near))) best = y;
  }
  return best;
}
/** Can he go through? */
export const isOpen = (w: World, d: Door): boolean => {
  if (!d.flag || w.flags[d.flag]) return true;
  if (d.stay) for (const t of w.things) if (t.def.id === d.stay) return !!t.data.stamped;
  return false;
};
