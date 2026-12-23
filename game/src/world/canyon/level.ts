/** The canyon as the rules see it. x to the right, y up, he walks at z = 0. The numbers are the grey scene's (tools/greybox.ts, `open`): what you see must sit exactly on them. */
import type { Shell, ThingDef } from '../../types';
import { land } from '../area';
/** The deck of the bridge, t from 0 to 1. */
export const sag = (t: number): [number, number] => [2.45 + 4.35 * t, 0.03 + 0.62 * t - 0.62 * Math.sin(Math.PI * t)];
const L = (id: string, path: [number, number][], more = {}) => ({ id, path, depth: 2, clay: 'firm' as const, ...more }),
  B = (id: string, u0: number, u1: number, y0: number, y1: number) => ({
    id,
    u0,
    u1,
    y0,
    y1,
    depth: 2,
    clay: 'firm' as const,
  });
export const shell: Shell = land('canyon', {
  floor: -5,
  ledges: [
    L('ground', [
      [-14, 0],
      [-6, 0.05],
      [1.6, 0],
      [2.5, -0.06],
    ]),
    L(
      'bridge',
      Array.from({ length: 19 }, (_, i) => sag(i / 18)),
    ),
    L('far', [
      [6.75, 0.62],
      [7.4, 0.75],
      [9.6, 0.75],
      [10.4, 0.85],
      [15, 0.88],
    ]),
    L('hang1', [
      [-4.1, 2.39],
      [-1.05, 2.39],
    ]),
    L('hang2', [
      [0.02, 3.79],
      [2.52, 3.79],
    ]),
    L(
      'dish',
      [
        [3.72, 3.41],
        [5.58, 3.41],
      ],
      { group: 'dish' },
    ), // sinks under whatever stands on it
  ],
  blocks: [B('left', -16, -13.6, -2, 14), B('right', 14.4, 17, -2, 14)],
});
export const things: ThingDef[] = [{ id: 'check-canyon', kind: 'check', shell: 'canyon', u: -4, y: 0.03 }];
/** Where he goes in: the hollow. */
export const hollow = { u: 10.45, y: 0.85 };
