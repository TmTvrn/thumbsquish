/** Stands still when it looks, goes when it does not, and pokes the one that will not leave. */
import type { World } from '../../src/core/world';
import { BEARS, doing, HIGH, HOLES, holeOf, isWatched, LIFT, LOOKS, MID, SHUT, since, STUCK } from '../../src/journey/places/peep/level'; // prettier-ignore
import { callAll, go, to, walkOut } from './hands';
import { leap } from './flats';

/** Nobody looks, and nobody is about to for long enough. */
export const isClear = (w: World) => doing(w) === SHUT ? since(w) < 2.6 : !isWatched(w) && doing(w) === 0; // prettier-ignore
/** To u, a stretch at a time. Jumps where it says. */
export const sneak = (w: World, u: number, secs = 30, jumps: [number, number][] = []) => {
  const h = w.hero,
    dir = Math.sign(u - h.u);
  let air = 0;
  for (let k = 0; k < secs * 120 && (u - h.u) * dir > 0.1; k++) {
    const still = h.on && !isClear(w) && (isWatched(w) || Math.hypot(h.vx, h.vy) < 5),
      hop = jumps.some(([a, b]) => h.u > a && h.u < b);
    if (hop && h.on && !still) air = 40;
    air--;
    go(w, 1 / 120, still ? {} : { x: dir, jump: air > 0 });
  }
  return (u - h.u) * dir <= 0.2;
};
export const poke = (w: World) => {
  const h = w.hero,
    q = HOLES[holeOf(w)];
  for (let n = 0; n < 6 && doing(w) !== SHUT; n++) {
    if (h.size < 2) return false;
    go(w, 0.05, { throw: true });
    go(w, 0.8, {}, () => doing(w) === SHUT);
  }
  return doing(w) === SHUT && Math.abs(h.u - q.u) < 40;
};
export const solve = (w: World) => {
  const h = w.hero;
  sneak(w, 6.6);
  sneak(w, 14.9, 40, [[7.5, 8.1], [10.5, 11], [12.3, 12.8]]); // prettier-ignore
  go(w, 1);
  for (let n = 0; n < 4 && h.u < 17 && h.size > 3; n++) {
    to(w, 15.6);
    go(w, 0.05, { x: 1 });
    go(w, 0.2);
    if (poke(w)) sneak(w, 24.6, 8, [[17.3, 17.9]]); // prettier-ignore
  }
  sneak(w, 24.6, 60, [[17.3, 17.9]]); // prettier-ignore
  callAll(w);
  for (let n = 0; n < 30 && h.y < MID - 0.1; n++) {
    const goal = h.y < 1.4 ? [29.3, 'pe_l1', 27.2] : h.y < 2.9 ? [32.4, 'pe_l2', 30] : h.y < 4.4 ? [29.2, 'pe_l3', 31.7] : h.y < 5.9 ? [32.2, 'pe_l4', 29.9] : [35, 'pe_mid', 33.2]; // prettier-ignore
    go(w, 9, {}, () => isClear(w));
    to(w, goal[2] as number);
    go(w, 9, {}, () => isClear(w) && since(w) < 1.6);
    leap(w, goal[0] as number, goal[1] as string);
  }
  if (h.y < MID - 0.1) return false;
  to(w, 38);
  for (let n = 0; n < 6 && h.size > BEARS; n++) {
    go(w, 0.05, { throw: true, x: 0, y: -1 });
    go(w, 0.9);
  }
  for (let n = 0; n < 4 && h.y < HIGH - 0.1; n++) {
    to(w, (LIFT[0] + LIFT[1]) / 2);
    go(w, 12, {}, () => h.y > HIGH - 0.06);
  }
  if (h.y < HIGH - 0.1) return false;
  go(w, 0.3);
  to(w, 46.7);
  callAll(w);
  sneak(w, 52.6);
  sneak(w, 59.4, 40, [[52.3, 52.95], [57.4, 58]]); // prettier-ignore
  sneak(w, 66, 40, [[59.2, 59.8]]); // prettier-ignore
  to(w, 67.2);
  go(w, 3, {}, () => doing(w) === STUCK);
  go(w, 0.8);
  to(w, 68.4);
  if (!leap(w, 70.4, 'pe_stalk')) leap(w, 70.4, 'pe_stalk');
  go(w, 3, { x: 1 }, () => h.u > 77);
  go(w, 1, { x: 1, jump: true }, () => h.on === 'pe_far');
  return h.u > 78.9 && walkOut(w);
};
