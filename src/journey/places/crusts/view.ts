/** The Domes from inside: each cut open toward us like a nut, its wall wound up leaf upon leaf, dark; and where it has holes the day falls in, and lies on the floor as frost. */
// @ts-nocheck
import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
import { BEAT } from '../../salt/clays';
import { bumps, heaps, melt, net, skinned, step } from '../../worlds/field';
import { colours, lay, over } from '../../worlds/shapes';
import { salts } from '../../worlds/salt';
const { attribute, float, floor, positionWorld, smoothstep, uv, vec3 } = TSL as any;

const [RED, OLDRED, DEEP, FROST, WARM] = colours('#a34832', '#6b2b21', '#331310', '#f3e4d6', '#c96f4a');
interface Hall {
  /** its middle and its floor */ u: number;
  y: number;
  /** how far to each side, up and back */ r: [number, number, number];
  /** holes: right of the middle, over the floor, how big; how far their light falls (0: none) */ holes: number[][];
}
const FRONT = -3.5,
  /** a leaf is round and lies on the next */ scoop = (s) =>
    0.5 + 0.5 * Math.sin(6.283 * s + 0.7 * Math.sin(6.283 * s));
export const HALLS: Hall[] = [
  { u: 14.5, y: -0.7, r: [22, 13.6, 14], holes: [[-9.5, 6.9, 1.7, 1], [1.5, 9.4, 1.15, 0.8], [10.5, 4.4, 0.75, 0], [13.6, 7.4, 1.25, 0.9], [-14.2, 3.6, 0.6, 0]] }, // prettier-ignore
  { u: 48.6, y: -0.7, r: [13, 12.6, 13], holes: [[1.2, 8, 1.9, 1], [-4.6, 6.2, 0.7, 0], [6.6, 5.2, 0.95, 0.7]] }, // prettier-ignore
  { u: 105.4, y: -4.2, r: [11, 12, 12], holes: [[-2.2, 8.6, 1.7, 1], [4.6, 7.4, 1.05, 0.8], [-6.2, 6.6, 0.55, 0]] }, // prettier-ignore
];
/** Eyes, two by two, in holes where no light comes in: x, y, z, how big. */
export const PEEP = [
  [24.75, 3.75, -14.3, 0.34],
  [25.45, 3.85, -14.2, 0.26],
  [43.75, 5.5, -13.9, 0.3],
  [44.35, 5.62, -13.8, 0.22],
];
export function hall({ u, y: y0, r: [rx, ry, rz], holes }: Hall, seed: number) {
  const TH = 0.95,
    small = Math.min(rx, ry, rz),
    at = (x, y, z) => {
      const X = (x - u) / rx,
        Y = (y - y0) / ry,
        Z = (z - FRONT) / rz,
        k = Math.hypot(X, Y, Z) || 1e-6;
      return [k, X / k, Y / k, Z / k];
    },
    // the leaves run round it like the rings of a turban, a little askew
    leaf = (X, Y, Z) => Math.acos(Math.max(-1, Math.min(1, Y * 0.93 + X * 0.3 - Z * 0.12))) * 4.6 + 0.35 * bumps(X * 2.3 + seed, Y * 2, Z * 2.3), // prettier-ignore
    f = (x, y, z) => {
      const [k, X, Y, Z] = at(x, y, z),
        h = scoop(leaf(X, Y, Z)),
        e = (k - 1) * small * 0.92;
      let d = Math.abs(e) - TH - 0.34 * (h - 0.5) * (e < 0 ? 1 : 0.8) - 0.25 * bumps(x * 0.3, y * 0.3, z * 0.3 + seed);
      // holes, wide inside and narrow outside, their lips thick
      for (const [a, b, s, light] of holes) {
        const q = Math.hypot(x - u - a, y - y0 - b) - s - 0.1 * bumps(x, y, seed);
        d = melt(d, (Math.hypot(q - 0.25, e + 0.8) - 0.42) * 0.9, 0.7);
        // where nobody lets the day in it is only a hollow
        d = -melt(-d, Math.max(q, z - FRONT + 2, light ? -9 : e - 0.45), 0.4);
      }
      // the floor behind the way, with what has blown in
      const ground = Math.max(y - (y0 + 0.35 + 0.5 * bumps(x * 0.17, 2, z * 0.2) + 1.3 * step(0.72, 1, k)), e, y0 - 1.4 - y); // prettier-ignore
      d = melt(d, ground * 0.8, 0.8);
      // cut open, and the cut has gone round with time
      return Math.max(-melt(-d, -(z - FRONT - 0.25 * bumps(x * 0.4, y * 0.4, 4)), 1.1), y0 - 1.6 - y) * 0.8;
    },
    n = net(f, [u - rx - 1.8, y0 - 1.7, FRONT - rz - 1.8], [u + rx + 1.8, y0 + ry + 1.8, FRONT + 0.6], rx > 18 ? 0.45 : 0.4), // prettier-ignore
    g = skinned(
      n,
      f,
      (x, y, z, nx, ny, nz, o) => {
        const [k, X, Y, Z] = at(x, y, z),
          s = leaf(X, Y, Z),
          h = scoop(s),
          inside = step(1.02, 0.96, k);
        let blind = 1; // no frost where nothing falls in
        lay(o, OLDRED, RED, step(0, 0.75, h + 0.3 * heaps(x * 0.4, y * 0.4, z * 0.4)));
        // it gets darker upward and backward, where no light finds the way
        over(o, DEEP, inside * (0.06 + 0.24 * step(0.2, 0.95, Y) + 0.1 * step(0.4, 0.9, -Z)));
        for (const [a, b, q, light] of holes) {
          const w = Math.hypot(x - u - a, y - y0 - b) / q;
          if (!light) {
            over(o, DEEP, 0.95 * step(1.25, 0.9, w));
            blind = Math.min(blind, step(1.1, 1.8, w));
            continue;
          }
          over(o, WARM, 0.75 * step(2.6, 1, w) * inside);
          over(o, FROST, 0.8 * step(1.75, 1.1, w) * step(0.35, -0.6, (y - y0 - b) / q)); // it lies on the lower lip
        }
        const cut = step(FRONT - 0.5, FRONT - 0.1, z) * step(0.4, 0.9, nz);
        over(o, WARM, 0.35 * cut);
        over(o, FROST, 0.9 * step(0.62, 0.98, ny + 0.2 * bumps(x * 0.5, y, z * 0.5)) * (1 - 0.35 * inside) * blind);
        o.mix = s;
      },
      0.75,
    ),
    m = new Mesh(g, salts('redFar'));
  return m;
}
/** The day, where it falls in: a slanting board of light from each hole to the floor, and the dust in it stands and jumps. */
export function shafts(all: Hall[]) {
  const P = [],
    T = [],
    S = [],
    I = [];
  for (const { u, y, holes } of all)
    for (const [a, b, s, power] of holes) {
      if (!power) continue;
      const x0 = u + a,
        y1 = y + b,
        fall = b + 0.4,
        dx = fall * 0.42,
        n = P.length / 3;
      for (const [x, yy, wide, v] of [
        [x0, y1 + 0.2, s * 1.02, 1],
        [x0 + dx, y1 - fall, s * 1.75, 0],
      ])
        for (const k of [-1, 1]) {
          P.push(x + k * wide, yy, FRONT - 1 - 6 * v);
          T.push((k + 1) / 2, v);
          S.push(power);
        }
      I.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(T), 2));
  g.setAttribute('much', new BufferAttribute(new Float32Array(S), 1));
  g.setIndex(I);
  g.computeBoundingSphere();
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending, side: 2 }), // prettier-ignore
    x = uv().x.sub(0.5).mul(2).abs(),
    v = uv().y,
    step3 = floor(BEAT.div(3)),
    streak = softNoise(vec3(uv().x.mul(5), v.mul(0.4), 2))
      .mul(0.3)
      .add(0.85),
    dust = smoothstep(0.6, 0.8, softNoise(positionWorld.mul(3.1).add(vec3(step3.mul(0.02), step3.mul(-0.05), 0))));
  m.colorNode = rgb('#ffe3c2');
  m.opacityNode = smoothstep(1, 0.25, x)
    .mul(streak)
    .mul(v.mul(0.75).add(0.25))
    .mul(smoothstep(0, 0.12, v))
    .mul(dust.mul(0.8).add(1))
    .mul(attribute('much', 'float'))
    .mul(float(0.34));
  const q = new Mesh(g, m);
  q.renderOrder = 53;
  return q;
}
