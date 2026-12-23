/** The rope lift, in grey blocks: a dish on a rope over two wheels, a stone on the other end. What may be stood on is in level.ts. */
// @ts-nocheck
import { BoxGeometry, CylinderGeometry, Group, TorusGeometry } from 'three/webgpu';
import type { World } from '../../../core/world';
import { DARK, MID, WALK, giant, kit } from '../grey-blocks';
import { greyLight, ground, joinStill, layChunks, ledgeLine } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

export const rope: Place = {
  ...level.level,
  look: greyLight('#bdbdbd'),
  painting: {
    file: '',
    pos: [2.3, 3.7, 20.6],
    to: [2.3, 3.25, 0],
    fov: 28,
    act: 'effort',
    at: [2.95, 0],
    pose(w) {
      w.hero.size = 9;
      w.flags.lift = 1;
      w.groups.lift.dy = level.rises(9.6);
      w.hero.y = w.groups.lift.dy + 0.03;
      layChunks(w, 'rope', [
        [6.3, level.UP + 0.05, 'top'],
        [7.6, level.UP + 0.08, 'top'],
      ]);
    },
  },
  camera: { back: 18.5, up: 2.7, high: 0.4, fov: 27, stop: [-9.4, 13.4, 2.4, 7] },
  async build({ root, rest }) {
    const K = kit(root);
    ground(K, [[-14, 0.1], ...ledgeLine(level, 'rim').slice(0, 2), [1.5, 0.0], [2.08, -0.1]], -7);
    /** what stands up there goes up with the cliff */ const d = level.UP - 2.75;
    ground(K, [[5.02, level.UP - 0.1], ...ledgeLine(level, 'top').slice(1), [18, 2.9 + d]], -7);
    // the floor of the gap, under the dish
    ground(K, [[2.04, level.PIT], ...ledgeLine(level, 'pit').slice(1)], -1.15);
    await rest();
    // a lump of something on two ropes, high up: nothing to stand on
    K.boulder(MID, -5.6, 3.9, -1.0, [1.25, 0.55, 0.8], 11, 0.22);
    for (const x of [-6.4, -4.8])
      K.rope(
        [
          [x, 4.1, -1.0],
          [x + 0.1, 11, -1.5],
        ],
        0.055,
      );
    await rest();
    K.slab(
      0.24,
      [
        [1.6, -3.7],
        [5.6, -3.7],
        [5.6, -7],
        [1.6, -7],
      ],
      1.4,
      -2.4,
      [],
      { sharp: true },
    );
    K.spikes(2.1, 5.0, -3.7, 0, 9, 1.0);
    await rest();
    // two horns of something very big carry the wheels
    K.tube(
      MID,
      [
        [-6.4, -0.6, -2.4],
        [-6.0, 3.6, -2.3],
        [-4.2, 7.0, -2.0],
        [-0.9, 8.2, -1.7],
      ],
      0.55,
      { n: 60 },
    );
    K.tube(
      MID,
      [
        [9.8, 2.2, -2.4],
        [9.6, 5.4, -2.2],
        [7.6, 7.7, -1.9],
        [3.6, 8.2, -1.5],
      ],
      0.5,
      { n: 60 },
    );
    K.boulder(MID, -0.8, 8.2, -1.7, 0.66, 3);
    K.boulder(MID, 3.5, 8.2, -1.5, 0.6, 4);
    K.wheel(-0.75, 7.35, -1.0, 0.66);
    K.wheel(2.85, 7.35, -0.35, 0.66);
    K.rope(
      [
        [-1.42, 7.3, -1],
        [-1.25, 7.8, -1],
        [-0.75, 8.03, -1],
        [1.05, 7.98, -0.7],
        [2.85, 8.03, -0.35],
        [3.34, 7.8, -0.35],
        [3.51, 7.3, -0.35],
      ],
      0.09,
    );
    await rest();
    // the dish and the stone: one goes up, the other comes down
    const lift = new Group(),
      stone = new Group();
    root.add(lift, stone);
    const L = kit(lift),
      S = kit(stone),
      [a, b] = level.LIFT,
      cx = (a + b) / 2,
      r = (b - a) / 2;
    L.add(new CylinderGeometry(r, r * 0.74, 0.3, 48), WALK, cx, -0.16, 0, { s: [1, 1, 0.92] });
    L.add(new TorusGeometry(r * 0.985, 0.085, 12, 52), MID, cx, -0.02, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.92, 1] });
    for (const q of [0.35, 2.8, 4.7])
      L.rope(
        [
          [cx, 3.0, -0.3],
          [cx + r * 0.96 * Math.cos(q), 0.02, r * 0.88 * Math.sin(q)],
        ],
        0.05,
      );
    /** a rope that is paid out: it hangs from its wheel, and is as long as it has to be */ const paid = (
        x,
        z,
        len,
      ) => {
        const g = new Group();
        root.add(g);
        g.position.set(x, 7.35, z);
        kit(g).rope(
          [
            [0, 0, 0],
            [0, -len / 2, 0],
            [0, -len, 0],
          ],
          0.09,
        );
        return (n) => {
          g.scale.y = n / len;
        };
      },
      r1 = paid(cx, -0.33, 4.35),
      r2 = paid(-1.42, -1, 4);
    const sx = -1.42;
    S.add(new CylinderGeometry(1.05, 0.76, 0.24, 44), MID, sx, 0, -1);
    S.boulder(0.42, sx, 0.72, -1, [0.86, 0.72, 0.8], 9, 0.2);
    for (const q of [0.6, 2.7, 4.8])
      S.rope(
        [
          [sx, 2.2, -1],
          [sx + Math.cos(q), 0.1, -1 + 0.95 * Math.sin(q)],
        ],
        0.045,
      );
    await rest();
    // the way on, plants, things behind
    K.slab(
      MID,
      [
        [10.6, 2.7 + d],
        [10.5, 5.0 + d],
        [11.6, 6.8 + d],
        [14.5, 7.2 + d],
        [18, 6 + d],
        [18, 2.4 + d],
      ],
      1.2,
      -3.4,
      [
        [
          [11.5, 2.86 + d],
          [11.4, 4.0 + d],
          [12.3, 4.9 + d],
          [13.3, 4.5 + d],
          [13.5, 3.5 + d],
          [13.3, 2.86 + d],
        ],
      ],
      { bevel: 0.35 },
    );
    K.add(new BoxGeometry(5, 5, 0.3), 0.04, 12.6, 4 + d, -3.2);
    // where he comes in: the other end of the hole in the canyon
    K.slab(
      MID,
      [
        [-9.4, -0.3],
        [-9.2, 1.9],
        [-8.1, 3.0],
        [-6.6, 2.9],
        [-5.8, 1.7],
        [-5.7, -0.3],
      ],
      -0.95,
      -2.2,
      [
        [
          [-8.3, 0.08],
          [-8.3, 1.4],
          [-7.5, 2.2],
          [-6.7, 1.7],
          [-6.5, 0.8],
          [-6.6, 0.08],
        ],
      ],
      { bevel: 0.3 },
    );
    K.add(new BoxGeometry(2.4, 2.5, 0.2), 0.04, -7.5, 1.2, -2.25);
    for (const [x, y, z, h, s] of [
      [-9.6, 0, -1.6, 1.7, 2],
      [-3.9, 0, -1.9, 1.2, 4],
      [8.2, 2.8 + d, -1.7, 1.2, 5],
      [-5.2, 4.35, -1.0, 0.7, 6],
    ])
      K.plant(x, y, z, h, MID, s);
    K.boulder(0.05, -5.2, -1.3, 6, [2, 1.5, 1], 7);
    K.plant(8.6, 0.2, 6.2, 1.6, 0.05, 4);
    await rest();
    K.slab(
      DARK,
      [
        [-24, 9],
        [-14, 5],
        [-8, 2.5],
        [-3, 6],
        [1, 3.6],
        [6, 5.4],
        [10, 3.2],
        [16, 7.6],
        [26, 5],
        [28, -9],
        [-26, -9],
      ],
      -7,
      -9,
    );
    await rest();
    K.slab(
      0.3,
      [
        [-40, 9],
        [-22, 8],
        [-10, 10.6],
        [2, 8.2],
        [14, 10.8],
        [36, 8],
        [36, -9],
        [-40, -9],
      ],
      -18,
      -20,
    );
    giant(K, 19, -1, -34, 1.15, 0.32);
    // the mountain with three stalks, far off, as in the canyon
    K.boulder(0.42, 9.2, 3.6, -15, [3.6, 2.6, 1.6], 6, 0.1);
    for (const [dx, y] of [
      [-1.3, 7.6],
      [0.1, 8.5],
      [1.4, 7.4],
    ]) {
      K.tube(
        0.42,
        [
          [9.2 + dx * 0.4, 5.4, -15],
          [9.2 + dx * 0.75, 6.4, -15],
          [9.2 + dx, y, -15],
        ],
        0.24,
        { n: 20 },
      );
      K.boulder(0.42, 9.2 + dx, y, -15, 0.52, 2 + dx, 0.08);
    }
    await joinStill(root, rest);
    return {
      update(w: World) {
        const d = w.groups.lift?.dy ?? 0;
        lift.position.y = d;
        stone.position.y = 3.9 - d;
        r1(4.35 - d);
        r2(7.35 - 2.2 - 3.9 + d);
      },
    };
  },
};
