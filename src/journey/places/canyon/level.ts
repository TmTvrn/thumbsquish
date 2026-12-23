/** The canyon as the rules see it. x to the right, y up, he walks at z = 0. The numbers are the grey scene's (tools/pot/grey-scenes.ts, `open`): what you see must sit exactly on them. */
import type { Shell, ThingDef } from '../../../core/level';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
/** The deck of the bridge, t from 0 to 1. */
export const sag = (t: number): [number, number] => [2.45 + 4.35 * t, 0.03 + 0.62 * t - 0.62 * Math.sin(Math.PI * t)];
export const shell: Shell = land('canyon', {
  floor: -5,
  ledges: [
    ledge('ground', [
      [-14, 0],
      [-6, 0.05],
      [1.6, 0],
      [2.5, -0.06],
    ]),
    ledge(
      'bridge',
      Array.from({ length: 19 }, (_, i) => sag(i / 18)),
    ),
    ledge('far', [
      [6.75, 0.62],
      [7.4, 0.75],
      [9.6, 0.75],
      [10.4, 0.85],
      [15, 0.88],
    ]),
    ledge('hang1', [
      [-4.1, 2.39],
      [-1.05, 2.39],
    ]),
    ledge('hang2', [
      [0.02, 3.79],
      [2.52, 3.79],
    ]),
    ledge(
      'dish',
      [
        [3.72, 3.41],
        [5.58, 3.41],
      ],
      { group: 'dish' },
    ), // sinks under whatever stands on it
  ],
  blocks: [wall('left', -16, -13.6, -2, 14), wall('right', 14.4, 17, -2, 14)],
});
export const things: ThingDef[] = [check('canyon', -4, 0.03)];
/** Where he goes in: the hollow. */
export const out = { u: 10.45, y: 0.85 };
export const level: Stretch = {
  id: 'canyon',
  shell,
  things,
  start: { u: -4, y: 0.1 },
  out,
  sinks: { dish: 0.62 },
};
