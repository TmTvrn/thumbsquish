/**
 * src/world/grey.ts: three stretches of the level in grey blocks: the rope lift, the feet, the climb. They play like the finished ones; the paintings are made over pictures of exactly this (tools/look.mjs <area> --grey). (Director's.)
 * Light grey is where he can walk, middle grey is scenery, dark grey is far away or a wall behind.
 */
// @ts-nocheck
import { BoxGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry } from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { giant, kit } from '../../tools/greybox';
import { damp, type World } from '../types';
import { mindOf } from '../sim/mind';
import type { Area, Look } from './area';
import * as rope from './rope/level';
import * as feet from './feet/level';
import * as climb from './climb/level';
const WALK = 0.62,
  MID = 0.3,
  DARK = 0.15,
  FAR = 0.36;
const grey = (back: string, key = 3.1): Look => ({
  key: { dir: [-0.5, 0.75, 0.6], color: '#ffffff', power: key },
  rim: { dir: [0.6, 0.5, -0.7], color: '#ffffff', power: 1.2 },
  sky: { up: '#ffffff', down: '#8a8a8a', power: 1.1, hero: 1 },
  env: { up: '#cfcfcf', mid: '#9a9a9a', down: '#555555', power: 0.5, cards: [] },
  fog: { color: back, near: 26, far: 110 },
  back,
  focus: { near: [0, 1], far: [900, 999], size: 0.001, moves: true },
  bloom: { power: 0, from: 2 },
  exposure: 1,
  vignette: 0.15,
});
/** The ground under a path: its top edge, and down to `to`. */
const under = (K, path, to, z0 = 1.6, z1 = -2.6) => {
  const a = path[0],
    b = path[path.length - 1];
  return K.slab(WALK, [...path, [b[0] - 0.05, to], [a[0] + 0.05, to]], z0, z1, [], { sharp: true });
};
const path = (l, id) => l.shell.ledges.find((q) => q.id === id).path;
/** Pieces of him that already lie somewhere, for a picture. */
const lay = (w: World, shell, at) => {
  const m = mindOf(w);
  for (const [u, y, on] of at) {
    w.lumps.push({ id: m.nextId++, shell, u, y, r: 1, vx: 0, vy: 0, state: 'stuck', t: 1, on } as any);
  }
};

/** Blocks of one grey that stand still together become one: a few dozen draws instead of two hundred. What moves by itself says so (`userData.moves`). */
function settle(group) {
  const alike = new Map();
  for (const m of [...group.children]) {
    if (m.isGroup) settle(m);
    if (!m.isMesh || m.userData.moves) continue;
    const kind = `${m.material.uuid} ${m.castShadow}`;
    alike.has(kind) ? alike.get(kind).push(m) : alike.set(kind, [m]);
  }
  for (const some of alike.values()) {
    if (some.length < 2) continue;
    const parts = some.map((m) => {
        m.updateMatrix();
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        return g.deleteAttribute('uv').applyMatrix4(m.matrix);
      }),
      one = new Mesh(mergeVertices(mergeGeometries(parts)), some[0].material);
    one.castShadow = some[0].castShadow;
    one.receiveShadow = true;
    group.remove(...some);
    group.add(one);
    for (const g of [...parts, ...some.map((m) => m.geometry)]) g.dispose();
  }
}

export const ropeArea: Area = {
  id: 'rope',
  shell: rope.shell,
  things: rope.things,
  zones: [],
  doors: [],
  start: { u: -5, y: 0.1 },
  look: grey('#bdbdbd'),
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
      w.groups.lift.dy = rope.rises(9.6);
      w.hero.y = w.groups.lift.dy + 0.03;
      lay(w, 'rope', [
        [6.3, rope.UP + 0.05, 'top'],
        [7.6, rope.UP + 0.08, 'top'],
      ]);
    },
  },
  camera: { back: 18.5, up: 2.7, high: 0.4, fov: 27, stop: [-9.4, 13.4, 2.4, 7] },
  build({ root }) {
    const K = kit(root);
    under(K, [[-14, 0.1], ...path(rope, 'rim').slice(0, 2), [1.5, 0.0], [2.08, -0.1]], -7);
    under(K, [[5.02, rope.UP - 0.1], ...path(rope, 'top').slice(1), [18, 2.9]], -7);
    K.slab(
      WALK,
      [
        [-6.9, 4.1],
        [-4.3, 4.1],
        [-4.5, 3.75],
        [-5.6, 3.4],
        [-6.7, 3.75],
      ],
      0.9,
      -1.2,
    );
    for (const x of [-6.4, -4.8])
      K.rope(
        [
          [x, 4.0, -0.9],
          [x + 0.1, 11, -1.5],
        ],
        0.055,
      );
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
    K.lump(MID, -0.8, 8.2, -1.7, 0.66, 3);
    K.lump(MID, 3.5, 8.2, -1.5, 0.6, 4);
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
    // the dish and the stone: one goes up, the other comes down
    const lift = new Group(),
      stone = new Group();
    root.add(lift, stone);
    const L = kit(lift),
      S = kit(stone),
      [a, b] = rope.LIFT,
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
    S.lump(0.42, sx, 0.72, -1, [0.86, 0.72, 0.8], 9, 0.2);
    for (const q of [0.6, 2.7, 4.8])
      S.rope(
        [
          [sx, 2.2, -1],
          [sx + Math.cos(q), 0.1, -1 + 0.95 * Math.sin(q)],
        ],
        0.045,
      );
    // the way on, plants, things behind
    K.slab(
      MID,
      [
        [10.6, 2.7],
        [10.5, 5.0],
        [11.6, 6.8],
        [14.5, 7.2],
        [18, 6],
        [18, 2.4],
      ],
      1.2,
      -3.4,
      [
        [
          [11.5, 2.86],
          [11.4, 4.0],
          [12.3, 4.9],
          [13.3, 4.5],
          [13.5, 3.5],
          [13.3, 2.86],
        ],
      ],
      { bevel: 0.35 },
    );
    K.add(new BoxGeometry(5, 5, 0.3), 0.04, 12.6, 4, -3.2);
    for (const [x, y, z, h, s] of [
      [-7.6, 0, -1.6, 1.7, 2],
      [-3.9, 0, -1.9, 1.2, 4],
      [8.2, 2.8, -1.7, 1.2, 5],
      [-5.2, 4.1, -0.7, 0.7, 6],
    ])
      K.plant(x, y, z, h, MID, s);
    K.lump(0.05, -5.2, -1.3, 6, [2, 1.5, 1], 7);
    K.plant(8.6, 0.2, 6.2, 1.6, 0.05, 4);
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
    settle(root);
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

export const feetArea: Area = {
  id: 'feet',
  shell: feet.shell,
  things: feet.things,
  zones: [],
  doors: [],
  start: { u: -5, y: 0.1 },
  look: grey('#c2c2c2'),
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
  build({ root }) {
    const K = kit(root),
      dents = feet.FEET.map((F) => F.u);
    under(K, [[-14, 0.05], ...path(feet, 'flat'), [26, 0.05]], -7); // where they always tread, the ground is worn into a print
    for (const F of feet.FEET) {
      K.add(new TorusGeometry(F.half * 1.06, 0.1, 10, 60), WALK, F.u, 0.0, 0.1, {
        r: [Math.PI / 2, 0, 0],
        s: [1, 0.86, 0.7],
      });
      K.add(new CylinderGeometry(F.half, F.half, 0.02, 48), 0.46, F.u, 0.0, 0.1, { s: [1, 1, 0.86], cast: false });
    }
    const F = feet.FEET.map((q, i) => {
      const g = new Group(),
        G = kit(g),
        s = q.half / 1.5,
        z = -0.1;
      root.add(g);
      g.position.x = q.u;
      G.add(new CylinderGeometry(1.5 * s, 1.62 * s, 0.3, 48), FAR, 0, 0.17, z, { s: [1, 1, 0.9] });
      G.lump(FAR, 0, 0.8, z - 0.05, [1.72 * s, 0.85, 1.45], 3 + i, 0.05);
      for (const [dx, r] of [
        [-1.05, 0.46],
        [-0.1, 0.56],
        [0.95, 0.5],
      ])
        G.lump(FAR, dx * s, 0.44, z + 1.12, [r * s, 0.42, 0.42], 4 + r, 0.05);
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
      K.lump(0.3, x + 0.3 * s, 0.55 * s + up, z + 0.6, [1.7 * s, 0.7 * s, 1.35 * s], 3, 0.07);
    }
    giant(K, -22, -1, -52, 1.7, 0.42);
    giant(K, 8, -1, -64, 1.9, 0.44);
    giant(K, 40, -1, -58, 1.6, 0.42);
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
    K.lump(0.05, 0.2, -1.5, 6, [2.1, 1.3, 1], 5);
    K.plant(12.6, -0.9, 6.3, 1.7, 0.05, 2);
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
    settle(root);
    return {
      update(w: World) {
        F.forEach((g, i) => {
          const y = feet.soleY(w, i),
            p = feet.step(w, i),
            wob = p > 1.0 && p < 1.5 ? 0.05 * Math.sin(p * 60) : 0;
          g.position.set(feet.FEET[i].u + wob, y, 0);
          g.rotation.z = 0.05 * Math.min(1, y / 3);
          g.scale.y = p > 1.6 && p < 1.95 ? 1 - 0.12 * Math.sin(((p - 1.6) / 0.35) * Math.PI) : 1;
        });
      },
    };
  },
};

export const climbArea: Area = {
  id: 'climb',
  shell: climb.shell,
  things: climb.things,
  zones: [],
  doors: [],
  start: { u: -4.5, y: 0.1 },
  look: grey('#b4b4b4'),
  painting: { file: '', pos: [1.6, 0.8, 21], to: [2.7, 7.9, 0], fov: 46, act: 'wonder', at: [0.2, 0] },
  camera: { back: 17.5, up: 3.5, high: -2.9, fov: 28, stop: [-7, 12, 3.4, 13] },
  build({ root }) {
    const K = kit(root);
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
    // the sleeper: one of his own shape, a hundred times over. The terraces are the folds of its belly
    const B = MID;
    K.lump(B, 2.4, 1.4, -5.6, [10.2, 4.4, 4.2], 14, 0.05);
    K.lump(B, 2.4, 6.2, -5.2, [8.3, 4.6, 3.7], 12, 0.05);
    K.lump(B, 2.6, 12.2, -5.0, [6.6, 4.0, 3.3], 16, 0.05);
    for (const k of [-1, 1])
      K.tube(
        B,
        [
          [2.5 + k * 7.0, 9.6, -5.0],
          [2.5 + k * 10.2, 6.0, -4.0],
          [2.5 + k * 9.2, 2.2, -2.8],
          [2.5 + k * 7.4, 0.7, -1.9],
        ],
        1.35,
        { n: 60 },
      );
    for (const k of [-1, 1])
      for (const j of [0, 1, 2])
        K.lump(B, 2.5 + k * (6.4 + 0.95 * j), 0.5, -1.4 - 0.15 * j, [0.62, 0.55, 1.0], 3 + j, 0.05);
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
      K.lump(B, x, y, -4.6, r, 3 + dx, 0.03);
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
    // terraces and the road
    for (const [id, to] of [
      ['t1', 1.95],
      ['t2', 4.85],
      ['t4', 9.75],
    ]) {
      const p = path(climb, id),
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
      const p = path(climb, 'road');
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
    // the caps
    const caps = climb.CAPS.map((c) => {
      K.add(new CylinderGeometry(0.2, 0.34, c.y - c.on + 0.1, 20), MID, c.u, (c.y + c.on) / 2 - 0.12, 0);
      const m = K.add(new SphereGeometry(0.95, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), 0.8, c.u, c.y - 0.5, 0);
      m.userData.moves = true;
      return { m, c, sq: 0, v: 0 };
    });
    // where he goes in: it yawns
    K.lump(0.03, 5.2, 12.75, -2.0, [2.0, 1.95, 0.6], 3, 0.06, { cast: false });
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
      [-6.4, 0, -1.8, 2.4, 2],
      [-2.2, 0, -2.4, 1.2, 5],
      [8.6, 2.8, -1.6, 0.9, 4],
      [4.4, 5.65, -1.7, 0.8, 6],
      [-1.6, 10.55, -1.6, 0.9, 3],
      [17.5, 0, -4, 3.4, 4],
      [-14, 0, -6, 3.6, 5],
    ])
      K.plant(x, y, z, h, MID, s);
    K.lump(0.05, 7.6, -0.6, 6, [1.7, 0.9, 0.9], 5);
    K.plant(-3.6, -0.4, 6.4, 1.5, 0.05, 6);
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
    K.lump(0.5, -26, 20, -62, [8, 1.7, 2], 3);
    K.lump(0.5, 34, 27, -64, [10, 2, 2], 6);
    settle(root);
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
