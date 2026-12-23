/** Under the big ones' feet, as the rules see it (built in grey: index.ts). They march; they do not even know he is there. He gets across between two steps, or goes along on a sole for a bit. */
import { clamp } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { pickUp, STAMPED, stampOff } from '../../../rules/clay/hand';
import { check, land, wall, type Stretch } from '../../level/stretch';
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
        [20, 0.05],
      ],
      depth: 2,
      clay: 'firm',
    },
  ],
  blocks: [wall('left', -13, -9.6, -4, 14), wall('right', 18.4, 22, -4, 14)],
});
export const things: ThingDef[] = [check('feet', -4)];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 17, y: 0.03 };
/** Where each one comes down, how wide it is, and when in the march. */
export const FEET = [
    { u: 2.2, half: 1.5, at: 0 },
    { u: 9.2, half: 1.5, at: 2.1 },
    { u: 13.6, half: 1.35, at: 3.6 },
  ],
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
export function rules(w: World, dt: number) {
  const h = w.hero,
    isHere = h.shell === 'feet';
  if (isHere && !w.flags.here) w.flags.march = w.t;
  w.flags.here = isHere ? 1 : 0;
  for (let i = 0; i < FEET.length; i++) {
    const F = FEET[i],
      y = soleY(w, i),
      p = step(w, i),
      falls = p >= FALL && p < 1.7;
    if (isHere && p >= WARN && p - dt < WARN)
      w.events.push({ type: 'creak', shell: 'feet', u: F.u, y: 0, id: 'giant-warn' });
    if (isHere && p >= 1.66 && p - dt < 1.66) {
      w.flags.thump = (w.flags.thump ?? 0) + 1;
      w.events.push({ type: 'thump', shell: 'feet', u: F.u, y: 0, id: 'giant', power: 1 });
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
      h.y = Math.max(0, y - 0.4); // under the sole, not in it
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
        h.vx = -5;
        h.vy = 1.5;
        h.on = null;
        w.flags.flung = 1;
        w.events.push({ type: 'peel', shell: h.shell, u: h.u, y: h.y, power: 1 });
      }
    } else if (
      falls &&
      isHere &&
      !w.flags.sole &&
      Math.abs(h.u - F.u) < F.half &&
      y < h.y + 0.8 &&
      h.mode !== 'door' &&
      h.mode !== 'lost'
    ) {
      w.flags.sole = i + 1;
      h.mode = 'held';
      h.modeT = 0;
      h.act = 'pressed';
      h.wind = 0;
      h.aim = null;
      w.events.push({ type: 'splat', shell: 'feet', u: h.u, y: 0, power: 1 });
    }
  }
  // a foot that stands there is in his way
  if (isHere && !w.flags.sole && h.mode !== 'held' && h.mode !== 'door' && h.mode !== 'lost')
    FEET.forEach((F, i) => {
      const y = soleY(w, i),
        d = h.u - F.u,
        room = F.half + 0.45;
      if (step(w, i) < 1.7 || y > 0.8 || Math.abs(d) >= room) return;
      h.u = F.u + Math.sign(d || -1) * room;
      if (h.vx * d < 0) h.vx = 0;
    });
  // flung clear of the print, whatever he steers: his clay in it has to be gone back for
  if (w.flags.flung) {
    if (isHere && h.mode === 'air' && !h.on) h.vx = -5;
    else w.flags.flung = 0;
  }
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
