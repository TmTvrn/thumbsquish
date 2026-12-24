/** The chase, in grey blocks. What may be stood on is in level.ts. */
// @ts-nocheck
import { CylinderGeometry, Group, SphereGeometry } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { clamp } from '../../../core/math';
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
  camera: { back: 21, up: 2.7, high: 0.3, fov: 27, stop: [-9.4, 110, 2.7, 7] },
  async build({ root, rest }) {
    const K = kit(root);
    const { ROCKS, STUMPS, CAP, CRACK } = level;
    ground(K, [[-16, 0], ...ledgeLine(level, 'plain').slice(1), [122, 0]], -7, 1.6, -5);
    // the rocks: pale tops to stand on, soft sides
    for (const r of ROCKS.filter((q) => !STUMPS.includes(q))) {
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
    // the wall at the end, and the crack in it: he is seen running in, and nothing bigger gets through
    const c = CRACK.u,
      t = CRACK.top;
    K.slab(
      MID,
      [
        [c - 0.1, t + 0.05],
        [c - 0.5, t + 1.4],
        [c + 0.2, t + 4.2],
        [c + 1.6, t + 8],
        [c + 20, t + 9],
        [c + 20, t + 0.02],
        [c + 4, t],
      ],
      0.95,
      -3.4,
      [],
      { bevel: 0.2 },
    );
    K.boulder(0.05, c + 9, 1.3, -2.7, [9.6, 2.4, 0.4], 4, 0.05, { cast: false });
    // scratches round the crack: something has tried here before
    for (let i = 0; i < 4; i++)
      K.add(new CylinderGeometry(0.05, 0.09, 1.5, 6), DARK, c + 0.5 + i * 0.32, t + 1.3, 1.06, {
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
    for (let i = 0; i < 19; i++) {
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
      [72, -2.6, 1.2, 7],
      [86, -2.4, 0.9, 8],
      [98, -2.7, 1.4, 9],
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
        [150, 2],
        [150, -6],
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
    // the stumps: whole, or run through
    const stumps = STUMPS.map((r, n) => {
      const whole = new Group(),
        bits = new Group(),
        W = kit(whole),
        B = kit(bits),
        wide = r.u1 - r.u0;
      W.slab(
        WALK,
        [
          [0, -0.3],
          [0, r.top],
          [wide / 2, r.top],
          [wide, r.top],
          [wide, -0.3],
        ],
        0.95,
        -1.0,
        [],
        { sharp: true, bevel: 0.14 },
      );
      for (let i = 0; i < 5; i++)
        B.boulder(WALK, (wide * (i + 0.5)) / 5, 0.16, ((i * 2) % 3) * 0.6 - 0.7, [0.42, 0.3, 0.4], i + n, 0.25);
      for (const g of [whole, bits]) {
        g.position.x = r.u0;
        root.add(g);
      }
      return { r, whole, bits, since: 9 };
    });
    for (const q of stumps) await joinStill(q.whole, rest);
    const beast = beastView(root);
    let sq = 0,
      v = 0;
    return {
      update(w: World, f: Frame) {
        for (const q of stumps) {
          const broke = !!w.flags[`chase_broke_${q.r.id}`];
          q.since = broke ? q.since + f.dt : -f.dt;
          q.whole.visible = !broke;
          q.bits.visible = broke;
          // the bits fly on ahead of it and come down, on twos
          const t = Math.floor(clamp(q.since / 0.6, 0, 1) * 7) / 7;
          q.bits.children.forEach((m, i) => {
            m.userData.x ??= m.position.x;
            m.position.x = m.userData.x + t * (0.6 + 0.7 * i);
            m.position.y = 0.16 + (1.2 + 0.5 * (i % 3)) * 4 * t * (1 - t);
            m.rotation.z = -t * (2 + i);
          });
        }
        beast.update(w, f, level.lairOf(w));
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
