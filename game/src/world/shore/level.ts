/** The shore as the rules see it. The numbers are the grey scene's (tools/greybox.ts, `shore`): what you see must sit exactly on them. */
import type { Shell, ThingDef } from '../../types';
import { land } from '../area';
const L = (id: string, path: [number, number][], more = {}) => ({ id, path, depth: 2, clay: 'wet' as const, ...more }),
  B = (id: string, u0: number, u1: number, y0: number, y1: number) => ({
    id,
    u0,
    u1,
    y0,
    y1,
    depth: 2,
    clay: 'firm' as const,
  });
export const shell: Shell = land('shore', {
  floor: -2.6,
  ledges: [
    L('shelf', [
      [-7, 0.03],
      [1, 0],
      [2, -0.12],
      [2.4, -0.27],
    ]),
    L(
      'raft',
      [
        [2.42, -0.28],
        [6.1, -0.28],
      ],
      { group: 'raft' },
    ),
    L('bank', [
      [6.1, -0.3],
      [7.2, -0.12],
      [8.4, 0.12],
      [9.8, 0.72],
      [10.7, 1.12],
      [12.9, 1.18],
      [17, 1.25],
    ]),
    L('ramp', [
      [9.0, 0.36],
      [9.6, 0.8],
      [10.62, 1.98],
    ]),
    L('lip', [
      [10.6, 1.98],
      [12.8, 1.98],
    ]),
    L('hang', [
      [4.65, 4.12],
      [6.95, 4.16],
    ]),
  ],
  blocks: [B('left', -9, -5.4, -2, 9), B('right', 16.4, 19, -2, 14), B('cup', 11.25, 12.82, 0.6, 1.98)],
});
export const things: ThingDef[] = [
  { id: 'check-shore', kind: 'check', shell: 'shore', u: -2.6, y: 0 },
  { id: 'jelly', kind: 'sponge', shell: 'shore', u: 8.05, y: 0.78, w: 1.7 },
];
/** The cup is solid for him (block 'cup', ledge 'lip'): he walks over its mouth, he never drops out of sight inside it. Only his mass goes in. */
/** Where he comes out of the rock; the cup that wants his mass: the middle of its floor, how wide its mouth is, how high its rim. */
export const from = { u: -3.9, y: 0.02 },
  cup = { u: 11.75, y: 1.45, r: 0.95, rim: 2.1 };
