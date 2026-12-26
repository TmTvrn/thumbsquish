/** A heap of loose wool, whiter than anything it lies on: one soft mass of puffs that have run into each other, combed round and round, with long hairs that come loose from it and stand against the light. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { bumps, melt, net, skinned, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { combed } from './combed';
import { Hairs } from './hang';
import { fleece, once, put, rnd } from './wool';

const [LIGHT, DUSK, HEART] = colours('#f7e8d0', '#dcc2a4', '#c09a82');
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
        return [a * (w - 0.5), back ? 0.12 + 0.42 * high * (0.6 + 0.6 * rnd(i + 3)) : 0.05, back ? -0.45 - 0.3 * rnd(i) : 0.42, back ? r * 1.15 : r * 0.72]; // prettier-ignore
      }),
      f = (x, y, z) => {
        let d = 9;
        for (const [a, b, c, r] of puffs) d = melt(d, Math.hypot(x - a, (y - b) * 1.05, z - c) - r, 0.28);
        // it is wound: furrows that run round each puff
        return d - 0.022 * Math.sin(8 * (y + 0.5 * bumps(x * 1.6, y * 1.6, z * 1.6)) + 3 * x) - 0.04 * bumps(x * 3, y * 3, z * 3); // prettier-ignore
      },
      g = skinned(net(f, [-w / 2 - 0.5, -0.2, -1.5], [w / 2 + 0.5, 1.5, 1.1], 0.105), f, (x, y, z, nx, ny, nz, o) => {
        lay(o, DUSK, LIGHT, step(-0.6, 0.55, ny + 0.3 * bumps(x * 3, y * 3, z * 3)));
        over(o, HEART, 0.4 * step(0.25, -0.05, y));
        o.mix = 0;
      }, 0.75), // prettier-ignore
      H = new Hairs(),
      P = g.attributes.position,
      N = g.attributes.normal;
    for (let i = 0; i < 420 + 170 * k; i++) {
      const at = Math.floor(rnd(i * 3 + k) * P.count),
        [x, y, z] = [P.getX(at), P.getY(at), P.getZ(at)],
        [nx, ny, nz] = [N.getX(at), N.getY(at), N.getZ(at)];
      if (ny < -0.3 || nz < -0.6) continue;
      const loose = i % 4 === 0,
        a = 6.283 * rnd(i + 1),
        curl = (rnd(i + 2) - 0.5) * 5,
        l = loose ? 0.16 + 0.26 * rnd(i + 4) : 0.3 + 0.35 * rnd(i + 4);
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
      for (let j = 0; j < 5; j++) {
        const t = j / 4,
          b = a + curl * t,
          c = Math.cos(b) * l * t,
          s = Math.sin(b) * l * t,
          up = loose ? 0.02 + 0.8 * l * t : 0.015 + 0.05 * Math.sin(t * 3.1) - (c * c + s * s) * 0.5;
        p.push(x + ux * c + vx * s + nx * up, y + vy * s + ny * up, z + uz * c + vz * s + nz * up);
      }
      const n0 = [nx, ny, nz];
      H.add(p, n0, n0, loose ? 0.0065 : 0.011, [0.74, 0.64, 0.53], [0.98, 0.9, 0.78], 0.8);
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
    once('heapcover', () => combed({ local: true, size: 0.55, long: 0.25, deep: 1.6, power: 0.4 })),
  );
  put(m, h, fleece('#ffffff', 0.55), false);
  m.position.set(u, y, 0);
  m.scale.x = (w / SIZES[k]) * (Math.round(u) % 2 ? 1 : -1);
  root.add(m);
  return m;
}
