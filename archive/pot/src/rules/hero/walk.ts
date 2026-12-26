/** Along the wall and on the ground: his speed, steps and blocks beside him, feet that follow what they stand on, dry clay that gives way. */
import { clamp } from '../../core/math';
import type { Block } from '../../core/level';
import { clayOf, type World } from '../../core/world';
import { delta } from '../../core/geometry';
import { T, bulkOf, gravityFor, jumpOf, launch, rulesOf, speedOf } from '../tuning';
import { emit, groupOf, itemOf, chunkNamed, setMode, shellOf, walkR, type Mind } from '../mind';
import { blockAt, clearOf, fits, groundAt, type Ground } from '../level/space';
import { endPull } from './pull';
import { offTheEnd, slide, smash } from './set';
import type { Move } from './body';
import { FLUFF, drift, isRound } from './fluff';

/** Below this speed he does not count as turning round. */
const STANDING = 0.1;

/** Along the wall: how fast he goes this step, and there. Returns how far he came, in units. */
export function run(w: World, m: Mind, q: Move): number {
  const h = w.hero,
    s = shellOf(w, h.shell),
    { steer, stiff, dt, wasGrounded: grounded } = q,
    heavy = bulkOf(h.size),
    onIce = h.onClay === 'glazed' && grounded && !q.isFlat && !q.isPulling;

  let top = q.isPulling ? T.pullSpeed : m.swimming ? T.swim : q.isFlat ? T.flatSpeed : speedOf(h.size);
  if (q.inSlip && !q.isFlat) top *= 0.55;
  if (!grounded && isRound(w)) top = Math.min(top, FLUFF.steer);
  top *= 1 - stiff;
  if (heavy && grounded) top *= 1 - clamp(h.slope * steer, -0.5, 0.6) * 0.5 * heavy; // all that clay: slow to get going, slow to stop, quick downhill
  if (w.front !== null && !s.flat) {
    const behind = delta(s, w.front, h.u);
    if (Math.sign(behind) === Math.sign(steer)) top *= 1 + T.catchUp * clamp((Math.abs(behind) - 0.25) / 0.6, 0, 1);
  }
  const want = steer * top + (grounded ? 0 : m.borrowedSpeed) + drift(w, grounded),
    turnsRound = steer !== 0 && Math.sign(steer) !== Math.sign(h.vx) && Math.abs(h.vx) > STANDING,
    isFaster = !turnsRound && Math.abs(h.vx) > Math.abs(want) && Math.sign(want) === Math.sign(h.vx) && steer !== 0;

  let rate = T.accel;
  if (!grounded) rate = isFaster ? T.overWearAir : T.air;
  else if (turnsRound) rate = T.turn;
  else if (isFaster) rate = T.overWear;
  else if (steer === 0) rate = T.brake;
  if (q.isPulling && !turnsRound) rate = Math.abs(h.vx) < T.pullStart ? T.accel : T.pullAccel;
  if (onIce) rate = steer === 0 ? 1.2 : 8;
  if (m.swimming) rate = 9;
  rate *= 1 - 0.75 * stiff;
  if (heavy && !q.isFlat) rate *= 1 - (grounded ? 0.72 : 0.4) * heavy;

  if (h.set > 0) slide(w, q);
  else if (!q.isHurt) h.vx += clamp(want - h.vx, -rate * dt, rate * dt);
  if (onIce && !(h.set > 0)) h.vx -= clamp(h.slope, -1, 1) * 22 * dt; // glaze runs downhill; pressed flat he holds on
  if (!grounded) m.borrowedSpeed *= 1 - 0.6 * dt;
  if (steer !== 0) h.face = steer > 0 ? 1 : -1;
  if (turnsRound && grounded && !q.isFlat && Math.abs(h.vx) > T.skid) {
    if (!m.skidding) emit(w, 'skid', h, { power: Math.min(1, Math.abs(h.vx) / 6), clay: h.onClay ?? undefined });
    m.skidding = true;
  } else if (!turnsRound) m.skidding = false;

  const from = h.u;
  m.climbing = false;
  h.wall = 0;
  across(w, m, (stayOnRidge(w, steer, h.vx * dt) + (q.ride ? q.ride.vu * dt * q.radius : 0)) / q.radius, q);
  return delta(s, h.u, from) * q.radius;
}

/** Whoever lets go of the stick stops on the end of his ridge at the latest, however fast he was: only he who runs on flies off. */
function stayOnRidge(w: World, steer: number, dx: number): number {
  const h = w.hero;
  if (steer !== 0 || dx === 0 || !rulesOf(w).ridgesFling) return dx;
  const ridge = w.ridges.find((r) => r.id === h.on);
  if (!ridge) return dx;
  const end = ridge.path[dx > 0 ? ridge.path.length - 1 : 0][0],
    left = Math.max(0, (end - h.u) * Math.sign(dx));
  if (left >= Math.abs(dx)) return dx;
  h.vx = 0;
  return left * Math.sign(dx);
}

/** Sideways by `du` radians, up against blocks: small steps are climbed, everything else stops him. */
function across(w: World, m: Mind, du: number, { half, height, low, steer: wish, dt }: Move) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    isHard = h.set > 0,
    steer = isHard ? Math.sign(h.vx) : wish;
  for (let n = 0; n < 2; n++) {
    const hit = blockAt(w, h.shell, h.u + du, h.y, half - 0.005, height);
    if (!hit) break;
    const top = hit.b.y1 + hit.dy,
      side: 1 | -1 = delta(s, h.u + du, (hit.b.u0 + hit.b.u1) / 2 + hit.du) > 0 ? -1 : 1,
      edge = clearOf(s, hit, half, h.y, side > 0 ? -1 : 1) + du;
    if (
      top - h.y <= (h.on !== null ? T.stepHeight : 0.15) &&
      steer === side &&
      (h.on !== null || h.vy <= 1.5) &&
      fits(w, h.shell, h.u + du, top, half, low) &&
      fits(w, h.shell, h.u, h.y + T.stepClimb * dt, half, height)
    ) {
      h.y = Math.min(top, h.y + T.stepClimb * dt);
      m.climbing = h.y < top - 0.02;
      if (m.climbing) du = clamp(edge, -Math.abs(du), Math.abs(du));
      break;
    }
    du = Math.abs(edge) <= Math.abs(du) + 0.02 / walkR(s, h.y) ? edge : 0;
    if (isHard) {
      strikes(w, m, hit.b, side);
      break;
    }
    if (Math.sign(h.vx) === side) h.vx = 0;
    if (steer === side && top > h.y + 0.4 && clayOf(w, hit.b) !== 'glazed' && !hit.b.end) h.wall = side;
  }
  if (!blockAt(w, h.shell, h.u + du, h.y, half - 0.01, height)) h.u += du;
}

/** Set, he runs into a block: brittle ones break, off shell he comes back as fast as he came, off the rest he only knocks. */
function strikes(w: World, m: Mind, b: Block, side: 1 | -1) {
  const h = w.hero;
  if (Math.sign(h.vx) !== side) return;
  if (smash(w, m, b.id, Math.abs(h.vx))) {
    h.vx *= 0.85;
    return;
  }
  if (Math.abs(h.vx) > 0.6) emit(w, 'strike', h, { id: b.id, power: h.vx, clay: clayOf(w, b) });
  h.vx *= clayOf(w, b) === 'glazed' ? -0.96 : -0.35;
  h.face = h.vx > 0 ? 1 : -1;
}

/** Feet off the ground: remember where from. */
export function takeOff(w: World, m: Mind) {
  const h = w.hero;
  h.on = null;
  h.onClay = null;
  h.slope = 0;
  m.jumpedFrom = m.highest = h.y;
  m.lipHelped = false;
  m.wentUp = h.vy > 0;
}
/** Off the high end of a ridge at a run: the speed upwards it gives him. Nothing at a walk, nor off its low end. */
function flingOf(w: World): number {
  const h = w.hero,
    [from, high] = T.fling,
    fast = Math.abs(h.vx),
    ridge = rulesOf(w).ridgesFling && fast > from ? w.ridges.find((r) => r.id === h.on) : undefined;
  if (!ridge) return 0;
  const a = ridge.path[0][1],
    b = ridge.path[ridge.path.length - 1][1];
  return (b - a) * Math.sign(h.vx) < 0.3
    ? 0
    : launch(gravityFor(jumpOf(h.size)), high * clamp((fast - from + 1) / (T.pullSpeed - from), 0.3, 1));
}
/** The ground is no longer there: he falls, with whatever speed it gave him. */
export function leave(w: World, m: Mind) {
  const h = w.hero,
    ride = groupOf(w, h.on);
  const flung = flingOf(w);
  if (m.pulling) endPull(w, m);
  h.vy = ride ? Math.min(0, ride.vy) : flung;
  if (ride) {
    m.borrowedSpeed = ride.vu * walkR(shellOf(w, h.shell), h.y);
    h.vx += m.borrowedSpeed;
  }
  m.jumping = false;
  m.fullRise = flung > 0;
  if (flung) emit(w, 'fling', h, { power: clamp(Math.abs(h.vx) / T.pullSpeed, 0, 1) });
  takeOff(w, m);
  h.y += m.stepLeft;
  m.stepLeft = 0;
  if (!['throw', 'hurt', 'held', 'door'].includes(h.mode)) setMode(h, 'air');
}

/** On the ground: feet follow slopes, spirals, small steps and moving things. */
export function follow(w: World, m: Mind, { half, low, dt }: Move) {
  if (w.hero.set > 0 && offTheEnd(w, m, half)) return;
  const h = w.hero,
    ride = groupOf(w, h.on),
    lift = ride ? ride.vy * dt : 0,
    drop = 0.2 + Math.abs(h.vx * dt) * 2;
  const canStandOn = (y: number) => fits(w, h.shell, h.u, y, half, low),
    under = groundAt(w, h.shell, h.u, half, h.y - drop + Math.min(0, lift), h.y + T.stepHeight + Math.max(0, lift));
  if (under && canStandOn(under.y)) return settle(w, m, under, lift);
  if (under && under.id !== h.on) {
    const same = groundAt(w, h.shell, h.u, half, h.y - drop, h.y + 0.05);
    if (same && canStandOn(same.y)) return settle(w, m, same, lift);
  }
  leave(w, m);
}
function settle(w: World, m: Mind, under: Ground, lift: number) {
  const h = w.hero,
    jump = under.y - (h.y + lift);
  if (Math.abs(jump) > 0.035 && under.id !== h.on) m.stepLeft = clamp(m.stepLeft - jump, -T.stepHeight, T.stepHeight);
  h.y = under.y;
  h.vy = 0;
  h.on = under.id;
  h.onClay = m.pulling ? 'wet' : under.clay;
  h.slope = under.slope;
  if (!['throw', 'call', 'pull', 'hurt'].includes(h.mode)) setMode(h, h.squash > 0.5 ? 'flat' : 'ground');
}

/** Clay that cannot bear him: dry ground cracks, then it is gone for a while. A chunk under his feet passes his weight on. */
export function wearDown(w: World, m: Mind, dt: number) {
  const h = w.hero;
  let base = h.on,
    clay = h.onClay;
  for (let n = 0; base?.startsWith('chunk') && n < 6; n++) base = chunkNamed(w, base)?.on ?? null;
  if (base !== h.on) {
    const item = base ? itemOf(w, base)?.item : undefined;
    clay = item ? clayOf(w, item) : null;
  }
  const heal = (id: string) => {
    delete m.worn[id];
    delete m.cracked[id];
  };
  for (const id in m.worn) if (id !== base && (m.worn[id] -= dt * 1.5) <= 0) heal(id);
  if (!h.on || !base || clay !== 'dry' || base.startsWith('ridge')) return;
  const weight = h.size >= 4 ? 1.25 : h.size >= 2 ? 0.8 : 0.25,
    worn = (m.worn[base] = (m.worn[base] ?? 0) + dt * weight);
  if (worn > T.crumbleTime * 0.4 && !m.cracked[base]) {
    m.cracked[base] = true;
    emit(w, 'crack', h, { id: base });
  }
  if (worn > T.crumbleTime) {
    m.crumbled[base] = T.regrowTime;
    heal(base);
    emit(w, 'crumble', h, { id: base, clay: 'dry' });
    if (h.on === base) leave(w, m);
  }
}
