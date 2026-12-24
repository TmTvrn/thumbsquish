import type { World } from '../../src/core/world';
import { CAPS, PORE, phase, breath } from '../../src/journey/places/climb/level';
import { callAll, go, to, walkOut } from './hands';
/** Three big bounces, then up with its breathing. */
export const solve = (w: World) => {
  const h = w.hero,
    hop = (cap: number, x: number, land: string, when: () => boolean = () => true) => {
      const c = CAPS[cap];
      for (let n = 0; n < 12 && h.on !== land; n++) {
        to(w, c.u - x * 1.5);
        go(w, 8, {}, when);
        go(
          w,
          0.5,
          { x, jump: true },
          () => h.y > c.y + 0.3 + (w.groups[c.group!]?.dy ?? 0) && Math.abs(h.u - c.u) < 0.5,
        );
        go(w, 1.2, { jump: true }, () => h.vy > 6);
        go(w, 1.8, { jump: true, x }, () => h.on === land);
      }
    };
  hop(0, 1, 't1');
  hop(1, -1, 't2');
  go(w, 4, { x: -1 }, () => h.u < -2.8);
  hop(2, 1, 't4');
  // the lift on its chest: wait for it to come down, step on, ride, step off at the top
  for (let n = 0; n < 4 && h.on !== 't5'; n++) {
    to(w, 8.3);
    go(w, 6, {}, () => breath(w.t) < 0.02);
    go(w, 0.5, { x: 1, jump: true });
    go(w, 1, { x: 1 }, () => h.on === 'chest' && h.u > 9.7);
    if (h.on === 'chest') to(w, 9.35); // to the edge he jumps from
    go(w, 6, {}, () => breath(w.t) > 0.93);
    go(w, 1.5, { x: -1, jump: true }, () => h.on === 't5');
  }
  // light enough for the breath: six pinches off him, forwards, and onto the pore
  to(w, PORE.u + 1.2);
  go(w, 0.1, { x: -1 });
  for (let n = 0; n < 6 && h.size > 7; n++) {
    go(w, 0.05, { throw: true });
    go(w, 0.45);
  }
  for (let n = 0; n < 4 && h.on !== 't6'; n++) {
    to(w, PORE.u);
    go(w, 8, {}, () => !h.on || phase(w.t) > PORE.from);
    go(w, 0.4, {}, () => h.vy > 2);
    go(w, 2, { x: -1 }, () => h.on === 't6');
  }
  callAll(w);
  // the cap on its brow: get on while it is low, stay on it, and steer over when a bounce comes high up in a breath
  const c = CAPS[4],
    toward = () => (Math.abs(c.u - h.u) > 0.15 ? Math.sign(c.u - h.u) : 0);
  for (let n = 0; n < 6 && h.on !== 'brow'; n++) {
    to(w, c.u + 1.9);
    go(w, 8, {}, () => breath(w.t) < 0.05);
    go(w, 0.3, { x: -1, jump: true });
    let over = false;
    for (let k = 0; k < 12 * 120 && !(h.on && k > 60); k++) {
      const was = h.vy;
      go(w, 1 / 120, { jump: true, x: over ? 1 : toward() });
      if (was <= 0 && h.vy > 6) over = breath(w.t) > 0.65;
    }
  }
  return walkOut(w);
};
