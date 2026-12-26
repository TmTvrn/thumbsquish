/** Moments in which he is on his way and the rules carry him: hauling himself over an edge, pouring over the rim, up the string of tags. */
import { clamp, smooth } from '../../core/math';
import { clayOf, type Thing, type World } from '../../core/world';
import type { Block } from '../../core/level';
import type { Input } from '../../core/input';
import { delta } from '../../core/geometry';
import { T, scaleOf, rulesOf } from '../tuning';
import { emit, groupOf, itemOf, setMode, shellOf, waiting, type Mind, walkR } from '../mind';
import { measuresOf, type Move } from './body';
import { clearOf, fits, groundAt, headroom, isGone } from '../level/space';

export type Way =
  | {
      kind: 'haul';
      t: number;
      id: string;
      side: 1 | -1;
      from: number;
      top: number;
      rise: number;
      u: number;
      to: number;
      room: number;
    }
  | {
      kind: 'pour';
      t: number;
      y: number;
      /** how far down it takes him, and how far from the wall */ deep: number;
      out: number;
    }
  | { kind: 'string'; t: number; from: Thing; to: Thing; u: number; y: number; du: number };

/** An edge just above his feet, beside him, that he is (or was a moment ago) leaning to: he takes hold of it. */
export function grab(w: World, m: Mind, { half, low, tall, height, gravity }: Move): boolean {
  const h = w.hero,
    s = shellOf(w, h.shell),
    R = walkR(s, h.y);
  if (h.on || h.mode === 'slam' || h.mode === 'hurt' || m.tearing >= 0 || m.steerAge > T.haulLate) return false;
  const side = m.steerSide;
  for (const b of s.blocks) {
    const gr = b.group ? w.groups[b.group] : undefined,
      dy = gr?.dy ?? 0,
      du = gr?.du ?? 0,
      top = b.y1 + dy,
      rise = top - h.y;
    if (
      rise <= 0.02 ||
      rise >= T.haul ||
      b.y0 + dy >= h.y + height ||
      b.end ||
      b.id === m.letGoOf ||
      clayOf(w, b) === 'glazed' ||
      isGone(w, b.id)
    )
      continue;
    const mid = (b.u0 + b.u1) / 2 + du,
      v = mid + delta(s, h.u, mid),
      hit = { b, du, v },
      gap = clearOf(s, hit, half, h.y, -side as 1 | -1) * R * side;
    if (gap < -0.03 || gap > 0.1) continue; // beside it, not over or under it
    const up = m.jumping || m.fullRise ? gravity : gravity * T.gravityLetGo;
    if (h.vy > 0 && (h.vy * h.vy) / (2 * up) > rise - 0.04) continue; // this jump takes him over by itself
    if (!fits(w, h.shell, h.u, h.y, half, rise + low)) continue;
    const wide = (b.u1 - b.u0) * R;
    for (const far of [half + 0.1, half * 0.7, 0.16]) {
      const to = h.u + (side * (Math.max(0, gap) + Math.min(far, half + wide / 2))) / R;
      if (!fits(w, h.shell, to, top, half, low) || !fits(w, h.shell, (h.u + to) / 2, top, half, low)) continue;
      m.way = {
        kind: 'haul',
        t: 0,
        id: b.id,
        side,
        from: h.y,
        top,
        rise,
        u: h.u,
        to,
        room: Math.min(
          tall,
          headroom(w, h.shell, to, top, half - 0.01),
          headroom(w, h.shell, h.u, h.y, half - 0.01) - rise,
        ),
      };
      h.vx = h.vy = 0;
      h.face = side;
      h.wall = side;
      m.jumping = m.fullRise = false;
      m.borrowedSpeed = 0;
      m.coyote = 0;
      m.splatLeft = 0;
      setMode(h, 'cling');
      emit(w, 'haul', h, { id: b.id, power: clamp(rise / T.haul, 0, 1) });
      return true;
    }
  }
  return false;
}
/** The fired rings under the rim: he could run round them for ever and never step off. */
function ringOf(w: World, id: string | null): Block | null {
  const it = id ? itemOf(w, id) : undefined,
    b = it?.block ? (it.item as Block) : null;
  return b && b.u1 - b.u0 > 2.5 ? b : null;
}
/** Pressing down without moving, long enough, on the rim or on a ring: he pours over the outer lip. It is the way down from where there is no edge to step off. */
export function pourOver(w: World, m: Mind, i: Input, dt: number) {
  if (rulesOf(w).windsUp) return; // only the pot has an outside to pour down: on the journey there is nothing behind a rock
  const h = w.hero,
    still =
      h.on !== null &&
      h.mode === 'flat' &&
      i.squash &&
      !i.throw &&
      Math.abs(i.x) < 0.2 &&
      Math.abs(h.vx) < 0.2 &&
      !w.flags.finale &&
      !w.flags.ask,
    ring = still && h.on !== 'rim' ? ringOf(w, h.on) : null;
  if (!still || (h.on !== 'rim' && !ring)) {
    m.lyingFor = 0;
    return;
  }
  const k = scaleOf(h.size),
    s = shellOf(w, h.shell),
    tall = (T.tall + (T.low - T.tall) * 0.2) * k /* as he hangs there */,
    deep = ring ? ring.y1 - ring.y0 + tall + 0.1 : 1.15;
  m.lyingFor += dt;
  if (m.lyingFor < (ring ? T.pourRing : T.pourAfter)) return;
  // not when he only keeps his head down under something sharp, and not into something that is in the way below
  if (
    ring &&
    (!fits(w, h.shell, h.u, h.y - deep, T.half * k, tall) ||
      w.things.some(
        (t) =>
          (t.def.kind === 'wire' || t.def.kind === 'needle') &&
          t.shell === h.shell &&
          Math.abs(t.y - h.y) < 1.8 &&
          Math.abs(delta(s, t.u, h.u)) * walkR(s, h.y) < 1.7,
      ))
  )
    return;
  m.lyingFor = 0;
  m.way = { kind: 'pour', t: 0, y: h.y, deep, out: ring ? ring.depth + T.half * k + 0.08 : 1.45 };
  emit(w, 'pour', h, { id: h.on!, power: k });
  h.on = null;
  h.onClay = null;
  h.slope = 0;
  h.vx = 0;
  m.pressedFor = 0;
  setMode(h, 'air');
}
/** Up at the tag on the wheel: to the highest one outside that carries his thumb. */
export function takeString(w: World, m: Mind, t: Thing): boolean {
  const h = w.hero;
  let to: Thing | null = null;
  for (const q of w.things)
    if (
      q.def.kind === 'check' &&
      q.shell === t.shell &&
      q.data.stamped &&
      q.y > t.y + T.stringUp &&
      (!to || q.y > to.y)
    )
      to = q;
  if (!to) return false;
  m.way = { kind: 'string', t: 0, from: t, to, u: h.u, y: h.y, du: delta(shellOf(w, h.shell), to.u, h.u) };
  h.vx = h.vy = 0;
  h.on = null;
  h.onClay = null;
  h.squash = 0;
  h.aim = null;
  h.face = m.way.du < 0 ? -1 : 1;
  h.wall = h.face;
  m.tearing = -1;
  m.splatLeft = 0;
  m.pulling = false;
  m.ridge = null;
  m.stepLeft = 0;
  m.upLock = true;
  setMode(h, 'cling');
  emit(w, 'string', h, { id: t.def.id });
  return true;
}

/** Lets go of him, in the air. */
const drop = (w: World, m: Mind, vy = 0) => {
  const h = w.hero;
  m.way = null;
  h.vy = vy;
  h.on = null;
  h.wall = 0;
  m.jumpedFrom = m.highest = h.y;
  m.wentUp = false;
  m.lipHelped = true;
  m.jumping = m.fullRise = false;
  setMode(h, 'air');
};
type Haul = Extract<Way, { kind: 'haul' }>;
type Pour = Extract<Way, { kind: 'pour' }>;
type Climb = Extract<Way, { kind: 'string' }>;

export function carry(w: World, m: Mind, i: Input, dt: number) {
  const way = m.way!;
  way.t += dt;
  m.steerAge = 9;
  if (way.kind === 'haul') haul(w, m, way, i, dt);
  else if (way.kind === 'pour') pour(w, m, way, dt);
  else upString(w, m, way, dt);
}
/** Up beside the edge, then across onto it. Steering away or pressing lets go. */
function haul(w: World, m: Mind, way: Haul, i: Input, dt: number) {
  const h = w.hero,
    { half, tall, low } = measuresOf(h.size),
    found = itemOf(w, way.id),
    group = groupOf(w, way.id),
    letGo = () => {
      m.letGoOf = way.id;
      drop(w, m);
    };
  if (!found?.block || isGone(w, way.id) || i.x * way.side < -0.4 || (i.squash && !m.prev.squash)) return letGo();
  const top = (found.item as Block).y1 + (group?.dy ?? 0),
    du = (group?.vu ?? 0) * dt,
    upTime = T.haulTime * (0.6 + 0.4 * (way.rise / T.haul)),
    up = smooth(0, 1, way.t / upTime),
    over = smooth(0, 1, (way.t - upTime) / T.haulOver);
  way.u += du;
  way.to += du;
  const y = way.from + (top - way.top) + way.rise * up,
    u = way.u + (way.to - way.u) * over;
  h.squash = clamp(Math.max(((tall - way.room) / (tall - low)) * up, h.squash - T.pressRate * dt), 0, 1);
  if (!fits(w, h.shell, u, y, half, tall + (low - tall) * h.squash)) return letGo();
  h.vy = (y - h.y) / dt;
  h.y = y;
  h.u = u;
  if (over < 1) return;
  const on = groundAt(w, h.shell, h.u, half, top - 0.05, top + 0.05);
  if (!on) return drop(w, m);
  m.way = null;
  Object.assign(h, {
    y: on.y,
    vy: 0,
    vx: i.x * way.side > 0.4 ? way.side * T.haulOff : 0,
    on: on.id,
    onClay: on.clay,
    slope: on.slope,
    wall: 0,
  });
  m.highest = m.jumpedFrom = h.y;
  m.letGoOf = null;
  m.coyote = T.coyote;
  if (waiting(m, i)) m.jumpBuffer = T.jumpBuffer;
  setMode(h, 'ground');
  emit(w, 'land', h, { power: 0.12, clay: on.clay, id: on.id });
}
/** First out over the lip, then down. */
function pour(w: World, m: Mind, way: Pour, dt: number) {
  const h = w.hero,
    [out, down] = T.pour,
    part = clamp((way.t - out) / (down * Math.sqrt(way.deep / 1.15)), 0, 1),
    y = way.y - way.deep * part * part;
  h.vy = (y - h.y) / dt;
  h.y = y;
  h.squash = way.t < out ? 1 : 1 - 0.8 * part;
  if (part < 1) return;
  drop(w, m, -4.6);
  h.vx = 0;
}
function upString(w: World, m: Mind, way: Climb, dt: number) {
  const h = w.hero,
    [start, end] = T.string,
    part = smooth(start, end, way.t),
    y = way.y + (way.to.y + 0.03 - way.y) * part;
  h.safe = Math.max(h.safe, 0.3);
  h.vy = (y - h.y) / dt;
  h.y = y;
  h.u = way.u + way.du * part;
  h.vx = 0;
  if (way.t < end) return;
  drop(w, m);
  emit(w, 'stringOut', h, { id: way.to.def.id });
}
/** How taut a tag's string is. */
export const pullOf = (m: Mind, t: Thing): number => {
  const a = m.way;
  return a?.kind === 'string' && (a.from === t || a.to === t)
    ? smooth(0, T.string[0], a.t) * (1 - smooth(T.string[1] - 0.12, T.string[1], a.t))
    : 0;
};
