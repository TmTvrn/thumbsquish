/** A player who knows the shore, for the tests: up onto the jelly, a big bounce to the half moon, a pinch left in it, and on to the cup. */
import { step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { homeOf } from '../src/journey/level/cup';
import { DOWN, UP } from '../src/journey/places/shore/level';

export const go = (w: World, secs: number, i: Partial<Input> = {}, till?: (w: World) => boolean) => {
  for (let k = 0; k < secs * 120; k++) {
    if (till?.(w)) return true;
    step(w, { ...noInput(), ...i });
    w.events = [];
  }
  return !!till?.(w);
};
/** To stand at u, or as near as makes no difference. */
export const walkTo = (w: World, u: number, secs = 30) => {
  let still = 0,
    last = 0;
  for (let k = 0; k < secs * 120; k++) {
    const d = u - w.hero.u - w.hero.vx * 0.12;
    if (Math.abs(u - w.hero.u) < 0.2 && Math.abs(w.hero.vx) < 0.3 && w.hero.on) return true;
    still = Math.abs(w.hero.u - last) < 0.002 ? still + 1 : 0;
    last = w.hero.u;
    step(w, { ...noInput(), x: Math.abs(d) < 0.1 ? 0 : Math.sign(d), jump: still > 60 && Math.abs(d) > 0.4 });
    if (still > 100) still = 0;
    w.events = [];
  }
  return false;
};
/** The shore as it is once solved: for tests about what comes after, who set him down by the cup. */
export const lidOff = (w: World) => {
  w.flags.peg = w.flags.open = 1;
  w.groups.hang.dy = -DOWN;
  w.groups.lid.dy = UP;
};
/** Under the jelly, jump, keep it held, and steer for the half moon. */
export const bounceUp = (w: World) => {
  walkTo(w, 8.05);
  go(w, 0.3);
  for (let k = 0; k < 5 * 120; k++) {
    const h = w.hero;
    if (h.on === 'hang') break;
    const sprung = !!w.flags.sprung;
    step(w, { ...noInput(), jump: true, x: sprung ? (h.u > 5.9 + Math.max(0, -h.vx) * 0.12 ? -1 : 0) : 0 });
    w.events = [];
  }
  go(w, 1.2);
  return w.hero.on === 'hang' || !!w.hero.on?.startsWith('chunk');
};
/** A pinch laid at his feet, if he has one to spare. */
export const leaveOne = (w: World) => {
  if (w.hero.size <= 1) return;
  go(w, 0.05, { y: -1, throw: true });
  go(w, 1.2);
};
/** To the middle of the cup, from either side of it. */
export const toCup = (w: World) => {
  let still = 0,
    last = 0;
  for (let k = 0; k < 30 * 120 && homeOf(w) < 1; k++) {
    still = Math.abs(w.hero.u - last) < 0.002 ? still + 1 : 0;
    last = w.hero.u;
    const d = 11.75 - w.hero.u - w.hero.vx * 0.12;
    step(w, { ...noInput(), x: Math.abs(d) < 0.15 ? 0 : Math.sign(d), jump: still > 60 && Math.abs(d) > 0.5 });
    if (still > 100) still = 0;
    w.events = [];
  }
  return homeOf(w) >= 1;
};
export const solveShore = (w: World) => {
  const up = bounceUp(w);
  leaveOne(w);
  return up && !!w.flags.open && toCup(w);
};
