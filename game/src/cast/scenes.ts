/** src/cast/scenes.ts: the library of drawings that can be placed by name (def.art). */
import { put, type Drawing } from './scratch';
import { goat, grass, journey, tree } from './goat';
import { curve } from './scratch';

export interface At { dir: 1 | -1; i: number; t: number; alive: number; p?: number }
export interface Back { L: number; n: number; d: number; t: number; alive: number; pos: number }
export interface Scene { how: 'travel' | 'stay'; frames: number; height: number; /** q: 0..1 along the strip */ draw(q: number, a: At): Drawing; back?(b: Back): Drawing }
const flip = (d: Drawing, dir: number): Drawing => (dir > 0 ? d : d.map((s) => ({ ...s, p: s.p.map((v, i) => (i & 1 ? v : -v)) })));
const ground = (L: number, y = 0): Drawing => { const n = Math.ceil(L / 1.7), d: Drawing = []; for (let i = 0; i < n; i++) { const a = -L / 2 + (i * L) / n, b = a + (L / n) * 0.93; d.push({ p: curve([a, y - 0.03, a + (b - a) * 0.35, y - 0.012 - 0.02 * Math.sin(i * 3), a + (b - a) * 0.7, y - 0.035, b, y - 0.015], 0.12), w: 0.022, d: 0.85 }); } return d; };

export const SCENES: Record<string, Scene> = {
  goat: {
    how: 'travel', frames: 5, height: 1.9,
    draw(q, a) { const k = a.dir > 0 ? q : 1 - q, j = journey(k); return flip(goat(j.pose, { leaf: j.leaf, chew: k > 0.6 ? Math.abs(Math.sin(k * 60)) : 0, tail: 0.5 + 0.5 * Math.sin(k * 40) }), a.dir); },
    back({ L, n, pos, alive }) { const d = ground(L), bit = alive > 0.05 && Math.abs(((pos % 1) + 1) % 1) < 0.35 ? 0.2 + (((pos % 1) + 1) % 1) : 0; for (let i = 0; i < n * 2; i++) d.push(...put(grass(i), -L / 2 + ((i + 0.3 + 0.4 * Math.abs(Math.sin(i * 7))) * L) / (n * 2), 0)); d.push(...put(tree(1.18, bit), L / n * 0.62, 0)); return d; },
  },
};
