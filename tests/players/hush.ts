/** Keeps still while the light is over him, runs over the crust behind it, throws a pinch away for it to polish, slides through it as perfect as everything here; and bursts beside the one with the eye. */
import type { World } from '../../src/core/world';
import { step } from '../../src/rules';
import { noInput, type Input } from '../../src/core/input';
import { polisherOf } from '../../src/journey/salt/polisher';
import { POSTS, STUCK, TOP } from '../../src/journey/places/hush/level';
import { speedOf } from '../../src/rules/tuning';
import { callAll, go, walkOut } from './hands';
import { far, leap } from './flats';
import { setAt, setRunning } from './shells';

const HUSH = (w: World) => polisherOf(w, 'hush');
/** To u, standing still whenever the light is over him or about to be. Jumps where something stops him. */
export const sneak = (w: World, u: number, secs = 40) => {
  let still = 0,
    last = 0;
  for (let k = 0; k < secs * 120; k++) {
    const h = w.hero,
      p = HUSH(w),
      d = p.u - h.u,
      // it is over him, or it comes towards him
      isNear = p.lit > 0 && Math.abs(d) < POSTS[p.post].half + (Math.sign(d) !== p.dir ? 1.8 : 0.6),
      i: Partial<Input> = isNear && h.on ? {} : { x: Math.sign(u - h.u) };
    if (Math.abs(u - h.u) < 0.08 && h.on) return true;
    still = i.x && Math.abs(h.u - last) < 0.008 ? still + 1 : 0;
    last = h.u;
    step(w, { ...noInput(), ...i, jump: still > 12 || (!h.on && h.vy > 0) });
    w.events = [];
  }
  return false;
};
/** Waits until the light has gone past and is on its way from him. */
const behindIt = (w: World, far: number) =>
  go(w, 30, {}, () => {
    const p = HUSH(w);
    return (
      p.lit >= 1 &&
      p.dir > 0 &&
      p.u - w.hero.u > 2.8 + 2 * Math.max(0, speedOf(w.hero.size) - 4.4) &&
      p.u - w.hero.u < far
    );
  });
/** Over the crusts, from stone to stone. */
export const overCrust = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 9 && h.u < 44.8; n++) {
    const [at, to] = h.u < 29.6 ? [22.4, 31.4] : h.u < 39 ? [31.8, 40.4] : [41, 46];
    if (h.u < at - 0.4) sneak(w, at);
    else far(w, at);
    // the last piece is where it turns round: there he goes once it has passed him on its way back
    if (h.u < 40) behindIt(w, 11);
    else go(w, 30, {}, () => HUSH(w).lit >= 1 && HUSH(w).dir < 0 && HUSH(w).u < h.u - 2.4);
    // as it goes on ahead he keeps behind it
    go(w, 6, { x: 1 }, () => (h.u > to && h.on !== null) || h.mode === 'lost' || h.mode === 'held');
    go(w, 3, {}, () => h.on !== null && !h.set);
  }
  return h.u > 44.8;
};
/** A pinch thrown back, and up while it is being polished. */
export const upTheRungs = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 6 && h.y < TOP - 0.1; n++) {
    go(w, 6, {}, () => h.on !== null && !h.set);
    if (h.y > 5) far(w, 52.4); // down from the shelf
    go(w, 3, {}, () => h.on === 'hu_foot');
    if (h.size < 2) callAll(w);
    sneak(w, 51.6);
    go(w, 0.05, { x: -1 });
    go(w, 0.8, { throw: true });
    // it goes past him, over there
    go(w, 6, {}, () => HUSH(w).dwell > 0 && HUSH(w).u < h.u - 3.4);
    far(w, 55.9);
    for (const [u, on] of [
      [57.4, 'hu_rung1'],
      [55, 'hu_rung2'],
      [57.4, 'hu_rung3'],
      [61, 'hu_top'],
    ] as const) {
      if (!leap(w, u, on)) break;
      if (on === 'hu_rung1') far(w, 57);
      if (on === 'hu_rung3') far(w, 58.4);
    }
  }
  return h.y > TOP - 0.1;
};
/** Sets, and through the light; then past it once more to the one that is stuck, and bursts there. */
export const downAndOn = (w: World) => {
  const h = w.hero;
  go(w, 1.4);
  for (let n = 0; n < 5 && h.u < 81; n++) {
    far(w, 61.6);
    setRunning(w, 1, 8);
    go(w, 6, { x: 1 }, () => h.on === 'hu_far' || h.mode === 'held' || h.mode === 'lost');
    go(w, 4, {}, () => h.on !== null && !h.set);
  }
  if (h.u < 81) return false;
  go(w, 1);
  for (let n = 0; n < 5 && !w.flags.hu_free; n++) {
    sneak(w, 95.6);
    setAt(w, STUCK - 3.4, 6);
    go(w, 0.05);
    go(w, 0.5, { jump: true });
  }
  return !!w.flags.hu_free;
};
export const solve = (w: World) => {
  if (!sneak(w, 22.3)) return false;
  if (!overCrust(w)) return false;
  if (!upTheRungs(w)) return false;
  callAll(w);
  if (!downAndOn(w)) return false;
  go(w, 6.5);
  return walkOut(w);
};
