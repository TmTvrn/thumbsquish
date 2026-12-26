/** The big one that lives in the heart of the wool. It is all hooks, and wants everything soft: whoever comes in a coat of wool, its hook sticks in the coat, and its thread goes where he goes. Once round it, under it and back over it, and it is wound up a turn.
 *   The first turn: only that.
 *   The second: it wants the cushions too, and has them. But it is out of breath by now, and its breath rises on either side of it, in turn: that carries a ball of fluff up as well as any cushion.
 *   The third: it spits the cushions out again, and pulls the floor from under itself. What is left is a net, and that bears nobody without a coat. And it heaves itself up and down on its thread: under it when it is up, over it when it is down.
 * Then it hangs in its own thread, and the end of that comes down as a loop. Whoever pulls it lifts the big one up out of its nest; and it finds that, all wound up like this, it is soft at last. */
import { clamp, damp, smooth } from '../../../core/math';
import type { World } from '../../../core/world';
import { heightOf, hurt, weightAt } from '../../../rules';
import { shed } from '../../../rules/hero/fluff';
import { mindOf } from '../../../rules/mind';
import { burrOf, runBurrs, type Burr } from '../../felt/burrs';
import { knit, type Gust } from '../../felt/rules';

export const C = { u: 26, y: 3.4 },
  /** So near its middle one is in its hooks. */ TOUCH = 1.35,
  ROUNDS = 3,
  /** It opens its eye for so long before it does anything; it reels for so long after each turn. */ WAKES = 1.8,
  REELS = 3.2,
  /** The hole in the floor: from here to there. */ HOLE = [21.8, 30.2] as const,
  LOOP = { u: 40, y: 0.3, w: 2 },
  /** How far the loop lifts it. */ UP = 6.4,
  AWAY = -90;
export const roundOf = (w: World) => w.flags.ne_round ?? 0;
export const isAwake = (w: World) => (w.flags.ne_awake ?? 0) >= WAKES;
export const isReeling = (w: World) => (w.flags.ne_reels ?? 0) > 0;
/** It hangs there tied up, and only wants pulling. */
export const isBound = (w: World) => roundOf(w) >= ROUNDS && !isReeling(w);
/** How far it is from where it hangs, up or down. */
export const HEAVE = { high: 0.85, period: 5.6 };
export const heaveOf = (w: World, t = w.flags.ne_heaves ?? 0) =>
  HEAVE.high * Math.sin((t / HEAVE.period) * 2 * Math.PI);
/** 0..1: how far it has been pulled up. */
export const pulledOf = (w: World) => w.flags.ne_pull ?? 0;
export const isWon = (w: World) => pulledOf(w) >= 1;
const fights = (w: World) => isAwake(w) && !isReeling(w) && roundOf(w) < ROUNDS;
export const BIG: Burr = {
  id: 'ne_big',
  ...C,
  r: 1.9,
  reach: 13,
  fling: [-7, 5],
  aims: (w) => [1.2, 1.05, 0.9][roundOf(w)] ?? 1,
  isOff: (w) => !fights(w),
};
/** The floor it sits over, knitted; it pulls it in from the middle. */
export const FLOOR = knit('ne_floor', [[[HOLE[0], 0], [HOLE[1], 0]]], 0.7); // prettier-ignore
type Tell = (id: string, power?: number) => void;
/** The second round: up past it, first on one side, then on the other. So strong that it lifts all of him. */
export const BREATH: Gust[] = [-1, 1].map((side) => ({
  id: `ne_breath${side}`,
  u0: C.u + (side < 0 ? -8.6 : 2.2),
  u1: C.u + (side < 0 ? -2.2 : 8.6),
  y0: -0.3,
  y1: 9,
  x: 0,
  y: 16,
  period: 6.8,
  at: side < 0 ? 0 : 3.4,
  blow: 4,
  flag: 'ne_wind',
}));
/** The cushions on either side: how far from its middle. */
export const CUSHIONS = [7.7, 4.6] as const;
/** 0..1: how far they are on their way to it. It has them in the second round, and gives them back. */
const PULL = 1.1;
function cushions(w: World, say: Tell) {
  const round = roundOf(w),
    left = isReeling(w) ? w.flags.ne_reels : 0,
    late = clamp(1 - left / PULL, 0, 1),
    has = round === 1 ? late : round === 2 ? 1 - late : 0,
    had = w.flags.ne_has ?? 0;
  if (has === had) return;
  w.flags.ne_has = has;
  if (has === 1) {
    burrOf(w, BIG).wig++;
    say('burrhug');
  }
  if (had === 1) say('burrspit');
  const k = smooth(0, 1, has);
  for (const t of w.things)
    if (t.def.id.startsWith('ne_felt') && t.def.id !== 'ne_felt0') {
      t.u = t.def.u + (C.u - t.def.u) * k;
      t.y = has === 1 ? -40 : t.def.y + (C.y - t.def.y) * k + 1.5 * Math.sin(k * Math.PI);
    }
}
export function boss(w: World, dt: number) {
  const h = w.hero,
    m = burrOf(w, BIG),
    f = w.flags,
    isHere = h.shell === 'nest' && h.mode !== 'lost' && h.mode !== 'door',
    say = (id: string, power = 1) => w.events.push({ type: 'gear', id, shell: 'nest', ...C, power, n: 1 });
  f.ne_heaves = fights(w) && roundOf(w) === ROUNDS - 1 ? (f.ne_heaves ?? 0) + dt : 0;
  BIG.y = C.y + heaveOf(w) + UP * smooth(0, 1, pulledOf(w));
  // somebody is in its nest
  if (!isAwake(w) && isHere && (f.ne_awake || h.u > 15)) {
    if (!f.ne_awake) say('burrsee');
    f.ne_awake = (f.ne_awake ?? 0) + dt;
    if (isAwake(w)) say('burrlock');
  }
  runBurrs(w, dt, 'nest', [BIG]);
  if (m.phase === 'tied' && !isReeling(w) && roundOf(w) < ROUNDS) {
    f.ne_round = roundOf(w) + 1;
    f.ne_reels = REELS;
  }
  if (isReeling(w)) {
    f.ne_reels -= dt;
    if (f.ne_reels <= 0) {
      f.ne_reels = 0;
      m.turn = 0;
      if (roundOf(w) < ROUNDS) {
        m.phase = 'rest';
        m.t = 0;
        say('burrlock');
      } else say('burrsigh', 0.6);
    }
  }
  f.ne_wind = fights(w) && roundOf(w) === 1 ? 1 : 0;
  cushions(w, say);
  hole(w, dt, say);
  // in its hooks: it has the coat, and a pinch of him
  if (fights(w) && isHere && h.mode !== 'held' && h.safe <= 0) {
    const du = h.u - C.u,
      dy = clamp(BIG.y, h.y, h.y + heightOf(w)) - BIG.y;
    if (Math.hypot(du, dy) < TOUCH + 0.15) {
      if (shed(w, 'press')) m.wig++;
      hurt(w, C.u, BIG.id);
      say('burrhug');
    }
  }
  loop(w, dt, say);
}
function hole(w: World, dt: number, say: Tell) {
  const f = w.flags,
    isOpen = roundOf(w) === ROUNDS - 1 && !isReeling(w) && isAwake(w),
    was = f.ne_hole ?? 0,
    half = (HOLE[1] - HOLE[0]) / 2 + 0.4;
  if (!isOpen) {
    f.ne_hole = 0;
    return;
  }
  f.ne_hole = Math.min(half, was + 3.2 * dt);
  if (Math.floor(was) !== Math.floor(f.ne_hole)) say('ravel', 0.8);
  const { crumbled } = mindOf(w);
  for (const p of FLOOR) if (Math.abs((p.path[0][0] + p.path[1][0]) / 2 - C.u) < f.ne_hole) crumbled[p.id] = 0.5;
}
/** The end of its thread. Any clay in it pulls, more pulls faster, and what is pulled stays pulled. */
function loop(w: World, dt: number, say: Tell) {
  const G = w.groups.ne_loop,
    was = pulledOf(w);
  if (!isBound(w)) {
    G.dy = AWAY;
    G.vy = 0;
    return;
  }
  // it comes down from above
  if (G.dy === AWAY) G.dy = 9;
  const n = weightAt(w, { shell: 'nest', u: LOOP.u, y: LOOP.y + G.dy }, LOOP.w),
    want = n > 0 && G.dy < 0.3 ? -0.24 : 0,
    to = damp(G.dy, want, G.dy > 0.3 ? 2.2 : 8, dt);
  G.vy = (to - G.dy) / dt;
  G.dy = to;
  if (was >= 1 || n <= 0 || to > 0.3) return;
  w.flags.ne_pull = Math.min(1, was + (0.14 + (0.4 * n) / 13) * dt);
  if (Math.floor(was * 6) !== Math.floor(pulledOf(w) * 6)) say('burrwind', 0.2 + 0.6 * was);
  if (isWon(w)) say('burrsigh');
}
