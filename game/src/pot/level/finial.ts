/**
 * src/pot/level/finial.ts: she never moves while he can see her.
 * - Once he has seen her, and she has been out of sight for a moment, she is somewhere else: a little nearer each time, and where he is about to look.
 * - What she stood on is glazed when she leaves it. Only the last few: the clay breathes out again.
 * - Close to her, the glaze creeps up him. Going on helps. Squashing helps more: it cracks. At 1 he is finished: a lovely ornament, for a moment.
 */
import type { World } from '../../types';
import { clamp, smooth } from '../../types';
import { delta, walkR } from '../../geom';
import { act, bump, cue, far, free, hold, shot, tween, type Scene } from './play';
import { once, play, type Tale } from './tale';
import { FINIAL_RIM } from './kit';

/** Not on these: the way in, the friends' places, what moves, and what a puzzle needs. */
const NEVER = new Set([
  'pan',
  'd5',
  'b3',
  'b1',
  'b4',
  'h2',
  'h3',
  's5',
  's4',
  'i5',
  'i0',
  'i12',
  'np',
  'h1',
  'b0',
  'h0',
  'handle',
  'rim',
  'boards',
  'nook',
  'h4',
  'vp',
  'i1',
]);
const KEEP = 4;
interface Place {
  shell: string;
  u: number;
  y: number;
  on: string;
  ring: boolean;
}
const places = new WeakMap<object, Place[]>();
function placesOf(w: World): Place[] {
  let p = places.get(w.level);
  if (p) return p;
  p = [];
  for (const sh of [w.level.shells.out, w.level.shells.in])
    for (const l of sh.ledges) {
      if (NEVER.has(l.id) || l.group) continue;
      const a = l.path[0],
        b = l.path[l.path.length - 1],
        ring = b[0] - a[0] > 1.6;
      for (const k of ring
        ? Array.from({ length: Math.ceil((b[0] - a[0]) / 0.5) }, (_, i) => (i + 0.5) / Math.ceil((b[0] - a[0]) / 0.5))
        : [0.25, 0.75])
        p.push({ shell: sh.id, u: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, on: l.id, ring });
    }
  places.set(w.level, p);
  return p;
}
/** Could he (or the player) see this place now? Half the pot faces us. */
const inSight = (w: World, p: { shell: string; u: number; y: number }, pad = 0) => {
  const s = w.level.shells[p.shell],
    at = w.shot ?? w.hero,
    u = w.shot ? w.shot.u : (w.front ?? w.hero.u);
  return (
    at.shell === p.shell &&
    Math.abs(delta(s, p.u, u)) < 1.62 + pad &&
    Math.abs(p.y - (w.shot ? w.shot.y : w.hero.y + 1.5)) < (w.shot ? w.shot.view / 2 + 1 : 6.6) + pad * 3
  );
};

export function finial(w: World, tale: Tale, dt: number) {
  const f = tale.finial,
    h = w.hero,
    t = f.t;
  if (f.done) return;
  const area = tale.running ? 'rim' : h.shell === 'in' ? 'in' : h.shell === 'out' && h.y > 14.9 ? 'neck' : 'far';
  if (area !== f.area) {
    f.area = area;
    f.want = { far: 11, in: 9, neck: 8, rim: 0 }[area]!;
    if (area === 'rim') {
      f.spot = { shell: 'out', u: FINIAL_RIM, y: 25, on: 'rim' };
    }
  }
  if (area === 'rim') f.spot.y = 25 + w.groups.rim.dy;
  const seen = inSight(w, f.spot);
  f.unseen = seen ? 0 : f.unseen + dt;
  f.still += dt;
  if (seen && w.shot === null && h.mode !== 'held') f.met += dt;
  if (
    area !== 'rim' &&
    h.mode !== 'held' &&
    f.unseen > 0.7 &&
    (f.met > 0.25 || f.still > 7 || f.spot.shell !== h.shell) &&
    (h.shell === 'in' || h.shell === 'out') &&
    h.y > 4.4
  )
    move(w, tale, area);
  const d = far(w, h, f.spot),
    near = smooth(4.4, 1.0, d);
  Object.assign(t, { shell: f.spot.shell, u: f.spot.u, y: f.spot.y });
  t.data.seen = seen;
  t.data.near = near;
  t.on = near;
  t.t += dt;
  if (seen && d < 9) h.look ??= { shell: f.spot.shell, u: f.spot.u, y: f.spot.y + 0.8 };
  else if (h.mode !== 'held') h.look = null;
  if (h.mode === 'held' || h.mode === 'lost') return;
  // she does not stir. But she is china, and heavy: stamped beside, she rocks on her foot until she stands again
  if (h.shell === f.spot.shell && d < 3.4 && Math.abs(h.y - f.spot.y) < 1.2)
    for (const e of w.events)
      if (e.type === 'slam' && e.power) {
        w.events.push({
          type: 'tink',
          shell: f.spot.shell,
          u: f.spot.u,
          y: f.spot.y + 0.4,
          id: 'shaken',
          power: 0.35 + 0.3 * e.power * smooth(3.4, 1, d),
        });
        break;
      }
  // the white creeps out along the clay from her feet while he is near. What it does to him when his feet are in it is a rule of the game (sim)
  const level = h.shell === f.spot.shell && Math.abs(h.y - f.spot.y) < 1.6,
    close = level && d < 5.5;
  t.data.frost = clamp(((t.data.frost as number) ?? 0) + dt * (close ? 1.3 : -3), 0, 4.4);
  // running, he goes past in front of her; standing, he makes room: two figures, not one
  if (h.on && Math.abs(h.vx) < 1.2 && level && f.area !== 'rim') {
    const s = w.level.shells[h.shell],
      R = walkR(s, h.y),
      gap = beside(w, f.spot) * R;
    if (Math.abs(gap) > 0.01) h.u += clamp(gap, -2.4 * dt, 2.4 * dt) / R;
  }
  if (area === 'rim') {
    h.glaze = Math.min(h.glaze, 0.85);
    return;
  } // the last act stops for nobody
  if (h.glaze >= 1 && h.on) play(tale, once(tale, 'meeting') ? meeting(w, tale) : finished(w, tale));
}
/** How far he would have to move (in radians) to stand next to her and not in her; 0: he does already. To the side where there is ground. */
function beside(w: World, p: { u: number; y: number; on: string }, gap = 0.86) {
  const h = w.hero,
    s = w.level.shells[h.shell],
    R = walkR(s, h.y),
    d = delta(s, h.u, p.u),
    room = gap / R;
  if (Math.abs(d) >= room) return 0;
  const l = s.ledges.find((q) => q.id === p.on),
    a = l ? l.path[0][0] : 0,
    b = l ? l.path[l.path.length - 1][0] : 9,
    ring = b - a > 6,
    ok = (side: number) => ring || (side > 0 ? b - p.u : p.u - a) > room + 0.3 / R;
  let side = Math.sign(d) || h.face;
  if (!ok(side) && ok(-side)) side = -side;
  return side * room - d;
}

/** She was there. Now she is here. */
function move(w: World, tale: Tale, area: string) {
  const f = tale.finial,
    h = w.hero,
    s = w.level.shells[h.shell],
    R = walkR(s, h.y),
    dir = Math.abs(h.vx) > 1 ? Math.sign(h.vx) : h.face,
    low = { far: 5.5, in: 2.2, neck: 3.4, rim: 0 }[area]!;
  let best: Place | null = null,
    score = Infinity;
  for (const p of placesOf(w)) {
    if (
      p.shell !== h.shell ||
      inSight(w, p, 0.06) ||
      (p.on === h.on && !p.ring) ||
      (p.on === f.spot.on && !p.ring) ||
      ((area === 'neck') !== p.y > 14.9 && h.shell === 'out' && area !== 'far')
    )
      continue;
    const du = delta(s, p.u, h.u),
      d = Math.hypot(du * R, p.y - h.y);
    if (d < low || w.things.some((t) => t.def.kind === 'friend' && !t.on && far(w, t, p) < 4)) continue; // she never spoils a meeting
    const q =
      Math.abs(d - f.want) +
      (Math.sign(du) === dir ? 0 : 1.6) +
      (p.y < h.y - 1.5 ? 2 : 0) +
      (tale.finial.glazed.includes(p.on) ? 1.2 : 0);
    if (q < score) {
      score = q;
      best = p;
    }
  }
  if (!best) return;
  const old = f.spot;
  f.t.data.frost = 0;
  if (
    f.met > 0.25 &&
    w.level.shells[old.shell].ledges.some((l) => l.id === old.on && l.path[l.path.length - 1][0] - l.path[0][0] < 1.6)
  ) {
    w.clay[old.on] = 'glazed';
    f.glazed = f.glazed.filter((x) => x !== old.on);
    f.glazed.push(old.on);
    if (f.glazed.length > KEEP) delete w.clay[f.glazed.shift()!];
  }
  f.spot = { shell: best.shell, u: best.u, y: best.y, on: best.on };
  f.unseen = f.still = 0;
  if (f.met > 0.25) f.want = Math.max(low + 0.2, f.want * 0.72);
  f.met = 0;
  w.events.push({ type: 'finial', shell: best.shell, u: best.u, y: best.y, id: 'moved' });
}

/** The first time costs nothing, and shows everything: what she does to him, and what she cannot stand. */
function* meeting(w: World, tale: Tale): Scene {
  const h = w.hero,
    f = tale.finial,
    s = w.level.shells[h.shell],
    from = h.u,
    slide = beside(w, f.spot, 1.3),
    both = { shell: h.shell, u: h.u + slide + delta(s, f.spot.u, h.u + slide) / 2, y: h.y + 0.95 };
  hold(w, 'pretend');
  h.glaze = 1;
  shot(w, both, 4.2, { rate: 3 });
  cue(w, 'finished');
  yield* tween(0.3, (k) => {
    h.u = from + slide * k;
  });
  yield 2.3; // two lovely ornaments
  cue(w, 'snore');
  w.flags.snore = 1;
  yield 0.7;
  shot(w, { ...h, u: h.u + ((Math.sign(delta(s, h.u, f.spot.u)) || 1) * 0.62) / walkR(s, h.y), y: h.y + 0.6 }, 1.85, {
    rate: 4,
  });
  yield 0.9; // the wheel shakes a little. We look only at him: she is outside the picture when she goes
  for (const g of [0.66, 0.3, 0]) {
    h.glaze = g;
    bump(w, 'crack', h, 1 - g);
    if (g === 0.3) act(w, 'peek');
    yield 0.42;
  }
  w.flags.snore = 0; // ...and it all falls off him
  f.met = 1;
  f.unseen = 1;
  move(w, tale, f.area);
  act(w, 'wonder');
  h.look = { ...both, y: h.y + 0.8 };
  yield 0.7;
  shot(w, both, 5.4, { rate: 2.6 });
  yield 1.7;
  free(w); // where is she?
}
/** Finished. Perfect. Then a chime, and he is himself again, further back. */
export function* finished(w: World, tale: Tale): Scene {
  const h = w.hero;
  hold(w, 'pretend');
  h.glaze = 1;
  shot(w, { ...h, y: h.y + 0.8 }, 3.4, { rate: 3 });
  cue(w, 'finished');
  yield 1.9;
  act(w, null);
  w.shot = null;
  h.glaze = 0;
  h.mode = 'lost';
  h.modeT = 0;
  h.look = null;
  w.events.push({ type: 'lost', shell: h.shell, u: h.u, y: h.y, id: 'finished' });
  const f = tale.finial,
    c = w.check,
    p = placesOf(w)
      .filter((q) => q.shell === c.shell)
      .sort((a, b) => Math.abs(far(w, a, c) - 9) - Math.abs(far(w, b, c) - 9))[0]; // and she is well away from where he wakes up
  if (p && f.area !== 'rim') f.spot = { shell: p.shell, u: p.u, y: p.y, on: p.on };
  f.want = 9;
  f.met = f.unseen = f.still = 0;
  f.t.data.frost = 0;
}

/** On the rim she only stands there, and the rim brings her round. Each lap her glaze is wider. */
export function rimLap(w: World, tale: Tale, dt: number) {
  const f = tale.finial,
    h = w.hero,
    s = w.level.shells.out,
    R = walkR(s, h.y),
    top = 25 + w.groups.rim.dy,
    d = delta(s, h.u, FINIAL_RIM) * R;
  f.bumped = Math.max(0, f.bumped - dt);
  if (Math.abs(d) < 3 && Math.sign(d) !== f.lastSide && f.lastSide === -1 && d > 0) {
    f.laps++;
    bump(w, 'finial', f.spot, 0.5, 'lap');
    if (f.laps === 1) cue(w, 'finial-rim', f.spot);
  }
  if (Math.abs(d) < 3) f.lastSide = Math.sign(d);
  if (Math.abs(d) < 0.55 && h.y < top + 1.05 && f.bumped <= 0 && h.mode !== 'held') {
    const side = Math.sign(d) || -1;
    f.bumped = 0.8;
    h.vx = side * 4.2;
    h.vy = 7.5;
    h.on = null;
    h.onClay = null;
    h.mode = 'air';
    h.modeT = 0;
    h.u += (side * 0.3) / R;
    h.glaze = Math.min(0.95, h.glaze + 0.3);
    bump(w, 'bonk', h, 0.8, 'finial');
  }
}
export const patches = (w: World, tale: Tale) => {
  for (let k = 0; k < 3; k++) {
    const g = w.groups[`glaze${k}`],
      on = tale.ending ? k === 2 : tale.running && Math.min(3, tale.finial.laps) === k + 1;
    g.dy = on ? w.groups.rim.dy : -200;
    g.vy = on ? w.groups.rim.vy : 0;
  }
};
