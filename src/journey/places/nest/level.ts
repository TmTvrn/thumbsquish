/** The Nest, as the rules see it. Down a soft shaft into the heart of the wool, past one more burr; a quiet room before it; and the big one that lives there (boss.ts).
 * Where it sat, there is a hollow that is exactly his size. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { burrThing, runBurrs, type Burr } from '../../felt/burrs';
import { littleThing, runLittle } from '../../felt/little';
import { country, felt, net, print, wool } from '../../felt/rules';
import { onward, settle } from '../../level/cup';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { BIG, boss, BREATH, C, CUSHIONS, FLOOR, HOLE, isAwake, isBound, isWon, LOOP, pulledOf } from './boss';

/** Where he comes in, high up; under the hole in the floor; and what only somebody light gets up to. */
export const TOP = 9,
  LOW = -3.5,
  PERCH = { u: 35.6, y: 8.1 },
  /** A hollow in the side of the shaft, behind whoever floats down. */ NICHE = { u: -3.4, y: 3.2 };
export const GUARD: Burr = { id: 'ne_guard', u: 7.4, y: 7.6, r: 0.7, reach: 6.6, fling: [-3, 3] };
const [L, R] = HOLE,
  rock = (id: string, u0: number, u1: number, y0: number, y1: number) => ({ ...wall(id, u0, u1, y0, y1), end: true });
export const shell: Shell = land('nest', {
  floor: -9,
  ledges: [
    ledge('ne_top', [
      [-10, TOP],
      [-1, TOP],
    ]),
    ledge(
      'ne_niche',
      [
        [-5.4, NICHE.y],
        [-1, NICHE.y],
      ],
      { look: 'ground' },
    ),
    ledge(
      'ne_left',
      [
        [-1, 0],
        [L, 0],
      ],
      { look: 'ground' },
    ),
    ...FLOOR,
    net('nest', 'ne_net', [L, 0], [R, 0]),
    ledge(
      'ne_right',
      [
        [R, 0],
        [51, 0],
      ],
      { look: 'ground' },
    ),
    ledge('ne_low', [
      [L, LOW],
      [R, LOW],
    ]),
    // and up again, on either side
    ...[1, -1].flatMap((s) =>
      [0, 1].map((k) => {
        const from = s > 0 ? L : R,
          to = from + s * (2.3 - 1.1 * k),
          y = LOW + 1.15 * (k + 1);
        return ledge(`ne_step${s > 0 ? 'l' : 'r'}${k}`, [
          [Math.min(from, to), y],
          [Math.max(from, to), y],
        ]);
      }),
    ),
    ledge('ne_shelfl', [
      [C.u - 7, 2.9],
      [C.u - 3.6, 2.9],
    ]),
    ledge('ne_shelfr', [
      [C.u + 3.6, 2.9],
      [C.u + 7, 2.9],
    ]),
    ledge('ne_perch', [
      [PERCH.u - 1.1, PERCH.y],
      [PERCH.u + 1.1, PERCH.y],
    ]),
    ledge(
      'ne_loop',
      [
        [LOOP.u - LOOP.w / 2, LOOP.y],
        [LOOP.u + LOOP.w / 2, LOOP.y],
      ],
      { group: 'ne_loop', look: 'thread' },
    ),
  ],
  blocks: [
    wall('left', -13, -9.6, -10, 26),
    wall('right', 50, 54, -10, 26),
    rock('ne_rock0', -9.6, -1, NICHE.y + 2.1, TOP - 0.06),
    rock('ne_rock1', -9.6, -5.4, NICHE.y - 0.1, NICHE.y + 2.1),
    rock('ne_rock2', -9.6, -1, -9, NICHE.y - 0.06),
    // the far side of the shaft, open below
    rock('ne_hang', 9.4, 11.2, 3.6, 24),
    rock('ne_bank0', -1, L, -9, -0.06),
    rock('ne_bank1', R, 51, -9, -0.06),
    rock('ne_bed', L, R, -9, LOW - 0.06),
  ],
});
export const things: ThingDef[] = [
  check('nest', -7, TOP),
  wool('ne_wool0', 'nest', -4.2, TOP, 2.8),
  print('nest', 1, NICHE.u, NICHE.y),
  felt('ne_felt0', 'nest', 1, 0.45, 1.8),
  check('nest', 5.4, 0, '2'),
  check('nest', 13, 0, '3'),
  wool('ne_wool1', 'nest', 15.4, 0, 2.6),
  felt('ne_feltl1', 'nest', C.u - CUSHIONS[0], 0.45, 2.6),
  felt('ne_feltl2', 'nest', C.u - CUSHIONS[1], 3.35, 2),
  felt('ne_feltr2', 'nest', C.u + CUSHIONS[1], 3.35, 2),
  felt('ne_feltr1', 'nest', C.u + CUSHIONS[0], 0.45, 2.6),
  wool('ne_wool2', 'nest', 36.7, 0, 2.6),
  wool('ne_wool3', 'nest', C.u, LOW, 2.4),
  print('nest', 2, PERCH.u, PERCH.y),
  check('nest', 44, 0, '4'),
  littleThing('nest', 10, 0),
  burrThing('nest', GUARD),
  burrThing('nest', BIG),
];
export const from = { u: -8.2, y: TOP + 0.02 },
  /** The last hole. */ HOLE_OUT = { u: 48.4, y: 0.02 };
function look(w: World) {
  const h = w.hero,
    isIn = h.shell === 'nest';
  if (isIn && h.u > 12.4 && !isWon(w)) {
    const pulls = isBound(w);
    w.shot = {
      shell: 'nest',
      u: pulls ? 33 : C.u + 0.25 * (h.u - C.u),
      y: isAwake(w) ? 3.7 + 1.5 * pulledOf(w) : 3.2,
      view: pulls ? 31 : 28,
      rate: isAwake(w) ? 2.4 : 1.4,
      keep: h.u,
    };
  } else if (isIn && h.u > -1.5 && h.u < 9.6 && h.y > 1.5)
    w.shot = { shell: 'nest', u: 3, y: Math.max(4.4, h.y - 0.6), view: 24, rate: 2, keep: h.u };
  // it hangs over him, soft at last: that he should see
  else if (isIn && isWon(w) && h.u > 16 && h.u < 38)
    w.shot = { shell: 'nest', u: C.u + 0.4 * (h.u - C.u), y: 4.9, view: 28, rate: 1.6, keep: h.u };
  else if (w.shot?.shell === 'nest') w.shot = null;
}
export function rules(w: World, dt: number) {
  country(w, dt, 'nest', { gusts: BREATH });
  runBurrs(w, dt, 'nest', [GUARD]);
  boss(w, dt);
  runLittle(w, dt, 'nest', isWon(w) ? undefined : 13.6);
  look(w);
  settle(w, dt, { shell: 'nest', u: C.u, y: 0.1, r: 0.95, rim: 0.3, shut: !isWon(w) });
  onward(w, { shell: 'nest', ...HOLE_OUT });
}
export const level: Stretch = {
  id: 'nest',
  shell,
  things,
  start: { u: -8.2, y: TOP + 0.1 },
  from,
  rules,
};
