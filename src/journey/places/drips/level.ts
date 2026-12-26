/**
 * The Drips: up the inside of a hollow trunk where the wax runs, and down the outside of it on the biggest drop of all.
 *   1 on the floor, where nothing can go wrong: a fall of wax to walk through, a drop to wait for, and a ridge to and fro up to the first shelf
 *   2 past a fall that runs and rests: up beside it, and through while it rests
 *   3 under two drops that let go one after the other: they take a ridge with them, so go when they have gone
 *   4 no warm wax here, it is too cold: but a drop that lands sets, and is a step for a while
 *   5 all of it, wide and high, to and fro up to the rim, and over it
 *   6 the big drop, that has been hanging there all the time. It bears him. For a moment
 * He cannot be lost in here: whoever falls, falls onto the shelf below.
 */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp } from '../../../core/math';
import { springOn } from '../../../rules';
import { mindOf } from '../../../rules/mind';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { drop, fall, runWax, setLedge, type Drop, type Fall } from '../../wax/run';

/** The shelves inside the trunk, from below: height, and from where to where. Each reaches a little over the one below it, so that whoever slips loses one of them, never two. */
export const SHELF = {
    first: { y: 5, u0: -9.6, u1: 1.4 },
    second: { y: 9, u0: 0.2, u1: 9 },
    third: { y: 13, u0: -9.6, u1: 1.4 },
    cold1: { y: 15.3, u0: 0.9, u1: 9 },
    cold2: { y: 17.6, u0: 5.1, u1: 9 },
    fifth: { y: 19.9, u0: -9.6, u1: 6.2 },
  },
  /** The rim of the trunk. */ RIM = { u0: 9, u1: 11, y: 26.6 },
  /** The big one: where its top is while it hangs, and when it has landed. */ BIG = {
    u: 14.7,
    half: 2.5,
    y: 25.4,
    lands: 1.5,
  };
export const FALLS: Fall[] = [
  { id: 'dripsfall1', u: -0.6, top: 11.4, low: 0, w: 1.3, on: 2.2, off: 2.8 },
  { id: 'dripsfall2', u: 1.2, top: 28.7, low: SHELF.fifth.y, w: 1.4, on: 1.8, off: 3.8 },
];
export const DROPS: Drop[] = [
  { id: 'dripsd1', u: -4.6, y: 4.2, to: 0, period: 4.6 },
  { id: 'dripsd2', u: 3.4, y: 14.35, to: SHELF.second.y, period: 6.6, at: 0.5 },
  { id: 'dripsd3', u: 6.8, y: 14.35, to: SHELF.second.y, period: 6.6 },
  // they set where they land, one after the other, up the cold side
  { id: 'dripsc1', u: -1.1, y: 19, to: SHELF.third.y, period: 5, cold: 'dripsset1' },
  { id: 'dripsc2', u: 4.2, y: 19, to: SHELF.cold1.y, period: 5, at: -1.3, cold: 'dripsset2' },
  { id: 'dripsc3', u: 7.9, y: 21.4, to: SHELF.cold2.y, period: 5, at: -2.6, cold: 'dripsset3' },
  { id: 'dripsd4', u: 4.8, y: 29.7, to: SHELF.fifth.y, period: 5, at: 1.5 },
];
const shelf = (id: string, k: keyof typeof SHELF) =>
  ledge(id, [
    [SHELF[k].u0, SHELF[k].y],
    [SHELF[k].u1, SHELF[k].y],
  ]);
export const shell: Shell = land('drips', {
  floor: -5,
  ledges: [
    ledge('dripsfloor', [
      [-10, 0],
      [9, 0],
    ]),
    shelf('dripsfirst', 'first'),
    shelf('dripssecond', 'second'),
    shelf('dripsthird', 'third'),
    shelf('dripscold1', 'cold1'),
    shelf('dripscold2', 'cold2'),
    shelf('dripsfifth', 'fifth'),
    ...DROPS.filter((d) => d.cold).map(setLedge),
    ledge('dripsyard', [
      [11, 0],
      [30, 0],
    ]),
    ledge('dripsbig', [[BIG.u - BIG.half, BIG.y - 0.05], [BIG.u - 1, BIG.y], [BIG.u + 1, BIG.y], [BIG.u + BIG.half, BIG.y - 0.05]], { group: 'dripsbig', look: 'own' }), // prettier-ignore
    ledge('dripshigh', [
      [18.6, 4.3],
      [22, 4.3],
    ]),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 46),
    { ...wall('dripsbark', RIM.u0, RIM.u1, -6, RIM.y), end: true },
    wall('right', 25.8, 31, -4, 46),
  ],
  bands: [
    { id: 'dripsw1', u0: 0.4, u1: 9, y0: 0, y1: 4.7 },
    { id: 'dripsw2', u0: -9.5, u1: -1.4, y0: SHELF.first.y, y1: 10.2 },
    { id: 'dripsw3', u0: 0.9, u1: 9, y0: SHELF.second.y, y1: 12.8 },
    { id: 'dripsw5', u0: -9.4, u1: RIM.u0, y0: SHELF.fifth.y, y1: RIM.y + 0.8 },
  ],
});
export const things: ThingDef[] = [
  check('drips', -3.4),
  check('drips', -4, SHELF.first.y, '2'),
  check('drips', 8.2, SHELF.second.y, '3'),
  check('drips', -4.6, SHELF.third.y, '4'),
  check('drips', -4, SHELF.fifth.y, '5'),
  { id: 'print-drips1', kind: 'print', shell: 'drips', u: -8.7, y: SHELF.third.y },
  { id: 'print-drips2', kind: 'print', shell: 'drips', u: 20.6, y: 4.3 },
  ...FALLS.map((f) => fall('drips', f)),
  ...DROPS.map((d) => drop('drips', d)),
  // what is left of the big one, once it has landed: a cushion
  { id: 'dripscushion', kind: 'sponge', shell: 'drips', u: BIG.u, y: -60, w: BIG.half * 2 },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 25, y: 0.02 };

/** The big drop bears him so long, trembling; then it lets go, slowly at first. */
export const HOLDS = 1.1,
  SINKS = 13,
  /** How high its landing throws him. */ FLINGS = [3.6, 9] as const;
/** 0 it hangs, 1 it trembles under him, 2 it falls, 3 it lies there as a cushion. */
export const bigNow = (w: World) => w.flags.dripsBig ?? 0;
function bigDrop(w: World, dt: number) {
  const h = w.hero,
    G = w.groups.dripsbig,
    now = bigNow(w),
    stands = h.shell === 'drips' && h.on === 'dripsbig',
    down = BIG.lands - BIG.y,
    say = (id: string, power = 1) =>
      w.events.push({ type: 'wax', id, shell: 'drips', u: BIG.u, y: BIG.y + G.dy, power });
  if (now === 0) {
    if (!stands) return;
    w.flags.dripsBig = 1;
    w.flags.dripsT = 0;
    say('swell');
  } else if (now === 1) {
    w.flags.dripsT += dt;
    const p = clamp(w.flags.dripsT / HOLDS, 0, 1),
      y = -0.5 * p * p;
    G.vy = (y - G.dy) / dt;
    G.dy = y;
    if (p < 1) return;
    w.flags.dripsBig = 2;
    say('let go');
  } else if (now === 2) {
    G.vy = Math.max(-12, G.vy - SINKS * dt);
    G.dy = Math.max(down, G.dy + G.vy * dt);
    // it takes him along, whatever he does with his feet
    if (stands) mindOf(w).highest = h.y;
    if (G.dy > down) return;
    w.flags.dripsBig = 3;
    G.vy = 0;
    say('plop');
    w.flags.thump = (w.flags.thump ?? 0) + 1;
    if (Math.abs(h.u - BIG.u) < BIG.half + 0.4 && h.shell === 'drips' && h.y > BIG.lands - 0.3 && h.y < BIG.lands + 0.8)
      springOn(w, mindOf(w), 'dripscushion', BIG.lands, FLINGS[0], FLINGS[1], 0.7);
    G.dy = -90; // from now on it is the cushion
    w.things.find((t) => t.def.id === 'dripscushion')!.y = BIG.lands - 0.35;
  }
}
/** Up on the last shelf for the first time: how high it still goes. */
const LOOK = { u: 3.5, y: 24, view: 29, secs: 2 };
function lookUp(w: World, dt: number) {
  const h = w.hero,
    t = w.flags.dripsLook ?? 0;
  if (t < LOOK.secs && (t > 0 || (h.shell === 'drips' && h.on === 'dripsfifth'))) {
    w.flags.dripsLook = h.on ? t + dt : LOOK.secs;
    w.shot = { shell: 'drips', u: LOOK.u, y: LOOK.y, view: LOOK.view, keep: h.u };
  } else if (w.shot?.shell === 'drips') w.shot = null;
}
export function rules(w: World, dt: number) {
  runWax(w, 'drips', FALLS, DROPS);
  bigDrop(w, dt);
  if (w.hero.shell === 'drips') lookUp(w, dt);
}
export const level: Stretch = {
  id: 'drips',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
