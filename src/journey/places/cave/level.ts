/**
 * Inside the rock as the rules see it. What you see sits exactly on it: rock.ts takes its floors from here, and the roof here is the drawn one (draw.ts).
 * And the one thing it asks: something big looks in through the crack. It sees what moves. Hold still until it loses interest, or be bumped back.
 */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp } from '../../../core/math';
import { setMode } from '../../../rules/mind';
import { T } from '../../../rules/tuning';
import { biggestChunk } from '../../level/cup';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
/** A smooth line through these points that never overshoots them (x must grow). */
const through = (p: [number, number][]) => {
  const n = p.length,
    d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])),
    m = p.map((_, i) =>
      i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
    );
  return (x: number) => {
    if (x <= p[0][0]) return p[0][1] + m[0] * (x - p[0][0]);
    if (x >= p[n - 1][0]) return p[n - 1][1] + m[n - 1] * (x - p[n - 1][0]);
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0],
      t = (x - p[i][0]) / h,
      a = t * t,
      b = a * t;
    return (
      (2 * b - 3 * a + 1) * p[i][1] +
      (b - 2 * a + t) * h * m[i] +
      (3 * a - 2 * b) * p[i + 1][1] +
      (b - a) * h * m[i + 1]
    );
  };
};
export const floors = {
  way: through([
    [-8.1, -0.16],
    [-7.2, -0.08],
    [-5.6, 0.02],
    [-3, 0.03],
    [0, 0],
    [1.7, -0.02],
    [2.25, -0.09],
    [2.7, -0.38],
    [3.3, -0.74],
    [3.9, -0.93],
    [4.6, -0.98],
    [6.1, -0.98],
    [6.9, -0.95],
  ]),
  up: through([
    [1, 2.16],
    [1.25, 2.31],
    [1.6, 2.41],
    [2.3, 2.5],
    [3.4, 2.6],
    [5, 2.73],
    [6.9, 2.83],
    [10.1, 2.9],
  ]),
  low: through([
    [-3.9, -2.95],
    [-3.4, -2.68],
    [-2.6, -2.54],
    [-1, -2.5],
    [0.6, -2.51],
    [1.4, -2.66],
    [1.9, -2.95],
  ]),
};
const line = (f: (x: number) => number, a: number, b: number): [number, number][] => {
  const n = Math.round((b - a) / 0.2);
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = a + ((b - a) * i) / n;
    return [x, f(x)];
  });
};
/** The roof of the long passage, left to right: [x, y]. The same line as `wayRoof` in draw.ts. */
export const roof: [number, number][] = [
  [-6.6, 2.1],
  [-5.6, 2.13],
  [-4.75, 1.98],
  [-4.3, 1.75],
  [-3.85, 1.49],
  [-3.3, 1.32],
  [-2.3, 1.22],
  [-1.3, 1.33],
  [0.1, 1.33],
  [1, 1.29],
  [2.4, 1.18],
  [3, 0.95],
  [3.6, 0.63],
  [4.2, 0.45],
  [4.9, 0.54],
  [5.55, 0.82],
  [6.1, 0.92],
  [6.6, 0.7],
];
export const shell: Shell = land('cave', {
  floor: -5,
  ledges: [
    ledge('way', line(floors.way, -7.2, 6.9)),
    ledge('up', line(floors.up, 1.4, 8.6)),
    ledge('low', line(floors.low, -3.5, 1.5)),
  ],
  blocks: [
    wall('left', -9, -6.3, -2, 9),
    wall('right', 6.75, 9, -2, 2.1),
    wall('up', 8.3, 10.5, 2.1, 9),
    ...roof.slice(1).map(([x, y], i) => wall(`roof${i}`, roof[i][0], x, (y + roof[i][1]) / 2, 2.0)),
  ],
});
export const things: ThingDef[] = [check('cave', -2.6)];
/** Where he comes in (through the crack, out of the light), and the way on to the shore. `out` is close enough to the end wall that he reaches it with his mass jammed in front of him; the drawn holes (rock.ts, `pits`) lie deeper in, so they stand further out to look right. */
export const from = { u: -4.9, y: 0.02 },
  out = { u: 5.7, y: -0.98 };
/** Who looks in: not there yet; on its way; looking; has lost interest, for good. */
export const AWAY = 0,
  COMING = 1,
  LOOKING = 2,
  BORED = 3;
export const WATCH = {
  /** He is come in by the crack when he is left of this: then it comes. */ from: -3,
  /** Past this he is down over the sill, out of its sight. */ sill: 2.6,
  /** Seconds from its first step until it looks. */ comes: 0.8,
  /** It has to see him move for this long: time to stop. */ notice: 0.3,
  /** Lying still this long, it loses interest. Short enough that somebody who stops for a second is let through. */ calm: 0.8,
  /** After a bump it only stares for so long. */ after: 0.6,
  /** Where a bump shakes him back to: in the light, and clear of the crack he came by. */ back: -3.6,
};
/** Where its eye is, in the crack. */
const EYE_AT = -7.2;
/** Is it on its way or looking: the time to keep still. */
export const isWatched = (w: World) => w.flags.eye === COMING || w.flags.eye === LOOKING;
const become = (w: World, what: number) => {
  w.flags.eye = what;
  w.flags.eyeAt = w.t;
  w.flags.eyeSeen = w.flags.eyeCalm = 0;
  if (what === LOOKING || what === BORED)
    w.events.push({ type: 'eye', id: what === LOOKING ? 'look' : 'bored', shell: 'cave', u: EYE_AT, y: 1 });
};
/** Its eye on him. Nothing is taken from him: being seen costs the way back, no more. */
export function rules(w: World, dt: number) {
  const h = w.hero,
    f = w.flags,
    isHere = h.shell === 'cave' && h.mode !== 'door' && h.mode !== 'lost';
  let now = f.eye ?? AWAY;
  if (isHere && now === AWAY && h.u < WATCH.from) {
    become(w, (now = COMING));
    f.eyeSafe = 0;
    w.events.push({ type: 'creak', shell: 'cave', u: -7, y: 0, id: 'giant-warn' });
  }
  if (now === COMING || now === LOOKING) {
    if (!isHere) become(w, (now = AWAY));
    else if (h.u > WATCH.sill) become(w, (now = BORED));
    else if (now === COMING && w.t - f.eyeAt >= WATCH.comes) become(w, (now = LOOKING));
    else if (now === LOOKING && h.mode !== 'hurt') {
      const k = biggestChunk(w, 'cave'),
        isCovered = !!k && k.n > 3 && h.size < 4 && h.u > k.x && h.u - k.x < 1.35 && h.y < k.y + 0.7,
        speed = Math.hypot(h.vx, h.vy),
        isSeen = !isCovered && speed > 0.7 && w.t > (f.eyeSafe ?? 0);
      f.eyeSeen = isSeen ? f.eyeSeen + dt : Math.max(0, f.eyeSeen - dt * 0.7);
      f.eyeCalm = isCovered || speed < 0.3 ? f.eyeCalm + dt : 0;
      if (f.eyeCalm >= WATCH.calm) become(w, (now = BORED));
      else if (f.eyeSeen > WATCH.notice && h.on) bump(w); // in the air: the moment he lands
    }
  }
  if (f.knock && w.t >= f.knock) {
    f.knock = 0;
    h.vx = 0; // thrown that far and no further
  }
  const on = now === COMING || now === LOOKING;
  if (on) {
    // it looks on: the picture keeps the crack in it as long as it can, and he turns to it
    w.shot = { shell: 'cave', u: Math.max(-2.3, h.u - 2.4), y: 1.3, view: 14.5, rate: 3, keep: EYE_AT };
    h.look = { shell: 'cave', u: EYE_AT, y: 1.1 };
  } else if (f.eyeOn) {
    w.shot = null;
    h.look = null;
  }
  f.eyeOn = on ? 1 : 0;
}
/** The big one bumps the rock, and he is shaken back along the floor. */
function bump(w: World) {
  const h = w.hero,
    f = w.flags;
  h.vx = -clamp((h.u - WATCH.back) / T.hurtTime, 0, 13); // nothing brakes him while he is knocked: this far in that long
  h.aim = null;
  h.wind = 0;
  h.act = null;
  setMode(h, 'hurt');
  f.knock = w.t + T.hurtTime;
  f.bumps = (f.bumps ?? 0) + 1;
  f.eyeSeen = f.eyeCalm = 0;
  f.eyeSafe = f.knock + WATCH.after;
  w.events.push({ type: 'hurt', id: 'bump', shell: 'cave', u: h.u, y: h.y, power: 0.6 });
  w.events.push({ type: 'land', shell: 'cave', u: -7, y: 0, id: 'giant', power: 1 });
}
export const level: Stretch = {
  id: 'cave',
  shell,
  things,
  start: { u: -4.9, y: 0.1 },
  from,
  out,
  rules,
};
