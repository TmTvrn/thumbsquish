/** Where he stands in front of the wall, for the picture alone: out around shelves on the way up, back in above them, in one arc. */
import { clamp } from '../../core/math';
import type { World } from '../../core/world';
import { WALK } from '../../core/geometry';
import { T, gravityFor, jumpOf } from '../tuning';
import { groupOf, itemOf, chunkMind, chunkNamed, shellOf, walkR, type Mind } from '../mind';
import { clearance, groundAt, shelvesNear, swing } from '../level/space';
import { heightOf, measuresOf } from './body';

export function standOut(w: World, m: Mind, dt: number) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    { scale, half, low } = measuresOf(h.size),
    height = m.fromAbove.near && h.on && m.fromAbove.t === 0 ? low : heightOf(w),
    radius = T.bodyR * scale * (1 + 0.15 * h.squash),
    isGrounded = h.on !== null,
    over = isGrounded ? T.stepHeight + 0.03 : 0.12,
    chunk = h.on?.startsWith('chunk') ? chunkNamed(w, h.on) : undefined,
    isInHole = h.mode === 'door',
    isOnString = m.way?.kind === 'string';

  let rest = WALK;
  if (chunk) rest = clamp(chunkMind(m, chunk).out + 0.12, 0.44, WALK);
  if (isInHole) rest = h.modeT < 0.42 ? -0.35 : WALK;
  if (m.way?.kind === 'pour') rest = m.way.out;
  if (m.way?.kind === 'string') rest = m.way.t < T.string[1] - 0.2 ? T.stringOut : WALK;
  if (isGrounded && !isInHole && !chunk) {
    // under a low shelf he already stands a little further out, as far as his own ground reaches
    const reach = itemOf(w, h.on!)?.item.depth ?? T.ridgeDepth,
      need = clearance(w, h.shell, h.u, h.y + 0.65, height, radius, over + 0.1);
    if (need > 0) rest = Math.max(rest, Math.min(need, reach - 0.35));
  }

  const path = isGrounded ? alongGround(w) : throughAir(w, m, half),
    shelves = shelvesNear(w, h.shell, h.u, h.y, 7),
    R = walkR(s, h.y),
    ride = groupOf(w, h.on);
  const ahead = (t: number) => {
    const u = h.u + (h.vx * t) / R + (ride ? ride.vu * t : 0),
      y = path(t) + (ride ? ride.vy * t : 0);
    return clearance(w, h.shell, u, y, height, radius, over, t, false, -1, shelves);
  };
  swing(m, rest, isInHole || h.mode === 'lost' || isOnString ? () => 0 : ahead, dt);
  h.r = R + s.side * (m.out - WALK);
}

/** Seconds from now -> how high his feet will be. */
type Path = (t: number) => number;
const alongGround = (w: World): Path => {
  const { y, slope, vx } = w.hero;
  return (t) => y + slope * vx * t;
};
/** The same arc that sim/air.ts will fly, no lower than where he will come down: landing on a shelf shall not look like falling past it. */
function throughAir(w: World, m: Mind, half: number): Path {
  const h = w.hero,
    g = gravityFor(jumpOf(h.size)),
    rise = g * (m.jumping || m.fullRise || h.mode === 'hurt' ? 1 : T.gravityLetGo),
    fall = 0.5 * g * T.gravityDown,
    { y, vy } = h,
    top = vy > 0 ? y + (vy * vy) / (2 * rise) : y + 0.12,
    du = (h.vx * 0.12) / walkR(shellOf(w, h.shell), y),
    bedAt = (u: number) => groundAt(w, h.shell, u, half, y - 3, top),
    bed = bedAt(h.u + du),
    soon = Math.abs(h.vx) > 1 ? bedAt(h.u + 2 * du) : bed,
    floor = bed && soon ? Math.max(bed.y, soon.y) : -Infinity;
  return (t) => {
    if (t <= 0) return y;
    if (h.mode === 'slam') return Math.max(y - T.slamSpeed * Math.max(0, t - Math.max(0, T.slamWait - h.modeT)), floor);
    if (vy <= 0) return Math.max(y + vy * t - fall * t * t, y - T.maxFall * t, Math.min(floor, y));
    const up = Math.min(t, vy / rise),
      high = y + vy * up - 0.5 * rise * up * up;
    return t > up ? Math.max(high - fall * (t - up) ** 2, Math.min(high, floor)) : high;
  };
}
