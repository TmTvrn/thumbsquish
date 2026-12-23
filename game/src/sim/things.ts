/** src/sim/things.ts: everything in the level that does something: plates, movers, sponge, needle, wire, prints, checkpoints, friends, holes. */
import { TAU, clamp, damp, type Input, type Spot, type World } from '../types';
import { delta, isOpen } from '../geom';
import { T, scaleOf } from './tune';
import { arrive, emit, lumpMind, mindOf, setMode, shellOf, waiting, type Mind, walkR } from './mind';
import { heightOf } from './body';
import { blockAt } from './space';
import { pullOf, takeString } from './ways';

const apart = (w: World, a: Spot, b: Spot) =>
  Math.hypot(delta(shellOf(w, a.shell), a.u, b.u) * walkR(shellOf(w, a.shell), a.y), a.y - b.y);
/** Are these two places closer than d (along the wall)? */
export const near = (w: World, a: Spot, b: Spot, d: number) => a.shell === b.shell && apart(w, a, b) < d;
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
  for (const l of w.lumps) if (l.state === 'stuck' && l.on !== 'wall' && over(l)) n += l.n ?? 1;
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
/** Do his feet stand in the white that creeps out from Finial? */
export function frosted(w: World, at: Spot): boolean {
  const f = w.things.find((t) => t.def.kind === 'finial'),
    r = f?.data.frost;
  if (!f || typeof r !== 'number' || r <= 0 || f.shell !== at.shell || Math.abs(at.y - f.y) >= 0.7) return false;
  const s = shellOf(w, at.shell);
  return Math.abs(delta(s, at.u, f.u)) * walkR(s, at.y) < r;
}
/** The white climbs him only while he stands in it, not while he is on his way out, and goes the moment he is out. A full squash cracks it. */
export function frost(w: World, m: Mind, dt: number) {
  const h = w.hero,
    f = w.things.find((t) => t.def.kind === 'finial'),
    cracks = m.fullPress;
  m.fullPress = false;
  if (!f || typeof f.data.frost !== 'number' || h.mode === 'held' || h.mode === 'lost') return;
  if (cracks && h.glaze > 0.04) {
    h.glaze = Math.max(0, h.glaze - T.frost[2]);
    emit(w, 'crack', h, { power: 0.6, id: 'glaze' });
  }
  if (h.on && h.mode !== 'door' && frosted(w, h)) {
    const away = Math.abs(h.vx) > 0.3 && Math.sign(h.vx) === Math.sign(delta(shellOf(w, h.shell), h.u, f.u) || 1);
    if (!away) h.glaze = Math.min(1, h.glaze + T.frost[0] * (h.squash > 0.9 ? 0.25 : 1) * dt);
  } else h.glaze = Math.max(0, h.glaze - T.frost[1] * dt);
}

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
    const g = (w.groups[d.group] ??= { du: 0, dy: 0, vu: 0, vy: 0 });
    if (d.flag) {
      // a machine with weight: sets off gently, arrives gently, about 2.4 units a second in between (or `period` seconds for the whole way)
      const long = Math.hypot((d.du ?? 0) * walkR(shellOf(w, d.shell), d.y), d.dy ?? 0),
        secs = d.period ?? Math.max(0.5, long / 2.4),
        to = drive(w, d.flag),
        at = (t.data.at as number) ?? 0,
        v = (t.data.v as number) ?? 0;
      const left = to - at,
        a = 6 / (secs * secs),
        vMax = 1.5 / secs,
        stop = Math.sqrt(2 * a * Math.abs(left)),
        want = Math.sign(left) * Math.min(vMax, stop),
        nv = v + clamp(want - v, -a * dt * 1.02, a * dt * 1.02);
      let next = at + nv * dt,
        keepV = nv;
      if (Math.abs(left) < 1e-4 || left > 0 !== to - next > 0) {
        next = to;
        keepV = 0;
      }
      t.data.at = next;
      t.data.v = keepV;
      t.on = next;
    } else t.on = 0.5 - 0.5 * Math.cos(((w.t % (d.period ?? 6)) / (d.period ?? 6)) * TAU);
    const du = (d.du ?? 0) * t.on,
      dy = (d.dy ?? 0) * t.on;
    g.vu = (du - g.du) / dt;
    g.vy = (dy - g.dy) / dt;
    g.du = du;
    g.dy = dy;
  }
}

/** Knock a pinch off him. It lies where it falls: he can have it back. */
export function hurt(w: World, from: number, id?: string) {
  const h = w.hero,
    m = mindOf(w);
  if (h.safe > 0 || h.mode === 'lost' || h.mode === 'held' || h.mode === 'door') return;
  const s = shellOf(w, h.shell);
  h.safe = T.safeTime;
  const dir = delta(s, h.u, from) >= 0 ? 1 : -1;
  emit(w, 'hurt', h, { id, n: h.size });
  m.splatLeft = 0;
  m.pulling = false;
  m.ridge = null;
  if (h.size <= 1) {
    setMode(h, 'lost');
    emit(w, 'lost', h);
    return;
  }
  const l = {
    id: m.nextId++,
    shell: h.shell,
    u: h.u,
    y: h.y + 0.3 * scaleOf(h.size),
    r: h.r,
    vx: -dir * 2.5,
    vy: 6,
    state: 'fly' as const,
    t: 0,
    on: null,
  };
  w.lumps.push(l);
  lumpMind(m, l).out = m.out;
  h.size--;
  h.vx = dir * 4.4;
  h.vy = 6.5;
  h.on = null;
  h.onClay = null;
  m.coyote = 0;
  m.jumpedFrom = m.highest = h.y;
  m.lipHelped = true;
  m.borrowedSpeed = 0;
  m.jumping = m.fullRise = false;
  m.stepLeft = 0;
  setMode(h, 'hurt');
}
export function comeBack(w: World, m: Mind) {
  const h = w.hero,
    c = w.check;
  w.lumps = w.lumps.filter((l) => l.state === 'given' || l.state === 'taken');
  m.lumps.clear();
  Object.assign(h, {
    shell: c.shell,
    u: c.u,
    y: c.y + 0.05,
    vx: 0,
    vy: 0,
    size: Math.max(1, h.max - w.lumps.filter((l) => l.state === 'taken').length),
    on: null,
    onClay: null,
    squash: 0,
    safe: 1.2,
    aim: null,
  });
  m.tearing = -1;
  arrive(m, h);
  setMode(h, 'air');
  emit(w, 'back', h);
}
export function throughDoor(w: World, m: Mind, i: Input, dt: number) {
  const h = w.hero,
    asked = waiting(m, i);
  if (h.modeT <= 0.42 && m.door) {
    const here = m.door.from;
    h.u += delta(shellOf(w, h.shell), here.u, h.u) * (1 - Math.exp(-9 * dt));
    return;
  }
  if (m.door) {
    Object.assign(h, {
      shell: m.door.to.shell,
      u: m.door.to.u,
      y: m.door.to.y + 0.02,
      vx: 0,
      vy: 0,
      on: null,
      onClay: null,
      squash: 0,
    });
    m.doorLock = m.door.id;
    m.door = null;
    h.modeT = 0.43;
    arrive(m, h);
    m.out = -0.35;
    emit(w, 'doorOut', h, { id: m.doorLock });
  }
  if (h.modeT > (asked ? 0.55 : 0.8)) {
    setMode(h, 'air');
    if (asked) m.jumpBuffer = T.jumpBuffer;
  } // who is in a hurry is out sooner, and jumps
}

function enter(w: World, m: Mind, id: string, to: Spot, from: Spot) {
  const h = w.hero;
  m.door = { to, from, id };
  m.doorWanted = 0;
  setMode(h, 'door');
  h.vx = h.vy = 0;
  h.on = null;
  h.aim = null;
  m.splatLeft = 0;
  m.pulling = false;
  m.ridge = null;
  emit(w, 'door', h, { id });
}

export function runThings(w: World, m: Mind, i: Input, dt: number) {
  const h = w.hero,
    H = heightOf(w),
    able = h.mode !== 'door' && h.mode !== 'lost' && h.mode !== 'held' && !m.way,
    upNow = i.y > 0.5 && !i.throw && m.upRecently > 0 && m.tearing < 0;
  m.upHeldFor = upNow ? m.upHeldFor + dt : 0;
  if (i.y < 0.3) m.upLock = false;
  m.doorWanted = upNow && able ? T.doorWish : i.throw || m.tearing >= 0 || !able ? 0 : Math.max(0, m.doorWanted - dt);
  if (m.doorWanted <= 0) m.doorRattled = false;
  const go = (s: number) => !m.upLock && (upNow ? m.upHeldFor > s : m.doorWanted > 0); // a touch too early still counts, a throw upwards does not
  // from anywhere on the rim he can leap into the pot
  const mouth = w.level.doors.find((d) => d.id === 'mouth');
  if (
    mouth &&
    able &&
    h.on === 'rim' &&
    h.shell === mouth.a.shell &&
    h.mode !== 'hurt' &&
    h.glaze < 0.98 &&
    m.doorLock !== mouth.id &&
    !w.flags.finale &&
    (!mouth.flag || w.flags[mouth.flag]) &&
    go(0.05)
  )
    enter(w, m, mouth.id, mouth.b, { shell: h.shell, u: h.u, y: h.y });
  for (const d of w.level.doors) {
    const r = d.auto ? d.r : Math.max(d.r, T.doorR),
      by = (p: Spot) => near(w, h, p, r) && Math.abs(h.y - p.y) < Math.max(0.8, d.r),
      a = by(d.a),
      b = d.id !== 'mouth' && by(d.b);
    if (!a && !b) {
      if (m.doorLock === d.id && !near(w, h, d.a, r * 1.3) && !near(w, h, d.b, r * 1.3)) m.doorLock = null;
      continue;
    }
    if (!d.auto && able && h.on && m.doorLock === d.id && i.y < 0.3) {
      m.doorLock = null;
      m.doorWanted = 0;
    } // up must be let go before the hole takes him back
    if (!able || m.door || h.mode === 'hurt' || m.doorLock === d.id || h.glaze >= 0.98) continue;
    if (!isOpen(w, d)) {
      if (m.doorWanted > 0 && !m.doorRattled && !m.upLock) {
        m.doorRattled = true;
        emit(w, 'shut', a ? d.a : d.b, { id: d.id });
      }
      continue;
    }
    if (d.auto || go(0.05)) {
      enter(w, m, d.id, a ? d.b : d.a, a ? d.a : d.b);
      break;
    }
  }
  const tag =
    able &&
    h.on &&
    h.mode !== 'hurt' &&
    h.mode !== 'door' &&
    !m.door &&
    !m.swimming &&
    h.glaze < 0.98 &&
    !w.flags.finale &&
    !w.flags.ask &&
    go(0.12)
      ? w.things.find((t) => t.def.id === 'check-pan')
      : undefined;
  if (tag && near(w, h, tag, T.doorR)) takeString(w, m, tag);
  for (const t of w.things) {
    const d = t.def,
      s = shellOf(w, t.shell);
    if (!s) continue;
    const R = walkR(s, t.y),
      here = h.shell === t.shell && h.mode !== 'lost' && h.mode !== 'door';
    if (d.group && w.groups[d.group] && d.kind !== 'mover') {
      const g = w.groups[d.group],
        du = (t.data.gu as number) ?? 0,
        dy = (t.data.gy as number) ?? 0;
      if (d.kind !== 'wire') t.u += g.du - du;
      t.y += g.dy - dy;
      t.data.gu = g.du;
      t.data.gy = g.dy;
    } // on top of wherever the story has put it
    if (d.kind === 'plate') {
      const n = weightAt(w, t, d.w ?? 1.4),
        on = n >= (d.need ?? 1),
        was = t.data.down === true;
      t.data.down = on;
      t.data.weight = n;
      t.data.need = d.need ?? 1;
      t.data.stays = weightAt(w, t, d.w ?? 1.4, false);
      /* what is still there when he steps off */ if (n !== ((t.data.load as number) ?? 0))
        emit(w, 'load', t, { id: d.id, n, power: n / (d.need ?? 1) });
      t.data.load = n;
      t.on = damp(t.on, clamp(n / (d.need ?? 1), 0, 1), 10, dt);
      if (d.flag) w.flags[d.flag] = on ? 1 : 0;
      if (on !== was) emit(w, 'plate', t, { id: d.id, power: on ? 1 : 0 });
    } else if (d.kind === 'sponge') {
      t.t += dt;
      t.on = damp(t.on, h.on === d.id ? 0.4 : 0, 8, dt);
    } else if (d.kind === 'needle') {
      if (here && near(w, { ...h, y: h.y + H * 0.4 }, { ...t, y: t.y + 0.35 }, 0.26 + T.half * scaleOf(h.size) * 0.85))
        hurt(w, t.u, d.id);
    } else if (d.kind === 'wire') {
      // it sweeps at knee height: lie flat, or jump it
      const P = d.period ?? 4,
        off = d.group ? (w.groups[d.group]?.du ?? 0) : 0;
      t.t += dt;
      t.u = d.u + off + (d.span ?? 0.5) * Math.sin((w.t / P) * TAU);
      if (
        h.shell === t.shell &&
        !h.on &&
        (m.jumpedFrom < t.y - 0.6 || m.jumpedFrom > t.y + T.wireAt + 0.3) &&
        Math.abs(h.y - t.y) < 2 &&
        Math.abs(delta(s, h.u, d.u + off)) * R < (d.span ?? 0.5) * R + 1.2
      )
        h.safe = Math.max(h.safe, 0.5); // who climbs or falls into its reach cannot have seen it: time to land and look
      if (
        here &&
        Math.abs(delta(s, h.u, t.u)) * R < 0.12 + T.half * scaleOf(h.size) * 0.8 &&
        h.y < t.y + T.wireAt + 0.04 &&
        h.y + H > t.y + T.wireAt - 0.04
      )
        hurt(w, t.u, d.id);
      for (const l of w.lumps)
        if (
          l.state === 'stuck' &&
          l.shell === t.shell &&
          l.y < t.y + T.wireAt &&
          l.y + T.lumpTop + 0.1 > t.y + T.wireAt &&
          Math.abs(delta(s, l.u, t.u)) * R < 0.3
        ) {
          l.state = 'fly';
          l.on = null;
          l.t = 0;
          l.vx = 2.5 * Math.sign(delta(s, l.u, t.u) || 1);
          l.vy = 4;
          emit(w, 'slide', l, { id: d.id, n: l.id });
        }
    } else if (d.kind === 'print') {
      if (!t.on) {
        if (here && h.squash >= 1 && near(w, h, t, 0.7)) {
          t.t += dt;
          if (t.t > 0.35) {
            t.on = 1;
            if (!w.prints.includes(d.id)) w.prints.push(d.id);
            emit(w, 'print', t, { id: d.id, n: w.prints.length });
          }
        } else t.t = 0;
      }
    } else if (d.kind === 'check') {
      t.on = damp(t.on, w.check.shell === t.shell && w.check.u === t.u ? 1 : 0, 6, dt);
      if (
        here &&
        h.on &&
        !m.swimming &&
        near(w, h, t, 1.6) &&
        (w.check.shell !== t.shell || w.check.u !== t.u || Math.abs(w.check.y - t.y) > 0.01)
      ) {
        w.check = { shell: t.shell, u: t.u, y: t.y };
        emit(w, 'check', t, { id: d.id });
      }
      if (w.check.shell === t.shell && w.check.u === t.u && Math.abs(w.check.y - t.y) <= 0.01) t.data.stamped = true;
      t.data.pull = pullOf(m, t);
    } else if (d.kind === 'friend') {
      if (!t.on) {
        const at = { ...t, y: t.y + 0.5 },
          l = w.lumps.find(
            (l) =>
              !l.china &&
              ((l.state === 'fly' && near(w, l, at, 0.95)) || (l.state === 'stuck' && l.t < 1 && near(w, l, at, 0.85))),
          );
        if (l) {
          l.state = 'given';
          l.on = d.id;
          l.vx = l.vy = 0;
          h.max = Math.max(1, h.max - 1);
          t.on = 1;
          w.friends.push(d.who ?? d.id);
          emit(w, 'friend', t, { id: d.id, who: d.who });
        }
      } else
        for (const l of w.lumps)
          if (l.state === 'given' && l.on === d.id) {
            l.shell = t.shell;
            l.u = t.u;
            l.y = t.y + 0.4;
          }
    }
  }
}
/** Crumbled clay grows back, but never around somebody. */
export function regrow(w: World, m: Mind, dt: number) {
  for (const id in m.crumbled) {
    if ((m.crumbled[id] -= dt) > 0) continue;
    m.crumbled[id] = 0;
    const h = w.hero,
      hit = blockAt(w, h.shell, h.u, h.y, T.half * scaleOf(h.size) - 0.01, heightOf(w)),
      lump = w.lumps.some((l) => blockAt(w, l.shell, l.u, l.y, 0.2, 0.3)?.b.id === id);
    if (hit?.b.id === id || lump) m.crumbled[id] = 0.15;
    else {
      delete m.crumbled[id];
      emit(w, 'regrow', w.hero, { id });
    }
  }
}
