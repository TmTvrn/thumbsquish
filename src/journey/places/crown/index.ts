/** The top of the sleeper, in grey blocks: its soft back with the sky behind, a heavy stone and a dish on one rope. What may be stood on is in level.ts. */
// @ts-nocheck
import { CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { mindOf } from '../../../rules/mind';
import { beastView } from '../../beast/draw';
import { BOUNCE, DARK, FAR, MID, ROPE, WALK, kit } from '../grey-blocks';
import { LAMP, greyLight, joinStill } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

/** Where the two wheels are that the rope runs over. */
const PULLEY = 10.4;

export const crown: Place = {
  ...level.level,
  look: greyLight('night'),
  painting: { file: '', pos: [6.5, 5, 33], to: [6.5, 3.8, 0], fov: 28, act: 'run', at: [-3, 0] },
  camera: { back: 23, up: 3.4, high: 0.2, fov: 27, stop: [-9.4, 23.4, 3.6, 6] },
  async build({ root, rest }) {
    const K = kit(root, LAMP);
    const { STONE, DISH, HUMP, CAP, GATE } = level;
    // the sleeper's back: one great soft mound, and its folds
    K.slab(
      WALK,
      [
        [-22, 0],
        [30, 0],
        [34, -2],
        [30, -7],
        [-20, -7],
        [-25, -2],
      ],
      1.6,
      -5,
      [],
      { sharp: true, bevel: 0.5 },
    );
    for (const [x, y, z, sx, sy, sz, seed] of [
      [-13, -1.6, -5, 8, 3.2, 3, 3],
      [4, -2.2, -7, 13, 3.6, 4, 6],
      [20, -1.6, -5.5, 9, 3.3, 3.2, 9],
      [34, -4, -4, 8, 4, 3, 4],
    ])
      K.boulder(MID, x, y, z, [sx, sy, sz], seed, 0.06, { cast: false });
    // the hump: a knot in its back, pale on top to stand on
    K.slab(
      WALK,
      [
        [HUMP.u0, -0.3],
        [HUMP.u0, HUMP.top],
        [HUMP.u1, HUMP.top],
        [HUMP.u1, -0.3],
      ],
      0.95,
      -1.0,
      [],
      { sharp: true, bevel: 0.24 },
    );
    await rest();
    // the posts and wheels the rope runs over
    for (const x of [DISH.u - 2.1, STONE.u + 3]) {
      K.tube(
        MID,
        [
          [x, -0.3, -2.4],
          [x + 0.2, 5, -2.6],
          [x, PULLEY + 0.3, -2.0],
        ],
        0.34,
        { n: 20 },
      );
    }
    K.tube(
      MID,
      [
        [DISH.u - 2.1, PULLEY + 0.3, -2],
        [(DISH.u + STONE.u) / 2, PULLEY + 0.9, -1.8],
        [STONE.u + 3, PULLEY + 0.3, -2],
      ],
      0.26,
      { n: 30 },
    );
    K.wheel(DISH.u, PULLEY, -0.9, 0.55);
    K.wheel(STONE.u, PULLEY, -0.9, 0.55);
    K.rope([
      [DISH.u, PULLEY + 0.6, -0.9],
      [(DISH.u + STONE.u) / 2, PULLEY + 0.5, -0.9],
      [STONE.u, PULLEY + 0.6, -0.9],
    ]);
    // the way on: a low dark mouth behind the fold
    K.boulder(0.04, 22.2, 1.1, -2.4, [1.5, 1.6, 0.3], 5, 0.06, { cast: false });
    K.tube(
      MID,
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI;
        return [22.2 + Math.cos(a) * 1.8, Math.sin(a) * 2.2, -2.0];
      }),
      0.4,
      { n: 30 },
    );
    await rest();
    // nothing but sky, far hills low down, and clouds
    K.slab(
      0.56,
      [
        [-90, -12],
        [-50, -4],
        [-22, -9],
        [6, -3],
        [34, -8],
        [62, -2],
        [110, -9],
        [110, -30],
        [-90, -30],
      ],
      -50,
      -53,
    );
    for (const [x, y, z, s] of [
      [-24, 17, -55, 4],
      [8, 24, -60, 5],
      [36, 14, -55, 3.5],
    ])
      for (let i = 0; i < 3; i++)
        K.boulder(0.93, x + (i - 1) * s * 1.2, y + (i === 1 ? s * 0.3 : 0), z, [s, s * 0.45, s * 0.5], i + x, 0.1, {
          cast: false,
        });
    await joinStill(root, rest);

    // ---- what moves
    const moving = () => {
      const g = new Group();
      root.add(g);
      return [g, kit(g, LAMP)];
    };
    // the stone, lumpy and dark, with a loop to hang by
    const [stone, S] = moving();
    S.boulder(DARK, 0, 1.05, -0.5, [STONE.half + 0.1, 1.1, 1.15], 8, 0.14);
    S.boulder(DARK, -0.8, 1.7, -0.4, [0.8, 0.6, 0.8], 2, 0.2);
    S.boulder(DARK, 0.9, 0.55, -0.3, [0.8, 0.55, 0.8], 12, 0.2);
    S.add(new TorusGeometry(0.42, 0.13, 10, 28), MID, 0, 2.3, -0.7);
    // its shadow: where it will come down
    const [shade, Sh] = moving();
    Sh.add(new CylinderGeometry(1, 1, 0.02, 40), 0.34, 0, 0.015, -0.1, { s: [STONE.half, 1, 0.9], cast: false });
    shade.position.x = STONE.u;
    // the dish, with a thumb-deep cup for every pinch it wants
    const [dish, D] = moving();
    D.add(new CylinderGeometry(DISH.w / 2, DISH.w / 2 - 0.35, 0.34, 40), WALK, 0, -0.17, 0, { s: [1, 1, 0.75] });
    D.add(new TorusGeometry(DISH.w / 2, 0.1, 8, 40), MID, 0, -0.02, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.75, 1] });
    const cups = Array.from({ length: 5 }, () => {
      const [g, C] = moving();
      C.add(new TorusGeometry(0.27, 0.1, 8, 24), DARK, 0, 0, 0);
      const full = C.add(new SphereGeometry(0.24, 16, 10), 0.92, 0, 0, 0);
      return { g, full };
    });
    // the two ends of the rope
    const [ropeA, A] = moving(),
      [ropeB, B] = moving();
    for (const k of [-1, 1]) A.add(new CylinderGeometry(0.055, 0.055, 1, 6), ROPE, k * (DISH.w / 2 - 0.15), 0, -0.45);
    B.add(new CylinderGeometry(0.09, 0.09, 1, 8), ROPE, 0, 0, -0.8);
    // the amber cap of the last round
    const [cap, P] = moving();
    P.add(new SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), BOUNCE, 0, 0, 0, {
      s: [CAP.w / 2, 0.42, CAP.w / 2],
    });
    P.add(new CylinderGeometry(0.34, 0.5, 0.5, 16), MID, 0, -0.25, 0);
    // the fold that shuts the way on
    const [fold, F] = moving();
    const mid = (GATE.u0 + GATE.u1) / 2,
      wide = (GATE.u1 - GATE.u0) / 2;
    F.boulder(MID, mid, 2.6, -0.5, [wide + 0.3, 3.3, 1.5], 3, 0.1);
    F.boulder(MID, mid + 0.1, 6.4, -0.6, [wide + 0.1, 2.4, 1.3], 7, 0.12);
    F.boulder(MID, mid - 0.2, 10, -0.8, [wide, 2.6, 1.1], 9, 0.12);
    F.add(new TorusGeometry(0.34, 0.11, 8, 24), ROPE, mid, 5.4, 0.9);
    // (what only ever moves as one is one)
    for (const g of [stone, dish, fold, cap]) await joinStill(g, rest);
    const beast = beastView(root);
    let beat = -1,
      sq = 0,
      v = 0;
    const string = (m, y0, y1) => {
      m.position.y = (y0 + y1) / 2;
      m.scale.y = Math.max(0.01, y1 - y0);
    };
    return {
      update(w: World, f: Frame) {
        beast.update(w, f, level.lairOf(w));
        const G = w.groups.seesaw,
          y = level.stoneY(w),
          dishY = DISH.y + (G?.dy ?? 0),
          need = level.isDone(w) ? 0 : level.needOf(w),
          load = level.inDish(w) ?? 0;
        dish.position.set(DISH.u, dishY, 0);
        fold.position.y = w.groups.fold?.dy ?? 0;
        for (const e of f.events)
          if (e.id === 'crowncap' && (e.type === 'dip' || e.type === 'bounce')) v += e.type === 'dip' ? 9 : -9;
        v += (-160 * sq - 7 * v) * f.dt;
        sq = Math.max(-0.35, Math.min(0.55, sq + v * f.dt));
        const t = w.things.find((q) => q.def.id === 'crowncap'),
          d = mindOf(w).spring?.id === 'crowncap' ? 0.35 : 0;
        cap.visible = !!t && t.y > -2;
        if (t) cap.position.set(CAP.u, t.y + 0.35 - 0.4, 0);
        cap.scale.set(1 + 0.35 * (sq + d), 1 - sq - d, 1 + 0.35 * (sq + d));
        // it hangs loose: it swings and twists a little, on twos, and more the higher it is
        const fallen = w.flags.cr_fall ?? 0,
          sway = fallen || y < 1.5 ? 0 : 0.09 * Math.sin(Math.floor(w.t * 12) * 0.3) * (1 + (y - STONE.rest) * 0.3);
        stone.position.set(STONE.u + sway * 2, y, 0);
        stone.rotation.z = sway;
        string(ropeB.children[0], y + 2.6, PULLEY);
        ropeB.position.set(STONE.u + sway, 0, 0);
        for (const m of ropeA.children) string(m, dishY, PULLEY);
        ropeA.position.x = DISH.u;
        // the shadow gathers as the stone goes up
        const up = Math.max(0, Math.min(1, (y - STONE.rest) / STONE.hoist));
        shade.scale.set(1.1 - 0.15 * up, 1, 1.1 - 0.15 * up);
        if (f.beat === beat) return;
        beat = f.beat;
        cups.forEach(({ g, full }, i) => {
          g.visible = i < need;
          g.position.set(DISH.u + (i - (need - 1) / 2) * 0.7, dishY - 0.68, 0.8);
          full.visible = i < load;
        });
      },
    };
  },
};
