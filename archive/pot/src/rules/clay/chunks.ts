/** What his chunks do out there: fly, hold on, sag and peel, run together, and come home into him. */
import { clamp } from '../../core/math';
import { clayOf, type Hero, type Chunk, type World } from '../../core/world';
import type { Block, Clay, Ledge } from '../../core/level';
import { delta, ledgeY, WALK } from '../../core/geometry';
import { T, chunkHalf, chunkTop, rulesOf } from '../tuning';
import {
  emit,
  groupOf,
  itemOf,
  chunkMind,
  chunkNamed,
  nameOf,
  shellOf,
  walkR,
  type ChunkMind,
  type Mind,
} from '../mind';
import { measuresOf } from '../hero/body';
import { blockAt, clearOf, fits, groundAt, headroom, isGone, slipAt } from '../level/space';
import { fly, landsWithin, swingChunk, wallClay, type Say } from './flight';

const pinchesIn = (l: Chunk) => l.n ?? 1;

/** It sets off for home, after `wait` seconds. */
export function goHome(m: Mind, l: Chunk, wait: number) {
  const mind = chunkMind(m, l);
  l.state = 'home';
  l.t = 0;
  l.on = null;
  l.vx = l.vy = 0;
  mind.delay = wait;
  mind.grip = null;
  mind.riseGravity = 0;
}

export function moveChunks(w: World, m: Mind, dt: number) {
  const say: Say = (type, l, more) =>
    emit(w, type, l, more ? { ...more, id: more.id ?? String(l.id), n: l.id } : { n: l.id });
  const gone = new Set<Chunk>(),
    { scale } = measuresOf(w.hero.size); // as he was before any of them came home in this step
  for (const l of w.chunks) {
    if (l.state === 'given' || l.state === 'taken') continue;
    const mind = chunkMind(m, l);
    l.t += dt;
    if (l.state === 'home') {
      if (hurryHome(w, m, l, mind, scale, dt)) gone.add(l);
    } else if (l.state === 'stuck') {
      keep(w, m, l, mind, dt);
      swingChunk(w, l, mind, dt);
    } else flyOn(w, m, l, mind, dt, say);
  }
  if (rulesOf(w).chunksMerge) mergeChunks(w, m, dt, gone);
  if (!gone.size) return;
  for (const l of gone) m.chunks.delete(l.id);
  w.chunks = w.chunks.filter((l) => !gone.has(l));
}

function flyOn(w: World, m: Mind, l: Chunk, mind: ChunkMind, dt: number, say: Say) {
  if (mind.slipFree > 0) mind.slipFree -= dt;
  else if (slipAt(w, l.shell, l.u, l.y)) {
    l.vy = Math.min(l.vy, -4);
    l.vx *= 1 - 6 * dt;
    if (mind.riseGravity) {
      mind.riseGravity = 0;
      l.on = null;
    }
  }
  const fate = fly(w, l, mind, dt, say);
  swingChunk(w, l, mind, dt);
  if (fate === 'stuck') {
    l.state = 'stuck';
    l.t = 0;
    l.vx = l.vy = 0;
    mind.borneFor = 0;
    mind.riseGravity = 0;
    mind.landedAtPress = m.pressCount;
    shove(w, m, l, mind);
  } else if (fate === 'lost' || l.t > 6 || blockAt(w, l.shell, l.u, l.y + 0.03, 0.1, 0.2)) goHome(m, l, 0);
}

/** On its way back to him. Returns true once the last of it has gone into him. */
function hurryHome(w: World, m: Mind, l: Chunk, mind: ChunkMind, scale: number, dt: number): boolean {
  const h = w.hero;
  if ((mind.delay -= dt) > 0) {
    swingChunk(w, l, mind, dt);
    return false;
  }
  if (h.mode === 'lost' || h.mode === 'door') return false;
  if (l.shell !== h.shell) {
    if (l.t >= 0.25 + mind.delay) followThroughHole(w, l, mind);
    return false;
  }
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    dx = delta(s, h.u, l.u) * R,
    dy = h.y + 0.4 * scale - l.y,
    gap = Math.hypot(dx, dy) || 1,
    speed = T.homeSpeed * clamp(0.25 + l.t * 1.4, 0, 1.8),
    reach = rulesOf(w).chunksMerge ? 0.3 + 0.3 * scale : 0.35;
  if (gap < reach + speed * dt || mind.atOnce) {
    l.china = false;
    if (h.mode !== 'held' && grow(w, m)) {
      emit(w, 'absorb', h, { n: h.size, id: String(l.id) });
      if (pinchesIn(l) <= 1) return true;
      l.n!--;
    } else if (h.mode === 'held' || pinchesIn(l) <= 1) {
      // no room to grow: it waits at his heels
      mind.atOnce = false;
      l.u = h.u - ((h.face * 0.5) / R) * Math.cos(l.t * 3 + l.id);
      l.y = h.y + 0.35 + 0.15 * Math.abs(Math.sin(l.t * 7 + l.id));
      swingChunk(w, l, mind, dt);
    }
    return false;
  }
  l.vx = (dx / gap) * speed;
  l.vy = (dy / gap) * speed;
  l.u += (l.vx * dt) / R;
  l.y += (l.vy + Math.sin(l.t * 16) * 1.6) * dt;
  swingChunk(w, l, mind, dt);
  return false;
}
/** It comes out of the hole he came through, if that is near, and otherwise from above. */
function followThroughHole(w: World, l: Chunk, mind: ChunkMind) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    hole = w.level.doors
      .flatMap((d) => [d.a, d.b])
      .find((at) => at.shell === h.shell && Math.abs(at.y - h.y) < 5 && Math.abs(delta(s, at.u, h.u)) < 1.2);
  l.shell = h.shell;
  l.u = hole ? hole.u : h.u + 0.25 * (l.id % 2 ? 1 : -1);
  l.y = hole ? hole.y + 0.3 : h.y + 2.5;
  mind.out = hole ? 0 : WALK;
  l.t = 0.25;
}

/** Room to grow by one pinch, here or a small shuffle away? Then he does. Growing never pushes him into anything. */
function grow(w: World, m: Mind): boolean {
  const h = w.hero;
  if (h.size >= h.max) return true;
  if (h.on && m.fromAbove.near) return false; // not under something that is coming down
  const { scale, half, tall, low } = measuresOf(h.size + 1),
    R = walkR(shellOf(w, h.shell), h.y),
    feet = h.y - m.stepLeft;
  for (const dx of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3])
    for (const dy of h.on ? [0] : [0, -0.15, -0.35]) {
      const u = h.u + dx / R,
        y = feet + dy;
      if (!fits(w, h.shell, u, y, half, low) || (dy < 0 && groundAt(w, h.shell, h.u, half, y, feet))) continue;
      if (h.on && dx !== 0 && !groundAt(w, h.shell, u, half, feet - 0.1, feet + 0.1)) continue;
      h.u = u;
      h.y += dy;
      h.size++;
      const room = headroom(w, h.shell, h.u, y, half - 0.01);
      h.squash = Math.max(h.squash, clamp((tall - room) / ((T.tall - T.low) * scale), 0, 1));
      if (m.stepLeft !== 0) {
        h.y -= m.stepLeft;
        m.stepLeft = 0;
      }
      return true;
    }
  return false;
}

/** All his clay wants to be one again: chunks that lie close creep together and run into one, one that lands on another sinks into it, and whatever he walks into goes back into him. */
function mergeChunks(w: World, m: Mind, dt: number, gone: Set<Chunk>) {
  for (const l of w.chunks) {
    if (l.state !== 'stuck' || l.china || gone.has(l)) continue;
    if (walksInto(w, w.hero, l)) {
      goHome(m, l, 0);
      continue;
    }
    const s = shellOf(w, l.shell),
      R = walkR(s, l.y);
    for (const other of w.chunks) {
      if (other === l || other.state !== 'stuck' || other.china || gone.has(other) || other.shell !== l.shell) continue;
      const mine = pinchesIn(l),
        theirs = pinchesIn(other);
      if (mine > theirs || (mine === theirs && l.id < other.id)) continue; // the smaller goes to the bigger
      const isOnIt = l.on === nameOf(other),
        dx = delta(s, other.u, l.u) * R,
        gap = Math.abs(dx),
        near = (chunkHalf(l.n) + chunkHalf(other.n)) * 1.3;
      if (!isOnIt && (l.on !== other.on || Math.abs(other.y - l.y) > 0.4 || gap > near)) continue;
      if (l.t < (isOnIt ? 0.04 : 0.12) || other.t < 0.12) continue;
      const speed = 0.22 + 1.1 * (1 - gap / near),
        share = mine / (mine + theirs);
      if (gap > 0.14) {
        l.u += (Math.sign(dx) * speed * (1 - share) * dt) / R;
        if (l.on !== 'wall') other.u -= (Math.sign(dx) * speed * share * dt) / R;
        break;
      }
      other.u -= (dx * share) / R;
      other.n = theirs + mine;
      other.t = 0.13;
      gone.add(l);
      if (w.hero.on === nameOf(l)) w.hero.on = nameOf(other);
      for (const q of w.chunks) if (q.on === nameOf(l)) q.on = nameOf(other);
      emit(w, 'merge', other, { id: String(other.id), n: other.n, power: clamp(other.n / 5, 0.2, 1) });
      break;
    }
  }
}
function walksInto(w: World, h: Hero, l: Chunk): boolean {
  if (l.shell !== h.shell || l.on === 'wall' || l.t <= 0.45) return false;
  if (h.mode !== 'ground' || !h.on || h.on.startsWith('chunk') || Math.abs(h.y - l.y) >= 0.2) return false;
  const s = shellOf(w, l.shell),
    dx = delta(s, l.u, h.u) * walkR(s, l.y);
  return Math.abs(dx) < measuresOf(h.size).half + 0.3 + chunkHalf(l.n) * 0.6 && h.vx * dx > 0.2;
}

/** A chunk that has taken hold: rides, sags, sinks, peels, falls. */
function keep(w: World, m: Mind, l: Chunk, mind: ChunkMind, dt: number) {
  const slip = slipAt(w, l.shell, l.u, l.y),
    stays = l.on === 'wall' ? !slip && hang(w, l, mind, dt) : lie(w, l, mind, !slip, dt);
  if (stays) shove(w, m, l, mind);
  else if (l.state === 'stuck') {
    // under falling slip nothing stays lying: it is washed out at the side
    const wasLying = l.on !== 'wall';
    l.state = 'fly';
    l.on = null;
    l.t = 0;
    l.vx = l.vy = 0;
    mind.grip = null;
    mind.borneFor = 0;
    if (slip && wasLying) {
      l.vx = 2.4 * (Math.sign(delta(shellOf(w, l.shell), l.u, slip.u)) || 1);
      l.vy = 3;
      mind.slipFree = 0.35;
    }
    emit(w, 'slide', l, { id: String(l.id), n: l.id });
  }
}
/** On the wall, or on the side of a block. Returns false when it peels off. */
function hang(w: World, l: Chunk, mind: ChunkMind, dt: number): boolean {
  const h = w.hero,
    grip = mind.grip ? itemOf(w, mind.grip)?.item : null;
  if (mind.grip && (!grip || isGone(w, mind.grip))) return false;
  const group = groupOf(w, mind.grip);
  if (group) {
    l.u += group.vu * dt;
    l.y += group.vy * dt;
  }
  const clay = grip ? clayOf(w, grip) : wallClay(w, l),
    bearsHim = h.on === nameOf(l),
    max = T.wallHold[clay],
    before = mind.borneFor;
  if (clay === 'glazed') return false;
  mind.borneFor = bearsHim
    ? mind.borneFor + dt * (T.wallWear[0] + T.wallWear[1] * h.size)
    : Math.max(0, mind.borneFor - dt * 0.3);
  if (bearsHim) l.y -= 0.32 * Math.max(0, (mind.borneFor / max) ** 2 - (before / max) ** 2);
  else if (clay === 'wet') l.y -= 0.12 * dt;
  if (mind.borneFor > max) return false;
  if (clay === 'wet') {
    const under = groundAt(w, l.shell, l.u, 0.15, l.y - 0.05, l.y + 0.02, nameOf(l));
    if (under) {
      l.on = under.id;
      mind.grip = null;
    }
  }
  return true;
}
/** On something. Returns false when that is gone, or has turned to glaze under it (then it is sliding already). */
function lie(w: World, l: Chunk, mind: ChunkMind, isDry: boolean, dt: number): boolean {
  if (!l.on || isGone(w, l.on)) return false;
  const { y, clay } = topUnder(w, l, l.on, mind, dt);
  if (y === null || !isDry) return false;
  if (clay === 'glazed' && !l.china) {
    l.state = 'fly';
    l.t = 0;
    mind.slidFor = 0;
    l.vx = w.hero.face;
    emit(w, 'slide', l, { clay, id: l.on, n: l.id });
    return false;
  }
  if (clay === 'wet' && !l.china) {
    const bearsHim = w.hero.on === nameOf(l);
    mind.sunk = Math.min(T.sinkMax, mind.sunk + T.sinkSpeed * (bearsHim ? 3 : 1) * dt);
  }
  l.y = y - mind.sunk;
  l.wet = clay === 'wet';
  return true;
}
/** How high the thing it lies on is now, and what clay. Takes it along if that moves. */
function topUnder(w: World, l: Chunk, on: string, mind: ChunkMind, dt: number): { y: number | null; clay: Clay } {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y);
  if (on.startsWith('chunk')) {
    const other = chunkNamed(w, on),
      isThere =
        other?.state === 'stuck' && Math.abs(delta(s, l.u, other.u)) * R <= Math.max(0.5, landsWithin(w) + 0.02);
    return { y: isThere ? other.y + chunkTop(other.n) : null, clay: 'firm' };
  }
  const found = itemOf(w, on),
    group = groupOf(w, on);
  if (group) l.u += group.vu * dt;
  if (found?.block) return { y: (found.item as Block).y1 + (group?.dy ?? 0), clay: clayOf(w, found.item) };
  const ledge = found ? (found.item as Ledge) : w.ridges.find((r) => r.id === on);
  if (ledge) {
    const near = l.y + mind.sunk + (group ? group.vy * dt : 0);
    return { y: ledgeY(s, ledge, l.u, 0.2 / R, near, group), clay: found ? clayOf(w, ledge) : 'firm' };
  }
  const thing = w.things.find((t) => t.def.id === on);
  return { y: thing?.def.kind === 'sponge' ? thing.y + T.spongeTop : null, clay: 'firm' };
}

/** A block has moved into it: it is pushed along, or comes home. */
function shove(w: World, m: Mind, l: Chunk, mind: ChunkMind) {
  const s = shellOf(w, l.shell),
    y = l.y + 0.03,
    hit =
      blockAt(w, l.shell, l.u, y, 0.18, 0.2, mind.grip ?? l.on ?? undefined) ?? blockAt(w, l.shell, l.u, y, 0.12, 0.2);
  if (!hit) return;
  const middle = (hit.b.u0 + hit.b.u1) / 2 + hit.du,
    du = clearOf(s, hit, 0.2, l.y, delta(s, l.u, middle) > 0 ? 1 : -1);
  if (Math.abs(du) * walkR(s, l.y) < 0.3 && fits(w, l.shell, l.u + du, y, 0.18, 0.2)) l.u += du;
  else goHome(m, l, 0);
}
