/** The canyon as the rules see it. x to the right, y up, he walks at z = 0. The numbers are the grey scene's (tools/pot/grey-scenes.ts, `open`): what you see must sit exactly on them. */
import { clamp, damp } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { weightAt } from '../../../rules';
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
  blocks: [
    wall('left', -16, -13.6, -2, 14),
    wall('right', 14.4, 17, -2, 14),
    { ...wall('plug', 9.85, 14.4, 0.5, 14), group: 'plug', end: true }, // the stone before the hollow
  ],
});
/** The first bouncy thing: under the first hanging ledge, its top low enough to walk up on. A plain bounce does not reach the ledge; with jump held it does. */
export const CAP = { u: -2.8, top: 0.34, w: 1.5 };
/** The dish on its rope is also the way in: what weighs on it pulls the plug up. It sinks DOWN and the plug rises UP; DISH: its middle, width and top. */
export const DISH = { u: 4.65, w: 1.86, y: 3.41 },
  DOWN = 0.62,
  UP = 2.25;
export const things: ThingDef[] = [
  check('canyon', -4, 0.03),
  { id: 'cap', kind: 'sponge', shell: 'canyon', u: CAP.u, y: CAP.top - 0.35, w: CAP.w },
  { id: 'scale', kind: 'plate', shell: 'canyon', u: DISH.u, y: DISH.y, w: DISH.w, need: 1, group: 'dish' },
];
/** One pinch is enough. Once the plug has been all the way up, a catch holds it (and the rope, and so the dish) for good. */
export function rules(w: World, dt: number) {
  const D = w.groups.dish,
    P = w.groups.plug;
  if (!D || !P) return;
  const n = weightAt(w, { shell: 'canyon', u: DISH.u, y: DISH.y + D.dy }, DISH.w),
    dy = damp(D.dy, -DOWN * (w.flags.plug ? 1 : clamp(n, 0, 1)), 3.2, dt),
    up = -dy * (UP / DOWN);
  D.vy = (dy - D.dy) / dt;
  D.dy = dy;
  P.vy = (up - P.dy) / dt;
  P.dy = up;
  if (up > UP - 0.05) w.flags.plug = 1;
}
/** Where he goes in: the hollow. */
export const out = { u: 10.45, y: 0.85 };
export const level: Stretch = {
  id: 'canyon',
  shell,
  things,
  start: { u: -4, y: 0.1 },
  out,
  rules,
};
