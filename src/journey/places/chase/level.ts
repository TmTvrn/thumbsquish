/** The chase, as the rules see it (built in grey: index.ts). The one that gets tired (../../beast/rules.ts) lies asleep behind the first long rock.
 * Seen from safety: he climbs the rock, it wakes, runs into the foot of it, snaps, pants. Then a rock each nine units, then a long bare stretch that
 * cannot be outrun from a standing start (wait for it to pant, or throw it a pinch).
 * Off the last rock it has had enough: now it comes after him and does not tire, straight through whatever he jumps over, all the way to a crack where it does not fit.
 * Its eye does: that is the next place (../cave). */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { pickUp } from '../../../rules/clay/hand';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import {
  FRONT,
  PANT,
  SEE,
  SLEEP,
  SNAP,
  beastOf,
  giveBack,
  isSet,
  restore,
  set,
  tick,
  wake,
  type Lair,
} from '../../beast/rules';

/** The rocks he is safe on: from, to, and how high. */
export const ROCKS = [
  { id: 'rock1', u0: -2, u1: 6, top: 1.5 },
  { id: 'rock2', u0: 17, u1: 20, top: 1.5 },
  { id: 'rock3', u0: 29, u1: 32, top: 1.5 },
  { id: 'rock4', u0: 52, u1: 55, top: 1.5 },
  // low ones, to jump: not high enough to be safe on, and it runs right through them
  { id: 'stump', u0: 59.3, u1: 60.5, top: 0.95 },
  { id: 'bigstump', u0: 66, u1: 69, top: 1.1 },
  { id: 'stump2', u0: 75.5, u1: 76.7, top: 0.95 },
  { id: 'stump3', u0: 81.5, u1: 84, top: 0.95 },
  { id: 'stump4', u0: 89, u1: 90, top: 0.95 },
  { id: 'stump5', u0: 93.6, u1: 94.6, top: 0.95 },
];
export const STUMPS = ROCKS.filter((r) => r.top < 1.12);
/** The amber cap: whoever takes it flies right over the big one behind it. */
export const CAP = { u: 63.6, w: 1.8 };
/** The wall at the end, and how high the crack in it is. */
export const CRACK = { u: 104, top: 2.05 };
export const shell: Shell = land('chase', {
  floor: -5,
  ledges: [
    ledge('plain', [
      [-10, 0],
      [113, 0],
    ]),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 14),
    ...ROCKS.map((r) => wall(r.id, r.u0, r.u1, -1, r.top)),
    wall('crackroof', CRACK.u, 113, CRACK.top, 16),
    wall('right', 110, 115, -4, 16),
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
  out = { u: 107.6, y: 0.02 };

export const LAIR: Lair = {
  shell: 'chase',
  lo: ROCKS[0].u1 + 2,
  hi: CRACK.u - 2.1,
  ground: () => 0,
  rocks: ROCKS.slice(1),
  speed: 7.2,
  run: 5,
  pant: 3,
};
/** Off the last rock: from here on it is mad. */
const ENOUGH = ROCKS[3].u1 + 0.3;
const MAD: Lair = { ...LAIR, mad: true, pant: 1.3, rocks: [ROCKS[3]] };
export const isMad = (w: World) => !!w.flags.chase_mad;
export const lairOf = (w: World) => (isMad(w) ? MAD : LAIR);
/** Where it sleeps. */
export const BED = 11.6;

export function rules(w: World, dt: number) {
  const h = w.hero,
    isHere = h.shell === 'chase';
  if (!isSet(w, 'chase')) set(w, 'chase', BED, -1, SLEEP);
  if (!isHere) {
    if (w.shot?.shell === 'chase') w.shot = null;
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
    w.flags.chase_mad = 0;
    w.shot = null;
    STUMPS.forEach((r) => (w.flags[`chase_broke_${r.id}`] = 0));
    if (h.u < 0) set(w, 'chase', BED, -1, SLEEP);
    else set(w, 'chase', Math.max(LAIR.lo, h.u - 10), 1, PANT);
  }
  const b = beastOf(w, 'chase');
  w.company = b.s === SLEEP ? null : b.u;
  if (b.s === SLEEP) {
    // it wakes when he is up on the long rock and can watch it, or has got past
    if ((h.on && h.u > -0.6 && h.y > 1) || h.u > ROCKS[0].u1) wake(w, LAIR);
  } else {
    if (!isMad(w) && h.u > ENOUGH && h.mode !== 'lost' && h.mode !== 'door') {
      // that does it
      w.flags.chase_mad = 1;
      if (b.u < h.u - 8.5) set(w, 'chase', h.u - 8.5, 1, SEE); // near enough to be seen roaring
      wake(w, MAD);
      w.events.push({ type: 'beast', id: 'mad', shell: 'chase', u: b.u, y: 1, power: 1 });
    }
    tick(w, lairOf(w), dt);
    if (isMad(w)) {
      // the picture runs along with the two of them: it on the left, he in the middle, and room ahead to see what is coming
      w.shot = {
        shell: 'chase',
        u: Math.min(h.u - 0.6, CRACK.u - 3.5),
        y: 3,
        view: 26,
        rate: 2.6,
        keep: Math.max(b.u + 1.5, h.u - 9),
      };
      const now = beastOf(w, 'chase'),
        say = (id: string, u: number) => w.events.push({ type: 'beast', id, shell: 'chase', u, y: 0, power: 1 });
      for (const r of STUMPS)
        if (!w.flags[`chase_broke_${r.id}`] && now.y < 0.5 && now.u + FRONT > r.u0 && now.u < r.u1) {
          w.flags[`chase_broke_${r.id}`] = 1;
          say('smash', r.u0);
        }
      if (now.s === SNAP && b.s !== SNAP && now.u >= MAD.hi) say('smash', CRACK.u); // too big. It tries all the same
    }
  }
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
