/**
 * Copper that grew here as coral grows elsewhere: fans of fat fingers, shelves one over the other, bundles of pipes with open mouths. Turquoise all over, bare and warm at their tips, where they still grow.
 * coral(kind, seed): a shape about 6 high that stands at 0, 0. Six of them are made, and stand about in all sizes (grove()).
 */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { dice, join } from '../sculpt';
import { bumps, heaps, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { MINE, verdigris } from './clay';
import { cord, sheet } from './land';

const [TEAL, DEEP, WARM, NIGHT] = colours('#7fb3a3', '#3d6b64', '#c4703f', '#2c1a1c');
/** bare: 0..1, how much copper shows */
const grown = (bareAt: (y: number, x: number) => number) => (o, x, y, z, c, up) => {
  verdigris(o, x * 0.6, y * 0.6, z * 0.6, bareAt(y, x) + 0.12 * c, 0.15);
  over(o, DEEP, 0.35 * step(0.1, -0.8, c));
  over(o, NIGHT, 0.45 * step(0, -0.9, up));
};
type Kind = 'fan' | 'shelves' | 'pipes';
const kept = new Map();
export function coral(kind: Kind, seed: number) {
  const key = kind + seed;
  if (kept.has(key)) return kept.get(key);
  const d = dice(seed * 31 + 5),
    list = [];
  if (kind === 'fan') {
    const grow = (x, y, z, a, r, long, left) => {
      const P = [[x, y, z, r * 1.15]],
        bow = (d() - 0.5) * 0.7,
        n = 3;
      let X = x,
        Y = y,
        Z = z,
        A = a;
      for (let i = 1; i <= n; i++) {
        A += bow / n - A * 0.12;
        X += (Math.sin(A) * long) / n;
        Y += (Math.cos(A) * long) / n;
        Z += (d() - 0.5) * 0.25;
        P.push([X, Y, Z, r * (1 - 0.07 * i)]);
      }
      if (!left) {
        // a fat round tip
        P.push([X + Math.sin(A) * r * 0.9, Y + Math.cos(A) * r * 0.9, Z, r * 1.3]);
        P.push([X + Math.sin(A) * r * 2, Y + Math.cos(A) * r * 2, Z, r * 1.05]);
      }
      const top = Y;
      list.push(cord(P, { sides: left > 1 ? 12 : 10, every: left ? 0.22 : 0.13, grooves: 4, deep: 0.06, blunt: !!left, tip: !left, paint: grown((y) => (left ? 0.05 : step(top - 0.5, top + 0.4, y) * 0.9)) })); // prettier-ignore
      if (!left) return;
      const k = left > 2 ? 3 : 2 + (d() > 0.72 ? 1 : 0);
      for (let i = 0; i < k; i++) grow(X - Math.sin(A) * r * 0.6, Y - Math.cos(A) * r * 0.6, Z, A + ((i - (k - 1) / 2) * (0.85 + 0.3 * d())) , r * 0.79, long * (0.74 + 0.25 * d()), left - 1); // prettier-ignore
    };
    grow(0, -0.4, 0, 0.1 * (d() - 0.5), 0.42, 2, 3);
  } else if (kind === 'shelves') {
    const H = 5.9,
      stem = (y) => 0.5 * Math.sin(y * 0.9 + seed);
    list.push(cord([-0.6, 1, 2.6, 4.2, H].map((y, i) => [stem(y), y, 0, 0.62 - 0.08 * i]), { sides: 12, every: 0.25, tip: true, paint: grown(() => 0.1) })); // prettier-ignore
    for (let y = 0.9, k = 0; y < H; y += 0.75 + 0.45 * d(), k++) {
      // a shelf: a wide shallow bowl with a wavy, thick, warm rim, out to one side
      const R = (1.9 - 0.2 * y) * (0.8 + 0.5 * d()),
        side = k % 2 ? 1 : -1,
        X = stem(y) + side * R * 0.45,
        P = [],
        C = [],
        N = 22,
        o = { r: 0, g: 0, b: 0, mix: 0 },
        // over the top from the middle to the rim, round it, and back under
        line = [[0, 0.02], [0.45, 0.06], [0.8, 0.2], [0.95, 0.34], [1.05, 0.33], [1.09, 0.2], [1.0, 0.04], [0.75, -0.14], [0.42, -0.36], [0.16, -0.75]]; // prettier-ignore
      for (const [q, h] of line)
        for (let j = 0; j < N; j++) {
          const a = (j / N) * Math.PI * 2,
            w = 1 + 0.16 * Math.sin(a * 3 + k * 2) + 0.08 * Math.sin(a * 7 + k),
            x = X + Math.cos(a) * R * q * w,
            z = 0.25 + Math.sin(a) * R * 0.8 * q * w,
            yy = y + h * R * 0.62 + 0.07 * Math.sin(a * 5 + k) * q - 0.2 * Math.sin(a) * R * q;
          P.push(x, yy, z);
          const under = line.findIndex((l) => l[0] === q && l[1] === h) > 6;
          verdigris(o, x * 0.6, yy * 0.6, z * 0.6, step(0.86, 1.02, q) * 0.95, 0.15);
          if (under) over(o, NIGHT, 0.3 + 0.25 * step(1, 0.4, q));
          C.push(o.r, o.g, o.b, o.mix);
        }
      list.push(sheet(P, C, line.length, N, true));
    }
  } else {
    const n = 6 + Math.floor(d() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + d(),
        s = 0.35 + 0.5 * d(),
        h = 2 + 3.8 * (1 - i / n) * (0.7 + 0.5 * d()),
        r = 0.27 + 0.16 * d(),
        x = Math.cos(a) * s,
        z = Math.sin(a) * s * 0.7,
        L = (d() - 0.5) * 0.9 + x * 0.7;
      // (the mouths look a little our way)
      // a mouth: it goes out wide, over its lip and back in
      list.push(cord([[x, -0.5, z, r], [x + L * 0.2, h * 0.35, z, r * 0.92], [x + L * 0.6, h * 0.72, z, r], [x + L * 0.95, h * 0.95, z, r * 1.35], [x + L, h, z + 0.02, r * 1.5], [x + L * 1.01, h + 0.07, z + 0.03, r * 1.3], [x + L * 1.01, h + 0.02, z + 0.04, r * 0.9], [x + L * 0.98, h - 0.3, z + 0.02, r * 0.7]], { sides: 12, every: 0.17, grooves: 6, deep: 0.05, turn: 0.1, blunt: true, paint: grown((y) => step(h - 0.45, h, y) * 0.9) })); // prettier-ignore
    }
  }
  const g = join(list.map((q) => (q.deleteAttribute('grain'), q)));
  kept.set(key, g);
  return g;
}
const KINDS: [Kind, number][] = [['fan', 1], ['shelves', 2], ['pipes', 3], ['fan', 4], ['pipes', 5], ['shelves', 6]]; // prettier-ignore
/** at: [which, x, y, z, how big, turned] */
export function grove(root: Group, at: number[][]) {
  for (const [k, x, y, z, s, turn = 0] of at) {
    const m = new Mesh(coral(...KINDS[k % 6]), MINE.copper());
    m.position.set(x, y, z);
    m.scale.set(s, s, s);
    m.rotation.set(0, turn, 0);
    m.castShadow = z > -7;
    m.receiveShadow = true;
    root.add(m);
  }
}
