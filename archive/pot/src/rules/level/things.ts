/** Everything in the level that does something: plates, movers, sponge, needle, wire, prints, checkpoints, friends. Holes are in sim/doors.ts. */
import { TAU, clamp, damp } from '../../core/math';
import type { Input } from '../../core/input';
import type { Spot } from '../../core/level';
import type { Thing, World } from '../../core/world';
import { delta } from '../../core/geometry';
import { T, scaleOf } from '../tuning';
import { emit, shellOf, walkR, type Mind } from '../mind';
import { heightOf } from '../hero/body';
import { runDoors } from './doors';
import { near } from './space';
import { hurt } from '../hero/trouble';
import { pullOf } from '../hero/carried';

/** How much clay is pressing on a place this wide. */
export function weightAt(w: World, at: Spot, width: number, him = true): number {
  const s = shellOf(w, at.shell),
    R = walkR(s, at.y),
    over = (o: Spot) =>
      o.shell === at.shell &&
      Math.abs(delta(s, o.u, at.u)) * R < width / 2 + 0.15 &&
      o.y > at.y - 0.4 &&
      o.y < at.y + 1;
  let n = him && over(w.hero) && w.hero.on ? w.hero.size : 0;
  for (const l of w.chunks) if (l.state === 'stuck' && l.on !== 'wall' && over(l)) n += l.n ?? 1;
  for (const t of w.things) if (t.def.kind === 'friend' && t.on >= 1 && over(t)) n += 2;
  return n;
}

/** How far a machine with this flag wants to go: all the way when it is on; with some of the clay its plate needs, some of the way. */
function drive(w: World, flag: string): number {
  if (w.flags[flag]) return 1;
  for (const t of w.things)
    if (t.def.kind === 'plate' && t.def.flag === flag)
      return clamp(((t.data.load as number) ?? 0) / (t.def.need ?? 1), 0, 1) ** 1.5;
  return 0;
}
/** Everything that rides on something: the rim as the pot grows, and the movers. */
export function moveGroups(w: World, dt: number) {
  const rim = w.groups.rim,
    top = w.level.shells.out?.top;
  if (rim && top) {
    const dy = w.grow * (top[1] - top[0]);
    rim.vy = (dy - rim.dy) / dt;
    rim.dy = dy;
  }
  for (const t of w.things) {
    const d = t.def;
    if (d.kind !== 'mover' || !d.group) continue;
    const g = (w.groups[d.group] ??= { du: 0, dy: 0, vu: 0, vy: 0 }),
      period = d.period ?? 6;
    if (d.flag) runMachine(w, t, drive(w, d.flag), dt);
    else t.on = 0.5 - 0.5 * Math.cos(((w.t % period) / period) * TAU);
    const du = (d.du ?? 0) * t.on,
      dy = (d.dy ?? 0) * t.on;
    g.vu = (du - g.du) / dt;
    g.vy = (dy - g.dy) / dt;
    g.du = du;
    g.dy = dy;
  }
}
/** A machine with weight on its way to `to` (0..1): sets off gently, arrives gently, about 2.4 units a second in between (or `period` seconds for the whole way). */
function runMachine(w: World, t: Thing, to: number, dt: number) {
  const d = t.def,
    length = Math.hypot((d.du ?? 0) * walkR(shellOf(w, d.shell), d.y), d.dy ?? 0),
    seconds = d.period ?? Math.max(0.5, length / 2.4),
    at = (t.data.at as number) ?? 0,
    before = (t.data.v as number) ?? 0,
    left = to - at,
    accel = 6 / (seconds * seconds),
    canStopFrom = Math.sqrt(2 * accel * Math.abs(left)),
    want = Math.sign(left) * Math.min(1.5 / seconds, canStopFrom),
    speed = before + clamp(want - before, -accel * dt * 1.02, accel * dt * 1.02),
    next = at + speed * dt,
    isThere = Math.abs(left) < 1e-4 || left > 0 !== to - next > 0;
  t.on = t.data.at = isThere ? to : next;
  t.data.v = isThere ? 0 : speed;
}

/** What has to be known about him by every thing. */
interface Around {
  /** How tall he is, and half his width. */
  height: number;
  half: number;
  /** He is in this place and not on his way elsewhere. */
  isHere: boolean;
}

export function runThings(w: World, m: Mind, i: Input, dt: number) {
  const h = w.hero;
  runDoors(w, m, i, dt);
  const height = heightOf(w),
    half = T.half * scaleOf(h.size);
  for (const t of w.things) {
    if (!shellOf(w, t.shell)) continue;
    const around = { height, half, isHere: h.shell === t.shell && h.mode !== 'lost' && h.mode !== 'door' };
    rideAlong(w, t);
    switch (t.def.kind) {
      case 'plate':
        plate(w, t, dt);
        break;
      case 'sponge':
        t.t += dt;
        t.on = damp(t.on, h.on === t.def.id ? 0.4 : 0, 8, dt);
        break;
      case 'needle':
        needle(w, t, around);
        break;
      case 'wire':
        wire(w, m, t, around, dt);
        break;
      case 'print':
        print(w, t, around, dt);
        break;
      case 'check':
        check(w, m, t, around, dt);
        break;
      case 'friend':
        friend(w, t);
        break;
    }
  }
}

/** Goes where its group goes, on top of wherever the story has put it. */
function rideAlong(w: World, t: Thing) {
  const { group, kind } = t.def,
    g = group && kind !== 'mover' ? w.groups[group] : undefined;
  if (!g) return;
  if (kind !== 'wire') t.u += g.du - ((t.data.gu as number) ?? 0);
  t.y += g.dy - ((t.data.gy as number) ?? 0);
  t.data.gu = g.du;
  t.data.gy = g.dy;
}

/** Goes down under enough clay, and holds its flag up while it is down. */
function plate(w: World, t: Thing, dt: number) {
  const { id, flag, w: width = 1.4, need = 1 } = t.def,
    load = weightAt(w, t, width),
    isDown = load >= need,
    wasDown = t.data.down === true;
  t.data.down = isDown;
  t.data.weight = load;
  t.data.need = need;
  t.data.stays = weightAt(w, t, width, false); // what is still there when he steps off
  if (load !== ((t.data.load as number) ?? 0)) emit(w, 'load', t, { id, n: load, power: load / need });
  t.data.load = load;
  t.on = damp(t.on, clamp(load / need, 0, 1), 10, dt);
  if (flag) w.flags[flag] = isDown ? 1 : 0;
  if (isDown !== wasDown) emit(w, 'plate', t, { id, power: isDown ? 1 : 0 });
}

function needle(w: World, t: Thing, { isHere, half, height }: Around) {
  const h = w.hero;
  if (isHere && near(w, { ...h, y: h.y + height * 0.4 }, { ...t, y: t.y + 0.35 }, 0.26 + half * 0.85))
    hurt(w, t.u, t.def.id);
}

/** It sweeps at knee height: lie flat, or jump it. */
function wire(w: World, m: Mind, t: Thing, { isHere, half, height }: Around, dt: number) {
  const h = w.hero,
    { id, group, u, period = 4, span = 0.5 } = t.def,
    s = shellOf(w, t.shell),
    R = walkR(s, t.y),
    middle = u + (group ? (w.groups[group]?.du ?? 0) : 0),
    y = t.y + T.wireAt;
  t.t += dt;
  t.u = middle + span * Math.sin((w.t / period) * TAU);
  if (
    h.shell === t.shell &&
    !h.on &&
    (m.jumpedFrom < t.y - 0.6 || m.jumpedFrom > y + 0.3) &&
    Math.abs(h.y - t.y) < 2 &&
    Math.abs(delta(s, h.u, middle)) * R < span * R + 1.2
  )
    h.safe = Math.max(h.safe, 0.5); // who climbs or falls into its reach cannot have seen it: time to land and look
  const gap = Math.abs(delta(s, h.u, t.u)) * R;
  if (isHere && gap < 0.12 + half * 0.8 && h.y < y + 0.04 && h.y + height > y - 0.04) hurt(w, t.u, id);
  for (const l of w.chunks) {
    if (l.state !== 'stuck' || l.shell !== t.shell || l.y >= y || l.y + T.chunkTop + 0.1 <= y) continue;
    const du = delta(s, l.u, t.u);
    if (Math.abs(du) * R >= 0.3) continue;
    l.state = 'fly';
    l.on = null;
    l.t = 0;
    l.vx = 2.5 * Math.sign(du || 1);
    l.vy = 4;
    emit(w, 'slide', l, { id, n: l.id });
  }
}

/** A place that takes the print of his whole thumb: lie flat on it for a moment. */
function print(w: World, t: Thing, { isHere }: Around, dt: number) {
  const { id } = t.def;
  if (t.on) return;
  if (!isHere || w.hero.squash < 1 || !near(w, w.hero, t, 0.7)) {
    t.t = 0;
    return;
  }
  t.t += dt;
  if (t.t <= 0.35) return;
  t.on = 1;
  if (!w.prints.includes(id)) w.prints.push(id);
  emit(w, 'print', t, { id, n: w.prints.length });
}

/** Where he comes back to. */
function check(w: World, m: Mind, t: Thing, { isHere }: Around, dt: number) {
  const isSpot = () => w.check.shell === t.shell && w.check.u === t.u,
    isExactly = () => isSpot() && Math.abs(w.check.y - t.y) <= 0.01;
  t.on = damp(t.on, isSpot() ? 1 : 0, 6, dt);
  if (isHere && w.hero.on && !m.swimming && near(w, w.hero, t, 1.6) && !isExactly()) {
    w.check = { shell: t.shell, u: t.u, y: t.y };
    emit(w, 'check', t, { id: t.def.id });
  }
  if (isExactly()) t.data.stamped = true;
  t.data.pull = pullOf(m, t);
}

/** Somebody who wants a pinch of him, and keeps it. */
function friend(w: World, t: Thing) {
  const { id, who } = t.def;
  if (t.on) {
    for (const l of w.chunks)
      if (l.state === 'given' && l.on === id) {
        l.shell = t.shell;
        l.u = t.u;
        l.y = t.y + 0.4;
      }
    return;
  }
  const at = { ...t, y: t.y + 0.5 },
    gift = w.chunks.find(
      (l) =>
        !l.china &&
        ((l.state === 'fly' && near(w, l, at, 0.95)) || (l.state === 'stuck' && l.t < 1 && near(w, l, at, 0.85))),
    );
  if (!gift) return;
  gift.state = 'given';
  gift.on = id;
  gift.vx = gift.vy = 0;
  w.hero.max = Math.max(1, w.hero.max - 1);
  t.on = 1;
  w.friends.push(who ?? id);
  emit(w, 'friend', t, { id, who });
}
