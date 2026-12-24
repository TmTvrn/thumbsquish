/** Up the side of a sleeping big one, in grey blocks. What may be stood on is in level.ts. It breathes: its body swells a little, what is on its chest and brow rides up and down, and its pore puffs. */
// @ts-nocheck
import { BoxGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three/webgpu';
import type { World } from '../../../core/world';
import { mindOf } from '../../../rules/mind';
import { BOUNCE, MID, WALK, kit } from '../grey-blocks';
import { LAMP, greyLight, joinStill, ledgeLine } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

/** A boulder with as few corners as its size needs (grey-blocks' has six thousand triangles, whatever its size). */
const lump = (K, g, x, y, z, s, seed = 1, rough = 0.06, seg = 36, o = {}) => {
  const q = new SphereGeometry(1, seg, Math.round(seg * 0.6)),
    a = q.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const px = a.getX(i),
      py = a.getY(i),
      pz = a.getZ(i),
      n = (k, t) => Math.sin(px * k + t) * Math.sin(py * k * 1.13 + t * 2.1) * Math.sin(pz * k * 0.91 + t * 3.7),
      d = 1 + rough * (n(2.2, seed) + 0.5 * n(5, seed + 4));
    a.setXYZ(i, px * d, py * d, pz * d);
  }
  q.computeVertexNormals();
  return K.add(q, g, x, y, z, { s, ...o });
};
/** A terrace under a ledge: its top along the path, round underneath down to `to`. */
const terrace = (K, p, to, z0 = 1.15, z1 = -3.4) => {
  const a = p[0],
    b = p[p.length - 1];
  return K.slab(
    WALK,
    [
      ...p,
      [b[0] + 0.3, b[1] - 0.35],
      [b[0] - 0.4, to - 0.05],
      [(a[0] + b[0]) / 2, to - 0.25],
      [a[0] + 0.4, to - 0.05],
      [a[0] - 0.3, a[1] - 0.35],
    ],
    z0,
    z1,
    [],
    { bevel: Math.min(0.34, (z0 - z1) / 5, (a[1] - to) / 2.2) },
  );
};
/** grey-blocks' plant, with buds a tenth as fine: ten of those were half the place's triangles. */
const plant = (K, x, y, z, h, g, seed) => {
  const n = 3 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n - 0.4) * 1.5 + 0.2 * Math.sin(seed * 7 + i),
      k = h * (0.65 + 0.35 * Math.abs(Math.sin(seed * 3 + i * 2))),
      tip = [x + Math.sin(a) * k * 0.7, y + k, z + 0.2 * Math.cos(i * 3)];
    K.tube(g, [[x, y - 0.1, z], [x + Math.sin(a) * k * 0.2, y + k * 0.6, z], tip], 0.045 + 0.02 * h, { n: 12 });
    lump(K, g, ...tip, [0.16 * h ** 0.5, 0.22 * h ** 0.5, 0.16 * h ** 0.5], seed + i, 0.1, 18);
  }
};
export const climb: Place = {
  ...level.level,
  look: greyLight('dusk'),
  painting: { file: '', pos: [1.6, 0.8, 21], to: [2.7, 7.9, 0], fov: 46, act: 'wonder', at: [0.2, 0] },
  camera: { back: 17.5, up: 3.2, high: -2.6, fov: 28, stop: [-7, 12, 3.4, 24.6] },
  async build({ root, rest }) {
    const K = kit(root, LAMP);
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
    // the sleeper: one of his own shape, a hundred times over. The terraces are the folds of its belly. It swells and sinks as one
    const chest = new Group(),
      S = kit(chest),
      B = MID;
    root.add(chest);
    lump(S, B, 2.4, 1.4, -5.6, [10.2, 4.4, 4.2], 14, 0.05, 48);
    lump(S, B, 2.4, 7.2, -5.2, [8.6, 4.8, 3.7], 12, 0.05, 48);
    lump(S, B, 2.6, 13.6, -5.0, [7.6, 4.6, 3.4], 16, 0.05, 48);
    lump(S, B, 2.6, 20.6, -5.0, [6.6, 4.6, 3.3], 9, 0.05, 48);
    for (const k of [-1, 1])
      S.tube(
        B,
        [
          [2.5 + k * 6.6, 15.5, -5.0],
          [2.5 + k * 10.2, 8.0, -4.0],
          // the near one passes behind the mouth he comes out of
          [2.5 + k * 9.2, 2.2, k < 0 ? -4.8 : -2.8],
          [2.5 + k * 7.4, 0.7, k < 0 ? -3.9 : -1.9],
        ],
        1.35,
        { n: 36 },
      );
    for (const k of [-1, 1])
      for (const j of [0, 1, 2])
        lump(S, B, 2.5 + k * ((k < 0 ? 4 : 6.4) + 0.95 * j), 0.5, -1.4 - 0.15 * j, [0.62, 0.55, 1.0], 3 + j, 0.05, 16);
    for (const [dx, y, r, tilt] of [
      [-4.9, 25.2, 1.5, -0.5],
      [0.1, 28.2, 1.85, 0],
      [4.9, 25.4, 1.5, 0.5],
    ]) {
      const x = 2.5 + dx;
      S.tube(
        B,
        [
          [2.5 + dx * 0.5, 23, -5],
          [2.5 + dx * 0.82, 24.4, -5],
          [x, y, -4.8],
        ],
        0.62,
        { n: 14 },
      );
      lump(S, B, x, y, -4.6, r, 3 + dx, 0.03, 28);
      S.tube(
        0.1,
        Array.from({ length: 9 }, (_, i) => {
          const a = -1.15 + i * 0.29;
          return [x + Math.sin(a) * r * 1.0, y - r * 0.32 - 0.16 * r * Math.cos(a), -4.6 + Math.cos(a) * r * 0.99];
        }),
        0.1,
        { n: 16 },
      );
    }
    // the mouth, at the top: it yawns, and that is the way on
    lump(S, 0.03, 2.6, 24.9, -2.5, [1.9, 1.9, 0.6], 3, 0.06, 24, { cast: false });
    S.tube(
      MID,
      Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return [2.6 + Math.cos(a) * 2.05, 24.9 + Math.sin(a) * 2.02, -2.1];
      }),
      0.36,
      { n: 48 },
    );
    for (const x of [2.15, 3.1]) S.add(new BoxGeometry(0.78, 0.95, 0.4), 0.85, x, 26.35, -1.9);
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
      ['t5', 13.35],
      ['t6', 16.75],
      ['brow', 22.1],
      ['perch', 16.5],
    ])
      terrace(K, ledgeLine(level, id), to, id === 't4' ? 1.1 : id === 'brow' ? 1.3 : 1.5);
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
    // the lift on its chest, thin, so that what is under it is never much hidden
    const lift = terrace(K, ledgeLine(level, 'chest'), 10.45, 0.8, -2.4);
    lift.userData.moves = true;
    // the caps
    const caps = level.CAPS.map((c) => {
      const stem = K.add(new CylinderGeometry(0.2, 0.34, c.y - c.on + 0.1, 16), MID, c.u, (c.y + c.on) / 2 - 0.12, 0);
      const m = K.add(new SphereGeometry(0.95, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), BOUNCE, c.u, c.y - 0.5, 0);
      m.userData.moves = stem.userData.moves = true;
      return { m, stem, c, y: m.position.y, stemY: stem.position.y, sq: 0, v: 0 };
    });
    // the pore it breathes out of, and what comes out of it
    const P = level.PORE,
      pore = K.add(new TorusGeometry(P.half * 0.95, 0.24, 10, 32), BOUNCE, P.u, P.y + 0.02, 0, {
        r: [Math.PI / 2, 0, 0],
      });
    pore.userData.moves = true;
    const hole = K.add(new CylinderGeometry(P.half * 0.75, P.half * 0.75, 0.05, 24), 0.03, P.u, P.y + 0.015, 0, {
      cast: false,
    });
    hole.userData.moves = true;
    // its lips stand up behind, so that the pore is found from across the shoulder
    K.tube(
      BOUNCE,
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI;
        return [P.u + Math.cos(a) * 1.0, P.y - 0.15 + Math.sin(a) * 1.05, -1.25];
      }),
      0.2,
      { n: 24 },
    );
    lump(K, 0.03, P.u, P.y + 0.1, -1.5, [0.85, 0.85, 0.2], 3, 0.04, 20, { cast: false });
    const puffs = Array.from({ length: 9 }, (_, i) => {
      const m = lump(K, 0.85, P.u, P.y, -0.7, 0.2, i, 0.2, 12, { cast: false });
      m.userData.moves = true;
      m.visible = false;
      return m;
    });
    await rest();
    for (const x of [1.4, 3.4])
      K.rope(
        [
          [x, 22.3, 1.35],
          [x - 0.05, 21.0, 1.4],
          [x + 0.03, 19.9 - (x > 2 ? 0.6 : 0), 1.45],
        ],
        0.07,
      );
    for (const [x, y, z, h, s] of [
      [-8.8, 0, -1.8, 2.4, 2],
      [-2.2, 0, -2.4, 1.2, 5],
      [8.6, 2.8, -1.6, 0.9, 4],
      [4.4, 5.65, -1.7, 0.8, 6],
      [-1.6, 10.55, -1.6, 0.9, 3],
      [-5.2, 17.6, -1.6, 0.9, 5],
      [10.1, 17.2, -1.4, 1.1, 2],
      [17.5, 0, -4, 3.4, 4],
      [-14, 0, -6, 3.6, 5],
    ])
      plant(K, x, y, z, h, MID, s);
    // the camera is low here: what is in front stays under his feet
    lump(K, 0.05, 7.6, -1.2, 6, [1.7, 0.9, 0.9], 5, 0.16, 24);
    plant(K, -3.6, -1.8, 6.4, 1.3, 0.05, 6);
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
    // what is seen from the perch: a far one of the same kind, asleep too, and clouds
    lump(K, 0.42, 34, 13, -40, [8, 7, 4], 7, 0.08, 24, { cast: false });
    for (const k of [-1, 0, 1])
      lump(K, 0.42, 34 + k * 4.2, 20.5 + (k ? 0 : 1.6), -39, 1.3, 2 + k, 0.03, 14, { cast: false });
    for (const k of [-1, 0, 1])
      lump(K, 0.2, 34 + k * 4.2, 20.2 + (k ? 0 : 1.6), -37.6, [1.2, 0.14, 0.2], 3, 0, 8, { cast: false });
    lump(K, 0.5, -26, 24, -62, [8, 1.7, 2], 3, 0.16, 20, { cast: false });
    lump(K, 0.5, 26, 33, -64, [10, 2, 2], 6, 0.16, 20, { cast: false });
    await joinStill(root, rest);
    return {
      update(w: World, f) {
        for (const e of f.events)
          for (const q of caps)
            if (e.id === q.c.id && (e.type === 'dip' || e.type === 'bounce')) q.v += e.type === 'dip' ? 9 : -9;
        for (const q of caps) {
          q.v += (-160 * q.sq - 7 * q.v) * f.dt;
          q.sq = Math.max(-0.35, Math.min(0.55, q.sq + q.v * f.dt));
          const d = mindOf(w).spring?.id === q.c.id ? 0.35 : 0,
            dy = q.c.group ? (w.groups[q.c.group]?.dy ?? 0) : 0;
          q.m.position.y = q.y + dy;
          q.stem.position.y = q.stemY + dy / 2;
          q.stem.scale.y = 1 + dy / (q.c.y - q.c.on + 0.1);
          q.m.scale.set(1 + 0.4 * (q.sq + d), 0.62 * (1 - q.sq - d), 1 + 0.4 * (q.sq + d));
        }
        // the breath: what he stands on moves smoothly, the pore and its puffs on twos
        const b = level.breath(w.t);
        lift.position.y = w.groups.chest?.dy ?? 0;
        chest.scale.set(1 + 0.012 * b, 1 + 0.018 * b, 1 + 0.05 * b);
        chest.position.set(-2.5 * 0.012 * b, 0, 5 * 0.05 * b);
        const t = Math.floor(w.t * 12) / 12,
          p = level.phase(t),
          gathering = p > 0.38 && p < P.from ? (p - 0.38) / (P.from - 0.38) : 0,
          blowing = p >= P.from && p < P.to + 0.12;
        pore.scale.setScalar(1 + 0.28 * gathering - (blowing ? 0.12 : 0));
        puffs.forEach((m, i) => {
          // while it draws breath a few crumbs are drawn in; as it lets go, puffs go up, to both sides of him
          const side = i % 2 ? 1 : -1,
            k = blowing ? ((p - P.from) / (P.to + 0.12 - P.from)) * 1.5 - i * 0.06 : 0,
            drawn = gathering && i < 5 ? (gathering * 1.8 + i * 0.2) % 1 : 0;
          m.visible = (k > 0 && k < 1) || drawn > 0;
          if (drawn > 0) {
            m.position.set(P.u + side * (1.2 + i * 0.12) * (1 - drawn), P.y + 0.15 + (i % 3) * 0.3 * (1 - drawn), -0.6);
            m.scale.setScalar(0.09);
          } else {
            m.position.set(P.u + side * (0.5 + 0.5 * k + 0.06 * i), P.y + 0.2 + k * (2.4 + (i % 3) * 0.6), -0.7);
            m.scale.setScalar(0.14 + 0.3 * k * (1 - k) * 2);
          }
        });
      },
    };
  },
};
