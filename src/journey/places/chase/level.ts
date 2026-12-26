/** The chase, as the rules see it (built in grey: index.ts). The one that gets tired (../../beast/rules.ts) lies asleep behind the first long rock.
 * Seen from safety: he climbs the rock, it wakes, runs into the foot of it, snaps, pants. Then a rock each nine units, then a long bare stretch that
 * cannot be outrun from a standing start (wait for it to pant, or throw it a pinch).
 * Off the last rock it has had enough: now it comes after him and does not tire, straight through whatever he jumps over, all the way to a crack where it does not fit.
 * Its eye does: it comes in after him on its stalk, again and again (`nook`), and brings down what closed the way on. In the next place (../cave) it is already looking in. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { pickUp } from '../../../rules/clay/hand';
import { mindOf, setMode } from '../../../rules/mind';
import { T, scaleOf } from '../../../rules/tuning';
import { check, land, ledge, wall, type Stretch, hollow } from '../../level/stretch';
import {
  FLAT,
  FRONT,
  PANT,
  PEEL,
  RUN,
  SEE,
  SKID,
  SLEEP,
  SNAP,
  WEDGE,
  WEDGED,
  beastOf,
  giveBack,
  isSet,
  jam,
  restore,
  set,
  squash,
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
/** After the second rock: an overhanging perch where he is safe for a breath while it bonks itself flat underneath. */
export const BREATH = { u0: 23.0, u1: 25.6, y: 1.65 };
/** Over the long bare stretch: a smooth downhill chute for whoever has learnt to roll. */
export const CHUTE: [number, number][] = [
  [33.4, 3.05],
  [38.0, 2.05],
  [49.8, 1.45],
];
/** The amber cap: whoever takes it flies right over the big one behind it. */
export const CAP = { u: 63.6, w: 1.8 };
/** The rock at the end, how high the crack in it is, and how far in it goes: there a plug of loose clay (as thick as `plug`) shuts the way on. */
export const CRACK = { u: 104, top: 2.05, back: 109.2, plug: 0.7 };
export const shell: Shell = land('chase', {
  floor: -5,
  ledges: [
    ledge('plain', [
      [-10, 0],
      [114, 0],
    ]),
    ledge('breath', [
      [BREATH.u0, BREATH.y],
      [BREATH.u1, BREATH.y],
    ]),
    ledge('chute', CHUTE, { clay: 'glazed' }),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 14),
    ...ROCKS.map((r) => wall(r.id, r.u0, r.u1, -1, r.top)),
    wall('crackroof', CRACK.u, 116, CRACK.top, 16),
    { ...wall('chaseplug', CRACK.back, CRACK.back + CRACK.plug, -1, CRACK.top), group: 'chase_plug', end: true },
    wall('right', 111.5, 116, -4, 16),
  ],
});
export const things: ThingDef[] = [
  // lying down with that behind him
  hollow('chase', 1, 24.3, BREATH.y),
  hollow('chase', 2, 67.5, 1.1),
  check('chase', -5),
  check('chase', 18.5, ROCKS[1].top, '2'),
  check('chase', 30.5, ROCKS[2].top, '3'),
  check('chase', 53.5, ROCKS[3].top, '4'),
  { id: 'chasecap', kind: 'sponge', shell: 'chase', u: CAP.u, y: 0, w: CAP.w },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 109.7, y: 0.02 };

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
const MAD: Lair = {
  ...LAIR,
  mad: true,
  pant: 1.3,
  rocks: [ROCKS[3]],
  peep: (w) => ({ u: w.flags.chase_eye ?? CRACK.u - 0.6, y: w.flags.chase_eyeY ?? 1.6 }),
};
export const isMad = (w: World) => !!w.flags.chase_mad;
export const lairOf = (w: World) => (isMad(w) ? MAD : LAIR);
/** Where it sleeps. */
export const BED = 11.6;

/** He is in the crack once he is past this: nothing can bite him any more. */
const IN = CRACK.u + 0.35;
/** So long at the most until it hits the rock behind him. */
const SOON = 0.6;
/** Its eye with both lids is this big, and always this far from him. It never touches him. */
const LIDS = 1.02,
  AIR = 0.14;
const halfOf = (w: World) => T.half * scaleOf(w.hero.size);
const nose = (w: World) => LIDS + AIR + halfOf(w) * 1.15;
/** How deep in the crack its eye wants to be: [from this second on, how far past the edge, how high, how briskly]. Every heave begins with a step back. `HIM`: as near to him as he is when his back is to the plug. */
const HIM = 99,
  { heave, again, stuck, lunge, end } = WEDGED;
const PUSH: [from: number, in_: number, y: number, rate: number][] = [
  [0, -0.95, 1.5, 40], // flat against the rock
  [0.21, 0.35, 1.15, 18], // there is a hole! It looks in
  [heave, 0, 1.2, 22],
  [heave + 0.14, 1.2, 1.02, 15],
  [heave + 0.36, 1.45, 1.05, 4],
  [heave + 0.62, 0.8, 1.12, 9], // slips back
  [again, 0.55, 1.2, 22],
  [again + 0.14, 2.0, 0.98, 15],
  [again + 0.36, 2.25, 1.04, 4],
  // something holds it. It pulls, twice, and nothing moves
  [stuck, 1.7, 1.16, 24],
  [stuck + 0.17, 1.95, 1.08, 20],
  [stuck + 0.34, 1.6, 1.2, 24],
  [stuck + 0.5, 1.8, 1.1, 14],
  [lunge, 0.9, 1.24, 20],
  [lunge + 0.16, HIM, 1, 30], // so nearly
  [lunge + 0.38, HIM - 0.5, 0.92, 9],
  [end, HIM - 1.2, 0.86, 5],
];
/** The last lunge shakes the plug loose: from here on it falls, and at `end` the way is free. */
export const GIVES = lunge + 0.2;
/** 0 shut, 1 fallen away. */
export const fallen = (w: World) => {
  const b = beastOf(w, 'chase');
  return b.s === WEDGE ? clamp((b.t - GIVES) / (end - GIVES), 0, 1) : 0;
};
/** In the crack: safe, but not alone. He keeps the reins; it is his nerve that fails him, at the back of it. */
function nook(w: World, dt: number) {
  const h = w.hero,
    f = w.flags,
    m = mindOf(w),
    before = beastOf(w, 'chase');
  f.chase_in = (f.chase_in ?? 0) + dt;
  jam(w, MAD, dt, SOON - f.chase_in, !!f.chase_seen);
  const b = beastOf(w, 'chase'),
    isJammed = b.s === WEDGE,
    say = (id: string, u: number) => w.events.push({ type: 'beast', id, shell: 'chase', u, y: 0, power: 1 }),
    jolt = () => (f.thump = (f.thump ?? 0) + 1);
  if (isJammed && before.s !== WEDGE) {
    jolt();
    if (h.on && h.mode === 'ground') {
      // the whole rock jumps, and he with it
      setMode(h, 'air');
      h.on = null;
      h.onClay = null;
      h.y += 0.03;
      h.vy = 2.8;
    }
  }
  if (isJammed && before.t < GIVES && b.t >= GIVES) {
    jolt();
    say('gives', CRACK.back);
  }
  const isOpen = isJammed && b.t >= end;
  if (isOpen) f.chase_seen = 1;
  shutPlug(w, !isOpen);
  // the eye, and he before it: whoever stands in its way is hurried along by it, and it stops short of him
  const far = CRACK.back - halfOf(w) - nose(w);
  let to = -0.95,
    y = 1.6,
    rate = 30;
  if (isJammed) for (const p of PUSH) if (b.t >= p[0]) [, to, y, rate] = p;
  if (isJammed && b.t > end + 1.2) y -= 0.05 * (Math.floor(b.t / 0.7) % 2); // worn out: it only breathes
  const wants = to > 50 ? far + to - HIM : Math.min(CRACK.u + to, far),
    keepsOff = h.u - nose(w);
  f.chase_eye = Math.min(damp(f.chase_eye ?? CRACK.u - 0.95, wants, rate, dt), Math.max(keepsOff, CRACK.u - 0.95));
  f.chase_eyeY = damp(f.chase_eyeY ?? 1.6, y, rate, dt);
  if (isJammed && wants > keepsOff && h.mode !== 'held') h.vx = Math.max(h.vx, 6.5);
  else if (h.u < IN + 0.4) h.vx = Math.max(h.vx, 3); // not out there again: his own run carries him in
  h.look = { shell: 'chase', u: f.chase_eye, y: f.chase_eyeY - 0.3 };
  // with his back to the plug, or if nobody moves him, he makes himself small, until the player wants anything else of him
  const { prev } = m,
    isAtBack = h.u > CRACK.back - halfOf(w) - 0.25,
    isLeftAlone = !prev.jump && !prev.squash && !prev.throw && !prev.call,
    cowers =
      !isOpen && isLeftAlone && (isAtBack ? prev.x > -0.2 : isJammed && Math.abs(prev.x) < 0.2 && wants <= keepsOff);
  if (h.mode === 'held') {
    if (!cowers) calm(w);
  } else if (cowers && h.on && h.mode === 'ground' && Math.abs(h.vx) < (isAtBack ? 9 : 0.5)) {
    setMode(h, 'held');
    h.act = 'peek';
    h.vx = 0;
    h.face = -1;
  }
  // seen from the side, with the rock cut open: it on the left, he on the right. With every heave the picture gives a jerk nearer, and in after the eye; at the end on to where he is going
  const t = isJammed ? b.t : 0,
    n = [heave, again, lunge].filter((s) => t > s + 0.14).length;
  w.shot = {
    shell: 'chase',
    u: CRACK.u + [0.9, 1.15, 1.4, 1.6][n] + 0.55 * fallen(w),
    y: [2, 1.95, 1.9, 1.85][n],
    view: [16, 15.2, 14.4, 13.7][n],
    rate: n ? 11 : 6,
    keep: CRACK.u - 1.6, // held upright: its face stays, its back may go
  };
}
/** He dares to move again. */
function calm(w: World) {
  const h = w.hero;
  if (h.act !== 'peek') return;
  h.act = null;
  setMode(h, 'ground');
}
const shutPlug = (w: World, isShut: boolean) => (w.groups.chase_plug.dy = isShut ? 0 : 30);
/** As if he had never been in there (that he has seen it is not forgotten). */
function leaveNook(w: World) {
  if (!w.flags.chase_in) return;
  w.flags.chase_in = 0;
  delete w.flags.chase_eye;
  delete w.flags.chase_eyeY;
  w.hero.look = null;
}

export function rules(w: World, dt: number) {
  const h = w.hero,
    isHere = h.shell === 'chase';
  if (!isSet(w, 'chase')) set(w, 'chase', BED, -1, SLEEP);
  if (!isHere) {
    if (w.shot?.shell === 'chase') w.shot = null;
    if (w.flags.chase_here) {
      giveBack(w, 'chase');
      w.company = null;
      leaveNook(w);
    }
    w.flags.chase_here = 0;
    return;
  }
  w.flags.chase_here = 1;
  // set back to a checkpoint: it starts over from well behind him, out of breath
  if (w.events.some((e) => e.type === 'back' && e.shell === 'chase')) {
    restore(w, 'chase');
    w.flags.chase_mad = 0;
    w.flags.chase_bonk = 0;
    w.shot = null;
    leaveNook(w);
    shutPlug(w, true);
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
    if (isMad(w) && (w.flags.chase_in || (h.u > IN && h.y < CRACK.top))) {
      if (h.mode !== 'door' && h.mode !== 'lost') nook(w, dt);
      return;
    }
    tick(w, lairOf(w), dt);
    // one breath: safe on the overhang after the second rock, it charges underneath and bonks itself flat (FLAT -> PEEL)
    if (!isMad(w)) {
      const now = beastOf(w, 'chase');
      if (
        h.on === 'breath' &&
        !w.flags.chase_bonk &&
        (now.s === RUN || now.s === SNAP || now.s === SKID) &&
        now.u > BREATH.u0 - FRONT - 0.6 &&
        now.u < BREATH.u1 + FRONT + 0.6
      ) {
        squash(w, LAIR);
        w.flags.chase_bonk = 1;
      } else if (h.on !== 'breath' && now.s !== FLAT && now.s !== PEEL) {
        w.flags.chase_bonk = 0;
      }
    }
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
