/**
 * Inside the rock as the rules see it. What you see sits exactly on it: rock.ts takes its floors from here, and the roof here is the drawn one (draw.ts).
 * And the one thing it asks: the one that chased him looks in through the crack, and it sees what moves. Hold still until it has lost him, or be bumped back.
 * Then he may go, and it finds out: its eye comes in after him on its stalk, as far as that will stretch, and it wants him so much. That is all show (eye.ts plays it), unless he stays right before its nose.
 */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp, mix } from '../../../core/math';
import { setMode } from '../../../rules/mind';
import { T } from '../../../rules/tuning';
import { biggestChunk } from '../../level/cup';
import { check, land, ledge, wall, type Stretch, hollow } from '../../level/stretch';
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
const higher = through([
  [-7.4, 0],
  [-6.6, 0.25],
  [-5.6, 0.45],
  [-4.75, 0.65],
  [-4.3, 0.85],
  [-3.85, 1.05],
  [-3.3, 1.05],
  [-2.8, 0.75],
  [-2.3, 0.4],
  [-1.3, 0.05],
  [-0.9, 0],
]);
/** How much higher than in the painting the passage is by the crack: so high that the eye comes in after him as large as it looked in through it. */
export const lift = (x: number) => (x <= -7.4 || x >= -0.9 ? 0 : higher(x));
/** The roof of the long passage, left to right: [x, y]. The same line as `wayRoof` in draw.ts. */
export const roof = (<[number, number][]>[
  [-6.6, 2.1],
  [-5.6, 2.13],
  [-4.75, 1.98],
  [-4.3, 1.75],
  [-3.85, 1.49],
  [-3.3, 1.32],
  [-2.8, 1.27],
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
]).map(([x, y]): [number, number] => [x, y + lift(x)]);
/** The cave below: dark pool, slow sap fall & niche, and four flyer ledges back up (all entry/exit right of u = 0). */
export const BELOW = {
  poolY: -2.35,
  bedY: -3.85,
  drop: { u0: 0.6, u1: 1.6 },
  niche: { u0: 4.0, u1: 8.1, y: -2.25 },
  nicheRoof: { u0: 4.65, u1: 8.2, y0: -1.42, y1: -1.12 },
  sap: { u: 5.15, y: -1.4, y1: -3.8, w: 0.85 },
  prize: { u: 7.0, y: -2.25 },
  fly: [
    { id: 'fly1', u0: 1.8, u1: 4.05, y: -2.25 },
    { id: 'fly2', u0: 3.3, u1: 4.4, y: -1.75 },
    { id: 'fly3', u0: 1.7, u1: 2.9, y: -1.25 },
    { id: 'fly4', u0: 2.0, u1: 3.1, y: -0.78 },
  ],
} as const;
export const shell: Shell = land('cave', {
  floor: -7,
  ledges: [
    ledge('way', line(floors.way, -7.2, 6.9)),
    ledge('up', line(floors.up, 1.4, 8.6)),
    ledge('low', [
      [-3.6, BELOW.bedY],
      [8.15, BELOW.bedY],
    ]),
    ledge('niche', [
      [BELOW.niche.u0, BELOW.niche.y],
      [BELOW.niche.u1, BELOW.niche.y],
    ]),
    ...BELOW.fly.map((l) =>
      ledge(l.id, [
        [l.u0, l.y],
        [l.u1, l.y],
      ]),
    ),
  ],
  blocks: [
    wall('left', -9, -6.3, -2, 9),
    wall('right', 6.75, 9, -2, 2.1),
    wall('up', 8.3, 10.5, 2.1, 9),
    wall('low-left', -9, -3.7, -7, -1.3),
    wall('low-right', 8.15, 10.5, -7, -1.0),
    // the bank between the water and the floor on the right: solid
    wall('pool-bank', 2.15, 8.2, -7, BELOW.niche.y - 0.06),
    wall('niche-roof', BELOW.nicheRoof.u0, BELOW.nicheRoof.u1, BELOW.nicheRoof.y0, BELOW.nicheRoof.y1),
    ...roof.slice(1).map(([x, y], i) => {
      const low = (y + roof[i][1]) / 2;
      return wall(`roof${i}`, roof[i][0], x, low, Math.max(2.0, low + 0.6));
    }),
  ],
});
export const things: ThingDef[] = [
  hollow('cave', 1, 7.4, floors.up(7.4)),
  hollow('cave', 2, 6.6, BELOW.niche.y),
  check('cave', -2.6),
  { id: 'pool', kind: 'water', shell: 'cave', u: 0, y: BELOW.poolY },
  {
    id: 'sap',
    kind: 'slip',
    shell: 'cave',
    u: BELOW.sap.u,
    y: BELOW.sap.y,
    y1: BELOW.sap.y1,
    w: BELOW.sap.w,
  },
];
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
/** What goes on in it once it has lost him: one after the other, and from SPOT again as long as he is about. */
export const SEEK = 0,
  SPOT = 1,
  REACH = 2,
  STRAIN = 3,
  SNAP = 4,
  RAGE = 5,
  PLEAD = 6,
  DESPAIR = 7,
  SULK = 8;
/** How long each lasts, and what it is heard as. */
const MOODS: [secs: number, says: string][] = [
  [2.4, 'seek'],
  [1.0, 'spot'],
  [0.5, 'reach'],
  [3.75, 'strain'],
  [1.5, 'snap'],
  [2.3, 'rage'],
  [2.8, 'plead'],
  [4.6, 'despair'],
  [3.2, 'sulk'],
];
/** Its tear, in seconds after it gives up: it wells up, lets go, lands. */
export const TEAR = { wells: 1.0, falls: 2.1, lands: 2.4 };
/** The middle of its eye: at home in the crack; as far as the stalk will stretch; and never nearer to him than this. */
export const REACHES = { home: -7.5, far: -3.9, nose: 2.35 };
/** Lids like jaws: this near to them, he is knocked on his way. */ const BITE = 2.1;
/** Where the middle of its eye is now. */
export const eyeX = (w: World) => w.flags.eyeX ?? REACHES.home;
/** Is it on its way or looking: the time to keep still. */
export const isWatched = (w: World) => w.flags.eye === COMING || w.flags.eye === LOOKING;
const become = (w: World, what: number) => {
  w.flags.eye = what;
  w.flags.eyeAt = w.t;
  w.flags.eyeSeen = w.flags.eyeCalm = 0;
  w.flags.mood = SEEK;
  w.flags.moodT = 0;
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
  if (isHere) {
    crave(w, now, dt);
    // Drop-in crevice on `way` (right of WATCH.sill): holding squash while slow slips him down to the dark pool.
    // Anyone running right (or running + jumping) passes straight over without noticing.
    const onDrop =
      !isWatched(w) &&
      h.on === 'way' &&
      h.u >= BELOW.drop.u0 &&
      h.u <= BELOW.drop.u1 &&
      h.squash > 0.65 &&
      Math.abs(h.vx) < 1.2;
    f.dropT = onDrop ? (f.dropT ?? 0) + dt : 0;
    if (f.dropT >= 0.2) {
      f.dropT = 0;
      h.y -= 0.55;
      h.on = null;
      h.vy = -2.2;
    }
    if (h.u > 6.2 && h.y < -1.4) f.nicheFound = 1;
  } else {
    f.eyeX = REACHES.home;
    f.mood = SEEK;
    f.moodT = 0;
    f.dropT = 0;
  }
  const on = now === COMING || now === LOOKING;
  if (now === BORED && isHere && h.u < WATCH.sill && h.y > -1.3) {
    // it cannot have him: nearer, so that every bit of it is seen. A screen held upright shows half as much across: from further off
    // while he runs it goes ahead of him: it takes a moment to get there
    const lead = clamp(h.vx, 0, 7) * 0.3,
      gap = h.u + lead - eyeX(w),
      tall = f.tall ?? 0;
    w.shot = {
      shell: 'cave',
      u: (eyeX(w) + h.u + lead) / 2 - mix(0.7, 0.1, tall),
      y: 1.1,
      view: mix(clamp(8.8 + (gap - 3.4) * 1.15, 8.8, 14), clamp(4.9 + 2.02 * gap, 8.5, 15), tall),
      rate: 3.4,
      keep: eyeX(w) - 0.9 * (1 - tall),
    };
    h.look = { shell: 'cave', u: eyeX(w), y: 1 };
    f.eyeOn = 1;
    return;
  }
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
/** Its longing, and how far in that brings its eye. */
function crave(w: World, now: number, dt: number) {
  const h = w.hero,
    f = w.flags,
    { home, far, nose } = REACHES,
    /** as far as it gets after him */ most = clamp(h.u - nose, home, far);
  let to = home;
  if (now === LOOKING) to = clamp(h.u - 2.6, home, -6.2);
  else if (now === BORED) {
    f.moodT = (f.moodT ?? 0) + dt;
    const mood = f.mood ?? SEEK,
      finds = mood === SEEK && f.moodT > 0.35 && Math.hypot(h.vx, h.vy) > 0.7;
    if (f.moodT >= MOODS[mood][0] || finds) {
      f.mood = mood === SULK ? SPOT : mood + 1;
      f.moodT = 0;
      w.events.push({ type: 'eye', id: MOODS[f.mood][1], shell: 'cave', u: eyeX(w), y: 1 });
    }
    to = [-6.3, -6.6, most, most, most, -5.3, -4.7, -4.9, -6.1][f.mood ?? SEEK];
    to = Math.min(to, Math.max(home, h.u - nose));
    if (
      f.mood === SNAP &&
      f.moodT > 0.24 &&
      h.on &&
      h.mode !== 'hurt' &&
      h.u > eyeX(w) &&
      h.u - eyeX(w) < BITE + 0.45
    ) {
      // he stood and watched it from right before its lids: they shut on him, and he shoots out like a pip
      h.aim = null;
      h.wind = 0;
      h.act = null;
      h.vx = 9;
      h.vy = 3.5;
      h.on = null;
      setMode(h, 'hurt');
      w.events.push({ type: 'hurt', id: 'bump', shell: 'cave', u: h.u, y: h.y, power: 0.6 });
    }
  }
  const rate = now !== BORED ? 5 : f.mood === REACH ? 13 : f.mood === SPOT || f.mood === RAGE ? 9 : 4;
  f.eyeX = damp(eyeX(w), to, rate, dt);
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
