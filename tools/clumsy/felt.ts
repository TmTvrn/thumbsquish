/** Clumsy players for Felt Country. They do not know the level: each looks again and again where he stands, tries what the picture suggests, sometimes the wrong thing first, and is late with all of it. */
import type { World } from '../../src/core/world';
import { fluffOf, isRound } from '../../src/rules/hero/fluff';
import { breathOf, dewOf, type Gust } from '../../src/journey/felt/rules';
import { burrOf, type Burr } from '../../src/journey/felt/burrs';
import * as tufts from '../../src/journey/places/tufts/level';
import * as gusts from '../../src/journey/places/gusts/level';
import * as threads from '../../src/journey/places/threads/level';
import * as burrs from '../../src/journey/places/burrs/level';
import * as boss from '../../src/journey/places/nest/boss';
import { homeOf } from '../../src/journey/level/cup';
import type { ClumsyHands } from './hands';

type Hands = ClumsyHands;
type Till = () => boolean;
/** By chance, so often. */
const maybe = (h: Hands, p: number) => h.rng() < p;
const slop = (h: Hands) => (h.rng() * 2 - 1) * h.profile.aimErr * 0.6;

/** Walks to about there: he sees himself coming and lets go in time, more or less. */
const walk = (w: World, h: Hands, u: number, secs = 6) => {
  const at = u + slop(h);
  for (let k = 0; k < secs * 120 && !h.timedOut(w); k++) {
    const d = at - w.hero.u - w.hero.vx * h.profile.react;
    if (Math.abs(d) < 0.25 && Math.abs(w.hero.vx) < 0.3) return;
    h.tick(w, { x: Math.abs(d) < 0.2 ? 0 : Math.sign(d) });
  }
};
/** Through the wool and back: most go on as soon as something sticks to them, a few make sure. */
const stuff = (w: World, h: Hands, u: number, sure = true) => {
  const s = Math.sign(u - w.hero.u) || 1;
  for (let n = 0; n < (sure ? 4 : 1) && !(fluffOf(w) >= (sure ? 0.95 : 0.5)); n++)
    walk(w, h, u + s * (n % 2 ? -1 : 1) * 1.1, 4);
};
/** To the edge at u and off it, jump held, until he is over `at`. */
const leap = (w: World, h: Hands, u: number, at: number, secs = 14) => {
  const x = Math.sign(at - u) as 1 | -1,
    off = u - x * (0.25 + 0.5 * h.profile.aimErr * h.rng());
  if ((w.hero.u - u) * x > -0.8) walk(w, h, u - x * 1.6, 3);
  h.go(w, 5, { x }, () => (w.hero.u + w.hero.vx * h.profile.react - off) * x > 0);
  h.go(w, h.profile.react + 0.2, { x, jump: true });
  h.go(
    w,
    secs,
    { x, jump: true },
    () => (at - w.hero.u - w.hero.vx * h.profile.react * 0.8) * x < 0.4 || (!!w.hero.on && w.hero.vy <= 0),
  );
  h.go(w, 5, {}, () => !!w.hero.on);
  h.go(w, h.profile.react);
};
/** Up a step beside him: he runs against it, and jumps when he sees that he is there. */
const hop = (w: World, h: Hands, x: 1 | -1, secs = 0.8) => {
  h.go(w, 3, { x }, () => Math.abs(w.hero.vx) > 1);
  h.go(w, 6, { x }, () => Math.abs(w.hero.vx) < 0.5);
  h.go(w, secs, { x, jump: true });
  h.go(w, h.profile.react, {});
  h.go(w, 2, {}, () => !!w.hero.on);
};
/** Onto a cushion at u, jump held, then over to `at`. */
const bounce = (w: World, h: Hands, u: number, at: number, till: Till = () => false, tries = 2) => {
  const he = w.hero,
    /** (He sees himself coming: he lets go for where he will be.) */
    to = (v: number) => {
      const d = v - he.u - he.vx * h.profile.react * 0.8;
      return Math.abs(d) > 0.2 + 0.5 * h.profile.aimErr ? Math.sign(d) : 0;
    };
  for (let n = 0; n < tries && !till() && !h.timedOut(w); n++) {
    if (he.on && Math.abs(he.u - u) < 1.4) walk(w, h, u - (Math.sign(at - u) || 1) * 1.8, 3);
    h.go(w, h.profile.react + 0.12, { x: to(u), jump: true });
    let up = false,
      was = 0;
    for (let k = 0; k < 9 * 120 && !(he.on && k > 30) && !till() && !h.timedOut(w); k++) {
      if (was <= 0 && he.vy > 5) up = true;
      was = he.vy;
      h.tick(w, { jump: true, x: up ? to(at) : to(u) });
    }
  }
};
/** Waits for something as long as his patience goes, and then a little. */
const waits = (w: World, h: Hands, till: Till, times = 1.5) => h.go(w, h.profile.patience * times, {}, till);
/** Throws pinches away behind him or ahead, until so many are left. */
const throwOff = (w: World, h: Hands, left: number, dir: 1 | -1) => {
  h.face(w, dir);
  for (let n = 0; n < 14 && w.hero.size > left && !h.timedOut(w); n++) {
    if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience, 3), 'throw');
    h.go(w, 0.07, { throw: true });
    h.go(w, 0.35 + 0.3 * h.rng());
  }
};
/** Held by a hook: he wriggles, some press flat. */
const wriggle = (w: World, h: Hands) => {
  for (let n = 0; n < 9 && w.hero.mode === 'held' && w.hero.act !== 'home' && !h.timedOut(w); n++)
    if (maybe(h, 0.3)) h.go(w, 0.2, { squash: true });
    else h.go(w, 0.2, { x: n % 2 ? 1 : -1, jump: n % 2 === 0 });
};
/** Runs for u; jumps at what stands in his way; caught, he wriggles. */
const run = (w: World, h: Hands, u: number, secs = 8, till: Till = () => false) => {
  let still = 0,
    last = w.hero.u;
  for (let k = 0; k < secs * 120 && !till() && Math.abs(w.hero.u - u) > 0.3 && !h.timedOut(w); k++) {
    if (w.hero.mode === 'held') wriggle(w, h);
    still = Math.abs(w.hero.u - last) < 0.002 ? still + 1 : 0;
    last = w.hero.u;
    h.tick(w, { x: Math.sign(u - w.hero.u), jump: still > 50 });
    if (still > 90) still = 0;
  }
};
const over = (g: Gust, w: World, h: Hands) =>
  waits(w, h, () => breathOf(g, w.t).power > 0.4 && breathOf(g, w.t - 0.7).power < 0.4, 2);
/** (A step in between, always: time goes on whatever he thinks.) */
const playing = (w: World, h: Hands, id: string) => {
  h.tick(w);
  h.go(w, 1.2, {}, () => !!w.hero.on || w.hero.mode === 'held');
  return w.hero.shell === id && !h.timedOut(w);
};

export function playTufts(w: World, h: Hands): boolean {
  const he = w.hero,
    { VALLEY, UNDER, LOW, TOP, FAR } = tufts,
    dry = (id: string) => {
      const d = tufts.DEWS.find((q) => q.id === id)!;
      return waits(w, h, () => dewOf(d, w.t).swell > 0 && dewOf(d, w.t).swell < 0.25);
    };
  while (playing(w, h, 'tufts')) {
    const { u, y } = he;
    if (u < 6.5) {
      if (maybe(h, 0.6)) leap(w, h, 6.5, 11);
      else run(w, h, 8);
    } else if (u < 18.1 && y > -1.5) {
      if (maybe(h, 0.75)) stuff(w, h, 14, maybe(h, 0.6));
      leap(w, h, 18, 24);
    } else if (u < 22.5 && y < -1.2) {
      // down in the first pit
      hop(w, h, -1);
      hop(w, h, -1);
    } else if (u < 27) {
      if (maybe(h, 0.8)) stuff(w, h, 24.9, maybe(h, 0.7));
      run(w, h, 34.5, 7, () => he.y < -2);
    } else if (u < 33 && y < -1.5) {
      stuff(w, h, 30.8);
      hop(w, h, -1);
      hop(w, h, -1);
    } else if (y > -1.5 && u < 44.5) {
      run(w, h, 43.5, 5, () => he.y < -2);
      if (he.y > -1.5) {
        h.go(w, 0.8 + h.rng());
        if (maybe(h, 0.4)) h.explore(w, 1.2);
        if (!isRound(w)) run(w, h, 34.6, 5);
        else h.go(w, 1, { squash: true }, () => he.y < -2);
      }
    } else if (u < 49) run(w, h, 50);
    else if (u < 52.7 && y > UNDER - 0.5) {
      stuff(w, h, 50.8);
      run(w, h, 54, 3);
      dry('tu_dew1');
      run(w, h, 56, 3);
    } else if (u < 57.2 && y > UNDER - 0.5) {
      dry('tu_dew2');
      leap(w, h, 57, 59.6);
    } else if (u < 63.8 && y > UNDER + 0.6) {
      if (u < 62.3) dry('tu_dew2');
      leap(w, h, 63.4, 66);
    } else if (u < 69.4 && y > UNDER + 1.6) {
      dry('tu_dew3');
      run(w, h, 71, 4);
    } else if (u < 69.4) {
      // the low road: on, and up again at its end
      if (he.on === 'tu_net6') bounce(w, h, 67.2, 65, () => he.on === 'tu_net7', 1);
      else if (he.on === 'tu_net7') hop(w, h, 1);
      else {
        if (!isRound(w)) stuff(w, h, 61.4, maybe(h, 0.6));
        bounce(w, h, 65.4, 68, () => he.y > LOW + 3 && !!he.on);
      }
    } else if (u < 84 && !(u > 77 && y > 0.6) && y < 3.4) bounce(w, h, 75.6, 79, () => he.y > 0.9 && !!he.on);
    else if (u < 84 && y < 3.4 && u > 77) bounce(w, h, 81.6, 76.4, () => he.y > 3.6 && !!he.on);
    else if (u < 80 && y > 3 && y < 6.3) bounce(w, h, 72.4, 79, () => he.y > 6.5 && !!he.on);
    else if (u < TOP.u + 0.1 && y > 6) {
      if (maybe(h, 0.8)) stuff(w, h, 81.2, maybe(h, 0.7));
      leap(w, h, TOP.u, FAR.u + 3, 22);
    } else if (u < FAR.u && y < FAR.y - 0.3) {
      run(w, h, 104.3, 20);
      h.go(w, 0.7, { x: 1, jump: true });
    } else h.walkOut(w, undefined, 10);
    (void VALLEY, LOW);
  }
  return he.shell !== 'tufts';
}

export function playGusts(w: World, h: Hands): boolean {
  const he = w.hero,
    { GUSTS, T1, T2, T3, NOSE, BED } = gusts,
    rise = (g: Gust, high: number, at: number) => {
      walk(w, h, (g.u0 + g.u1) / 2, 4);
      over(g, w, h);
      h.go(w, 5, { jump: true }, () => he.y > high || (he.vy < -0.3 && he.y > 1 && maybe(h, 0.02)));
      h.go(w, 8, { x: Math.sign(at - he.u), jump: true }, () => Math.abs(he.u - at) < 0.6 || !!he.on);
      h.go(w, 2, {}, () => !!he.on);
    };
  while (playing(w, h, 'gusts')) {
    const { u, y } = he;
    if (u < 3.4 && y > -1) {
      if (!isRound(w) && maybe(h, 0.8)) stuff(w, h, -2.6, maybe(h, 0.6));
      walk(w, h, 0.5, 4);
      if (maybe(h, 0.7)) over(GUSTS.behind, w, h);
      leap(w, h, 3.3, 12.6);
    } else if (u < 11.3) {
      stuff(w, h, 8.6, maybe(h, 0.6));
      hop(w, h, -1);
      hop(w, h, -1);
    } else if (u < 29.4) {
      // into the wind: he pushes, and finds out what helps
      run(w, h, 30, 6);
      if (he.u < 29 && fluffOf(w) > 0.1 && maybe(h, 0.5)) h.go(w, 0.6, { squash: true });
      if (he.u > 18 && he.u < 21 && maybe(h, 0.5)) h.go(w, 0.8, { x: 1, jump: true });
    } else if (u < 39 && y < T1 - 0.2) {
      if (!isRound(w)) stuff(w, h, 32);
      if (he.size > 8 && maybe(h, 0.6)) throwOff(w, h, 4 + Math.floor(4 * h.rng()), maybe(h, 0.5) ? 1 : -1);
      rise(GUSTS.up, 6.4, 41);
    } else if (u < 46.5 && y > T1 - 0.3) {
      if (he.size < 12) h.callAll(w);
      if (!isRound(w)) stuff(w, h, 43.6, maybe(h, 0.8));
      walk(w, h, 44.6, 4);
      if (maybe(h, 0.8)) over(GUSTS.one, w, h);
      leap(w, h, 46, 52.8);
    } else if (he.on === 'gu_net1') {
      if (maybe(h, 0.8)) over(GUSTS.two, w, h);
      leap(w, h, 54.2, 62);
    } else if (u < 73.2 && y > T2 - 0.4 && y < T3 - 0.4) {
      if (!isRound(w)) stuff(w, h, 65.4);
      if (he.size > 8 && maybe(h, 0.6)) throwOff(w, h, 4 + Math.floor(3 * h.rng()), maybe(h, 0.5) ? 1 : -1);
      rise(GUSTS.chimney, 13.6, 75);
    } else if (u < NOSE.u1 + 0.6 && y > T3 - 0.4) {
      if (he.size < 12) h.callAll(w);
      if (!isRound(w) && maybe(h, 0.8)) stuff(w, h, 77.4);
      run(w, h, 85.5, 6);
      waits(w, h, () => !he.on);
      h.go(w, 14, { x: 1, jump: true }, () => !!he.on || he.shell !== 'gusts');
    } else if (y > BED.y - 0.4) h.walkOut(w, undefined, 12);
    else h.go(w, 0.3);
  }
  return he.shell !== 'gusts';
}

export function playThreads(w: World, h: Hands): boolean {
  const he = w.hero,
    { PULLS, Y1, Y2, HALL, END } = threads,
    /** Runs, and jumps at every edge he sees. */
    dashOn = (gaps: number[], till: number, stop: Till) => {
      let next = 0;
      while (he.u < till && !stop() && !h.timedOut(w)) {
        while (next < gaps.length && he.u > gaps[next] + 0.4) next++;
        const near = he.u + he.vx * h.profile.react > (gaps[next] ?? 1e9) - 0.35 - 0.25 * h.profile.aimErr;
        h.tick(w, {
          x: 1,
          jump: (near && he.u < (gaps[next] ?? 0) + 0.4) || (!he.on && he.vy > 0) || (isRound(w) && !he.on),
        });
      }
    };
  while (playing(w, h, 'threads')) {
    const { u, y } = he;
    if (u < 24 && y > -0.4 && he.on !== 'th_step2') dashOn([7, 13, 18], 25, () => he.y < -0.8 || he.mode === 'lost');
    else if (u < 24.2 && y < 0.9) {
      if (u < 18.5) run(w, h, 18.6, 6);
      h.go(w, 0.8, { x: 1, jump: true });
      h.go(w, 0.4 + h.rng() * 0.3, { x: 1 });
    } else if (u < 45.6 && y > Y1 - 0.5 && y < Y2 - 1) {
      const p = PULLS[0];
      if (threads.loadOf(w, p) < p.need) {
        walk(w, h, p.loop[0] - 1.5 - 2 * h.rng(), 5);
        h.face(w, 1);
        for (let n = 0; n < 9 && threads.loadOf(w, p) < p.need && he.size > 1 && !h.timedOut(w); n++) {
          if (!h.skills.throw) h.explore(w, 2, 'throw');
          h.go(w, 0.07, { throw: true });
          h.go(w, 0.7 + 0.3 * h.rng());
          if (maybe(h, 0.1)) break;
        }
      }
      h.go(w, 0.9 + h.rng());
      // (he sees that it hangs too high still: most think again)
      if (threads.loadOf(w, p) < p.need && maybe(h, 0.8)) {
        h.callAll(w);
        continue;
      }
      run(w, h, 46.6, 6);
      if (he.u > 45.8) h.callAll(w);
    } else if (u < 58.4 && y < Y2 - 0.4) {
      const p = PULLS[1],
        on = he.on === `${p.id}leaf`;
      if (!on && threads.loadOf(w, p) < p.need) {
        walk(w, h, p.loop[0] - 1.5 - 2 * h.rng(), 5);
        h.face(w, 1);
        for (let n = 0; n < 11 && threads.loadOf(w, p) < p.need && he.size > 1 && !h.timedOut(w); n++) {
          h.go(w, 0.07, { throw: true });
          h.go(w, 0.7 + 0.3 * h.rng());
        }
      }
      if (!on) {
        h.go(w, 1.2);
        run(w, h, 57, 4);
      }
      h.go(w, 0.4);
      h.callAll(w);
      h.go(w, 2, {}, () => he.y > Y2 - 0.2);
    } else if (u < 63 && y > Y2 - 0.4) run(w, h, 69, 5);
    else if (u < 71 && y > HALL + 0.5) {
      run(w, h, 69.4, 2);
      waits(w, h, () => he.y < HALL + 0.5, 1);
      if (he.y > HALL + 0.5) h.explore(w, 1.2);
    } else if (u < 80 && y > HALL - 0.5) {
      if (maybe(h, 0.8)) stuff(w, h, 77, maybe(h, 0.6));
      dashOn([88, 97.4, 103.8, 109.6, 119], END.u - 2, () => he.mode === 'lost');
    } else if (u >= 80 && u < END.u - 3)
      dashOn([88, 97.4, 103.8, 109.6, 119], END.u - 2, () => he.mode === 'lost' || he.u < 80);
    else if (he.size < 12 && maybe(h, 0.4)) h.callAll(w);
    else h.walkOut(w, undefined, 10);
  }
  return he.shell !== 'threads';
}

const phaseOf = (w: World, b: Burr) => burrOf(w, b).phase;
export function playBurrs(w: World, h: Hands): boolean {
  const he = w.hero,
    { BURRS, HIGH, PIT, FAR, STONE } = burrs,
    b = BURRS.knot;
  while (playing(w, h, 'burrs')) {
    const { u, y } = he;
    if (he.mode === 'held') wriggle(w, h);
    else if (u < 36 && y > PIT + 0.7) {
      // from roof to roof; the careful ones wait under them
      const next = [15, 20.6, 27.8, 34.4, 37].find((q) => q > he.u + 0.4) ?? 37;
      run(w, h, next, 6);
      if (maybe(h, 0.6)) h.go(w, h.profile.patience * 0.4 * h.rng() + 0.3);
    } else if (y < HIGH - 0.6 && u < 46) {
      // in the shaft: he tries to jump out, runs about, and is had
      if (maybe(h, 0.4)) h.explore(w, 1.5);
      run(w, h, 42 + slop(h), 3);
      for (let n = 0; n < 4 && he.mode === 'held' && maybe(h, 0.5); n++) h.go(w, 0.4);
      if (he.mode === 'held' && maybe(h, 0.35)) wriggle(w, h);
      h.go(w, 4, {}, () => he.mode !== 'held');
      h.go(w, 1.5, { x: 1 }, () => !!he.on);
    } else if (u < 55.2) {
      if (burrs.isTied(w, BURRS.near)) run(w, h, 64.5, 6);
      else {
        walk(w, h, 53.6, 5);
        if (maybe(h, 0.35)) {
          // some just jump
          leap(w, h, 55, STONE.u);
          continue;
        }
        h.face(w, 1);
        throwOff(w, h, he.size - 1, 1);
        waits(w, h, () => burrs.isTied(w, BURRS.near), 1);
      }
    } else if (u < 63.4) {
      if (burrs.isTied(w, BURRS.near)) run(w, h, 64.5, 5);
      else leap(w, h, STONE.u + STONE.r, 64.6);
    } else if (u < 80.6) {
      if (he.size < 11) h.callAll(w);
      if (w.flags.bu_open) {
        run(w, h, 82, 8);
        continue;
      }
      if (maybe(h, 0.25)) run(w, h, 80, 5); // what is that wall?
      if (!isRound(w)) stuff(w, h, 68.6);
      walk(w, h, 70, 3);
      waits(w, h, () => phaseOf(w, b) === 'snag' || he.mode === 'held', 2);
      if (phaseOf(w, b) !== 'snag') continue;
      run(w, h, 79.4, 5);
      bounce(w, h, 77.2, 69.4, () => phaseOf(w, b) !== 'snag', 3);
    } else if (u < 86.2 && y > HIGH - 0.5) {
      if (he.size < 11 && maybe(h, 0.5)) h.callAll(w);
      if (maybe(h, 0.85)) stuff(w, h, 84.2, maybe(h, 0.7));
      walk(w, h, 84.4, 3);
      if (maybe(h, 0.6)) over(burrs.GUSTS.last, w, h);
      leap(w, h, 86, FAR.u + 2);
    } else h.walkOut(w, undefined, 10);
  }
  return he.shell !== 'burrs';
}

export function playNest(w: World, h: Hands): boolean {
  const he = w.hero,
    { BIG, C, LOOP } = boss,
    has = () => phaseOf(w, BIG);
  /** Does he know yet what its thread is for? He finds out once he has run under it with it in his coat. */
  let knows = 0;
  while (homeOf(w) < 1 && playing(w, h, 'nest')) {
    const { u, y } = he;
    if (he.act === 'home') h.go(w, 0.5);
    else if (he.mode === 'held') wriggle(w, h);
    else if (u < -1 && y > 7) {
      if (maybe(h, 0.7)) stuff(w, h, -4.2, false);
      leap(w, h, -1, 4);
    } else if (u < 15) run(w, h, 15.4, 6);
    else if (boss.isWon(w)) run(w, h, C.u, 6);
    else if (boss.isBound(w)) {
      if (he.y < -1) run(w, h, 30, 4);
      else if (Math.abs(he.u - LOOP.u) < 0.7) h.go(w, 2);
      else run(w, h, LOOP.u, 5);
    } else if (y < -1) {
      walk(w, h, 24.5, 3);
      for (let n = 0; n < 5 && he.y < -0.2 && !h.timedOut(w); n++) h.go(w, 0.8, { x: -1, jump: n % 2 === 0 });
    } else {
      const s = u < C.u ? -1 : 1;
      if (!isRound(w)) stuff(w, h, s < 0 ? 15.4 : 36.7);
      waits(w, h, () => has() === 'snag' || he.mode === 'held', 1.3);
      if (has() !== 'snag') {
        // somewhere else, then
        run(w, h, C.u + s * (9.5 + 2 * h.rng()), 3);
        continue;
      }
      if (knows < 1 && maybe(h, 0.4)) h.explore(w, 2);
      if (w.flags.ne_heaves) waits(w, h, () => boss.heaveOf(w) > 0 && boss.heaveOf(w, w.flags.ne_heaves + 1) > 0.2, 1);
      const on = () => has() !== 'snag',
        /** Over it, if he is high enough and sees how. */
        overIt = () => h.go(w, 5, { x: s, jump: true }, () => on() || !!he.on);
      if (w.flags.ne_wind) {
        walk(w, h, C.u - s * 7, 5);
        over(boss.BREATH[s < 0 ? 1 : 0], w, h);
        h.go(w, 3.6, { jump: true }, () => he.y > 6.6 + h.rng() || on());
        overIt();
        continue;
      }
      walk(w, h, C.u - s * 9.8, 5);
      knows += 0.5;
      if (on()) continue;
      const [low, high] = boss.CUSHIONS;
      bounce(
        w,
        h,
        C.u - s * low,
        C.u - s * high,
        () => on() || (he.y > 2.7 && !!he.on) || (he.vy > 4 && he.y > 3.2),
        3,
      );
      if (he.y > 2.5 && !on()) {
        if (!he.on) h.go(w, 0.3, { jump: true });
        else {
          if (w.flags.ne_heaves)
            waits(w, h, () => boss.heaveOf(w) < 0.3 && boss.heaveOf(w, w.flags.ne_heaves + 1) < 0, 1);
          bounce(w, h, C.u - s * high, C.u - s * high, () => on() || (he.vy > 4 && he.y > 3.2), 2);
        }
        overIt();
      }
    }
  }
  return homeOf(w) >= 1;
}
export const PLAYERS: Record<string, (w: World, h: Hands) => boolean> = {
  tufts: playTufts,
  gusts: playGusts,
  threads: playThreads,
  burrs: playBurrs,
  nest: playNest,
};
