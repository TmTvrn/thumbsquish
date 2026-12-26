/** Clumsy players for Salt and Shell. They look where they are and do what somebody would do there, late and badly aimed; what a place wants they find out by fumbling the first time. */
import type { World } from '../../src/core/world';
import { homeOf } from '../../src/journey/level/cup';
import { sharpAt, tideAt } from '../../src/journey/salt/white';
import { polisherOf, type Polisher } from '../../src/journey/salt/polisher';
import { DEEP, HIGH, STEP, TIDE } from '../../src/journey/places/flats/level';
import { END, LOW, PERCH, RUNG, TOP } from '../../src/journey/places/shells/level';
import { FLOOD, GATE, NEED, ROOF, SOFT, TERRACE, WINDS } from '../../src/journey/places/crusts/level';
import { END as HUSH_END, POSTS, STUCK, TOP as HUSH_TOP } from '../../src/journey/places/hush/level';
import { FEED, FREE, GATHER, STROKE, phaseOf, roundOf } from '../../src/journey/places/polish/boss';
import { CUP, PLATES, SHELF, STUCK as HELD } from '../../src/journey/places/polish/land';
import type { ClumsyHands, Skills } from './hands';

const ORDER = ['flats', 'shells', 'crusts', 'hush', 'polish'];
/** What each of them has understood so far. It stays with them from place to place. */
const known = new WeakMap<Skills, Set<string>>();
/** The first time he does not know what is wanted here, and tries this and that for a while. */
function learn(w: World, h: ClumsyHands, what: string, secs = h.profile.patience) {
  const k = known.get(h.skills) ?? new Set<string>();
  known.set(h.skills, k);
  if (k.has(what)) return;
  h.explore(w, secs);
  k.add(what);
}
const busy = (w: World) => ['held', 'lost', 'door', 'hurt'].includes(w.hero.mode);
const standing = (w: World) => w.hero.on !== null && !busy(w);
const rest = (w: World, h: ClumsyHands, secs = 3) => h.go(w, secs, {}, () => standing(w) && !(w.hero.set > 0));
/** How far ahead of himself he looks, in seconds: he knows how slow his hands are, more or less. */
const ahead = (h: ClumsyHands) => h.profile.react * (0.75 + 0.5 * h.rng());
/** Runs towards u, and what comes next comes when he is there. */
const run = (w: World, h: ClumsyHands, u: number, secs = 6) => {
  const x = Math.sign(u - w.hero.u),
    s = ahead(h);
  return h.go(w, secs, { x }, () => (w.hero.u + w.hero.vx * s - u) * x > 0 || busy(w));
};
/** Goes to somewhere near u and stands there: runs most of the way, and then in little steps, looking after each of them. */
function stop(w: World, h: ClumsyHands, u: number, secs = 6) {
  const at = u + (h.rng() - 0.5) * h.profile.aimErr * 0.8,
    until = w.t + secs,
    off = () => busy(w) || h.timedOut(w) || w.t > until || w.hero.set > 0,
    settle = () => h.go(w, h.profile.react + 0.15, {}, () => busy(w));
  for (let n = 0; n < 9 && !off(); n++) {
    const d = at - w.hero.u,
      x = Math.sign(d);
    if (Math.abs(d) < 0.45) return true;
    if (Math.abs(d) > 2.4) h.go(w, secs, { x }, () => (w.hero.u + w.hero.vx * ahead(h) - at) * x > -0.9 || off());
    else h.go(w, Math.max(0.05, Math.abs(d) / 5), { x });
    settle();
  }
  return Math.abs(at - w.hero.u) < 0.7;
}
/** A held jump, steered to somewhere near u. */
function leap(w: World, h: ClumsyHands, u: number, secs = 1.5) {
  const at = u + (h.rng() - 0.5) * h.profile.aimErr,
    // in the air he is on his way: he does not think that far ahead
    s = Math.min(0.24, ahead(h)) + 0.06;
  h.go(w, 0.04);
  for (let k = 0; k < secs * 120 && !h.timedOut(w) && !busy(w); k++) {
    const d = at - w.hero.u - w.hero.vx * s;
    h.tick(w, { x: Math.abs(d) < 0.2 ? 0 : Math.sign(d), jump: true });
    if (k > 30 + h.delayTicks && w.hero.on !== null && w.hero.vy === 0) break;
  }
  // off a crust everybody hurries
  if (w.level.shells[w.hero.shell].ledges.find((l) => l.id === w.hero.on)?.clay !== 'dry')
    h.go(w, h.profile.react * 0.5);
}
/** Stands in the white until he is hard; sees it a moment later. */
const setHere = (w: World, h: ClumsyHands, secs = 4) => h.go(w, secs, {}, () => w.hero.set > 0);
/** Waits for something, as long as he can bear to. */
const waitFor = (w: World, h: ClumsyHands, ok: () => boolean, secs = h.profile.patience * 1.6) =>
  h.go(w, secs, {}, () => ok() || busy(w));

/** Plays a place: `turn` does one thing, depending on where he is, until he is out of it. */
const player =
  (
    id: string,
    turn: (w: World, h: ClumsyHands) => void,
    isDone = (w: World) => ORDER.indexOf(w.hero.shell) > ORDER.indexOf(id),
  ) =>
  (w: World, h: ClumsyHands) => {
    while (!isDone(w) && !h.timedOut(w)) {
      const t = w.t;
      if (busy(w)) h.go(w, 6, {}, () => !busy(w));
      // back out of the hole he came in by
      else if (w.hero.shell !== id)
        h.go(w, 1.2, { x: h.rng() < 0.7 ? 1 : -1, squash: h.rng() < 0.5 }, () => w.hero.shell === id);
      else turn(w, h);
      if (w.t === t) h.go(w, 0.2);
    }
    return isDone(w);
  };

const STACK: [number, number][] = [
  [63, 64.7],
  [65.4, 67.4],
  [67, 65],
  [65, 67.6],
  [68.2, 71],
];
const flats = player('flats', (w, h) => {
  const { u, y } = w.hero;
  if (u < 9.4 && y > -0.5) return void run(w, h, 10);
  if (u < 11.6 && y > -0.5) return leap(w, h, 12.6);
  if (u < 11.6) return leap(w, h, u + 1.6);
  if (u < 14) return leap(w, h, 15);
  if (u < 16.7 && y < 0.6) {
    stop(w, h, 16.1);
    return leap(w, h, 18.2);
  }
  if (u < 19.4) return leap(w, h, 20.8);
  if (u < 22) return leap(w, h, 23.4);
  if (u < 24.6) return leap(w, h, 26);
  if (u < 32) return void run(w, h, 32.5, 7);
  if (y < STEP - 0.2 && u < 40) {
    if (u < 38.8) return void run(w, h, 39);
    if (w.hero.glaze > 0.15) {
      learn(w, h, 'crack', 1.5);
      h.go(w, 0.35, { squash: true });
      h.go(w, 0.1);
    }
    h.go(w, 1.2, { x: 1, jump: true }, () => w.hero.on === 'fl_step');
    return;
  }
  if (u < 44.4) return void stop(w, h, 45.2);
  if (u < 61.8) {
    if (['fl_step', 'fl_stepbody', 'fl_stone4'].includes(w.hero.on ?? ''))
      waitFor(w, h, () => tideAt(TIDE, w.t) === 0 && tideAt(TIDE, w.t + 2.6) < 0.4);
    const stone = u < 52.5 ? 53.8 : 62.5;
    for (let k = 0; k < 6 * 120 && !busy(w) && w.hero.u < stone && !h.timedOut(w); k++)
      h.tick(w, { x: 1, jump: k % 90 < 30 });
    return void h.go(w, h.profile.react);
  }
  if (y < HIGH - 0.3 && u < 70) {
    const k = y < 2 ? 0 : y < 3.2 ? 1 : y < 4.4 ? 2 : y < 5.6 ? 3 : 4;
    if (k % 2 === 0 && k !== 2) stop(w, h, STACK[k][0], 3);
    return leap(w, h, STACK[k][1]);
  }
  if (u < 104) return void run(w, h, 104.1, 9);
  h.walkOut(w, undefined, 5);
});

const shells = player('shells', (w, h) => {
  const { u, y, on } = w.hero;
  if (u < 5) return y < -0.3 ? leap(w, h, u - 1) : (void stop(w, h, 4.3), leap(w, h, 6.2));
  if (u < 15.2) {
    if (u > 8 && !(w.hero.set > 0)) {
      learn(w, h, 'set');
      if (w.hero.u > 8) stop(w, h, 6.3, 5);
      return;
    }
    setHere(w, h);
    return void run(w, h, 18, 4);
  }
  if (y > -1 && u < 36) {
    if (u < 23.4) {
      rest(w, h);
      stop(w, h, 22.6);
      return leap(w, h, 25);
    }
    if (y > 0.9 && y < 2 && u < 27) {
      stop(w, h, 25.6);
      return leap(w, h, 28);
    }
    if (y < 0.6) {
      // soft on the floor of shell: back up, and again
      learn(w, h, 'floor', 2);
      stop(w, h, 32.4, 3);
      leap(w, h, 31.1);
      if (w.hero.on === 'sh_peg') leap(w, h, 29);
      return;
    }
    return void run(w, h, 34, 3);
  }
  if (y < 0 && u < 45.4) {
    learn(w, h, 'pearl', 1.5);
    return void run(w, h, 45.6, 6);
  }
  if (on === 'sh_catch') return leap(w, h, 53);
  if (y < LOW + 1 && u < 60) {
    rest(w, h);
    if (u > 49.4 || w.flags.sh_push) {
      stop(w, h, 54.1);
      learn(w, h, 'burst');
      stop(w, h, 54.1);
      setHere(w, h);
      h.go(w, 1.2, { jump: true });
      return;
    }
    return void run(w, h, 45.6);
  }
  if (on?.startsWith('sh_rung1')) {
    rest(w, h);
    learn(w, h, 'fly', 2);
    stop(w, h, 57.4, 3);
    setHere(w, h);
    h.go(w, 2.4, { x: -1 }, () => w.hero.u < 53);
    h.go(w, 1.4, { x: -1, jump: true }, () => w.hero.on === 'sh_rung2');
    return;
  }
  if (u < 49.4 && y > PERCH - 0.4) {
    stop(w, h, 48.4);
    return leap(w, h, 51);
  }
  if (u < 52.4 && y > PERCH - 0.4) return leap(w, h, 53.7);
  if (u < 55 && y > PERCH - 0.4) return leap(w, h, 56.2);
  if (u < 103 && y > END - 0.2 && y < END + 1 && u > 87) {
    rest(w, h);
    stop(w, h, 100.4);
    setHere(w, h);
    return void run(w, h, 114.4, 4);
  }
  if (u > 116.2) return void h.walkOut(w, undefined, 5);
  if (u > 103) {
    if (u > 113) {
      setHere(w, h);
      return void h.go(w, 1.6, { x: 1, jump: true });
    }
    if (u > 109) {
      stop(w, h, 110.2, 2);
      setHere(w, h);
      return void run(w, h, 114.4, 2);
    }
    return void stop(w, h, 101.5, 3);
  }
  if (y > PERCH) setHere(w, h, 0.1);
  h.go(w, 1.5, { x: u < 77 && u > 67 && y < 0.3 && y > -4.3 ? -1 : 1 });
});

const crusts = player('crusts', (w, h) => {
  const { u, y, on } = w.hero;
  if (y < SOFT - 0.3 && u < 27) {
    if (y < 1) {
      stop(w, h, 6);
      waitFor(w, h, () => tideAt(FLOOD, w.t) < 0.05 && tideAt(FLOOD, w.t + 2.6) < 0.4);
      stop(w, h, 7.5);
      return leap(w, h, 9.4);
    }
    return y < 2 ? leap(w, h, 12.3) : y < 3.2 ? leap(w, h, 9.4) : leap(w, h, 12.6);
  }
  if (y < TERRACE - 0.3 && u < 27) {
    if (on === 'cr_nook') return void h.go(w, 0.8, { x: -1 });
    learn(w, h, 'pull', 2);
    if (w.hero.u > 15.2 && w.hero.y < SOFT + 0.4) stop(w, h, 14.6);
    const x = w.hero.u > 20 ? -1 : 1;
    h.go(w, 4, { x, squash: true }, () => (x > 0 ? w.hero.u > 23 : w.hero.u < 16));
    if (w.hero.u < 17 && w.hero.y > SOFT + 2) h.go(w, 0.9, { x: -1, jump: true }, () => w.hero.on === 'cr_terrace');
    return;
  }
  if (y < ROOF - 0.3 && u < 15) {
    stop(w, h, 9.2);
    setHere(w, h);
    return void h.go(w, 1.5, { x: 1, jump: true }, () => w.hero.on === 'cr_roof1');
  }
  if (y > 0.4 && u < 41) {
    if (y > ROOF - 1) return void run(w, h, 36, 7);
    if (u < 35.5) return void run(w, h, 36.5);
    learn(w, h, 'stomp', 3);
    setHere(w, h);
    return void h.go(w, 0.7, { squash: true });
  }
  if (y < GATE - 0.3 && u < 60 && u > 34) {
    rest(w, h);
    learn(w, h, 'slab', 3);
    if (w.hero.size <= NEED) h.callAll(w);
    stop(w, h, 53.6);
    h.face(w, -1);
    h.go(w, 0.4);
    for (let n = 0; n < 11 && !w.flags.cr_weight && !h.timedOut(w); n++) {
      h.go(w, 0.06, { throw: true });
      h.go(w, 0.6);
    }
    h.go(w, 4, {}, () => w.groups.cr_slab.dy > GATE - 0.1 || !w.flags.cr_weight);
    if (w.groups.cr_slab.dy > GATE - 0.6) h.go(w, 1, { x: 1, jump: true }, () => w.hero.on === 'cr_gate');
    else h.callAll(w);
    return;
  }
  if (u < 73.3 && y > 0) {
    if (on === 'cr_gate' && w.hero.size < 11) {
      stop(w, h, 57.5);
      h.callAll(w);
    }
    if (on === 'cr_gate') stop(w, h, 61.5);
    const k = w.hero.u > 67.5 ? 1 : 0;
    if (on === 'cr_gate' || on === 'cr_stone')
      waitFor(w, h, () => sharpAt(WINDS[k], w.t) === 0 && sharpAt(WINDS[k], w.t + 0.9) < 1);
    return void run(w, h, [68, 73.8][k], 4);
  }
  if (y > -4 && u < 111) return void h.go(w, 3, { x: 1 }, () => w.hero.y < -4 || w.hero.mode === 'hurt');
  if (y < 1.9) {
    rest(w, h);
    if (w.hero.y < -4) stop(w, h, 100.4);
    h.go(w, 5, { x: 1, squash: true }, () => w.hero.u > 110);
    h.go(w, 5, { x: -1, squash: true }, () => w.hero.u < 100.6);
    h.go(w, 5, { x: 1, squash: true }, () => w.hero.u > 109.8);
    return void h.go(w, 1, { x: 1, jump: true }, () => w.hero.on === 'cr_out');
  }
  h.walkOut(w, undefined, 5);
});

/** Is its light over him, or about to be? */
const isLit = (w: World, p: Polisher, half: number, more = 0.9) =>
  p.lit > 0.2 && Math.abs(p.u - w.hero.u) < half + (Math.sign(p.u - w.hero.u) !== p.dir ? more : 0.3);
/** To u, still while the light is over him. Now and then he cannot bear it. */
function sneak(w: World, h: ClumsyHands, u: number, half: number, secs = 25, place = 'hush') {
  let still = 0,
    dared = 0,
    last = 0,
    there = 0;
  for (let k = 0; k < secs * 120 && !busy(w) && !h.timedOut(w); k++) {
    const p = polisherOf(w, place),
      d = u - w.hero.u - w.hero.vx * h.profile.react * 0.9,
      isNear = Math.abs(d) < 0.6;
    there = isNear && w.hero.on ? there + 1 : 0;
    if (there > h.delayTicks) return true;
    if (dared > 0) dared--;
    else if (h.rng() < 0.0007 / h.profile.patience) dared = 90;
    const waits = !dared && isLit(w, p, half);
    still = !waits && !isNear && Math.abs(w.hero.u - last) < 0.006 ? still + 1 : 0;
    last = w.hero.u;
    h.tick(w, waits ? {} : { x: isNear ? 0 : Math.sign(d), jump: still > 40 || (!w.hero.on && w.hero.vy > 0) });
    if (still > 80) still = 0;
  }
  return false;
}
const hush = player('hush', (w, h) => {
  const { u, y } = w.hero,
    p = polisherOf(w, 'hush'),
    half = POSTS[p.post].half;
  if (u < 22) {
    learn(w, h, 'light', 3);
    if (w.hero.shell !== 'hush') return;
    return void sneak(w, h, 22.3, half);
  }
  if (u < 44.9 && y < 5) {
    const to = u < 29.8 ? 31 : u < 39 ? 40.4 : 46;
    rest(w, h);
    if (u < 23.6) stop(w, h, 22, 3);
    if (w.hero.on?.startsWith('hu_low') || w.hero.on?.startsWith('hu_stone'))
      waitFor(
        w,
        h,
        () => {
          const q = polisherOf(w, 'hush'),
            d = q.u - w.hero.u;
          return q.lit >= 1 && (to < 45 ? q.dir > 0 && d > 3 && d < 10 : q.dir < 0 && d < -2);
        },
        14 + h.profile.patience,
      );
    return void run(w, h, to, 4);
  }
  if (u < 60 && y < HUSH_TOP - 0.3) {
    if (w.hero.on === null) return void rest(w, h);
    rest(w, h);
    if (y > 5 && u < 52) return void stop(w, h, 51.7, 3);
    if (y > 1.8) {
      const k = y < 3 ? 55 : y < 4.4 ? 57.6 : 61;
      if (k === 61) stop(w, h, 58.3, 1.5);
      return leap(w, h, k);
    }
    sneak(w, h, 51.6, half, 8);
    learn(w, h, 'lure');
    if (busy(w) || w.hero.y > 2) return;
    if (w.hero.size < 2) h.callAll(w);
    stop(w, h, 51.4);
    h.face(w, -1);
    h.go(w, 0.5 + 0.4 * h.rng(), { throw: true });
    h.go(w, 4, {}, () => polisherOf(w, 'hush').dwell > 0 && polisherOf(w, 'hush').u < w.hero.u - 3);
    stop(w, h, 56, 3);
    return leap(w, h, 57.6);
  }
  if (u < 80) {
    rest(w, h);
    if (w.hero.u > 66) return void run(w, h, 82, 4);
    if (w.hero.size < 9) h.callAll(w);
    stop(w, h, 62, 3);
    setHereRunning(w, h);
    return void run(w, h, 82, 6);
  }
  if (!w.flags.hu_free) {
    rest(w, h);
    if (w.hero.u < 95) return void sneak(w, h, 95.6, half, 20);
    learn(w, h, 'free', 2);
    if (w.hero.u < 95) return;
    stop(w, h, 97, 2);
    setHere(w, h, 5);
    return void h.go(w, 0.5, { jump: true });
  }
  h.walkOut(w, undefined, 5);
});
const setHereRunning = (w: World, h: ClumsyHands) => h.go(w, 5, { x: 1 }, () => w.hero.set > 0);

const MIDDLES = PLATES.map(([a, b]) => (a + b) / 2);
const polish = player(
  'polish',
  (w, h) => {
    const q = w.hero,
      round = roundOf(w),
      P = () => polisherOf(w, 'polish');
    if (round >= FREE) {
      if (q.u < CUP.u - 4) return void h.go(w, 2, q.u < HELD + 2 ? {} : { x: 1 }, () => q.mode === 'held');
      if (Math.abs(q.u - CUP.u) > 3.2) return void stop(w, h, CUP.u - 2.5);
      return leap(w, h, CUP.u, 0.9);
    }
    if (round > FEED) return void h.go(w, 0.5);
    if (q.y > SHELF - 0.4 || q.u < 0.6) return void h.go(w, 2, { x: 1 }, () => q.u > 1.2 && q.on !== null);
    if (q.y < -0.6) {
      h.go(w, 0.3);
      return void h.go(w, 0.7, { jump: true });
    }
    if (round < 2) {
      learn(w, h, 'plate', 4);
      const isIn = MIDDLES.some((u) => Math.abs(u - q.u) < 1.6),
        m = [...MIDDLES].sort((a, b) => Math.abs(a - q.u) - Math.abs(b - q.u)).find((u) => Math.abs(u - P().u) > 3.6)!; // prettier-ignore
      if (!isIn && !sneak(w, h, m, 2.6, 7, 'polish')) return;
      if (!h.go(w, 6, {}, () => q.set > 0 || busy(w)) || busy(w)) return;
      const k = PLATES.findIndex(([a, b]) => q.u > a && q.u < b);
      if (h.go(w, 2, {}, () => !q.set || (k >= 0 && P().u > PLATES[k][0] && P().u < PLATES[k][1])) && q.set)
        h.go(w, 0.9, { squash: true });
      return;
    }
    if (round < FEED) {
      learn(w, h, 'stroke', 3);
      if (phaseOf(w) === GATHER || phaseOf(w) === STROKE) {
        const near = [...MIDDLES].sort((a, b) => Math.abs(a - q.u) - Math.abs(b - q.u))[0];
        stop(w, h, round === FEED - 1 ? MIDDLES[w.flags.po_only] : near, round === FEED - 1 ? 3 : 1.4);
        return void h.go(w, 3, {}, () => phaseOf(w) !== GATHER && phaseOf(w) !== STROKE);
      }
      stop(w, h, MIDDLES[1] - 2.8, 3);
      return void h.go(w, 4, {}, () => phaseOf(w) === GATHER);
    }
    learn(w, h, 'feed', 4);
    if (Math.abs(P().u - q.u) < 3.4 && P().lit > 0) return void h.go(w, 0.4);
    if (Math.abs(q.u - 23.6) > 1.2) return void sneak(w, h, 23.6, 2.6, 9, 'polish');
    if (q.size < 2) return h.callAll(w);
    h.face(w, 1);
    for (let n = 0; n < 4 && q.size > 1 && !busy(w); n++) {
      h.go(w, 0.06, { throw: true });
      h.go(w, 0.45 + 0.2 * h.rng());
    }
  },
  (w) => homeOf(w) >= 1,
);
export const PLAYERS = { flats, shells, crusts, hush, polish };
