/** Up between two floods, two ridges up the soft wall, out through the roof; hard through four floors; seven pinches for the slab; between the winds; and the long way down and out. */
import type { World } from '../../src/core/world';
import { FLOOD, GATE, NEED, ROOF, WINDS } from '../../src/journey/places/crusts/level';
import { sharpAt, tideAt } from '../../src/journey/salt/white';
import { callAll, go, to, walkOut } from './hands';
import { far, hop, leap } from './flats';
import { setAt, setRunning } from './shells';

/** Pressing and running on soft clay until he is this far along, or up. */
export const pull = (w: World, x: number, till: (w: World) => boolean, secs = 5) =>
  go(w, secs, { x, squash: true }, till);
/** The first dome, up to the terrace. */
export const upTheFirst = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 5 && h.on !== 'cr_a3'; n++) {
    far(w, 5.9);
    go(w, 12, {}, () => tideAt(FLOOD, w.t) < 0.05 && tideAt(FLOOD, w.t + 3.6) < 0.4);
    far(w, 7.4);
    leap(w, 9.3, 'cr_a0');
    leap(w, 12.2, 'cr_a1');
    leap(w, 9.4, 'cr_a2');
    leap(w, 12.6, 'cr_a3');
  }
  for (let n = 0; n < 5 && h.on !== 'cr_terrace'; n++) {
    far(w, 14.8);
    pull(w, 1, () => h.u > 23.4);
    pull(w, -1, () => h.u < 15.6);
    go(w, 0.15);
    hop(w, -1, 'cr_terrace');
    if (h.on !== 'cr_terrace' && h.y < 4) return false;
  }
  return h.on === 'cr_terrace';
};
/** Down through the floors that are left, to the hall. */
export const hallOn = (w: World) => {
  const h = w.hero;
  // gone soft on one of the floors: sets again in the mist there, and comes down on it with all he has
  for (let n = 0; n < 9 && h.y > 0.3; n++) {
    go(w, 6, {}, () => h.set > 0 || h.y < 0.3);
    go(w, 0.05);
    go(w, 1, { squash: true }, () => !h.set || h.y < 0.3);
  }
  return h.y < 0.3;
};
/** Up with the slab, and between the winds. */
export const windsOn = (w: World) => {
  const h = w.hero;
  go(w, 3, {}, () => !h.set);
  // stands on the slab, and throws back what it wants
  if (h.size <= NEED) callAll(w);
  far(w, 51.4);
  far(w, 53.2);
  go(w, 0.1, { x: -1 });
  go(w, 0.3);
  for (let n = 0; n < 12 && !w.flags.cr_weight; n++) {
    go(w, 0.05, { throw: true });
    go(w, 0.6);
  }
  go(w, 5, {}, () => w.groups.cr_slab.dy > GATE - 0.05);
  go(w, 1.2, { x: 1, jump: true }, () => h.on === 'cr_gate');
  go(w, 0.3, { x: 1 });
  far(w, 57.4);
  callAll(w);
  for (let n = 0; n < 8 && h.on !== 'cr_rest'; n++) {
    const k = h.u > 67.5 ? 1 : 0,
      q = WINDS[k];
    far(w, [61.8, 69.2][k]);
    go(w, 0.15);
    go(w, 9, {}, () => [0, 0.3, 0.6, 0.9, 1.2, 1.4].every((s) => sharpAt(q, w.t + s) < 1));
    go(w, 3, { x: 1 }, () => h.on === ['cr_stone', 'cr_rest'][k] || h.mode === 'lost');
    go(w, 3, {}, () => h.on !== null);
  }
  return h.on === 'cr_rest';
};
export const solve = (w: World) => {
  const h = w.hero;
  if (!upTheFirst(w)) return false;
  setAt(w, 9.3);
  go(w, 2, { x: 1, jump: true }, () => h.y > ROOF - 0.1 && h.on !== null);
  far(w, 30.4);
  setRunning(w, 1);
  go(w, 1, { x: 0.4 }, () => h.on === 'cr_hall');
  if (!hallOn(w)) return false;
  if (!windsOn(w)) return false;
  setRunning(w, 1, 9);
  go(w, 9, { x: 1 }, () => h.on === 'cr_deep');
  go(w, 3, {}, () => !h.set);
  for (let n = 0; n < 6 && h.on !== 'cr_out'; n++) {
    if (h.y < -4) {
      far(w, 100);
      pull(w, 1, () => h.u > 110);
    }
    pull(w, -1, () => h.u < 100.3);
    pull(w, 1, () => h.u > 110);
    hop(w, 1, 'cr_out');
  }
  return walkOut(w);
};
