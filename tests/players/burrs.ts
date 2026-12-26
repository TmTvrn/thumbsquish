import type { World } from '../../src/core/world';
import { burrOf, isBlowing, type Burr } from '../../src/journey/felt/burrs';
import { BURRS, FAR, HIGH, isTied, PIT, PUFFS, Y0 } from '../../src/journey/places/burrs/level';
import { isRound } from '../../src/rules/hero/fluff';
import { bounce, hopTo, roll } from './felt';
import { callAll, go, to, walkOut } from './hands';

export const phase = (w: World, b: Burr) => burrOf(w, b).phase;
/** Something to chew on for this one: he throws a pinch, and waits until it has it. */
export const feed = (w: World, b: Burr) => {
  for (let n = 0; n < 4; n++) {
    go(w, 0.05, { throw: true });
    if (go(w, 2.4, {}, () => ['grip', 'drag', 'chew'].includes(phase(w, b)))) return true;
  }
  return false;
};
/** Runs to u; caught, he presses himself flat and runs on. */
export const slip = (w: World, u: number, secs = 25) => {
  const h = w.hero;
  for (let k = 0; k < secs * 120 && Math.abs(h.u - u) > 0.1; k++) {
    if (h.mode === 'held') go(w, 0.1, { squash: true });
    go(w, 1 / 120, { x: Math.sign(u - h.u) });
  }
  return Math.abs(h.u - u) < 0.2;
};
/** Moves only while nobody aims at him. */
export const sneak = (w: World, u: number, by: Burr[], secs = 40) => {
  const h = w.hero;
  for (let k = 0; k < secs * 120 && Math.abs(h.u - u) > 0.1 && h.mode !== 'held'; k++) {
    const seen = by.some((b) => phase(w, b) === 'aim' && burrOf(w, b).sees === 'him' && burrOf(w, b).t > 0.12);
    go(w, 1 / 120, { x: seen ? 0 : Math.sign(u - h.u) });
  }
  return Math.abs(h.u - u) < 0.2;
};
/** Out of the shaft: runs about until it has him, and lets it. */
export const getLifted = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 6 && h.y < HIGH - 0.1; n++) {
    to(w, n % 2 ? 41 : 42);
    go(w, 14, { x: 1 }, () => h.on === 'bu_high' || h.mode === 'held');
    go(w, 9, {}, () => h.mode !== 'held');
    go(w, 2, { x: 1 }, () => h.on !== null);
  }
  return h.y > HIGH - 0.1;
};
/** A pinch into the hollow of the stone, and both of them want it. */
export const knotThem = (w: World) => {
  for (let n = 0; n < 6 && !isTied(w, BURRS.near); n++) {
    slip(w, 53.6);
    go(w, 0.1, { x: 1 });
    go(w, 0.05, { throw: true });
    go(w, 5, {}, () => isTied(w, BURRS.near));
  }
  return isTied(w, BURRS.near) && isTied(w, BURRS.far);
};
/** In wool, hooked, under it and back over it. */
export const windUp = (w: World) => {
  const h = w.hero,
    b = BURRS.knot;
  for (let n = 0; n < 6 && !isTied(w, b); n++) {
    if (h.mode === 'held') go(w, 0.1, { squash: true });
    if (!isRound(w)) roll(w, 68.6);
    go(w, 0.3);
    to(w, 70);
    go(w, 6, {}, () => phase(w, b) === 'snag' || h.mode === 'held');
    if (phase(w, b) !== 'snag') continue;
    to(w, 79.4);
    bounce(w, 77.2, 'nowhere', 69.4, () => phase(w, b) !== 'snag');
  }
  return isTied(w, b);
};
export const lastFloat = (w: World) => {
  roll(w, 84.2);
  to(w, 84.4);
  go(w, 9, {}, () => isBlowing(w, PUFFS[1]));
  go(w, 0.4);
  hopTo(w, 86, FAR.u + 2);
  return w.hero.u > FAR.u;
};
export const solve = (w: World) => {
  const h = w.hero;
  to(w, 0);
  feed(w, BURRS.first);
  slip(w, 15);
  slip(w, 20.6);
  slip(w, 27.8);
  slip(w, 34.6);
  callAll(w);
  if (h.y < Y0 - 0.3) return false;
  go(w, 5, { x: 1 }, () => h.y < PIT + 0.1 || h.mode === 'held');
  if (!getLifted(w)) return false;
  slip(w, 47);
  callAll(w);
  if (!knotThem(w)) return false;
  to(w, 66);
  callAll(w);
  if (!windUp(w)) return false;
  to(w, 82);
  callAll(w);
  for (let n = 0; n < 4 && w.hero.u < FAR.u; n++) lastFloat(w);
  callAll(w);
  return walkOut(w);
};
/** Into the low hollow behind the shaft, flat. */
export const crawlBack = (w: World) => {
  to(w, 37);
  go(w, 6, { x: -1 }, () => w.hero.u < 31.6);
  return go(w, 1.2, { squash: true }, () => w.prints.includes('print-burrs1'));
};
/** On its hook halfway up, and out of it over the shelf. */
export const toShelf = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 6 && h.on !== 'bu_shelf'; n++) {
    to(w, 40.4);
    go(w, 12, {}, () => h.mode === 'held');
    go(w, 6, {}, () => h.y > 5.9);
    go(w, 0.05, { squash: true });
    go(w, 2, { x: -1 }, () => h.on !== null);
    go(w, 0.3);
  }
  to(w, 38.2);
  return go(w, 1.2, { squash: true }, () => w.prints.includes('print-burrs2'));
};
