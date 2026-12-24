/** A chunk on its way: one step of flight, until it takes hold somewhere. Also tried out in advance, for aiming. */
import { clamp, damp, mix } from '../../core/math';
import { clayOf, type Chunk, type World } from '../../core/world';
import type { Block, Clay, Spot } from '../../core/level';
import { delta, wallTop, within, WALK } from '../../core/geometry';
import { T, rulesOf } from '../tuning';
import { chunkNamed, nameOf, shellOf, walkR, type ChunkMind } from '../mind';
import { blockAt, clearOf, clearance, groundAt, shelvesNear, swing, type Ground } from '../level/space';

export type Fate = 'fly' | 'stuck' | 'lost';
/** Tells what happened to it. Aiming listens too, but tells nobody. */
export type Say = (type: string, l: Chunk, more?: { clay?: Clay; power?: number; id?: string }) => void;

/** Its size against blocks: half its width, and its height. */
const HALF = 0.2,
  TALL = 0.3,
  MAX_FALL = 14,
  /** Sliding along glaze, or rolling as a pebble, for longer than this it gives up. */
  SLIDE_TIME = 2.5;

/** One step of flight. Touches nothing but the chunk. */
export function fly(w: World, l: Chunk, mind: ChunkMind, dt: number, say: Say): Fate {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    isRising = mind.riseGravity > 0;
  if (!l.china && !w.flags.ask) meetFinial(w, l, mind, say);
  if (l.china) return pebble(w, l, mind, dt, say);
  if (l.on && l.on !== 'wall') {
    if (slide(w, l, mind, dt)) return mind.slidFor > SLIDE_TIME ? 'lost' : 'fly';
    l.on = null;
  }
  const before = l.vy;
  l.vy = Math.max(l.vy - (isRising ? mind.riseGravity : T.chunkG) * dt, -MAX_FALL);
  let u = l.u + (l.vx * dt) / R,
    y = l.y + ((before + l.vy) / 2) * dt;
  const beside = blockAt(w, l.shell, u, l.y, HALF, TALL);
  if (beside) {
    if (isRising)
      u = l.u; // keep rising, take hold of its side
    else if (clayOf(w, beside.b) === 'glazed') {
      l.vx *= -0.3;
      u = l.u;
    } else {
      const back = clearOf(s, beside, HALF, l.y, l.vx > 0 ? -1 : 1);
      if (Math.abs(back) * R < HALF) l.u = u + back;
      return hold(l, mind, beside.b, clayOf(w, beside.b), say);
    }
  }
  const above = blockAt(w, l.shell, u, y, HALF, TALL);
  if (above) {
    if (l.vy > 0) {
      y = l.y;
      l.vy = 0;
    } else if (above.b.y1 + above.dy - l.y > 0.1) y = l.y;
  }
  if (isRising && ((mind.riseLeft -= dt) <= 0 || (above && l.vy <= 0))) {
    l.u = u;
    l.y = y;
    return takeHold(w, l, mind, R, say);
  }
  const land = l.vy < 0 ? groundAt(w, l.shell, u, 0.15, y - 0.02, l.y + 0.06, nameOf(l)) : null;
  l.u = u;
  if (land && !isBesideChunk(w, l, land)) return touchDown(l, mind, land, say);
  l.y = y;
  return l.y < s.floor ? 'lost' : 'fly';
}

/** She is harder than he is. What touches her is glazed. */
function meetFinial(w: World, l: Chunk, mind: ChunkMind, say: Say) {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    [half, tall] = T.tink;
  for (const t of w.things) {
    if (t.def.kind !== 'finial' || t.shell !== l.shell || l.y >= t.y + tall || l.y <= t.y - 0.2) continue;
    const du = delta(s, l.u, t.u);
    if (Math.abs(du) * R >= half) continue;
    const speed = Math.hypot(l.vx, l.vy);
    l.china = true;
    l.vx = 1.7 * (Math.sign(du || -l.vx) || 1);
    l.vy = Math.min(2.2, Math.max(l.vy, 1.4));
    mind.riseGravity = 0;
    mind.riseLeft = 0;
    l.on = null;
    say('tink', l, { clay: 'glazed', power: clamp(speed / 12, 0.2, 1) });
  }
}

/** Along glaze. Returns false when that has come to an end under it. */
function slide(w: World, l: Chunk, mind: ChunkMind, dt: number): boolean {
  mind.slidFor += dt;
  const under = groundAt(w, l.shell, l.u, 0.15, l.y - 0.12, l.y + 0.12);
  if (!under || under.id !== l.on) return false;
  const du = () => (l.vx * dt) / R,
    R = walkR(shellOf(w, l.shell), l.y);
  l.vx -= clamp(under.slope, -1, 1) * 16 * dt;
  if (Math.abs(l.vx) < 1.4) l.vx = 1.4 * (Math.sign(l.vx) || 1);
  l.vy = 0;
  l.y = under.y;
  if (blockAt(w, l.shell, l.u + du(), l.y, HALF, TALL)) l.vx *= -1;
  else l.u += du();
  return true;
}

/** Thrown up, at the end of its rise: onto a lip just above, or onto the wall. */
function takeHold(w: World, l: Chunk, mind: ChunkMind, R: number, say: Say): Fate {
  const { u, y } = l;
  l.on = null;
  mind.riseGravity = 0;
  l.vx *= 0.1;
  l.vy = 0;
  const lip = groundAt(w, l.shell, u, 0.15, y - 0.02, y + 0.36);
  if (lip && !lip.sponge && lip.clay !== 'glazed') {
    l.y = lip.y;
    return lie(l, mind, lip.id, lip.clay, say);
  }
  const grip = [1, -1].map((side) => blockAt(w, l.shell, u + (side * 0.1) / R, y, HALF, TALL)).find((b) => b)?.b,
    clay = grip ? clayOf(w, grip) : wallClay(w, l),
    isUnderShelf = () =>
      clearance(w, l.shell, u, y - 0.1, 0.35, 0.1, 0) > 0 && groundAt(w, l.shell, u, 0.15, y, y + T.shelfThick);
  if (clay === 'glazed' || y > wallTop(shellOf(w, l.shell), w.grow) - 0.1 || isUnderShelf()) {
    say('slide', l, { clay });
    return 'fly';
  }
  return hold(l, mind, grip, clay, say);
}

/** How far off another chunk's middle one may land on it. Whatever may land there must also stay there (chunks.ts, topUnder). */
export const landsWithin = (w: World) => 0.34 * (rulesOf(w).chunksMerge ? 2 : 1);
/** The ground there is another chunk, but it would lie too far off its middle. */
function isBesideChunk(w: World, l: Chunk, land: Ground): boolean {
  if (!land.id.startsWith('chunk')) return false;
  const s = shellOf(w, l.shell),
    other = chunkNamed(w, land.id)!;
  return Math.abs(delta(s, l.u, other.u)) * walkR(s, l.y) > landsWithin(w);
}
function touchDown(l: Chunk, mind: ChunkMind, land: Ground, say: Say): Fate {
  l.y = land.y;
  if (land.sponge && l.vy < -3) {
    l.vy *= -0.55;
    l.vx *= 0.7;
    say('bounce', l, { power: 0.3, id: land.id });
    return 'fly';
  }
  if (land.clay === 'glazed') {
    l.vy = 0;
    l.on = land.id;
    mind.slidFor = 0;
    l.vx *= 0.6;
    say('slide', l, { clay: 'glazed', id: land.id });
    return 'fly';
  }
  return lie(l, mind, land.id, land.clay, say);
}

/** A chunk in its shell: holds on to nothing, bounces off walls, rolls a little on the ground and lies there. */
function pebble(w: World, l: Chunk, mind: ChunkMind, dt: number, say: Say): Fate {
  const s = shellOf(w, l.shell),
    du = (l.vx * dt) / walkR(s, l.y);
  if (blockAt(w, l.shell, l.u + du, l.y + 0.03, 0.2, 0.25)) l.vx *= -0.4;
  else l.u += du;
  const under = l.on ? groundAt(w, l.shell, l.u, 0.1, l.y - 0.12, l.y + 0.12) : null;
  if (under) {
    const [downhill, drag] = under.clay === 'glazed' ? [12, 0.6] : [3, 4];
    l.y = under.y;
    l.vy = 0;
    l.on = under.id;
    l.vx -= clamp(under.slope, -1, 1) * downhill * dt;
    l.vx -= clamp(l.vx, -drag * dt, drag * dt);
    mind.slidFor += dt;
    return Math.abs(l.vx) < 0.06 || mind.slidFor > SLIDE_TIME ? lie(l, mind, under.id, 'glazed', say) : 'fly';
  }
  const before = l.vy;
  l.on = null;
  l.vy = Math.max(l.vy - T.chunkG * dt, -MAX_FALL);
  let y = l.y + ((before + l.vy) / 2) * dt;
  if (l.vy > 0 && blockAt(w, l.shell, l.u, y, 0.18, 0.28)) {
    y = l.y;
    l.vy = 0;
  }
  const land = l.vy < 0 ? groundAt(w, l.shell, l.u, 0.1, y - 0.02, l.y + 0.06) : null;
  if (!land) {
    l.y = y;
    return l.y < s.floor ? 'lost' : 'fly';
  }
  l.y = land.y;
  if (l.vy < -3) {
    l.vy *= -0.28;
    l.vx *= 0.7;
    say('clink', l, { clay: 'glazed', power: clamp(-l.vy / 4, 0, 1), id: land.id });
    return 'fly';
  }
  l.vy = 0;
  l.on = land.id;
  mind.slidFor = 0;
  return 'fly';
}

/** Takes hold of the bare wall, or of the side of a block. */
function hold(l: Chunk, mind: ChunkMind, grip: Block | undefined, clay: Clay, say: Say): Fate {
  l.on = 'wall';
  mind.grip = grip?.id ?? null;
  say('stick', l, { clay, power: 0.6, id: grip?.id });
  return 'stuck';
}
/** Stays where it lies. */
function lie(l: Chunk, mind: ChunkMind, id: string, clay: Clay, say: Say): Fate {
  l.on = id;
  mind.sunk = 0;
  l.vx = l.vy = 0;
  say('stick', l, { clay, power: 0.4, id });
  return 'stuck';
}
/** What the bare wall is here. */
export const wallClay = (w: World, at: Spot): Clay => {
  const s = shellOf(w, at.shell),
    isWet = s.bands.some((b) => at.y >= b.y0 && at.y <= b.y1 && within(s, b.u0, b.u1, at.u) !== null);
  return isWet ? 'wet' : (w.clay[s.id] ?? s.clay);
};

/** Chunks keep out of the clay in the picture too: how far this one is from the wall. */
export function swingChunk(w: World, l: Chunk, mind: ChunkMind, dt: number) {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    onWall = 0.34;
  let rest = WALK;
  if (l.on === 'wall') rest = l.state === 'stuck' ? onWall : mix(onWall, WALK, clamp(mind.riseLeft / T.throwUpT, 0, 1));
  if (l.state === 'stuck') mind.out = damp(mind.out, rest, 14, dt);
  else {
    const shelves = shelvesNear(w, l.shell, l.u, l.y, 7),
      isHoming = l.state === 'home',
      g = mind.riseGravity || T.chunkG;
    const ahead = (sec: number) => {
      const t = mind.riseGravity ? Math.min(sec, mind.riseLeft) : sec,
        y = l.y + l.vy * t - (isHoming ? 0 : 0.5 * g * t * t) - 0.05;
      return clearance(w, l.shell, l.u + (l.vx * t) / R, y, 0.4, T.chunkR, 0.1, t, isHoming, l.id, shelves);
    };
    swing(mind, rest, ahead, dt, 6);
  }
  l.r = R + s.side * (mind.out - WALK);
}
