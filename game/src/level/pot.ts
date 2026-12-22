/** src/level/pot.ts: the unfinished pot. A rough first sketch of the slice, here so there is something to run around on. */
import { TAU, type Clay, type Ledge, type Level } from '../types';

const ledge = (id: string, u0: number, u1: number, y0: number, y1 = y0, depth = 1.15, clay: Clay = 'firm', more: Partial<Ledge> = {}): Ledge => { const n = Math.max(2, Math.ceil((u1 - u0) / 0.12) + 1); return { id, path: Array.from({ length: n }, (_, i) => [u0 + ((u1 - u0) * i) / (n - 1), y0 + ((y1 - y0) * i) / (n - 1)] as [number, number]), depth, clay, ...more }; };

export const pot: Level = {
  id: 'pot', name: 'The Unfinished Pot',
  start: { shell: 'out', u: 0, y: 0.1 },
  shells: {
    out: {
      id: 'out', side: 1, clay: 'firm', floor: -3, top: [25, 44],
      profile: [[-1, 4.4], [0, 4.0], [1.3, 3.65], [5, 4.6], [10.5, 5.5], [14, 5.5], [18, 4.8], [22, 4.0], [25, 4.0], [31, 3.0], [37, 2.6], [41, 2.9], [44, 3.7]],
      ledges: [
        ledge('pan', 0, TAU, 0, 0, 2.7, 'wet', { look: 'pan' }),
        ledge('a1', 0.6, 1.6, 1.7), ledge('a2', 1.75, 3.1, 3.2, 4.2), ledge('a3', -0.8, 0.35, 3.5), ledge('a4', -2.2, -1.0, 2.2, 1.7),
        ledge('b1', 3.2, 4.4, 5.6, 5.6, 1.25, 'dry'), ledge('b2', -0.4, 1.2, 5.6, 6.4), ledge('b3', 1.5, 2.6, 7.7), ledge('b4', -2.0, -0.75, 7.0, 6.5),
        ledge('b5', -3.6, -2.3, 8.4, 7.8), ledge('c1', -0.6, 0.8, 9.0, 9.0, 1.35), ledge('c2', 1.1, 2.2, 10.7, 10.7, 1.1, 'dry'), ledge('c3', 2.5, 4.6, 11.8, 13.2, 1.2),
        ledge('d1', 0, TAU, 15.2, 15.2, 0.9), ledge('d2', 0.7, 1.8, 17.2), ledge('d3', 2.1, 3.2, 19.1), ledge('d4', 3.6, 5.0, 21.0),
        ledge('rim', 0, TAU, 25, 25, 0.8, 'wet', { group: 'rim' }),
      ],
      blocks: [], bands: [{ id: 'soft', u0: 0, u1: TAU, y0: 15.2, y1: 24.4 }, { id: 'lip', u0: 0, u1: TAU, y0: 24, y1: 45, grow: true }],
    },
    in: {
      id: 'in', side: -1, clay: 'wet', floor: 1, profile: [[1, 3.2], [5, 4.2], [10.5, 5.1], [14, 5.1], [18, 4.4], [25, 3.6]],
      ledges: [ledge('i0', 0, TAU, 2.4, 2.4, 1.6, 'wet'), ledge('i1', 0.6, 1.8, 4.4), ledge('i2', 2.2, 3.4, 6.2), ledge('i3', -1.1, 0.2, 9.0)], blocks: [], bands: [],
    },
  },
  doors: [{ id: 'hole', a: { shell: 'out', u: 0.15, y: 9 }, b: { shell: 'in', u: -0.4, y: 9.05 }, r: 0.8 }],
  things: [
    { id: 'p1', kind: 'plate', shell: 'out', u: -1.5, y: 0, need: 2, flag: 'lift', w: 1.5 },
    { id: 's1', kind: 'sponge', shell: 'out', u: 2.7, y: 0 },
    { id: 't1', kind: 'print', shell: 'out', u: 2.4, y: 3.7 },
    { id: 'c1', kind: 'check', shell: 'out', u: 0.1, y: 9 },
    { id: 'f1', kind: 'friend', who: 'cutout', shell: 'out', u: 3.8, y: 5.6 },
  ],
  zones: [],
};
