/** Drawn in grey from its rules, until its scenery is made: and the pearl, round, and the shells that look. */
// @ts-nocheck
import { Group, SphereGeometry } from 'three/webgpu';
import { DARK, kit } from '../grey-blocks';
import { greySalt } from '../../salt/grey';
import { level, LOW, PEARL, PEEPERS, WINDS } from './level';

const SHELL = '#cfc6cf';
export const shells = greySalt(
  level,
  { hour: 'late', sky: 'noon', camera: { back: 21.5, stop: [-10, 125, -5.6, 9] } },
  WINDS,
  (K, root) => {
    const r = PEARL.size / 2,
      ball = K.add(new SphereGeometry(r * 1.06, 40, 28), '#f3eef4', PEARL.u0 + r, LOW + r, 0);
    for (const [i, a] of [0.4, 2.2, 4.4].entries())
      ball.add(kit(new Group()).boulder(DARK, Math.cos(a) * r, Math.sin(a) * r, r * 0.45, [0.09, 0.09, 0.05], i));
    // two halves and an eye between them, behind the way
    const lids = PEEPERS.map(([u, y], k) => {
      const g = new Group(),
        top = new Group(),
        s = 0.8 + 0.25 * (k % 3);
      g.position.set(u, y + 0.1, -1.25);
      g.scale.setScalar(s);
      kit(g).boulder(SHELL, 0, 0.1, 0, [0.8, 0.28, 0.6], k, 0.06);
      kit(g).eye(0, 0.42, 0.15, 0.27, [0, 0.1, 1], 0);
      kit(top).boulder(SHELL, 0, 0.25, 0, [0.84, 0.36, 0.64], k + 3, 0.06);
      top.position.y = 0.2;
      g.add(top);
      root.add(g);
      return top;
    });
    return (w) => {
      const G = w.groups.sh_pearl;
      ball.position.set(PEARL.u0 + r + G.du, LOW + r + G.dy, 0);
      ball.rotation.z = -G.du / r;
      lids.forEach((top, k) => {
        const open = w.flags[`sh_peep${k}`] ?? 0;
        top.position.y = 0.2 + 0.42 * open;
        top.rotation.x = -0.5 * open;
      });
    };
  },
);
