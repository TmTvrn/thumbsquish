/**
 * The fourth level, after art/thumbsquish/look-1/L6.png: pale salt the wind has cut into long sweeping scoops, dishes of mother-of-pearl, old red crusts with frost on them.
 * One country, but every place of it has its own hour and its own salt (MOODS): a noon that warms nobody, a late day of shell, the red insides of the domes, a white evening, a white night and what comes after it.
 */
// @ts-nocheck
import { uniform } from 'three/tsl';
import { hide } from '../materials/living';
import { carvedClay, cut, dunes, flowOf, paintCut, scoop, type Cut } from '../salt/carved';
import { pearl } from '../salt/clays';
import { saltSky, type Hour } from '../salt/skies';
import { bumps, heaps, heightOn, net, skinned, step } from './field';
import { colours, lay, over } from './shapes';
import { skin } from './skin';
import { button, cap, pool, pour, running, scene, thorns } from './stock';
import type { Land } from './world';

const [WHITE, PEACH, RED, OLDRED, PEARL, PINK, SEA, DARKRED, SOFT] = colours('#faf3ea', '#e6c4b0', '#96402f', '#662a22', '#f1e2d6', '#eab1a2', '#a9d0ca', '#401713', '#d79a78'); // prettier-ignore

/** Old crust: brick red, laid down in thin leaves, wound the way it grew. */
export const OLD: Cut = { up: 0.42, run: 0.16, deep: 0.3, bend: 0.9, much: 0.27, seed: 21 };
const oldFlow = flowOf(OLD);
export const oldCut = cut(OLD);
export const crust = (x, y, z, nx, ny, nz, o) => {
  const s = oldFlow(x, y, z),
    h = scoop(s);
  lay(o, OLDRED, RED, step(0, 0.7, h + 0.3 * heaps(x * 0.5, y * 0.5, z * 0.5)));
  over(o, DARKRED, 0.5 * step(0, -0.8, ny));
  // frost on what looks up
  over(o, WHITE, 0.92 * step(0.72, 0.97, ny + 0.12 * bumps(x * 0.9, y, z * 0.9)));
  o.mix = s;
};
const shell = (x, y, z, nx, ny, nz, o) => {
  const s = Math.sin(6.28 * (x * 0.35 + z * 0.5 + y * 0.8 + 0.4 * bumps(x * 0.8, y, z)));
  lay(o, PEARL, PINK, step(0, 0.9, s));
  over(o, SEA, 0.7 * step(0.1, 0.9, -s));
  o.mix = 0;
};
/** The bowls that hang: salt has settled on them, and mother-of-pearl shows below. */
const settled = (x, y, z, nx, ny, nz, o) => {
  shell(x, y, z, nx, ny, nz, o);
  const s = step(0.3, 0.8, ny + 0.25 * bumps(x * 2.2, 4, z * 2.2));
  over(o, WHITE, s);
  o.mix = s;
};
/** The last soft clay there is: warm, wet, and plainly something else than salt. */
const damp = (x, y, z, nx, ny, nz, o) => {
  lay(o, SOFT, PEACH, step(-0.5, 0.7, bumps(x * 0.7, y * 0.35, z)) * 0.6);
  o.mix = 0;
};

/** It has slumped against the wall in fat lobes, and somebody has pushed his thumbs into it. */
const slumped = (b) => (x, y, z) => {
  const t = Math.min(1, Math.max(0, (y - b.y0) / (b.y1 - b.y0))),
    lobe = heaps(x * 0.42 + b.u0, y * 0.5, 3),
    end = 0.35 * bumps(y * 0.9, b.u0, 5),
    q = Math.max(
      b.u0 - 0.15 - x + end,
      x - b.u1 - 0.15 + end,
      b.y0 - 0.4 - y,
      y - b.y1 - 0.45 * bumps(x * 0.6, 9, b.u0),
    ),
    cx = Math.floor(x / 1.6),
    cy = Math.floor(y / 1.4);
  let thumb = 0;
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) {
      const a = cx + i,
        c = cy + j,
        dx = x - (a + 0.5 + bumps(a * 1.7 + 0.5, c * 2.3 + 0.5, 1)) * 1.6,
        dy = y - (c + 0.5 + bumps(a * 2.9 + 0.5, c * 1.3 + 0.5, 6)) * 1.4,
        turn = 1.2 * bumps(a * 3.1, c * 1.9, 2),
        p = dx * Math.cos(turn) + dy * Math.sin(turn),
        w = dy * Math.cos(turn) - dx * Math.sin(turn);
      // here a thumb, there none
      if (bumps(a * 2.3 + 0.3, c * 3.7 + 0.4, 9) < 0.12)
        thumb = Math.max(thumb, Math.exp(-(p * p) / 0.09 - (w * w) / 0.2));
    }
  const thick = 0.62 + 0.62 * lobe + 0.3 * (1 - t) ** 2 - 0.2 * thumb,
    e = Math.abs(z + 1.8) - thick;
  return (Math.hypot(Math.max(q + 0.45, 0), Math.max(e + 0.45, 0)) + Math.min(0, Math.max(q, e) + 0.45) - 0.45) * 0.75;
};

/** What he pulls out of it: a fat roll, flat where he runs, its lip bulging over, and what was too much has run down under it. */
function roll(path, depth) {
  const P = path[0][0] < path[path.length - 1][0] ? path : [...path].reverse(),
    [l, r] = [P[0][0], P[P.length - 1][0]],
    ys = P.map((p) => p[1]),
    out = 0.92 * depth,
    f = (x, y, z) => {
      const h = heightOn(P, x),
        end = Math.min(1, Math.max(0, Math.min(x - l, r - x) / 0.5)),
        thick = 0.3 + 0.24 * end + 0.13 * bumps(x * 1.7, 2, z) + 0.1 * bumps(x * 4, 5, z * 2),
        lip = out + 0.1 * bumps(x * 1.3, 4, 1) + 0.06 * bumps(x * 3.7, 1, 1),
        // seen from its end it is a sausage, pressed flat on top
        body = Math.hypot(Math.max(0, z - lip + 0.24), (y - h + thick * 0.5) / 1.1) - thick * 0.52;
      return Math.max(body, y - h, l - 0.05 - x, x - r - 0.05, -1.7 - z) * 0.8;
    };
  return skinned(net(f, [l - 0.3, Math.min(...ys) - 1.1, -1.8], [r + 0.3, Math.max(...ys) + 0.25, out + 0.7], 0.15), f, damp, 0.6); // prettier-ignore
}

// ---- the clays, each made once for all the places
const made = {},
  once = (k, f) => (made[k] ??= f());
export const rope = () => once('rope', () => hide({ layer: 'rope', tint: '#8f7058', size: 0.9, rough: 0.95 }));
const CARVED = {
  bright: { frost: '#fdf9f2', pit: 2.5, line: 0.07, pages: 6, grain: 0.12 },
  warm: { frost: '#f9e6d9', pit: 3, line: 0.08, pages: 6, grain: 0.13 },
  red: { layer: 'brick', frost: '#f4e6da', dust: 0.55, grain: 0.75, pages: 5, line: 0.09, size: 2.6, leaf: 0.22, pit: 3, ledge: 0.85, cold: '#5f8f95', rim: 0.08 }, // prettier-ignore
  rubbed: { frost: '#dce6e6', pages: 6, line: 0.1, gloss: 0.4, grain: 0.2, bump: 0.7, pit: 2 },
  night: { frost: '#f4f8f6', line: 0.05, pages: 5, grain: 0.12, cold: '#9fc9cf', rim: 0.12, bump: 0.55 },
  // far off
  brightFar: { far: true, line: 0.08, pages: 4 },
  redFar: { far: true, layer: 'brick', line: 0.1, pages: 4, leaf: 0.4, cold: '#7fa0a0' },
};
export const salts = (k: keyof typeof CARVED) => once(k, () => carvedClay(CARVED[k]));
/** Red crust that moves keeps its layers. */
const movingRed = () => once('moving', () => carvedClay({ ...CARVED.red, local: true })),
  movingSalt = () => once('movingSalt', () => carvedClay({ ...CARVED.warm, local: true }));
export const pearly = () =>
  once('dish', () => skin({ layer: 'pearl', size: 1.8, rough: 0.2, bump: 0.6, own: 0.8 }, { layer: 'salt', size: 1, rough: 0.7, contrast: 0.3 }, { local: true, coat: 1 })); // prettier-ignore

/** 0: the white night. 1: the first morning. */
export const DAWN = uniform(0);
interface Mood {
  sky: Hour;
  then?: Hour;
  look: any;
  cut: Cut;
  tone: { crest: string; scoop: string; shade: string; top: string };
  clay: keyof typeof CARVED;
  /** everything here is old crust */ red?: boolean;
  far?: any;
  plants: { ball: string[]; stalk: string; often: number };
  near: [string, string];
  big?: number;
  bigTints?: [string, string, string];
  fly?: [string, string];
}
const cards = (warm, cold, dir) => [
  { dir, size: [0.6, 0.5], color: warm, power: 10 },
  { dir: [0.8, 0.5, 0.3], size: [0.8, 1], color: cold, power: 1.8 },
];
const base = {
  focus: { near: [10.5, 14.5], far: [26, 74], size: 0.0075 },
  exposure: 1,
};
const PLANTS = { ball: ['#cf9f8f', '#b57a6a', '#dfbcab'], stalk: '#8a5a4a' };
/** A field of dunes as a country's far land. */
const farOf = (rows, tone, o = {}, box = [-46, -8]) => {
  const D = dunes(rows, o),
    [crest, low, top] = colours(...tone);
  return {
    // where it comes as near as this it breaks off, or one would look in under it
    field:
      box[1] > -5
        ? (x, y, z) => Math.max(D.field(x, y, z), z - box[1] + 1.6 + 0.5 * bumps(x * 0.22, y * 0.3, 3))
        : D.field,
    box: [
      [-9 + (o.low ?? 0), box[0]],
      [Math.max(...rows.map((r) => r[1] + r[2])) + 1.5, box[1]],
    ],
    cell: o.cell ?? 0.85,
    peak: !!o.peak,
    paint: (x, y, z, nx, ny, nz, q) => {
      const s = D.flow(x, y, z),
        h = scoop(s);
      lay(q, low, crest, step(0, 0.8, h));
      over(q, top, 0.75 * step(0.55, 0.95, ny));
      // (where it is broken off no layers are drawn: they would run straight at us)
      q.mix = box[1] > -5 && z > box[1] - 2.4 ? 0 : s;
    },
  };
};
const MOODS: Record<string, Mood> = {
  /** Noon without warmth. A sky as hard as glass, and under it so flat and so wet that there are two of it. */
  flats: {
    sky: { low: '#e9f1ea', mid: '#7fc2c5', top: '#176675', threads: ['#eef7f2', 0.4], at: 0.075 }, // prettier-ignore
    look: {
      ...base,
      key: { dir: [-0.56, 0.74, 0.34], color: '#fff1da', power: 4 },
      rim: { dir: [0.7, 0.4, -0.6], color: '#d5f3f4', power: 1.8 },
      sky: { up: '#9acdd6', down: '#b09a8c', power: 1.05, hero: 1.4 },
      env: { up: '#2f7f8c', mid: '#cfe3dd', down: '#c9b5a6', power: 0.6, cards: cards('#fff0da', '#a5dadd', [-0.42, 0.78, 0.5]) }, // prettier-ignore
      fog: { color: '#bfdcd8', near: 30, far: 150 },
      back: '#bfdcd8',
      focus: { near: [10.5, 14.5], far: [30, 110], size: 0.0055 },
      bloom: { power: 0.2, from: 1.15 },
      vignette: 0.26,
    },
    cut: { up: 0.34, run: 0.17, deep: 0.3, bend: 1.3, much: 1.15, seed: 2 },
    tone: { crest: '#f8eee4', scoop: '#e6cbb9', shade: '#8fb8bd', top: '#fdf9f3' },
    clay: 'bright',
    plants: { ...PLANTS, often: 0.35 },
    near: ['#8a7a74', '#e9dccf'],
    fly: ['#b98a78', '#f0e4dc'],
  },
  /** Late, and the light lies along everything: the hour in which shell has all its colours. */
  shells: {
    sky: { low: '#f4d3bd', mid: '#7fb1b1', top: '#1f6d7a', side: ['#ffb898', 0.75], threads: ['#ffd9c4', 0.6], at: 0.085, glow: 0.3, sun: [-0.52, 0.03, 0.001, '#ff9f70', 0.5] }, // prettier-ignore
    look: {
      ...base,
      key: { dir: [-0.84, 0.44, 0.26], color: '#ffca9a', power: 4.7 },
      rim: { dir: [0.5, 0.4, -0.75], color: '#8fd8da', power: 2.6 },
      sky: { up: '#6fb2c0', down: '#a07c70', power: 0.92, hero: 1.6 },
      env: { up: '#3f8f98', mid: '#d9b6a2', down: '#8a5a4e', power: 0.7, cards: cards('#ffc79c', '#7fd0d0', [-0.8, 0.44, 0.42]) }, // prettier-ignore
      fog: { color: '#a9bfbb', near: 27, far: 112 },
      back: '#a9bfbb',
      bloom: { power: 0.28, from: 1 },
      vignette: 0.42,
    },
    cut: { up: 0.33, run: 0.2, deep: 0.32, bend: 1.7, much: 1, seed: 9 },
    tone: { crest: '#f1d9c8', scoop: '#d4a28c', shade: '#86a9ae', top: '#f6e2d4' },
    clay: 'warm',
    far: farOf([[-15, -3.4, 1.3, 46, 1], [-26, -0.6, 2, 61, 4], [-40, 2, 2.4, 83, 2]], ['#f0dfd2', '#b9aaa2', '#fbf0e6'], { peak: true, low: -13, drop: (x) => -6.5 * step(70, 98, x) }, [-46, -3.9]), // prettier-ignore
    plants: { ...PLANTS, often: 0.45 },
    near: ['#7a4e42', '#eac2ac'],
    big: 9,
    bigTints: ['#e3d2c6', '#d9bfb0', '#d3bfb2'],
    fly: ['#b98a78', '#f8e4dc'],
  },
  /** In the domes it is always the same hour. The light comes through the holes. */
  crusts: {
    sky: { low: '#f3d9c4', mid: '#a9c4bf', top: '#3d8a92', side: ['#ffc7a4', 0.7], threads: ['#f7e6d8', 0.5], at: 0.12 }, // prettier-ignore
    look: {
      ...base,
      key: { dir: [-0.62, 0.66, 0.5], color: '#ffe0bf', power: 4.1 },
      rim: { dir: [0.5, 0.6, -0.6], color: '#9fe0e2', power: 2.8 },
      sky: { up: '#8fbfc4', down: '#7a3c30', power: 1.15, hero: 1.35 },
      env: { up: '#5f9ba0', mid: '#a86a58', down: '#4a1f1a', power: 0.55, cards: cards('#ffdcb8', '#8fd8da', [-0.62, 0.66, 0.5]) }, // prettier-ignore
      fog: { color: '#cdb9ab', near: 27, far: 128 },
      back: '#cdb9ab',
      bloom: { power: 0.3, from: 0.95 },
      vignette: 0.5,
    },
    cut: OLD,
    tone: { crest: '#a4452f', scoop: '#6d2a20', shade: '#401713', top: '#faf3ea' },
    clay: 'red',
    red: true,
    far: farOf([[-24, -7.2, 1, 41, 6], [-42, -5.4, 1.5, 67, 2], [-66, -3, 2, 93, 4]], ['#ead5c6', '#a8705e', '#fbf0e6'], { cell: 1.5, low: -6 }, [-74, -16]), // prettier-ignore
    plants: { ball: ['#e8d3c4', '#d9a893', '#f0e2d6'], stalk: '#7a3f34', often: 0.4 },
    near: ['#3a1511', '#a35340'],
    fly: ['#d9b09c', '#f8ece2'],
  },
  /** White evening. No wind at all. Everything that could move has been seen to. */
  hush: {
    sky: { low: '#ffd2ba', mid: '#c9c4c2', top: '#5a8f9c', side: ['#ffb898', 0.7], at: 0.12, glow: 0.3, sun: [0.17, 0.105, 0.036, '#ffdcc0', 0.5] }, // prettier-ignore
    look: {
      ...base,
      focus: { near: [10.5, 14.5], far: [32, 100], size: 0.005 },
      key: { dir: [0.62, 0.42, 0.52], color: '#ffcfa8', power: 2.7 },
      rim: { dir: [0.3, 0.35, -0.85], color: '#ffc7a8', power: 3 },
      sky: { up: '#96c4d0', down: '#b8a098', power: 1, hero: 1.4 },
      env: { up: '#7fb0ba', mid: '#f0d3c4', down: '#9f8f8a', power: 0.65, cards: cards('#ffe0c4', '#9fd2d8', [0.62, 0.42, 0.52]) }, // prettier-ignore
      fog: { color: '#dcc6bd', near: 28, far: 100 },
      back: '#dcc6bd',
      bloom: { power: 0.3, from: 1.05 },
      exposure: 0.92,
      vignette: 0.34,
    },
    cut: { up: 0.3, run: 0.05, deep: 0.16, bend: 0.8, much: 0.5, seed: 4 },
    tone: { crest: '#dfe3e0', scoop: '#cfc0b6', shade: '#86aab2', top: '#d9e4e4' },
    clay: 'rubbed',
    far: farOf([[-52, 1.2, 1.4, 90, 1]], ['#f2ebe3', '#dfd3c9', '#fffaf4'], { cell: 1.2, folds: 0.25 }, [-62, -44]), // prettier-ignore
    plants: { ...PLANTS, often: 0 },
    near: ['#b5a9a2', '#f4ece4'],
  },
  /** It does not get dark, it only gets quiet; and then, for the first time, it gets light. */
  polish: {
    sky: {
      low: '#8fb9ba',
      mid: '#326a78',
      top: '#0c2c3b',
      threads: ['#7fb4bb', 0.3],
      stars: 1.5,
      at: 0.17,
      glow: 0.12,
    },
    then: { low: '#ffc48a', mid: '#f3a184', top: '#6fa5ad', threads: ['#fff0d6', 0.85], at: 0.13, glow: 0.35 },
    look: {
      ...base,
      focus: { near: [14, 19], far: [36, 100], size: 0.0065 },
      key: { dir: [0.42, 0.66, 0.6], color: '#cfe9f2', power: 2.9 },
      rim: { dir: [-0.5, 0.4, -0.75], color: '#a5e4ea', power: 3.4 },
      sky: { up: '#5597ac', down: '#44565c', power: 1.4, hero: 1.7 },
      env: { up: '#1f4a5a', mid: '#8fb9ba', down: '#3a4a4e', power: 0.55, cards: cards('#ffe2bf', '#9fdce2', [0.42, 0.66, 0.6]) }, // prettier-ignore
      fog: { color: '#5f8f98', near: 26, far: 104 },
      back: '#5f8f98',
      bloom: { power: 0.34, from: 0.95 },
      vignette: 0.42,
    },
    cut: { up: 0.42, run: 0.13, deep: 0.28, bend: 1.1, much: 0.8, seed: 13 },
    tone: { crest: '#eef1ec', scoop: '#ced6d3', shade: '#9fbec4', top: '#fbfdfa' },
    clay: 'night',
    far: farOf([[-20, -3.2, 1.2, 52, 3], [-34, -1.2, 1.5, 77, 5], [-50, 0.6, 1.4, 99, 1]], ['#eaeeea', '#b9c4c4', '#fbfdfa'], {}, [-57, -8]), // prettier-ignore
    plants: { ...PLANTS, often: 0 },
    near: ['#16323c', '#7fa9ae'],
  },
};
/** The country as it is in one of its places. */
export const saltOf = (id: string): Land & { paint; cover } => {
  const q = MOODS[id] ?? MOODS.shells;
  const paint = q.red ? crust : paintCut(q.cut, Object.fromEntries(Object.entries(q.tone).map(([k, c]) => [k, colours(c)[0]]))); // prettier-ignore
  return {
    id: `salt-${id}`,
    look: q.look,
    paint,
    cover: () => salts(q.clay),
    make: () =>
      ({
        press: cut(q.cut),
        sits: true,
        round: 0.5,
        paint,
        cover: salts(q.clay),
        moving: q.red ? movingRed() : movingSalt(),
        special: (b) =>
          b.clay === 'glazed' ? { paint: shell, cover: once('shining', () => pearl({ much: 0.9 })) } : null,
        far: q.far,
        farCover: salts('brightFar'),
        dish: { cover: pearly(), paint: settled, thick: 0.7, press: (x, y, z) => 0.03 * Math.sin(14 * Math.hypot(x * 0.4, z)) }, // prettier-ignore
        rope: rope(),
        soft: {
          cover: once('soft', () => skin({ layer: 'skin', size: 2.6, rough: 0.4, bump: 0.5, own: 0, contrast: 0.3 }, { layer: 'skin', size: 1.6, rough: 0.35 }, { coat: 0.7 })), // prettier-ignore
          paint: damp,
          shape: slumped,
        },
        ridge: roll,
        water: (x0, x1) => pool(x0, x1, { layer: 'water', tint: '#4f8a90', size: 6, rough: 0.06, bump: 1.6, coat: 1, contrast: 0.4 }, 0.06), // prettier-ignore
        fall: (wide, y0, y1, i) =>
          pour({ wide, y0, y1, seed: i }, damp, skin({ layer: 'salt', size: 1.2, rough: 0.6, bump: 0.8 }, { layer: 'salt', size: 1.2, rough: 0.6 }, { then: running(2.4, i, 0.5) })), // prettier-ignore
        thing(kind, w, seed) {
          if (kind === 'sponge') return cap(w, seed, shell, pearly(), 0.02);
          if (kind === 'plate') return button(w, crust, movingRed());
          return thorns(seed, once('spike', () => hide({ layer: 'pearl', tint: '#d8e2e4', size: 0.8, rough: 0.2, coat: 1 }))); // prettier-ignore
        },
        around(o) {
          return scene(o, {
            air: saltSky(q.sky, q.then, q.then && DAWN),
            gate: { press: (x, y, z) => 0.8 * oldCut(x, y, z), paint: crust, cover: salts('red'), rim: 0.4, rimPaint: crust, rimCover: salts('red'), cell: 0.22 }, // prettier-ignore
            plants: q.plants,
            big: q.big ?? 0,
            near: q.near,
            bigTints: q.bigTints,
            fly: q.fly,
            name: { layer: 'brick', tint: '#9a4234', size: 1.2, rough: 0.8, bump: 1.4 },
          });
        },
      }) as any,
  };
};
export const salt = saltOf('shells');
