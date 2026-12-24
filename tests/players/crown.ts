/** Three times: clay in the dish, up on the hump, and when the thing stands panting under the stone, call. */
import type { World } from '../../src/core/world';
import { PANT, beastOf } from '../../src/journey/beast/rules';
import { CAP, DISH, HUMP, STONE, inDish, isDone, needOf, roundOf } from '../../src/journey/places/crown/level';
import { step } from '../../src/rules';
import { noInput, type Input } from '../../src/core/input';
import { callAll, go, to, walkOut } from './hands';

/** One pinch thrown, wherever he stands. */
const toss = (w: World, i: Partial<Input> = {}) => {
  go(w, 0.05, { ...i, throw: true });
  go(w, 0.6, {});
};
/** Onto the hump from whichever side he is. */
export function onHump(w: World) {
  const h = w.hero;
  for (let k = 0; k < 12 * 120; k++) {
    const x = h.u < HUMP.u0 + 0.6 ? 1 : h.u > HUMP.u1 - 0.6 ? -1 : 0;
    if (!x && h.on === HUMP.id) return true;
    const near = x > 0 ? HUMP.u0 - h.u < 1.3 : h.u - HUMP.u1 < 1.3;
    step(w, { ...noInput(), x, jump: near && h.y < HUMP.top + 0.3 && k % 90 < 70 });
    w.events = [];
  }
  return false;
}
/** Waits on the hump until it stands under the stone out of breath, then calls. */
export function strike(w: World) {
  const under = () => {
    const b = beastOf(w, 'crown');
    return b.s === PANT && Math.abs(b.u - STONE.u) < STONE.half + 0.5;
  };
  const r = w.flags.cr_round ?? 0;
  if (!go(w, 20, {}, under)) return false;
  go(w, 0.05, { call: true });
  go(w, 2.2);
  return (w.flags.cr_round ?? 0) > r;
}
/** The pinches the stone wants, into the dish. */
export function load(w: World) {
  const h = w.hero,
    need = needOf(w);
  if ((inDish(w) ?? 0) < need) callAll(w); // all of it back first, from wherever it lies
  for (let n = 0; n < 12 && (inDish(w) ?? 0) < need; n++) {
    if (roundOf(w) < 2) {
      // from the near side of it, out of its ground, a plain throw finds it
      to(w, DISH.u - 3);
      go(w, 0.05, { x: 1 });
      toss(w);
    } else {
      // up off the cap and into the dish himself, the pinches dropped there, and down again
      for (let k = 0; k < 6 && h.on !== 'seesaw'; k++) {
        to(w, CAP.u - 2.4);
        go(w, 0.9, { x: 1, jump: true }, () => h.vy < 0 && h.u > CAP.u - 0.6);
        go(w, 1.5, { jump: true, x: h.u < CAP.u - 0.2 ? 1 : 0 }, () => h.vy > 5);
        go(w, 1.8, { jump: true, x: 1 }, () => h.on === 'seesaw' || (h.u > DISH.u - 0.2 && !h.on));
        go(w, 0.8, {}, () => h.on === 'seesaw');
      }
      for (let k = 0; k < need + 2 && w.hero.y > DISH.y && (inDish(w) ?? 0) - h.size < need; k++) toss(w, { y: -1 });
      go(w, 1);
      return;
    }
  }
}
export const solve = (w: World) => {
  to(w, -2);
  for (let tries = 0; tries < 9 && !isDone(w); tries++) {
    load(w);
    if (!onHump(w)) return false;
    strike(w);
    callAll(w);
    // whatever it still has, or has coughed up
    for (const l of [...w.chunks]) if (l.state === 'taken' && l.y > -1) to(w, l.u);
    go(w, 1.5);
  }
  if (!isDone(w)) return false;
  go(w, 2);
  callAll(w);
  for (const l of [...w.chunks]) if (l.state === 'taken' && l.y > -1) to(w, l.u);
  go(w, 1.5);
  onHump(w);
  return walkOut(w);
};
