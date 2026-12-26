import type { World } from '../../src/core/world';
import { HALL, loadOf, PULLS, Y2, type Pull } from '../../src/journey/places/threads/level';
import { hopTo, roll } from './felt';
import { callAll, go, to, walkOut } from './hands';

/** Runs right, and jumps where the road has a gap or a step. */
const run = (w: World, jumps: number[], till: number, secs = 30) => {
  const h = w.hero;
  let next = 0;
  for (let k = 0; k < secs * 120 && h.u < till && h.mode !== 'lost'; k++) {
    while (next < jumps.length && h.u > jumps[next] + 0.8) next++;
    const near = next < jumps.length && h.u > jumps[next] - 0.35;
    go(w, 1 / 120, { x: 1, jump: near || h.vy > 0 });
  }
  return h.u >= till;
};
export const firstRun = (w: World) => run(w, [7, 13, 18], 25);
/** Clay into the loop until its thread is all the way out. */
export const load = (w: World, p: Pull) => {
  to(w, p.loop[0] - 1.6);
  go(w, 0.1, { x: 1 });
  go(w, 0.3);
  for (let n = 0; n < 12 && loadOf(w, p) < p.need && w.hero.size > 1; n++) {
    go(w, 0.05, { throw: true });
    go(w, 0.6);
  }
  go(w, 1.6);
};
export const bridge = (w: World) => {
  load(w, PULLS[0]);
  over(w, PULLS[0]);
  go(w, 9, { x: 1 }, () => w.hero.u > 46.6);
  callAll(w);
};
/** Past the loop without treading in it. */
const over = (w: World, p: Pull) => {
  to(w, p.loop[0] - 0.9);
  go(w, 0.9, { x: 1, jump: true }, () => w.hero.u > p.loop[1] + 0.3);
  go(w, 1.5, { x: 1 }, () => w.hero.u > p.loop[1] + 0.7);
};
export const lift = (w: World) => {
  const p = PULLS[1];
  load(w, p);
  over(w, p);
  to(w, 57);
  go(w, 0.4);
  go(w, 0.05, { call: true });
  go(w, 5, {}, () => w.hero.y > Y2 - 0.1);
  go(w, 0.5);
};
/** The quick way: all of him runs through the loop, and he is on what it let down before it has gone up again. */
export const dash = (w: World) => {
  const p = PULLS[1],
    h = w.hero;
  to(w, p.loop[0] + 0.3);
  go(w, 2.2);
  go(w, 3, { x: 1 }, () => h.u > p.leaf[0] - 0.9);
  go(w, 0.5, { x: 1, jump: true });
  go(w, 1, { x: 1 }, () => h.on === `${p.id}leaf`);
  return go(w, 5, {}, () => h.y > Y2 - 0.1);
};
/** Steps onto the road that ends at a wall, and waits. */
export const shaft = (w: World) => {
  to(w, 67);
  go(w, 9, {}, () => w.hero.on === 'th_hall');
  return w.hero.y < HALL + 0.1;
};
export const lastRun = (w: World) => {
  roll(w, 77);
  const h = w.hero,
    at = (u: number) => go(w, 12, { x: 1 }, () => h.u > u || h.mode === 'lost');
  at(87.6);
  hopTo(w, 88, 91);
  at(95.6);
  hopTo(w, 96, 101.6);
  at(103.3);
  go(w, 1, { x: 1, jump: true }, () => h.u > 105);
  at(106.4);
  go(w, 0.6, { x: 1, jump: true }, () => h.u > 107.5);
  go(w, 2, { jump: true }, () => h.vy > 4);
  go(w, 0.3, { jump: true });
  go(w, 4, { x: 1, jump: true }, () => h.on !== null);
  at(118.6);
  return go(w, 16, { x: 1, jump: true }, () => h.on === 'th_end');
};
export const solve = (w: World) => {
  firstRun(w);
  bridge(w);
  lift(w);
  if (w.hero.y < Y2 - 0.3) return false;
  shaft(w);
  to(w, 73);
  if (!lastRun(w)) return false;
  callAll(w);
  return walkOut(w);
};
