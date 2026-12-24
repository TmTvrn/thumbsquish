/** What every player in the tests can do. A player knows its place: `solve(w)` takes him from where he comes in to the next place, by the buttons alone. */
import { step } from '../../src/rules';
import { noInput, type Input } from '../../src/core/input';
import type { World } from '../../src/core/world';

/** Holds these for so long, or until. */
export const go = (w: World, secs: number, i: Partial<Input> = {}, till?: (w: World) => boolean) => {
  for (let k = 0; k < secs * 120; k++) {
    if (till?.(w)) return true;
    step(w, { ...noInput(), ...i });
    w.events = [];
  }
  return !!till?.(w);
};
/** Walks to u, not caring how fast he is when he gets there. */
export const to = (w: World, u: number) =>
  go(w, 8, { x: Math.sign(u - w.hero.u) }, () => Math.abs(w.hero.u - u) < 0.06);
/** To the right, jumping where something stops him, until he has left this place. `wait`: keep still. */
export const walkOut = (w: World, wait: (w: World) => boolean = () => false, secs = 40) => {
  const id = w.hero.shell;
  let still = 0,
    last = 0;
  for (let k = 0; k < secs * 120 && w.hero.shell === id; k++) {
    const isWaiting = wait(w);
    still = !isWaiting && Math.abs(w.hero.u - last) < 0.002 ? still + 1 : 0;
    last = w.hero.u;
    step(w, { ...noInput(), x: isWaiting ? 0 : 1, jump: still > 60 });
    if (still > 100) still = 0;
    w.events = [];
  }
  return w.hero.shell !== id;
};
export const callAll = (w: World) => {
  go(w, 0.05, { call: true });
  go(w, 2.5);
};
