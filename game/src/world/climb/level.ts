/** Up the side of a sleeping big one, as the rules see it (built in grey: src/world/grey.ts). Bouncy caps from terrace to terrace: hold jump. With his mass on him he needs every bit of it; without it he flies. */
import type { Shell, ThingDef } from '../../types';
import { land } from '../area';
export const shell: Shell = land('climb', {
  floor: -5,
  ledges: [
    {
      id: 'foot',
      path: [
        [-9, 0.02],
        [0, 0],
        [14, 0],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 't1',
      path: [
        [6.3, 2.7],
        [9, 2.78],
        [12.4, 2.8],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 't2',
      path: [
        [3.2, 5.7],
        [6, 5.62],
        [9.0, 5.6],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 'road',
      path: [
        [-6, 7.7],
        [-4, 7.6],
        [-1, 6.8],
        [1.6, 5.95],
        [3.3, 5.7],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 't4',
      path: [
        [-2.9, 10.5],
        [0, 10.6],
        [7, 10.6],
      ],
      depth: 2,
      clay: 'firm',
    },
  ],
  blocks: [
    { id: 'left', u0: -12, u1: -7.2, y0: -4, y1: 20, depth: 2, clay: 'firm' },
    { id: 'right', u0: 12.2, u1: 16, y0: -4, y1: 20, depth: 2, clay: 'firm' },
  ],
});
/** The caps: where, and how high their tops are. */
export const CAPS = [
  { id: 'cap1', u: 4.9, y: 0.7, on: 0 },
  { id: 'cap2', u: 10.8, y: 3.5, on: 2.8 },
  { id: 'cap3', u: -4.7, y: 8.35, on: 7.6 },
];
export const things: ThingDef[] = [
  { id: 'check-climb', kind: 'check', shell: 'climb', u: -3, y: 0 },
  ...CAPS.map((c): ThingDef => ({ id: c.id, kind: 'sponge', shell: 'climb', u: c.u, y: c.y - 0.35, w: 1.7 })),
];
export const from = { u: -5.4, y: 0.02 },
  out = { u: 5.6, y: 10.6 };
