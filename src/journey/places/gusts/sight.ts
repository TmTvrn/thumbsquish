/** What one sees in the Breathing Hills and nowhere else: half the hills on the horizon are asleep. They rise and sink, each in its own time, and blow a tuft of wool into the sky. One of them only pretends. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { combed, dyed, lock } from '../../felt/combed';
import { eye } from '../../felt/eye';
import type { Sight } from '../../felt/scene';
import { fleece, once, put, tuft, WOOL } from '../../felt/wool';
import { bumps, melt, net, skinned, step } from '../../worlds/field';
import { colours, lay, over } from '../../worlds/shapes';

const [PLUM, LEATHER, BLUSH, DARK] = colours('#7a5560', '#a87a78', '#d8a492', '#2b1418');
const ball = (x, y, z, a, b, c) => (Math.hypot(x / a, y / b, z / c) - 1) * Math.min(a, b, c);
/** Its back is a hill, its nose points to the right, its paws are under its chin. */
const shape = () =>
  once('horizon', () => {
    const wool = dyed({ main: '#8a9db2', deep: '#5f7087', pale: '#ead8bc', dusk: '#b59f88', top: '#eedcc0', third: '#d8a07c', wide: 0.6 }), // prettier-ignore
      nose = (x, y, z) => ball(x - 8.0, y - 0.7, z - 2.2, 1.35, 1.05, 1.2),
      f = (x, y, z) => {
        let d = ball(x + 1.5, y - 0.4, z, 7.2, 5.2, 4.2);
        d = melt(d, ball(x - 4.9, y - 0.9, z - 1.2, 3.4, 3.1, 3.0), 1.4);
        d = melt(d, ball(x - 6.9, y - 0.2, z - 1.9, 1.9, 1.5, 1.7), 0.8);
        d = melt(d, ball(x - 5.4, y + 1.6, z - 3.2, 2.5, 0.8, 1), 0.4);
        d -= 0.4 * (lock(x * 0.6, y * 0.5, z * 0.6) - 0.5) + 0.25 * bumps(x * 0.6, y * 0.6, z * 0.6);
        d = melt(d, nose(x, y, z), 0.2);
        // two holes in it
        for (const s of [-0.1, 0.95]) d = Math.max(d, 0.3 - Math.hypot(x - 8.3 - s * 0.75, (y - 0.7) * 1.2, z - 3.1 + s * 0.9)); // prettier-ignore
        return d;
      };
    return skinned(net(f, [-9.4, -2.6, -3.4], [9.8, 6.4, 4.8], 0.36), f, (x, y, z, nx, ny, nz, o) => {
      wool(x, y, z, nx, ny, nz, o);
      over(o, BLUSH, 0.65 * step(2.1, 0.9, Math.hypot(x - 5.5, y - 1.8, z - 3.9)));
      const n = step(0.2, 0.02, nose(x, y, z));
      if (n > 0) {
        const c = { r: 0, g: 0, b: 0 };
        lay(c, PLUM, LEATHER, step(-0.3, 0.8, ny));
        over(o, [c.r, c.g, c.b], n);
        over(o, DARK, 0.9 * step(0.42, 0.28, Math.min(Math.hypot(x - 8.22, (y - 0.7) * 1.2, z - 3.0), Math.hypot(x - 9.0, (y - 0.7) * 1.2, z - 2.25)))); // prettier-ignore
      }
      o.mix = 0.12 + 0.7 * step(1.2, -2, y);
    }, 0.8); // prettier-ignore
  });
/** x, how far behind, how big, which way it lies, when it breathes */
const WHO = [
  [3, -25, 0.95, 1, 0],
  [27, -31, 1.25, -1, 0.35],
  [58, -24, 0.8, 1, 0.7],
  [84, -33, 1.3, 1, 0.2],
  [112, -25, 1.0, -1, 0.55],
  [136, -32, 1.2, 1, 0.9],
];
export async function sight({ root, way, hour, rest }: Sight) {
  const cover = combed({ local: true, size: 1.7, long: 1.2, mist: hour.mist, power: 0.35 }),
    all = WHO.map(([x, z, s, side, at], i) => {
      const g = new Group(),
        y = 1.4 + 0.62 * way(x) - 0.03 * z;
      put(g, shape(), cover, false);
      g.position.set(x, y, z);
      g.rotation.y = -0.28 * side;
      root.add(g);
      const its = eye(g, 0.98, { ring: '#8f9fae', lid: '#d6bfa8', hem: '#c98a7c', cover: once('lidcover', () => combed({ local: true, size: 0.5 })) }), // prettier-ignore
        puff = put(root, tuft('mid'), fleece(WOOL), false);
      its.g.position.set(5.6, 2.0, 3.85);
      its.g.rotation.y = 0.2;
      return { g, its, puff, x, y, z, s, side, at, i };
    });
  await rest();
  let beat = -1,
    peeks = 0;
  return (w: World, f: Frame) => {
    if (f.beat === beat) return;
    beat = f.beat;
    const h = w.hero;
    for (const q of all) {
      const near = Math.abs(h.u - q.x) < 34;
      q.g.visible = q.puff.visible = near;
      if (!near) continue;
      // in: slow, up, held. out: down all at once, and flat
      const t = (w.t / 6.4 + q.at) % 1,
        up = t < 0.55 ? Math.sin((t / 0.55) * 1.571) ** 1.4 : t < 0.66 ? 1 : Math.max(0, 1 - (t - 0.66) / 0.2),
        flat = t > 0.8 && t < 0.92 ? 0.02 : 0;
      q.g.scale.set(q.side * q.s * (1 - 0.018 * up + flat), q.s * (0.97 + 0.085 * up - flat), q.s * (1 + 0.02 * up));
      // what it blew out goes up, rocking, and is gone
      const k = (t - 0.68 + 1) % 1,
        n = q.s * (0.55 + 0.9 * k) * Math.min(1, k * 14) * Math.min(1, (0.8 - k) * 4);
      q.puff.visible = n > 0.02;
      q.puff.scale.setScalar(Math.max(0.01, n));
      q.puff.position.set(q.x + q.side * q.s * (9.2 + 7 * k), q.y + q.s * (0.9 + 5.5 * k ** 1.4 + 0.3 * Math.sin(k * 16)), q.z + 4); // prettier-ignore
      q.puff.rotation.z = Math.floor(f.beat / 3) * 0.3;
      // the third only pretends: it looks when he has gone past, and not when he looks
      const looks = q.i === 2 && h.u > q.x - 3 && h.u < q.x + 17 && h.face > 0;
      if (q.i === 2) peeks = Math.max(0, Math.min(9, peeks + (looks ? 0.5 : -3)));
      q.its.set(0.6, 0.1, q.i === 2 ? 1 - 0.07 * Math.floor(peeks) : 1, 0.4);
      q.its.g.rotation.z = 0.08 * up;
    }
  };
}
