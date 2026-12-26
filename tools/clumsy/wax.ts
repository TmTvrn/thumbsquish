/** Clumsy players for the second level. They have played the first one, so they know how to throw and call; nothing else. Each looks again and again where he stands and does what the picture suggests there, often a little wrong, late with all of it, and tries again. */
import type { World } from '../../src/core/world';
import { homeOf } from '../../src/journey/level/cup';
import * as roots from '../../src/journey/places/roots/level';
import * as drips from '../../src/journey/places/drips/level';
import * as gongs from '../../src/journey/places/gongs/level';
import * as gnaw from '../../src/journey/places/gnaw/level';
import * as comb from '../../src/journey/places/comb/level';
import * as boss from '../../src/journey/places/comb/boss';
import { ringLeft } from '../../src/journey/wax/leaf';
import { runs } from '../../src/journey/wax/run';
import { ridesIt, slowOf } from '../../src/journey/wax/slow';
import type { ClumsyHands } from './hands';

type Hands = ClumsyHands;
type Till = () => boolean;
const maybe = (h: Hands, p: number) => h.rng() < p;
/** So far beside the mark, either way. */
const slop = (h: Hands, k = 1) => (h.rng() * 2 - 1) * h.profile.aimErr * 0.5 * k;
/** A quarter of an hour of the first level is behind him: he throws and calls, and lets go of jump by mistake only half as often. */
const seen = new WeakSet<object>();
const practised = (h: Hands) => {
  h.skills.throw = h.skills.call = true;
  if (seen.has(h.profile)) return;
  seen.add(h.profile);
  h.profile.jumpErr *= 0.5;
};
/** (One step in between, always: time goes on whatever he thinks.) */
const playing = (w: World, h: Hands, id: string) => {
  h.tick(w);
  if (w.hero.mode === 'lost' || w.hero.mode === 'held') h.go(w, 6, {}, () => !['lost', 'held'].includes(w.hero.mode));
  practised(h);
  return w.hero.shell === id && !h.timedOut(w);
};
/** Walks to about u. (He stops where he meant to, more or less: nobody swings to and fro round a spot.) */
const walk = (w: World, h: Hands, u: number, secs = 6) => {
  const at = u + slop(h, 0.7),
    x = Math.sign(at - w.hero.u),
    left = () => (at - w.hero.u - w.hero.vx * h.profile.react * 0.9) * x;
  if (left() > 0.25) h.go(w, secs, { x }, () => left() < 0.1);
  h.go(w, h.profile.react + 0.1);
};
const lands = (w: World, h: Hands) => h.go(w, 6, {}, () => !!w.hero.on && w.hero.mode !== 'lost');
/** Waits as long as his patience goes, and a bit. */
const waits = (w: World, h: Hands, till: Till, times = 1.6) => h.go(w, h.profile.patience * times + 1, {}, till);
/** Presses and runs to u. He sees the end coming, so his lateness is mostly allowed for. */
const pull = (w: World, h: Hands, u: number, till: Till = () => false, secs = 6) => {
  const x = Math.sign(u - w.hero.u),
    at = u + slop(h),
    was = w.hero.y;
  h.go(
    w,
    secs,
    { x, squash: true },
    () => (w.hero.u + w.hero.vx * h.profile.react - at) * x > 0 || till() || w.hero.y < was - 2,
  );
};
/** Jumps, and steers for u; his thumb is late there too, but he sees himself coming down. */
const hop = (w: World, h: Hands, u: number, till: Till = () => false) => {
  const r = h.profile.react,
    at = u + slop(h, 0.6);
  h.go(w, 0.06);
  for (let k = 0; k < 2.6 * 120 && !(w.hero.on && k > 60 + h.delayTicks) && !till() && !h.timedOut(w); k++) {
    const d = at - w.hero.u - w.hero.vx * r * 0.85;
    h.tick(w, { x: Math.abs(d) > 0.15 ? Math.sign(d) : 0, jump: true });
  }
  h.go(w, r);
  lands(w, h);
  return !!w.hero.on;
};
/** Jumps off whatever he runs on, just before it ends or not quite, and holds on until he comes down. */
const fly = (w: World, h: Hands, at: number) => {
  for (
    let k = 0;
    k < 3.5 * 120 && !(w.hero.on && k > h.delayTicks + 40) && w.hero.mode !== 'lost' && !h.timedOut(w);
    k++
  ) {
    const d = at - w.hero.u - w.hero.vx * h.profile.react * 0.85;
    h.tick(w, { x: Math.abs(d) > 0.2 ? Math.sign(d) : 0, jump: true });
  }
  h.go(w, h.profile.react);
};
/** Runs off an edge that way and jumps near it (some press too early, some too late), over to `at`. */
const leap = (w: World, h: Hands, edge: number, at: number) => {
  const x = Math.sign(at - edge),
    off = edge - x * (0.15 + 0.7 * h.profile.aimErr * h.rng());
  h.go(w, 4, { x }, () => (w.hero.u + w.hero.vx * h.profile.react - off) * x > 0 || !w.hero.on);
  for (let k = 0; k < 3 * 120 && !(w.hero.on && k > 60 + h.delayTicks) && !h.timedOut(w); k++)
    h.tick(w, { x: (at - w.hero.u - w.hero.vx * h.profile.react * 0.85) * x > 0 ? x : 0, jump: true });
  h.go(w, h.profile.react);
};
/** A few pinches that way, until enough hang or lie there, or he thinks so. */
const toss = (w: World, h: Hands, x: 1 | -1, enough: Till, most = 8, y = 0) => {
  h.face(w, x);
  for (let n = 0; n < most && !enough() && w.hero.size > 1 && !h.timedOut(w); n++) {
    h.go(w, 0.06, { throw: true, y });
    h.go(w, 0.4 + 0.3 * h.rng());
  }
};
/** He has seen the wax and does not know what to do with it yet: jumps at the bank, throws, presses, and at last runs while he presses. */
const findsOut = (w: World, h: Hands) => {
  if (w.flags.knowsPull) return;
  h.go(w, 2, { x: 1 }, () => w.hero.u > 12);
  h.go(w, 1.2, { x: 1, jump: true });
  h.explore(w, 1 + h.profile.patience * 0.8);
  w.flags.knowsPull = 1;
};

export function playRoots(w: World, h: Hands): boolean {
  const he = w.hero,
    { BANK, GAP, FAR, TRUNK, SHELF, TOP, TUBE, JUMP1, JUMP2, LOW, END, CAP } = roots;
  while (playing(w, h, 'roots')) {
    const { u, y } = he;
    if (u < BANK.u && y < 2.6) {
      findsOut(w, h);
      walk(w, h, 1.4);
      pull(w, h, BANK.u + 0.9);
      h.go(w, 0.4, { x: 1 });
    } else if (u < GAP[0] && y > 2) {
      if (u > 18) walk(w, h, 16);
      pull(w, h, GAP[1], () => he.u + he.vx * h.profile.react > GAP[0] - 0.2 || !he.on);
      fly(w, h, GAP[1] + 2);
    } else if (u < GAP[1] + 3.6 && y < 1.7) {
      // down in the nook: a ridge out of it, back to the near side or over
      walk(w, h, GAP[0] + 0.5);
      pull(w, h, GAP[1] + 3, () => he.y > 1);
      hop(w, h, GAP[0] + 3);
      if (he.y < 1.7) {
        walk(w, h, GAP[1] + 3);
        pull(w, h, GAP[0] + 0.6);
        hop(w, h, GAP[0] - 0.6);
      }
    } else if (u < TRUNK && y < TOP - 0.5) {
      if (y < SHELF.y - 0.5) {
        walk(w, h, 37 + slop(h));
        pull(w, h, TRUNK - 0.7);
        pull(w, h, SHELF.u1 - 1);
        lands(w, h);
        if (he.y < SHELF.y - 0.5 && maybe(h, 0.6)) h.go(w, 1);
      } else {
        walk(w, h, 37.3);
        pull(w, h, TRUNK + 0.6);
        h.go(w, 1.6, { x: 1, jump: true }, () => he.on === 'rootstrunk');
        lands(w, h);
      }
    } else if (u < JUMP1[0] && y > TOP - 0.5) {
      h.go(w, 6, { x: 1 }, () => he.u > TUBE[0] - 1.2);
      if (maybe(h, 0.4)) h.go(w, 0.7, { x: 1 });
      if (maybe(h, 0.3)) h.go(w, 0.6, { x: 1, jump: true });
      pull(w, h, JUMP1[1], () => he.u + he.vx * h.profile.react > JUMP1[0] - 0.3 || !he.on);
      fly(w, h, JUMP1[1] + 2);
    } else if (u < JUMP2[0] && y > LOW - 0.5) {
      if (u > 79) walk(w, h, 76);
      pull(w, h, JUMP2[1], () => he.u + he.vx * h.profile.react > JUMP2[0] - 0.3 || !he.on);
      fly(w, h, JUMP2[1] + 2);
    } else if (u < END.u && y > LOW - 0.5) {
      if (u > 90.4) walk(w, h, 90);
      pull(w, h, 96.7, () => !he.on);
      // onto the amber cap, and over
      let up = false;
      for (let k = 0; k < 4 * 120 && !(he.on && k > 80) && !h.timedOut(w); k++) {
        up ||= he.vy > 9;
        const d = (up ? END.u + 1 : CAP.u) - he.u - he.vx * h.profile.react * 0.85;
        h.tick(w, { jump: true, x: Math.abs(d) > 0.2 ? Math.sign(d) : 0 });
      }
    } else if (y > END.y - 0.5) h.walkOut(w, undefined, 10);
    else h.go(w, 0.5, { x: 1 });
    void FAR;
  }
  return he.shell !== 'roots';
}

export function playDrips(w: World, h: Hands): boolean {
  const he = w.hero,
    { SHELF, FALLS, RIM, DROPS, BIG } = drips,
    dry = (k: number) => waits(w, h, () => runs(FALLS[k], w.t) === 0 && runs(FALLS[k], w.t - 0.5) !== 0),
    stands = (id: string) => (w.groups[id]?.dy ?? -60) > -0.05,
    /** from one end to the other, until what is up there looks near enough to jump to */
    climb = (a: number, b: number, goal: number, off = b) => {
      for (let k = 0; k < 6 && he.y < goal - 0.9 && !h.timedOut(w); k++) {
        const was = he.y;
        pull(w, h, k % 2 ? b : a);
        if (he.y < was - 1) return;
      }
      if (Math.abs(he.u - off) > 1.5) pull(w, h, off);
    },
    step = (id: string, from: number, to: number) => {
      const d = DROPS.find((q) => q.cold === id)!;
      if (Math.abs(from - d.u) < 1.9) from = d.u - Math.sign(d.u - from) * 2;
      walk(w, h, from);
      waits(w, h, () => stands(id), 2.4);
      if (maybe(h, 0.8)) h.go(w, h.profile.react);
      hop(w, h, d.u);
      if (he.on === id) hop(w, h, to);
    };
  while (playing(w, h, 'drips')) {
    const { u, y } = he;
    if (u > RIM.u1) {
      if (he.on === 'dripsbig' || y > 6) h.go(w, 6, {}, () => !he.on && he.y < 4);
      h.walkOut(w, undefined, 12);
    } else if (y < SHELF.first.y - 0.3) {
      if (u < -3 && maybe(h, 0.5))
        waits(w, h, () => !!w.things.find((t) => t.def.id === 'dripsd1')?.data.spent || he.u > 0, 0.5);
      if (u < 0) h.go(w, 4, { x: 1 }, () => he.u > 1.2);
      walk(w, h, 1.4);
      climb(8, 1.6, SHELF.first.y);
      if (he.y > 2.5) {
        if (maybe(h, 0.7)) dry(0);
        hop(w, h, -2.6);
      }
    } else if (y < SHELF.second.y - 0.3) {
      if (u > -1.8) h.go(w, 1.5, { x: -1 });
      else {
        walk(w, h, -8.6);
        climb(-2.4, -8.6, SHELF.second.y, -2.4);
        if (he.y > SHELF.first.y + 3) {
          if (maybe(h, 0.7)) dry(0);
          hop(w, h, 1.8);
        }
      }
    } else if (y < SHELF.third.y - 0.3) {
      if (u < 0.9) h.go(w, 1.5, { x: 1 });
      else {
        if (maybe(h, 0.6)) waits(w, h, () => w.things.find((t) => t.def.id === 'dripsd2')!.data.now?.landed < 0.4);
        {
          walk(w, h, 1.6);
          climb(8.3, 1.6, SHELF.third.y);
          if (he.y > SHELF.second.y + 2.5) hop(w, h, -0.8);
        }
      }
    } else if (y < SHELF.cold1.y - 0.3) step('dripsset1', -3, 2.2);
    else if (y < SHELF.cold2.y - 0.3) step('dripsset2', 2.4, 7);
    else if (y < SHELF.fifth.y - 0.3) step('dripsset3', 6.8, 4.6);
    else if (y < RIM.y - 0.3) {
      if (u > 5.6) h.go(w, 1.5, { x: -1 });
      walk(w, h, -8.6 + 8.6 * h.rng());
      for (let k = 0, dir = 1; k < 7 && he.y < RIM.y - 1.2 && !h.timedOut(w); k++, dir = -dir) {
        const was = he.y;
        pull(
          w,
          h,
          dir > 0 ? 8 : -8.4,
          () => runs(FALLS[1], w.t) === 1 && Math.abs(he.u + dir * 1.2 - FALLS[1].u) < 0.5,
        );
        if (Math.abs(he.u - FALLS[1].u) < 2 && runs(FALLS[1], w.t) === 1) {
          waits(w, h, () => runs(FALLS[1], w.t) === 0);
          pull(w, h, dir > 0 ? 8 : -8.4);
        }
        if (he.y < was - 1) break;
      }
      if (he.y > RIM.y - 1.6) {
        if (he.u < 5) pull(w, h, 8.6);
        hop(w, h, RIM.u0 + 1);
      }
    } else {
      h.go(w, 1, { x: 1 }, () => he.u > RIM.u0 + 0.8);
      h.go(w, 1.6, { x: 1, jump: maybe(h, 0.5) }, () => he.u > BIG.u - 0.5);
      lands(w, h);
    }
  }
  return he.shell !== 'drips';
}

export function playGongs(w: World, h: Hands): boolean {
  const he = w.hero,
    { B1, B2, B3, B4, LAST, NOOK } = gongs,
    sure = 1 + Math.floor(h.rng() * 3); // so many pinches he thinks enough at first; every failure teaches him one more
  let more = 0;
  while (playing(w, h, 'gongs')) {
    lands(w, h);
    const { u, y } = he;
    if (u < B1.u0 && y < B1.y - 0.3) {
      if (u < 4 || ringLeft(w, 'gongsa') < 1.5) {
        walk(w, h, -1.4);
        toss(w, h, 1, () => ringLeft(w, 'gongsa') > 1.5 + sure + more, 6);
      }
      walk(w, h, 4.9);
      hop(w, h, 6.7);
      if (he.y > 1) hop(w, h, 9.2);
      if (he.y < 1) more++;
    } else if (u < B2.u0 && y > 2) {
      if (he.size < 7) h.callAll(w);
      if (he.y < 2) continue;
      if (maybe(h, 0.15)) leap(w, h, B1.u1, 19.7);
      else {
        walk(w, h, 11);
        toss(w, h, 1, () => ringLeft(w, 'gongsb') > 3.4 + 1.5 * (sure + more - 1), 7);
        walk(w, h, 16.2);
        for (const at of [19.7, 23.3, 26.9, 31.4])
          if (he.y > 2 && Math.abs(he.u - at) < 5.5 && he.u < at - 1) hop(w, h, at);
        more++;
      }
    } else if (u > NOOK.u0 && u < NOOK.u1 && y < 2) {
      if (u < 25) h.go(w, 4, { x: 1 }, () => he.u > 25);
      if (ringLeft(w, 'gongsd') < 2.5) {
        h.callAll(w);
        walk(w, h, 30.2);
        toss(w, h, 1, () => ringLeft(w, 'gongsd') > 5, 4);
      }
      walk(w, h, 29.3);
      hop(w, h, 28);
      if (he.y > 1.5) hop(w, h, 31);
    } else if (u > B2.u1 && u < B3.u0 && y < B2.y - 0.3) hop(w, h, B2.u1 - 1);
    else if (u < B3.u0 && y > 2) {
      if (w.flags.gongsHangs) {
        if (he.size < 7) h.callAll(w);
        if (he.y < B2.y - 0.3) continue;
      } else {
        h.callAll(w);
        if (he.y < B2.y - 0.3) continue;
        walk(w, h, 33 + slop(h));
        toss(w, h, 1, () => gongs.dishLoad(w) >= gongs.NEED, 10);
        h.go(w, 1 + h.rng());
      }
      if (w.groups.gongsrope.dy > 2) {
        walk(w, h, 38.8);
        toss(w, h, 1, () => ringLeft(w, 'gongsc') > 3 + 1.5 * (sure + more), he.size - 3);
      }
      walk(w, h, 44);
      for (let n = 0; n < 9 && he.on && he.u > 42.5 && he.u < B3.u0 && he.mode !== 'held'; n++) {
        if (he.y < B2.y - 0.3) break;
        hop(w, h, he.y < 4 ? 46 : he.y < 5.5 ? 47.9 : he.y < 6.8 ? 46.5 : 50.8);
      }
      more++;
    } else if (u >= B3.u0 - 0.2 && u < B4.u0 && !gongs.greatAwake(w)) {
      if (u > B3.u1) {
        hop(w, h, B3.u1 - 1);
        continue;
      }
      if (he.size < 8) h.callAll(w);
      walk(w, h, 50.6);
      if (maybe(h, 0.85)) toss(w, h, 1, () => ringLeft(w, 'gongse') > 3 + 1.5 * (sure + more), 7);
      walk(w, h, 55);
      pull(w, h, 71, () => he.u + he.vx * h.profile.react > B3.u1 - 0.3 || !he.on);
      h.go(w, 1.6, { x: 1, jump: maybe(h, 0.5) }, () => !!he.on && he.u > B3.u1);
      more++;
    } else if (u > B4.u0 - 0.2 && y < LAST.y - 1) {
      if (gongs.greatAwake(w)) {
        walk(w, h, 77);
        h.go(w, 5, {}, () => he.mode === 'held');
        h.go(w, 5, {}, () => he.mode !== 'held' && !!he.on);
      } else {
        h.explore(w, 1.5);
        walk(w, h, B4.u0 + 0.5);
        hop(w, h, 68.1);
        if (he.y > 7.5) hop(w, h, B3.u1 - 1);
      }
    } else if (u < B3.u0 + 0.5) h.go(w, 0.6, { x: 1 });
    else if (y > LAST.y - 1) h.walkOut(w, undefined, 12);
    else h.go(w, 0.5, { x: 1, jump: true });
  }
  return he.shell !== 'gongs';
}

/** Onto its back, and there he stays: he corrects late, so he wanders about on it. */
const ride = (w: World, h: Hands, id: string, secs: number, till: Till, squash: Till = () => false, at = -0.3) => {
  let air = 0;
  for (let k = 0; k < secs * 120 && !till() && !h.timedOut(w) && w.hero.mode !== 'lost'; k++) {
    const he = w.hero,
      b = slowOf(w, id),
      d = b.u + b.dir * at - he.u - (he.vx - (b.s === 'go' ? 0 : 0)) * h.profile.react * 0.7,
      far = Math.abs(d) > (ridesIt(w, id) ? 0.6 + 0.6 * h.profile.aimErr : 0.3);
    air = air > 0 ? air - 1 : he.on && !ridesIt(w, id) && Math.abs(d) < 3.4 ? 60 : 0;
    h.tick(w, { x: far ? Math.sign(d) : 0, jump: air > 20, squash: squash() });
  }
  return till();
};
export function playGnaw(w: World, h: Hands): boolean {
  const he = w.hero,
    id = gnaw.ID,
    { LEG, EDGE, Y, PIT, SHAFT, LAST } = gnaw,
    leg = () => gnaw.legOf(w),
    low = () => [23.2, 31].some((u, k) => he.u > u - 1.8 && he.u < u + (k ? 2.8 : 1.4) && he.y > 0.9);
  let looked = 0;
  while (playing(w, h, 'gnaw')) {
    const now = leg(),
      b = slowOf(w, id);
    if (now === LEG.asleep) {
      if (maybe(h, 0.3)) toss(w, h, 1, () => false, 1);
      h.go(w, 2.5, { x: 1, jump: maybe(h, 0.3) || he.u > 0 });
    } else if (now === LEG.first && he.y > 2.3 && he.u > 4 && he.u < 9) walk(w, h, 3.4);
    else if (now === LEG.first) ride(w, h, id, 4, () => leg() !== now);
    else if (now === LEG.over) {
      const f = w.things.find((t) => t.def.id === 'gnawf1')!;
      ride(
        w,
        h,
        id,
        3,
        () => leg() !== now,
        low,
        he.u > 24.6 && he.u < 27.8 && (f.data.run as number) > 0 ? -1.7 : -0.3,
      );
      if (he.u > PIT[1] && he.y < 1) h.go(w, 1.5);
    } else if (now === LEG.second) ride(w, h, id, 4, () => leg() !== now);
    else if (now === LEG.knot) {
      ride(w, h, id, 3, () => ridesIt(w, id));
      const to = w.flags.gnawTo ?? 0;
      if (to === 0 && looked < 2) {
        // he waits for something to happen, looks round, and then tries what he has
        looked++;
        h.go(w, h.profile.patience * 0.8);
      } else if (to === 0) toss(w, h, 1, () => false, 1, maybe(h, 0.6) ? 1 : maybe(h, 0.5) ? 0 : -1);
      ride(w, h, id, 5, () => leg() !== now);
      if (he.y > Y.over - 0.2 && he.u > SHAFT.u0) h.go(w, 0.8, { x: -1 });
    } else if (now === LEG.back && he.y < Y.over - 1) h.go(w, 0.5);
    else if (now === LEG.back) ride(w, h, id, 4, () => leg() !== now);
    else if (now === LEG.wax) {
      if (he.y < Y.over - 1) h.go(w, 1);
      else if (he.y < Y.bank - 0.3) {
        walk(w, h, 35.4);
        pull(w, h, EDGE - 1.4);
        h.go(w, 0.6, { x: -1 });
      } else {
        walk(w, h, 16.2);
        h.go(w, 4, {}, () => leg() !== now);
      }
    } else if (now === LEG.bank) ride(w, h, id, 4, () => leg() !== now);
    else if (now === LEG.last) {
      // (on the side of it that is away from the fall)
      const dry = () => 0.7 * b.dir;
      ride(w, h, id, 3, () => ridesIt(w, id), undefined, dry());
      const k = w.flags.gnawAt ?? 0;
      if (k === 0 || k === 2) {
        // to the side that looks open; some try the other one first
        if (b.s !== 'chew') toss(w, h, (k === 0) === maybe(h, 0.75) ? -1 : 1, () => false, 1);
        ride(w, h, id, 4, () => (w.flags.gnawAt ?? 0) !== k, undefined, dry());
      } else ride(w, h, id, 4, () => (w.flags.gnawAt ?? 0) !== k || he.y > Y.top - 0.5, undefined, dry());
      if (he.y > Y.top) h.go(w, 1.5, { x: 1 });
    } else h.walkOut(w, undefined, 10);
    void LAST;
  }
  return he.shell !== 'gnaw';
}

export function playComb(w: World, h: Hands): boolean {
  const he = w.hero,
    { BANK, RIM, RUNWAY, CUP, HALL } = comb;
  let learnt = 0;
  while (playing(w, h, 'comb') && homeOf(w) < 1) {
    const { u, y } = he;
    if (he.act === 'home') h.go(w, 2, {}, () => homeOf(w) >= 1);
    else if (u < BANK.u0 && y < BANK.y - 0.3) {
      if (u > RUNWAY || y < -0.5) {
        // on a shell, or on the way down
        lands(w, h);
        if (he.u < RUNWAY + 0.1 && he.y > -0.5) {
          walk(w, h, 5.6);
          continue;
        }
        if (he.y > 0.5) hop(w, h, he.u < 15 ? 17 : 21.4);
        else if (he.y < -0.5) {
          walk(w, h, RUNWAY + 2.6);
          hop(w, h, RUNWAY - 1.6);
        }
        continue;
      }
      if (he.size < 7) h.callAll(w);
      if (maybe(h, 0.7)) {
        walk(w, h, 5.6);
        if (he.y < -0.5 || he.u < 3) continue;
        toss(w, h, 1, () => ringLeft(w, 'combleaf') > 4 + learnt, 5);
      }
      walk(w, h, 0.8);
      if (he.y < -0.5) continue;
      pull(w, h, 12, () => he.u + he.vx * h.profile.react > RUNWAY - 0.4 || !he.on);
      // (nobody lets go of the way he flies before he sees himself come down)
      const jumps = maybe(h, 0.5);
      for (let k = 0; k < 300 && !(he.on && he.u > RUNWAY) && he.y > -1 && !h.timedOut(w); k++)
        h.tick(w, { x: he.u + he.vx * h.profile.react * 0.4 < 12.8 ? 1 : 0, jump: jumps });
      lands(w, h);
      learnt++;
    } else if (u < RIM.u0 && y < RIM.y - 0.3) {
      walk(w, h, 24.4); // clear of where it falls
      waits(w, h, () => (w.groups.combstep?.dy ?? -60) > -0.05, 2.4);
      walk(w, h, 25.4, 1);
      hop(w, h, 26.8);
      if (he.on === 'combstep') {
        if (maybe(h, 0.7)) waits(w, h, () => runs(comb.FALLS[0], w.t) === 0);
        hop(w, h, 30.4);
      }
    } else if (u < HALL.u0) h.go(w, 2, { x: 1 }, () => he.u > 36);
    else if (!boss.isTucked(w)) fight(w, h);
    else if (u < 73) {
      h.go(w, h.profile.patience * 0.7);
      h.go(w, 5, { x: 1 }, () => he.u > 73);
    } else if (y < 3) hop(w, h, 75);
    else if (y < 4) hop(w, h, 77.4);
    else if (y < CUP.y - 0.2) hop(w, h, 79.8);
    else {
      h.go(w, 4, { x: Math.sign(CUP.u - he.u) }, () => he.act === 'home' || Math.abs(he.u - CUP.u) < 0.3);
      h.go(w, 2, {}, () => he.act === 'home');
    }
  }
  return homeOf(w) >= 1;
}
/** One try at a coat. He knows by now what a leaf does, what clay does to it, and what wax does; which side he comes from he chooses anew each time. */
function fight(w: World, h: Hands) {
  const he = w.hero,
    r = boss.roundOf(w),
    b = boss.slow(w),
    at = boss.HALL.at,
    /** from the left or from the right */ s = he.u < at ? 1 : -1,
    ring = () => ringLeft(w, s > 0 ? 'combleafl' : 'combleafr');
  if (ridesIt(w, boss.DEN.id) && maybe(h, 0.7)) hop(w, h, he.u - 4 * s);
  if (he.size < 5) h.callAll(w);
  // clay under the leaf, more or less; now and then he forgets
  if (maybe(h, 0.85)) {
    walk(w, h, at - s * (3.6 + slop(h)), 5);
    toss(w, h, s as 1 | -1, () => false, 2 + Math.floor(h.rng() * 3));
  }
  const start = r === 2 ? (s > 0 ? 36.6 : 69.4) : s > 0 ? 37 : 69;
  walk(w, h, start, 6);
  waits(w, h, () => Math.abs(b.u - at) < 2.6 && b.s !== 'go', 3);
  if (r === 2) {
    if (maybe(h, 0.5)) h.go(w, 1.4, { x: -s, jump: true }, () => ring() > 0);
    else toss(w, h, -s as 1 | -1, () => ring() > 6, 5);
  }
  if (r > 0 && maybe(h, 0.7)) waits(w, h, () => runs(boss.FALLS[s > 0 ? 0 : 1], w.t) === 0);
  if (r < 2) {
    pull(w, h, at - s * 1);
    h.go(w, 0.8, { x: s, jump: true }, () => boss.waxAt(w).now > 0);
  } else {
    pull(w, h, at - s * 5.9);
    hop(w, h, at - s * 4.3);
    if (he.y > 5) hop(w, h, at - s * 2.1);
    if (he.y > 6) h.go(w, 0.9, { x: s * 0.6, jump: true }, () => boss.waxAt(w).now > 0);
  }
  h.go(w, 2, { x: -s }, () => !!he.on);
  h.go(w, 1.5);
}

export const PLAYERS: Record<string, (w: World, h: Hands) => boolean> = {
  roots: playRoots,
  drips: playDrips,
  gongs: playGongs,
  gnaw: playGnaw,
  comb: playComb,
};
