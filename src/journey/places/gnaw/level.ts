/**
 * Through the Old Root, with the slow one (wax/slow.ts): it eats its way through the wood, and he goes with it.
 *   1 it sleeps in the way. Its back is a step; what comes before its nose wakes it. Behind it is the only tunnel
 *   2 over the dark on its back: under roots that hang down, through a fall that rests
 *   3 a knot it cannot bite: a pinch thrown up or down decides which way it goes. Up is the way on, its back is the lift
 *   4 the way back over: a bank with warm wax before it. He pulls a ridge up, and now it comes after him, up his ridge
 *   5 the last shaft: a knot over the one side, a knot over the other. He throws it across, and rides it out on top
 * Wherever he is left behind it comes back for him.
 */
import type { Block, Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { groundAt } from '../../../rules';
import { mindOf } from '../../../rules/mind';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { fall, runWax, type Fall } from '../../wax/run';
import {
  backs,
  putSlow,
  ridesIt,
  runSlow,
  sayOf,
  slowDef,
  slowOf,
  wake,
  wood,
  type Den,
  type Want,
} from '../../wax/slow';

/** The floors, from the lowest up: under the knot, the way in, the way back over, the bank, half way up the last shaft, and out. */
export const Y = { cleft: -3.6, in: 0, over: 7, bank: 10.1, half: 14.4, top: 19 };
/** The dark he is carried over; the first shaft and the knot beside it; the bank; the last shaft. */
export const PIT: [number, number] = [19, 35],
  SHAFT = { u0: 46.6, u1: 53, at: 49.5 },
  CLEFT = 51.6,
  EDGE = 19.2,
  WAX = 36.5,
  LAST = { u1: 11.4, left: 2.9, mid: 5.9, right: 8.7 };
export const ID = 'gnawslow';
const root = (id: string, u0: number, u1: number, y0: number, y1: number): Block => ({
  ...wall(id, u0, u1, y0, y1),
  end: true,
});
const knot = (id: string, u0: number, u1: number, y0: number, y1: number): Block => ({
  ...root(id, u0, u1, y0, y1),
  look: 'knot',
});
/** Everything it can bite. The first shaft's uppermost row grows shut again once he is through. */
export const SHUTS = wood('gnawwu', SHAFT.u0, SHAFT.u1, 6, 7, true);
export const WOOD: Block[] = [
  ...wood('gnawwa', 8, 15, 0, 2.7),
  ...wood('gnawwb', 40, SHAFT.u0, 0, 3),
  ...wood('gnawwd', SHAFT.u0, CLEFT, Y.cleft, 0, true),
  ...wood('gnawwp', 53, 54, Y.cleft, -0.9),
  ...wood('gnaww3', SHAFT.u0, SHAFT.u1, 3, 6, true),
  ...SHUTS,
  ...wood('gnawwe', 40, 44.5, Y.over, 9.7),
  ...wood('gnawwf', LAST.u1, 15, Y.bank, 12.9),
  ...wood('gnawwg', 0, LAST.mid, 12.9, 17.2, true),
  ...wood('gnawwh', LAST.mid, LAST.u1, 17.2, 20.2, true),
];
export const DEN: Den = { shell: 'gnaw', id: ID, wood: WOOD };
export const FALLS: Fall[] = [
  { id: 'gnawf1', u: 28.2, top: 5.4, low: -6, w: 1, on: 1.1, off: 4.7 },
  { id: 'gnawf2', u: 1.7, top: 17.2, low: Y.bank, w: 1.2, on: 2.2, off: 3, at: 1 },
];

export const shell: Shell = land('gnaw', {
  floor: -6.4,
  ledges: [
    ledge('gnawfloor', [
      [-10, 0],
      [PIT[0], 0],
    ]),
    // over its nose, for whoever climbs on it before he wakes it
    ledge('gnawperch', [
      [4.5, 2.55],
      [7.4, 2.55],
    ]),
    ledge('gnawdeep', [
      [SHAFT.u0, Y.cleft],
      [57.6, Y.cleft],
    ]),
    ...backs(ID),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 14),
    // over the way in, and over the tunnels
    root('gnawroof1', -10, 8, 5.4, Y.bank),
    root('gnawlid1', 8, 15, 2.7, Y.bank),
    root('gnawroof2', 15, EDGE, 5.4, Y.bank),
    root('gnawroof3', EDGE, 40, 5.4, Y.over),
    root('gnawlid2', 40, SHAFT.u0, 3, Y.over),
    // what hangs down over the dark
    root('gnawhang1', 23.2, 24.2, 1.95, 5.5),
    root('gnawhang2', 31, 33.4, 1.95, 5.5),
    root('gnawbank', PIT[1], SHAFT.u0, -7, 0),
    // (too hard and smooth for clay: what hits it drops into the cleft)
    { ...knot('gnawknot1', SHAFT.u1, 61, -0.9, 3), clay: 'glazed' },
    root('gnawside', SHAFT.u1, 61, 3, 13),
    root('gnawend', 57.6, 61, -7, -0.9),
    root('gnawlid3', 40, 44.5, 9.7, 13),
    root('gnawroof4', 40, 61, 12.6, 18.9),
    root('gnawroof5', EDGE - 4.2, 40, 16.6, 18.9),
    root('gnawlid4', LAST.u1, 15, 12.9, 18.9),
    // the knots over the last shaft
    knot('gnawknot2', LAST.mid, LAST.u1, 12.9, Y.half),
    knot('gnawknot3', 0, LAST.mid, 17.2, 18.9),
    root('gnawwest', -10, 0, Y.bank, 24),
    root('gnawtop', LAST.u1, 40, 18.9, Y.top),
    wall('right', 32, 40, Y.top, 34),
    ...WOOD,
  ],
  bands: [{ id: 'gnaww', u0: EDGE, u1: WAX, y0: Y.over, y1: Y.bank + 0.7 }],
});
export const things: ThingDef[] = [
  slowDef(DEN, 3.2, 0),
  check('gnaw', -3.4),
  check('gnaw', 13.2, 0, '2'),
  check('gnaw', 36.4, 0, '3'),
  check('gnaw', 45.7, 0, '4'),
  check('gnaw', 45.6, Y.over, '5'),
  check('gnaw', 17.4, Y.bank, '6'),
  check('gnaw', 14.6, Y.top, '7'),
  ...FALLS.map((f) => fall('gnaw', f)),
  { id: 'print-gnaw1', kind: 'print', shell: 'gnaw', u: 6.4, y: 2.55 },
  { id: 'print-gnaw2', kind: 'print', shell: 'gnaw', u: 56.2, y: Y.cleft },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 29.4, y: Y.top };

/** How far it has come. Each is what it waits for, and then where it goes. */
export const LEG = { asleep: 0, first: 1, over: 2, second: 3, knot: 4, back: 5, wax: 6, bank: 7, last: 8, out: 9 };
/** Where it stands before the dark, before the knot, at the edge of the wax, and on the bank. */
const STANDS = { pit: 16.5, far: 37.6, wax: 39.2, bank: 17.1 };
/** The last shaft, corner by corner. */
const CHAIN: [number, number][] = [
  [LAST.right, Y.bank],
  [LAST.left, Y.bank],
  [LAST.left, Y.half],
  [LAST.right, Y.half],
  [LAST.right, Y.top],
];
export const legOf = (w: World) => w.flags.gnawLeg ?? 0;
const go = (w: World, leg: number) => {
  w.flags.gnawLeg = leg;
  w.flags.gnawT = 0;
};
/** Is there clay of his in here, that lies or sticks? */
const smells = (w: World, u0: number, u1: number, y0: number, y1: number) =>
  w.chunks.some((l) => l.shell === 'gnaw' && l.state === 'stuck' && l.u > u0 && l.u < u1 && l.y > y0 && l.y < y1);
/** Does a ridge lead from the edge of the wax to the bank, in one go? */
export function ridgeLeads(w: World) {
  let y = Y.over;
  for (let u = STANDS.wax; u > EDGE + 0.1; u -= 0.2) {
    const g = groundAt(w, 'gnaw', u, 0.2, y - 9, y + 0.5, `${ID}L`);
    if (g?.id.startsWith('ridge') || !g) y = g?.y ?? y;
    else y = Math.min(y, g.y);
  }
  return y > Y.bank - 0.5;
}
/** Where it wants to go now. `t`: for how long this leg has lasted. */
function wants(w: World, dt: number): Want {
  const h = w.hero,
    b = slowOf(w, ID),
    leg = legOf(w),
    rides = ridesIt(w, ID),
    isNear = Math.abs(h.u - b.u) < 9 && Math.abs(h.y - b.y) < 6,
    t = (w.flags.gnawT = (w.flags.gnawT ?? 0) + dt),
    at = (u: number, y: number) => Math.abs(b.u - u) < 0.05 && Math.abs(b.y - y) < 0.05;
  DEN.speed = leg === LEG.over ? 1.7 : leg === LEG.wax ? 3 : undefined; // (slower with nothing under it; and up there is somebody who tastes good)
  DEN.walks = leg === LEG.wax && !!w.flags.gnawClimbs;
  if (leg === LEG.asleep) {
    // whatever lies about before its nose is smelt sooner or later
    // (and somebody who walks about on its head)
    if (smells(w, 5, 8, -1, 4.5) || (h.u > 5.2 && h.y < 1) || (h.u > 2 && h.on && h.y > 0.9))
      w.flags.gnawSmelt = (w.flags.gnawSmelt ?? 0) + dt;
    if ((w.flags.gnawSmelt ?? 0) > 1) wake(w, DEN);
    if (b.s !== 'sleep') go(w, LEG.first);
    return null;
  }
  if (leg === LEG.first) {
    if (at(STANDS.pit, 0) && (rides || h.u > PIT[1])) go(w, LEG.over);
    return isNear || b.u > 12 ? { u: STANDS.pit } : null;
  }
  if (leg === LEG.over) {
    if (at(STANDS.far, 0) && isNear) go(w, LEG.second);
    return { u: STANDS.far };
  }
  if (leg === LEG.second) {
    if (at(SHAFT.at, 0)) go(w, LEG.knot);
    return isNear ? { u: SHAFT.at } : null;
  }
  if (leg === LEG.knot) return shaft(w, t, rides, at);
  // he has fallen back down the shaft: it comes and fetches him
  const isDown = !!h.on && h.y < Y.over - 1 && h.u > PIT[1] && (leg === LEG.back || leg === LEG.wax);
  w.flags.gnawDown = isDown ? (w.flags.gnawDown ?? 0) + dt : 0;
  if (w.flags.gnawDown > 0.8) {
    go(w, LEG.knot);
    w.flags.gnawTo = 0;
    w.flags.gnawClimbs = w.flags.gnawHeaves = 0;
    return null;
  }
  if (leg === LEG.back) {
    if (at(STANDS.wax, Y.over)) go(w, LEG.wax);
    return isNear ? { u: STANDS.wax } : null;
  }
  if (leg === LEG.wax) {
    if (at(STANDS.bank, Y.bank)) {
      w.flags.gnawClimbs = 0;
      go(w, LEG.bank);
    }
    const isUp = !!h.on && h.y > Y.bank - 0.3 && h.u < EDGE + 0.6;
    if (w.flags.gnawHeaves) {
      // no ridge for it: it heaves itself up the bank, all belly
      const foot = EDGE + 2;
      if (b.y > Y.bank - 0.05) return { u: STANDS.bank, y: Y.bank };
      return { u: foot, y: b.u < foot + 0.05 ? Y.bank : Y.over };
    }
    if (w.flags.gnawClimbs) {
      // the ridge has gone from under it
      if (b.u < EDGE + 1.6 && b.y < Y.bank - 1) w.flags.gnawHeaves = 1;
      return { u: STANDS.bank };
    }
    if (!isUp) w.flags.gnawT = 0;
    else if (ridgeLeads(w)) w.flags.gnawClimbs = t > 0.5 ? 1 : 0;
    else if (t > 4) w.flags.gnawHeaves = 1;
    return null;
  }
  if (leg === LEG.bank) {
    if (at(...CHAIN[0])) go(w, LEG.last);
    return isNear && h.y > Y.bank - 1 ? { u: CHAIN[0][0], y: Y.bank } : null;
  }
  if (leg === LEG.last) return lastShaft(w, dt, rides, at);
  return null;
}
type At = (u: number, y: number) => boolean;
/** Under the knot: up after clay that sticks up there, down after clay in the cleft, or after him. Then it is his lift. */
function shaft(w: World, t: number, rides: boolean, at: At): Want {
  const h = w.hero,
    b = slowOf(w, ID),
    was = w.flags.gnawTo ?? 0,
    isDeep = !!h.on && !rides && h.y < -1,
    isLow = !!h.on && !rides && h.y < Y.over - 1 && h.u > PIT[1];
  let to = was;
  const [cleft, floor, over] = [-1, 0, 1];
  if (at(SHAFT.at, Y.in) && was === floor) {
    const up =
      smells(w, 47, 57, 1.5, 4) ||
      (h.size === 1 && h.y > 2.2 && h.u > 47) ||
      (!!w.flags.gnawBeenUp && rides && t > 0.8) ||
      // (and if nobody has an idea it has one itself in the end)
      (rides && t > 11);
    if (isDeep || smells(w, 47, 57, -5, -0.3)) to = cleft;
    else if (up) to = over;
  } else if (was === over && b.y > Y.over - 0.05) {
    w.flags.gnawBeenUp = 1;
    if (isLow && t > 1.2) to = floor;
    if (!isLow && h.on && h.y > Y.over - 0.5 && (h.u < SHAFT.u0 || t > 1)) {
      go(w, LEG.back);
      return null;
    }
  } else if (was === cleft && b.y < Y.cleft + 0.05) {
    // it noses about down there first, and that opens the hollow beside it
    if (!w.flags.gnawNosed) {
      if (b.u > SHAFT.at + 2.6) w.flags.gnawNosed = 1;
      return { u: SHAFT.at + 2.65, y: Y.cleft };
    }
    if (rides && t > 1.5) to = floor;
    if (h.y > -1 && !!h.on && !rides && t > 3) to = floor;
    if (!at(SHAFT.at, Y.cleft)) return { u: SHAFT.at, y: Y.cleft, dir: 1 };
  }
  if (to !== was || (rides && was === over && b.y < Y.over - 0.1)) w.flags.gnawT = 0;
  if (to !== was) sayOf(w, DEN, b)('sniff', 1);
  w.flags.gnawTo = to;
  return { u: SHAFT.at, y: to === over ? Y.over : to === floor ? Y.in : Y.cleft, dir: 1 };
}
/** Corner by corner, and back down for him if he has fallen off. */
function lastShaft(w: World, dt: number, rides: boolean, at: At): Want {
  const h = w.hero,
    k = w.flags.gnawAt ?? 0,
    here = at(...CHAIN[k]),
    isLeft = !rides && h.y < CHAIN[k][1] - 1.2;
  w.flags.gnawLow = isLeft ? (w.flags.gnawLow ?? 0) + dt : 0;
  let to = k;
  if (isLeft && k > 1 && w.flags.gnawLow > 1.3) to = k - 1;
  else if (here) {
    const side = !!h.on && !rides;
    if (k === 0 && (smells(w, 0, LAST.mid + 0.4, Y.bank - 1, 13) || (side && h.u < LAST.mid + 0.4))) to = 1;
    else if (k === 1 && rides) to = 2;
    else if (k === 2 && (smells(w, LAST.mid, LAST.u1, Y.half - 0.5, 18) || (side && h.u > LAST.mid && h.y > 14)))
      to = 3;
    else if (k === 3 && rides) to = 4;
    else if (k === 4 && h.on === 'gnawtop') go(w, LEG.out);
  }
  if (to !== k) sayOf(w, DEN, slowOf(w, ID))('sniff', 1);
  w.flags.gnawAt = to;
  const [u, y] = CHAIN[to];
  return { u, y, dir: to === 2 ? 1 : undefined };
}
/** The hole he came up through grows shut behind him: he cannot fall back down where nobody would fetch him. */
function shut(w: World) {
  const m = mindOf(w);
  if (legOf(w) < LEG.wax || w.hero.y < Y.over - 0.1) return;
  for (const c of SHUTS) if ((m.crumbled[c.id] ?? 0) > 1) m.crumbled[c.id] = 0.3;
}
/** What he has to see before he needs it: the whole of the dark, once; and where the wax leads. */
const LOOKS = [
  { flag: 'gnawSaw1', u: 26.5, y: 2.6, view: 27, secs: 2, when: (w: World) => w.hero.u > 13 && legOf(w) === LEG.first },
  { flag: 'gnawSaw2', u: 28, y: 11.5, view: 27, secs: 2.2, when: (w: World) => legOf(w) === LEG.wax },
];
function look(w: World, dt: number) {
  for (const l of LOOKS) {
    const t = w.flags[l.flag] ?? 0;
    if (t >= l.secs || !(t > 0 || l.when(w))) continue;
    w.flags[l.flag] = t + dt;
    w.shot = { shell: 'gnaw', u: l.u, y: l.y, view: l.view, keep: w.hero.u, rate: 4 };
    return;
  }
  if (w.shot?.shell === 'gnaw') w.shot = null;
}
export function rules(w: World, dt: number) {
  if (w.hero.shell !== 'gnaw') return;
  if (w.events.some((e) => e.type === 'back') && legOf(w) === LEG.over) {
    // he fell into the dark: it is back where he can get on
    putSlow(w, DEN, { u: STANDS.pit, y: 0, dir: 1, s: 'stay' });
    go(w, LEG.first);
  }
  runWax(w, 'gnaw', FALLS, []);
  runSlow(w, DEN, wants(w, dt), dt);
  if (legOf(w) === LEG.out && slowOf(w, ID).s === 'stay' && w.hero.u > 15) {
    // that was a lot of wood
    slowOf(w, ID).s = 'sleep';
    sayOf(w, DEN, slowOf(w, ID))('snore', 1);
  }
  shut(w);
  look(w, dt);
}
export const level: Stretch = {
  id: 'gnaw',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
