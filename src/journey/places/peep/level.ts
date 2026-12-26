/** The Peepholes as the rules see them, between the cave and the sleeper: deep in the rock, and the big one has not given up. It goes along outside and puts its eye to one hole after another.
 * One idea, and everything it can be: what moves is seen. Stand still and it loses interest; go while it is not there. One hole it will not leave: a pinch in the eye, and it is screwed up for a while. Then a climb under its eye, a ride past its very lids for whoever can stand stock still, and a passage where it is faster than he is.
 * At the end it wants him so much that it comes in after him and is stuck, and its own stalk is his bridge.
 * Nothing is ever taken from him, and nobody can fall out of the world: being seen costs a few steps back. */
import type { Block, Ledge, Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { setMode } from '../../../rules/mind';
import { T } from '../../../rules/tuning';
import { weightAt } from '../../../rules/level/things';
import { check, hollow, land, ledge, wall, type Spot, type Stretch } from '../../level/stretch';

export const ID = 'peep';
const
  mass = (id: string, u0: number, u1: number, y0: number, y1: number): Block => ({ ...wall(id, u0, u1, y0, y1), end: true }), // prettier-ignore
  body = (id: string, u0: number, u1: number, y1: number, y0 = -7): Block => wall(id, u0, u1, y0, y1),
  shelf = (id: string, u0: number, u1: number, y: number, more: Partial<Ledge> = {}) => ledge(id, [[u0, y], [u1, y]], more); // prettier-ignore
/** The three floors, one above the other. */
export const LOW = 0,
  MID = 7.5,
  HIGH = 14.5;
export const LIFT: [number, number] = [43.05, 45.35],
  /** what it bears: he is thirteen */ BEARS = 10,
  RISE = HIGH - MID;
/** Where the stalk lies when it is stuck, from the ball at the edge to the hole. */
export const BRIDGE: [number, number][] = [
  [69.5, 15.5],
  [70.2, 15.7],
  [71, 15.5],
  [71.9, 15.15],
  [74, 15],
  [76.3, 15.25],
  [77.5, 15.5],
];
export const shell: Shell = land(ID, {
  floor: -9,
  ledges: [
    shelf('pe_l1', 28.1, 30.5, 1.5),
    shelf('pe_l2', 31.2, 33.8, 3),
    shelf('pe_l3', 27.8, 30.4, 4.5),
    shelf('pe_l4', 31.1, 33.7, 6),
    shelf('pe_lift', LIFT[0], LIFT[1], MID, { group: 'pe_lift' }),
    ledge('pe_stalk', BRIDGE, { group: 'pe_stalk', look: 'none' }),
  ],
  blocks: [
    wall('left', -13, -9.6, -7, 14),
    body('pe_low1', -9.6, 11, LOW),
    // two steps up and a hole: where he has to jump, he cannot stop
    body('pe_step1', 8.2, 9.6, 1),
    body('pe_hole1', 11, 12.8, -1.2),
    body('pe_low2', 12.8, 34, LOW),
    body('pe_step2', 18, 20.4, 0.9),
    mass('pe_roof1', -9.6, 26, 4.7, 5.9),
    mass('pe_roof2', -9.6, 22.4, 5.9, 16),
    mass('pe_roof3', 22.4, 26, 7.9, 16),
    // the shaft goes up between them
    { ...body('pe_mid', 34, 43, MID), end: false },
    mass('pe_roof4', 26, 42.8, 10.5, 11.7),
    mass('pe_roof5', 26, 39.2, 11.7, 22),
    mass('pe_roof6', 39.2, 42.8, 13.6, 22),
    body('pe_pit', 43, 45.4, MID - 0.35),
    { ...body('pe_high1', 45.4, 58, HIGH), end: true },
    body('pe_step3', 53, 54.6, HIGH + 1, HIGH - 1),
    body('pe_hole2', 58, 59.8, HIGH - 1.2),
    body('pe_high2', 59.8, 70, HIGH),
    // the chasm: too wide, but not deep, and there is a way back up
    body('pe_way1', 70, 71.4, HIGH - 1.3),
    body('pe_way2', 71.4, 72.8, HIGH - 2.6),
    body('pe_chasm', 72.8, 79, HIGH - 3.9),
    { ...body('pe_far', 79, 92, HIGH), end: true },
    mass('pe_roof7', 42.8, 80.5, 19.4, 26),
    wall('right', 86.35, 92, 0, 26),
  ],
});
/** A hole in the rock with its eye before it. */
export interface Hole {
  u: number;
  y: number;
  /** what it sees from here: u0, u1, and from this high to that */ sees: [number, number, number, number];
  /** it comes to this one while he is in here */ zone: [number, number, number, number];
  /** a bump shakes him back to here. Without it he is only knocked off */ back?: number;
  /** seconds: until it looks, looks for so long, stays away */ beat: [number, number, number];
  /** how much longer than elsewhere he may move before it is sure */ slow?: number;
  /** it does not lose interest here */ stares?: boolean;
}
export const HOLES: Hole[] = [
  { u: 2, y: 2.45, sees: [-1.4, 5.4, -1, 4.6], zone: [-5.2, 6.3, -2, 4.7], back: -2.4, beat: [0.8, 2.6, 2.2] },
  { u: 10.6, y: 2.75, sees: [7, 14.1, -2, 4.6], zone: [6.3, 14.4, -2, 4.7], back: 6.1, beat: [0.7, 2.6, 2.2] },
  { u: 19.2, y: 2.75, sees: [15.7, 22.7, -1, 4.6], zone: [14.4, 24.2, -2, 4.7], back: 15.2, beat: [0.5, 9e9, 0], stares: true }, // prettier-ignore
  { u: 30.8, y: 4.4, sees: [26, 34, 1.2, 7.3], zone: [25.4, 34.4, -1, 10.4], beat: [1, 2.4, 3.2], slow: 1.9 },
  { u: 44.2, y: 11, sees: [42.4, 46, 8.1, 14.2], zone: [40, 46, 7, 14.3], back: 40.6, beat: [0.5, 9e9, 0], stares: true }, // prettier-ignore
  { u: 50.4, y: 17.1, sees: [47.4, 53, 14, 19.4], zone: [46.6, 53.4, 14, 19.4], back: 46.6, beat: [0.7, 1.9, 1.8] },
  { u: 56.2, y: 17.2, sees: [53.4, 59.2, 13, 19.4], zone: [53.4, 59.8, 13, 19.4], back: 52.4, beat: [0.6, 1.8, 1.7] },
  { u: 62.6, y: 17.1, sees: [60, 65.6, 14, 19.4], zone: [59.8, 66.2, 13, 19.4], back: 59.4, beat: [0.6, 1.8, 1.7] },
  // the last one is wide enough for it
  { u: 76.6, y: 16.7, sees: [66.8, 70.5, 14, 19.4], zone: [66.2, 90, 5, 19.4], beat: [0.7, 9e9, 0], stares: true },
];
const LAST = HOLES.length - 1;
/** What it is doing. */
export const GONE = 0,
  COMING = 1,
  LOOKS = 2,
  /** poked */ SHUT = 3,
  /** at the last hole only: it takes aim, shoots in, is stuck, is out again */ AIMS = 4,
  STUCK = 5,
  FREE = 6;
export const SHUT_FOR = 3.8,
  AIMS_FOR = 0.85,
  /** lying still for so long, it loses interest */ CALM = 0.85;
export const things: ThingDef[] = [
  check(ID, -5.6),
  check(ID, 15.2, LOW, '2'),
  check(ID, 24.6, LOW, '3'),
  check(ID, 36, MID, '4'),
  check(ID, 47, HIGH, '5'),
  check(ID, 66.2, HIGH, '6'),
  check(ID, 80.6, HIGH, '7'),
  // off to the side in the shaft; and beside the lift, for whoever dares to hop off under its eye
  hollow(ID, 1, 24.2, 5.9),
  hollow(ID, 2, 40.9, 11.7),
  // a quick throw bends to where an eye would be
  ...HOLES.slice(0, LAST).map((q, i): ThingDef => ({ id: `pe_hole${i}`, kind: 'leaf', shell: ID, u: q.u, y: q.y - 0.75 })), // prettier-ignore
];
export const from = { u: -7.2, y: LOW + 0.02 },
  out = { u: 85.6, y: HIGH + 0.02 };

export const holeOf = (w: World) => w.flags.pe_at ?? 0;
export const doing = (w: World) => w.flags.pe_do ?? GONE;
export const since = (w: World) => w.flags.pe_t ?? 0;
/** 0 to 1: how sure it is that something moved. */
export const suspects = (w: World) => clamp((w.flags.pe_seen ?? 0) / notice(w), 0, 1);
/** The smaller he is, the longer it takes to notice him. */
const notice = (w: World) =>
  0.32 * (1 + 2.6 * (1 - Math.min(13, w.hero.size) / 13) ** 2) * (HOLES[holeOf(w)].slow ?? 1);
const within = (s: Spot, [a, b, c, d]: Hole['sees']) => s.u > a && s.u < b && s.y > c && s.y < d;
const say = (w: World, id: string, power = 1) => {
  const q = HOLES[holeOf(w)];
  w.events.push({ type: 'eye', id, shell: ID, u: q.u, y: q.y, power });
};
const become = (w: World, what: number) => {
  Object.assign(w.flags, { pe_do: what, pe_t: 0, pe_seen: 0, pe_calm: 0 });
  if (what === COMING) say(w, 'spot', 0.6);
  if (what === LOOKS) say(w, 'look');
  if (what === SHUT) say(w, 'poke');
  if (what === AIMS) say(w, 'spot');
};
/** Is this the time to keep still? */
export const isWatched = (w: World) => {
  const now = doing(w),
    q = HOLES[holeOf(w)];
  return holeOf(w) < LAST && now === LOOKS && within(w.hero, q.sees);
};
function knock(w: World, vx: number, vy: number, power = 0.6) {
  const h = w.hero;
  h.aim = null;
  h.wind = 0;
  h.act = null;
  h.vx = vx;
  h.vy = vy;
  h.on = null;
  setMode(h, 'hurt');
  w.events.push({ type: 'hurt', id: 'bump', shell: ID, u: h.u, y: h.y, power });
  w.events.push({ type: 'land', shell: ID, u: HOLES[holeOf(w)].u, y: h.y, id: 'giant', power: 1 });
}
/** It pounds on the rock, and he is shaken back. */
function bump(w: World) {
  const h = w.hero,
    q = HOLES[holeOf(w)];
  if (q.back === undefined) knock(w, h.u > q.u ? 2.5 : -2.5, 2);
  else {
    knock(w, -clamp((h.u - q.back) / T.hurtTime, 2, 12), 2.2);
    w.flags.pe_knock = w.t + T.hurtTime;
  }
  Object.assign(w.flags, { pe_seen: 0, pe_calm: 0, pe_safe: w.t + T.hurtTime + 0.7, pe_bumps: (w.flags.pe_bumps ?? 0) + 1 }); // prettier-ignore
}
function lift(w: World, dt: number) {
  const G = w.groups.pe_lift,
    h = w.hero,
    f = w.flags,
    stands = h.on === 'pe_lift',
    load = weightAt(w, { shell: ID, u: (LIFT[0] + LIFT[1]) / 2, y: MID + G.dy }, LIFT[1] - LIFT[0]),
    goes = stands && load <= BEARS && h.squash < 0.9;
  f.pe_empty = stands ? 0 : (f.pe_empty ?? 0) + dt;
  // slowly, slowly, past the eye. Too heavy: it gives a little
  const to = goes ? RISE : f.pe_empty > 1.6 && h.y < MID + 5.5 ? 0 : stands ? (G.dy < 0.3 ? -0.14 : 0) : G.dy,
    rate = goes ? 1.35 : 2.6,
    y = G.dy + clamp(to - G.dy, -rate * dt, rate * dt);
  const was = f.pe_goes ?? 0,
    now = goes && G.dy < RISE - 0.05 ? 1 : 0;
  if (now !== was) {
    f.pe_goes = now;
    w.events.push({ type: 'gear', id: now ? 'creak' : 'knock', shell: ID, u: 44.2, y: MID + G.dy, power: 0.8 });
  }
  G.vy = (y - G.dy) / dt;
  G.dy = y;
}
export function rules(w: World, dt: number) {
  const h = w.hero,
    f = w.flags,
    S = w.groups.pe_stalk;
  if (!S) return;
  const isHere = h.shell === ID && h.mode !== 'door' && h.mode !== 'lost';
  if (S.dy === 0 && doing(w) !== STUCK) S.dy = -40;
  if (!isHere) {
    f.pe_do = GONE;
    f.pe_t = 0;
    S.dy = -40;
    if (f.pe_on) h.look = null;
    f.pe_on = 0;
    return;
  }
  lift(w, dt);
  f.pe_t = since(w) + dt;
  const next = HOLES.findIndex((q) => within(h, q.zone));
  let now = doing(w);
  // he is somewhere else: it goes after him, outside
  if (next >= 0 && next !== holeOf(w) && now !== STUCK) {
    f.pe_was = holeOf(w);
    f.pe_at = next;
    become(w, (now = GONE));
    f.pe_t = -0.35;
  }
  const q = HOLES[holeOf(w)],
    [comes, looks, stays] = q.beat;
  if (holeOf(w) === LAST) return last(w, dt, now);
  if (now === GONE && next >= 0 && f.pe_t > (f.pe_first === holeOf(w) + 1 ? stays : 0)) {
    f.pe_first = holeOf(w) + 1;
    become(w, (now = COMING));
  } else if (now === COMING && f.pe_t > comes) become(w, (now = LOOKS));
  else if (now === SHUT && f.pe_t > SHUT_FOR) become(w, (now = q.stares ? LOOKS : GONE));
  else if (now === LOOKS && f.pe_t > looks) become(w, (now = GONE));
  if (now === LOOKS && h.mode !== 'hurt') {
    // (what carries him does not count: only what he does himself)
    const speed = Math.hypot(h.vx, h.vy),
      isSeen = within(h, q.sees) && speed > 0.7 && w.t > (f.pe_safe ?? 0);
    f.pe_seen = isSeen ? (f.pe_seen ?? 0) + dt : Math.max(0, (f.pe_seen ?? 0) - dt * 0.7);
    f.pe_calm = speed < 0.3 ? (f.pe_calm ?? 0) + dt : 0;
    if (f.pe_seen > notice(w)) bump(w);
    else if (!q.stares && f.pe_calm > CALM) {
      say(w, 'bored');
      become(w, (now = GONE));
    }
  }
  // a pinch in the eye
  if (now === LOOKS || now === COMING)
    for (const l of w.chunks)
      if (l.shell === ID && l.state === 'fly' && Math.hypot(l.u - q.u, l.y - q.y) < 1.15) {
        l.vx *= -0.25;
        l.vy = 1.5;
        become(w, (now = SHUT));
        break;
      }
  if (f.pe_knock && w.t >= f.pe_knock) {
    f.pe_knock = 0;
    h.vx = 0;
  }
  gaze(w, now === LOOKS || now === COMING || now === SHUT ? q : null);
}
/** He cannot take his eyes off it either. */
function gaze(w: World, at: Spot | null) {
  if (at) w.hero.look = { shell: ID, u: at.u, y: at.y };
  else if (w.flags.pe_on) w.hero.look = null;
  w.flags.pe_on = at ? 1 : 0;
}
/** The last hole. It takes aim while he comes up to the edge, shoots in, and there it is: stuck. */
function last(w: World, dt: number, now: number) {
  const h = w.hero,
    f = w.flags,
    q = HOLES[LAST],
    S = w.groups.pe_stalk;
  if (now === GONE && f.pe_t > 0) become(w, COMING);
  else if (now === COMING && f.pe_t > q.beat[0]) become(w, LOOKS);
  else if (now === LOOKS && h.on && within(h, q.sees)) become(w, AIMS);
  else if (now === AIMS && f.pe_t > AIMS_FOR) {
    become(w, STUCK);
    say(w, 'stuck');
    // he stood there and watched it come
    if (h.u > 67.9 && h.u < 72 && h.y < HIGH + 1.6 && h.y > HIGH - 0.5) knock(w, -9, 3.5);
  } else if (now === STUCK) {
    if (f.pe_t > 0.5 && f.pe_t - dt <= 0.5) say(w, 'strain');
    if (f.pe_t > 5 && f.pe_t % 6 < dt) say(w, f.pe_t % 12 < 6 ? 'strain' : 'plead');
    // over there and gone: at last it gets itself out again
    if (h.u > 80.8 && h.on) {
      become(w, FREE);
      say(w, 'despair');
    }
  } else if (now === FREE && h.u < 78.5 && f.pe_t > 1.5) become(w, LOOKS);
  const to = doing(w) === STUCK && since(w) > 0.2 ? 0 : -40,
    // it gives under him a little, and trembles
    give = to === 0 && h.on === 'pe_stalk' ? -0.1 : 0,
    y = to === 0 && S.dy > -1 ? damp(S.dy, give, 9, dt) : to;
  S.vy = to === 0 && S.dy > -1 ? (y - S.dy) / dt : 0;
  S.dy = y;
  if (doing(w) === LOOKS || doing(w) === AIMS || (doing(w) === STUCK && since(w) < 2.4)) {
    w.shot = { shell: ID, u: clamp((h.u + 74) / 2, 69, 74), y: 15.6, view: 15.5, rate: 3, keep: h.u };
    f.pe_shot = 1;
  } else if (f.pe_shot) {
    w.shot = null;
    f.pe_shot = 0;
  }
  gaze(w, doing(w) === FREE || doing(w) === GONE ? null : doing(w) === STUCK ? { u: 70.4, y: 15 } : q);
}
export const level: Stretch = { id: ID, shell, things, start: { u: -7.2, y: 0.1 }, from, out, rules };
