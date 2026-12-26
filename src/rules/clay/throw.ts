/** A pinch leaves his hand: where to, how fast, and the arc it will fly, for the real thing and for the drawn one. */
import { clamp } from '../../core/math';
import type { Clay, Spot } from '../../core/level';
import type { Hero, Chunk, World } from '../../core/world';
import { delta, WALK } from '../../core/geometry';
import { DT, T, scaleOf, throwSpeed } from '../tuning';
import { emit, newChunkMind, shellOf, walkR, type ChunkMind, type Mind } from '../mind';
import { blockAt } from '../level/space';
import { fly, swingChunk } from './flight';

/** What he could be throwing at: things before him that want a piece of clay, and where on them. The best first. */
function wanted(w: World, h: Hero): Spot[] {
  const s = shellOf(w, h.shell),
    R = walkR(s, h.y),
    all: { at: Spot; cost: number }[] = [];
  for (const t of w.things) {
    if (t.shell !== h.shell) continue;
    const { kind, w: width = 1.4, need = 1 } = t.def,
      ahead = delta(s, t.u, h.u) * R * h.face,
      above = t.y - h.y;
    if (ahead < 0.7 || ahead > T.aimReach || above > 2.1 || above < -5) continue;
    let cost = 0,
      u = t.u,
      y = t.y;
    if (kind === 'plate') {
      const load = (t.data.load as number) ?? 0;
      if (load >= need || ahead < width / 2 + 0.2) continue;
      u += ([0, -0.55, 0.55, -0.3, 0.3][load % 5] * (width / 2 - 0.1)) / R; // side by side, not in one heap
    } else if (kind === 'friend') {
      if (t.on || ((t.data.shy as number) ?? 0) > 0) continue;
      y += 0.5;
    } else if (kind === 'finial') {
      if (!w.flags.ask) continue;
      y += 0.1;
    } else if (kind === 'leaf') {
      cost = -1; // it hangs there to be hit
    } else if (kind === 'print') {
      if (t.on) continue;
      cost = 3;
    } else continue;
    all.push({ at: { shell: t.shell, u, y }, cost: cost + Math.abs(ahead - 3.4) * 0.5 + Math.abs(above) });
  }
  return all.sort((a, b) => a.cost - b.cost).map((x) => x.at);
}

/** Bends a straight throw so that it comes down there: the flattest arc that really arrives, tried out first. If none does, the throw stays what it was. */
function bend(w: World, h: Hero, l: Chunk, at: Spot): boolean {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    dx = delta(s, at.u, l.u) * R,
    dy = at.y - l.y,
    g = T.chunkG,
    [slowest, fastest, fastestUp] = T.aimSpeeds;
  for (const more of [0, 1.4, 2.8, 4.2]) {
    const vy = Math.max(T.throwFwd[1], Math.sqrt(2 * g * Math.max(0, dy + 0.3))) + more;
    if (vy > fastestUp) break;
    const time = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * dy))) / g,
      vx = dx / time;
    if (vx * h.face > fastest) continue;
    if (vx * h.face < slowest * 0.5) break;
    const trial: Chunk = { ...l, vx, vy },
      mind = newChunkMind();
    for (let n = 0; n < 200; n++) {
      const fate = fly(w, trial, mind, DT, () => {});
      if (Math.hypot(delta(s, trial.u, at.u) * R, trial.y - at.y) < 0.4) {
        l.vx = vx;
        l.vy = vy;
        return true;
      }
      // on top of what already lies there: just as good
      const isOnMore = trial.on?.startsWith('chunk') && Math.abs(delta(s, trial.u, at.u) * R) < 1;
      if (isOnMore && Math.abs(trial.y - at.y) < 0.8) {
        l.vx = vx;
        l.vy = vy;
        return true;
      }
      if (fate !== 'fly') break;
    }
  }
  return false;
}

/** The heavy dish he stands on, and where on it. What he lays down there shall lie on it, wherever on it he happens to stand. */
function dishAt(w: World, at: Spot): { x: number; half: number; y: number } | null {
  const s = shellOf(w, at.shell),
    R = walkR(s, at.y),
    dish = w.things.find(
      (t) =>
        t.def.kind === 'plate' &&
        t.shell === at.shell &&
        at.y > t.y - 0.2 &&
        at.y < t.y + 1.8 &&
        Math.abs(delta(s, at.u, t.u)) * R < (t.def.w ?? 1.4) / 2 + 0.35,
    );
  return dish ? { x: delta(s, at.u, dish.u) * R, half: (dish.def.w ?? 1.4) / 2, y: dish.y } : null;
}

/** Leaves his hand. aim: -1 down, 0 forward, 1 up. */
function launchChunk(w: World, h: Hero, aim: number, id: number): [Chunk, ChunkMind] {
  const s = shellOf(w, h.shell),
    scale = scaleOf(h.size),
    R = walkR(s, h.y),
    mind = newChunkMind(),
    from = h.y + (h.squash > 0.5 ? 0.2 : 0.55) * scale,
    l: Chunk = { id, shell: h.shell, u: h.u, y: from, r: h.r, vx: 0, vy: 0, state: 'fly', t: 0, on: null };

  // dropped where there is room: not against a wall, or into the door he means to crawl through, or beside the dish he stands on
  const dish = aim < 0 ? dishAt(w, h) : null,
    isShut = (side: number) => !!blockAt(w, h.shell, h.u + (side * (0.25 * scale + 0.55)) / R, h.y + 0.25, 0.25, 0.7),
    isBad = (side: number) =>
      isShut(side) || (!!dish && Math.abs(dish.x + side * (0.3 * scale + 0.35)) > dish.half - 0.05),
    side = aim < 0 && isBad(h.face) && !isBad(-h.face) ? -h.face : h.face,
    hand = (side * 0.3 * scale) / R;
  if (!blockAt(w, h.shell, l.u + hand, l.y, 0.2, 0.3)) l.u += hand;

  if (aim > 0 && h.wind < 0.08) {
    // rises to exactly there and takes hold
    const [dx, dy] = T.throwUp,
      time = T.throwUpT,
      rise = h.y + dy - l.y;
    l.vx = (h.face * dx - delta(s, l.u, h.u) * R) / time;
    l.vy = (2 * rise) / time;
    mind.riseGravity = (2 * rise) / (time * time);
    mind.riseLeft = time;
    l.on = 'wall';
    return [l, mind];
  }
  const [vx, vy] = throwSpeed(aim, h.wind);
  l.vx = side * vx + h.vx * (aim < 0 ? 0.15 : 0.35);
  l.vy = vy + (aim < 0 ? Math.min(0, h.vy) : Math.max(0, h.vy) * 0.2);
  if (aim === 0 && h.wind < 0.2) wanted(w, h).some((at) => bend(w, h, l, at));
  if (dish) {
    const x = dish.x + delta(s, l.u, h.u) * R,
      time = (l.vy + Math.sqrt(l.vy * l.vy + 2 * T.chunkG * Math.max(0.02, l.y - dish.y))) / T.chunkG,
      land = x + l.vx * time;
    if (Math.abs(land) > dish.half - 0.2) l.vx += (clamp(land, 0.2 - dish.half, dish.half - 0.2) - land) / time;
  }
  return [l, mind];
}
export function throwChunk(w: World, m: Mind) {
  const h = w.hero;
  if (h.size <= 1) return;
  const [l, mind] = launchChunk(w, h, m.throwAim, m.nextId++);
  mind.out = m.out;
  mind.landedAtPress = m.pressCount;
  h.size--;
  w.chunks.push(l);
  m.chunks.set(l.id, mind);
  emit(w, 'throw', l, { id: String(l.id), mood: m.throwAim > 0 ? 'up' : m.throwAim < 0 ? 'down' : 'forward' });
}

type PathPoint = { shell: string; u: number; y: number; r: number };
/** Where a chunk would go if he threw it now: places along the flight (with r, so it can be drawn round the shelves), and what happens at the end. */
export function aimPath(w: World, points = 14): { path: PathPoint[]; holds: boolean; clay: Clay | null } {
  const h = w.hero,
    s = shellOf(w, h.shell),
    [l, mind] = launchChunk(w, h, h.aim?.y ?? 0, -1),
    off = h.r - walkR(s, h.y),
    flown: PathPoint[] = [{ shell: l.shell, u: l.u, y: l.y, r: h.r }];
  let clay: Clay | null = null,
    holds = false;
  mind.out = Math.abs(off) < 3 ? WALK + s.side * off : WALK;
  for (let n = 0; n < 170; n++) {
    const fate = fly(w, l, mind, DT, (_type, _chunk, more) => {
      clay = more?.clay ?? clay;
    });
    swingChunk(w, l, mind, DT);
    flown.push({ shell: l.shell, u: l.u, y: l.y, r: l.r });
    if (fate !== 'fly' || mind.slidFor > 0.3) {
      holds = fate === 'stuck';
      break;
    }
  }
  const path = Array.from({ length: points }, (_, n) => flown[Math.round((n / (points - 1)) * (flown.length - 1))]);
  return { path, holds, clay };
}
