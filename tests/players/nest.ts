import type { World } from '../../src/core/world';
import { homeOf } from '../../src/journey/level/cup';
import { burrOf } from '../../src/journey/felt/burrs';
import { breathOf } from '../../src/journey/felt/rules';
import {
  BIG,
  BREATH,
  C,
  CUSHIONS,
  heaveOf,
  isBound,
  isReeling,
  isWon,
  LOOP,
  roundOf,
} from '../../src/journey/places/nest/boss';
import { isRound } from '../../src/rules/hero/fluff';
import { bounce, hopTo, roll } from './felt';
import { callAll, go, to } from './hands';

const has = (w: World) => burrOf(w, BIG).phase;
export const down = (w: World) => {
  roll(w, -4.2);
  hopTo(w, -1, 4);
  callAll(w);
  if (w.hero.mode === 'held') go(w, 0.2, { squash: true });
  go(w, 9, { x: 1 }, () => w.hero.u > 13);
  return w.hero.u > 12.9;
};
/** One turn: into wool, wait for its hook, under it, up on the far side, and back over it. */
export const turn = (w: World) => {
  const h = w.hero,
    before = roundOf(w),
    done = () => roundOf(w) > before;
  for (let n = 0; n < 12 && !done(); n++) {
    if (h.mode === 'held') go(w, 0.1, { squash: true });
    if (h.y < -1) {
      // fallen under the floor: out by the steps
      go(w, 1, { x: -1 }, () => h.u < 23.5);
      for (let k = 0; k < 6 && h.y < -0.1; k++) go(w, 0.8, { x: -1, jump: k % 2 === 0 });
    }
    const s = h.u < C.u ? -1 : 1;
    if (!isRound(w) && !roll(w, s < 0 ? 15.4 : 36.7)) continue;
    // (off the cushion: it misses whoever bounces)
    go(w, 3, {}, () => h.on !== null || has(w) === 'snag');
    if (has(w) !== 'snag' && Math.abs(Math.abs(h.u - C.u) - 8.1) < 1.6) to(w, C.u + s * 10);
    go(w, 12, {}, () => has(w) === 'snag' || h.mode === 'held');
    if (has(w) !== 'snag') continue;
    const heaves = (from: number, till: number, is: (y: number) => boolean) => () => {
      const t = w.flags.ne_heaves;
      if (!t) return true;
      for (let q = from; q <= till; q += 0.2) if (!is(heaveOf(w, t + q))) return false;
      return true;
    };
    const far = (Math.abs(h.u - C.u) - 2) / 4;
    go(
      w,
      7,
      {},
      heaves(far - 0.2, far + 1.2, (y) => y > -0.15),
    );
    if (w.flags.ne_wind) {
      // up on its breath, and over
      to(w, C.u - s * 7.4);
      const g = BREATH[s < 0 ? 1 : 0];
      go(w, 9, {}, () => breathOf(g, w.t).power > 0.4 && breathOf(g, w.t - 0.5).power < 0.1);
      go(w, 4, { jump: true }, () => h.y > 7.4);
      go(w, 5, { x: s, jump: true }, () => done() || has(w) !== 'snag' || h.on !== null);
      continue;
    }
    to(w, C.u - s * 9.6);
    if (has(w) !== 'snag') continue;
    // to the shelf over a cushion, then on over the big one
    bounce(w, C.u - s * CUSHIONS[0], `ne_shelf${s < 0 ? 'r' : 'l'}`, C.u - s * 6.2, () => has(w) !== 'snag' || h.y > 3);
    if (w.flags.ne_heaves && h.y > 2.5) {
      // down on the edge of the shelf until it is on its way down
      go(w, 2, { x: -s }, () => Math.abs(h.u - C.u) > 6.4);
      go(w, 2, {}, () => h.on !== null);
      go(
        w,
        7,
        {},
        heaves(1.4, 2.6, (y) => y < 0.2),
      );
    }
    bounce(w, C.u - s * CUSHIONS[1], 'none', C.u + s * 9, () => has(w) !== 'snag' || done());
  }
  return done();
};
export const pull = (w: World) => {
  go(w, 6, {}, () => isBound(w));
  go(w, 2);
  if (w.hero.y < -1) go(w, 5, { x: 1, jump: true });
  if (w.hero.u < C.u) for (let k = 0; k < 9 && w.hero.u < LOOP.u - 0.1; k++) to(w, LOOP.u);
  else to(w, LOOP.u);
  return go(w, 9, {}, () => isWon(w));
};
export const solve = (w: World) => {
  if (!down(w)) return false;
  to(w, 15.5);
  for (let n = 0; n < 3; n++) {
    if (!turn(w)) return false;
    go(w, 5, {}, () => !isReeling(w));
  }
  callAll(w);
  if (!pull(w)) return false;
  callAll(w);
  go(w, 8, { x: -1 }, () => w.hero.act === 'home');
  return go(w, 3, {}, () => homeOf(w) >= 1);
};
/** Off the edge, and back in under it. */
export const toNiche = (w: World) => {
  const h = w.hero;
  roll(w, -4.2);
  hopTo(w, -1, 0.6);
  go(w, 6, {}, () => h.on !== null);
  bounce(w, 1, 'ne_niche', -2);
  to(w, -3.4);
  return go(w, 1.2, { squash: true }, () => w.prints.includes('print-nest1'));
};
/** Most of him left on the ground, and up from the shelf. */
export const toPerch = (w: World) => {
  const h = w.hero;
  to(w, 38);
  for (let n = 0; n < 12 && h.size > 3; n++) {
    go(w, 0.05, { throw: true });
    go(w, 0.45);
  }
  bounce(w, C.u + CUSHIONS[0], 'ne_shelfr', 32, () => h.y > 3.3 && h.vy < 0);
  bounce(w, C.u + CUSHIONS[1], 'ne_perch', 35.4);
  to(w, 35.6);
  return go(w, 1.2, { squash: true }, () => w.prints.includes('print-nest2'));
};
