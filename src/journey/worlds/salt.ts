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
import { bumps, heaps, step } from './field';
import { colours, lay, over, ridgeOf } from './shapes';
import { skin } from './skin';
import { button, cap, pool, pour, running, scene, thorns } from './stock';
import type { Land } from './world';

const [WHITE, PEACH, RED, OLDRED, PEARL, PINK, SEA, DARKRED] = colours('#faf3ea', '#e6c4b0', '#a4452f', '#6d2a20', '#f1e2d6', '#eab1a2', '#a9d0ca', '#401713'); // prettier-ignore

/** Old crust: brick red, laid down in thin leaves, wound the way it grew. */
export const OLD: Cut = { up: 0.42, run: 0.16, deep: 0.3, bend: 0.9, much: 0.34, seed: 21 };
const oldFlow = flowOf(OLD);
export const oldCut = cut(OLD);
export const crust = (x, y, z, nx, ny, nz, o) => {
  const s = oldFlow(x, y, z),
    h = scoop(s);
  lay(o, OLDRED, RED, step(0, 0.7, h + 0.3 * heaps(x * 0.5, y * 0.5, z * 0.5)));
  over(o, DARKRED, 0.5 * step(0, -0.8, ny));
  // frost on what looks up
  over(o, WHITE, 0.92 * step(0.3, 0.75, ny + 0.25 * bumps(x * 0.9, y, z * 0.9)));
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
const damp = (x, y, z, nx, ny, nz, o) => {
  lay(o, PEACH, WHITE, step(-0.4, 0.5, bumps(x * 0.9, y * 0.4, z)));
  o.mix = 0;
};

// ---- the clays, each made once for all the places
const made = {},
  once = (k, f) => (made[k] ??= f());
export const rope = () => once('rope', () => hide({ layer: 'rope', tint: '#8f7058', size: 0.9, rough: 0.95 }));
const CARVED = {
  bright: { frost: '#fdf9f2', line: 0.07, pages: 6, grain: 0.12 },
  warm: { frost: '#fff4ea', line: 0.08, pages: 6, grain: 0.13 },
  red: { layer: 'brick', frost: '#f4e6da', dust: 0.6, grain: 0.55, pages: 7, line: 0.3, size: 2.2, cold: '#5f8f95', rim: 0.08 }, // prettier-ignore
  rubbed: { frost: '#fffdf8', pages: 5, line: 0.05, gloss: 0.55, grain: 0.1, bump: 0.45 },
  night: { frost: '#eef8f8', line: 0.08, pages: 6, grain: 0.12, cold: '#7fc0cc', rim: 0.16 },
  // far off
  brightFar: { far: true, line: 0.08, pages: 4 },
  redFar: { far: true, layer: 'brick', line: 0.3, pages: 6, cold: '#5f8f95' },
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
    field: D.field,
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
      q.mix = s;
    },
  };
};
const MOODS: Record<string, Mood> = {
  /** Noon without warmth. A sky as hard as glass, and under it so flat and so wet that there are two of it. */
  flats: {
    sky: { low: '#e9f1ea', mid: '#7fc2c5', top: '#176675', threads: ['#eef7f2', 0.4], at: 0.075 }, // prettier-ignore
    look: {
      ...base,
      key: { dir: [-0.42, 0.78, 0.5], color: '#fff3e0', power: 3.5 },
      rim: { dir: [0.7, 0.4, -0.6], color: '#d5f3f4', power: 1.8 },
      sky: { up: '#a9d6dc', down: '#b9a292', power: 1.45, hero: 1.1 },
      env: { up: '#2f7f8c', mid: '#cfe3dd', down: '#c9b5a6', power: 0.6, cards: cards('#fff0da', '#a5dadd', [-0.42, 0.78, 0.5]) }, // prettier-ignore
      fog: { color: '#bfdcd8', near: 30, far: 150 },
      back: '#bfdcd8',
      focus: { near: [10.5, 14.5], far: [30, 110], size: 0.0055 },
      bloom: { power: 0.2, from: 1.15 },
      vignette: 0.26,
    },
    cut: { up: 0.34, run: 0.17, deep: 0.3, bend: 1.3, much: 0.85, seed: 2 },
    tone: { crest: '#f8eee4', scoop: '#e6cbb9', shade: '#8fb8bd', top: '#fdf9f3' },
    clay: 'bright',
    plants: { ...PLANTS, often: 0.35 },
    near: ['#8a7a74', '#e9dccf'],
    fly: ['#b98a78', '#f0e4dc'],
  },
  /** Late, and the light lies along everything: the hour in which shell has all its colours. */
  shells: {
    sky: { low: '#f4d3bd', mid: '#7fb1b1', top: '#1f6d7a', side: ['#ffb898', 0.75], threads: ['#ffd9c4', 0.6], at: 0.085, sun: [-0.52, 0.03, 0.001, '#ff9f70', 0.4] }, // prettier-ignore
    look: {
      ...base,
      key: { dir: [-0.8, 0.44, 0.42], color: '#ffd9b4', power: 4 },
      rim: { dir: [0.5, 0.4, -0.75], color: '#8fd8da', power: 2.6 },
      sky: { up: '#7fbcc6', down: '#a98a80', power: 1.5, hero: 1.2 },
      env: { up: '#3f8f98', mid: '#d9b6a2', down: '#8a5a4e', power: 0.7, cards: cards('#ffc79c', '#7fd0d0', [-0.8, 0.44, 0.42]) }, // prettier-ignore
      fog: { color: '#a9bfbb', near: 27, far: 112 },
      back: '#a9bfbb',
      bloom: { power: 0.28, from: 1 },
      vignette: 0.42,
    },
    cut: { up: 0.33, run: 0.2, deep: 0.32, bend: 1.7, much: 0.95, seed: 9 },
    tone: { crest: '#f7e8dc', scoop: '#e0bba8', shade: '#8db4b8', top: '#fbf0e5' },
    clay: 'warm',
    far: farOf([[-15, -3.4, 1.3, 46, 1], [-26, -0.6, 2, 61, 4], [-40, 2, 2.4, 83, 2]], ['#f0dfd2', '#b9aaa2', '#fbf0e6'], { peak: true, low: -7, drop: (x) => -6.5 * step(70, 98, x) }), // prettier-ignore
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
      fog: { color: '#a98578', near: 24, far: 96 },
      back: '#a98578',
      bloom: { power: 0.3, from: 0.95 },
      vignette: 0.5,
    },
    cut: OLD,
    tone: { crest: '#a4452f', scoop: '#6d2a20', shade: '#401713', top: '#faf3ea' },
    clay: 'red',
    red: true,
    plants: { ball: ['#e8d3c4', '#d9a893', '#f0e2d6'], stalk: '#7a3f34', often: 0.4 },
    near: ['#3a1511', '#a35340'],
    fly: ['#d9b09c', '#f8ece2'],
  },
  /** White evening. No wind at all. Everything that could move has been seen to. */
  hush: {
    sky: { low: '#f3e6dc', mid: '#dfe3dd', top: '#8fb3b6', side: ['#f6cdb9', 0.55], at: 0.16, sun: [0.17, 0.115, 0.036, '#fff0dc', 0.42] }, // prettier-ignore
    look: {
      ...base,
      focus: { near: [10.5, 14.5], far: [30, 90], size: 0.006 },
      key: { dir: [-0.55, 0.6, 0.58], color: '#ffeedd', power: 2.7 },
      rim: { dir: [0.5, 0.35, -0.8], color: '#ffe2cf', power: 2.6 },
      sky: { up: '#cfe2e4', down: '#c9b8ad', power: 1.45, hero: 1.1 },
      env: { up: '#a9c6c8', mid: '#efe6dc', down: '#b5a49a', power: 0.7, cards: cards('#fff0e0', '#bfe0e2', [-0.55, 0.6, 0.58]) }, // prettier-ignore
      fog: { color: '#e3dfd6', near: 25, far: 76 },
      back: '#e3dfd6',
      bloom: { power: 0.3, from: 1.05 },
      vignette: 0.3,
    },
    cut: { up: 0.2, run: 0.02, deep: 0.1, bend: 0.35, much: 0.24, seed: 4 },
    tone: { crest: '#f6f0e8', scoop: '#e6dbd1', shade: '#9fb8bb', top: '#fffbf5' },
    clay: 'rubbed',
    far: farOf([[-52, 1.2, 1.4, 90, 1]], ['#f2ebe3', '#dfd3c9', '#fffaf4'], { cell: 1.2, folds: 0.25 }, [-62, -44]), // prettier-ignore
    plants: { ...PLANTS, often: 0 },
    near: ['#b5a9a2', '#f4ece4'],
  },
  /** It does not get dark, it only gets quiet; and then, for the first time, it gets light. */
  polish: {
    sky: { low: '#b9d3cf', mid: '#2f6472', top: '#0d2b3a', threads: ['#8fc4c8', 0.35], stars: 1.1, at: 0.1 },
    then: { low: '#ffd9a0', mid: '#f4a886', top: '#6fa5ad', threads: ['#fff0d6', 0.85], at: 0.13 },
    look: {
      ...base,
      focus: { near: [14, 19], far: [36, 100], size: 0.0065 },
      key: { dir: [0.42, 0.66, 0.6], color: '#cfe9f2', power: 2.9 },
      rim: { dir: [-0.5, 0.4, -0.75], color: '#a5e4ea', power: 3.4 },
      sky: { up: '#5f9fb2', down: '#4a5a5e', power: 1.7, hero: 1.4 },
      env: { up: '#1f4a5a', mid: '#8fb9ba', down: '#3a4a4e', power: 0.55, cards: cards('#ffe2bf', '#9fdce2', [0.42, 0.66, 0.6]) }, // prettier-ignore
      fog: { color: '#5f8f98', near: 26, far: 104 },
      back: '#5f8f98',
      bloom: { power: 0.34, from: 0.95 },
      vignette: 0.42,
    },
    cut: { up: 0.42, run: 0.13, deep: 0.28, bend: 1.1, much: 0.55, seed: 13 },
    tone: { crest: '#eef1ec', scoop: '#c3ccca', shade: '#6f9aa4', top: '#fbfdfa' },
    clay: 'night',
    far: farOf([[-20, -3.2, 1.2, 52, 3], [-34, -1.2, 1.5, 77, 5], [-50, 0.6, 1.4, 99, 1]], ['#eaeeea', '#b9c4c4', '#fbfdfa'], {}, [-57, -8]), // prettier-ignore
    plants: { ball: ['#d9c3b8', '#c9a596', '#e6dcd2'], stalk: '#8a7068', often: 0.4 },
    near: ['#16323c', '#7fa9ae'],
  },
};
/** The country as it is in one of its places. */
export const saltOf = (id: string): Land & { paint } => {
  const q = MOODS[id] ?? MOODS.shells;
  const paint = q.red ? crust : paintCut(q.cut, Object.fromEntries(Object.entries(q.tone).map(([k, c]) => [k, colours(c)[0]]))); // prettier-ignore
  return {
    id: `salt-${id}`,
    look: q.look,
    paint,
    make: () =>
      ({
        press: cut(q.cut),
        sits: true,
        round: 0.5,
        paint,
        cover: salts(q.clay),
        moving: q.red ? movingRed() : movingSalt(),
        special: (b) =>
          b.clay === 'glazed'
            ? { paint: shell, cover: once('shining', () => pearl({ much: 0.9 })) }
            : null,
        far: q.far,
        farCover: salts('brightFar'),
        dish: { cover: pearly(), paint: settled, thick: 0.7, press: (x, y, z) => 0.03 * Math.sin(14 * Math.hypot(x * 0.4, z)) }, // prettier-ignore
        rope: rope(),
        soft: {
          cover: once('soft', () => skin({ layer: 'salt', size: 1.6, rough: 0.35, bump: 0.35, own: 0.1, contrast: 0.25 }, { layer: 'salt', size: 1.6, rough: 0.35 }, { coat: 0.6 })), // prettier-ignore
          paint: damp,
        },
        ridge: (path, depth) => ridgeOf(path, depth, damp),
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
            gate: { press: (x, y, z) => 0.8 * oldCut(x * 1.3, y * 1.3, z), paint: crust, cover: salts('red'), rim: 0.4, rimPaint: crust, rimCover: salts('red'), cell: 0.22 }, // prettier-ignore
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
