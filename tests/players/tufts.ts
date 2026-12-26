import type { World } from '../../src/core/world';
import { dewOf, SWELL } from '../../src/journey/felt/rules';
import { DEWS, FAR, PILLAR, TOP, UNDER } from '../../src/journey/places/tufts/level';
import { bounce, hopTo, leap, roll } from './felt';
import { callAll, go, to, walkOut } from './hands';

/** Waits until the drop has just fallen and only begins to swell again: time enough. */
export const afterDew = (w: World, id: string) => {
  const d = DEWS.find((q) => q.id === id)!;
  go(w, 5, {}, () => {
    const { swell, y } = dewOf(d, w.t);
    return y === null && swell > 0 && swell * SWELL < 0.1;
  });
};
export const upTheNets = (w: World) => {
  for (let n = 0; n < 3 && w.hero.on !== 'tu_bank4'; n++) {
    if (w.hero.y < UNDER - 0.5) {
      // washed off: back along the low road
      to(w, 55.6);
      go(w, 0.7, { x: -1, jump: true });
      go(w, 1, { x: -1 }, () => w.hero.u < 54.2);
      go(w, 0.7, { x: -1, jump: true });
      go(w, 0.5);
      go(w, 1, { x: -1, jump: true });
    }
    roll(w, 50.8);
    to(w, 53);
    afterDew(w, 'tu_dew1');
    to(w, 56.6);
    afterDew(w, 'tu_dew2');
    hopTo(w, 57, 59.6);
    afterDew(w, 'tu_dew2');
    to(w, 63);
    hopTo(w, 63.4, 65.6);
    afterDew(w, 'tu_dew3');
    go(w, 3, { x: 1 }, () => w.hero.on === 'tu_bank4');
  }
  return w.hero.on === 'tu_bank4';
};
export const upTheFelt = (w: World) => {
  bounce(w, 76, 'tu_up1', 78.6);
  bounce(w, 81.7, 'tu_up2', 75.6);
  return bounce(w, 72.4, 'tu_top', 79);
};
/** The braver way: nearly all his clay left on the top, and so light that he floats as far as the pillar. */
export const toPillar = (w: World) => {
  roll(w, 81.2);
  to(w, 80.4);
  go(w, 0.1, { x: -1 });
  for (let n = 0; n < 9; n++) {
    go(w, 0.05, { throw: true });
    go(w, 0.45);
  }
  leap(w, TOP.u, 'none', 1, 0.1);
  go(w, 8, { x: 1, jump: true }, () => w.hero.u > PILLAR.u - 0.3);
  return go(w, 5, { jump: true }, () => w.hero.on === 'tu_pillar');
};
/** Through the wool, down, over the gap, over the net, through the net; up under the dew and over the felt; and far out. */
export const solve = (w: World) => {
  roll(w, 1.4);
  hopTo(w, 6.5, 12);
  if (w.hero.u < 18) {
    roll(w, 14);
    leap(w, 18, 'tu_bank2');
  }
  if (w.hero.u < 27) roll(w, 24.9);
  go(w, 6, { x: 1 }, () => w.hero.u > 42);
  go(w, 1, { squash: true }, () => w.hero.on === null);
  go(w, 2, {}, () => w.hero.on !== null);
  to(w, 49);
  upTheNets(w);
  upTheFelt(w);
  roll(w, 81.2);
  hopTo(w, TOP.u, FAR.u + 3);
  callAll(w);
  return walkOut(w);
};
