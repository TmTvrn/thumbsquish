/** The five places of the felt country, each at its own hour: the colours of its wool, its light, its air, what grows there and how its hills lie. worlds/felt.ts and scene.ts read it; what only one of them has stands in its own folder (places/<name>/sight.ts). */
import { Color } from 'three/webgpu';
import type { World } from '../../core/world';
import type { Look } from '../places/place';
import type { Wool } from './combed';
import type { Row } from './hills';
import type { Air } from './sky';

type V3 = [number, number, number];
export interface Hour {
  wool: Wool;
  /** the hills far off, if they are of other wool */ far?: Wool;
  air: Air;
  /** what the feet of the hills stand in */ mist: string;
  rows: Row[];
  light: {
    key: [V3, string, number];
    rim: [V3, string, number];
    sky: [string, string, number];
    fog: [string, number, number];
    env?: [string, string, string, number];
    exposure?: number;
    vignette?: number;
    bloom?: number;
  };
  /** later in the same place: the light he comes out into */ later?: { key: [V3, string, number]; sky?: [string, string, number]; fog?: string }; // prettier-ignore
  /** hairs over the edges: how many (1), how long (1) */ hair?: [number, number];
  /** round plants: how thickly (1), colours of the balls, their stalks */ berries?: [number, string[], string];
  /** plumes of long hair that stand up in bunches: how thickly, their colour, how high */ plumes?: [
    number,
    string,
    number,
  ];
  /** small ones in the air: their bodies and wings */ fly?: [string, string];
  /** right before the eye, out of focus: in shadow, in the light; which shapes */ near: [string, string, 'berries' | 'hills' | 'hanging' | 'none']; // prettier-ignore
}
const BALLS = ['#a5343a', '#bb4745', '#83293a'];
export const HOURS: Record<string, Hour> = {
  // early, the sun is just up: pink mist in the valleys, dew on every hair
  tufts: {
    wool: { main: '#c8606a', deep: '#8f3f4e', pale: '#e8cda6', dusk: '#bf9870', top: '#dfbf94', third: '#90a2b4', thirds: -0.1 }, // prettier-ignore
    far: { main: '#c67880', deep: '#96586a', pale: '#e0c6ab', dusk: '#b99a8a', top: '#dcbfa4', third: '#7d95b0', much: -0.1, thirds: 0.3 }, // prettier-ignore
    air: { up: '#4c84c2', low: '#a9bfd8', haze: '#ecc9bb', high: 0.05, lit: '#ffd9b4', shade: '#b3a0b4', from: 0.02, sun: [-0.42, 0.12], glow: '#ffcf9a', power: 0.35 }, // prettier-ignore
    mist: '#cfa09e',
    rows: [
      { z: -10, y: -3.2, follow: 0.7, amp: 2.4, wave: 13, drop: 7, fold: 1.1, seed: 2, mist: [0, 0.75], cell: 0.27, hairs: 30 }, // prettier-ignore
      { z: -19, y: -0.2, follow: 0.6, amp: 3, wave: 17, drop: 8, fold: 1.8, seed: 5, mist: [0.05, 0.85], cell: 0.5, hairs: 5 }, // prettier-ignore
      { z: -34, y: 2.6, follow: 0.5, amp: 4, wave: 24, drop: 9, fold: 3, seed: 8, mist: [0.15, 0.95], cell: 0.8 },
      { z: -52, y: 7.6, follow: 0.4, amp: 5, wave: 30, drop: 12, fold: 4.5, seed: 11, mist: [0.3, 1], cell: 1.3 },
    ],
    light: {
      key: [[-0.72, 0.5, 0.5], '#ffd9ae', 3.7],
      rim: [[0.45, 0.5, -0.74], '#ffd3c2', 2.6],
      sky: ['#b9cbe6', '#b98480', 1.45],
      fog: ['#d6aeaa', 26, 150],
    },
    later: { key: [[-0.55, 0.7, 0.46], '#ffecd2', 4.2], sky: ['#c3d6ee', '#b98a80', 1.6] },
    hair: [1, 1],
    berries: [0.75, BALLS, '#c4a077'],
    plumes: [0.5, '#e2b094', 1],
    near: ['#4c3a48', '#b8707a', 'hills'],
  },
  // before noon, and windy: cloud after cloud goes by, wool like ripe grass, and what looks like hills has its eyes shut
  gusts: {
    wool: { main: '#dc9a6c', deep: '#a5644a', pale: '#eed8b0', dusk: '#c6a274', top: '#dcba86', third: '#cf7f76', much: 0.05 }, // prettier-ignore
    far: {
      main: '#c87450',
      deep: '#96523f',
      pale: '#ead6b8',
      dusk: '#b98d70',
      top: '#dfb888',
      third: '#8da3b8',
      thirds: 0.1,
      much: -0.4,
    },
    air: { up: '#4585c6', low: '#a6c6e0', haze: '#ead9c4', high: 0.04, lit: '#fff0d8', shade: '#a9b2c8', from: 0.42, drift: 0.006, sun: [0.36, 0.3], glow: '#ffe9c4', power: 0.25 }, // prettier-ignore
    mist: '#d3b8a4',
    rows: [
      { z: -11, y: -3.4, follow: 0.72, amp: 1.8, wave: 15, drop: 8, fold: 1.3, seed: 3, mist: [-0.1, 0.55], cell: 0.3, hairs: 30 }, // prettier-ignore
      { z: -20, y: -1.4, follow: 0.7, amp: 2.6, wave: 17, drop: 9, fold: 1.9, seed: 9, mist: [0, 0.75], cell: 0.5, hairs: 8 }, // prettier-ignore
      { z: -36, y: 1.2, follow: 0.5, amp: 3, wave: 30, drop: 10, fold: 3, seed: 14, mist: [0.12, 0.95], cell: 0.9 },
      { z: -54, y: 7, follow: 0.4, amp: 5, wave: 36, drop: 13, fold: 4.5, seed: 17, mist: [0.32, 1], cell: 1.3 },
    ],
    light: {
      key: [[0.5, 0.78, 0.44], '#ffecd0', 3.5],
      rim: [[-0.6, 0.45, -0.66], '#ffe2c4', 2.4],
      sky: ['#bcd6f2', '#c0957a', 1.6],
      fog: ['#d0c4bc', 28, 150],
    },
    hair: [1.15, 1.25],
    berries: [0.3, BALLS, '#c4a077'],
    plumes: [2.2, '#e8c08c', 1.25],
    near: ['#6b3a2c', '#e0a878', 'hills'],
  },
  // late: everything is blue in its own shadow, and one red thread after the other shines in the last sun
  threads: {
    wool: { main: '#7f93aa', deep: '#55647e', pale: '#dccdb8', dusk: '#a3988e', top: '#d9c3a4', third: '#a08c9c', much: -0.05 }, // prettier-ignore
    far: {
      main: '#7489a8',
      deep: '#52638a',
      much: -0.6,
      pale: '#d9c4b2',
      dusk: '#a2938f',
      top: '#dfc8b2',
      third: '#c0878a',
    },
    air: { up: '#6483b4', low: '#e6b7a0', haze: '#f3b48e', high: 0.075, lit: '#ffc596', shade: '#a0859e', from: 0.7, sun: [0.3, 0.1], glow: '#ff9a52', power: 0.6 }, // prettier-ignore
    mist: '#d99f8e',
    rows: [
      { z: -10, y: -4, follow: 0.75, amp: 2, wave: 14, drop: 8, fold: 1.1, seed: 4, mist: [0, 0.7], cell: 0.27, hairs: 30 }, // prettier-ignore
      { z: -22, y: -0.4, follow: 0.6, amp: 3.4, wave: 21, drop: 9, fold: 2, seed: 21, mist: [0.06, 0.95], cell: 0.55 },
      { z: -40, y: 1.6, follow: 0.4, amp: 4, wave: 28, drop: 11, fold: 3.4, seed: 23, mist: [0.2, 1], cell: 1 },
    ],
    light: {
      key: [[0.66, 0.52, 0.54], '#ffcf98', 3.9],
      rim: [[-0.3, 0.45, -0.84], '#ffb184', 3],
      sky: ['#a9b8dc', '#a8786e', 1.45],
      fog: ['#d39c8c', 26, 140],
    },
    later: { key: [[0.78, 0.34, 0.5], '#ffb070', 3.9], sky: ['#98a4d2', '#a86a64', 1.35], fog: '#d8988c' },
    hair: [1, 0.9],
    berries: [0.25, ['#c08a3a', '#d2a050', '#9a6530'], '#b7a08a'],
    plumes: [0.3, '#cfc0b0', 0.8],
    fly: ['#d8cabc', '#f4ece0'],
    near: ['#3a3850', '#c08474', 'hills'],
  },
  // down in the fold of the hills, where the sun comes only through the cracks
  burrs: {
    wool: { main: '#7e3f4c', deep: '#4a2434', pale: '#c0938a', dusk: '#7c5358', top: '#d4aa98', third: '#5c4a5c', much: -0.2 }, // prettier-ignore
    far: {
      main: '#8a4148',
      deep: '#55262f',
      pale: '#cf9a86',
      dusk: '#8a5450',
      top: '#d29c86',
      third: '#5c3c50',
      much: 0,
      thirds: 0.15,
    },
    air: { up: '#4a2834', low: '#a0606a', haze: '#c08478', high: 0.16, lit: '#d09a98', shade: '#6a4460', clouds: 0, sun: [-0.2, 0.3], glow: '#ffc8a4', power: 0.3 }, // prettier-ignore
    mist: '#a0665f',
    rows: [
      { z: -10, y: -4, follow: 0.8, amp: 2.2, wave: 11, drop: 8, fold: 1, seed: 6, mist: [0, 0.6], cell: 0.27, hairs: 30 }, // prettier-ignore
      { z: -34, y: 5, follow: 0.6, amp: 5, wave: 20, drop: 16, fold: 3, seed: 29, mist: [0.42, 1], cell: 0.8 },
      { z: -20, y: 0.4, follow: 0.7, amp: 3.6, wave: 15, drop: 12, fold: 1.8, seed: 26, mist: [0.16, 0.9], cell: 0.55 },
    ],
    light: {
      key: [[-0.5, 0.78, 0.38], '#ffd2ae', 3],
      rim: [[0.5, 0.6, -0.62], '#ffb4a8', 3.4],
      sky: ['#a88a98', '#6e3f48', 1.2],
      fog: ['#9c6468', 22, 95],
      env: ['#866a7c', '#a87478', '#4c2a34', 0.4],
      vignette: 0.5,
      bloom: 0.34,
    },
    hair: [1, 1.3],
    berries: [0.3, ['#8c3d62', '#a04c68', '#6a2c52'], '#94707c'],
    plumes: [0.6, '#b98a92', 0.9],
    fly: ['#cfa8a4', '#e8ccc4'],
    near: ['#1e0f1c', '#6a3a4c', 'hanging'],
  },
  // inside, and warm: somebody has slept here for a long time
  nest: {
    wool: { main: '#a04a48', deep: '#642c36', pale: '#dcaa7e', dusk: '#94674e', top: '#e6bd90', third: '#7c4a5a', much: -0.1 }, // prettier-ignore
    air: { up: '#2c1420', low: '#6a3034', haze: '#a4583c', high: 0.3, lit: '#d09a98', shade: '#6a4460', clouds: 0, sun: [0, 0.05], glow: '#ff9a50', power: 0.5 }, // prettier-ignore
    mist: '#7c3c34',
    rows: [{ z: -40, y: 32, follow: 0, amp: 2, wave: 14, drop: 40, fold: 3, seed: 33, mist: [0.3, 0.2], cell: 0.9 }],
    light: {
      key: [[-0.42, 0.8, 0.5], '#ffcb98', 2.7],
      rim: [[0.2, 0.42, -0.88], '#ffa45c', 4.2],
      sky: ['#a47a88', '#7c4038', 1.15],
      fog: ['#8a4636', 24, 92],
      env: ['#7a5064', '#b87050', '#4a2024', 0.4],
      vignette: 0.55,
      bloom: 0.36,
    },
    hair: [0.75, 1.1],
    berries: [0.15, ['#b06a34', '#c98a44', '#8a4a2c'], '#a07458'],
    fly: ['#e8b888', '#f4d8b4'],
    near: ['#180a0e', '#5c2a24', 'hanging'],
  },
};
/** A place's look: what the whole country has, at this hour; and how the hour goes on while he walks from u0 to u1. */
export function hourly(id: string, u0 = 0, u1 = 1) {
  const { light: q, later } = HOURS[id],
    look = (l: Look): Look => ({
      ...l,
      key: { dir: q.key[0], color: q.key[1], power: q.key[2] },
      rim: { dir: q.rim[0], color: q.rim[1], power: q.rim[2] },
      sky: { ...l.sky, up: q.sky[0], down: q.sky[1], power: q.sky[2] },
      env: {
        ...l.env,
        ...(q.env && { up: q.env[0], mid: q.env[1], down: q.env[2], power: q.env[3] }),
        cards: [{ dir: q.key[0], size: [0.6, 0.6], color: q.key[1], power: 7 }],
      },
      fog: { color: q.fog[0], near: q.fog[1], far: q.fog[2] },
      back: q.fog[0],
      exposure: q.exposure ?? l.exposure,
      vignette: q.vignette ?? l.vignette,
      bloom: { ...l.bloom, power: q.bloom ?? l.bloom.power },
    });
  if (!later) return { look };
  const pair = (a: string, b: string) => [new Color(a), new Color(b), new Color()] as const,
    sun = pair(q.key[1], later.key[1]),
    up = pair(q.sky[0], later.sky?.[0] ?? q.sky[0]),
    down = pair(q.sky[1], later.sky?.[1] ?? q.sky[1]),
    fog = pair(q.fog[0], later.fog ?? q.fog[0]);
  let k = -1;
  return {
    look,
    relight(w: World, l: Look) {
      const to = Math.min(1, Math.max(0, (w.hero.u - u0) / (u1 - u0)));
      // (it glides there, however he got there)
      k = k < 0 ? to : k + (to - k) * 0.02;
      for (const c of [sun, up, down, fog]) c[2].lerpColors(c[0], c[1], k);
      l.key.color = sun[2];
      l.sky.up = up[2];
      l.sky.down = down[2];
      l.fog.color = fog[2];
      l.key.power = q.key[2] + (later.key[2] - q.key[2]) * k;
      for (let i = 0; i < 3; i++) l.key.dir[i] = q.key[0][i] + (later.key[0][i] - q.key[0][i]) * k;
    },
  };
}
