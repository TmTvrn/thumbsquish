/** Lets it come, sets under it and brings the floor down, twice. Stands in the white when it draws itself up, and is as hard as it is when it comes, twice. Then all his clay into the one with the eye; and up on its back, home. */
import type { World } from '../../src/core/world';
import { FEED, FREE, GATHER, HUNT, OVER, STAND, phaseOf, roundOf } from '../../src/journey/places/polish/boss';
import { CUP, PLATES, STUCK } from '../../src/journey/places/polish/land';
import { homeOf } from '../../src/journey/level/cup';
import { polisherOf } from '../../src/journey/salt/polisher';
import { callAll, go } from './hands';
import { far, hop } from './flats';

const MIDDLES = PLATES.map(([a, b]) => (a + b) / 2);
const P = (w: World) => polisherOf(w, 'polish');
const standing = (w: World) => go(w, 6, {}, () => w.hero.on !== null && !w.hero.set && w.hero.mode === 'ground');
/** Onto the floor, from the shelf or from under it. */
const down = (w: World) => {
  standing(w);
  if (w.hero.u < 0.6) go(w, 3, { x: 1 }, () => w.hero.u > 1);
  standing(w);
  // out of the hollow, through the floor that has grown back or beside it
  for (let n = 0; n < 9 && w.hero.y < -0.5; n++) {
    go(w, 0.7, { jump: true, x: 0 }, () => w.hero.y > -0.1 && w.hero.on !== null);
    go(w, 0.7);
  }
};
/** One plate, with it on top. */
export const breakFloor = (w: World) => {
  const h = w.hero,
    r = roundOf(w);
  for (let n = 0; n < 12 && roundOf(w) === r; n++) {
    down(w);
    go(w, 8, {}, () => phaseOf(w) === HUNT && P(w).lit >= 1);
    // onto the nearest white that is not under its light, and there he stands still
    const m = [...MIDDLES].sort((a, b) => Math.abs(a - h.u) - Math.abs(b - h.u)).find((u) => Math.abs(u - P(w).u) > 3.4)!; // prettier-ignore
    far(w, m, 6);
    if (h.mode === 'held') continue;
    go(w, 9, {}, () => h.set > 0 || h.mode === 'held');
    const k = PLATES.findIndex(([a, b]) => h.u > a && h.u < b),
      isOver = () => k >= 0 && P(w).u > PLATES[k][0] - 0.5 && P(w).u < PLATES[k][1] + 0.5;
    if (go(w, 2, {}, () => isOver() || !h.set) && h.set) go(w, 1.2, { squash: true }, () => roundOf(w) > r);
    go(w, 0.3);
  }
  return roundOf(w) > r;
};
/** One stroke of it, on a hard one. */
export const beStruck = (w: World) => {
  const h = w.hero,
    r = roundOf(w);
  for (let n = 0; n < 12 && roundOf(w) === r; n++) {
    down(w);
    far(w, MIDDLES[1] - 2.6, 6);
    if (!go(w, 12, {}, () => phaseOf(w) === GATHER || h.mode === 'held')) continue;
    // the last time the white is only in one place
    far(w, r === FEED - 1 ? MIDDLES[w.flags.po_only] : MIDDLES[1], 3);
    go(w, 5, {}, () => roundOf(w) > r || h.mode === 'held' || phaseOf(w) === STAND);
  }
  return roundOf(w) > r;
};
/** Everything he has, throw by throw. */
export const giveAll = (w: World) => {
  const h = w.hero;
  for (let k = 0; k < 700 && roundOf(w) === FEED; k++) {
    if (h.mode === 'held' || h.set || !h.on) {
      go(w, 0.1);
      continue;
    }
    if (h.u < 0.6) down(w);
    const d = P(w).u - h.u,
      isNear = P(w).lit > 0 && Math.abs(d) < 3.2;
    if (isNear) go(w, 0.1, h.glaze > 0.3 ? { squash: true } : {});
    else if (Math.abs(h.u - 24.4) > 0.5) go(w, 0.1, { x: Math.sign(24.4 - h.u) });
    else if (h.size > 1) {
      go(w, 0.02, { x: 1 });
      go(w, 0.05, { throw: true });
      go(w, 0.42);
    } else callAll(w);
  }
  return roundOf(w) >= OVER;
};
export const fightOn = (w: World) => {
  while (roundOf(w) < 2) if (!breakFloor(w)) return false;
  while (roundOf(w) < FEED) if (!beStruck(w)) return false;
  standing(w);
  callAll(w);
  return giveAll(w);
};
export const goHome = (w: World) => {
  const h = w.hero;
  if (!go(w, 12, {}, () => roundOf(w) === FREE)) return false;
  go(w, 12, {}, () => h.u > STUCK + 3);
  go(w, 12, {}, () => h.mode !== 'held');
  go(w, 2);
  callAll(w);
  for (let n = 0; n < 6 && !homeOf(w); n++) {
    far(w, CUP.u - 2.6);
    go(w, 0.3);
    hop(w, 1, 'nothing', 0.62);
    go(w, 1);
  }
  return go(w, 6, {}, () => homeOf(w) >= 1);
};
export const solve = (w: World) => {
  go(w, 3.4, { x: 0.3 }, () => w.hero.u > -2);
  return fightOn(w) && goHome(w);
};
