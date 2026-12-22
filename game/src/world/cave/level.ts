/** Inside the rock as the rules see it. The numbers are the grey scene's (tools/greybox.ts, `hide`): what you see must sit exactly on them. */
import type { Shell, ThingDef } from '../../types';
import { land } from '../area';
const L = (id: string, path: [number, number][], more = {}) => ({ id, path, depth: 2, clay: 'wet' as const, ...more }), B = (id: string, u0: number, u1: number, y0: number, y1: number) => ({ id, u0, u1, y0, y1, depth: 2, clay: 'firm' as const });
/** The roof of the long passage, left to right: [x, y]. */
export const roof: [number, number][] = [[-6.6, 2.2], [-5.4, 2.4], [-4.6, 2.1], [-3.4, 1.42], [-2, 1.36], [-0.9, 1.5], [0.6, 1.34], [2.2, 1.28], [3.0, 1.12], [4.2, 0.72], [5.2, 0.85], [6.6, 1.2], [7.4, 0.9]];
export const shell: Shell = land('cave', {
  floor: -5, ledges: [
    L('way', [[-7.2, 0], [-4.2, 0.02], [-1.5, -0.02], [1, -0.02], [2.4, -0.05], [3.2, -0.62], [4.2, -0.98], [6.6, -0.98], [7.3, -0.6]]),
    L('up', [[1, 2.46], [2.4, 2.56], [8.6, 2.94]]), L('low', [[-3.7, -2.55], [1.6, -2.5]]),
  ],
  blocks: [B('left', -9, -6.3, -2, 9), B('right', 7.0, 9, -2, 2.4), ...roof.slice(1).map(([x, y], i) => B(`roof${i}`, roof[i][0], x, (y + roof[i][1]) / 2, 2.3))],
});
export const things: ThingDef[] = [{ id: 'check-cave', kind: 'check', shell: 'cave', u: -2.6, y: 0 }];
/** Where he comes in, and the way on to the shore. */
export const from = { u: -3.6, y: 0.02 }, out = { u: 6.2, y: -0.98 };
