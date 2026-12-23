/** Under the big ones' feet, in grey blocks. What may be stood on is in level.ts. */
// @ts-nocheck
import { BoxGeometry, CylinderGeometry, Group, TorusGeometry } from 'three/webgpu';
import type { World } from '../../../core/world';
import { FAR, MID, WALK, giant, kit } from '../grey-blocks';
import { greyLight, ground, joinStill, ledgeLine } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

export const feet: Place = {
  ...level.level,
  look: greyLight('#c2c2c2'),
  painting: {
    file: '',
    pos: [6.1, 2.6, 20.6],
    to: [6.1, 3.5, 0],
    fov: 29,
    act: 'run',
    at: [5.4, 0],
    pose(w) {
      w.t = 3.75;
    },
  },
  camera: { back: 18.5, up: 2.8, high: -0.9, fov: 28, stop: [-9.4, 18.2, 2.6, 6] },
  async build({ root, rest }) {
    const K = kit(root),
      dents = level.FEET.map((F) => F.u);
    ground(K, [[-14, 0.05], ...ledgeLine(level, 'flat'), [26, 0.05]], -7); // where they always tread, the ground is worn into a print
    for (const F of level.FEET) {
      K.add(new TorusGeometry(F.half * 1.06, 0.1, 10, 60), WALK, F.u, 0.0, 0.1, {
        r: [Math.PI / 2, 0, 0],
        s: [1, 0.86, 0.7],
      });
      K.add(new CylinderGeometry(F.half, F.half, 0.02, 48), 0.46, F.u, 0.0, 0.1, { s: [1, 1, 0.86], cast: false });
    }
    const F = level.FEET.map((q, i) => {
      const g = new Group(),
        G = kit(g),
        s = q.half / 1.5,
        z = -0.1;
      root.add(g);
      g.position.x = q.u;
      G.add(new CylinderGeometry(1.5 * s, 1.62 * s, 0.3, 48), FAR, 0, 0.17, z, { s: [1, 1, 0.9] });
      G.boulder(FAR, 0, 0.8, z - 0.05, [1.72 * s, 0.85, 1.45], 3 + i, 0.05);
      for (const [dx, r] of [
        [-1.05, 0.46],
        [-0.1, 0.56],
        [0.95, 0.5],
      ])
        G.boulder(FAR, dx * s, 0.44, z + 1.12, [r * s, 0.42, 0.42], 4 + r, 0.05);
      G.tube(
        FAR,
        [
          [0, 0.8, z - 0.2],
          [0.15, 3.4, z - 0.5],
          [-0.25, 7, z - 0.9],
          [0.5, 15, z - 1.6],
        ],
        1.2 * s,
        { n: 40 },
      );
      for (const y of [1.9, 2.7])
        G.add(new TorusGeometry(1.18 * s, 0.14, 10, 44), MID, 0.08, y, z - 0.35, { r: [Math.PI / 2 + 0.1, 0, 0] });
      return g;
    });
    await rest();
    // the rest of the herd, going the same way, up to the sky
    for (const [x, z, s, up] of [
      [-9.5, -9, 1.5, 0],
      [-2.5, -13, 1.7, 2.2],
      [12.5, -10, 1.5, 1.2],
      [20, -15, 1.9, 0],
    ]) {
      K.tube(
        0.3,
        [
          [x, 0.6 + up, z],
          [x + 0.3, 5 * s + up, z - 0.4],
          [x - 0.4, 22, z - 1],
        ],
        1.15 * s,
        { n: 30 },
      );
      K.boulder(0.3, x + 0.3 * s, 0.55 * s + up, z + 0.6, [1.7 * s, 0.7 * s, 1.35 * s], 3, 0.07);
    }
    giant(K, -22, -1, -52, 1.7, 0.42);
    giant(K, 8, -1, -64, 1.9, 0.44);
    giant(K, 40, -1, -58, 1.6, 0.42);
    await rest();
    // the crack he is making for
    K.slab(
      MID,
      [
        [14.9, -0.2],
        [15.2, 3],
        [16.3, 6.2],
        [19, 8.4],
        [28, 9],
        [28, -1],
      ],
      1.3,
      -3.6,
      [
        [
          [16.1, 0.03],
          [16.15, 1.7],
          [16.8, 3.4],
          [17.5, 2.2],
          [17.8, 0.05],
        ],
      ],
      { bevel: 0.3 },
    );
    K.add(new BoxGeometry(4.5, 5, 0.3), 0.04, 17, 2, -3.3);
    for (const [x, y, z, h, s] of [
      [-7.4, 0, -1.8, 1.6, 2],
      [-1.6, 0, -2.0, 1.0, 5],
      [5.7, 0.05, -2.0, 1.1, 3],
      [11.4, 0, -2.2, 0.8, 4],
    ])
      K.plant(x, y, z, h, MID, s);
    K.boulder(0.05, 0.2, -1.5, 6, [2.1, 1.3, 1], 5);
    K.plant(12.6, -0.9, 6.3, 1.7, 0.05, 2);
    await rest();
    K.slab(
      0.4,
      [
        [-60, 1],
        [-34, 5],
        [-12, 2.4],
        [8, 6],
        [30, 2.2],
        [60, 5],
        [60, -6],
        [-60, -6],
      ],
      -40,
      -43,
    );
    await joinStill(root, rest);
    return {
      update(w: World) {
        F.forEach((g, i) => {
          const y = level.soleY(w, i),
            p = level.step(w, i),
            wob = p > 1.0 && p < 1.5 ? 0.05 * Math.sin(p * 60) : 0;
          g.position.set(level.FEET[i].u + wob, y, 0);
          g.rotation.z = 0.05 * Math.min(1, y / 3);
          g.scale.y = p > 1.6 && p < 1.95 ? 1 - 0.12 * Math.sin(((p - 1.6) / 0.35) * Math.PI) : 1;
        });
      },
    };
  },
};
