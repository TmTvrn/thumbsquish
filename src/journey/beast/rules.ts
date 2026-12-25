/** The one that gets tired. It is faster than he is, but it has to stop and pant: he cannot outrun it, only outlast it or outwit it.
 * It sees him (and rears, so that he knows), runs, tires, pants. A pinch of him that lands before it stops it: it eats that.
 * What it bites off him or eats it keeps, and coughs up where it next pants. No clay is ever lost. No drawing in here; all it knows is in `w.flags` under the name of its lair: each place has its own. */
import { clamp } from '../../core/math';
import type { Chunk, World } from '../../core/world';
import { goHome } from '../../rules/clay/chunks';
import { stampOff } from '../../rules/clay/hand';
import { mindOf, setMode } from '../../rules/mind';
import { T, scaleOf, speedOf } from '../../rules/tuning';

export const SLEEP = 0,
  IDLE = 1,
  SEE = 2,
  RUN = 3,
  TURN = 4,
  SKID = 5,
  SNAP = 6,
  PANT = 7,
  EAT = 8,
  GULP = 9,
  GAG = 10,
  FLAT = 11,
  PEEL = 12,
  /** jammed against the rock at the end of the chase, its stalk stuffed into the crack after him */ WEDGE = 13;
/** What it does while it is jammed there, in seconds after it hit the rock: hits it, heaves twice, finds that it is stuck, and gives one last lunge. */
export const WEDGED = { slam: 0, heave: 0.42, again: 1.2, stuck: 2, lunge: 2.7, end: 3.2 };

/** How long each lasts, in seconds. */
export const SECONDS = {
  see: 0.8,
  turn: 0.4,
  skid: 0.45,
  snap: 1.3,
  eat: 2.5,
  gulp: 1,
  gag: 1.3,
  flat: 1.8,
  peel: 1.6,
};
/** So far its mouth reaches ahead of its middle, its rump behind, and so high above the ground its bite. */
export const FRONT = 2.1,
  BACK = 1.2,
  REACH = 1.15;
/** How high its back is when it stands. */
export const TALL = 3.1;

/** Something he can stand on to be out of its reach. It leaps over it, unless he is up there. */
export interface Rock {
  u0: number;
  u1: number;
  top: number;
}
/** Where it lives. */
export interface Lair {
  shell: string;
  /** Its middle never goes left or right of these. */ lo: number;
  hi: number;
  ground(u: number): number;
  rocks: Rock[];
  speed: number;
  /** Seconds a run lasts (the last part of it tired), and seconds it pants. */ run: number;
  pant: number;
  /** While it is jammed: where in the crack its eye has got to. Given by the place. */ peep?(w: World): {
    u: number;
    y: number;
  };
  /** It has had enough: it comes after him without tiring, never far behind and never quite there as long as he keeps running. */ mad?: boolean;
}

export interface Beast {
  u: number;
  /** above the ground (in a leap) */ y: number;
  dir: number;
  s: number;
  /** seconds in this state */ t: number;
  /** seconds it has run of this run */ ran: number;
  /** what it is after, when it eats: a chunk's id */ food: number;
  /** already coughed in this pant */ coughed: number;
}
const KEYS = ['u', 'y', 'dir', 's', 't', 'ran', 'food', 'coughed'] as const;

/** The name of one of its flags in the lair on this shell. */
const key = (shell: string, k: string) => `${shell}_b_${k}`;
export const isSet = (w: World, shell: string) => w.flags[key(shell, 's')] !== undefined;
/** A copy to read, or to change and put back with `keep`. */
export function beastOf(w: World, shell: string): Beast {
  const b = {} as Beast;
  for (const k of KEYS) b[k] = w.flags[key(shell, k)] ?? 0;
  return b;
}
export function keep(w: World, shell: string, b: Beast) {
  for (const k of KEYS) w.flags[key(shell, k)] = b[k];
}
export function set(w: World, shell: string, u: number, dir: number, s: number, t = 0) {
  keep(w, shell, { u, y: 0, dir, s, t, ran: 0, food: 0, coughed: 0 });
}
const go = (b: Beast, s: number) => {
  b.s = s;
  b.t = 0;
};

const say = (w: World, L: Lair, b: Beast, id: string, power = 1) =>
  w.events.push({ type: 'beast', id, shell: L.shell, u: b.u, y: L.ground(b.u) + b.y, power });

/** 0..1: how worn out it is in this run. */
export const tired = (L: Lair, b: Beast) => (L.mad ? 0 : clamp((b.ran - (L.run - 1.6)) / 1.6, 0, 1));
/** How fast it comes when it is mad: it catches up from afar, breathes down his neck, and is a little slower than he can run. Whoever stops or stumbles is bitten. */
const pace = (w: World, L: Lair, b: Beast) => {
  const gap = Math.abs(w.hero.u - b.u) - FRONT,
    his = speedOf(w.hero.size);
  return gap > 6 ? L.speed * 1.15 : gap > 1.9 ? his * 1.12 : his * 0.9;
};

/** It has these: clay bitten off him or eaten. They lie nowhere until it coughs them up. */
const INSIDE = -100;
const isIn = (w: World, shell: string, l: Chunk) => !!w.flags[key(shell, `in${l.id}`)],
  isOut = (w: World, shell: string, l: Chunk) => !!w.flags[key(shell, `out${l.id}`)],
  forget = (w: World, shell: string, l: Chunk) => {
    delete w.flags[key(shell, `in${l.id}`)];
    delete w.flags[key(shell, `out${l.id}`)];
  },
  isOurs = (w: World, shell: string, l: Chunk) => isIn(w, shell, l) || isOut(w, shell, l);
export const inBelly = (w: World, shell: string) => w.chunks.filter((l) => isIn(w, shell, l));
/** What it has coughed up and he has not picked up yet. */
export const coughedUp = (w: World, shell: string) => w.chunks.filter((l) => isOut(w, shell, l));

function swallow(w: World, L: Lair, b: Beast, l: Chunk) {
  l.state = 'taken';
  l.shell = L.shell;
  l.u = b.u;
  l.y = INSIDE;
  l.vx = l.vy = 0;
  l.on = null;
  forget(w, L.shell, l);
  w.flags[key(L.shell, `in${l.id}`)] = 1;
}
/** Out of its mouth again, onto the ground: touching it gives it back. */
function cough(w: World, L: Lair, b: Beast) {
  const mine = inBelly(w, L.shell);
  if (!mine.length) return;
  mine.forEach((l, i) => {
    let u = clamp(b.u + b.dir * (FRONT - 0.2 + i * 0.5), L.lo - 1, L.hi + 1);
    for (const r of L.rocks) if (u > r.u0 - 0.4 && u < r.u1 + 0.4) u = b.u < r.u0 ? r.u0 - 0.5 : r.u1 + 0.5;
    l.u = u;
    l.y = L.ground(u);
    l.t = w.t;
    forget(w, L.shell, l);
    w.flags[key(L.shell, `out${l.id}`)] = 1;
  });
  say(w, L, b, 'cough');
}
/** Everything it has of his, in it or lying about, sets off for home by itself. For when he has gone. */
export function giveBack(w: World, shell: string) {
  for (const l of w.chunks) {
    if (!isOurs(w, shell, l)) continue;
    if (l.y === INSIDE) l.y = 1;
    forget(w, shell, l);
    goHome(mindOf(w), l, 0);
  }
}
/** As `giveBack`, but at once: he has been set back to a checkpoint. */
export function restore(w: World, shell: string) {
  const h = w.hero,
    mine = w.chunks.filter((l) => isOurs(w, shell, l));
  for (const l of mine) {
    h.size = Math.min(h.max, h.size + (l.n ?? 1));
    forget(w, shell, l);
  }
  w.chunks = w.chunks.filter((l) => !mine.includes(l));
}

/** He calls, and what it has swallowed comes up and flies back to him. */
function called(w: World, L: Lair, b: Beast) {
  let heard = false;
  for (const e of w.events) {
    const x = e as typeof e & { heard?: boolean };
    if (x.heard || e.shell !== L.shell || !(e.type === 'call' || (e.type === 'empty' && e.id === 'call'))) continue;
    x.heard = heard = true;
  }
  if (!heard) return;
  const mine = inBelly(w, L.shell);
  for (const l of mine) {
    forget(w, L.shell, l);
    l.u = b.u + b.dir * (FRONT - 0.5);
    l.y = L.ground(b.u) + 1;
    goHome(mindOf(w), l, 0);
  }
  if (mine.length && b.s !== FLAT && b.s !== PEEL) {
    go(b, GAG);
    say(w, L, b, 'cough', 0.6);
  }
}

/** Is there a piece of him before its nose? */
function food(w: World, L: Lair, b: Beast, far: number): Chunk | undefined {
  return w.chunks.find((l) => {
    if (l.shell !== L.shell || (l.state !== 'stuck' && (l.state !== 'fly' || l.t < 0.12))) return false;
    const d = (l.u - b.u) * b.dir;
    // one still in the air counts only once it is at its mouth
    return (
      d > -0.8 &&
      d < (l.state === 'fly' ? Math.min(far, FRONT + 0.4) : far) &&
      l.y - L.ground(l.u) < 1.1 &&
      l.on !== 'wall'
    );
  });
}

/** Out of its reach? */
function up(w: World, L: Lair): boolean {
  const h = w.hero;
  return h.y - L.ground(h.u) >= REACH;
}
const here = (w: World, L: Lair) => {
  const h = w.hero;
  return h.shell === L.shell && h.mode !== 'lost' && h.mode !== 'door' && h.mode !== 'held';
};

/** It has him: two pinches come off (never below five) and go down its throat, and he is knocked clear. */
function bite(w: World, L: Lair, b: Beast) {
  const h = w.hero,
    m = mindOf(w);
  if (stampOff(w, 2)) swallow(w, L, b, w.chunks[w.chunks.length - 1]);
  w.events.push({ type: 'hurt', shell: h.shell, u: h.u, y: h.y, id: 'beast', n: h.size });
  h.safe = 2;
  h.vx = b.dir * 5.5;
  h.vy = 7;
  h.on = null;
  h.onClay = null;
  h.aim = null;
  h.wind = 0;
  h.y += 0.05;
  m.tearing = -1;
  m.splatLeft = 0;
  m.spring = null;
  m.coyote = 0;
  m.jumpedFrom = m.highest = h.y;
  m.lipHelped = true;
  m.borrowedSpeed = 0;
  m.jumping = m.fullRise = false;
  m.stepLeft = 0;
  setMode(h, 'hurt');
  go(b, GULP);
  say(w, L, b, 'bite');
}

/** How high a leap over the rocks carries it here. */
function leap(L: Lair, u: number): number {
  let y = 0;
  for (const r of L.rocks) {
    const a = r.u0 - FRONT + 0.1,
      z = r.u1 + FRONT - 0.1;
    if (u > a && u < z) y = Math.max(y, (r.top + 0.7) * Math.sin((Math.PI * (u - a)) / (z - a)) ** 0.6);
  }
  return y;
}
const onRock = (w: World, L: Lair, r: Rock) => up(w, L) && w.hero.u > r.u0 - 0.9 && w.hero.u < r.u1 + 0.9;

function run(w: World, L: Lair, b: Beast, dt: number) {
  const h = w.hero;
  b.ran += dt;
  const wear = tired(L, b),
    v = (L.mad ? pace(w, L, b) : L.speed) * Math.min(1, (b.ran + 0.05) / 0.3) * (1 - 0.55 * wear);
  let u = b.u + b.dir * v * dt;
  if (Math.floor(b.ran / 0.5) !== Math.floor((b.ran - dt) / 0.5)) say(w, L, b, 'stride', 1 - 0.5 * wear);
  // he is behind it now: round it comes
  if (b.y === 0 && here(w, L) && (h.u - b.u) * b.dir < -2.6 && !up(w, L)) return go(b, TURN);
  // he is up on a rock before it: it stops at the foot and snaps at him
  for (const r of L.rocks) {
    const stop = b.dir > 0 ? r.u0 - FRONT : r.u1 + FRONT;
    if (onRock(w, L, r) && (stop - b.u) * b.dir >= -0.05 && (u - stop) * b.dir >= 0) {
      b.u = stop;
      b.y = 0;
      say(w, L, b, 'skid');
      return go(b, SNAP);
    }
  }
  // the end of where it can go
  if (u < L.lo || u > L.hi) {
    b.u = clamp(u, L.lo, L.hi);
    b.y = 0;
    say(w, L, b, 'skid');
    return go(b, SNAP);
  }
  // he is above its head and it has got to him
  if (here(w, L) && up(w, L) && b.y === 0 && Math.abs(h.u - (u + b.dir * 1.4)) < 0.5) {
    b.u = u;
    say(w, L, b, 'skid');
    return go(b, SNAP);
  }
  b.u = u;
  b.y = leap(L, u);
  if (!L.mad && b.ran >= L.run && b.y < 0.05) {
    b.y = 0;
    say(w, L, b, 'skid');
    go(b, SKID);
  }
}

/** One step. `t` is its own time. */
export function tick(w: World, L: Lair, dt: number) {
  const h = w.hero,
    b = beastOf(w, L.shell),
    was = b.s;
  b.t += dt;
  called(w, L, b);
  const face = () => (b.dir = h.u >= b.u ? 1 : -1);
  switch (b.s) {
    case IDLE: {
      if (b.t < 0.3 || !here(w, L)) break;
      face();
      const far = Math.abs(h.u - b.u);
      // it sets off for him when it can get at him, and also comes to stand under him
      if ((!up(w, L) && h.u > L.lo - BACK - 0.7 && h.u < L.hi + FRONT + 0.5) || (up(w, L) && far > 4.6)) {
        go(b, SEE);
        say(w, L, b, 'see');
      } else if (up(w, L) && b.t >= 0.9 && h.u > L.lo - FRONT - 3 && h.u < L.hi + FRONT + 3) {
        // he is perched right above it: after a beat it snaps up at him again and pants, never stalling in IDLE
        say(w, L, b, 'skid', 0.6);
        go(b, SNAP);
      }
      break;
    }
    case SEE:
      if (b.t >= SECONDS.see) {
        b.ran = 0;
        go(b, RUN);
      }
      break;
    case RUN:
      run(w, L, b, dt);
      break;
    case TURN:
      if (b.t >= SECONDS.turn) {
        face();
        b.s = RUN;
        b.t = 0;
        b.ran = Math.max(b.ran, 0.1);
      }
      break;
    case SKID: {
      const v = L.speed * 0.45 * Math.max(0, 1 - b.t / SECONDS.skid);
      b.u = clamp(b.u + b.dir * v * dt, L.lo, L.hi);
      b.y = leap(L, b.u);
      if (b.t >= SECONDS.skid) {
        b.coughed = 0;
        go(b, PANT);
        say(w, L, b, 'pant');
      }
      break;
    }
    case SNAP:
      if (b.t >= SECONDS.snap) {
        b.coughed = 0;
        go(b, PANT);
        say(w, L, b, 'pant');
      }
      break;
    case PANT:
      if (!b.coughed && b.t >= 0.6) {
        b.coughed = 1;
        if (inBelly(w, L.shell).length) b.t -= 1.5; // coughing wears it out: time for him to fetch what is his
        cough(w, L, b);
      }
      if (b.t >= L.pant) go(b, IDLE);
      break;
    case EAT: {
      const l = w.chunks.find((q) => q.id === b.food && (q.state === 'stuck' || q.state === 'fly'));
      if (l) {
        if (b.t < 0.45) {
          const to = clamp(l.u - b.dir * (FRONT - 0.5), L.lo, L.hi);
          b.u += clamp(to - b.u, -L.speed * dt, L.speed * dt);
        } else swallow(w, L, b, l);
      } else if (b.t < 0.45) go(b, GAG); // it is gone before it got there
      b.y = Math.max(0, b.y - 9 * dt);
      if (b.t >= SECONDS.eat) {
        go(b, IDLE);
        b.t = 0.3;
      }
      break;
    }
    case GULP:
      b.y = Math.max(0, b.y - 9 * dt);
      if (b.t >= SECONDS.gulp) {
        b.coughed = 0;
        go(b, PANT);
        say(w, L, b, 'pant');
      }
      break;
    case GAG:
      b.y = Math.max(0, b.y - 9 * dt);
      if (b.t >= SECONDS.gag) go(b, IDLE);
      break;
    case PEEL:
      if (b.t >= SECONDS.peel) {
        b.coughed = 0;
        go(b, IDLE);
      }
      break;
  }
  const isAfter = b.s === RUN || b.s === TURN || b.s === SKID || b.s === SNAP;
  // a pinch before its nose is worth more to it than he is
  if (isAfter || b.s === SEE || b.s === IDLE) {
    const l = b.y < 0.6 && food(w, L, b, isAfter ? 3.4 : 5.5);
    if (l && (b.s !== IDLE || b.t > 0.3)) {
      b.food = l.id;
      go(b, EAT);
    }
  }
  if (
    (b.s === RUN || b.s === TURN || b.s === SKID || b.s === SNAP) &&
    b.y < 0.5 &&
    h.safe <= 0 &&
    here(w, L) &&
    !up(w, L)
  ) {
    const d = (h.u - b.u) * b.dir,
      half = T.half * scaleOf(h.size) * 0.8;
    if (d + half > -BACK && d - half < FRONT) bite(w, L, b);
  }
  if (was === FLAT && b.s === FLAT && b.t >= SECONDS.flat && !w.flags[key(L.shell, 'stays')]) {
    go(b, PEEL);
    say(w, L, b, 'peel');
  }
  keep(w, L.shell, b);
}

/**
 * He is in a hole it does not fit into. It comes on all the same, faster the later it is (there in `soon` seconds at the most), hits the rock and is stuck there: WEDGE.
 * It has eyes only for him now: nothing is bitten, nothing eaten. `brief`: he has seen it all before, so it goes from the blow straight to the last lunge.
 */
export function jam(w: World, L: Lair, dt: number, soon: number, brief = false) {
  const b = beastOf(w, L.shell);
  called(w, L, b);
  if (b.s === WEDGE) {
    const was = b.t;
    b.t += dt;
    if (brief && was < WEDGED.heave && b.t >= WEDGED.heave) b.t = WEDGED.lunge;
    for (const k of ['heave', 'again', 'stuck', 'lunge'] as const)
      if (was < WEDGED[k] && b.t >= WEDGED[k] && (!brief || k === 'lunge')) say(w, L, b, k);
  } else {
    if (b.s !== RUN) {
      go(b, RUN);
      b.ran = 0.3;
    }
    b.dir = 1;
    b.y = Math.max(0, b.y - 9 * dt);
    b.ran += dt;
    if (Math.floor(b.ran / 0.5) !== Math.floor((b.ran - dt) / 0.5)) say(w, L, b, 'stride');
    b.u += Math.max(L.speed, (L.hi - b.u) / Math.max(soon, dt)) * dt;
    if (b.u >= L.hi) {
      b.u = L.hi;
      b.y = 0;
      go(b, WEDGE);
      say(w, L, b, 'slam');
    }
  }
  keep(w, L.shell, b);
}

/** It does not get up again. */
export const stays = (w: World, shell: string) => (w.flags[key(shell, 'stays')] = 1);
/** Something heavy has come down on it: it is as flat as a dish, and everything it had comes out. */
export function squash(w: World, L: Lair) {
  const b = beastOf(w, L.shell);
  b.y = 0;
  go(b, FLAT);
  say(w, L, b, 'squished');
  cough(w, L, b);
  keep(w, L.shell, b);
}
/** It wakes and sees him. */
export function wake(w: World, L: Lair) {
  const b = beastOf(w, L.shell);
  b.dir = w.hero.u >= b.u ? 1 : -1;
  go(b, SEE);
  say(w, L, b, 'see');
  keep(w, L.shell, b);
}
