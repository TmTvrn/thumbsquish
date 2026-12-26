/** A heap of loose wool, whiter than anything it lies on: one soft mass of puffs that have run into each other, with short curls of it lying all over, and a few that stand off against the light. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { bumps, melt, net, skinned, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { combed } from './combed';
import { Hairs } from './hang';
import { fleece, once, put, rnd } from './wool';

const [LIGHT, DUSK, HEART] = colours('#fdf1dc', '#ecd3b4', '#dcb294');
/** Three heaps, by how wide they are; stretched a little to fit. */
const SIZES = [1.8, 2.6, 3.4];
const shape = (k: number) =>
  once(`heap${k}`, () => {
    const w = SIZES[k],
      n = 5 + 3 * k,
      puffs = Array.from({ length: n }, (_, i) => {
        const a = (i + 0.5) / n - 0.5,
          high = 1 - (2 * a) ** 2,
          r = 0.3 + 0.2 * high + 0.08 * rnd(i + k * 7);
        // (in front of him they stay low)
        const back = i % 2;
        return [a * (w - 0.5), back ? 0.12 + 0.42 * high * (0.6 + 0.6 * rnd(i + 3)) : 0.1 + 0.1 * high, back ? -0.45 - 0.3 * rnd(i) : 0.3, back ? r * 1.15 : r * 0.9]; // prettier-ignore
      }),
      f = (x, y, z) => {
        let d = 9;
        for (const [a, b, c, r] of puffs) d = melt(d, Math.hypot(x - a, (y - b) * 1.05, z - c) - r, 0.36);
        return d - 0.09 * bumps(x * 2.6, y * 2.6, z * 2.6) - 0.05 * bumps(x * 6, y * 6, z * 6);
      },
      g = skinned(net(f, [-w / 2 - 0.5, -0.2, -1.5], [w / 2 + 0.5, 1.5, 1.1], 0.105), f, (x, y, z, nx, ny, nz, o) => {
        lay(o, DUSK, LIGHT, step(-0.6, 0.55, ny + 0.3 * bumps(x * 3, y * 3, z * 3)));
        over(o, HEART, 0.4 * step(0.25, -0.05, y));
        o.mix = 0;
      }, 0.75), // prettier-ignore
      H = new Hairs(),
      P = g.attributes.position,
      N = g.attributes.normal;
    for (let i = 0; i < 1000 + 420 * k; i++) {
      const at = Math.floor(rnd(i * 3 + k) * P.count),
        [x, y, z] = [P.getX(at), P.getY(at), P.getZ(at)],
        [nx, ny, nz] = [N.getX(at), N.getY(at), N.getZ(at)];
      if (ny < -0.3 || nz < -0.6) continue;
      const loose = i % 5 === 0,
        a = 6.283 * rnd(i + 1),
        curl = (rnd(i + 2) - 0.5) * 5,
        l = loose ? 0.14 + 0.16 * rnd(i + 4) : 0.13 + 0.17 * rnd(i + 4);
      // two ways across it
      let ux = nz + 0.01,
        uz = -nx;
      const q = Math.hypot(ux, uz);
      ux /= q;
      uz /= q;
      const vx = ny * uz,
        vy = nz * ux - nx * uz,
        vz = -ny * ux,
        p = [];
      for (let j = 0; j < 4; j++) {
        const t = j / 3,
          b = a + curl * t,
          c = Math.cos(b) * l * t,
          s = Math.sin(b) * l * t,
          up = loose ? 0.9 * l * t : 0.01 + 0.42 * l * t - (c * c + s * s) * 0.5;
        p.push(x + ux * c + vx * s + nx * up, y + vy * s + ny * up, z + uz * c + vz * s + nz * up);
      }
      const n0 = [nx, ny, nz];
      H.add(p, n0, n0, loose ? 0.007 : 0.014, [0.76, 0.63, 0.5], [1, 0.93, 0.82], 0.8);
    }
    return { g, h: H.mesh({ add() {} }, null).geometry };
  });
export function heapOfWool(root: Group, u: number, y: number, w: number) {
  const k = w < 2.2 ? 0 : w < 3 ? 1 : 2,
    { g, h } = shape(k),
    m = new Group();
  put(
    m,
    g,
    once('heapcover', () => combed({ local: true, size: 0.5, long: 0.6, deep: 0.5, power: 0.4 })),
  );
  put(m, h, fleece('#ffffff', 0.55), false);
  m.position.set(u, y, 0);
  m.scale.x = (w / SIZES[k]) * (Math.round(u) % 2 ? 1 : -1);
  root.add(m);
  return m;
}
