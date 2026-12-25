/**
 * The canyon, after L1. Shapes are traced from the painting (trace.ts, shapes.ts), clays in clay.ts, the sky in sky.ts, wood and rope in bridge.ts.
 * Everything of clay near him is one mesh, everything far away another.
 */
// @ts-nocheck
import { Group, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { damp } from '../../../core/math';
import type { Place, Look } from '../place';
import { bigOne, drifters, moss, sprouts } from '../../life';
import { biggestChunk } from '../../level/cup';
import { matter } from '../../materials/matter';
import { dice, join, noise, planted, rope, spots, v3 } from '../../sculpt';
import { softNoise } from '../../materials/noise';
import { AT, clays, THUD, WHO } from './clay';
import { bridge, DIP, LOAD, longRope, postMat, ropeMat, stiff, woodMat } from './bridge';
import { level, sag, shell } from './level';
import { createMarks } from './marks';
import { ground, hanging, hill, peak, plate, rock, seamLine, settle, STANDS, stone, tone, tunnel } from './shapes';
import { sky } from './sky';
import { way } from './way';
import { lowHollow } from './hollow';
import { startBeat } from './start';
import { buildCrust } from '../../friends/crust';
import { LADY, ladyOf } from './lady';
import { at, EYE } from './trace';
import { foreground } from '../../life/foreground';
import { CROWD } from '../../life/crowd';
import { smallLumps } from '../../life/small';

const { attribute, mix, positionWorld, smoothstep, vec3 } = TSL as any;
const look: Look = {
  key: { dir: [-0.72, 0.6, 0.38], color: '#ffcd9c', power: 4.7 },
  rim: { dir: [0.75, 0.3, -0.5], color: '#7f9fc4', power: 0.8 },
  sky: { up: '#8f9ac0', down: '#94584c', power: 1.45, hero: 1.3 },
  env: {
    up: '#4a6a7c',
    mid: '#a98478',
    down: '#5a2a1e',
    power: 0.45,
    cards: [
      { dir: [-0.7, 0.62, 0.42], size: [0.5, 0.5], color: '#ffd09a', power: 14 },
      { dir: [0.8, 0.4, 0.3], size: [0.8, 1.2], color: '#6f9cb8', power: 1.2 },
    ],
  },
  fog: { color: '#80757d', near: 21, far: 90 },
  back: '#6e5a5c',
  focus: { near: [10.5, 14.5], far: [20, 48], size: 0.013 },
  bloom: { power: 0.25, from: 1.1 },
  exposure: 1,
  vignette: 0.5,
};
const OCHRE = '#8e5426',
  BRICK = '#8c4a45',
  OX = '#5a3239';
const near = () =>
  clays(
    [
      { to: 0.52, layer: 'ochre', tint: OCHRE, size: 2.3, rough: 0.44 },
      { to: 1.3, layer: 'brick', tint: BRICK, size: 2.3, rough: 0.66 },
      { to: 2.1, layer: 'oxblood', tint: OX, size: 2.3, rough: 0.7 },
      { to: 10, layer: 'oxblood', tint: '#472730', size: 2.3, rough: 0.75 },
      { to: AT.ledge + 0.3, layer: 'ochre', tint: '#d68a48', size: 2.3, rough: 0.46 },
      { to: AT.ledge + 10, layer: 'brick', tint: '#e88e58', size: 2.3, rough: 0.55 },
      { to: AT.rock + 3.05, layer: 'brick', tint: '#93483a', size: 2.3, rough: 0.6 },
      { to: AT.rock + 4.2, layer: 'brick', tint: '#7c3a33', size: 2.3, rough: 0.62 },
      { to: AT.rock + 4.9, layer: 'ochre', tint: '#ab6a30', size: 2.3, rough: 0.55 },
      { to: AT.rock + 19, layer: 'brick', tint: '#904238', size: 2.3, rough: 0.62 },
    ],
    { pits: 1, top: '#c17c3c' },
  );
const far = () =>
  clays(
    [
      ...[
        ['#b07a58', 0.13],
        ['#7e4c42', 0.62],
        ['#59312f', 1.05],
        ['#875a48', 1.28],
        ['#52302f', 2.2],
        ['#6c4640', 2.5],
        ['#482b2e', 3.9],
        ['#5c3d40', 4.2],
        ['#3e282e', 19],
      ].map(([tint, to], i) => ({ to: AT.hill + to, layer: i % 2 ? 'oxblood' : 'brick', tint, size: 9, rough: 0.85 })),
      ...[
        ['#8a5a4a', 2.4],
        ['#bd7f4c', 3.1],
        ['#7c4a42', 4.3],
        ['#b8743f', 5.2],
        ['#74443e', 6.6],
        ['#ac6c44', 7.5],
        ['#6a3f3c', 9],
        ['#94583e', 9.8],
        ['#5e3a3a', 40],
      ].map(([tint, to], i) => ({ to: AT.peak + to, layer: i % 2 ? 'ochre' : 'brick', tint, size: 14, rough: 0.85 })),
    ],
    { far: true, seam: 0.6 },
  );

/** What the big one does with its day: stands where L1 has it, takes a few steps, turns round, wanders back. [seconds, how it turns by the end, does it walk, does it look for him]. */
const DAY: [number, number, number, number][] = [
  [15, 0, 0, 0],
  [8, 0, 0, 1],
  [6, 0, 1, 0],
  [9, 0, 0, 1],
  [9, -Math.PI, 0.7, 0],
  [11, -Math.PI, 1, 0],
  [6, -Math.PI, 0, 0],
  [9, -2 * Math.PI, 0.7, 0],
  [5, -2 * Math.PI, 1, 0],
];
const amble = (x0: number, z0: number) => {
  let i = 0,
    t = 0,
    turn = 0;
  const at = v3(0, 0);
  return (b, w, dt) => {
    const [T, to, walk, seek] = DAY[i],
      from = DAY[(i + DAY.length - 1) % DAY.length][1] % (2 * Math.PI),
      k = Math.min(1, (t += dt) / T),
      e = k * k * (3 - 2 * k);
    turn = from + (to - from) * e;
    b.walk = damp(b.walk, walk, 1.5, dt);
    const p = b.root.position,
      v = b.speed * b.walk * 0.86 * dt;
    b.root.rotation.y = turn;
    p.x += Math.cos(turn) * v;
    p.z -= Math.sin(turn) * v;
    if (i > 6 || !i) {
      p.x = damp(p.x, x0, 0.25, dt);
      p.z = damp(p.z, z0, 0.25, dt);
    }
    b.look = seek ? b.root.worldToLocal(at.set(w.hero.u, w.hero.y + 0.6, 0)).toArray() : null;
    if (k >= 1) {
      t = 0;
      i = (i + 1) % DAY.length;
    }
  };
};
/** The tunnel's wall: cool, smoothed by whoever went through, a little sky on it near the mouth, then nothing. */
const deep = () => {
  const m = matter({ layer: 'oxblood', tint: '#1c2028', size: 1.6, bump: 1.2, rough: 0.8, vertexColors: true }),
    v = attribute('color', 'vec3').x,
    x = smoothstep(9.9, 11.3, positionWorld.x),
    s = softNoise(
      vec3(positionWorld.x.mul(2), positionWorld.y.mul(7).add(positionWorld.z.mul(3)), positionWorld.z.mul(5)),
    )
      .mul(0.3)
      .add(1);
  m.emissiveNode = vec3(0.012, 0.021, 0.034).mul(v).mul(x.mul(0.9).add(0.1)).mul(s);
  return m;
};
/** The big one belongs to this evening: ochre on its back, dusk under its belly. */
const dusk = (b) => {
  const seen = new Set();
  b.root.traverse((q) => {
    const m = q.material;
    if (!m?.colorNode || seen.has(m)) return;
    seen.add(m);
    m.colorNode = vec3(m.colorNode.rgb ?? m.colorNode).mul(
      mix(vec3(0.66, 0.76, 0.86), vec3(1.02, 1.08, 1.12), smoothstep(2.8, 7.6, positionWorld.y)),
    );
  });
};
export const canyon: Place = {
  ...level,
  look,
  painting: { file: 'L1', pos: EYE.pos, to: EYE.to, fov: EYE.fov, act: 'run' },
  camera: { back: 17, up: 2.3, high: 0.35, fov: 27, stop: [-13.4, 14.2, 2.2, 8] },
  async build(k) {
    const { root } = k,
      put = (g, m, cast = true) => {
        const q = new Mesh(g, m);
        q.castShadow = cast;
        q.receiveShadow = true;
        q.frustumCulled = false;
        root.add(q);
        return q;
      },
      d = dice(11);
    const grow = [
      [8, 556, -1.6, 1.95, 2],
      [222, 558, -1.9, 0.75, 3], // low: it stood behind his eyes
      [890, 372, -13, 1.6, 4],
      [70, 383, -0.55, 0.8, 5],
      [531, 266, -0.2, 0.72, 7],
    ]
      .map(([px, py, z, h, seed]) => {
        const p = at(px, py, z);
        return { x: p[0], y: p[1], z, h, seed };
      })
      .concat([
        { x: 12.6, y: 6.1, z: -2.4, h: 1.5, seed: 6 },
        { x: -9.3, y: 0, z: -1.9, h: 1.7, seed: 8 },
        { x: -12.4, y: 0, z: -1.6, h: 1.1, seed: 9 },
      ]);
    const boulders = [
      [74, 527, -2.0, 0.27],
      [42, 517, -2.3, 0.26],
      [119, 545, -1.6, 0.12],
      [30, 640, 1.62, 0.2],
      [1147, 580, 1.66, 0.155],
      [1040, 526, -0.75, 0.13],
      [345, 366, -12, 0.55],
      [595, 424, -12.4, 0.62],
      [1086, 526, -0.6, 0.07],
    ];
    STANDS.length = 0;
    for (const q of grow) if (q.y < 1 && q.z > -3) STANDS.push([q.x, q.z, 0.3 + 0.1 * q.h]);
    for (const [px, py, z, r] of boulders) if (z > -3 && z < 0) STANDS.push([at(px, py, z)[0], z, r * 1.5]);
    for (const [x, r] of [
      [-11.2, 0.34],
      [-10.7, 0.2],
      [-13.1, 0.42],
    ])
      STANDS.push([x, -1.9, r * 1.5]);
    // ---- clay
    const [left, right] = ground().map((g, i) =>
        settle(g, shell.ledges.find((l) => l.id === ['ground', 'far'][i]).path),
      ),
      big = rock(),
      h1 = hanging(-2.57, 2.39, 1.69, 1.0, 0.98, 1),
      h2 = hanging(1.27, 3.79, 1.38, 0.95, 0.96, 2);
    const clay = near();
    put(join([big, h1, h2]), clay);
    put(join([left, right]), clay, false); // the ground has nothing under it to shade

    put(tunnel(), deep(), false);
    // ---- how he is played, scratched where each move is first of use
    await k.rest();
    const marks = createMarks({ ground: left, hang1: h1, hang2: h2 });
    root.add(marks.mesh);
    // ---- far away
    const hills = [
      hill({
        z: -11,
        seed: 1,
        size: 1.6,
        cols: 120,
        rows: 24,
        crest: [
          [-900, 330],
          [-640, 372],
          [-430, 335],
          [-200, 362],
          [0, 357],
          [90, 356],
          [200, 351],
          [300, 352],
          [360, 364],
          [430, 398],
          [500, 423],
          [560, 437],
          [630, 440],
          [700, 428],
          [770, 402],
          [840, 379],
          [900, 372],
          [970, 373],
          [1080, 392],
          [1250, 420],
          [1420, 385],
          [1600, 400],
          [1900, 360],
        ],
      }),
      hill({
        z: -19,
        seed: 4,
        size: 1.6,
        crest: [
          [-700, 330],
          [-400, 300],
          [-150, 345],
          [0, 372],
          [200, 400],
          [330, 408],
          [430, 400],
          [520, 392],
          [600, 372],
          [660, 364],
          [730, 368],
          [800, 376],
          [900, 372],
          [1000, 380],
          [1150, 350],
          [1350, 372],
          [1600, 330],
          [1900, 360],
        ],
        out: 6,
      }),
      hill({
        z: -28,
        cols: 80,
        rows: 22,
        seed: 7,
        size: 2.0,
        crest: [
          [-700, 320],
          [-350, 290],
          [-120, 330],
          [60, 330],
          [220, 340],
          [330, 338],
          [400, 326],
          [470, 308],
          [540, 300],
          [600, 296],
          [680, 302],
          [760, 322],
          [840, 340],
          [960, 342],
          [1100, 316],
          [1300, 330],
          [1550, 290],
          [1900, 330],
        ],
        out: 8,
      }),
      hill({
        z: -42,
        cols: 70,
        rows: 20,
        seed: 9,
        size: 3,
        crest: [
          [-600, 300],
          [-300, 268],
          [-100, 296],
          [0, 280],
          [40, 278],
          [110, 300],
          [220, 306],
          [330, 306],
          [420, 296],
          [520, 304],
          [640, 326],
          [800, 340],
          [1000, 330],
          [1200, 296],
          [1400, 312],
          [1650, 270],
          [1900, 300],
        ],
        out: 10,
      }),
    ];
    put(join([...hills, ...peak()]), far(), false).receiveShadow = false;
    // ---- the bridge, the ropes, the dish
    const B = bridge(sag),
      wood = woodMat(),
      string = ropeMat();
    put(B.wood, wood);
    put(B.posts, postMat());
    const hung = [
      [-2.98, 2.3, -0.5, 0.02],
      [-1.59, 2.3, -0.5, 0.05],
      [0.86, 3.7, -0.45, 0.03],
      [2.0, 3.7, -0.45, 0.02],
    ].map(([x, y, z, lean]) =>
      stiff(
        longRope([
          [x, y, z],
          [x + lean * 2, y + 3, z - 0.05],
          [x + lean * 5, y + 7, z - 0.1],
          [x + lean * 9, 20, z - 0.1],
        ]),
      ),
    );
    put(join(B.ropes), string);
    put(join(hung), ropeMat(true), false);
    const dish = new Group();
    root.add(dish);
    const disc = plate(1.0, 0.72);
    disc.translate(4.68, 3.41, 0);
    const Z = -0.4,
      y0 = 4.24,
      D = new Mesh(
        disc,
        matter({
          layer: 'copper',
          tint: '#6a3a2c',
          size: 1.3,
          contrast: 1.5,
          by: 'local',
          rough: 0.55,
          bump: 1.3,
          wet: 0.12,
        }),
      ),
      S = new Mesh(
        join([
          rope(
            [
              [4.68, y0 + 0.06, Z],
              [4.45, 3.86, Z + 0.03],
              [4.12, 3.38, Z + 0.06],
            ],
            0.06,
          ),
          rope(
            [
              [4.68, y0 + 0.06, Z],
              [4.92, 3.86, Z - 0.03],
              [5.28, 3.38, Z - 0.02],
            ],
            0.06,
          ),
        ]),
        ropeMat(true),
      );
    for (const q of [D, S]) {
      q.castShadow = q === D;
      q.receiveShadow = true;
      q.frustumCulled = false;
      dish.add(q);
    }
    const drops = join(
        Array.from({ length: 9 }, (_, i) => {
          const g = stone(0.017 + 0.012 * d(), i + 60, 8);
          g.scale(0.8, 1.7, 0.8);
          g.translate(
            4.68 + (i / 8 - 0.5) * 1.35 + 0.05 * d(),
            3.2 - 0.02 * d(),
            0.42 * Math.sqrt(1 - ((i / 4 - 1) * 0.9) ** 2),
          );
          return g;
        }),
      ),
      dew = new MeshStandardNodeMaterial({ color: '#d8b8a8', roughness: 0.08, metalness: 0.4 });
    dish.add(new Mesh(drops, dew));
    const hollow = way();
    root.add(hollow.root);
    // ---- stones: grey boulders, tan pebbles, a few sunk into the wall
    const rocks = [],
      crumbs = [],
      lay = (r, p, seed) => {
        const g = stone(r, seed, p[2] < -5 ? 16 : r > 0.12 ? 24 : r > 0.05 ? 12 : 7);
        g.translate(...p);
        const c =
          r < 0.12
            ? [
                [2.9, 1.7, 0.8],
                [1.9, 0.9, 0.6],
                [1.3, 1.15, 1.05],
                [3.1, 2.0, 1.1],
              ][seed % 4]
            : [
                [1, 0.98, 1],
                [1.25, 0.92, 0.8],
                [0.8, 0.85, 0.92],
              ][seed % 3];
        (r < 0.07 ? crumbs : rocks).push(
          tone(g, (x, y) => {
            const s = 0.55 + 0.45 * Math.min(1, Math.max(0, (y - p[1] + r * 0.6) / r));
            return c.map((v) => v * s);
          }),
        );
      };
    for (const [px, py, z, r] of boulders) {
      const p = at(px, py, z);
      if (z < 0 && z > -5) p[1] = (p[0] > 5 ? 0.78 : 0) + r * 0.45;
      lay(r, p, Math.round(px));
    }
    for (let i = 0; i < 46; i++) {
      const s = i % 2 ? -13.5 + d() * 15.4 : 7.4 + d() * 6.8,
        z = -1.15 - d() * 1.1;
      if (s > 9.2 && z < -0.9) continue;
      lay(0.03 + 0.08 * d() ** 2, [s, s < 3 ? 0.02 : 0.79 + (s > 10 ? 0.06 : 0), z], i);
    }
    for (let i = 0; i < 230; i++) {
      const x = i % 5 < 3 ? -13.5 + d() * 15.7 : 7.2 + d() * 7,
        z = i % 4 ? 0.3 + d() * 1.05 : -1.3 + d() * 1.6,
        r = 0.012 + 0.024 * d() ** 2.5;
      lay(r, [x, (x < 3 ? 0.012 : 0.77 + 0.09 * Math.min(1, Math.max(0, (x - 9.6) / 0.9))) + r * 0.3, z], i);
    } // crumbs
    for (const [x, y, r] of [
      [-9.6, -0.9, 0.2],
      [-12.1, -1.5, 0.26],
      [-7.2, -1.35, 0.13],
      [12.6, -0.6, 0.2],
      [-0.4, -1.6, 0.12],
      [-11.2, 0.12, 0.34],
      [-10.7, 0.1, 0.2],
      [-13.1, 0.1, 0.42],
    ])
      lay(r, [x, y, y > 0 ? -1.9 : 1.6], Math.round(x * 7) + 100);
    const pebble = matter({
      layer: 'shorestone',
      tint: '#776058',
      size: 1.2,
      rough: 0.45,
      contrast: 0.6,
      bump: 0.5,
      vertexColors: true,
    });
    put(join(rocks), pebble);
    put(join(crumbs), pebble, false); // too small to shade anything
    // ---- close to the lens: out of focus, below his feet
    const lens = [
      [-0.5, 1, 0.9],
      [230, 700, 0.55],
      [1140, 700, 0.42],
      [1222, 706, 0.33],
      [1262, 668, 0.3],
      [1268, 588, 0.2],
      [1266, 548, 0.17],
    ];
    const front = [
      [60, 860, 8, 0.95, 0.66, 0],
      [1140, 740, 8, 0.5, 0.5, 2],
      [1222, 722, 7.6, 0.45, 0.5, 1],
      [1300, 740, 7.4, 0.7, 0.42, 0],
      [1268, 600, 8, 0.26, 0.27, 3],
      [1264, 552, 7.8, 0.2, 0.2, 3],
    ].map(([px, py, z, r, h, c], i) => {
      const g = stone(1, i + 40, 30);
      g.scale(r, h * 1.2, r);
      g.translate(...at(px, py, z));
      return tone(g, (x, y, zz, ny) =>
        [
          [0.35, 0.62, 0.6],
          [1.05, 0.6, 0.55],
          [1.2, 0.9, 0.85],
          [0.45, 0.72, 0.66],
        ][c].map((v) => v * (0.6 + 0.4 * Math.max(0, ny))),
      );
    });
    const lensGeo = join(front);
    put(lensGeo, matter({ layer: 'brick', tint: '#5c403e', size: 1.6, rough: 0.6, vertexColors: true }), false);
    // ---- what lives here
    const beast = bigOne({ skin: 'clay', seed: 1 });
    beast.root.position.set(-8.4, 0.2, -21);
    beast.root.scale.setScalar(0.86);
    dusk(beast);
    beast.root.traverse((q) => {
      q.castShadow = false;
    }); // too far off for the sun's picture
    let thud = 0,
      fall = 0;
    beast.onStep = () => {
      fall -= 0.16;
    };
    const stroll = amble(beast.root.position.x, beast.root.position.z);
    const plants = sprouts(grow, 'berry', { detail: 18 });
    const seeds = drifters(
      [
        [960, 110, -4.5, 1.15],
        [912, 158, -4.8, 1.0],
      ]
        .map(([px, py, z, s]) => {
          const p = at(px, py, z);
          return { x: p[0], y: p[1], z, s };
        })
        .concat([
          { x: -6.6, y: 4.1, z: -1.4, s: 0.9 },
          { x: -10.4, y: 3.2, z: -1.2, s: 1 },
          // one sits on each hanging ledge, and goes up when he does
          { x: -1.75, y: 2.48, z: -0.5, s: 0.85, perch: true },
          { x: 0.6, y: 3.88, z: -0.5, s: 0.85, perch: true },
        ]),
      'seed',
    );
    const some = (g, n, keep, seed) => spots(g, n, keep, seed),
      patch = (list) => (s) => {
        let v = 0;
        for (const [x, z, rx, rz] of list) v = Math.max(v, 1 - Math.hypot((s.p.x - x) / rx, (s.p.z - z) / rz));
        return v > 0.12 * noise(s.p.x * 5, s.p.z * 5) + 0.15;
      };
    const flat = (s) => s.n.y > 0.75,
      L = patch([
        [-4.9, -1.5, 1.35, 0.9],
        [-3.6, -1.7, 0.9, 0.3],
        [-2.4, -1.9, 1.3, 0.5],
        [-3.65, 0.55, 0.6, 0.12],
        [1.55, -1.6, 0.95, 0.6],
        [2.15, -1.1, 0.35, 0.35],
        [2.2, 0.8, 0.3, 0.2],
        [-8.6, -1.8, 1.6, 0.6],
        [-11.6, -1.5, 1.5, 0.6],
        [-6.6, -2.0, 0.9, 0.3],
        [-0.3, -2.1, 0.8, 0.25],
      ]),
      R = patch([
        [7.1, 0.75, 0.42, 0.28],
        [7.35, -0.8, 0.5, 0.35],
        [8.2, -1.05, 0.5, 0.2],
        [8.9, -0.95, 0.35, 0.14],
        [9.35, -0.95, 0.25, 0.12],
        [11.7, -0.95, 0.7, 0.18],
        [13.2, -1.0, 0.9, 0.25],
      ]),
      T1 = (cx, cz, r, seed) => (s) =>
        s.n.y > 0.8 &&
        Math.hypot((s.p.x - cx) / r, (s.p.z - cz) / 0.85) < 0.95 &&
        s.p.z < 0.42 + 0.3 * noise(s.p.x * 3, seed) &&
        noise(s.p.x * 2.2, s.p.z * 2.2, seed) > -0.45;
    const crown = (s) => {
      if (Math.hypot(s.p.x - 10.9, s.p.y - 1.95) < 1.9) return false;
      const a = Math.atan2(s.p.y - 1.95, 10.5 - s.p.x),
        ragged = 0.32 * noise(a * 6, 2) + 0.16 * noise(a * 17, 5);
      return (
        (a > 1.27 && a < 1.95 && s.p.z < -2.35 + ragged && s.p.z > -3.5) ||
        (a > 0.84 && a < 1.17 && s.p.z < -2.8 + ragged * 0.6 && s.p.z > -3.6) ||
        (a > 2.15 && a < 2.6 && s.p.z < -2.4 + ragged && s.p.z > -3.6) ||
        Math.hypot(s.p.x - at(1183, 196, -1.1)[0], s.p.y - at(1183, 196, -1.1)[1]) < 0.17 + 0.05 * noise(s.p.x * 9, 3)
      );
    };
    const near1 = [
      ...some(left, 5800, (s) => flat(s) && L(s), 3),
      ...some(right, 4200, (s) => flat(s) && R(s), 4),
      ...some(h1, 420, T1(-2.57, 0, 1.6, 1), 5),
      ...some(h2, 340, T1(1.27, 0, 1.3, 2), 6),
    ];
    const near2 = [
      ...some(big, 7600, crown, 7),
      ...seamLine(big, AT.rock + 4.18, 0.14, 1.16, 420, 5),
      ...seamLine(big, AT.rock + 4.18, 2.35, 2.75, 90, 6),
    ];
    const greens = [
      moss(
        near1.filter((_, i) => i % 9), // a ninth of it does not show
        { size: [0.12, 0.24], seed: 1 },
      ),
      moss(near2, { size: [0.11, 0.23], seed: 4 }),
      moss(
        some(
          hills[0],
          700,
          (s) => {
            const p = s.p,
              X = p.x;
            return (
              s.band < AT.hill + 0.3 &&
              s.n.y > 0.3 &&
              noise(X * 0.55 + 4, p.z * 0.9, 6) > -0.02 &&
              ((X > at(365, 0, -11)[0] && X < at(545, 0, -11)[0]) ||
                (X > at(630, 0, -10)[0] && X < at(735, 0, -10)[0]) ||
                noise(X * 0.35, 3) > 0.34)
            );
          },
          8,
        ),
        { size: [0.13, 0.27], seed: 2 },
      ),
      moss(
        some(
          lensGeo,
          320,
          (s) =>
            s.n.y > -0.1 &&
            [
              [60, 0.95],
              [1300, 0.7],
            ].some(([px, r]) => Math.abs(s.p.x - at(px, 0, 7.5)[0]) < r),
          9,
        ),
        { size: [0.12, 0.22], seed: 3 },
      ),
    ];
    const life = [beast, plants, seeds, ...greens, lowHollow(), buildCrust(ladyOf, LADY), smallLumps(CROWD.canyon)];
    for (const b of life) root.add(b.root);
    for (const g of greens)
      g.root.traverse((q) => {
        q.castShadow = false;
      }); // its own dark feet are shadow enough
    const air = sky(k.stage.renderer);
    root.add(...air.root, foreground('canyon'));
    let dip = 0,
      was = [0, 0];
    return {
      // the haze begins behind where he walks, however far back the eye stands (an upright phone stands twice as far)
      relight(w, l) {
        const back = k.stage.camera.position.z;
        l.fog.near = back + 4;
        l.fog.far = back + 72;
      },
      update(w, f) {
        const h = w.hero,
          m = biggestChunk(w, 'canyon'),
          dt = f.dt;
        startBeat(w, dt);
        air.update(k.stage.camera.position, f.t);
        stroll(beast, w, dt);
        marks.update(w, f);
        fall += (-thud * 190 - fall * 5) * dt;
        thud = Math.max(-0.014, Math.min(0.014, thud + fall * dt));
        THUD.value = thud;
        dish.position.y = (w.groups.dish?.dy ?? 0) + thud + hollow.update(w, f);
        for (const b of life) b.update(w, f);
        [
          [h.on === 'bridge' || h.on === 'bridgeEntry', h.u],
          [m?.on === 'bridge' || m?.on === 'bridgeEntry', m?.x ?? 0],
        ].forEach(([on, x], i) => {
          was[i] = damp(was[i], on ? (i ? 0.01 : 0.012 + 0.0022 * h.size) : 0, 9, dt);
          LOAD[i].value.set(x, was[i]);
        });
        {
          const under = (x, y) => {
              let g = -99;
              for (const l of shell.ledges) {
                const p = l.path;
                if (x < p[0][0] || x > p[p.length - 1][0]) continue;
                for (let i = 0; i < p.length - 1; i++)
                  if (x <= p[i + 1][0]) {
                    const v =
                      p[i][1] +
                      ((x - p[i][0]) / (p[i + 1][0] - p[i][0])) * (p[i + 1][1] - p[i][1]) +
                      (l.group === 'dish' ? dish.position.y : 0);
                    if (v < y + 0.25) g = Math.max(g, v);
                    break;
                  }
              }
              return g;
            },
            g0 = under(h.u, h.y),
            g1 = m ? under(m.x, m.y) : -99;
          WHO[0].set(h.u, g0, 0.5, Math.max(0, 1 - (h.y - g0) / 1.6));
          WHO[1].set(m?.x ?? 0, g1, m?.r ?? 1, m ? Math.max(0, 1 - (m.y - g1) / 1.6) : 0);
        }
        const over = h.shell === 'canyon' && h.u > 2.2 && h.u < 7 && h.y < 1.3;
        dip = damp(dip, over ? 0.42 : 0, 4, dt);
        DIP.value = dip;
      },
    };
  },
};
