/** Shapes every country of the later levels has, each in its own clay: the round gate at the way out, the three-stalked mountain, ridges he pulls, dishes. */
import { Color } from 'three/webgpu';
import { bumps, heightOn, melt, net, skinned, step, type Field, type Touch } from './field';

type Paint = (x: number, y: number, z: number, nx: number, ny: number, nz: number, o: Touch) => void;
/** Colours as the light sees them, to be mixed. */
export const colours = (...c: string[]) => c.map((q) => new Color(q).toArray() as [number, number, number]);
export const lay = (o: Touch, a: number[], b: number[], t: number) => {
  o.r = a[0] + (b[0] - a[0]) * t;
  o.g = a[1] + (b[1] - a[1]) * t;
  o.b = a[2] + (b[2] - a[2]) * t;
};
export const over = (o: Touch, b: number[], t: number) => {
  o.r += (b[0] - o.r) * t;
  o.g += (b[1] - o.g) * t;
  o.b += (b[2] - o.b) * t;
};
/** The gate: a heap with a round tunnel in it that looks a little our way. u, y: its threshold. rim: how thick the ring round the hole is. */
export function gate(o: {
  u: number;
  y: number;
  size: number;
  side?: 1 | -1;
  press: (x: number, y: number, z: number) => number;
  rim: number;
  paint: Paint;
  rimPaint: Paint;
  cell?: number;
  /** its rim is not cut off toward us, and closes without a tear where the angle starts anew (its lower half is then the upper one in a mirror) */ whole?: boolean;
}) {
  const s = o.side ?? 1,
    R = o.size,
    // the hole: its middle, and which way it goes in
    h = R * 0.4,
    cx = o.u + s * R * 0.1,
    cy = o.y + h * 0.86,
    cz = -1.2,
    dx = s * 0.62,
    dz = -0.78,
    bore = (x: number, y: number, z: number) => {
      const X = x - cx,
        Y = y - cy,
        Z = z - cz,
        t = X * dx + Z * dz;
      return [Math.hypot(X - t * dx, Y, Z - t * dz), t];
    },
    heap = (x: number, y: number, z: number) =>
      (Math.hypot((x - (o.u + s * R * 0.72)) / 1.12, (y - (o.y + R * 0.5)) / 1.04, (z + R * 0.86) / 0.9) - R) * 0.9,
    body: Field = (x, y, z) => {
      const [r, t] = bore(x, y, z);
      return Math.max(
        melt(
          heap(x, y, z) - o.press(x, y, z) * step(h, h * 1.6, r),
          Math.min(
            Math.max(r - h - o.rim * 1.6, Math.abs(t - 0.4) - 0.9),
            Math.max(r - h - 0.5, Math.abs(t - h * 1.9 - 0.4) - 0.7),
          ),
          0.7,
        ),
        Math.min(h - r, h * 1.9 - t),
      );
    },
    ring: Field = (x, y, z) => {
      const [r, t] = bore(x, y, z),
        turn = Math.atan2(y - cy, x - cx),
        a = o.whole ? Math.abs(turn) : turn;
      return Math.hypot(r - h - o.rim * 0.7, (t + 0.5) * 0.8) - o.rim * (1 + 0.12 * bumps(a * 2.2, 3, o.u));
    },
    at = [o.u + (s > 0 ? -R * 0.7 : -R * 2.1), o.y - 1, -R * 2],
    to = [o.u + (s > 0 ? R * 2.1 : R * 0.7), o.y + R * 1.8, o.whole ? 1.9 : 1];
  return {
    body: skinned(net(body, at, to, o.cell ?? 0.26), body, o.paint),
    ring: skinned(net(ring, at, to, 0.15), ring, o.rimPaint),
  };
}
/** The mountain with three stalks, far off: a field, to be melted into a country's far land. */
export const mountain = (x0: number, y0: number, z0: number, s: number): Field => {
  const stalks = [
    [-1.6, 7.4, 1.05],
    [0.1, 9.6, 1.5],
    [1.9, 7.2, 1.1],
  ];
  return (x, y, z) => {
    const X = (x - x0) / s,
      Y = (y - y0) / s,
      Z = (z - z0) / s,
      r = Math.hypot(X, Z);
    let d = (r - Math.max(0.2, 5.2 * Math.max(0, 1 - Y / 6.2) ** 1.35 + 0.22 * Math.sin(Y * 4.2 + X * 0.5))) * 0.6;
    if (Y > 6) d = Math.max(d, Y - 6);
    for (const [a, h, b] of stalks) {
      const t = Math.min(1, Math.max(0, (Y - 4) / (h - 4))),
        px = a * (0.25 + 0.75 * t * t);
      d = melt(d, Math.max(Math.hypot(X - px, Z) - (0.42 - 0.14 * t), Y - h, 4 - Y), 0.6);
      d = melt(d, Math.hypot(X - a, Y - h - b * 0.6, Z) - b, 0.35);
    }
    return d * s;
  };
};
/** A ridge he has pulled out of the soft wall: a rounded shelf along its path. */
export function ridgeOf(path: [number, number][], depth: number, paint: Paint) {
  const a = path[0],
    b = path[path.length - 1],
    [l, r] = a[0] < b[0] ? [a, b] : [b, a],
    P = a[0] < b[0] ? path : [...path].reverse(),
    ys = P.map((p) => p[1]),
    out = 0.85 * depth,
    f: Field = (x, y, z) => {
      const h = heightOn(P, x),
        t = Math.min(1, Math.max(0, (z + 1.3) / (out + 1.3))),
        thick = 0.62 - 0.4 * t + 0.07 * bumps(x * 1.4, 2, z * 2),
        side = Math.max(l[0] - x, x - r[0]);
      return Math.max(y - h, h - thick - y, side, z - out + 0.1 * step(-0.15, 0, y - h), -1.5 - z) * 0.85;
    };
  return skinned(
    net(f, [l[0] - 0.3, Math.min(...ys) - 0.9, -1.7], [r[0] + 0.3, Math.max(...ys) + 0.3, out + 0.3], 0.17),
    f,
    paint,
    0.6,
  );
}
