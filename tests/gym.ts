/**
 * A try-out level for the rules (tests/rules.test.ts), round a pot as in the first build: a corner for every one of them.
 * The pan (y 0): start 0 | steps, then a slope 0.5..2.4 | needle 2.75 | wire 3.3 | low gap, crushing block -2.1 | shelves to jump through -1.2 | wall to cling to -2.7
 * The belly (y 8): plate and lift 0.4 | ferry 1.2 | dry 2 | glaze 2.9 | slip -2.6 | sponge -1.9 | friend -1.2 | print, tight hole -0.6 | thin beam to fall from, y 15
 * The shoulder (y 16): pull, up to y 25; then the rim, and the whole pot.  Inside: black water.
 * Holes: pan 0.25 <-> belly 0;  belly -0.35 <-> inside;  belly 0.2 <-> shoulder 0.
 */
import { TAU } from '../src/core/math';
import type { Block, Clay, Ledge, Level } from '../src/core/level';

export const ledge = (id: string, u0: number, u1: number, y0: number, y1 = y0, more: Partial<Ledge> = {}): Ledge => {
  const n = Math.max(2, Math.ceil((u1 - u0) / 0.12) + 1);
  return {
    id,
    path: Array.from(
      { length: n },
      (_, i) => [u0 + ((u1 - u0) * i) / (n - 1), y0 + ((y1 - y0) * i) / (n - 1)] as [number, number],
    ),
    depth: 1.2,
    clay: 'firm',
    ...more,
  };
};
export const block = (
  id: string,
  u0: number,
  u1: number,
  y0: number,
  y1: number,
  clay: Clay = 'firm',
  more: Partial<Block> = {},
): Block => ({ id, u0, u1, y0, y1, depth: 1.3, clay, ...more });

export const gym: Level = {
  id: 'gym',
  name: 'The Gym',
  start: { shell: 'out', u: 0, y: 0.1 },
  shells: {
    out: {
      id: 'out',
      side: 1,
      clay: 'firm',
      floor: -3,
      top: [25, 44],
      profile: [
        [-1, 4.4],
        [0, 4.0],
        [1.3, 3.65],
        [5, 4.6],
        [10.5, 5.5],
        [14, 5.5],
        [18, 4.8],
        [22, 4.0],
        [25, 4.0],
        [31, 3.0],
        [37, 2.6],
        [41, 2.9],
        [44, 3.7],
      ],
      ledges: [
        ledge('pan', 0, TAU, 0, 0, { depth: 2.7, look: 'pan' }),
        ledge('slope', 1.15, 2.4, 0, 2.4),
        ledge('over', 2.3, 3.0, 2.4),
        ledge('s1', -1.6, -0.9, 2),
        ledge('s2', -1.6, -0.75, 4.1),
        ledge('s3', -1.35, -0.5, 6),
        ledge('belly', 0, TAU, 8, 8, { depth: 1.3 }),
        ledge('lift', 0.62, 0.92, 8.3, 8.3, { group: 'lift' }),
        ledge('liftTop', 0.98, 1.5, 11),
        ledge('ferry', 1.1, 1.35, 9.6, 9.6, { group: 'ferry' }),
        ledge('dry1', 1.85, 2.1, 9.5, 9.5, { clay: 'dry' }),
        ledge('dry2', 2.2, 2.45, 10.4, 10.4, { clay: 'dry' }),
        ledge('glaze', 2.7, 3.3, 9.8, 9.4, { clay: 'glazed' }),
        ledge('mud', -1.1, -0.85, 9.7, 9.7, { clay: 'wet' }),
        ledge('beam', -1.75, -1.55, 15),
        ledge('beam2', -2.5, -2.2, 12.5),
        ledge('shoulder', 0, TAU, 16, 16, { depth: 1 }),
        ledge('rim', 0, TAU, 25, 25, { depth: 0.9, clay: 'wet', group: 'rim' }),
      ],
      blocks: [
        block('step1', 0.5, 0.62, 0, 0.3),
        block('step2', 0.62, 0.9, 0, 0.6),
        block('low', -2.05, -1.72, 0.44, 1.5, 'firm', { look: 'rib' }),
        block('wall', -2.8, -2.6, 0, 3.2),
        block('push', -2.45, -2.3, 0.02, 1, 'fired', { group: 'push' }),
        block('hole', -0.72, -0.5, 8.4, 9.2),
        block('drop', 3.6, 3.75, 8.05, 9.1, 'fired', { group: 'drop' }),
        block('dryB', 2.55, 2.68, 8, 9, 'dry'),
        block('head', 1.55, 1.8, 17.6, 18.2),
      ],
      bands: [
        { id: 'soft', u0: 0, u1: TAU, y0: 16, y1: 24.4 },
        { id: 'lip', u0: 0, u1: TAU, y0: 24, y1: 45, grow: true },
      ],
    },
    in: {
      id: 'in',
      side: -1,
      clay: 'wet',
      floor: 0.5,
      profile: [
        [1, 3.2],
        [5, 4.2],
        [10.5, 5.1],
        [14, 5.1],
        [18, 4.4],
        [25, 3.6],
      ],
      ledges: [
        ledge('i0', 0, TAU, 2, 2, { clay: 'wet', depth: 1.6 }),
        ledge('i1', 0.6, 1.8, 4.6),
        ledge('i2', 1.9, 2.8, 6.2),
        ledge('i3', -1.1, 0.4, 8),
      ],
      blocks: [block('pier', -2, -1.8, 1, 5)],
      bands: [],
    },
    shelf: {
      id: 'shelf',
      side: 1,
      clay: 'fired',
      floor: 30,
      flat: { x: 8, z: -4 },
      profile: [
        [30, 0],
        [60, 0],
      ],
      ledges: [ledge('board', -4, 6, 44, 44, { look: 'shelf', depth: 2 })],
      blocks: [block('end', 5.6, 6.2, 44, 46)],
      bands: [],
    },
  },
  doors: [
    { id: 'up1', a: { shell: 'out', u: 0.25, y: 0 }, b: { shell: 'out', u: 0, y: 8 }, r: 0.7 },
    { id: 'hole', a: { shell: 'out', u: -0.3, y: 8 }, b: { shell: 'in', u: 0.1, y: 8 }, r: 0.7 },
    { id: 'up2', a: { shell: 'out', u: 0.25, y: 8 }, b: { shell: 'out', u: 0, y: 16 }, r: 0.6 },
  ],
  things: [
    { id: 'plate', kind: 'plate', shell: 'out', u: 0.45, y: 8, need: 2, flag: 'lift', w: 0.8 },
    { id: 'liftM', kind: 'mover', shell: 'out', u: 0.77, y: 8.3, group: 'lift', dy: 2.7, flag: 'lift' },
    { id: 'ferryM', kind: 'mover', shell: 'out', u: 1.2, y: 9.6, group: 'ferry', du: 0.5, period: 5 },
    { id: 'pushM', kind: 'mover', shell: 'out', u: -2.4, y: 0, group: 'push', du: 0.3, period: 5 },
    { id: 'dropM', kind: 'mover', shell: 'out', u: 3.7, y: 8, group: 'drop', dy: 2, period: 4 },
    { id: 'sponge', kind: 'sponge', shell: 'out', u: -1.9, y: 8 },
    { id: 'needle', kind: 'needle', shell: 'out', u: 2.75, y: 0 },
    { id: 'wire', kind: 'wire', shell: 'out', u: 3.35, y: 0, span: 0.3, period: 4 },
    { id: 'slip', kind: 'slip', shell: 'out', u: -2.75, y: 14, y1: 8, w: 1.4 },
    { id: 'print', kind: 'print', shell: 'out', u: -0.85, y: 8 },
    { id: 'check', kind: 'check', shell: 'out', u: 0, y: 8 },
    { id: 'check2', kind: 'check', shell: 'out', u: 0, y: 16 },
    { id: 'friend', kind: 'friend', who: 'cutout', shell: 'out', u: -1.3, y: 8 },
    { id: 'water', kind: 'water', shell: 'in', u: 0, y: 3.6 },
  ],
  zones: [],
};
