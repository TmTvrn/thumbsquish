/** What the players of the second level share: pulling a ridge, and flying off it. */
import type { World } from '../../src/core/world';
import { go, to } from './hands';

/** Presses and runs that way until he is at u, or `till`. */
export const pull = (w: World, u: number, till: (w: World) => boolean = () => false, secs = 6) => {
  const x = Math.sign(u - w.hero.u);
  return go(w, secs, { x, squash: true }, (q) => (q.hero.u - u) * x >= 0 || till(q));
};
/** Jumps that way, jump held, until he stands on `goal`, or on anything. */
export const leap = (w: World, x: number, goal?: string | ((on: string) => boolean), secs = 2.5) => {
  go(w, 0.06, { x, jump: true });
  const is = (on: string | null) => !!on && (goal === undefined || (typeof goal === 'string' ? on === goal : goal(on)));
  return go(w, secs, { x, jump: true }, (q) => is(q.hero.on));
};
/** Jumps, and steers so that he comes down at u. */
export const hopTo = (w: World, u: number, secs = 2) => {
  go(w, 0.03); // (a jump still held from the last one is no jump)
  go(w, 0.05, { x: Math.sign(u - w.hero.u), jump: true });
  for (let k = 0; k < secs * 120 && !w.hero.on; k++) {
    const d = u - w.hero.u - w.hero.vx * 0.06;
    go(w, 1 / 120, { x: Math.abs(d) > 0.12 ? Math.sign(d) : 0, jump: true });
  }
  return !!w.hero.on;
};
/** Pressed flat first, straight up out of it, then over to u. */
export const springTo = (w: World, u: number, secs = 2.5) => {
  go(w, 0.35, { squash: true });
  go(w, 0.05, { squash: true, jump: true });
  for (let k = 0; k < secs * 120 && (!w.hero.on || k < 10); k++) {
    const d = u - w.hero.u - w.hero.vx * 0.06;
    go(w, 1 / 120, { x: Math.abs(d) > 0.12 ? Math.sign(d) : 0, jump: true });
  }
  return !!w.hero.on;
};
/** Jumps off, jump held, over to something springy at u, and stays on it until it throws him up. */
export const flyTo = (w: World, u: number, secs = 3) => {
  let down = false;
  for (let k = 0; k < secs * 120; k++) {
    const h = w.hero,
      d = u - h.u - h.vx * 0.12;
    down ||= h.vy < -1;
    go(w, 1 / 120, { jump: true, x: Math.abs(d) > 0.12 ? Math.sign(d) : 0 });
    if (down && h.vy > 5) return true;
    if (down && h.on) return false;
  }
  return false;
};
export { go, to };
