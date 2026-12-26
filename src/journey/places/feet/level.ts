/** Under the big ones' feet, as the rules see it (built in grey: index.ts). They march; they do not even know he is there. He gets across between two steps, or goes along on a sole for a bit.
 * First three of them, one at a time. Then three that are out of step, with narrow gaps between their prints. Then one that helps without knowing it: it comes down on one end of a long bladder, and the other end throws whoever stands there up onto a high shelf. Up there, two more, out of step again. */
import { clamp } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { mindOf, setMode } from '../../../rules/mind';
import { DT, gravityFor, jumpOf, launch } from '../../../rules/tuning';
import { pickUp, STAMPED, stampOff } from '../../../rules/clay/hand';
import { check, land, wall, type Stretch, hollow } from '../../level/stretch';
/** How high the shelf is that only the bladder reaches, and where it begins. */
export const TOP = 6.2,
  SHELF = 35.2,
  /** The fat end of the bladder, and how wide. */ BULB = { u: 33.25, w: 1.9 },
  /** The foot he can jump on top of and ride up, its pad height, and the perch only reachable from it. */
  RIDE_FOOT = 1,
  RIDE_TOP = 1.25,
  ROOST: [number, number] = [5.4, 7.8],
  ROOST_Y = 6.2,
  /** The foot with a deep print under it: pressed flat there, he is safe as it comes down over him. */
  HIDE_FOOT = 3,
  HIDE_DEPTH = -0.35;
export const shell: Shell = land('feet', {
  floor: -5,
  ledges: [
    {
      id: 'flat',
      path: [
        [-10, 0.03],
        [0, 0],
        [4.4, 0],
        [5.6, 0.12],
        [6.8, 0],
        [11.4, 0],
        [16, 0.02],
        [18, 0],
        [18.55, HIDE_DEPTH],
        [20.25, HIDE_DEPTH],
        [20.8, 0],
        [SHELF, 0],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 'ride',
      path: [
        [7.85, RIDE_TOP],
        [10.55, RIDE_TOP],
      ],
      depth: 2,
      clay: 'firm',
      group: 'ride',
    },
    {
      id: 'roost',
      path: [
        [ROOST[0], ROOST_Y],
        [ROOST[1], ROOST_Y],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 'high',
      path: [
        [SHELF, TOP],
        [57, TOP],
      ],
      depth: 2,
      clay: 'firm',
    },
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 20),
    wall('right', 50, 54, -4, 20),
    // its face ends the way: nothing to cling to or haul himself up by
    { ...wall('step', SHELF, 50, -4, TOP - 0.04), end: true },
  ],
});
export const things: ThingDef[] = [
  // under the foot with the deep print: there he is safe as it comes down over him. And on the roost, which only a foot reaches
  hollow('feet', 1, 19.4, HIDE_DEPTH),
  hollow('feet', 2, 6.9, ROOST_Y),
  check('feet', -4),
  check('feet', 16.4, 0, '2'),
  check('feet', 37, TOP, '3'),
  { id: 'bladder', kind: 'sponge', shell: 'feet', u: BULB.u, y: 0, w: BULB.w },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 47.4, y: TOP };
/** Where each one comes down, how wide it is, when in the march, and on what height. */
export const FEET: { u: number; half: number; at: number; y?: number }[] = [
    { u: 2.2, half: 1.5, at: 0 },
    { u: 9.2, half: 1.5, at: 2.1 },
    { u: 13.6, half: 1.35, at: 3.6 },
    // out of step with each other, and between two of them room for one
    { u: 19.4, half: 1.2, at: 1.4 },
    { u: 23.2, half: 1.2, at: 3.5 },
    { u: 27, half: 1.2, at: 1.4 },
    // the one that stands on the bladder
    { u: 30.8, half: 1.2, at: 2.9 },
    // up on the shelf
    { u: 39.6, half: 1.2, at: 0.3, y: TOP },
    { u: 43.4, half: 1.2, at: 2.4, y: TOP },
  ],
  /** Which of them presses the bladder. */ PRESSES = 6,
  /** When in its step a foot is down. */ DOWN = 1.66,
  MARCH = 4.2,
  HIGH = 5.6,
  /** From here in its step it gathers itself (up, by so much), and at FALL it comes down. */
  WARN = 0.45,
  GATHER = 0.9,
  FALL = 1.5,
  /** What a stamp presses off him. */
  COST = 2,
  /** What is pressed off him stays stuck in the middle of the print (its chunk's `t` is STUCK). The next fall of that foot shakes it loose: it is his once the foot has lifted again, this far into its step. */
  STUCK = Infinity,
  LOOSE = 2.8;
/** How far through its step: up there; it gathers; then down, very fast; there; and up. The march begins when he comes in. */
export const step = (w: World, i: number) => (w.t - (w.flags.march ?? 0) + FEET[i].at) % MARCH;
export const soleY = (w: World, i: number) => {
  const p = step(w, i),
    g = clamp((p - WARN) / 0.6, 0, 1),
    top = HIGH + GATHER * g * g * (3 - 2 * g);
  return p < FALL
    ? top
    : p < 1.66
      ? (HIGH + GATHER) * (1 - ((p - FALL) / 0.16) ** 2)
      : p < 2.5
        ? 0
        : p < 3.7
          ? HIGH * (0.5 - 0.5 * Math.cos((Math.PI * (p - 2.5)) / 1.2))
          : HIGH;
};
/** How high it throws: the lighter, the higher. */
export const tossOf = (size: number) => 8.2 - 0.15 * (size - 5);
/** The foot has come down on its end: whoever is on the fat end goes up. */
function toss(w: World) {
  const h = w.hero,
    m = mindOf(w),
    // on it, in it, or in a small bounce just above it
    on =
      h.on === 'bladder' ||
      m.spring?.id === 'bladder' ||
      (!h.on && Math.abs(h.u - BULB.u) < BULB.w / 2 + 0.2 && h.y > 0 && h.y < 1.8);
  if (h.shell !== 'feet') return;
  w.events.push({ type: 'gear', id: 'snap', shell: 'feet', u: BULB.u, y: 0.4, power: 1 });
  if (!on || h.mode === 'held' || h.mode === 'lost' || h.mode === 'door') return;
  m.spring = null;
  h.on = null;
  h.vx = 0;
  h.vy = launch(gravityFor(jumpOf(h.size)), tossOf(h.size) - Math.max(0, h.y - 0.35));
  m.fullRise = m.wentUp = true;
  m.jumping = false;
  m.jumpBuffer = m.coyote = 0;
  m.jumpedFrom = m.highest = h.y;
  setMode(h, 'air');
  w.flags.toss = 1;
  w.events.push({ type: 'bounce', shell: 'feet', u: h.u, y: h.y, id: 'bladder', power: 1 });
}
/** Once, while he waits in the gap and the next stamp is near: the picture goes to the bladder, so that he sees it happen before he is there. */
export const SHOW = 2.2;
function show(w: World) {
  const h = w.hero,
    t = w.flags.shown ?? 0,
    p = step(w, PRESSES),
    stands = h.on === 'flat' && h.u > 24.4 && h.u < 25.8 && Math.abs(h.vx) < 0.5 && !h.aim;
  if (t >= SHOW) return;
  if (!t && !(stands && p > 0.9 && p < 1.1)) return;
  if (!stands) w.flags.shown = SHOW;
  else w.flags.shown = t + DT;
  if (w.flags.shown >= SHOW) w.shot = null;
  else w.shot = { shell: 'feet', u: 31.5, y: 3.4, view: 25, keep: h.u };
}
export function rules(w: World, dt: number) {
  const h = w.hero,
    isHere = h.shell === 'feet';
  if (isHere && !w.flags.here) w.flags.march = w.t;
  w.flags.here = isHere ? 1 : 0;
  // the top of foot #1 moves with it while it is down and rising (parked high while falling so it never blocks a stomp)
  const R = w.groups.ride;
  if (R) {
    const p = step(w, RIDE_FOOT),
      active = p >= DOWN && p < 3.9,
      next = active ? soleY(w, RIDE_FOOT) : 30;
    R.vy = active && R.dy < 20 ? (next - R.dy) / dt : 0;
    R.dy = next;
  }
  const isHidden = (i: number) =>
    i === HIDE_FOOT && h.squash > 0.85 && Math.abs(h.u - FEET[HIDE_FOOT].u) < 0.9 && h.y < 0.1;
  const isRiding = (i: number, y: number) =>
    i === RIDE_FOOT && (h.on === 'ride' || h.y >= (FEET[RIDE_FOOT].y ?? 0) + y + 0.85);
  for (let i = 0; i < FEET.length; i++) {
    const F = FEET[i],
      base = F.y ?? 0,
      y = soleY(w, i),
      p = step(w, i),
      falls = p >= FALL && p < 1.7,
      level = Math.abs(h.y - base) < 1.5;
    if (isHere && p >= WARN && p - dt < WARN)
      w.events.push({ type: 'creak', shell: 'feet', u: F.u, y: base, id: 'giant-warn' });
    if (isHere && p >= 1.66 && p - dt < 1.66) {
      w.flags.thump = (w.flags.thump ?? 0) + 1;
      w.events.push({ type: 'thump', shell: 'feet', u: F.u, y: base, id: 'giant', power: 1 });
      if (i === PRESSES) toss(w);
    }
    if (isHere)
      for (const l of w.chunks) {
        if (l.state !== 'taken' || l.shell !== 'feet' || Math.abs(l.u - F.u) >= F.half) continue;
        if (l.t === STUCK) {
          if (p >= 1.66 && p - dt < 1.66) l.t = w.t + LOOSE - 1.66 - STAMPED;
        } else if (w.t - l.t >= STAMPED && w.t - dt - l.t < STAMPED)
          w.events.push({ type: 'peel', shell: 'feet', u: l.u, y: l.y, power: 1 });
      }
    if (w.flags.sole === i + 1) {
      h.u = clamp(h.u, F.u - F.half, F.u + F.half);
      h.y = base + Math.max(0, y - 0.4); // under the sole, not in it
      h.vx = h.vy = 0;
      if (y === 0 && !w.flags.stamped) {
        w.flags.stamped = 1;
        if (stampOff(w, COST)) Object.assign(w.chunks[w.chunks.length - 1], { u: F.u, t: STUCK });
      }
      if (y > 2.5) {
        w.flags.sole = w.flags.stamped = 0;
        h.mode = 'air';
        h.modeT = 0;
        h.act = null;
        h.vx = base ? -3 : -5;
        h.vy = 1.5;
        h.on = null;
        w.flags.flung = 1;
        w.events.push({ type: 'peel', shell: h.shell, u: h.u, y: h.y, power: 1 });
      }
    } else if (
      falls &&
      isHere &&
      !w.flags.sole &&
      !isHidden(i) &&
      !isRiding(i, y) &&
      level &&
      Math.abs(h.u - F.u) < F.half &&
      base + y < h.y + 0.8 &&
      h.mode !== 'door' &&
      h.mode !== 'lost'
    ) {
      w.flags.sole = i + 1;
      h.mode = 'held';
      h.modeT = 0;
      h.act = 'pressed';
      h.wind = 0;
      h.aim = null;
      w.events.push({ type: 'splat', shell: 'feet', u: h.u, y: base, power: 1 });
    }
  }
  // a foot that stands there is in his way
  if (isHere && !w.flags.sole && h.mode !== 'held' && h.mode !== 'door' && h.mode !== 'lost')
    FEET.forEach((F, i) => {
      const y = soleY(w, i),
        d = h.u - F.u,
        room = F.half + 0.45;
      if (isHidden(i) || isRiding(i, y)) return;
      if (step(w, i) < 1.7 || y > 0.8 || Math.abs(d) >= room || Math.abs(h.y - (F.y ?? 0)) > 1.5) return;
      h.u = F.u + Math.sign(d || -1) * room;
      if (h.vx * d < 0) h.vx = 0;
    });
  // flung clear of the print, whatever he steers: his clay in it has to be gone back for
  if (w.flags.flung) {
    if (isHere && h.mode === 'air' && !h.on) h.vx = h.y > 4 ? -3 : -5;
    else w.flags.flung = 0;
  }
  // thrown by the bladder: straight up past the face of the shelf, and then over onto it
  if (w.flags.toss) {
    if (isHere && h.mode === 'air' && !h.on) {
      if (h.y > TOP + 0.05) h.vx = 4.5;
    } else w.flags.toss = 0;
  }
  if (isHere) show(w);
  if (isHere && h.mode !== 'held' && h.mode !== 'lost' && h.mode !== 'door') pickUp(w);
}
export const level: Stretch = {
  id: 'feet',
  shell,
  things,
  start: { u: -5, y: 0.1 },
  from,
  out,
  rules,
};
