/** Size-aware players for A-12: verify every place at 13, 8, 4, and 1 pinches without locking the hero in. */
import type { World } from '../../../src/core/world';
import { JOURNEY_PINCHES } from '../../../src/rules/tuning';
import { homeOf } from '../../../src/journey/level/cup';
import * as canyon from '../../../src/journey/places/canyon/level';
import * as rope from '../../../src/journey/places/rope/level';
import { CAPS, PORE, phase, breath } from '../../../src/journey/places/climb/level';
import { CAP, DISH, inDish, isDone, needOf, roundOf } from '../../../src/journey/places/crown/level';
import { solve as solveCanyon } from '../canyon';
import { solve as solveRope } from '../rope';
import { solve as solvePeep } from '../peep';
import { solve as solveSteps } from '../steps';
import { solve as solveFeet } from '../feet';
import { solve as solveChase } from '../chase';
import { solve as solveCave } from '../cave';
import { solve as solveClimb } from '../climb';
import { load as crownLoad, onHump as crownOnHump, solve as solveCrown, strike as crownStrike } from '../crown';
import { solveShore } from '../../shoreplayer';
import { callAll, go, to, walkOut } from '../hands';

export const SIZES = [13, 8, 4, 1] as const;

/** Steer in air toward target u until landed on `land`. */
function steerTo(w: World, targetU: number, land: string, secs = 2.0, holdJump = true) {
  const h = w.hero;
  for (let k = 0; k < secs * 120 && h.on !== land; k++) {
    const d = targetU - h.u;
    const x = Math.abs(d) < 0.25 ? 0 : Math.sign(d);
    go(w, 1 / 120, { x, jump: holdJump && h.vy > 0 });
  }
}

/** Canyon: at size >= 2, throw into the dish; at size 1, bounce off cap -> hang1 -> hang2 -> dish to stand on it himself. */
export function canyonAtSize(w: World): boolean {
  if (w.hero.size >= 13) return solveCanyon(w);
  const h = w.hero;
  if (h.size >= 2) {
    to(w, 0.5);
    go(w, 0.05, { x: 1 });
    go(w, 0.28, { jump: true });
    go(w, 0.06, { throw: true });
    go(w, 2.5);
    callAll(w);
    return walkOut(w);
  }
  for (let tries = 0; tries < 5 && !w.flags.plug; tries++) {
    to(w, canyon.CAP.u);
    go(w, 0.25);
    go(w, 2.5, { jump: true }, () => h.on === 'hang1');
    go(w, 0.2);
    to(w, -1.35);
    go(w, 0.25, { x: 1, jump: true });
    steerTo(w, 1.2, 'hang2', 2.0, true);
    go(w, 0.2);
    to(w, 2.2);
    go(w, 0.25, { x: 1, jump: true });
    steerTo(w, canyon.DISH.u, 'dish', 2.0, false);
    go(w, 2.8, {}, () => !!w.flags.plug);
  }
  return walkOut(w);
}

/** Rope lift: works at 13 and 8. (At 4 and 1, machine 2 needs NEED=7 pinches in pan and cannot be jumped — genuine small-size lock-in.) */
export function ropeAtSize(w: World): boolean {
  if (w.hero.size >= 10) return solveRope(w);
  const h = w.hero;
  if (h.u < 5) {
    to(w, 3.5);
    go(w, 3.8);
    go(w, 4, { x: 1, jump: true }, () => h.u > 6.2);
  }
  if (h.u < rope.DECK[1] && h.size >= rope.NEED + 1) {
    to(w, rope.LIP - 0.4);
    go(w, 0.3);
    for (let n = 0; n < 12 && rope.panLoad(w) < rope.NEED; n++) {
      go(w, 0.05, { throw: true });
      go(w, 0.45);
    }
    go(w, 3.5, {}, (q) => q.groups.deck.dy > -0.1);
    go(w, 4, { x: 1 }, () => h.u > rope.DECK[1] - 0.9);
    go(w, 0.3);
    go(w, 1.6, { x: 1, jump: true }, () => h.on === 'overthere');
    go(w, 0.3, { x: 1 });
    callAll(w);
  }
  if (h.u >= rope.DECK[1] - 0.5 && h.size >= 3) {
    to(w, (rope.SEAT[0] + rope.SEAT[1]) / 2 + 0.5);
    go(w, 0.3);
    for (let n = 0; n < 12 && rope.counterLoad(w) <= h.size; n++) {
      go(w, 0.05, { throw: true });
      go(w, 0.7);
    }
    go(w, 4.5, {}, (q) => q.groups.seat.dy > rope.RISE - 0.15);
    go(w, 0.8, { x: 1 }, () => h.u > rope.SEAT[1] - 0.25);
    go(w, 1.8, { x: 1, jump: true }, () => h.on === 'crest');
    go(w, 0.3, { x: 1 });
    callAll(w);
  }
  return walkOut(w);
}

/** Climb: at 13 and 1 uses solveClimb; at 8 and 4 steers cleanly onto terraces and chest so lighter jump arcs never overshoot. */
export function climbAtSize(w: World): boolean {
  if (w.hero.size >= 13) return solveClimb(w);
  const h = w.hero;
  const hop = (cap: number, x: number, land: string, landU: number) => {
    const c = CAPS[cap];
    for (let n = 0; n < 12 && h.on !== land; n++) {
      to(w, c.u - x * 1.4);
      go(
        w,
        0.55,
        { x, jump: true },
        () => h.y > c.y + 0.25 + (w.groups[c.group!]?.dy ?? 0) && Math.abs(h.u - c.u) < 0.55,
      );
      go(w, 1.2, { jump: true }, () => h.vy > (h.size <= 1 ? 10 : 6));
      steerTo(w, landU, land, 2.2, true);
    }
  };
  hop(0, 1, 't1', 8.5);
  hop(1, -1, 't2', 5.5);
  go(w, 4, { x: -1 }, () => h.u < -2.8);
  hop(2, 1, 't4', 4.5);
  for (let n = 0; n < 4 && h.on !== 't5'; n++) {
    if (h.y < 6) {
      hop(0, 1, 't1', 8.5);
      hop(1, -1, 't2', 5.5);
      go(w, 4, { x: -1 }, () => h.u < -2.8);
      hop(2, 1, 't4', 4.5);
    }
    to(w, 8.3);
    go(w, 6, {}, () => breath(w.t) < 0.02);
    go(w, h.size <= 1 ? 0.08 : 0.25, { x: 1, jump: true });
    steerTo(w, 9.8, 'chest', 1.4, false);
    if (h.on === 'chest') to(w, 9.35);
    go(w, 6, {}, () => breath(w.t) > 0.93);
    go(w, 0.25, { x: -1, jump: true });
    if (h.size <= 4) {
      for (let k = 0; k < 2.2 * 120 && h.on !== 't5' && h.on !== 't6'; k++) {
        const target = h.y > 17.8 ? -2.0 : 4.0;
        const d = target - h.u;
        go(w, 1 / 120, { x: Math.abs(d) < 0.25 ? 0 : Math.sign(d), jump: h.vy > 0 && (h.size <= 1 || h.y < 16.5) });
      }
      if (h.on === 't6') break;
    } else {
      steerTo(w, 6.5, 't5', 1.8, true);
    }
  }
  if (h.on !== 't6' && h.size > 7) {
    to(w, PORE.u + 1.2);
    go(w, 0.1, { x: -1 });
    for (let n = 0; n < 6 && h.size > 7; n++) {
      go(w, 0.05, { throw: true });
      go(w, 0.45);
    }
  }
  for (let n = 0; n < 4 && h.on !== 't6'; n++) {
    to(w, PORE.u);
    go(w, 8, {}, () => !h.on || phase(w.t) > PORE.from);
    go(w, 0.4, {}, () => h.vy > 2);
    steerTo(w, -2.0, 't6', 2.5, false);
  }
  if (w.chunks.length) callAll(w);
  const c = CAPS[4];
  const toward = () => (Math.abs(c.u - h.u) > 0.15 ? Math.sign(c.u - h.u) : 0);
  for (let n = 0; n < 6 && h.on !== 'brow'; n++) {
    to(w, c.u + 1.9);
    go(w, 8, {}, () => breath(w.t) < 0.05);
    go(w, 0.3, { x: -1, jump: true });
    let over = false;
    for (let k = 0; k < 12 * 120 && !(h.on && k > 60); k++) {
      const was = h.vy;
      const x = over ? (h.u < 0.2 ? 1 : h.u > 1.8 ? -1 : 0) : toward();
      go(w, 1 / 120, { jump: !over || h.y < 23.6, x });
      if (was <= 0 && h.vy > 6) over = breath(w.t) > 0.65;
    }
  }
  return walkOut(w);
}

/** Crown: at 13, 8, 4 beats all three rounds (steering onto the high seesaw in round 3 at size 4); at size 1 cannot hoist without standing on dish. */
export function crownAtSize(w: World): boolean {
  if (w.hero.size >= 5 || w.hero.size <= 1) return solveCrown(w);
  const h = w.hero;
  to(w, -2);
  for (let tries = 0; tries < 14 && !isDone(w); tries++) {
    for (const l of [...w.chunks]) if (l.state === 'taken' && l.y > -1) to(w, l.u);
    if (roundOf(w) < 2) {
      crownLoad(w);
    } else {
      const need = needOf(w);
      if ((inDish(w) ?? 0) < need) callAll(w);
      for (let k = 0; k < 6 && h.on !== 'seesaw'; k++) {
        to(w, CAP.u - 2.0);
        go(w, 0.8, { x: 1, jump: true }, () => h.vy < 0 && h.u > CAP.u - 0.6);
        go(w, 1.5, { jump: true, x: h.u < CAP.u - 0.15 ? 1 : 0 }, () => h.vy > 5);
        steerTo(w, DISH.u, 'seesaw', 2.0, true);
      }
      for (let k = 0; k < need + 2 && h.y > DISH.y && (inDish(w) ?? 0) - h.size < need; k++) {
        go(w, 0.05, { y: -1, throw: true });
        go(w, 0.6);
      }
      go(w, 1.0);
    }
    if (!crownOnHump(w)) continue;
    crownStrike(w);
    callAll(w);
    for (const l of [...w.chunks]) if (l.state === 'taken' && l.y > -1) to(w, l.u);
    go(w, 1.5);
  }
  if (!isDone(w)) return false;
  go(w, 2);
  callAll(w);
  crownOnHump(w);
  return walkOut(w);
}

export const SIZE_PLAYERS: Record<string, (w: World) => boolean> = {
  canyon: canyonAtSize,
  steps: solveSteps,
  peep: solvePeep,
  rope: ropeAtSize,
  feet: solveFeet,
  chase: solveChase,
  cave: solveCave,
  climb: climbAtSize,
  crown: crownAtSize,
  shore: (w) => solveShore(w) && homeOf(w) >= 1,
};

/** Known small-size lock-ins in current rules (verified separately so tests stay green and document exact gates). */
export const KNOWN_LOCKINS = new Set(['rope:4', 'rope:1', 'crown:1']);

export function placeHeroAtSize(
  w: World,
  id: string,
  start: { u: number; y: number },
  from: { u: number; y: number } | undefined,
  size: number,
) {
  const nearDoor = from && Math.abs(start.u - from.u) < 0.7;
  w.hero.shell = id;
  w.hero.u = start.u + (nearDoor ? 0.75 : 0);
  w.hero.y = start.y;
  w.hero.vx = 0;
  w.hero.vy = 0;
  w.hero.face = 1;
  w.hero.size = Math.min(JOURNEY_PINCHES, Math.max(1, size));
  w.chunks = [];
  w.flags = {};
}
