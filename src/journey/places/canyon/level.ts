/** The canyon as the rules see it. x to the right, y up, he walks at z = 0. The numbers are the grey scene's (tools/pot/grey-scenes.ts, `open`): what you see must sit exactly on them. */
import { clamp, damp } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { weightAt } from '../../../rules';
import { check, land, ledge, wall, type Stretch, hollow } from '../../level/stretch';
import { lady } from './lady';
/** The deck of the bridge, t from 0 to 1. */
export const sag = (t: number): [number, number] => [2.45 + 4.35 * t, 0.03 + 0.62 * t - 0.62 * Math.sin(Math.PI * t)];
/** The low road under the sagging bridge: its floor, and the amber cap that lets him out onto the far bank. */
export const LOW_FLOOR = -1.4,
  LOW_CAP = { u: 6.1, top: -1.07, w: 1.0 };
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
      'bridgeEntry',
      Array.from({ length: 8 }, (_, i) => sag(i / 18)),
      { group: 'drop' },
    ),
    ledge(
      'bridge',
      Array.from({ length: 12 }, (_, i) => sag((i + 7) / 18)),
    ),
    ledge('lowroad', [
      [2.55, LOW_FLOOR],
      [6.65, LOW_FLOOR],
    ]),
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
        [3.45, 3.41],
        [5.85, 3.41],
      ],
      { group: 'dish' },
    ), // sinks under whatever stands on it
  ],
  blocks: [
    wall('left', -16, -13.6, -2, 14),
    wall('right', 14.4, 17, -2, 14),
    wall('lowLeft', 2.0, 2.55, -2.5, -0.12),
    wall('lowRoof', 3.85, 4.65, LOW_FLOOR + 0.58, -0.38),
    wall('lowRight', 6.65, 7.2, -2.5, 0.45),
    { ...wall('plug', 9.85, 14.4, 0.5, 14), group: 'plug', end: true }, // the stone before the hollow
  ],
});
/** The first bouncy thing: under the first hanging ledge, its top low enough to walk up on. A plain bounce does not reach the ledge; with jump held it does. */
export const CAP = { u: -2.8, top: 0.34, w: 1.5 };
/** The dish on its rope is also the way in: what weighs on it pulls the plug up. It sinks DOWN and the plug rises UP; DISH: its middle, width and top. */
export const DISH = { u: 4.65, w: 2.4, y: 3.41 },
  DOWN = 0.62,
  UP = 2.25;
export const things: ThingDef[] = [
  // along the low road, past where he had to go flat; and up on the second hanging ledge, for whoever goes on holding jump
  hollow('canyon', 1, 5.7, LOW_FLOOR),
  hollow('canyon', 2, 1.3, 3.79),
  check('canyon', -4, 0.03),
  { id: 'cap', kind: 'sponge', shell: 'canyon', u: CAP.u, y: CAP.top - 0.35, w: CAP.w },
  { id: 'lowCap', kind: 'sponge', shell: 'canyon', u: LOW_CAP.u, y: LOW_CAP.top - 0.35, w: LOW_CAP.w },
  { id: 'scale', kind: 'plate', shell: 'canyon', u: DISH.u, y: DISH.y, w: DISH.w, need: 1, group: 'dish' },
];
/** How long the stone is shown. */
const SHOW = 2.2;
/** One pinch is enough. Once the plug has been all the way up, a catch holds it (and the rope, and so the dish) for good. */
export function rules(w: World, dt: number) {
  lady(w, dt);
  const drop = w.groups.drop;
  if (drop) {
    const h = w.hero,
      wants = h.shell === 'canyon' && h.on === 'bridgeEntry' && (h.squash > 0.85 || h.mode === 'slam');
    if (wants) w.flags.drop = 0.55;
    else if (w.flags.drop > 0) w.flags.drop = Math.max(0, w.flags.drop - dt);
    drop.dy = w.flags.drop > 0 ? -20 : 0;
    drop.vy = 0;
  }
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
  told(w, up, dt);
  if (up > UP - 0.05) w.flags.plug = 1;
}
/** Where the stone hangs. */
export const STONE = 10.34;
/** It is heard as it sets off and as the catch takes it, and the first time he is shown it going up: on an upright phone the dish and the hole are not in one picture. */
function told(w: World, up: number, dt: number) {
  const h = w.hero,
    say = (id: string, power: number) =>
      w.events.push({ type: 'gear', id, shell: 'canyon', u: STONE, y: 1.9 + up, power });
  if (!w.flags.plug) {
    if (up > 0.12 && !w.flags.rising) {
      w.flags.rising = 1;
      say('creak', 0.7);
    } else if (up < 0.04) delete w.flags.rising;
    if (up > UP - 0.05) say('knock', 0.9);
  }
  const t = w.flags.shown ?? 0;
  if (h.shell !== 'canyon') {
    if (w.shot?.shell === 'canyon') w.shot = null;
    return;
  }
  if (t >= SHOW || (t === 0 && !(w.flags.rising && h.u < 8))) return;
  w.flags.shown = t + dt;
  if (t + dt >= SHOW) {
    w.shot = null;
    return;
  }
  const u = Math.min(h.u, STONE),
    view = clamp(((STONE - u) / 2 + 1.3) / 0.24, 17, 25);
  w.shot = { shell: 'canyon', u: (u + STONE) / 2, y: 2.6, view, keep: STONE, rate: 3 };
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
