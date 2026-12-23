/** The rope lift as the rules see it (built in grey: src/journey/places/grey.ts). A dish on a rope, over two wheels, with a stone on the other end. All of him weighs 13, the stone lifts 10 all the way: so he throws pieces of himself up ahead, rides up, and picks himself up again. */
import { weightAt } from '../../../rules';
import { clamp, damp } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { check, land, wall, type Stretch } from '../../level/stretch';
export const UP = 2.75,
  LIFT: [number, number] = [2.12, 4.9];
export const shell: Shell = land('rope', {
  floor: -4.4,
  ledges: [
    {
      id: 'rim',
      path: [
        [-10, 0.04],
        [-4, 0],
        [2.08, 0],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 'lift',
      path: [
        [LIFT[0], 0],
        [LIFT[1], 0],
      ],
      depth: 2,
      clay: 'firm',
      group: 'lift',
    },
    {
      id: 'top',
      path: [
        [4.98, UP],
        [7, UP + 0.08],
        [14, UP + 0.08],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 'shelf',
      path: [
        [-6.9, 4.1],
        [-4.3, 4.1],
      ],
      depth: 2,
      clay: 'firm',
    },
  ],
  blocks: [wall('left', -13, -9.6, -4, 14), wall('right', 13.6, 16, -4, 14), wall('cliff', 5.0, 15, -6, UP - 0.04)],
});
export const things: ThingDef[] = [check('rope', -4)];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 12.4, y: UP + 0.08 };
/** What it bears, and how far up that lets it go. */
export const loadOn = (w: World) =>
  weightAt(w, { shell: 'rope', u: (LIFT[0] + LIFT[1]) / 2, y: w.groups.lift.dy }, LIFT[1] - LIFT[0]);
export const rises = (load: number) => UP * clamp((13 - load) / 3, 0, 1);
/** The knot sits on its peg until something heavy lands in the dish; when he is back at the bottom, it is back on its peg. */
export function rules(w: World, dt: number) {
  const G = w.groups.lift,
    h = w.hero;
  if (!G) return;
  const n = loadOn(w);
  if (n >= 5) w.flags.lift = 1;
  else if (h.shell === 'rope' && h.y < 1.2 && h.u < LIFT[0]) w.flags.lift = 0;
  const y = damp(G.dy, w.flags.lift ? (n > 0 ? rises(n) : G.dy) : 0, 1.7, dt);
  G.vy = (y - G.dy) / dt;
  G.dy = y;
}
export const level: Stretch = {
  id: 'rope',
  shell,
  things,
  start: { u: -5, y: 0.1 },
  from,
  out,
  rules,
};
