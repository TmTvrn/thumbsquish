/**
 * The five places of the second level, each at its own hour and with its own land behind it: what scenery.ts puts there. Light that changes while he plays is in each place's index.ts.
 *   rows   hills of great roots, one behind the other     arches   roots that rise over the horizon: [x0, x1, height, z, thickness, foot]
 *   holes  round holes with light in them     eyes  somebody looks out of there     bunches  taller plants, where they are wanted: [x, z, height, seed, dy]
 */
import type { Hole, Row } from './land';

export interface Here {
  haze: { haze: string; high: number; sun?: [number, number]; glow?: string; power?: number };
  rows?: Row[];
  arches?: number[][];
  holes?: Hole[];
  eyes?: { x: number; y: number; z: number; r: number; n: number; near?: number }[];
  peaks?: number[][];
  bunches?: number[][];
  plants?: { ball: string[]; stalk: string; often: number };
  big?: { x: number; y: number; z: number; seed: number; s: number };
  /** the sun can be seen: to the right and up of the middle */ sun?: {
    at: [number, number];
    colour: string;
    power: number;
  };
  near?: [string, string];
  /** where wax has run over the edge: how often (1); its length */ wax?: number;
  long?: number;
}
const AMBER: [string, string, number] = ['#c4531c', '#ffa552', 1.15],
  SKY: [string, string, number] = ['#cf6a30', '#ffbf7c', 1.1];
const pods = (often: number) => ({ ball: ['#e0a184', '#d29478', '#e8bb9a'], stalk: '#5d4037', often });

export const HERE: Record<string, Here> = {
  /** Late light, and the wide country: arches over the horizon, with lamps of evening in them. */
  roots: {
    haze: { haze: '#c09c92', high: 0.16, sun: [-0.34, 0.13], glow: '#ffbf78', power: 0.75 },
    rows: [
      { z: -16, base: -2.5, high: 5.2, wide: 27, seed: 1 },
      { z: -29, base: -2.5, high: 7.5, wide: 31, seed: 5 },
      { z: -43, base: 1, high: 8, wide: 44, seed: 9 },
    ],
    arches: [
      [-19, 14, 12.5, -20, 1.6],
      [9, 40, 15.5, -25, 2.1],
      [44, 72, 18.5, -19, 1.8, 0],
      [66, 104, 23, -27, 2.4, 0],
      [98, 126, 24, -18, 1.7, 4],
    ],
    holes: [
      { x: -3.4, y: 2.3, z: -12.6, w: 2.1, h: 1, lean: 0.35, light: AMBER, far: true },
      { x: 26.4, y: 3.2, z: -12.6, w: 2, h: 1.4, lean: 0.2, light: AMBER, far: true },
      { x: 30.8, y: 2.4, z: -12.6, w: 1.4, h: 0.8, lean: -0.3, light: AMBER, far: true },
      { x: 53, y: 9.4, z: -12.6, w: 1.8, h: 1.1, lean: 0.25, light: AMBER, far: true },
      { x: 71, y: 9.8, z: -12.6, w: 2.4, h: 1.6, lean: 0.15, light: SKY, far: true },
      { x: 76, y: 11.6, z: -12.6, w: 1.2, h: 0.7, lean: -0.35, light: AMBER, far: true },
      { x: 86, y: 8.4, z: -12.6, w: 1.9, h: 1.1, lean: 0.1, light: AMBER, far: true },
      { x: 101, y: 11.6, z: -12.6, w: 1.7, h: 1, lean: 0.3, light: AMBER, far: true },
    ],
    eyes: [{ x: 30.6, y: 2.3, z: -12.75, r: 0.36, n: 2, near: 4 }],
    peaks: [
      [17, 0, -52, 1.5],
      [92, 9, -50, 1.4],
    ],
    bunches: [
      [-9.2, -1.9, 3.2, 4],
      [-8.2, -2.3, 2.3, 11],
      [30.4, -2.2, 2, 5],
      [51.6, -2, 2.8, 8],
      [79.6, -2.1, 2.4, 21],
      [97.6, -2.2, 2.7, 34],
    ],
    plants: pods(0.55),
    big: { x: -8, y: 0.6, z: -27, seed: 4, s: 0.95 },
  },
  /** Inside a hollow trunk: what light there is comes from far above. Outside it is evening. */
  drips: {
    haze: { haze: '#c99c78', high: 0.24, sun: [0.12, 0.2], glow: '#ffc47e', power: 0.55 },
    rows: [
      { z: -17, base: -3, high: 5, wide: 25, seed: 3 },
      { z: -31, base: 0, high: 9, wide: 36, seed: 6 },
    ],
    arches: [
      [12, 42, 17, -21, 2],
      [18, 60, 30, -34, 2.8],
    ],
    holes: [
      { x: 21.6, y: 2, z: -14.2, w: 1.6, h: 0.9, lean: 0.2, light: AMBER, far: true },
      { x: 25.6, y: 1.5, z: -14.2, w: 1, h: 0.7, lean: -0.3, light: SKY, far: true },
    ],
    plants: { ball: ['#d59a78', '#c78a64'], stalk: '#4d322b', often: 0.4 },
    peaks: [[31, 1, -50, 1.4]],
    eyes: [{ x: 5.7, y: 6.75, z: -2.42, r: 0.26, n: 2, near: 2.5 }],
    near: ['#24130f', '#6b4024'],
    wax: 0.8,
  },
  /** The grove: rose dusk, and copper that grew like coral. */
  gongs: {
    haze: { haze: '#c08f86', high: 0.3, sun: [0.26, 0.1], glow: '#ffb489', power: 0.55 },
    rows: [
      { z: -20, base: -5, high: 4, wide: 26, seed: 2 },
      { z: -36, base: -1, high: 7, wide: 40, seed: 7 },
    ],
    plants: { ball: ['#d98f7c', '#c97f70'], stalk: '#4a2c30', often: 0.35 },
    peaks: [[34, 3, -52, 1.5]],
    near: ['#3a2024', '#8f5a48'],
    wax: 0.45,
    long: 1.5,
  },
  /** Inside the wood. No sky but at its end. */
  gnaw: {
    haze: { haze: '#a86f4c', high: 0.3, sun: [0.2, 0.12], glow: '#ffb060', power: 0.6 },
    rows: [
      { z: -22, base: -5, high: 5, wide: 26, seed: 4 },
      { z: -36, base: -2, high: 8, wide: 38, seed: 6 },
    ],
    arches: [
      [6, 34, 29, -22, 1.7, 8],
      [26, 60, 34, -30, 2.4, 8],
    ],
    peaks: [[25, 15.5, -50, 1.5]],
    plants: { ball: ['#c98f6c', '#b77c5a'], stalk: '#40271f', often: 0.25 },
    near: ['#24130f', '#5a331c'],
    eyes: [
      { x: 25.8, y: 3.75, z: -2.75, r: 0.22, n: 3, near: 2.6 },
      { x: 33.2, y: 14.3, z: -2.8, r: 0.3, n: 2, near: 3 },
    ],
    wax: 0.45,
  },
  /** The great comb: honey gold, the sun going down behind it. */
  comb: {
    haze: { haze: '#c47a34', high: 1.1, sun: [0.17, 0.06], glow: '#ff9a3c', power: 0.8 },
    sun: { at: [0.17, 0.055], colour: '#ffca70', power: 1 },
    rows: [{ z: -30, base: -4, high: 5, wide: 34, seed: 8 }],
    plants: { ball: ['#e0a064', '#d08c50'], stalk: '#4d2d1e', often: 0.35 },
    near: ['#4a2812', '#c07a30'],
    wax: 1.1,
    long: 3,
  },
};
