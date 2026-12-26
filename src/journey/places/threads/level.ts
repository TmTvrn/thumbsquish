/** The Long Ravel, as the rules see it. Everything here is knitted of one thread, and it comes undone.
 * First the road ravels away behind him, and what lay under it is laid open. Then threads he pulls himself: clay in a loop lets down what hangs at its other end, and called back it goes up again, with him on it.
 * Then a road that ends at a wall: let it ravel, the way goes on below. And at last all of it at once, with the ball that winds it up at his heels, and one long leap. */
import { weightAt } from '../../../rules';
import { clamp, damp } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { country, endOf, felt, frontOf, isRound, knit, print, wool, type Ravel } from '../../felt/rules';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';

/** The banks: after the first run, beyond the second machine, and the hall under the road that ends at a wall. */
export const Y1 = 1.2,
  Y2 = Y1 + 6,
  /** The loops hang over the road: he walks through under them, and jumps in if he wants. (On the ground he only took back what he had put there.) */ LOOP =
    Y1 + 1.5,
  HALL = 2.4,
  /** The far side of the last leap. */ END = { u: 131, y: -1 };
/** A loop, and what hangs on the other end of its thread: how high above where it is wanted, and how much clay pulls it all the way down. */
export interface Pull {
  id: string;
  loop: [number, number];
  leaf: [number, number];
  y: number;
  high: number;
  need: number;
}
export const PULLS: Pull[] = [
  { id: 'th_one', loop: [31, 33], leaf: [38, 45.6], y: Y1, high: 4.6, need: 5 },
  { id: 'th_two', loop: [50, 52], leaf: [55, 58.4], y: Y1 + 0.12, high: Y2 - Y1 - 0.02, need: 7 },
];
export const RUNS: Record<'first' | 'shaft' | 'last', Ravel> = {
  first: {
    id: 'th_first',
    speed: 2.7,
    parts: knit('th_first', [
      [[-3, 0], [3, 0.5], [7, 0.2]],
      [[8.7, 0.2], [13, 0.9]],
      [[13.7, 1.8], [18, 1.8]],
      [[20, 1.2], [24, Y1]],
    ]), // prettier-ignore
  },
  shaft: { id: 'th_shaft', speed: 3.4, parts: knit('th_shaft', [[[63, Y2], [70, Y2]]]) }, // prettier-ignore
  last: {
    id: 'th_last',
    keeps: true,
    speed: 3,
    parts: knit('th_last', [
      [[80, HALL], [88, HALL + 0.8]],
      [[89.6, HALL + 0.8], [97.4, HALL + 0.2]],
      [[100.4, HALL + 0.2], [103.8, HALL + 0.2]],
      [[104.4, HALL + 1.1], [109.6, HALL + 1.5]],
      [[110.4, HALL + 3.9], [119, HALL + 4.4]],
    ]), // prettier-ignore
  },
};
const loops = PULLS.flatMap((p) => [
  ledge(`${p.id}loop`, [[p.loop[0], LOOP], [p.loop[1], LOOP]], { group: `${p.id}loop`, look: 'thread' }), // prettier-ignore
  ledge(`${p.id}leaf`, [[p.leaf[0], p.y], [p.leaf[1], p.y]], { group: `${p.id}leaf`, look: 'knit' }), // prettier-ignore
]);
const steps = (id: string, all: [number, number, number][]) => all.map(([a, b, y], i) => ledge(`${id}${i}`, [[a, y], [b, y]])); // prettier-ignore
export const shell: Shell = land('threads', {
  floor: -7,
  ledges: [
    ledge('th_start', [
      [-11, 0.1],
      [-7, 0],
      [-3, 0],
    ]),
    ...RUNS.first.parts,
    // under it: a chamber nobody sees into until its roof has ravelled away
    ledge('th_under', [
      [9.4, -3],
      [24, -3],
    ]),
    ...steps('th_step', [
      [19.4, 24, -1.85],
      [20.8, 24, -0.75],
      [22.2, 24, 0.3],
    ]),
    ledge('th_bank1', [
      [24, Y1],
      [38, Y1],
    ]),
    ledge('th_bank2', [
      [45.6, Y1],
      [58.4, Y1],
    ]),
    ...loops,
    ledge('th_shelf', [
      [49.4, Y2 + 0.5],
      [52.6, Y2 + 0.5],
    ]),
    ledge(
      'th_bank3',
      [
        [58.4, Y2],
        [63, Y2],
      ],
      { look: 'ground' },
    ),
    ...RUNS.shaft.parts,
    ledge(
      'th_hall',
      [
        [63, HALL],
        [80, HALL],
      ],
      { look: 'ground' },
    ),
    ...RUNS.last.parts,
    ledge('th_end', [
      [END.u - 6, END.y],
      [152, END.y],
    ]),
  ],
  blocks: [
    wall('left', -14, -10.4, -8, 24),
    wall('right', 149.7, 154, -8, 34),
    { ...wall('th_rock0', -10.4, -3, -8, -0.06), end: true },
    { ...wall('th_rib', 8.4, 9.4, -8, -1.4), end: true },
    { ...wall('th_rock1', 24, 38, -8, Y1 - 0.06), end: true },
    { ...wall('th_rock2', 45.6, 58.4, -8, Y1 - 0.06), end: true },
    { ...wall('th_cliff', 58.4, 63, -8, Y2 - 0.06), end: true },
    { ...wall('th_stop', 70, 75, HALL + 1.7, Y2 + 9), end: true },
    { ...wall('th_rock3', 63, 80, -8, HALL - 0.06), end: true },
    { ...wall('th_rock4', END.u - 6, 150.6, -8, END.y - 0.06), end: true },
  ],
});
const cushion = { id: 'th_felt', u: 107.8, y: HALL + 1.95 };
export const things: ThingDef[] = [
  check('threads', -7, 0),
  print('threads', 1, 11, -3),
  check('threads', 26.4, Y1, '2'),
  check('threads', 47, Y1, '3'),
  print('threads', 2, 50.6, Y2 + 0.5),
  check('threads', 60.4, Y2, '4'),
  check('threads', 73, HALL, '5'),
  wool('th_wool1', 'threads', 77, HALL, 2.6),
  wool('th_wool2', 'threads', 92.8, HALL + 0.5, 3),
  felt(cushion.id, 'threads', cushion.u, cushion.y, 2.2),
  wool('th_wool3', 'threads', 114.6, HALL + 4.1, 3.4),
  check('threads', 137, END.y, '6'),
  // the loops, as things: a quick throw bends to land in them
  ...PULLS.map((p): ThingDef => ({
    id: `${p.id}dish`,
    kind: 'plate',
    shell: 'threads',
    u: (p.loop[0] + p.loop[1]) / 2,
    y: LOOP + 0.05,
    w: p.loop[1] - p.loop[0],
    need: p.need,
    group: `${p.id}loop`,
  })),
];
export const from = { u: -8.4, y: 0.05 },
  out = { u: 149, y: END.y };

/** How much clay pulls on this thread. */
export const loadOf = (w: World, p: Pull) =>
  weightAt(w, { shell: 'threads', u: (p.loop[0] + p.loop[1]) / 2, y: LOOP }, p.loop[1] - p.loop[0]);
/** So long nothing goes up yet when clay is taken out of a loop. */
const SLACK = 0.5;
function pull(w: World, p: Pull, dt: number) {
  const loop = w.groups[`${p.id}loop`],
    leaf = w.groups[`${p.id}leaf`];
  if (!loop || !leaf) return;
  const n = loadOf(w, p),
    part = clamp(n / p.need, 0, 1),
    /** (it begins hanging high) */ was = w.flags[`${p.id}at`] ?? p.high,
    want = p.high * (1 - part),
    // it comes down briskly and goes up at a pace one can ride
    // (first the slack is taken up)
    slack = n < (w.flags[`${p.id}had`] ?? 0) ? SLACK : Math.max(0, (w.flags[`${p.id}slack`] ?? 0) - dt),
    speed = want > was && slack > 0 ? 0 : clamp((want - was) * 3, -5, 2.6),
    at = was + speed * dt,
    say = (id: string, power: number) =>
      w.events.push({ type: 'gear', id, shell: 'threads', u: (p.leaf[0] + p.leaf[1]) / 2, y: p.y + at, power });
  if (n !== (w.flags[`${p.id}had`] ?? 0) && w.hero.shell === 'threads')
    say(part === 1 || n === 0 ? 'creak' : 'nod', 0.6);
  if (Math.abs(at - want) < 0.05 && Math.abs(was - want) >= 0.05 && w.hero.shell === 'threads') say('knock', 0.5);
  w.flags[`${p.id}slack`] = slack;
  w.flags[`${p.id}had`] = n;
  w.flags[`${p.id}at`] = at;
  leaf.vy = w.t > dt * 2 ? (at - leaf.dy) / dt : 0;
  leaf.dy = at;
  const low = damp(loop.dy, -0.24 * part, 9, dt);
  loop.vy = (low - loop.dy) / dt;
  loop.dy = low;
}
/** The ball that has wound up the last road flies off its end after him, bounces, and lies still. Seconds since then; undefined: not yet. */
export const flownFor = (w: World): number | undefined => w.flags.th_flown;
function last(w: World, dt: number) {
  const h = w.hero,
    front = frontOf(w, RUNS.last),
    t = w.things.find((q) => q.def.id === cushion.id);
  // the cushion goes with the road it lies on
  if (t) t.y = front !== null && front > cushion.u + 0.9 ? -40 : cushion.y - 0.35;
  if (front === null) delete w.flags.th_flown;
  else if (front >= endOf(RUNS.last)) {
    const was = w.flags.th_flown ?? 0;
    w.flags.th_flown = was + dt;
    for (const at of BALL.lands)
      if (was < at && was + dt >= at)
        w.events.push({ type: 'gear', id: 'knock', shell: 'threads', u: 135, y: END.y, power: 0.8 });
  }
  const leaps = h.shell === 'threads' && !h.on && h.u > endOf(RUNS.last) + 0.3 && h.u < END.u + 8 && isRound(w);
  if (leaps) w.shot = { shell: 'threads', u: h.u + 4, y: h.y - 1.2, view: 29, rate: 2, keep: h.u };
  else if (h.shell === 'threads' && h.u > 47.6 && h.u < 58.3 && h.y < Y2 + 1)
    w.shot = { shell: 'threads', u: 53.4, y: Y1 + 3.6, view: 25, rate: 2, keep: h.u };
  else if (h.shell === 'threads' && h.u > 28.5 && h.u < 45.4)
    w.shot = { shell: 'threads', u: 37.2, y: Y1 + 2.4, view: 25, rate: 2, keep: h.u };
  else if (w.shot?.shell === 'threads') w.shot = null;
}
/** Its flight: when it lands, once and again. */
export const BALL = { lands: [1.5, 2.3] };
export function rules(w: World, dt: number) {
  country(w, dt, 'threads', { ravels: Object.values(RUNS) });
  for (const p of PULLS) pull(w, p, dt);
  last(w, dt);
}
export const level: Stretch = {
  id: 'threads',
  shell,
  things,
  start: { u: -8.4, y: 0.1 },
  from,
  out,
  rules,
};
