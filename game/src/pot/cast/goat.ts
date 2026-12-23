/** src/pot/cast/goat.ts: the goat. Bones, gaits and one long leap, drawn with as few lines as a hand would use. Faces +x, stands on y = 0. */
import { arc, curve, line, type Drawing } from './scratch';
import { clamp, mix, smooth } from '../../types';

/** What a pose is: body height, pitch, neck and head angles, then the four feet (near fore, far fore, near hind, far hind), measured from the middle of the body. */
type Pose = number[];
const blend = (a: Pose, b: Pose, t: number): Pose => a.map((v, i) => mix(v, b[i], t));
const foot = (t: number, reach: number): [number, number] => {
  t -= Math.floor(t);
  if (t < 0.32) {
    const k = t / 0.32;
    return [mix(0.27, -0.3, k) * reach, 0];
  }
  const k = (t - 0.32) / 0.68,
    e = k * k * (3 - 2 * k);
  return [mix(-0.3, 0.27, e) * reach, Math.sin(k * Math.PI) * (0.2 + 0.05 * reach)];
};
/** Flat out: one bound for every turn of f. */
export function gallop(f: number): Pose {
  const s = Math.sin(f * Math.PI * 2),
    c = Math.cos(f * Math.PI * 2),
    y = 0.6 + 0.055 * s,
    p = 0.13 * c,
    a = foot(f + 0.5, 1.25),
    b = foot(f + 0.63, 1.2),
    d = foot(f, 1.25),
    e = foot(f + 0.1, 1.2);
  return [
    y,
    p,
    0.62 - 0.16 * c,
    -0.32 + 0.14 * s,
    0.33 + a[0],
    a[1] - y,
    0.31 + b[0],
    b[1] - y,
    -0.3 + d[0],
    d[1] - y,
    -0.28 + e[0],
    e[1] - y,
  ];
}
const STAND: Pose = [0.62, 0, 0.8, -0.35, 0.33, -0.62, 0.41, -0.62, -0.36, -0.62, -0.28, -0.62];
const GATHER: Pose = [0.47, 0.2, 0.95, 0.1, 0.42, -0.4, 0.5, -0.32, -0.13, -0.47, -0.02, -0.47];
const LAUNCH: Pose = [0.78, 0.82, 1.2, 0.5, 0.46, 0.12, 0.54, -0.02, -0.5, -0.76, -0.42, -0.78];
const APEX: Pose = [1.12, 0.62, 1.32, 0.72, 0.5, -0.02, 0.6, 0.1, -0.68, -0.52, -0.6, -0.6];
const OVER: Pose = [1.12, 0.08, 0.75, -0.1, 0.62, -0.16, 0.54, -0.28, -0.7, -0.3, -0.64, -0.4];
const DIVE: Pose = [0.86, -0.42, 0.72, -0.05, 0.62, -0.6, 0.7, -0.5, -0.55, 0.02, -0.46, -0.06];
const LAND: Pose = [0.5, -0.14, 0.9, 0, 0.44, -0.5, 0.52, -0.5, -0.02, -0.3, 0.08, -0.24];
/** The whole journey, q 0..1: running in, the leap to the leaf (at q = 0.5), landing, running off with it. */
export function journey(q: number): { pose: Pose; leaf: number } {
  const G = 2.5,
    K: [number, Pose][] = [
      [0.3, gallop(0.3 * G * 2)],
      [0.37, GATHER],
      [0.43, LAUNCH],
      [0.5, APEX],
      [0.58, OVER],
      [0.65, DIVE],
      [0.71, LAND],
      [0.78, gallop(0.78 * G * 2)],
    ];
  if (q <= 0.3 || q >= 0.78) return { pose: gallop(q * G * 2), leaf: q > 0.5 ? 1 : 0 };
  let i = 1;
  while (K[i][0] < q) i++;
  const t = (q - K[i - 1][0]) / (K[i][0] - K[i - 1][0]);
  return { pose: blend(K[i - 1][1], K[i][1], t * t * (3 - 2 * t)), leaf: q > 0.5 ? 1 : 0 };
}
export const standing = (graze = 0): Pose =>
  blend(STAND, [0.6, -0.06, -0.55, -0.75, 0.36, -0.6, 0.46, -0.6, -0.36, -0.6, -0.26, -0.6], graze);

const leg = (
  hx: number,
  hy: number,
  fx: number,
  fy: number,
  bend: number,
  la: number,
  lb: number,
): [number, number] => {
  let dx = fx - hx,
    dy = fy - hy,
    d = Math.hypot(dx, dy) || 1e-3;
  const m = Math.min(d, (la + lb) * 0.995),
    a = Math.acos(clamp((la * la + m * m - lb * lb) / (2 * la * m), -1, 1)) * bend,
    t = Math.atan2(dy, dx) + a;
  return [hx + Math.cos(t) * la, hy + Math.sin(t) * la];
};

export interface GoatOpts {
  leaf?: number;
  /** jaw, 0..1 */ chew?: number;
  blink?: boolean;
  tail?: number;
  w?: number;
}
export function goat(P: Pose, o: GoatOpts = {}): Drawing {
  const [y, pitch, na, ha] = P,
    c = Math.cos(pitch),
    s = Math.sin(pitch),
    W = o.w ?? 0.026,
    d: Drawing = [],
    B = (x: number, v: number): [number, number] => [x * c - v * s, y + x * s + v * c];
  const pts = (...q: number[]) => {
    const out: number[] = [];
    for (let i = 0; i < q.length; i += 2) out.push(...B(q[i], q[i + 1]));
    return out;
  };
  // neck and head: angles measured from the body, but the eyes try to stay level
  const [nx, ny] = B(0.36, 0.03),
    n = pitch * 0.55 + na,
    L = 0.36,
    hx = nx + Math.cos(n) * L,
    hy = ny + Math.sin(n) * L,
    h = pitch * 0.3 + ha,
    hc = Math.cos(h),
    hs = Math.sin(h),
    H = (x: number, v: number): [number, number] => [hx + x * hc - v * hs, hy + x * hs + v * hc],
    head = (...q: number[]) => {
      const out: number[] = [];
      for (let i = 0; i < q.length; i += 2) out.push(...H(q[i], q[i + 1]));
      return out;
    };
  // legs: far ones first, thinner and shallower
  const limb = (bx: number, by: number, fx: number, fy: number, hind: boolean, near: boolean) => {
    const [ax, ay] = B(bx, by),
      X = fx,
      Y = Math.max(0.0, y + fy),
      [kx, ky] = leg(ax, ay, X, Y, hind ? -1 : 1, hind ? 0.31 : 0.27, hind ? 0.38 : 0.36),
      D = near ? 1 : 0.62,
      ux = X - kx,
      uy = Y - ky,
      ul = Math.hypot(ux, uy) || 1,
      px = -uy / ul,
      py = ux / ul;
    if (near) {
      const t = hind ? 0.12 : 0.075;
      d.push(
        {
          p: curve([
            ax - t,
            ay + (hind ? 0.04 : -0.02),
            (ax + kx) / 2 - t * 0.6,
            (ay + ky) / 2,
            kx - 0.024,
            ky,
            X - 0.02,
            Y + 0.03,
          ]),
          w: W,
          e: 0,
        },
        {
          p: curve([
            ax + t * 0.9,
            ay - 0.02,
            (ax + kx) / 2 + t * 0.75,
            (ay + ky) / 2 - 0.01,
            kx + 0.026,
            ky - 0.01,
            X + 0.022,
            Y + 0.03,
          ]),
          w: W * 0.85,
          e: 0,
        },
      );
    } else d.push({ p: curve([ax, ay - 0.05, (ax + kx) / 2, (ay + ky) / 2, kx, ky, X, Y + 0.03]), w: W * 1.1, d: D });
    d.push({ p: [X - 0.028 + px * 0, Y + 0.004, X + 0.012, Y + 0.012, X + 0.05, Y + 0.002], w: W * 1.35, d: D, e: 1 });
    void py;
  };
  limb(0.27, -0.06, P[6], P[7], false, false);
  limb(-0.27, 0.0, P[10], P[11], true, false);
  // back, neck, rump: one line, without lifting the hand
  const tail = o.tail ?? 0.5,
    [tx, ty] = B(-0.47, 0.06);
  d.push({
    p: curve([
      ...head(-0.05, 0.045),
      ...[nx - Math.sin(n) * 0.09 + Math.cos(n) * 0.14, ny + Math.cos(n) * 0.09 + Math.sin(n) * 0.14],
      ...pts(0.26, 0.135, 0.08, 0.075, -0.16, 0.085, -0.36, 0.115, -0.475, 0.03, -0.47, -0.1),
    ]),
    w: W * 1.2,
  });
  d.push({
    p: curve([
      ...head(0.02, -0.075),
      ...[nx + Math.sin(n) * 0.07 + Math.cos(n) * 0.17, ny - Math.cos(n) * 0.07 + Math.sin(n) * 0.17],
      ...pts(0.47, -0.05, 0.445, -0.17, 0.35, -0.25, 0.16, -0.245, -0.08, -0.17, -0.25, -0.08),
    ]),
    w: W * 1.1,
  });
  d.push({
    p: curve([
      tx + 0.02,
      ty,
      tx - 0.05,
      ty + 0.05 + 0.06 * tail,
      tx - 0.045 - 0.05 * (1 - tail),
      ty + 0.1 + 0.09 * tail,
    ]),
    w: W * 1.2,
  });
  limb(0.33, -0.05, P[4], P[5], false, true);
  limb(-0.33, 0.02, P[8], P[9], true, true);
  // the flank, shaded with quick slanting strokes
  for (let i = 0; i < 9; i++) {
    const x = 0.27 - i * 0.062,
      t = 0.07 - 0.02 * Math.sin(i * 2.1),
      b = -0.17 + 0.012 * i - 0.03 * Math.sin(i * 1.3 + 1);
    d.push({ p: line(...B(x, t), ...B(x - 0.075, b)), w: W * 0.62, d: 0.72 });
  }
  // head: a wedge, an ear, a beard, one eye
  const jaw = 0.03 * (o.chew ?? 0);
  d.push({
    p: curve([
      ...head(
        -0.05,
        0.05,
        0.06,
        0.055,
        0.15,
        0.012,
        0.215,
        -0.03,
        0.205,
        -0.065,
        0.13,
        -0.072 - jaw * 0.4,
        0.05,
        -0.085 - jaw,
        -0.02,
        -0.07,
      ),
    ]),
    w: W,
  });
  d.push(
    { p: curve([...head(0.06, -0.09 - jaw, 0.05, -0.15 - jaw, 0.015, -0.21 - jaw)]), w: W * 0.8 },
    { p: curve([...head(0.085, -0.085 - jaw, 0.085, -0.15 - jaw, 0.05, -0.2 - jaw)]), w: W * 0.7 },
  );
  d.push({ p: curve([...head(-0.055, 0.03, -0.12, 0.01, -0.16, -0.045, -0.09, -0.03, -0.045, -0.005)]), w: W * 0.8 });
  d.push(
    o.blink
      ? { p: line(...H(0.045, 0.005), ...H(0.09, 0.0)), w: W * 0.8 }
      : { p: arc(...H(0.068, 0.004), 0.013), w: W * 0.95, e: 1 },
  );
  // the horns: two great bows, back over the shoulders, notched for every winter
  const horn = (dx: number, k: number, near: boolean) => {
    const q = [
        -0.0 + dx,
        0.05,
        0.03 + dx,
        0.2 * k,
        -0.04 + dx,
        0.36 * k,
        -0.2 + dx,
        0.47 * k,
        -0.38 + dx,
        0.45 * k,
        -0.5 + dx,
        0.35 * k,
      ],
      r = [
        -0.055 + dx,
        0.05,
        -0.045 + dx,
        0.18 * k,
        -0.105 + dx,
        0.31 * k,
        -0.23 + dx,
        0.405 * k,
        -0.38 + dx,
        0.42 * k,
        -0.5 + dx,
        0.35 * k,
      ];
    if (!near) {
      d.push({ p: curve(head(...q)), w: W * 0.95, d: 0.62 });
      return;
    }
    const a = curve(head(...q)),
      b = curve(head(...r));
    d.push({ p: a, w: W * 1.15 }, { p: b, w: W * 0.95 });
    for (let i = 0; i < 8; i++) {
      const t = 0.08 + i * 0.105,
        u = Math.round((a.length / 2 - 1) * t) * 2,
        v = Math.round((b.length / 2 - 1) * t) * 2;
      d.push({
        p: [
          a[u] + (a[u] - b[v]) * 0.25,
          a[u + 1] + (a[u + 1] - b[v + 1]) * 0.25,
          (a[u] + b[v]) / 2,
          (a[u + 1] + b[v + 1]) / 2,
          b[v],
          b[v + 1],
        ],
        w: W * 0.75,
        e: 1,
      });
    }
  };
  horn(0.055, 0.93, false);
  horn(0, 1, true);
  if (o.leaf) d.push(...leaf(...H(0.235, -0.05), h - 0.5, 1.15, W));
  return d;
}
export const leaf = (x: number, y: number, a: number, k = 1, w = 0.024): Drawing => {
  const c = Math.cos(a) * k,
    s = Math.sin(a) * k,
    T = (...q: number[]) => q.map((_, i) => (i & 1 ? y + q[i - 1] * s + q[i] * c : x + q[i] * c - q[i + 1] * s));
  return [
    { p: curve(T(0, 0, 0.05, 0.035, 0.11, 0.03, 0.16, 0)), w: w * 0.8 },
    { p: curve(T(0, 0, 0.05, -0.035, 0.11, -0.03, 0.16, 0)), w: w * 0.8 },
  ];
};
/** A small tree with its best leaf at the very top. `bitten` 0..1: the leaf has gone and the branch swings. */
export function tree(k = 1, bitten = 0, w = 0.026): Drawing {
  const d: Drawing = [],
    sway = bitten ? 0.09 * Math.sin(bitten * 14) * (1 - bitten) : 0;
  d.push(
    { p: curve([-0.03, 0, -0.02, 0.4, 0.02 + sway * 0.4, 0.85, sway, 1.32 * k]), w: w * 1.2 },
    { p: curve([0.04, 0, 0.04, 0.35, 0.05, 0.7]), w: w * 0.9 },
  );
  for (let i = 0; i < 6; i++) {
    const f = i % 2 ? 1 : -1,
      y = 0.5 + i * 0.13,
      l = 0.32 - i * 0.03,
      x = 0.01 + sway * smooth(0.4, 1.2, y);
    d.push(
      { p: curve([x, y, x + f * l * 0.5, y + 0.12, x + f * l, y + 0.14]), w: w * 0.85 },
      ...leaf(x + f * l, y + 0.14, f > 0 ? 0.35 : Math.PI - 0.35, 0.95, w),
      ...leaf(x + f * l * 0.55, y + 0.13, f > 0 ? 1.2 : Math.PI - 1.2, 0.75, w),
    );
  }
  if (!bitten) d.push(...leaf(0, 1.32 * k, 1.35, 1.25, w));
  return d;
}
export const grass = (seed: number, w = 0.02): Drawing =>
  [0, 1, 2, 3].map((i) => {
    const a = (i - 1.5) * 0.3 + Math.sin(seed * 9 + i) * 0.12,
      l = 0.13 + 0.07 * Math.abs(Math.sin(seed * 5 + i * 2));
    return {
      p: curve([
        i * 0.035 - 0.05,
        0,
        i * 0.035 - 0.05 + Math.sin(a) * l * 0.5,
        l * 0.6,
        i * 0.035 - 0.05 + Math.sin(a) * l,
        l,
      ]),
      w,
    };
  });
export { smooth };
