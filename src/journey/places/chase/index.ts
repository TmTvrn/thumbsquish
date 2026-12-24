/** The chase, in grey blocks. What may be stood on is in level.ts. */
// @ts-nocheck
import { CylinderGeometry, Group, SphereGeometry } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { mindOf } from '../../../rules/mind';
import { beastView } from '../../beast/draw';
import { BOUNCE, DARK, FAR, MID, WALK, giant, kit } from '../grey-blocks';
import { greyLight, ground, joinStill, ledgeLine } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

export const chase: Place = {
  ...level.level,
  look: greyLight('#c6c6c6'),
  painting: { file: '', pos: [8, 3.4, 27], to: [8, 3, 0], fov: 28, act: 'run', at: [2, 1.5] },
  camera: { back: 21, up: 2.7, high: 0.3, fov: 27, stop: [-9.4, 74, 2.7, 7] },
  async build({ root, rest }) {
    const K = kit(root);
    const { ROCKS, CLIFF, CAP } = level;
    ground(K, [[-16, 0], ...ledgeLine(level, 'plain').slice(1), [84, 0]], -7, 1.6, -5);
    // the rocks: pale tops to stand on, soft sides
    for (const r of ROCKS) {
      const h = r.top;
      K.slab(
        WALK,
        [
          [r.u0, -0.3],
          [r.u0, h],
          [(r.u0 + r.u1) / 2, h],
          [r.u1, h],
          [r.u1, -0.3],
        ],
        0.95,
        -1.0,
        [],
        { sharp: true, bevel: 0.14 },
      );
      // thumb marks on the face, so that it reads as a lump and not a box
      for (let x = r.u0 + 0.7, i = 0; x < r.u1 - 0.4; x += 1.5, i++)
        K.boulder(MID, x, h * 0.4, 0.93, [0.34, 0.22, 0.08], i + h, 0.2, { cast: false });
    }
    await rest();
    // the cliff with the crack at the end, too narrow for anything that big
    K.slab(
      WALK,
      [
        [CLIFF.u, -0.4],
        [CLIFF.u, CLIFF.top],
        [78, CLIFF.top],
        [78, -0.4],
      ],
      0.95,
      -3.4,
      [],
      { sharp: true, bevel: 0.14 },
    );
    const c = level.out.u;
    K.slab(
      MID,
      [
        [c - 2.6, CLIFF.top - 0.2],
        [c - 2.2, CLIFF.top + 2.6],
        [c - 0.6, CLIFF.top + 5.4],
        [c + 3, CLIFF.top + 6.4],
        [c + 9, CLIFF.top + 5.5],
        [c + 9, CLIFF.top - 0.2],
      ],
      -0.95,
      -2.6,
      [
        [
          [c - 0.45, CLIFF.top + 0.03],
          [c - 0.15, CLIFF.top + 1.2],
          [c - 0.4, CLIFF.top + 2.6],
          [c + 0.5, CLIFF.top + 3.9],
          [c + 0.35, CLIFF.top + 2.0],
          [c + 0.6, CLIFF.top + 0.9],
          [c + 0.5, CLIFF.top + 0.03],
        ],
      ],
      { bevel: 0.3 },
    );
    K.boulder(0.03, c, CLIFF.top + 1.8, -2.9, [1.6, 2.6, 0.3], 4, 0.05, { cast: false });
    // cut scratches round the foot of the cliff: something has tried here before
    for (let i = 0; i < 4; i++)
      K.add(new CylinderGeometry(0.05, 0.09, 1.5, 6), DARK, CLIFF.u + 0.5 + i * 0.32, 1.2, 0.99, {
        r: [0, 0, -0.45],
        cast: false,
      });
    await rest();
    // the hole he comes out of, behind him
    K.slab(
      MID,
      [
        [-11, -0.2],
        [-10.6, 2.6],
        [-8.6, 4],
        [-6.4, 3.4],
        [-5.6, 1.6],
        [-5.5, -0.2],
      ],
      -0.95,
      -2.9,
      [
        [
          [-8.3, 0.04],
          [-8.4, 1.2],
          [-7.5, 2.1],
          [-6.5, 1.7],
          [-6.3, 0.9],
          [-6.3, 0.04],
        ],
      ],
      { bevel: 0.3 },
    );
    K.boulder(0.04, -7.3, 1.1, -3.1, [1.4, 1.5, 0.2], 2, 0.05);
    // far behind: a gully, and the big ones going by
    for (let i = 0; i < 14; i++) {
      const x = -14 + i * 7.3;
      K.boulder(DARK, x, -0.5, -9 - (i % 3) * 2, [3.4, 2.2 + 1.3 * Math.abs(Math.sin(i * 2.3)), 2], i, 0.14, {
        cast: false,
      });
    }
    await rest();
    giant(K, -6, -1, -55, 1.6, 0.44);
    giant(K, 52, -1, -62, 1.9, 0.46);
    for (const [x, z, h, s] of [
      [-4.6, -2.4, 1.4, 2],
      [13, -2.6, 1.0, 5],
      [25, -2.4, 0.8, 3],
      [42, -2.6, 1.3, 4],
      [57, -2.8, 0.9, 6],
    ])
      K.plant(x, 0, z, h, MID, s);
    K.slab(
      FAR,
      [
        [-60, 1],
        [-34, 5],
        [-12, 2.4],
        [8, 6],
        [30, 2.2],
        [56, 7],
        [84, 3],
        [120, 5],
        [120, -6],
        [-60, -6],
      ],
      -40,
      -43,
    );
    await joinStill(root, rest);
    // the amber cap
    const cap = new Group(),
      G = kit(cap);
    cap.position.set(CAP.u, 0, 0);
    root.add(cap);
    G.add(new SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), BOUNCE, 0, -0.05, 0, {
      s: [CAP.w / 2, 0.42, CAP.w / 2],
    });
    G.boulder(MID, 0, 0.02, 0, [CAP.w / 2 + 0.12, 0.09, CAP.w / 2 + 0.12], 3, 0.06);
    const beast = beastView(root);
    let sq = 0,
      v = 0;
    return {
      update(w: World, f: Frame) {
        beast.update(w, f, level.LAIR);
        for (const e of f.events)
          if (e.id === 'chasecap' && (e.type === 'dip' || e.type === 'bounce')) v += e.type === 'dip' ? 9 : -9;
        v += (-160 * sq - 7 * v) * f.dt;
        sq = Math.max(-0.35, Math.min(0.55, sq + v * f.dt));
        const d = mindOf(w).spring?.id === 'chasecap' ? 0.35 : 0;
        cap.scale.set(1 + 0.35 * (sq + d), 1 - sq - d, 1 + 0.35 * (sq + d));
      },
    };
  },
};
