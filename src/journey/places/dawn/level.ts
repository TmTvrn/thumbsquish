/** The Morning After: the end of the game, and nothing in it wants anything from him. He walks up a hill in the first sun, and whoever he met on the way is there already or comes along: the slow one is asleep across the path and only yawns when he climbs over it, a copper leaf hangs there to be rung, the littlest burr hops after him.
 * Once more a big foot comes down on him, just as at the very beginning. It sees him in time.
 * On top is a hollow with his shape, beside the big one. He sits down, the others arrive, and the sun comes up. */
import type { Block, Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { emit, setMode } from '../../../rules/mind';
import { homeOf, onward, settle } from '../../level/cup';
import { check, hollow, land, ledge, wall, type Stretch } from '../../level/stretch';
import { leaf, runLeaves } from '../../wax/leaf';
import { putSlow, slowDef } from '../../wax/slow';

export const ID = 'dawn';
const body = (id: string, u0: number, u1: number, y1: number): Block => wall(id, u0, u1, -7, y1);
/** The ways up: from here on it is so high. */
const STEPS: [number, number][] = [
  [-15, 0],
  [9.4, 0.7],
  [19.4, 1.4],
  [36.5, 0.9],
  [50.5, 1.8],
  [53.8, 2.7],
];
export const groundOf = (u: number) => STEPS.reduce((y, [a, b]) => (u >= a ? b : y), 0);
/** Where the slow one sleeps, how long it is, and how high its back. */
export const SLOW = { u: 13.9, half: 1.9, y: 2.25 },
  LEAF = { u: 24.6, y: 4.5 },
  BURR = 32.4,
  /** where the foot comes down, and where it goes instead */ FOOT = 43.6,
  ASIDE = 47.9,
  /** the slow one itself, as in its own level (wax/slow.ts), but nobody asks it for anything */ OLD = {
    shell: ID,
    id: 'da_old',
    wood: [],
  },
  CUP = { shell: ID, u: 62, y: 2.62, r: 1.1, rim: 2.7 },
  BIG = 66.2,
  LAST = 72.6;
export const shell: Shell = land(ID, {
  floor: -9,
  ledges: [
    // over its paw onto its back
    ledge('da_slow', [[SLOW.u - SLOW.half, SLOW.y - 0.12], [SLOW.u, SLOW.y], [SLOW.u + SLOW.half, SLOW.y - 0.12]], { group: 'da_slow', look: 'none' }), // prettier-ignore
    ledge('da_perch', [[4.6, 3.3], [7.2, 3.3]]), // prettier-ignore
    ledge('da_high', [[29.4, 5.5], [31.8, 5.5]]), // prettier-ignore
  ],
  blocks: [
    wall('left', -20, -14, -7, 14),
    ...STEPS.map(([u, y], i) => body(`da_g${i}`, u, STEPS[i + 1]?.[0] ?? 78, y)),
    body('da_stone', 27, 28.6, 2.7),
    wall('right', 73.4, 78, 0, 14),
  ],
});
export const things: ThingDef[] = [
  slowDef(OLD, SLOW.u, 0.7),
  check(ID, -9.6),
  check(ID, 20.6, 1.4, '2'),
  check(ID, 38, 0.9, '3'),
  { id: 'da_cap', kind: 'sponge', shell: ID, u: 2.4, y: 0.12, w: 1.8 },
  leaf(ID, 'da_leaf', LEAF.u, LEAF.y, 67),
  hollow(ID, 1, 6.2, 3.3),
  hollow(ID, 2, 30.8, 5.5),
];

/** The foot, in seconds: a shadow, it comes down, it sees him, it holds still, it goes over him on tiptoe and is put down, it is off. */
export const SHADOW = 0.3,
  DOWN = 1.35,
  SEES = 1.5,
  MOVES = 3.1,
  PUTS = 4.5,
  OFF = 5.7,
  GONE = 7;
export const footOf = (w: World) => w.flags.da_foot ?? 0;
/** Where its sole is: [u, y]. Twice as high as he is, just before it would have been him. */
export function footAt(t: number): [number, number] {
  const k = clamp((t - MOVES) / (PUTS - MOVES), 0, 1);
  if (t < DOWN - 0.2) return [FOOT, 14 - 5 * clamp((t - SHADOW) / 0.5, 0, 1)];
  if (t < DOWN) return [FOOT, 9 - 7.1 * ((t - DOWN + 0.2) / 0.2) ** 2];
  // caught itself: it swings on a little
  if (t < MOVES) return [FOOT, 1.9 + 0.35 * Math.exp(-(t - DOWN) * 3) * Math.sin((t - DOWN) * 14)];
  if (t < OFF) return [FOOT + (ASIDE - FOOT) * k * k * (3 - 2 * k), Math.max(0, 1.9 * (1 - k ** 3) + 1.3 * Math.sin(k * Math.PI))]; // prettier-ignore
  return [ASIDE, 13 * clamp((t - OFF) / 1.2, 0, 1) ** 1.6];
}
function foot(w: World, dt: number) {
  const h = w.hero,
    f = w.flags;
  if (!footOf(w)) {
    if (h.u < FOOT || h.u > FOOT + 2 || !h.on || h.mode !== 'ground') return;
    f.da_foot = 0.001;
  }
  if (footOf(w) >= GONE) return;
  const was = footOf(w),
    t = (f.da_foot = Math.min(GONE, was + dt)),
    now = (at: number) => was < at && t >= at,
    at = { shell: ID, u: footAt(t)[0], y: groundOf(FOOT) };
  if (t < PUTS + 0.25) {
    h.mode = 'held';
    h.vx = h.vy = 0;
    h.u = damp(h.u, FOOT, 8, dt);
    h.y = groundOf(FOOT);
    h.on = 'da_g3';
    h.look = { shell: ID, u: footAt(t)[0], y: footAt(t)[1] + 1.4 };
    // he makes himself small, and waits for it
    const small = t > SHADOW + 0.2 && t < MOVES + 0.4 ? (t > DOWN ? 0.62 : 0.4) : 0;
    h.squash = damp(h.squash, small, 14, dt);
    w.shot = { shell: ID, u: FOOT + 1.6, y: 3.7, view: 17, rate: 3 };
  }
  if (now(SHADOW)) w.events.push({ type: 'creak', id: 'giant-warn', ...at });
  if (now(DOWN)) emit(w, 'tremble', h, { power: 1 });
  if (now(SEES)) w.events.push({ type: 'eye', id: 'spot', ...at, y: 4, power: 0.8 });
  if (now(PUTS)) w.events.push({ type: 'land', id: 'giant', power: 0.25, ...at });
  if (now(PUTS + 0.25)) {
    h.look = null;
    h.squash = 0;
    h.on = null;
    h.vy = 5;
    setMode(h, 'air');
    w.shot = null;
  }
}

/** Where they are who come along. They only ever follow, and they are in no hurry. */
export const slowAt = (w: World) => w.flags.da_su ?? SLOW.u;
export const slowUp = (w: World) => w.flags.da_sup ?? 0;
export const burrAt = (w: World) => w.flags.da_bu ?? BURR;
function company(w: World, dt: number) {
  const h = w.hero,
    f = w.flags,
    G = w.groups.da_slow;
  // it wakes when he has gone over it, gets up, and comes after him
  if (!slowUp(w)) {
    G.dy = damp(G.dy, h.on === 'da_slow' ? -0.16 : 0.05 * Math.sin(w.t * 1.4), 8, dt);
    if (h.u > SLOW.u + 4.5 && h.on) f.da_sup = 0.001;
  } else {
    f.da_sup = slowUp(w) + dt;
    G.dy = -40;
    const to = homeOf(w) > 0 ? CUP.u - 4.9 : Math.min(h.u - 4.5, CUP.u - 7),
      // once he sits there, nobody waits for it for a whole minute
      speed = Math.max(homeOf(w) > 0 ? 2 : 1.25, (to - slowAt(w)) / 7);
    if (slowUp(w) > 1.6) f.da_su = slowAt(w) + clamp(to - slowAt(w), 0, speed * dt);
  }
  // (as it is drawn: asleep, awake where it stands, or on its way)
  const was = f.da_ou ?? SLOW.u,
    now = slowAt(w),
    s = !slowUp(w) ? 'sleep' : now - was > 1e-4 ? 'go' : 'stay',
    y = damp(f.da_oy ?? groundOf(SLOW.u), groundOf(now + 0.6), 7, dt),
    q = w.things.find((t) => t.def.id === OLD.id)?.data.slow as { s: string; t: number } | undefined;
  if (q?.s !== s) putSlow(w, OLD, { s, u: now, y, long: s === 'sleep' ? Infinity : 0 });
  else Object.assign(q!, { u: now, y, t: q!.t + dt });
  f.da_ou = now;
  f.da_oy = y;
  if (!f.da_met) {
    if (Math.abs(h.u - BURR) < 3.4 && Math.abs(h.y - groundOf(BURR)) < 3) {
      f.da_met = w.t;
      w.events.push({ type: 'eye', id: 'plead', shell: ID, u: BURR, y: 2, power: 0.4 });
    }
  } else if (w.t - f.da_met > 0.9) {
    const to = homeOf(w) > 0 ? CUP.u - 1.75 : h.u - 1.7 * (h.face || 1);
    if (Math.abs(to - burrAt(w)) > 0.3) f.da_bu = burrAt(w) + clamp(to - burrAt(w), -4.6 * dt, 4.6 * dt);
  }
}

/** Seconds since he sat down; and how far the sun is up, 0 to 1. */
export const endOf = (w: World) => w.flags.da_end ?? 0;
export const sunOf = (w: World) => clamp((endOf(w) - 2) / 8, 0, 1);
/** Letter n of the last words comes into the picture, and is where it belongs 3.2 s after that. */
export const letterAt = (n: number) => 7.5 + 0.45 * n;
const lettered = (n: number) => letterAt(n) + 2.2;
/** So long they sit there, before the title comes of itself. */
export const LONG = 26;
export function rules(w: World, dt: number) {
  const h = w.hero;
  if (h.shell !== ID || !w.groups.da_slow) return;
  runLeaves(w, ID, dt);
  foot(w, dt);
  company(w, dt);
  settle(w, dt, CUP);
  if (homeOf(w) > 0) {
    const was = endOf(w),
      t = (w.flags.da_end = was + dt);
    // each letter says so when it has got there
    for (let n = 0; n < 6; n++)
      if (was < lettered(n) && t >= lettered(n))
        w.events.push({ type: 'eye', id: 'letter', n, shell: ID, u: CUP.u - 4 + 1.7 * n, y: 9 });
    if (h.act === 'home') {
      h.look = endOf(w) < 4 ? { shell: ID, u: BIG - 2, y: 4.6 } : { shell: ID, u: 60, y: 9 };
      const k = clamp((endOf(w) - 1.5) / 8, 0, 1);
      w.shot = { shell: ID, u: CUP.u, y: 5 + 1.8 * k, view: 15 + 12 * k, rate: 1.1 };
      if (endOf(w) > LONG && !w.flags.again) {
        // they stay; the picture goes
        w.flags.again = 1;
      }
    } else if (w.shot?.shell === ID) {
      w.shot = null;
      h.look = null;
    }
  }
  onward(w, { shell: ID, u: LAST, y: groundOf(LAST) });
}
export const level: Stretch = { id: ID, shell, things, start: { u: -9.6, y: 0.1 }, out: { u: LAST, y: 2.72 }, rules }; // prettier-ignore
