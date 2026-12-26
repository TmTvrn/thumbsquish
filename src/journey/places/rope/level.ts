/** The rope lift as the rules see it (built in grey: index.ts). Three things hang on ropes over wheels.
 * The lift: a dish with a stone on the other end. He is 13 and it lifts 10, so he throws pieces of himself up ahead, rides up, and calls them.
 * The bridge: it hangs far down over a chasm, and a little dish on the other end of its rope lifts it when seven pinches lie in it. He crosses as the small rest of himself and jumps high, then calls.
 * The balance: two dishes on one rope. Whichever side is heavier goes down: he throws into the other one until it outweighs him on his. */
import { weightAt } from '../../../rules';
import { clamp, damp } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { check, land, wall, type Stretch, hollow } from '../../level/stretch';
import { guide } from './guide';
/** The cliff: too high for a spring jump from about nine pinches on. */
export const UP = 3.8,
  LIFT: [number, number] = [2.12, 4.9],
  /** It goes up with this much on it, or less. */ BEARS = 10,
  /** The floor of the gap, under the dish: a step down that he can walk back out of. */ PIT = -0.32,
  /** The chasm, the bridge over it, and the dish that lifts it: how much it takes, how far it sinks, and how far the bridge hangs when it is empty. */
  LIP = 13,
  DECK: [number, number] = [12.98, 21.52],
  PAN: [number, number] = [14.1, 16.3],
  PAN_Y = UP + 1.5,
  PAN_SINK = 0.45,
  NEED = 7,
  HANGS = 2.2,
  /** A bridge that hangs lower than this cannot be stood on (nobody gets back up from there). */ SOLID = -1.2,
  /** The bank beyond the chasm: from the bridge it is a high jump. */ BANK = UP + 2.1,
  /** The balance: the dish he stands on, the one he throws into, how high his goes and how low the other. */
  SEAT: [number, number] = [27, 29.5],
  COUNTER: [number, number] = [29.7, 31.9],
  COUNTER_Y = BANK + 1,
  RISE = 4.6,
  SINK = 2.2,
  CREST = BANK + RISE;
/** The high road over the second machine: reached only with a full spring jump from `top`, then across to `overthere`. */
export const HIGH: [string, number, number, number][] = [
  ['high1', 8.6, 10.6, UP + 2.25],
  ['high2', 11.8, 14.0, UP + 4.25],
  ['high3', 15.6, 18.4, UP + 5.55],
];
const flat = (id: string, a: number, b: number, y: number, group?: string) => ({
  id,
  path: [
    [a, y],
    [b, y],
  ] as [number, number][],
  depth: 2,
  clay: 'firm' as const,
  group,
});
export const shell: Shell = land('rope', {
  floor: -4.4,
  ledges: [
    {
      id: 'lead',
      path: [
        [-10, 0.04],
        [-4, 0],
        [2.08, 0],
      ],
      depth: 2,
      clay: 'firm',
    },
    flat('pit', 2.08, 5, PIT),
    flat('lift', LIFT[0], LIFT[1], 0, 'lift'),
    {
      id: 'top',
      path: [
        [4.98, UP],
        [7, UP + 0.08],
        [11, UP + 0.08],
        [LIP, UP],
      ],
      depth: 2,
      clay: 'firm',
    },
    ...HIGH.map(([id, a, b, y]) => flat(id, a, b, y)),
    flat('deck', DECK[0], DECK[1], UP, 'deck'),
    flat('pan', PAN[0], PAN[1], PAN_Y, 'pan'),
    flat('overthere', 21.5, 27.0, BANK),
    flat('hollow', 26.5, 32.4, BANK - 1.3),
    flat('seat', SEAT[0], SEAT[1], BANK, 'seat'),
    flat('counter', COUNTER[0], COUNTER[1], COUNTER_Y, 'counter'),
    flat('crest', 32.4, 42, CREST),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 20),
    wall('right', 39.6, 43, -4, 20),
    // their faces end the way: nothing to cling to or haul himself up by. Thrown clay still takes hold of them
    { ...wall('cliff', 5.0, LIP, -6, UP - 0.04), end: true },
    { ...wall('farbank', 21.5, 26.5, -6, BANK - 0.04), end: true },
    wall('under', 26.5, 32.4, -6, BANK - 1.34),
    { ...wall('face', 32.4, 39.6, -6, CREST - 0.04), end: true },
  ],
});
export const things: ThingDef[] = [
  hollow('rope', 1, 31.2, BANK - 1.3),
  hollow('rope', 2, 17, UP + 5.55),
  check('rope', -4),
  check('rope', 7.6, UP, '2'),
  check('rope', 23, BANK, '3'),
  // the two dishes, as things: a quick throw bends to land in them (aimed a little high: on the clay that already lies there)
  {
    id: 'pan',
    kind: 'plate',
    shell: 'rope',
    u: (PAN[0] + PAN[1]) / 2,
    y: PAN_Y + 0.35,
    w: PAN[1] - PAN[0],
    need: 12,
    group: 'pan',
  },
  {
    id: 'counter',
    kind: 'plate',
    shell: 'rope',
    u: (COUNTER[0] + COUNTER[1]) / 2,
    y: COUNTER_Y + 0.35,
    w: COUNTER[1] - COUNTER[0],
    need: 12,
    group: 'counter',
  },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 37, y: CREST };
const on = (w: World, group: string, [a, b]: [number, number], y: number) =>
  weightAt(w, { shell: 'rope', u: (a + b) / 2, y: y + w.groups[group].dy }, b - a);
/** What the lift bears. */
export const loadOn = (w: World) => on(w, 'lift', LIFT, 0);
export const panLoad = (w: World) => on(w, 'pan', PAN, PAN_Y);
export const seatLoad = (w: World) => on(w, 'seat', SEAT, BANK);
export const counterLoad = (w: World) => on(w, 'counter', COUNTER, COUNTER_Y);
export const rises = (load: number) => (load <= BEARS ? UP : 0);
/** Where the bridge wants to hang (0: across) with this much in the dish. Each pinch shows. */
export const deckAt = (load: number) => (load >= NEED ? 0 : load * 0.15 - HANGS);
/** Says it when a machine sets off for somewhere new, and once when it is there. */
function tell(w: World, key: string, goal: number, y: number, u: number, height: number) {
  const say = (id: string) => w.events.push({ type: 'gear', id, shell: 'rope', u, y: height, power: 1 });
  if (goal !== (w.flags[`${key}To`] ?? 0)) {
    w.flags[`${key}To`] = goal;
    w.flags[key] = 1;
    say('creak');
  } else if (w.flags[key] && Math.abs(y - goal) < 0.12) {
    w.flags[key] = 0;
    say('knock');
  }
}
function move(G: World['groups'][string], to: number, rate: number, dt: number) {
  const y = damp(G.dy, to, rate, dt);
  G.vy = (y - G.dy) / dt;
  G.dy = y;
}
/** The knot sits on its peg until something heavy lands in the dish; when he is back at the bottom and off the dish, it is back on its peg. */
function lift(w: World, dt: number) {
  const G = w.groups.lift,
    h = w.hero,
    n = loadOn(w),
    stands = h.shell === 'rope' && h.on === 'lift';
  if (n >= 5) w.flags.lift = 1;
  else if (h.shell === 'rope' && h.y < 1.2 && !stands) w.flags.lift = 0;
  // too heavy: it gives a little under him and stays
  if (stands && n > BEARS && !w.flags.nodded && G.dy < 0.1) {
    w.flags.nodded = 1;
    w.flags.nod = w.t;
    w.events.push({ type: 'gear', id: 'nod', shell: 'rope', u: h.u, y: h.y, power: 1 });
  } else if (h.on && !stands) w.flags.nodded = 0;
  const nod = w.flags.nodded && w.t - w.flags.nod < 0.4,
    holds = w.flags.lift && !n, // nothing on it any more: it stays where it is
    to = !w.flags.lift ? 0 : holds ? G.dy : rises(n);
  tell(w, 'liftGoes', holds ? (w.flags.liftGoesTo ?? 0) : to, G.dy, 3.5, G.dy);
  move(G, nod && to === 0 ? -0.16 : to, nod ? 14 : 1.7, dt);
}
/** The bridge follows its dish. `deck` is where it hangs, for the picture; below SOLID nobody can stand on it. */
function bridge(w: World, dt: number) {
  const G = w.groups.deck,
    n = panLoad(w),
    was = w.flags.deck ?? -HANGS,
    to = deckAt(n),
    y = damp(was, to, to > was ? 2.2 : 3.5, dt),
    solid = y > SOLID ? y : -30;
  w.flags.deck = y;
  G.vy = solid > -30 && G.dy > -30 ? (solid - G.dy) / dt : 0;
  G.dy = solid;
  tell(w, 'deckGoes', n >= NEED ? HANGS : 0, y + HANGS, 17, UP + y);
  if (n > (w.flags.panHad ?? 0) && n < NEED)
    w.events.push({ type: 'gear', id: 'nod', shell: 'rope', u: 17, y: UP + y, power: 0.4 });
  w.flags.panHad = n;
  move(w.groups.pan, -PAN_SINK * clamp(n / NEED, 0, 1), 6, dt);
}
/** The heavier side goes down; short of that, each pinch in the other dish shows. */
function balance(w: World, dt: number) {
  const n = counterLoad(w),
    up = n > seatLoad(w),
    part = up ? 1 : n * 0.03;
  tell(w, 'seatGoes', up ? RISE + 0.25 : 0, w.groups.seat.dy, 28, BANK + w.groups.seat.dy);
  move(w.groups.seat, (RISE + 0.25) * part, 2.3, dt);
  move(w.groups.counter, -SINK * part, 2.3, dt);
}
export function rules(w: World, dt: number) {
  guide(w, dt);
  if (!w.groups.lift) return;
  lift(w, dt);
  if (!w.groups.deck) return;
  bridge(w, dt);
  balance(w, dt);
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
