/** Up the side of a sleeping big one, after L10. What may be stood on is in level.ts. It breathes: its body swells a little, what is on its chest and brow rides up and down, and its pore puffs.
 * The sleeper is in giant.ts, its stone in clay.ts, the amber in lamps.ts, ground and plants in land.ts, sky and mist in air.ts. */
// @ts-nocheck
import { CircleGeometry, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { length, mix, smoothstep, uv, vec2 } from 'three/tsl';
import type { World } from '../../../core/world';
import { mindOf } from '../../../rules/mind';
import { stand } from '../../materials/contact';
import { rgb } from '../../materials/living';
import { boulder, join, strand } from '../../sculpt';
import { longRope } from '../canyon/bridge';
import { sky } from '../canyon/sky';

import { string } from '../rope/clay';
import type { Look, Place } from '../place';
import { mist, NIGHT } from './air';
import { LAMPS, stony } from './clay';
import { arms, body, eye, EYES, eyes, lips, pathOf, teeth, terrace, YAWN } from './giant';
import { amber, dome, lanterns, stalk } from './lamps';
import { far, ground, hills, life, mouth, near, stones } from './land';
import * as level from './level';
import { night } from './night';
import { foreground } from '../../life/foreground';
import { CROWD } from '../../life/crowd';
import { smallLumps } from '../../life/small';

/** The last warm light along one side, blue everywhere else. */
const look: Look = {
  key: { dir: [-0.84, 0.3, 0.42], color: '#ffb67e', power: 2.7 },
  rim: { dir: [0.7, 0.5, -0.5], color: '#7c9cd0', power: 2.4 },
  sky: { up: '#7890b4', down: '#4c5058', power: 2.3, hero: 1.4 },
  env: {
    up: '#26335c',
    mid: '#4c4a66',
    down: '#2a2636',
    power: 0.5,
    cards: [
      { dir: [-0.84, 0.3, 0.42], size: [0.6, 0.5], color: '#ff9e6a', power: 5 },
      { dir: [0.7, 0.6, 0.3], size: [0.7, 0.7], color: '#8fa6e0', power: 1.6 },
    ],
  },
  fog: { color: '#3d425a', near: 24, far: 90 },
  back: '#2a3350',
  focus: { near: [9.5, 13], far: [27, 60], size: 0.009 },
  bloom: { power: 0.4, from: 0.85 },
  exposure: 1,
  vignette: 0.45,
};
export const climb: Place = {
  ...level.level,
  look,
  painting: { file: 'L10', pos: [1.6, 0.8, 21], to: [2.7, 7.9, 0], fov: 46, act: 'wonder', at: [0.2, 0] },
  camera: { back: 17.5, up: 3.2, high: -2.6, fov: 28, stop: [-7, 19.5, 3.4, 25.8] },
  async build({ root, rest, stage }) {
    const put = (g, m, to = root, cast = true, whole = false) => {
        const q = new Mesh(g, m);
        q.castShadow = cast;
        q.receiveShadow = true;
        q.frustumCulled = !whole;
        to.add(q);
        return q;
      },
      S = stony({ crack: 0.62, tile: 24 }),
      C = near();
    await rest();
    // ---- the sleeper swells and sinks as one
    const chest = new Group();
    root.add(chest);
    const belly = body();
    await rest();
    const limbs = arms();
    put(belly, S, chest);
    put(limbs, S, chest);
    put(join([eyes(), lips(), teeth()]), S, chest);
    const asleep = put(eye(EYES[1], 54), S, chest);
    await rest();
    // deep in its throat there is a light
    const throat = new MeshBasicNodeMaterial();
    throat.colorNode = mix(
      rgb('#e0782c'),
      rgb('#120a10'),
      smoothstep(0.05, 0.75, length(uv().sub(0.5).mul(2).sub(vec2(0, -0.62)))),
    );
    put(new CircleGeometry(YAWN.r * 1.06, 40), throat, chest, false).position.set(YAWN.x, YAWN.y, -1.98);
    // ---- the terraces, one stone
    const T = stony({ tile: 21, crack: 0.5, tint: '#828a92' }),
      shelves = [];
    for (const [id, to] of [
      ['t1', 1.75],
      ['t2', 4.65],
      ['t4', 9.55],
      ['t5', 13.15],
      ['t6', 16.6],
      ['brow', 21.8],
      ['perch', 16.35],
      ['bounce_bed', 15.7],
      ['high_perch', 19.4],
      ['ear', 22.7],
      ['road', 6.7],
    ]) {
      const p = pathOf(id);
      shelves.push(
        terrace(
          p,
          id === 'road' ? p[0][1] - 1.0 : to,
          { t4: 1.1, brow: 1.3, ear: 0.55 }[id] ?? 1.5,
          -3.4,
          shelves.length + 1,
        ),
      );
      await rest();
    }
    const low = join(shelves.slice(0, 3).concat(shelves.at(-1))),
      high = join(shelves.slice(3, -1));
    put(low, T);
    put(high, T);
    // the lift on its chest, thin, so that what is under it is never much hidden
    const lift = put(terrace(pathOf('chest'), 10.3, 0.8, -2.4, 9), T);
    await rest();
    const soil = ground();
    put(soil, C, root, false);
    put(mouth(), C);
    put(new PlaneGeometry(2.2, 2.6), new MeshBasicNodeMaterial({ color: '#07060a' }), root, false).position.set(
      -5.65,
      1.0,
      -2.5,
    );
    await rest();
    put(stones(), stony({ crack: 0.35, tint: '#7c8080' }));
    put(join(hills()), far(), root, false).receiveShadow = false;
    // another of its kind, far away, asleep too
    const other = put(join([body(44, 40), arms(), eyes(16)]), stony({ size: 9, crack: 0 }), root, false);
    other.receiveShadow = false;
    other.position.set(33, 1, -46);
    other.scale.setScalar(0.8);
    await rest();
    // ---- the caps
    const A = amber(0.58),
      D = dome(),
      K = stalk(),
      caps = level.CAPS.map((c, i) => {
        const tall = c.y - c.on - 0.42,
          stem = put(K, T);
        stem.position.set(c.u, c.on - 0.06, 0);
        stem.scale.y = tall;
        const m = put(D, A);
        m.position.set(c.u, c.y - 0.55, 0);
        return { m, stem, tall, c, i, y: m.position.y, sq: 0, v: 0 };
      });
    // ---- the pore it breathes out of; its lips stand up behind, so that it is found from across the shoulder
    const P = level.PORE,
      O = amber(1.2, 0.7),
      ring = (n, f, r) => {
        const g = strand(
          Array.from({ length: n + 1 }, (_, i) => f(i / n)),
          r,
          { sides: 12, step: 0.1, bark: 0.05, seed: 3 },
        );
        g.deleteAttribute('uv');
        return g;
      },
      pore = put(
        ring(
          28,
          (t) => [Math.cos(t * 2 * Math.PI) * P.half * 0.95, 0, Math.sin(t * 2 * Math.PI) * P.half * 0.85],
          () => 0.2,
        ),
        O,
      );
    pore.position.set(P.u, P.y + 0.02, 0);
    put(
      ring(
        16,
        (t) => [P.u + Math.cos(t * Math.PI) * 1.0, P.y - 0.15 + Math.sin(t * Math.PI) * 1.05, -1.25],
        (t) => 0.12 + 0.1 * Math.sin(Math.PI * t),
      ),
      O,
    );
    const black = new MeshBasicNodeMaterial({ color: '#0b070c' });
    put(
      join([
        boulder([P.half * 0.85, 0.05, P.half * 0.75], { seed: 1, rough: 0, detail: 14 }).translate(P.u, P.y + 0.01, 0),
        boulder([0.85, 0.85, 0.15], { seed: 3, rough: 0.03, detail: 14 }).translate(P.u, P.y + 0.1, -1.45),
      ]),
      black,
      root,
      false,
    );
    put(
      join(
        [1.4, 3.4].map((x) =>
          longRope(
            [
              [x, 22.6, 1.32],
              [x - 0.05, 21.0, 1.42],
              [x + 0.03, 19.9 - (x > 2 ? 0.6 : 0), 1.47],
            ],
            0.085,
          ),
        ),
      ),
      string(),
    );
    lanterns(
      [
        [-8.9, 0, -1.9, 2.7, 2],
        [-2.7, 0, -0.62, 1.2, 7],
        [13.6, 0, -1.4, 2.5, 5],
        [18.4, 0, -5, 3.0, 4],
        [-15, 0, -6, 3.4, 5],
        [-7.0, 14.6, -4.4, 1.3, 1],
        [11.4, 13.2, -4.0, 1.2, 4],
        [7.9, 17.2, -1.7, 0.8, 1],
        [19.9, 20.4, -1.6, 1.2, 5],
        [9.9, 24.0, -1.4, 1.1, 6],
        [-2.2, 22.9, -1.6, 0.9, 3],
        [-3.6, -1.7, 6.4, 1.2, 6],
      ],
      T,
      root,
      true,
    );
    await rest();
    const more = night({ root, chest, put, stone: S, shelf: T, asleep });
    await rest();
    const alive = life(belly, limbs, join([low, high]), soil);
    // the moss breathes with what it grows on
    chest.add(alive[0].root);
    root.add(alive[1].root);
    const small = smallLumps(CROWD.climb);
    root.add(small.root);
    alive.push(small);
    const veil = mist(root, [
      [-13, 0.9, -1.2, 9, 1.9, 0.75],
      [-1, 0.3, -1.1, 6, 0.55, 0.6],
      [7, 0.35, -1.1, 6, 0.6, 0.65],
      [16, 0.9, -1.2, 9, 2, 0.75],
      [24, 1.6, -7, 11, 3, 0.8],
      [-20, 1.8, -8, 11, 3, 0.8],
      [2, 2.2, -14, 26, 4.2, 0.8],
      [10, 9.6, -2.4, 4, 0.7, 0.2],
    ]);
    const air = sky(stage.renderer, NIGHT);
    root.add(air.root[0], foreground('climb')); // no sun, no rays
    let beat = -1;
    return {
      // the haze begins behind the sleeper, however far back the eye stands
      relight(w, l) {
        const z = stage.camera.position.z;
        l.fog.near = z + 7;
        l.fog.far = z + 78;
      },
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

          q.stem.scale.y = q.tall + dy;
          q.m.scale.set(1 + 0.4 * (q.sq + d), 1 - q.sq - d, 1 + 0.4 * (q.sq + d));
          LAMPS[q.i].set(q.c.u, q.c.y + dy + 0.1, 0.1, 1);
        }
        // the breath: what he stands on moves smoothly, the pore and its puffs on twos
        const b = level.wakeBreath(w),
          wk = w.flags.wake ?? 0,
          still = wk > 0 && wk < level.WAKE.shut;
        lift.position.y = w.groups.chest?.dy ?? 0;
        chest.scale.set(1 + 0.012 * b, 1 + 0.018 * b, 1 + 0.05 * b);
        chest.position.set(-2.5 * 0.012 * b, 0, 5 * 0.05 * b);
        const t = Math.floor(w.t * 12) / 12,
          p = level.phase(t),
          gathering = !still && p > 0.38 && p < P.from ? (p - 0.38) / (P.from - 0.38) : 0,
          blowing = !still && p >= P.from && p < P.to + 0.12;
        pore.scale.setScalar(1 + 0.28 * gathering - (blowing ? 0.12 : 0));
        LAMPS[5].set(P.u, P.y + 0.3, 0, 0.7 + 0.8 * gathering + (blowing ? 0.9 : 0));
        more(w, f);
        air.update(stage.camera.position, f.t);
        stand(level.shell, w);
        for (const b of alive) b.update(w, f);
        if (f.beat === beat) return;
        beat = f.beat;
        veil(
          t,
          Array.from({ length: 9 }, (_, i) => {
            // while it draws breath a few wisps are drawn in; as it lets go, puffs go up, to both sides of him
            const side = i % 2 ? 1 : -1,
              k = blowing ? ((p - P.from) / (P.to + 0.12 - P.from)) * 1.5 - i * 0.06 : 0,
              drawn = gathering && i < 5 ? (gathering * 1.8 + i * 0.2) % 1 : 0;
            if (drawn > 0)
              return [P.u + side * (1.2 + i * 0.12) * (1 - drawn), P.y + 0.15 + (i % 3) * 0.3 * (1 - drawn), 0.24, 0.5];
            return k > 0 && k < 1
              ? [
                  P.u + side * (0.5 + 0.5 * k + 0.06 * i),
                  P.y + 0.2 + k * (2.4 + (i % 3) * 0.6),
                  0.35 + 0.8 * k,
                  0.8 * (1 - k),
                ]
              : [0, 0, 0, 0];
          }),
        );
      },
    };
  },
};
