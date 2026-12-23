/** Up the side of a sleeping big one, in grey blocks. What may be stood on is in level.ts. */
// @ts-nocheck
import { BoxGeometry, CylinderGeometry, SphereGeometry } from 'three/webgpu';
import type { World } from '../../../core/world';
import { mindOf } from '../../../rules/mind';
import { MID, WALK, kit } from '../grey-blocks';
import { greyLight, joinStill, ledgeLine } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

export const climb: Place = {
  ...level.level,
  look: greyLight('#b4b4b4'),
  painting: { file: '', pos: [1.6, 0.8, 21], to: [2.7, 7.9, 0], fov: 46, act: 'wonder', at: [0.2, 0] },
  camera: { back: 17.5, up: 3.5, high: -2.9, fov: 28, stop: [-7, 12, 3.4, 13] },
  async build({ root, rest }) {
    const K = kit(root);
    await rest();
    K.slab(
      WALK,
      [
        [-30, 0],
        [-9, 0.02],
        [0, 0],
        [7.2, 0],
        [34, 0.1],
        [34, -5],
        [-30, -5],
      ],
      1.7,
      -16,
      [],
      { sharp: true },
    );
    await rest();
    // the sleeper: one of his own shape, a hundred times over. The terraces are the folds of its belly
    const B = MID;
    K.boulder(B, 2.4, 1.4, -5.6, [10.2, 4.4, 4.2], 14, 0.05);
    K.boulder(B, 2.4, 6.2, -5.2, [8.3, 4.6, 3.7], 12, 0.05);
    K.boulder(B, 2.6, 12.2, -5.0, [6.6, 4.0, 3.3], 16, 0.05);
    for (const k of [-1, 1])
      K.tube(
        B,
        [
          [2.5 + k * 7.0, 9.6, -5.0],
          [2.5 + k * 10.2, 6.0, -4.0],
          // the near one passes behind the mouth he comes out of
          [2.5 + k * 9.2, 2.2, k < 0 ? -4.8 : -2.8],
          [2.5 + k * 7.4, 0.7, k < 0 ? -3.9 : -1.9],
        ],
        1.35,
        { n: 60 },
      );
    for (const k of [-1, 1])
      for (const j of [0, 1, 2])
        K.boulder(B, 2.5 + k * ((k < 0 ? 4 : 6.4) + 0.95 * j), 0.5, -1.4 - 0.15 * j, [0.62, 0.55, 1.0], 3 + j, 0.05);
    for (const [dx, y, r, tilt] of [
      [-4.9, 16.7, 1.5, -0.5],
      [0.1, 18.6, 1.85, 0],
      [4.9, 16.9, 1.5, 0.5],
    ]) {
      const x = 2.5 + dx;
      K.tube(
        B,
        [
          [2.5 + dx * 0.5, 14.6, -5],
          [2.5 + dx * 0.82, 16, -5],
          [x, y, -4.8],
        ],
        0.62,
        { n: 24 },
      );
      K.boulder(B, x, y, -4.6, r, 3 + dx, 0.03);
      K.tube(
        0.1,
        Array.from({ length: 9 }, (_, i) => {
          const a = -1.15 + i * 0.29;
          return [x + Math.sin(a) * r * 1.0, y - r * 0.32 - 0.16 * r * Math.cos(a), -4.6 + Math.cos(a) * r * 0.99];
        }),
        0.1,
        { n: 30 },
      );
    }
    await rest();
    // where he comes in: the other end of the cave, a mound with a dark mouth
    K.slab(
      0.24,
      [
        [-8.3, -0.3],
        [-7.9, 1.7],
        [-6.3, 2.8],
        [-4.6, 2.4],
        [-3.9, 1.1],
        [-3.8, -0.3],
      ],
      -0.95,
      -2.4,
      [
        [
          [-6.6, 0.08],
          [-6.6, 1.3],
          [-5.7, 2.0],
          [-4.8, 1.5],
          [-4.6, 0.7],
          [-4.7, 0.08],
        ],
      ],
      { bevel: 0.3 },
    );
    K.add(new BoxGeometry(2.6, 2.3, 0.2), 0.03, -5.7, 1.1, -2.45);
    // terraces and the road
    for (const [id, to] of [
      ['t1', 1.95],
      ['t2', 4.85],
      ['t4', 9.75],
    ]) {
      const p = ledgeLine(level, id),
        a = p[0],
        b = p[p.length - 1];
      K.slab(
        WALK,
        [
          ...p,
          [b[0] + 0.35, b[1] - 0.45],
          [b[0] - 0.5, to - 0.35],
          [(a[0] + b[0]) / 2, to - 0.7],
          [a[0] + 0.5, to - 0.35],
          [a[0] - 0.35, a[1] - 0.45],
        ],
        id === 't4' ? 1.15 : 1.5,
        -3.4,
        [],
        { bevel: 0.42 },
      );
    }
    {
      const p = ledgeLine(level, 'road');
      K.slab(
        WALK,
        [
          ...p,
          ...p
            .slice()
            .reverse()
            .map(([x, y]) => [x, y - 1.25]),
        ],
        1.45,
        -3.4,
        [],
        { bevel: 0.42 },
      );
    }
    await rest();
    // the caps
    const caps = level.CAPS.map((c) => {
      K.add(new CylinderGeometry(0.2, 0.34, c.y - c.on + 0.1, 20), MID, c.u, (c.y + c.on) / 2 - 0.12, 0);
      const m = K.add(new SphereGeometry(0.95, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), 0.8, c.u, c.y - 0.5, 0);
      m.userData.moves = true;
      return { m, c, sq: 0, v: 0 };
    });
    await rest();
    // where he goes in: it yawns
    K.boulder(0.03, 5.2, 12.75, -2.0, [2.0, 1.95, 0.6], 3, 0.06, { cast: false });
    K.tube(
      MID,
      Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return [5.2 + Math.cos(a) * 2.15, 12.75 + Math.sin(a) * 2.08, -1.65];
      }),
      0.38,
      { n: 70 },
    );
    for (const x of [4.6, 5.55]) K.add(new BoxGeometry(0.78, 0.95, 0.4), 0.85, x, 14.25, -1.5);
    for (const x of [-1.2, 1.0])
      K.rope(
        [
          [x, 10.4, 1.0],
          [x - 0.05, 9.0, 1.15],
          [x + 0.03, 7.9 - (x > 0 ? 0.6 : 0), 1.2],
        ],
        0.07,
      );
    for (const [x, y, z, h, s] of [
      [-8.8, 0, -1.8, 2.4, 2],
      [-2.2, 0, -2.4, 1.2, 5],
      [8.6, 2.8, -1.6, 0.9, 4],
      [4.4, 5.65, -1.7, 0.8, 6],
      [-1.6, 10.55, -1.6, 0.9, 3],
      [17.5, 0, -4, 3.4, 4],
      [-14, 0, -6, 3.6, 5],
    ])
      K.plant(x, y, z, h, MID, s);
    // the camera is low here: what is in front stays under his feet
    K.boulder(0.05, 7.6, -1.2, 6, [1.7, 0.9, 0.9], 5);
    K.plant(-3.6, -1.8, 6.4, 1.3, 0.05, 6);
    await rest();
    K.slab(
      0.38,
      [
        [-80, 0],
        [-50, 9],
        [-26, 3],
        [-8, 8],
        [14, 3],
        [36, 10],
        [80, 2],
        [80, -6],
        [-80, -6],
      ],
      -60,
      -64,
    );
    K.boulder(0.5, -26, 20, -62, [8, 1.7, 2], 3);
    K.boulder(0.5, 34, 27, -64, [10, 2, 2], 6);
    await joinStill(root, rest);
    return {
      update(w: World, f) {
        for (const e of f.events)
          for (const q of caps)
            if (e.id === q.c.id && (e.type === 'dip' || e.type === 'bounce')) q.v += e.type === 'dip' ? 9 : -9;
        for (const q of caps) {
          q.v += (-160 * q.sq - 7 * q.v) * f.dt;
          q.sq = Math.max(-0.35, Math.min(0.55, q.sq + q.v * f.dt));
          const d = mindOf(w).spring?.id === q.c.id ? 0.35 : 0;
          q.m.scale.set(1 + 0.4 * (q.sq + d), 0.62 * (1 - q.sq - d), 1 + 0.4 * (q.sq + d));
        }
      },
    };
  },
};
