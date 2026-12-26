/** Clumsy players for all the places: spoiled versions of tests/players/*.ts with exploration and retries. */
import type { World } from '../../src/core/world';
import { PANT, beastOf } from '../../src/journey/beast/rules';
import * as rope from '../../src/journey/places/rope/level';
import * as peep from '../../src/journey/places/peep/level';
import * as steps from '../../src/journey/places/steps/level';
import * as feet from '../../src/journey/places/feet/level';
import { ROCKS } from '../../src/journey/places/chase/level';
import { isWatched } from '../../src/journey/places/cave/level';
import { CAPS, PORE, phase, breath } from '../../src/journey/places/climb/level';
import { CAP, DISH, HUMP, STONE, inDish, isDone, needOf, roundOf } from '../../src/journey/places/crown/level';
import { homeOf } from '../../src/journey/level/cup';
import type { ClumsyHands } from './hands';

export function playCanyon(w: World, h: ClumsyHands): boolean {
  for (let tries = 0; tries < 6 && w.hero.shell === 'canyon' && !h.timedOut(w); tries++) {
    h.to(w, 0.4);
    h.face(w, 1);
    if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience, 4), 'throw');
    h.to(w, 0.4);
    h.face(w, 1);
    const wind = 0.55 + h.rng() * 0.25;
    h.go(w, wind, { throw: true, y: 1 });
    h.go(w, 2.0);
    h.callAll(w);
    if (h.walkOut(w, () => false, 20)) return true;
    h.explore(w, Math.min(h.profile.patience * 0.6, 2.5), 'throw');
  }
  return w.hero.shell === 'rope';
}

export function playRope(w: World, h: ClumsyHands): boolean {
  const feed = (gap: number, enough: (q: World) => boolean) => {
    for (let n = 0; n < 14 && !enough(w) && !h.timedOut(w); n++) {
      if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience * 0.7, 3), 'throw');
      h.go(w, 0.06, { throw: true });
      h.go(w, gap + h.rng() * 0.25);
    }
  };
  for (let tries = 0; tries < 5 && w.hero.shell === 'rope' && !h.timedOut(w); tries++) {
    if (w.hero.u < 5) {
      h.to(w, 2.95);
      h.face(w, 1);
      if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience, 4), 'throw');
      h.to(w, 2.95);
      h.face(w, 1);
      for (let n = 0; n < 4 && !h.timedOut(w); n++) {
        h.go(w, 0.65 + h.rng() * 0.25, { throw: true, y: 1 });
        h.go(w, 0.9);
      }
      h.go(w, 2.6);
      h.go(w, 5, { x: 1 }, () => w.hero.u > 6.2);
      h.callAll(w);
    }
    if (w.hero.u >= 4.5 && w.hero.u < rope.DECK[1]) {
      h.to(w, rope.LIP - 0.4);
      h.face(w, 1);
      feed(0.45, (q) => rope.panLoad(q) >= rope.NEED);
      h.go(w, 3.2, {}, (q) => q.groups.deck.dy > -0.1);
      h.go(w, 4.5, { x: 1 }, () => w.hero.u > rope.DECK[1] - 3.5);
      h.leap(w, rope.DECK[1] - 0.4, 1, 1.8, () => w.hero.on === 'overthere');
      h.go(w, 0.3, { x: 1 });
      h.callAll(w);
    }
    if (w.hero.u >= rope.DECK[1] - 1.5) {
      // fallen in beside the dishes: anybody jumps up out of a hollow
      for (let k = 0; k < 6 && w.hero.y < rope.BANK - 0.2 && !h.timedOut(w); k++) {
        h.to(w, 28.6);
        h.go(w, 0.9, { jump: true }, () => w.hero.y > rope.BANK && w.hero.vy <= 0);
        h.go(w, 0.5);
      }
      h.to(w, (rope.SEAT[0] + rope.SEAT[1]) / 2 + 0.5);
      h.face(w, 1);
      feed(0.65, (q) => rope.counterLoad(q) > q.hero.size);
      h.go(w, 4.2, {}, (q) => q.groups.seat.dy > rope.RISE - 0.15);
      h.leap(w, rope.SEAT[1], 1, 2.0, () => w.hero.on === 'crest');
      h.go(w, 0.3, { x: 1 });
      h.callAll(w);
      if (h.walkOut(w, () => false, 15)) return true;
    }
    if (w.hero.shell === 'rope') {
      h.callAll(w);
      h.explore(w, Math.min(h.profile.patience * 0.5, 2.5));
    }
  }
  return w.hero.shell !== 'rope';
}

export function playSteps(w: World, h: ClumsyHands): boolean {
  const hero = w.hero,
    slam = () => {
      h.go(w, 0.3, { jump: true });
      h.go(w, 1.6, { squash: true }, () => !!hero.on);
      h.go(w, 0.25);
    },
    spring = (x: number) => {
      const y = hero.y;
      h.go(w, 0.35 + h.profile.react, { squash: true });
      h.go(w, 0.02 + h.rng() * 0.1 * h.profile.jumpErr);
      h.go(w, 1.3, { jump: true, x }, () => hero.on !== null && hero.y > y + 0.6);
      h.go(w, 0.3);
    },
    /** jumps for something that stands there, and is content with the right one */ onto = (u: number, id: string) => {
      h.go(w, 0.15);
      return h.steer(w, u, 1.5, () => hero.on === id);
    };
  // he does not know what the red stones are for: the first one he tries everything at
  let knows = false;
  while (hero.shell === 'steps' && !h.timedOut(w)) {
    const u = hero.u,
      y = hero.y;
    if (y > steps.TOP - 0.2) return h.walkOut(w);
    if (u < 9 && y < 2.4) {
      if (u < 7) h.go(w, 9, { x: 1, squash: u > 0 }, () => hero.u > 7.5);
      h.to(w, 7.8);
      spring(1);
    } else if (u < 19.3 && y < 6) {
      if (steps.driven(w, 'one') < 1) {
        if (!knows) h.explore(w, Math.min(h.profile.patience, 4));
        if (hero.on !== 'st_a1') {
          h.to(w, 11.2);
          onto(13, 'st_a1');
        }
        if (hero.on === 'st_a1') {
          if (!knows) h.explore(w, Math.min(h.profile.patience * 0.5, 2));
          knows = true;
          if (hero.on === 'st_a1') slam();
        }
      } else {
        if (hero.on !== 'st_b1') {
          h.to(w, 16);
          onto(18, 'st_b1');
        }
        if (hero.on === 'st_b1') onto(20.3, 'st_cliff');
      }
    } else if (y < 6.2 && u > 26.5 && u < 33.4) {
      // down in the pit: he hops onto the amber
      h.steer(w, steps.PIT_CAP - (y > 5.4 ? 1.6 : 0), 1.2, () => hero.on === 'st_cliff');
      h.go(w, 0.1);
    } else if (u < 33.4 && y > 6) {
      if (steps.driven(w, 'two') < 0.9) {
        if (hero.on !== 'st_a2') {
          h.to(w, u > 24 ? 25.6 : 21.4);
          onto(23.5, 'st_a2');
        }
        if (hero.on === 'st_a2') slam();
      }
      if (steps.driven(w, 'two') > 0.4) {
        h.to(w, 26.2, 1.5);
        if (h.steer(w, 30.2, 1.4, () => hero.on === 'st_b2')) onto(34.6, 'st_lid');
      }
    } else if (y > 2.5 && u < 40.2) {
      h.to(w, 39.1, 2);
      slam();
    } else if (y < 4.6 && u < 48.3) {
      if (hero.on !== 'st_b3') {
        h.to(w, 44.9);
        onto(47, 'st_b3');
      }
      if (hero.on === 'st_b3') onto(49.6, 'st_hall');
    } else if (steps.driven(w, 'four') < 0.8 && hero.on !== 'st_b4') {
      if (hero.on === 'st_a4') {
        slam();
        continue;
      }
      if (hero.u > 56) {
        // past it already: it is low from here
        onto(55.4, 'st_a4');
        continue;
      }
      h.to(w, steps.CAP - 2.2);
      h.steer(w, steps.CAP, 1.6, () => hero.mode === 'flat');
      const isHigh = () => hero.y > steps.HALL + 3 && Math.abs(hero.u - 55.4) < 0.8 && hero.vy < 2;
      h.steer(w, 55.4, 1.6, isHigh);
      if (isHigh()) h.go(w, 1, { squash: true }, () => !!hero.on);
      h.go(w, 0.2);
    } else {
      if (hero.on !== 'st_b4') {
        if (u > 56.6) h.to(w, 57.3, 2);
        onto(59.6, 'st_b4');
      }
      if (hero.on === 'st_b4') {
        h.to(w, 59.9, 1);
        spring(1);
      }
    }
  }
  return hero.shell !== 'steps';
}

export function playFeet(w: World, h: ClumsyHands): boolean {
  const hero = w.hero;
  let waited = 0;
  let bulbWaited = 0;
  while (hero.shell === 'feet' && !h.timedOut(w)) {
    let x = 1;
    let shouldWait = false;
    feet.FEET.forEach((F, i) => {
      const p = feet.step(w, i);
      const d = F.u - F.half - hero.u;
      if (Math.abs(hero.y - (F.y ?? 0)) < 1 && d > 0.1 && d < 0.85 && !(p > 2.5 && p < 3.9)) shouldWait = true;
    });
    if (shouldWait) {
      waited += 1 / 120;
      if (waited > h.profile.patience) {
        shouldWait = false;
        waited = 0;
      }
    } else {
      waited = 0;
    }
    if (shouldWait) x = 0;

    const onBulb = Math.abs(hero.u - feet.BULB.u) < 0.45 && hero.y < 1;
    if (hero.y < 1 && hero.u > feet.BULB.u + 0.45) {
      // Overshot the bladder against the shelf wall: back onto it, as carefully as he can.
      h.to(w, feet.BULB.u, 2);
      continue;
    } else if (onBulb) {
      bulbWaited += 1 / 120;
      // Impatient players walk off the bulb too soon before the foot stamps it!
      if (bulbWaited < h.profile.patience * 1.15) x = 0;
      else if (bulbWaited > h.profile.patience * 1.15 + 1.5) bulbWaited = 0;
    } else {
      bulbWaited = 0;
    }

    h.tick(w, { x });
  }
  return hero.shell !== 'feet';
}

export function playChase(w: World, h: ClumsyHands): boolean {
  const hero = w.hero;
  let jump = 0;
  let waited = 0;
  while (hero.shell === 'chase' && !h.timedOut(w)) {
    const b = beastOf(w, 'chase');
    const atEdge = (r: (typeof ROCKS)[number]) => hero.u > r.u1 - 0.85 && hero.u < r.u1 && hero.y > 1.2;
    let isWaiting = (atEdge(ROCKS[0]) || atEdge(ROCKS[2])) && !(b.s === PANT && b.t < 1.1);
    if (isWaiting) {
      waited += 1 / 120;
      if (waited > h.profile.patience) {
        isWaiting = false;
        waited = 0;
      }
    } else {
      waited = 0;
    }
    if (
      !jump &&
      hero.on &&
      !isWaiting &&
      ROCKS.some((r) => r.u0 - hero.u > 0 && r.u0 - hero.u < 1.65 && hero.y < r.top - 0.25)
    ) {
      jump = Math.round(58 + h.rng() * 24);
    }
    h.tick(w, { x: isWaiting ? 0 : 1, jump: jump > 0 });
    if (jump > 0) jump--;
  }
  return hero.shell !== 'chase';
}

export function playCave(w: World, h: ClumsyHands): boolean {
  return h.walkOut(w, isWatched, 90);
}

/** He is found out a few times before he knows what it is about; then he mostly keeps still when it looks, and is mostly late. */
export function playPeep(w: World, h: ClumsyHands): boolean {
  const hero = w.hero,
    bumps = () => w.flags.pe_bumps ?? 0,
    knows = () => bumps() > 1 + h.profile.patience * 0.3,
    /** he thinks he may go */ dares = () =>
      !knows() || !(peep.isWatched(w) || (peep.doing(w) === peep.COMING && hero.u < 66)),
    sneak = (u: number, secs: number, jumps: [number, number][] = []) => {
      const was = bumps(),
        dir = Math.sign(u - hero.u) as 1 | -1;
      let air = 0;
      for (let k = 0; k < secs * 120 && !h.timedOut(w); k++) {
        if ((u - hero.u) * dir < 0.25 || bumps() > was || hero.shell !== 'peep') return;
        if (hero.on && jumps.some(([a, b]) => hero.u > a && hero.u < b) && dares()) air = 40;
        air--;
        h.tick(w, dares() || !hero.on ? { x: dir, jump: air > 0 } : {});
      }
    };
  while (hero.shell === 'peep' && !h.timedOut(w)) {
    const u = hero.u,
      y = hero.y;
    if (y > peep.HIGH - 4.2 && u > 46) {
      if (u > 78.9 && y > peep.HIGH - 0.2) return h.walkOut(w);
      if (y < peep.HIGH - 0.2 && u > 69) h.steer(w, Math.min(u, 74) - 4, 1.4, () => hero.y > peep.HIGH - 0.1);
      else if (u < 66)
        sneak(u < 52.4 ? 52.7 : u < 59 ? 59.4 : 66.3, 6, [[52.2, 53], [57.3, 58], [59.1, 59.9]]); // prettier-ignore
      else if (peep.doing(w) !== peep.STUCK) {
        h.to(w, 67.4);
        h.go(w, 1.5);
      } else {
        h.go(w, 0.6);
        if (hero.on !== 'pe_stalk') h.leap(w, 68.6, 1, 1.4, () => hero.on === 'pe_stalk');
        if (hero.on === 'pe_stalk') h.go(w, 4, { x: 1 }, () => hero.u > 77.2 || hero.on !== 'pe_stalk');
        if (hero.u > 76.5) h.leap(w, 77.2, 1, 1.4, () => hero.on === 'pe_far');
      }
    } else if (u > 42.8 && y < peep.HIGH - 0.1 && y > 7) {
      // on the lift
      const at = peep.MID + w.groups.pe_lift.dy;
      if (hero.size > peep.BEARS && at < 7.6) {
        h.go(w, 1.5);
        h.to(w, 39);
      } else h.go(w, 6, {}, () => hero.y > peep.HIGH - 0.06);
      if (hero.y > peep.HIGH - 0.1) h.to(w, 46.8);
    } else if (y > peep.MID - 0.2) {
      if (hero.size > peep.BEARS) {
        if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience, 4), 'throw');
        // what lies before the lift he only picks up again: sooner or later he throws it behind him
        if (h.rng() < 0.5) h.face(w, -1);
        h.go(w, 0.06, { throw: true });
        h.go(w, 0.7);
      } else h.to(w, y > peep.HIGH - 0.2 ? 47 : 44.2);
    } else if (u < 14.4)
      sneak(u < 6 ? 6.7 : 14.9, 6, [[7.3, 8.2], [10.3, 11], [12.1, 12.8]]); // prettier-ignore
    else if (u < 24 && y < 5) {
      if (peep.doing(w) === peep.SHUT) sneak(24.6, 4.5, [[17.1, 18]]);
      else if (!knows() && bumps() < 3) sneak(24.6, 4, [[17.1, 18]]);
      else {
        // standing still does not help here: so what does?
        if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience, 4), 'throw');
        h.face(w, 1);
        h.go(w, 0.06, { throw: true });
        h.go(w, 0.7);
      }
    } else {
      // up the shaft
      const [goal, id, by] = (
        y < 1.4
          ? [29.3, 'pe_l1', 27.2]
          : y < 2.9
            ? [32.4, 'pe_l2', 30]
            : y < 4.4
              ? [29.2, 'pe_l3', 31.7]
              : y < 5.9
                ? [32.2, 'pe_l4', 29.9]
                : [35, 'pe_mid', 33.2]
      ) as [
        // prettier-ignore
        number,
        string,
        number,
      ];
      h.go(w, 6, {}, dares);
      h.to(w, by, 2);
      h.go(w, 6, {}, dares);
      h.leap(w, by, goal > by ? 1 : -1, 1.4, () => hero.on === id);
      h.go(w, 0.2);
    }
  }
  return hero.shell !== 'peep';
}

export function playClimb(w: World, h: ClumsyHands): boolean {
  const hero = w.hero;
  // onto a cap, straight up on it, then for the ledge above: `over` is where on that ledge
  const hop = (cap: number, x: number, land: string, over: number) => {
    const c = CAPS[cap];
    for (let n = 0; n < 4 && hero.on !== land && hero.y > c.on - 0.6 && !h.timedOut(w); n++) {
      h.to(w, Math.min(11.2, c.u - x * 1.6));
      h.steer(w, c.u, 1.6, () => hero.vy > 9);
      h.steer(w, over, 1.8, () => hero.on === land);
      h.go(w, 0.3);
    }
  };
  for (let tries = 0; tries < 12 && hero.shell === 'climb' && !h.timedOut(w); tries++) {
    if (hero.y < 2.5) hop(0, 1, 't1', 7.6);
    if (hero.y > 2 && hero.y < 5.0) hop(1, -1, 't2', 7.6);
    if (hero.y > 5 && hero.y < 8.0) {
      h.go(w, 4, { x: -1 }, () => hero.u < -2.4);
      hop(2, 1, 't4', -1.2);
    }
    if (hero.y < 9.5) continue;

    // Chest lift
    for (let n = 0; n < 5 && hero.on !== 't5' && hero.y < 12 && hero.y > 9.5 && !h.timedOut(w); n++) {
      h.to(w, 7);
      h.go(w, Math.min(6, h.profile.patience + 2), {}, () => breath(w.t) < 0.06);
      h.steer(w, 9.8, 1.2, () => hero.on === 'chest');
      if (hero.on === 'chest') h.to(w, 9.4, 2);
      h.go(w, Math.min(6, h.profile.patience + 2), {}, () => breath(w.t) > 0.9);
      h.steer(w, 6.4, 1.8, () => hero.on === 't5' || hero.vy > 9);
      h.steer(w, 3.4, 1.8, () => hero.on === 't5');
    }

    // Pore (needs to shed clay)
    if (hero.on === 't5' || (hero.y >= 11 && hero.y < 16)) {
      h.to(w, PORE.u + 1.2);
      h.go(w, 0.1, { x: -1 });
      if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience, 4), 'throw');
      for (let n = 0; n < 7 && hero.size > 7 && !h.timedOut(w); n++) {
        h.go(w, 0.06, { throw: true });
        h.go(w, 0.45);
      }
      for (let n = 0; n < 5 && hero.on !== 't6' && hero.y > 13 && !h.timedOut(w); n++) {
        h.to(w, PORE.u);
        h.go(w, Math.min(8, h.profile.patience + 2), {}, () => !hero.on || phase(w.t) > PORE.from);
        h.go(w, 0.4, {}, () => hero.vy > 2);
        h.steer(w, -1.4, 2, () => hero.on === 't6', false);
      }
      h.callAll(w);
    }

    // Brow cap
    const c = CAPS[4];
    const toward = () => (Math.abs(c.u - hero.u) > 0.15 ? Math.sign(c.u - hero.u) : 0);
    for (let n = 0; n < 6 && hero.on !== 'brow' && hero.y > 16 && !h.timedOut(w); n++) {
      h.to(w, c.u + 1.9);
      h.go(w, Math.min(8, h.profile.patience + 2), {}, () => breath(w.t) < 0.08);
      h.go(w, 0.35, { x: -1, jump: true });
      let over = false;
      for (let k = 0; k < 12 * 120 && !(hero.on && k > 60) && !h.timedOut(w); k++) {
        const was = hero.vy;
        h.tick(w, { jump: true, x: over ? 1 : toward() });
        if (was <= 0 && hero.vy > 6) over = breath(w.t) > 0.62;
      }
    }
    if (hero.y > 16.5 && h.walkOut(w, () => false, 12)) return true;
  }
  return hero.shell !== 'climb';
}

export function playCrown(w: World, h: ClumsyHands): boolean {
  const hero = w.hero;
  const toss = (extra: { y?: number } = {}) => {
    if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience * 0.7, 3), 'throw');
    h.go(w, 0.06, { ...extra, throw: true });
    h.go(w, 0.6);
  };
  const onHump = () => {
    for (let k = 0; k < 12 * 120 && !h.timedOut(w); k++) {
      const x = hero.u < HUMP.u0 + 0.6 ? 1 : hero.u > HUMP.u1 - 0.6 ? -1 : 0;
      if (!x && hero.on === HUMP.id) return true;
      const near = x > 0 ? HUMP.u0 - hero.u < 1.35 : hero.u - HUMP.u1 < 1.35;
      h.tick(w, { x, jump: near && hero.y < HUMP.top + 0.3 && k % 90 < 70 });
    }
    return false;
  };
  const load = () => {
    const need = needOf(w);
    if ((inDish(w) ?? 0) < need) h.callAll(w);
    for (let n = 0; n < 12 && (inDish(w) ?? 0) < need && !h.timedOut(w); n++) {
      if (roundOf(w) < 2) {
        h.to(w, DISH.u - 3);
        h.go(w, 0.06, { x: 1 });
        toss();
      } else {
        for (let k = 0; k < 6 && hero.on !== 'seesaw' && !h.timedOut(w); k++) {
          h.to(w, CAP.u - 2.4);
          h.go(w, 0.9, { x: 1, jump: true }, () => hero.vy < 0 && hero.u > CAP.u - 0.6);
          h.go(w, 1.5, { jump: true, x: hero.u < CAP.u - 0.2 ? 1 : 0 }, () => hero.vy > 5);
          h.steer(w, DISH.u, 1.8, () => hero.on === 'seesaw');
          h.go(w, 0.8, {}, () => hero.on === 'seesaw');
        }
        for (let k = 0; k < need + 2 && hero.y > DISH.y && (inDish(w) ?? 0) - hero.size < need && !h.timedOut(w); k++) {
          toss({ y: -1 });
        }
        h.go(w, 1);
        return;
      }
    }
  };
  const strike = () => {
    const under = () => {
      const b = beastOf(w, 'crown');
      return b.s === PANT && Math.abs(b.u - STONE.u) < STONE.half + 0.55;
    };
    const r = w.flags.cr_round ?? 0;
    if (!h.go(w, Math.min(20, h.profile.patience * 2.5 + 4), {}, under)) return false;
    if (!h.skills.call) h.explore(w, Math.min(h.profile.patience * 0.7, 3), 'call');
    h.go(w, 0.06, { call: true });
    h.go(w, 2.2);
    return (w.flags.cr_round ?? 0) > r;
  };

  h.to(w, -2);
  for (let tries = 0; tries < 9 && !isDone(w) && !h.timedOut(w); tries++) {
    load();
    if (!onHump()) continue;
    strike();
    h.callAll(w);
    for (const l of [...w.chunks]) if (l.state === 'taken' && l.y > -1) h.to(w, l.u, 4);
    h.go(w, 1.2);
  }
  if (!isDone(w)) return false;
  h.go(w, 2);
  h.callAll(w);
  for (const l of [...w.chunks]) if (l.state === 'taken' && l.y > -1) h.to(w, l.u, 4);
  h.go(w, 1.2);
  onHump();
  return h.walkOut(w, () => false, 15);
}

export function playShore(w: World, h: ClumsyHands): boolean {
  const hero = w.hero;
  const walkTo = (u: number, secs = 18) => {
    let still = 0;
    let last = hero.u;
    const n = Math.ceil(secs * 120);
    for (let k = 0; k < n && !h.timedOut(w); k++) {
      const d = u - hero.u - hero.vx * 0.12;
      if (Math.abs(u - hero.u) < 0.25 && Math.abs(hero.vx) < 0.35 && hero.on) return true;
      still = Math.abs(hero.u - last) < 0.002 ? still + 1 : 0;
      last = hero.u;
      h.tick(w, { x: Math.abs(d) < 0.12 ? 0 : Math.sign(d), jump: still > 60 && Math.abs(d) > 0.4 });
      if (still > 100) still = 0;
    }
    return false;
  };

  for (let tries = 0; tries < 40 && homeOf(w) < 1 && !h.timedOut(w); tries++) {
    if (!w.flags.open) {
      walkTo(8.05, 4 + h.profile.patience);
      h.go(w, 0.3);
      for (let k = 0; k < 5 * 120 && !h.timedOut(w); k++) {
        if (hero.on === 'hang') break;
        const sprung = !!w.flags.sprung;
        // back over the jelly whenever he has come off it, and then for the half moon
        const off = 8.05 - hero.u - hero.vx * 0.15;
        h.tick(w, {
          jump: true,
          x: sprung ? (hero.u > 5.9 + Math.max(0, -hero.vx) * 0.12 ? -1 : 0) : Math.abs(off) > 0.2 ? Math.sign(off) : 0,
        });
      }
      h.go(w, 1.1);
      if ((hero.on === 'hang' || hero.on?.startsWith('chunk')) && hero.size > 1) {
        if (!h.skills.throw) h.explore(w, Math.min(h.profile.patience * 0.6, 2.5), 'throw');
        h.go(w, 0.06, { y: -1, throw: true });
        h.go(w, 1.2);
      }
    }
    if (w.flags.open) {
      let still = 0;
      let last = hero.u;
      for (let k = 0; k < 25 * 120 && homeOf(w) < 1 && !h.timedOut(w); k++) {
        still = Math.abs(hero.u - last) < 0.002 ? still + 1 : 0;
        last = hero.u;
        const d = 11.75 - hero.u - hero.vx * 0.12;
        h.tick(w, { x: Math.abs(d) < 0.15 ? 0 : Math.sign(d), jump: still > 60 && Math.abs(d) > 0.5 });
        if (still > 100) still = 0;
      }
    }
  }
  return homeOf(w) >= 1;
}

export const PLAYERS: Record<string, (w: World, h: ClumsyHands) => boolean> = {
  canyon: playCanyon,
  steps: playSteps,
  rope: playRope,
  feet: playFeet,
  chase: playChase,
  cave: playCave,
  peep: playPeep,
  climb: playClimb,
  crown: playCrown,
  shore: playShore,
};
