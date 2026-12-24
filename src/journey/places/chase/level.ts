/** The chase, as the rules see it (built in grey: index.ts). The one that gets tired (../../beast/rules.ts) lies asleep behind the first long rock.
 * Seen from safety: he climbs the rock, it wakes, runs into the foot of it, snaps, pants. Then a rock each nine units, then a long bare stretch that
 * cannot be outrun from a standing start (wait for it to pant, or throw it a pinch), and last a bounce up into a crack where it does not fit. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { pickUp } from '../../../rules/clay/hand';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { PANT, SLEEP, beastOf, giveBack, isSet, restore, set, tick, wake, type Lair } from '../../beast/rules';

/** The rocks he is safe on: from, to, and how high. */
export const ROCKS = [
  { id: 'rock1', u0: -2, u1: 6, top: 1.5 },
  { id: 'rock2', u0: 17, u1: 20, top: 1.5 },
  { id: 'rock3', u0: 29, u1: 32, top: 1.5 },
  { id: 'rock4', u0: 52, u1: 55, top: 1.5 },
  /** a low one, to jump: not high enough to be safe on */ { id: 'stump', u0: 59.3, u1: 60.5, top: 0.95 },
];
/** The wall at the end with the crack in it, and the amber cap before it that gets him up there. */
export const CLIFF = { u: 66, top: 3.1 },
  CAP = { u: 63.6, w: 1.8 };
export const shell: Shell = land('chase', {
  floor: -5,
  ledges: [
    ledge('plain', [
      [-10, 0],
      [66, 0],
    ]),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 14),
    ...ROCKS.map((r) => wall(r.id, r.u0, r.u1, -1, r.top)),
    wall('crackwall', CLIFF.u, 76, -4, CLIFF.top),
    wall('right', 74, 79, -4, 16),
  ],
});
export const things: ThingDef[] = [
  check('chase', -5),
  check('chase', 18.5, ROCKS[1].top, '2'),
  check('chase', 30.5, ROCKS[2].top, '3'),
  check('chase', 53.5, ROCKS[3].top, '4'),
  { id: 'chasecap', kind: 'sponge', shell: 'chase', u: CAP.u, y: 0, w: CAP.w },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 70.5, y: CLIFF.top + 0.02 };

export const LAIR: Lair = {
  shell: 'chase',
  lo: ROCKS[0].u1 + 2,
  hi: CLIFF.u - 2.1,
  ground: () => 0,
  rocks: ROCKS.slice(1),
  speed: 7.2,
  run: 5,
  pant: 3,
};
/** Where it sleeps. */
export const BED = 11.6;

export function rules(w: World, dt: number) {
  const h = w.hero,
    isHere = h.shell === 'chase';
  if (!isSet(w, 'chase')) set(w, 'chase', BED, -1, SLEEP);
  if (!isHere) {
    if (w.flags.chase_here) {
      giveBack(w, 'chase');
      w.company = null;
    }
    w.flags.chase_here = 0;
    return;
  }
  w.flags.chase_here = 1;
  // set back to a checkpoint: it starts over from well behind him, out of breath
  if (w.events.some((e) => e.type === 'back' && e.shell === 'chase')) {
    restore(w, 'chase');
    if (h.u < 0) set(w, 'chase', BED, -1, SLEEP);
    else set(w, 'chase', Math.max(LAIR.lo, h.u - 10), 1, PANT);
  }
  const b = beastOf(w, 'chase');
  w.company = b.s === SLEEP ? null : b.u;
  if (b.s === SLEEP) {
    // it wakes when he is up on the long rock and can watch it, or has got past
    if ((h.on && h.u > -0.6 && h.y > 1) || h.u > ROCKS[0].u1) wake(w, LAIR);
  } else tick(w, LAIR, dt);
  if (h.mode !== 'held' && h.mode !== 'lost' && h.mode !== 'door') pickUp(w);
}
export const level: Stretch = {
  id: 'chase',
  shell,
  things,
  start: { u: -5, y: 0.1 },
  from,
  out,
  rules,
};
