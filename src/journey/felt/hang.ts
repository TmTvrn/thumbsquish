/**
 * The hairs of the land. The sculpted ground is only smooth clay with a pattern on it; what makes it wool are the long locks that hang over every edge, one layer over the next, and the short ones that stand up against the light.
 *   hangings(...)    over the edges of whatever stands still, down its face, round the rim of dishes, below what hangs over
 *   Tips            where drops of dew may sit
 * All of it from the level's own ledges and blocks, a stretch at a time, so that what is out of the picture is not drawn.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Mesh } from 'three/webgpu';
import { bumps, heightOn } from '../worlds/field';
import type { Around, Paint } from '../worlds/world';
import { lockAt } from './combed';
import { fleece, rnd } from './wool';

/** Many flat hairs in one mesh, written straight into its numbers. */
export class Hairs {
  P = [];
  N = [];
  S = [];
  I = [];
  /** points x, y, z behind one another; the way it is lit at its root and its tip; how wide; its colours at the root and at the tip */
  add(p: number[], n0: number[], n1: number[], wide: number, a: number[], b: number[], fat = 0.35) {
    const { P, N, S, I } = this,
      k = p.length / 3,
      from = P.length / 3;
    for (let i = 0; i < k; i++) {
      const t = i / (k - 1),
        j = Math.min(k - 1, i + 1),
        h = Math.max(0, i - 1),
        gx = p[j * 3] - p[h * 3],
        gy = p[j * 3 + 1] - p[h * 3 + 1],
        gz = p[j * 3 + 2] - p[h * 3 + 2],
        nx = n0[0] + (n1[0] - n0[0]) * t,
        ny = n0[1] + (n1[1] - n0[1]) * t,
        nz = n0[2] + (n1[2] - n0[2]) * t;
      // across it, seen from outside
      let sx = gy * nz - gz * ny,
        sy = gz * nx - gx * nz,
        sz = gx * ny - gy * nx;
      const l = Math.hypot(sx, sy, sz) || 1,
        w = wide * Math.min(1, (t + fat) * 1.4) * (1 - t ** 2);
      sx /= l;
      sy /= l;
      sz /= l;
      for (let q = i === k - 1 ? 0 : -1; q <= 1; q += 2) {
        P.push(p[i * 3] + sx * w * q, p[i * 3 + 1] + sy * w * q, p[i * 3 + 2] + sz * w * q);
        N.push(nx + 0.4 * sx * q, ny + 0.4 * sy * q, nz + 0.4 * sz * q);
        S.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, t);
        if (i === k - 1) break;
      }
      if (!i) continue;
      const c = from + i * 2;
      if (i === k - 1) I.push(c - 2, c - 1, c);
      else I.push(c - 2, c - 1, c, c, c - 1, c + 1);
    }
  }
  mesh(root, m) {
    if (!this.I.length) return null;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('skin', new BufferAttribute(new Float32Array(this.S), 4));
    g.setIndex(this.I);
    const q = new Mesh(g, m);
    q.receiveShadow = true;
    root.add(q);
    return q;
  }
}
const O = { r: 0, g: 0, b: 0, mix: 0 },
  /** the colour of the land there, a little lighter or darker */ dye = (paint: Paint, x, y, z, ny, k) => {
    paint(x, y, z, 0, ny, 1 - ny, O);
    return [O.r * k, O.g * k, O.b * k];
  };
/** Where a hair ends, for whoever wants to hang something there. */
export type Tips = [number, number, number][];

export async function hangings(
  { root, level, free, rest }: Around,
  o: {
    paint: Paint;
    /** paints the dishes that hang */ dish: Paint;
    press: (x, y, z) => number;
    /** how thick they grow (1), how long they are (1) */ thick?: number;
    long?: number;
    /** out here on the front of the clay */ front?: number;
    /** keep a tip now and then */ tips?: Tips;
    skip?: string[];
  },
) {
  const { shell } = level,
    thick = o.thick ?? 1,
    long = o.long ?? 1,
    R = 0.85,
    front = o.front ?? 1.35,
    fur = fleece('#ffffff', 0.4),
    cells = new Map<number, Hairs>(),
    into = (x) => {
      const k = Math.floor(x / 11);
      return cells.get(k) ?? cells.set(k, new Hairs()).get(k);
    },
    // a hair keeps clear of the folds under it
    out = (x, y) => Math.max(-0.05, o.press(x, y, 1.3) * 0.85) + 0.035,
    /** tops: [path] of whatever has a top */ tops = [
      ...shell.ledges
        .filter((l) => !['own', 'net', 'none', 'knit', 'thread'].includes(l.look) && !l.group)
        .map((l) => ({ id: l.id, path: l.path })),
      ...shell.blocks
        .filter((b) => !b.look && b.id !== 'left' && b.id !== 'right')
        .map((b) => ({ id: b.id, path: [[b.u0, b.y1], [b.u1, b.y1]], block: b })), // prettier-ignore
    ];
  let i = 0;
  const N0 = [0, 1, 0.25],
    N1 = [0, 0.3, 1];
  for (const { id, path, block } of tops) {
    const a = path[0][0],
      b = path[path.length - 1][0],
      solid = (x, y) => free(x, y - 0.3) < -0.05,
      open = (x, y) => free(x, y + 0.4) > 0.22;
    // ---- over its edge, down its face
    const n = Math.round((b - a) * 72 * thick);
    for (let k = 0; k < n; k++) {
      i++;
      const x = a + ((k + rnd(i)) / n) * (b - a),
        y = heightOn(path, x);
      if (!solid(x, y) || !open(x, y)) continue;
      if (block && shell.ledges.some((l) => l.path[0][0] < x && l.path[l.path.length - 1][0] > x && Math.abs(heightOn(l.path, x) - y) < 0.2)) continue; // prettier-ignore
      const H = into(x),
        s = lockAt(x, y, 1.3),
        // the tips of a lock come together
        lean = -(s - Math.floor(s) - 0.5) * 0.1 + 0.2 * bumps(x * 1.7, y, 9) + 0.1 * (rnd(i + 1) - 0.5),
        fine = k % 3 === 0,
        wide = fine ? 0.008 : 0.012 + 0.016 * rnd(i + 2);
      // from the top
      if (k % 3) {
        const l = (0.05 + 0.34 * rnd(i + 3) ** 2 + 0.16 * bumps(x * 0.4, y, 4) + 0.1 * bumps(x * 1.9, y, 6)) * long,
          curl = 0.16 * (rnd(i + 7) - 0.5),
          p = [],
          far = 0.1 + 0.5 * rnd(i + 4);
        for (const t of [0, 0.3, 0.55, 0.8, 1]) {
          // along the round shoulder, then straight down
          const arc = 1.35,
            d = t * (arc + l) - far * 0.4,
            q = Math.min(1, Math.max(0, d / arc)) * 1.571,
            yy = y - R + R * Math.cos(q) - Math.max(0, d - arc),
            z = front - R + R * Math.sin(q);
          p.push(x + lean * t * t + curl * Math.sin(t * 4.4), yy + 0.03 * (1 - t) + 0.025, z + out(x, yy) * Math.sin(q) + 0.06 * t + (fine ? 0.07 * t : 0)); // prettier-ignore
        }
        if (l < 0.04) continue;
        const c = dye(o.paint, x, y, 0.9, 1, 0.92 + 0.2 * rnd(i + 5)),
          e = dye(o.paint, x, y - 0.5 - l, 1.35, 0.52, 1.15);
        for (let q = 0; q < 3; q++) e[q] = e[q] * 0.8 + c[q] * 0.2;
        H.add(p, N0, N1, wide, c, e);
        if (o.tips && k % 26 === 1) o.tips.push([p[12], p[13], p[14]]);
      } else {
        // and out of its face, one layer under the other
        const down = 0.75 + 3.6 * rnd(i + 6) ** 1.3,
          l = (0.35 + 0.45 * rnd(i + 3)) * long,
          curl = 0.22 * (rnd(i + 7) - 0.5),
          y0 = y - down;
        if (free(x, y0 - l) > -0.1 || free(x, y0) > -0.1) continue;
        const p = [];
        for (const t of [0, 0.35, 0.7, 1])
          p.push(
            x + lean * t * t + curl * Math.sin(t * 3.6),
            y0 - l * t,
            front + out(x, y0 - l * t) + 0.09 * Math.sin(t * 2.2) - 0.03,
          );
        H.add(p, [0, 0.5, 0.9], N1, wide * 1.15, dye(o.paint, x, y0, 1.35, 0, 0.8), dye(o.paint, x, y0 - 0.2, 1.35, 0, 1.12 + 0.2 * rnd(i))); // prettier-ignore
      }
    }
    // ---- short ones that stand up on it: in front of him, behind him
    const m = Math.round((b - a) * 40 * thick);
    for (let k = 0; k < m; k++) {
      i++;
      const x = a + ((k + rnd(i)) / m) * (b - a),
        y = heightOn(path, x);
      if (!solid(x, y) || !open(x, y)) continue;
      const near = k % 3 === 0,
        z = near ? 0.75 + 0.45 * rnd(i + 1) : -0.7 - 2.1 * rnd(i + 1),
        l = (near ? 0.09 : 0.13) + 0.13 * rnd(i + 2),
        d = Math.max(0, z - front + R),
        yy = y - (d ? R - Math.sqrt(Math.max(0, R * R - d * d)) : 0) - 0.02,
        to = 0.09 * (rnd(i + 3) - 0.4) + 0.08 * bumps(x * 0.8, 2, z),
        c = dye(o.paint, x, y, z, 1, 0.95),
        e = dye(o.paint, x, y, z, 1, 1.18);
      into(x).add([x, yy, z, x + to * 0.4, yy + l * 0.65, z + 0.02, x + to * 1.4, yy + l, z + 0.06], N0, N0, 0.012, c, e, 1); // prettier-ignore
    }
    // ---- round its ends, where it falls away
    for (const [side, x0] of [
      [-1, a],
      [1, b],
    ]) {
      const y = heightOn(path, x0);
      if (!solid(x0 - side * 0.3, y) || free(x0 + side * 0.45, y - 0.4) < 0.25 || !open(x0 - side * 0.3, y)) continue;
      const n = Math.round(70 * thick);
      for (let k = 0; k < n; k++) {
        i++;
        const z = -2.9 + 4 * ((k + rnd(i)) / n),
          l = (0.3 + 0.7 * rnd(i + 1) ** 1.5) * long,
          back = 0.15 + 0.3 * rnd(i + 2),
          bend = 0.12 * (rnd(i + 3) - 0.5);
        const p = [
            x0 - side * back, y + 0.02, z,
            x0 - side * 0.03, y + 0.015, z + bend * 0.3,
            x0 + side * (0.06 + 0.05 * rnd(i + 4)), y - 0.2 * l - 0.06, z + bend * 0.6,
            x0 + side * (0.08 + 0.06 * rnd(i + 5)), y - l, z + bend,
          ], // prettier-ignore
          c = dye(o.paint, x0, y, z, 1, 0.92 + 0.15 * rnd(i)),
          e = dye(o.paint, x0, y - 0.3, z, 0.7, 1.1);
        into(x0).add(p, N0, [side, 0.4, 0.3], 0.014 + 0.018 * rnd(i + 6), c, e);
      }
    }
    // ---- down its sides, as far as they stand in the open: so that no edge is cut with a knife
    for (const [side, x0] of [
      [-1, a],
      [1, b],
    ]) {
      const y = heightOn(path, x0),
        n = Math.round(9 * 34 * thick);
      for (let k = 0; k < n; k++) {
        i++;
        const down = 0.15 + 9 * (k / n),
          z = k % 3 ? 1.32 - 0.75 * rnd(i) ** 2 : 1.2 - 3 * rnd(i),
          y0 = y - down;
        if (free(x0 - side * 0.12, y0) > -0.02 || free(x0 + side * 0.3, y0) < 0.12 || free(x0 + side * 0.3, y0 - 0.5) < 0.1) continue; // prettier-ignore
        const l = 0.22 + 0.36 * rnd(i + 1),
          off = 0.03 + 0.11 * rnd(i + 2),
          bend = 0.22 * (rnd(i + 3) - 0.5),
          // (its corner toward us is round)
          r = Math.max(0, z - front + R),
          x = x0 - side * (R - Math.sqrt(Math.max(0, R * R - r * r))) * 0.12;
        into(x0).add([
          x - side * 0.05, y0 + 0.05, z,
          x + side * off * 0.8, y0 - l * 0.35, z + bend * 0.4,
          x + side * off, y0 - l * 0.75, z + bend * 0.8,
          x + side * off * 0.7, y0 - l, z + bend,
        ], [side * 0.8, 0.3, 0.5], [side * 0.6, 0.2, 0.8], 0.009 + 0.012 * rnd(i + 4), dye(o.paint, x0, y0, z, 0, 1), dye(o.paint, x0, y0 - 0.2, z, 0, 1.35), 0.6); // prettier-ignore
      }
    }
    if (i % 5 === 0) await rest();
  }
  await rest();
  // ---- under what hangs over
  for (const b of shell.blocks) {
    if (b.look || b.group || b.id === 'left' || b.id === 'right' || b.y0 < shell.floor + 1) continue;
    const n = Math.round((b.u1 - b.u0) * 66 * thick);
    for (let k = 0; k < n; k++) {
      i++;
      const x = b.u0 + ((k + rnd(i)) / n) * (b.u1 - b.u0),
        z = 1.25 - 2.6 * rnd(i + 1) ** 1.8;
      if (free(x, b.y0 - 0.4) < 0.25 || free(x, b.y0 + 0.4) > -0.05) continue;
      const room = free(x, b.y0 - 1.6) < 0.4 ? 0.3 : 1,
        l = (0.14 + 0.5 * rnd(i + 2) ** 1.7) * room * long,
        w = 0.34 * (rnd(i + 3) - 0.5),
        v = 0.16 * (rnd(i + 5) - 0.5);
      into(x).add([x, b.y0 + 0.25, z, x + w * 0.4 + v, b.y0 - l * 0.35, z + 0.03, x + w + v * 0.6, b.y0 - l * 0.75, z + 0.04, x + w * 1.2 - v * 0.3, b.y0 - l, z + 0.02], N1, N1, 0.009 + 0.013 * rnd(i + 4), dye(o.paint, x, b.y0, z, 0, 0.75), dye(o.paint, x, b.y0 - 0.2, z, 0, 1.1)); // prettier-ignore
    }
  }
  // ---- round what hangs on ropes
  for (const l of shell.ledges) {
    if (l.look || l.group || l.brittle) continue;
    const a = l.path[0],
      b = l.path[l.path.length - 1],
      wide = b[0] - a[0],
      mid = (a[0] + b[0]) / 2;
    if (free(mid, heightOn(l.path, mid) - 0.3) < 0.1) continue;
    // short and curled, all over its round belly, each lying a little over the next
    const deep = Math.min(0.85, 0.24 + wide * 0.16) + 0.12,
      n = Math.round((wide * 150 + 90) * thick);
    for (let k = 0; k < n; k++) {
      i++;
      const low = rnd(i + 1) ** 0.8 * 0.92,
        r = Math.sqrt(1 - low * low),
        // (more of them in front, where one sees them)
        q = k % 4 ? 3.1416 * ((k + rnd(i)) / n) : 6.283 * rnd(i),
        c = Math.cos(q),
        s = Math.sin(q),
        x = mid + c * r * (wide / 2 + 0.1),
        z = 1.18 * s * r,
        y = heightOn(l.path, x) - 0.03 - low * deep,
        d = 0.13 + 0.15 * rnd(i + 3),
        side = 0.24 * (rnd(i + 4) - 0.5) + 0.12 * bumps(x * 1.4, y * 1.4, 3),
        up = low < 0.12;
      if (free(x + c * 0.2, y) < 0.05) continue;
      into(x).add([
        x - side * 0.2, y + 0.04, z,
        x + side * 0.4 + c * 0.05, y - d * 0.3, z + 0.07 * s,
        x + side + c * 0.05, y - d * 0.75, z * 0.985 + 0.06 * s,
        x + side * 1.2 + c * 0.03, y - d, z * 0.97 + 0.08 * s,
      ], [c * r, 0.5 - low, s * r + 0.2], [c * r, 0.4 - low, s * r + 0.3], 0.008 + 0.012 * rnd(i + 2), dye(o.dish, x, y, z, up ? 1 : 0, 0.78), dye(o.dish, x, y, z, up ? 1 : 0, 1.12 + 0.2 * rnd(i + 6)), 0.6); // prettier-ignore
    }
  }
  for (const H of cells.values()) {
    H.mesh(root, fur);
    await rest();
  }
}
