/**
 * What lies behind the way: hills of combed wool one behind the other, their long hair falling down toward us in folds, their feet in the mist. And what stands on them.
 *   row(...)      one long hill, as a sheet that is laid over its crest and hangs down      ground(...)  how high the way goes there, taken softly
 *   stalks(...)   the mountain with the three stalks      heap(...)  anything round, by its field, in the colours of the place
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { bumps, net, skinned, step, type Field } from '../worlds/field';
import { mountain } from '../worlds/shapes';
import type { Around, Paint } from '../worlds/world';
import { lockAt } from './combed';
import { put, rnd } from './wool';

export interface Row {
  /** how far behind him its crest lies */ z: number;
  /** its height: over the way there (follow 1) or over nought (follow 0) */ y: number;
  follow?: number;
  /** how much it goes up and down, and how long its waves are */ amp: number;
  wave: number;
  /** how far its hair hangs down, and how broad its folds are */ drop?: number;
  fold?: number;
  seed: number;
  /** how deep it stands in the mist: at its crest, at its foot */ mist: [number, number];
  /** the corners of its net, along it and down it */ cell?: number;
  /** loose hairs over its crest, so many a unit */ hairs?: number;
}
/** How high the way is round there, so softly that a cliff is only a slope. */
export function ground({ ground: g, lo, hi }: Around, soft = 9) {
  const n = Math.ceil(hi - lo) + 1,
    raw = Array.from({ length: n }, (_, i) => {
      const y = g(lo + i);
      return y < -20 ? NaN : y;
    });
  let last = raw.find((v) => !Number.isNaN(v)) ?? 0;
  for (let i = 0; i < n; i++) raw[i] = last = Number.isNaN(raw[i]) ? last : raw[i];
  return (x: number) => {
    let s = 0,
      k = 0;
    for (let d = -soft; d <= soft; d += 1.5) {
      const w = 1 - Math.abs(d) / (soft + 1);
      const at = Math.max(0, Math.min(n - 1.001, x + d - lo)),
        i = Math.floor(at);
      s += w * (raw[i] + (raw[i + 1] - raw[i]) * (at - i));
      k += w;
    }
    return s / k;
  };
}
/** The height of a row's crest at x. */
export const crestOf = (r: Row, way: (x: number) => number) => (x: number) =>
  r.y + (r.follow ?? 0) * way(x) + r.amp * (0.8 * bumps(x / r.wave + r.seed * 7.3, r.seed, 1) + 0.2 * bumps((x / r.wave) * 2.7, r.seed, 4)); // prettier-ignore

/** A point of a row's sheet: x along it; t 0 on its crest, 1 where its shoulder ends and it hangs straight down, below 0 behind it. */
/** Folds of a hill, broader than the locks he walks on, so that they can be told apart from far away. */
const foldAt = (x, y, seed) => 0.62 * x + 1.1 * bumps(x * 0.22, y, seed) + 0.25 * bumps(x * 0.7, y, seed + 4);
export function surfaceOf(r: Row, way) {
  const top = crestOf(r, way),
    fold = r.fold ?? 1,
    deep = deepOf(r);
  return (x, t, out) => {
    const y0 = top(x),
      // (on a steep slope folds would stand one before the other like teeth)
      steep = 1 / (1 + 5 * (top(x + 1) - top(x - 1)) ** 2),
      s = foldAt(x / fold, 0.35 * t, r.seed),
      q = Math.abs((((s % 1) + 1) % 1) - 0.5) * 2,
      l = 1 - q * q;
    let y, z;
    if (t <= 1) {
      const a = t * 1.571;
      y = y0 - deep * 0.72 * (1 - Math.cos(a));
      z = r.z + deep * Math.sin(a);
    } else {
      y = y0 - deep * 0.72 - (t - 1) * deep;
      z = r.z + deep + 0.06 * (t - 1) * deep;
    }
    const k = step(0.5, 2.6, t) * fold * (0.2 * l * steep + 0.5 * bumps(x * 0.4, y * 0.12, r.seed));
    out[0] = x;
    out[1] = y;
    out[2] = z + k;
  };
}
const deepOf = (r: Row) => 0.16 * Math.abs(r.z) + 0.8;

/** The hills as they lie in each place, once they stand: somebody hides behind them. */
const lie = new Map<string, { rows: Row[]; way: (x: number) => number }>();
export const known = (id: string, rows: Row[], way) => void lie.set(id, { rows, way });
/** Just behind the crest of the second hill at e.u, looking over it. */
export function behind(id: string, e: { u: number; y: number }) {
  const at = lie.get(id),
    r = at && [...at.rows].sort((a, b) => b.z - a.z)[1];
  return r ? { u: e.u, y: crestOf(r, at.way)(e.u) + 0.5, z: r.z - 2.6 } : e;
}

export async function row(o: Around, r: Row, way, paint: Paint, cover, mane?) {
  const top = crestOf(r, way),
    cell = r.cell ?? 0.5,
    drop = r.drop ?? 9,
    fold = r.fold ?? 1,
    deep = deepOf(r),
    // from behind the crest, over it, down
    T = [-1, -0.7, -0.42, -0.2, 0, 0.18, 0.36, 0.55, 0.78, 1, 1.35, 1.8, 2.5, 3.6, 5, 7, 9.5, 13].filter((t, i, a) => !i || a[i - 1] * deep < drop + deep), // prettier-ignore
    at = surfaceOf(r, way),
    A = [0, 0, 0],
    B = [0, 0, 0],
    C = [0, 0, 0],
    O = { r: 0, g: 0, b: 0, mix: 0 },
    wide = 26,
    from = o.lo - 14 + r.z * 0.45,
    to = o.hi + 14 - r.z * 0.45;
  for (let x0 = from; x0 < to; x0 += wide) {
    const nx = Math.ceil(wide / cell),
      nt = T.length,
      P = new Float32Array((nx + 1) * nt * 3),
      N = new Float32Array((nx + 1) * nt * 3),
      S = new Float32Array((nx + 1) * nt * 4),
      I = [];
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j < nt; j++) {
        const x = x0 + (i / nx) * wide,
          t = T[j],
          k = i * nt + j;
        at(x, t, A);
        at(x + 0.12, t, B);
        at(x, t + 0.06, C);
        const [ax, ay, az] = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
          [bx, by, bz] = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        let [mx, my, mz] = [by * az - bz * ay, bz * ax - bx * az, bx * ay - by * ax];
        const l = Math.hypot(mx, my, mz) || 1;
        mx /= l;
        my /= l;
        mz /= l;
        P.set(A, k * 3);
        N.set([mx, my, mz], k * 3);
        paint(A[0] * 0.42, A[1] * 0.4, r.seed * 9, mx, my * 0.75, mz, O);
        const s = foldAt(x / fold, 0.35 * t, r.seed),
          q = Math.abs((((s % 1) + 1) % 1) - 0.5) * 2,
          dark = 1 - 0.34 * q ** 3 * step(0, 1, t),
          far = Math.min(1, Math.max(0, (top(x) - A[1]) / drop));
        S.set([O.r * dark, O.g * dark, O.b * dark, r.mist[0] + (r.mist[1] - r.mist[0]) * far ** 0.75], k * 4);
        if (i && j) I.push(k - nt - 1, k - nt, k - 1, k - 1, k - nt, k);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(P, 3));
    g.setAttribute('normal', new BufferAttribute(N, 3));
    g.setAttribute('skin', new BufferAttribute(S, 4));
    g.setIndex(I);
    put(o.root, g, cover, false);
    await o.rest();
  }
  if (r.hairs && mane) {
    // long ones that come over the crest and hang free
    const n = Math.round((to - from) * r.hairs);
    let H = null,
      part = -1;
    for (let i = 0; i < n; i++) {
      const x = from + ((i + rnd(i)) / n) * (to - from),
        cut = Math.floor((x - from) / wide);
      if (cut !== part) {
        H?.mesh(o.root, mane.cover);
        H = new mane.Hairs();
        part = cut;
        await o.rest();
      }
      const t0 = -0.5 + 1.2 * rnd(i + 1),
        l = (0.5 + 1.0 * rnd(i + 2)) * (0.6 + 0.4 * fold),
        lean = 0.4 * (rnd(i + 3) - 0.5),
        p = [];
      for (let k = 0; k < 6; k++) {
        at(x + (lean * k) / 5 + 0.09 * fold * Math.sin(k * 1.1 + i), t0 + (l * k) / 5, A);
        p.push(A[0], A[1] + 0.03 + 0.03 * k * rnd(i + 4), A[2] + 0.05 + 0.035 * k);
      }
      paint(x * 0.42, p[1] * 0.4, r.seed * 9, 0, t0 < 0.4 ? 0.75 : 0, 0.5, O);
      const m = r.mist[0] * 0.5;
      H.add(p, [0, 0.9, 0.4], [0, 0.3, 1], (0.011 + 0.016 * rnd(i + 5)) * (1 - r.z / 30), [O.r * 0.85, O.g * 0.85, O.b * 0.85].map((v) => v * (1 - m)), [O.r, O.g, O.b].map((v) => v * 1.15 * (1 - m))); // prettier-ignore
    }
    H?.mesh(o.root, mane.cover);
  }
}
/** Something round, far off, sculpted: f in its own space, round 0, 0, 0. */
export function heap(f: Field, box: [number[], number[]], cell: number, paint: Paint, mist: (y: number) => number) {
  return skinned(
    net(f, box[0], box[1], cell),
    f,
    (x, y, z, nx, ny, nz, o) => {
      paint(x, y, z, nx, ny, nz, o);
      o.mix = mist(y);
    },
    0.7,
  );
}
/** The mountain with the three stalks: 14 high, combed down from its balls. */
export function stalks(paint: Paint, mist: (y: number) => number) {
  const p = mountain(0, -1, 0, 1.35),
    f: Field = (x, y, z) => p(x, y, z) - 0.22 * (1 - Math.abs(((((lockAt(x, y * 0.3, z) % 1) + 1) % 1) - 0.5) * 2) ** 2) * step(9, 4, y); // prettier-ignore
  return heap(f, [[-9, -4, -9], [9, 17, 9]], 0.42, paint, mist); // prettier-ignore
}
