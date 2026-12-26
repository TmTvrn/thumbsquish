/** The one with the eye, very far off: it looks over a hill while he looks away, and ducks when he turns to it. It looks lonely rather than hungry: its lid hangs, and when it has been seen it waits a while before it dares again. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { bumps, melt, net, skinned, step } from '../worlds/field';
import { colours, lay } from '../worlds/shapes';
import { skin } from '../worlds/skin';
import { eye } from './eye';
import { once, put } from './wool';

const [MAUVE, RUST] = colours('#7d5550', '#a86f58');
const shape = () =>
  once('lonely', () => {
    const f = (x, y, z) => {
      let d = (Math.hypot(x / 3.5, (y + 3.4) / 2.9, z / 2.2) - 1) * 2.2 - 0.25 * bumps(x * 0.8, y * 0.8, z * 0.8);
      // the stalk its eye sits on, bent like a question
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        d = melt(d, Math.hypot(x + 0.5 - 0.7 * t * t, y + 1.3 - 2.7 * t, z - 0.3 * t) - (0.62 - 0.14 * t), 0.35);
      }
      d = melt(d, Math.hypot(x - 0.2, y - 1.75, z - 0.35) - 1.0, 0.25);
      return Math.max(d - 0.05 * bumps(x * 3, y * 3, z * 3), 0.86 - Math.hypot(x - 0.2, y - 1.8, z - 0.75));
    };
    return skinned(net(f, [-4.2, -5, -2.6], [4.2, 3.2, 2.6], 0.24), f, (x, y, z, nx, ny, nz, o) => {
      lay(o, MAUVE, RUST, step(-0.4, 0.7, ny + 0.5 * bumps(x * 1.5, y * 1.5, z * 1.5)));
      o.mix = 0;
    });
  });
/** e: where, and how high the hill is there that it hides behind, how far off. */
export function lonely(root, e: { u: number; y: number; z?: number }) {
  const g = new Group(),
    cover = once('lonely skin', () => skin({ layer: 'skin', size: 2.4, rough: 0.85, bump: 1 }, { layer: 'skin', size: 2.4, rough: 0.85 }, { local: true })); // prettier-ignore
  put(g, shape(), cover, false);
  const its = eye(g, 0.82, { ring: '#b9853c', lid: '#8d5f54', hem: '#a87362', cover });
  its.g.position.set(0.2, 1.8, 0.75);
  g.position.set(e.u, e.y, e.z ?? -34);
  if (e.z) g.scale.setScalar(0.85);
  root.add(g);
  let up = 1,
    shy = 0;
  return (w: World, f: Frame) => {
    const h = w.hero,
      away = e.u - h.u,
      sees = Math.sign(away) === h.face && Math.abs(away) < 9 && Math.abs(h.vx) < 0.5;
    shy = sees ? 22 : Math.max(0, shy - 1);
    // down in a wink, up again in two goes: first only the lid shows
    const to = sees ? 0 : shy > 8 ? 0.12 : shy ? 0.62 : 1;
    up += (to - up) * (to < up ? 0.6 : 0.22);
    g.position.y = e.y - 4 * (1 - up) + 0.06 * Math.sin(w.t * 0.9);
    g.rotation.z = 0.05 * Math.sin(w.t * 0.5 + e.u);
    its.set(Math.max(-0.8, Math.min(0.8, -away / 14)), -0.45, f.beat % 53 < 3 ? 1 : 0.42, 0.42, 0.12);
  };
}
