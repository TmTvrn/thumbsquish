/**
 * The slow one. All jaw and underbite, half asleep, chews through whatever is in its way and never hurries. It does not hate him: he is simply in the way.
 *   Its back is a step that goes along (two ledges, one for each way it looks; the other one is parked far below).
 *   Wood it meets is bitten away, a mouthful at a time, and stays away.
 *   Clay before its nose it takes, chews, and burps up again: that flies home. It loves the taste.
 *   Him before its nose it tastes too: it gapes first, for more than half a second; then it chews him and spits him up onto its own back. Nothing is lost by it.
 * Where it wants to go is the place's own business: a place tells it `want`, once a step.
 */
import type { Block, Ledge, ThingDef } from '../../core/level';
import type { Chunk, World } from '../../core/world';
import { clamp, damp } from '../../core/math';
import { groundAt, isGone } from '../../rules';
import { goHome } from '../../rules/clay/chunks';
import { mindOf, setMode } from '../../rules/mind';
import { throwOver } from './shells';

/** Its measures, looking right: from its middle to its nose and to its tail, how high it is, and its back from tail to head. */
export const SLOW = { nose: 1.95, tail: 2.6, high: 2.68, hump: 1.3 };
const BACK: [number, number][] = [
  [-2.6, 0.3],
  [-1.7, 0.95],
  [-0.6, SLOW.hump],
  [1.5, SLOW.hump - 0.05],
];
/** How long: it gapes at him before it shuts, chews him, needs for one mouthful of wood, and to turn round; and for clay, at least and for each pinch. */
export const GAPE = 0.65,
  CHEWS = 1,
  BITE = 0.32,
  TURNS = 0.45,
  SAVOUR = [2.2, 0.8] as const;
/** How fast it goes, and climbs. */
export const PLODS = 2.7,
  CLIMBS = 2.5;
const GONE = 1e9,
  PARKED = -80;

export interface Slow {
  u: number;
  y: number;
  dir: 1 | -1;
  /** sleep: until something wakes it. stay: nothing to do, or it waits. go. bite: wood. chew: clay. gape, taste: him. wax: it sits under a coat of it. */
  s: 'sleep' | 'stay' | 'go' | 'bite' | 'chew' | 'gape' | 'taste' | 'wax';
  /** Seconds in this state, and how long it will take. */ t: number;
  long: number;
  /** Clay in its mouth, by number, and how many pinches that is. */ mouth: number[];
  n: number;
  /** Not him again before this. */ full: number;
  fall: number;
  /** It has just spat him up: it stands still until he has come down on it. */ rest: number;
  /** How long it has been turning round. */ turning: number;
}
export interface Den {
  shell: string;
  /** the thing, and the name its two backs begin with */ id: string;
  /** what it can bite */ wood: Block[];
  /** it goes up and down with the ground, ridges too, not just where it is told */ walks?: boolean;
  speed?: number;
  /** the warm spot: chewing near it, it shuffles over and settles there */ warm?: number;
  /** what lies beside it or under its belly it takes as well, not only what is before its nose: with several pinches about it never dithers */ sweeps?: boolean;
  /** how long it savours clay, here: at least, and for each pinch */ savours?: readonly [number, number];
}
export type Want = { u: number; y?: number; dir?: 1 | -1 } | null;

export const slowDef = (d: Pick<Den, 'shell' | 'id'>, u: number, y: number): ThingDef => ({
  id: d.id,
  kind: 'slow',
  shell: d.shell,
  u,
  y,
});
/** Its two backs. */
export const backs = (id: string): Ledge[] =>
  (['R', 'L'] as const).map((side) => ({
    id: id + side,
    group: id + side,
    path: side === 'R' ? BACK : ([...BACK].reverse().map(([u, y]) => [-u, y]) as [number, number][]),
    depth: 2,
    clay: 'firm',
    look: 'own',
  }));
/** Wood, cut into mouthfuls of about one unit along it (or, `rows`, one upon the other). */
export function wood(id: string, u0: number, u1: number, y0: number, y1: number, rows = false): Block[] {
  const n = Math.max(1, Math.round(rows ? y1 - y0 : u1 - u0));
  return Array.from({ length: n }, (_, k) => {
    const at = (a: number, b: number, i: number) => a + ((b - a) * i) / n;
    return {
      id: `${id}${k}`,
      u0: rows ? u0 : at(u0, u1, k),
      u1: rows ? u1 : at(u0, u1, k + 1),
      y0: rows ? at(y0, y1, k) : y0,
      y1: rows ? at(y0, y1, k + 1) : y1,
      depth: 2,
      clay: 'firm' as const,
      look: 'wood',
      end: true,
    };
  });
}

const thing = (w: World, id: string) => w.things.find((t) => t.def.id === id)!;
export const slowOf = (w: World, id: string): Slow => {
  const t = thing(w, id);
  return (t.data.slow ??= {
    u: t.def.u,
    y: t.def.y,
    dir: 1,
    s: 'sleep',
    t: 0,
    long: 0,
    mouth: [],
    n: 0,
    full: 0,
    fall: 0,
    rest: 0,
    turning: 0,
  } satisfies Slow) as Slow;
};
export const noseOf = (b: Slow) => b.u + b.dir * SLOW.nose;
export const ridesIt = (w: World, id: string) => w.hero.on === `${id}R` || w.hero.on === `${id}L`;
const be = (b: Slow, s: Slow['s'], long = 0) => {
  b.s = s;
  b.t = 0;
  b.long = long;
};
export const sayOf =
  (w: World, d: Pick<Den, 'shell'>, b: Slow) =>
  (id: string, power = 0.8) =>
    w.events.push({ type: 'slow', id, shell: d.shell, u: noseOf(b), y: b.y + 0.8, power });

/** Put somewhere else at once: he has been set back, and so has it. */
export function putSlow(w: World, d: Den, at: Partial<Slow>) {
  Object.assign(slowOf(w, d.id), { mouth: [], n: 0, fall: 0, rest: 0, turning: 0, t: 0, long: 0, ...at });
}
export function wake(w: World, d: Den) {
  const b = slowOf(w, d.id);
  if (b.s !== 'sleep') return;
  be(b, 'stay');
  sayOf(w, d, b)('wake', 1);
}

/** What is right before its mouth. */
const isBefore = (b: Slow, o: { u: number; y: number }, reach: number) => {
  const d = (o.u - b.u) * b.dir;
  return d > SLOW.nose - 0.9 && d < SLOW.nose + reach && o.y > b.y - 0.5 && o.y < b.y + 1.25;
};
const isUnder = (b: Slow, o: { u: number; y: number }) =>
  Math.abs(o.u - b.u) < SLOW.nose + 0.1 && o.y > b.y - 0.5 && o.y < b.y + 1.25;
function takeClay(w: World, d: Den, b: Slow) {
  const m = mindOf(w),
    got = w.chunks.filter(
      (l) =>
        l.shell === d.shell &&
        l.state === 'stuck' &&
        l.t > 0.15 &&
        (isBefore(b, l, 0.5) || (d.sweeps && isUnder(b, l))),
    );
  if (!got.length) return;
  const n = got.reduce((s, l) => s + (l.n ?? 1), 0);
  const [first, each] = d.savours ?? SAVOUR;
  if (b.s === 'sleep') sayOf(w, d, b)('wake', 1);
  if (b.s !== 'chew') be(b, 'chew', first);
  b.long += n * each;
  for (const l of got) {
    // (on its way home already, only not yet: so nothing that happens to him meanwhile can lose it)
    goHome(m, l, 60);
    b.mouth.push(l.id);
  }
  b.n += n;
  sayOf(w, d, b)('take', clamp(n / 5, 0.4, 1));
}
const inMouth = (w: World, b: Slow) => w.chunks.filter((l): l is Chunk => b.mouth.includes(l.id));
/** Up it comes. */
export function burp(w: World, d: Den) {
  const b = slowOf(w, d.id),
    m = mindOf(w);
  if (!b.mouth.length) return;
  inMouth(w, b).forEach((l, k) => {
    l.u = noseOf(b);
    l.y = b.y + 1;
    goHome(m, l, 0.05 * k);
  });
  b.mouth = [];
  b.n = 0;
  sayOf(w, d, b)('burp', 1);
}

/** Along or up by so much, as far as there is no wood in its way. Returns the wood that is. */
function push(w: World, d: Den, b: Slow, du: number, dy: number): Block | undefined {
  const u = b.u + du,
    y = b.y + dy,
    // looking either way it takes up as much room
    lo = u - (b.dir > 0 ? SLOW.tail : SLOW.nose),
    hi = u + (b.dir > 0 ? SLOW.nose : SLOW.tail),
    hit = d.wood.find(
      (c) => !isGone(w, c.id) && c.u0 < hi - 0.02 && c.u1 > lo + 0.02 && c.y0 < y + SLOW.high - 0.02 && c.y1 > y + 0.02,
    );
  if (!hit) {
    b.u = u;
    b.y = y;
  }
  return hit;
}
/** It turns round on the spot, and whoever rides shuffles along to where its back will be. Returns true once it looks that way. */
function turned(w: World, d: Den, b: Slow, dir: 1 | -1, dt: number): boolean {
  if (b.dir === dir) return true;
  const h = w.hero,
    rides = ridesIt(w, d.id);
  if (b.turning === 0) sayOf(w, d, b)('turn', 0.5);
  b.turning += dt;
  if (rides) {
    const x = (h.u - b.u) * dir;
    h.u += (clamp(x, -2.1, 0.9) - x) * dir * Math.min(1, dt * 9);
  }
  if (b.turning < TURNS) return false;
  b.turning = 0;
  b.dir = dir;
  if (rides) h.on = d.id + (dir > 0 ? 'R' : 'L');
  return true;
}
function move(w: World, d: Den, b: Slow, want: NonNullable<Want>, dt: number) {
  const say = sayOf(w, d, b),
    du = want.u - b.u,
    dy = (want.y ?? b.y) - b.y,
    v = d.speed ?? PLODS;
  let hit: Block | undefined;
  if (Math.abs(du) > 0.03) {
    if (!turned(w, d, b, du > 0 ? 1 : -1, dt)) return;
    hit = push(w, d, b, clamp(du, -v * dt, v * dt), 0);
  } else if (Math.abs(dy) > 0.01) hit = push(w, d, b, 0, clamp(dy, -CLIMBS * dt, CLIMBS * dt));
  else {
    if (want.dir && !turned(w, d, b, want.dir, dt)) return;
    if (b.s === 'go') be(b, 'stay');
    return;
  }
  if (hit) {
    be(b, 'bite', BITE);
    w.flags[`${d.id}bites`] = d.wood.indexOf(hit);
    say('bite');
  } else if (b.s !== 'go') be(b, 'go');
  else if (Math.floor(b.t * 1.6) !== Math.floor((b.t - dt) * 1.6)) say('plod', 0.5);
}
/** Its belly on the ground, on a ridge too. Off the end of one it goes plop. */
function settle(w: World, d: Den, b: Slow, dt: number) {
  const g = groundAt(w, d.shell, b.u, 0.2, b.y - 9, b.y + 0.5),
    y = g && !g.id.startsWith('chunk') && !g.id.startsWith(d.id) ? g.y : b.y;
  if (y > b.y) b.y = Math.min(y, b.y + 4 * dt);
  else if (y < b.y - 0.02) {
    b.fall += 22 * dt;
    b.y = Math.max(y, b.y - b.fall * dt);
    if (b.y === y && b.fall > 5) sayOf(w, d, b)('plop', 1);
  }
  if (b.y <= y + 0.02) b.fall = 0;
}

/** One step of it. `want`: where to; nothing: it stays and dozes. */
export function runSlow(w: World, d: Den, want: Want, dt: number) {
  const b = slowOf(w, d.id),
    h = w.hero,
    m = mindOf(w),
    say = sayOf(w, d, b),
    before = { u: b.u, y: b.y },
    // (tucked in for good: nothing wakes it any more)
    isGoneToSleep = b.s === 'sleep' && b.long === Infinity,
    isHere = !isGoneToSleep && h.shell === d.shell && !['held', 'lost', 'door'].includes(h.mode);
  b.t += dt;
  b.full = Math.max(0, b.full - dt);
  b.rest = Math.max(0, b.rest - dt);
  if (!isGoneToSleep && !['taste', 'wax'].includes(b.s)) takeClay(w, d, b);
  // him: not from behind, not while he rides, and not with its mouth full
  const isNear = isHere && !ridesIt(w, d.id) && isBefore(b, { u: h.u, y: h.y + 0.1 }, 0.55);
  if (isNear && b.full === 0 && ['sleep', 'stay', 'go', 'bite'].includes(b.s)) {
    if (b.s === 'sleep') say('wake', 1);
    be(b, 'gape', GAPE);
    say('gape', 1);
  }
  if (b.s === 'chew') {
    if (d.warm !== undefined && Math.abs(d.warm - b.u) < 7) b.u += clamp(d.warm - b.u, -1.3 * dt, 1.3 * dt);
    for (const l of inMouth(w, b)) {
      l.u = b.u + b.dir * 1.1;
      l.y = b.y + 0.4;
    }
    // (he calls, and it lets go of it at once)
    if (w.events.some((e) => e.type === 'call') || !inMouth(w, b).length) b.long = Math.min(b.long, b.t + 0.25);
    if (Math.floor(b.t * 2.2) !== Math.floor((b.t - dt) * 2.2)) say('chew', 0.6);
    if (b.t >= b.long) {
      burp(w, d);
      be(b, 'stay');
    }
  } else if (b.s === 'gape') {
    if (b.t >= b.long) {
      if (isNear) {
        be(b, 'taste', CHEWS);
        setMode(h, 'held');
        h.on = null;
        h.act = null;
        say('snap', 1);
      } else {
        be(b, 'stay');
        say('snap', 0.5);
      }
      b.full = 1.2;
    }
  } else if (b.s === 'taste') {
    const nibble = Math.floor(b.t * 6) % 2;
    if (h.mode !== 'held') be(b, 'stay');
    else {
      h.vx = h.vy = 0;
      h.squash = 0.5 + 0.4 * nibble;
      h.u = damp(h.u, b.u + b.dir * 1.5, 14, dt);
      h.y = damp(h.y, b.y + 0.35, 14, dt);
      if (Math.floor(b.t * 3) !== Math.floor((b.t - dt) * 3)) say('chew', 1);
      if (b.t >= b.long) {
        say('spit', 1);
        throwOver(w, { u: b.u - b.dir * 0.4, y: b.y + SLOW.hump, over: 1 });
        b.full = 2.2;
        b.rest = 1;
        be(b, 'stay');
      }
    }
  } else if (b.s === 'bite') {
    if (b.t >= b.long) {
      const c = d.wood[w.flags[`${d.id}bites`] ?? 0];
      if (c) {
        m.crumbled[c.id] = GONE;
        w.events.push({ type: 'crumble', id: c.id, shell: d.shell, u: noseOf(b), y: (c.y0 + c.y1) / 2, clay: 'dry' });
      }
      be(b, 'go');
    }
  } else if (b.s !== 'sleep' && b.s !== 'wax') {
    // (he lies before its nose: it does not walk over him, it waits until it can taste him)
    if (isNear) be(b, 'stay');
    else if (want && b.rest === 0) move(w, d, b, want, dt);
    else if (b.s === 'go') be(b, 'stay');
  }
  if (d.walks && b.s !== 'taste') settle(w, d, b, dt);
  // its back goes where it goes
  for (const side of ['R', 'L'] as const) {
    const G = w.groups[d.id + side],
      isIt = (side === 'R') === b.dir > 0;
    if (!G) continue;
    G.vu = isIt ? (b.u - before.u) / dt : 0;
    G.vy = isIt ? (b.y - before.y) / dt : 0;
    G.du = b.u;
    G.dy = isIt ? b.y : PARKED;
  }
  const t = thing(w, d.id);
  t.u = b.u;
  t.y = b.y;
}
/** It sits under wax, or nods off, for so long (or for good). */
export const sit = (w: World, d: Den, s: 'wax' | 'sleep', long: number) => {
  burp(w, d);
  be(slowOf(w, d.id), s, long);
};
