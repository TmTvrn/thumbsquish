/** The top of the sleeper, as the rules see it (built in grey: index.ts). The one that gets tired once more, and this time it has to be put down.
 * A heavy stone hangs over the middle on the same rope as a dish. Clay in the dish hoists the stone; calling the clay back lets it go.
 * The thing is under it when it has run to the hump beside it where he stands, or when it eats a pinch thrown there.
 * Three times, each a little more: the stone wants one pinch, then three, then five, and the thing runs longer; the third time the dish hangs high and an amber cap comes up to reach it.
 * The third blow leaves it flat for good, and the rope's jerk hauls up the fold of skin that shut the way on. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { weightAt } from '../../../rules';
import { pickUp } from '../../../rules/clay/hand';
import { T, scaleOf } from '../../../rules/tuning';
import { check, land, ledge, wall, type Stretch, hollow } from '../../level/stretch';
import {
  FLAT,
  PANT,
  SLEEP,
  TALL,
  beastOf,
  giveBack,
  isSet,
  stays,
  restore,
  set,
  squash,
  tick,
  wake,
  type Lair,
} from '../../beast/rules';

/** The hump beside the stone: stand on it, and the thing comes to stand under the stone. */
export const HUMP = { id: 'hump', u0: 11, u1: 13.8, top: 1.5 };
/** The stone: its middle, half its width, and how high its underside hangs at rest and how much higher when fully hoisted. */
export const STONE = { u: 8.7, half: 1.6, rest: 4.3, hoist: 2.4 };
/** The dish: its middle, width and height, how far it sinks, and how much higher it hangs in the last round. */
export const DISH = { u: 3, w: 2.8, y: 1.75, sink: 0.45, raise: 0.95 };
/** The amber cap that comes up for the last round. */
export const CAP = { u: -0.2, w: 2.2 };
/** Each round: pinches the stone wants, and how the thing is. */
export const ROUNDS = [
  { need: 1, speed: 6.8, run: 3.0, pant: 3.6 },
  { need: 3, speed: 7.0, run: 3.4, pant: 3.6 },
  { need: 5, speed: 6.4, run: 3.0, pant: 4.5 },
];
/** The fold that shuts the way on: where, and how far it is hauled up. */
export const GATE = { u0: 18, u1: 19.2, up: 9 };
export const shell: Shell = land('crown', {
  floor: -5,
  ledges: [
    ledge('back', [
      [-10, 0],
      [24, 0],
    ]),
    ledge(
      'seesaw',
      [
        [DISH.u - DISH.w / 2, DISH.y],
        [DISH.u + DISH.w / 2, DISH.y],
      ],
      { group: 'seesaw' },
    ),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 14),
    wall(HUMP.id, HUMP.u0, HUMP.u1, -1, HUMP.top),
    { ...wall('fold', GATE.u0, GATE.u1, -1, 14), group: 'fold', end: true },
    wall('right', 23.6, 28, -4, 16),
  ],
});
export const things: ThingDef[] = [
  hollow('crown', 1, -8.4, 0),
  hollow('crown', 2, 12.4, HUMP.top),
  check('crown', -5),
  // (`need`: throws are bent into it until it holds this many)
  { id: 'crownscale', kind: 'plate', shell: 'crown', u: DISH.u, y: DISH.y, w: DISH.w, need: 5, group: 'seesaw' },
  { id: 'crowncap', kind: 'sponge', shell: 'crown', u: CAP.u, y: -9, w: CAP.w },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 22, y: 0.02 };
/** Arriving, the whole arena is seen once. */
export const LOOK = { u: 6.5, y: 4.4, view: 25, secs: 2.2 };
/** Where it sleeps. */
export const BED = 15.9;

export const roundOf = (w: World) => Math.min(2, w.flags.cr_round ?? 0);
export const isDone = (w: World) => (w.flags.cr_round ?? 0) >= 3;
/** The pinches the stone wants now. Never so many that he has next to nothing left: whoever comes up short of clay can still do it. */
export function needOf(w: World) {
  const all = w.chunks.reduce((n, l) => n + (l.state !== 'taken' || l.shell === 'crown' ? (l.n ?? 1) : 0), w.hero.size);
  return Math.max(1, Math.min(ROUNDS[roundOf(w)].need, all - 3));
}
/** How high the stone's underside is. */
export const stoneY = (w: World) => w.flags.cr_y ?? STONE.rest;
/** How many pinches lie in the dish, or stand on it. */
export const inDish = (w: World) => w.things.find((t) => t.def.id === 'crownscale')?.data.weight as number | undefined;

export const lairOf = (w: World): Lair => {
  const r = ROUNDS[roundOf(w)];
  return {
    shell: 'crown',
    lo: 4.4,
    hi: 15.9,
    ground: () => 0,
    rocks: [HUMP],
    speed: r.speed,
    run: r.run,
    pant: r.pant,
  };
};

/** The stone on its rope, and the dish on the other end. */
function stone(w: World, L: Lair, dt: number) {
  const D = w.groups.seesaw,
    h = w.hero;
  if (!D) return;
  const r = roundOf(w),
    need = isDone(w) ? 1 : needOf(w),
    high = !isDone(w) && r === 2 ? DISH.raise : 0,
    load = weightAt(w, { shell: 'crown', u: DISH.u, y: DISH.y + D.dy }, DISH.w),
    part = clamp(load / need, 0, 1);
  // the dish: higher in the last round, and it gives under what is in it
  const dy = damp(D.dy, high - DISH.sink * part, 4, dt);
  D.vy = (dy - D.dy) / dt;
  D.dy = dy;

  let y = stoneY(w),
    v = w.flags.cr_v ?? 0;
  const say = (id: string, power: number) => w.events.push({ type: 'gear', id, shell: 'crown', u: STONE.u, y, power });
  const to = STONE.rest + STONE.hoist * part;
  if (load > (w.flags.cr_load ?? 0)) say('creak', part);
  w.flags.cr_load = load;
  if (w.flags.cr_fall === 1) {
    // it falls
    v -= 40 * dt;
    y += v * dt;
    const b = beastOf(w, 'crown'),
      under = b.s !== FLAT && Math.abs(b.u - STONE.u) < STONE.half + 0.8 && b.y < 0.8,
      floor = under ? TALL - 0.5 : b.s === FLAT && Math.abs(b.u - STONE.u) < STONE.half + 0.8 ? 0.9 : 0.05;
    // on him first: pressed flat and squeezed out at the side, nothing lost
    if (
      h.shell === 'crown' &&
      h.mode !== 'held' &&
      Math.abs(h.u - STONE.u) < STONE.half + T.half * scaleOf(h.size) &&
      h.y + 1 > y &&
      h.y < y + 1
    ) {
      h.u = STONE.u + (h.u < STONE.u ? -1 : 1) * (STONE.half + 0.75);
      h.squash = 1;
      w.events.push({ type: 'splat', shell: 'crown', u: h.u, y: h.y, power: 0.6 });
    }
    if (y <= floor) {
      y = floor;
      v = 0;
      say('knock', 1);
      w.flags.cr_fall = 2;
      w.flags.cr_wait = 0;
      if (under) {
        squash(w, L);
        w.flags.cr_round = (w.flags.cr_round ?? 0) + 1;
        if (isDone(w)) stays(w, 'crown');
        w.flags.cr_wait = -0.9;
      }
    }
  } else if (w.flags.cr_fall === 2) {
    // lies a moment, then the rope takes it up again; on the last blow it goes on down onto the flat one
    w.flags.cr_wait += dt;
    if (under(w) && y > 0.9) y = Math.max(0.9, y - 3 * dt);
    if (w.flags.cr_wait > 0.5) w.flags.cr_fall = 0;
  } else if (!isDone(w)) {
    // armed once it is all the way up: whatever takes the weight off then lets it go
    if (w.flags.cr_armed && part < 1) {
      w.flags.cr_armed = 0;
      w.flags.cr_fall = 1;
      v = 0;
      say('snap', 1);
    } else {
      if (part > 0 && part < 1 && Math.abs(y - to) < 0.02 && !w.flags.cr_nod) {
        w.flags.cr_nod = 1;
        say('nod', part);
      }
      if (part === 0 || part === 1) w.flags.cr_nod = 0;
      const want = clamp((to - y) * 4, -2.5, 2.8);
      y += want * dt;
      v = 0;
      if (part >= 1 && y > to - 0.15) {
        w.flags.cr_armed = 1;
        say('knock', 0.5);
      }
    }
  } else y = damp(y, 0.9, 1.5, dt); // and there it stays, on the flat one
  w.flags.cr_y = y;
  w.flags.cr_v = v;
}
const under = (w: World) =>
  beastOf(w, 'crown').s === FLAT && Math.abs(beastOf(w, 'crown').u - STONE.u) < STONE.half + 0.8;

/** The fold goes up, the cap comes out. */
function gear(w: World, dt: number) {
  const G = w.groups.fold;
  if (G) {
    const to = isDone(w) && w.flags.cr_wait > 0.3 ? GATE.up : 0,
      dy = G.dy + clamp(to - G.dy, -6 * dt, 4.5 * dt);
    G.vy = (dy - G.dy) / dt;
    G.dy = dy;
    if (to && !w.flags.cr_opened) {
      w.flags.cr_opened = w.t;
      w.events.push({ type: 'gear', id: 'creak', shell: 'crown', u: GATE.u0, y: 2, power: 1 });
    }
  }
  const cap = w.things.find((t) => t.def.id === 'crowncap');
  if (cap) {
    const up = roundOf(w) === 2 && !isDone(w) && beastOf(w, 'crown').s !== FLAT;
    cap.y = damp(cap.y < -1 && up ? -0.35 : cap.y, up ? 0 : -9, up ? 5 : 1.2, dt);
  }
}

/** The camera: the arena once on arriving, the way on once it opens. */
function shots(w: World, dt: number) {
  const h = w.hero,
    end = () => {
      if (w.shot?.shell === 'crown') w.shot = null;
    };
  if (h.shell !== 'crown') {
    w.flags.cr_seen = 0;
    return end();
  }
  const opened = w.flags.cr_opened ?? 0;
  if (opened && w.t - opened < 2) {
    w.shot = { shell: 'crown', u: 13, y: 3.6, view: 19, keep: GATE.u0 };
    return;
  }
  const t = w.flags.cr_seen ?? 0;
  if (t >= LOOK.secs) return end();
  const acts = !!h.aim || h.mode === 'throw' || (h.on === null && h.vy > 1);
  if (acts || h.u > -0.5 || (t === 0 && (h.u > -3 || h.y > 1.5)) || (w.flags.cr_round ?? 0) > 0) {
    w.flags.cr_seen = LOOK.secs;
    return end();
  }
  w.flags.cr_seen = t + dt;
  if (t + dt >= LOOK.secs) return end();
  w.shot = { shell: 'crown', u: LOOK.u, y: LOOK.y, view: LOOK.view };
}

export function rules(w: World, dt: number) {
  const h = w.hero,
    isHere = h.shell === 'crown';
  if (!isSet(w, 'crown')) set(w, 'crown', BED, -1, SLEEP);
  shots(w, dt);
  if (!isHere) {
    if (w.flags.crown_here) {
      giveBack(w, 'crown');
      w.company = null;
    }
    w.flags.crown_here = 0;
    return;
  }
  w.flags.crown_here = 1;
  const L = lairOf(w);
  // set back to the checkpoint: the rounds he has won stay, the rest starts over
  if (w.events.some((e) => e.type === 'back' && e.shell === 'crown')) {
    restore(w, 'crown');
    w.flags.cr_fall = w.flags.cr_armed = 0;
    w.flags.cr_y = isDone(w) ? 0.9 : STONE.rest;
    if (!isDone(w)) set(w, 'crown', BED, -1, roundOf(w) ? PANT : SLEEP);
  }
  const b = beastOf(w, 'crown');
  w.company = b.s === SLEEP || isDone(w) ? null : b.u;
  if (b.s === SLEEP) {
    if (h.u > 0 && !isDone(w)) wake(w, L);
  } else tick(w, L, dt);
  stone(w, L, dt);
  gear(w, dt);
  if (h.mode !== 'held' && h.mode !== 'lost' && h.mode !== 'door') pickUp(w);
}
export const level: Stretch = {
  id: 'crown',
  shell,
  things,
  start: { u: -5, y: 0.1 },
  from,
  out,
  rules,
};
