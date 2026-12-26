/** Off the ground: jumping, falling, slamming, clinging to a side, landing, floating. */
import { clamp } from '../../core/math';
import { noInput, type Input } from '../../core/input';
import type { World } from '../../core/world';
import { T, gravityFor, jumpOf, launch, rulesOf, scaleOf } from '../tuning';
import { emit, setMode, shellOf, walkR, type Mind } from '../mind';
import { blockAt, clearOf, fits, groundAt, headroom, type Ground } from '../level/space';
import { endPull, pullBand } from './pull';
import { smash } from './set';
import { springOn } from './spring';
import { takeOff } from './walk';
import type { Move } from './body';
import { fluffOf, hover, shed } from './fluff';

/** Leaves the ground, or the side he clings to, if a jump is due. */
export function jump(w: World, m: Mind, q: Move, isClinging: boolean) {
  const h = w.hero;
  if (m.jumpBuffer <= 0 || (m.coyote <= 0 && !isClinging) || !q.isFree || q.stiff >= 0.98) return;
  if (headroom(w, h.shell, h.u, h.y, q.half - 0.01) <= Math.max(q.height, q.tall - 0.02) + 0.03) return;
  const isSpring = q.wasGrounded && m.pressedFor >= T.chargeTime && m.chargeLeft > 0,
    from = h.on,
    fromSponge = from !== null && w.things.some((t) => t.def.id === from && t.def.kind === 'sponge');
  if (m.pulling) endPull(w, m);
  h.vy = launch(
    q.gravity,
    jumpOf(h.size) *
      (isSpring ? T.springJump : 1) *
      (fromSponge ? 1.4 : isClinging ? T.wallJump[1] : 1) *
      (1 - 0.6 * q.stiff) *
      (q.inSlip ? 0.5 : 1),
  );
  if (isClinging) {
    h.vx = -h.wall * T.wallJump[0];
    h.face = -h.wall as 1 | -1;
    h.wall = 0;
  }
  if (q.ride) {
    h.vy += Math.max(0, q.ride.vy);
    m.borrowedSpeed = q.ride.vu * q.radius;
    h.vx += m.borrowedSpeed;
  }
  m.jumpAge = 9;
  m.jumpBuffer = m.coyote = m.pressedFor = m.chargeLeft = 0;
  m.jumping = true;
  m.fullRise = isSpring;
  takeOff(w, m);
  setMode(h, 'air');
  emit(w, isSpring ? 'spring' : 'jump', h, { power: isSpring ? 1 : 0.5, id: from ?? undefined });
}

export function fly(w: World, m: Mind, q: Move, isClinging: boolean) {
  const h = w.hero,
    { input: i } = q;
  if (m.stomps && (h.vy <= 0 || !(h.set > 0))) {
    m.stomps = false;
    if (h.set > 0) {
      setMode(h, 'slam');
      emit(w, 'slam', h, { power: 0 });
    }
  }
  if (i.squash && !m.prev.squash && !m.stomps && !isClinging && !q.isHurt && h.mode !== 'slam' && !shed(w)) {
    setMode(h, 'slam');
    h.vy = Math.min(h.vy, 0);
    m.jumping = m.fullRise = false;
    emit(w, 'slam', h, { power: 0 });
  }
  let y = fall(w, m, q, isClinging);
  m.highest = q.inSlip || fluffOf(w) > 0.5 ? y : Math.max(m.highest, y);
  if (h.vy > 0) y = roundCorner(w, m, q, y);

  const land =
    h.mode === 'hurt' && h.modeT < 0.1
      ? null
      : groundAt(w, h.shell, h.u, q.half, y - 0.02, h.y + (h.vy <= 0 ? 0.12 : 0.02));
  if (land && fits(w, h.shell, h.u, land.y, q.half, q.low)) {
    const rising = land.group ? (w.groups[land.group]?.vy ?? 0) : 0; // a moving ledge can come up under him faster than he rises
    if (h.vy <= Math.max(0, rising) + 1e-6 && (h.vy <= 0 || rising > h.vy)) return touch(w, m, i, land);
  }
  if (!land && !isClinging) driftOntoEdge(w, m, q, y);
  liftOverLip(w, m, q, y);

  h.y = y;
  h.on = null;
  h.onClay = null;
  if (isClinging) {
    if (h.mode !== 'cling') {
      emit(w, 'cling', h);
      setMode(h, 'cling');
    }
  } else if (['cling', 'ground', 'flat', 'pull'].includes(h.mode)) setMode(h, 'air');
}

/** Gravity: sets his speed, and returns the height it takes him to. */
function fall(w: World, m: Mind, q: Move, isClinging: boolean): number {
  const { input: i, gravity, inSlip, dt } = q,
    h = w.hero,
    before = h.vy;
  if (!i.jump || h.vy <= -T.topSpeed) m.jumping = false;
  if (h.vy <= 0) m.fullRise = false; // a spring goes its whole height, however soon the button is let go
  const isAtTop = m.jumping && Math.abs(h.vy) < T.topSpeed,
    pull = h.vy < 0 ? (isAtTop ? 1 : T.gravityDown) : m.jumping || m.fullRise || h.mode === 'hurt' ? 1 : T.gravityLetGo;
  h.vy -= gravity * (isAtTop ? T.gravityTop : 1) * pull * dt;
  if (inSlip) h.vy = Math.max(h.vy - 22 * dt, -7);
  h.vy = Math.max(h.vy, isClinging ? (i.squash ? 0 : -T.slideDown) : -T.maxFall);
  if (h.mode !== 'slam') h.vy = hover(w, q, before, h.vy);
  if (h.mode !== 'slam') return h.y + ((before + h.vy) / 2) * dt;
  h.vy = h.modeT > T.slamWait ? -T.slamSpeed : 0;
  return h.y + h.vy * dt;
}

/** A shoulder that only clips a block from below slips past it, starting just before it touches; a head that meets it squarely is stopped. Returns the height he gets to. */
function roundCorner(w: World, m: Mind, { half, height, dt }: Move, y: number): number {
  const h = w.hero,
    s = shellOf(w, h.shell),
    R = walkR(s, h.y),
    withEyes = height + 0.06, // his eyes stand a little higher than he is
    ahead = blockAt(w, h.shell, h.u, h.y + h.vy * 0.05, half - 0.005, withEyes),
    hit = blockAt(w, h.shell, h.u, y, half - 0.005, withEyes);
  if (ahead) {
    let past = Infinity;
    for (const side of [1, -1] as const) {
      const du = clearOf(s, ahead, half, h.y, side);
      if (
        Math.abs(du) < Math.abs(past) &&
        Math.abs(du) * R <= T.cornerReach &&
        fits(w, h.shell, h.u + du, y, half, height) &&
        fits(w, h.shell, h.u + du, h.y, half, height)
      )
        past = du;
    }
    if (past !== Infinity) h.u += hit ? past : clamp(past, (-6 * dt) / R, (6 * dt) / R);
    else if (hit) {
      if (h.vy > 3) emit(w, 'bump', h, { power: clamp(h.vy / 12, 0, 1), id: hit.b.id });
      m.headDent = Math.max(m.headDent, 0.45 * clamp(h.vy / 7, 0, 1));
      y = Math.max(h.y, hit.b.y0 + hit.dy - withEyes);
      h.vy = 0;
      m.jumping = m.fullRise = false;
    }
  }
  if (!blockAt(w, h.shell, h.u, y, half - 0.01, height)) return y;
  h.vy = 0;
  return h.y;
}

/** Coming down just beside the end of a ledge, or a step on the wall: he drifts onto it, unless he is steering away. */
function driftOntoEdge(w: World, m: Mind, { half, height, steer, dt }: Move, y: number) {
  const h = w.hero;
  if (!m.wentUp || h.vy >= 0 || h.mode !== 'air' || groundAt(w, h.shell, h.u, half, y - 0.7, y)) return;
  const R = walkR(shellOf(w, h.shell), h.y);
  for (const side of [1, -1] as const) {
    if (steer === -side) continue;
    const beside = groundAt(w, h.shell, h.u + (side * T.edgeReach) / R, half, y - 0.55, y);
    if (!beside || beside.y < m.jumpedFrom + 0.4) continue;
    const du = (side * 2.6 * dt) / R;
    if (fits(w, h.shell, h.u + du, y, half, height)) h.u += du;
    return;
  }
}

/** A hand up when he just misses a lip: only on the way up from below, only once. */
function liftOverLip(w: World, m: Mind, { half, low, gravity, steer, isHurt }: Move, y: number) {
  const h = w.hero;
  if (!m.wentUp || m.lipHelped || h.vy > 0.4 || h.vy <= -4 || h.mode === 'slam' || isHurt) return;
  const R = walkR(shellOf(w, h.shell), h.y);
  for (const du of steer !== 0 ? [0, (steer > 0 ? 0.3 : -0.3) / R] : [0]) {
    const lip = groundAt(w, h.shell, h.u + du, half, y + 0.03, y + T.lipReach);
    if (!lip || lip.y < m.jumpedFrom + 0.4) continue;
    if (!fits(w, h.shell, h.u + du, lip.y, half, low) || !fits(w, h.shell, h.u, lip.y + 0.05, half, low)) continue;
    h.vy = Math.sqrt(2 * gravity * (lip.y - y + 0.07));
    m.fullRise = m.lipHelped = true;
    if (du) h.vx = Math.sign(du) * Math.max(2.4, Math.abs(h.vx));
    emit(w, 'lip', h, { id: lip.id });
    return;
  }
}

/** Down onto warm wax with the press and the run still held: he carries on into the next ridge, instead of lying there. */
const runsOn = (w: World, i: Input) =>
  rulesOf(w).ridgesFling && i.squash && Math.abs(i.x) > 0.2 && !!pullBand(w, shellOf(w, w.hero.shell));

/** Feet meet something. */
function touch(w: World, m: Mind, i: Input, land: Ground) {
  const h = w.hero,
    speed = -h.vy,
    isSlam = h.mode === 'slam',
    fell = m.highest - land.y,
    ride = land.group ? w.groups[land.group] : undefined;
  if (smash(w, m, land.id, speed)) {
    // through it, and on down
    h.y = land.y - 0.03;
    h.vy = -Math.max(3, speed * 0.75);
    m.highest = h.y;
    return;
  }
  if (land.sponge && speed > (fluffOf(w) ? 0.8 : 2.5)) {
    h.y = land.y;
    if (rulesOf(w).springsHold) springOn(w, m, land.id, land.y, 2.5, 5.4, 0.42);
    else bounceOff(w, m, land.id, i.jump || isSlam);
    return;
  }
  m.stepLeft = clamp(h.y - land.y, -0.12, 0);
  h.y = land.y;
  h.vy = 0;
  h.on = land.id;
  h.onClay = land.clay;
  h.slope = land.slope;
  m.jumping = m.fullRise = false;
  if (ride) h.vx -= ride.vu * walkR(shellOf(w, h.shell), h.y);
  m.borrowedSpeed = 0;
  emit(w, 'land', h, { power: clamp(speed / T.slamSpeed, 0, 1), clay: land.clay, id: land.id });
  if (h.set > 0) {
    h.vx -= clamp(land.slope, -1.2, 1.2) * speed * 0.5; // coming down on a slope he shoots off along it
    setMode(h, 'ground');
    return;
  }
  if (isSlam) {
    h.squash = 1;
    m.pressedFor = Math.max(m.pressedFor, T.chargeTime);
    m.chargeLeft = T.chargeKeeps;
    h.vx *= 0.5;
    emit(w, 'slam', h, { power: scaleOf(h.size), clay: land.clay, id: land.id });
    if (land.clay === 'dry') m.worn[land.id] = (m.worn[land.id] ?? 0) + T.crumbleTime * 0.5;
  } else if (fell >= T.splatFall && m.jumpBuffer <= 0 && h.mode !== 'hurt' && !runsOn(w, i)) {
    h.squash = 1;
    h.vx = 0;
    m.splatLeft = T.splatTime;
    m.splatFor = 0;
    m.splatPoked = false;
    emit(w, 'splat', h, { power: clamp((fell - T.splatFall) / 10 + 0.4, 0, 1), clay: land.clay, id: land.id });
  }
  if (h.mode !== 'throw' && h.mode !== 'hurt') setMode(h, h.squash > 0.5 || i.squash ? 'flat' : 'ground');
}
/** Off a sponge at once, without Rules.springsHold. */
function bounceOff(w: World, m: Mind, id: string, isBig: boolean) {
  const h = w.hero,
    sponge = w.things.find((t) => t.def.id === id)!;
  h.vy = launch(gravityFor(jumpOf(h.size)), isBig ? T.bounceBig : T.bounce);
  m.fullRise = true;
  m.jumping = false;
  m.jumpBuffer = 0;
  m.jumpAge = 9;
  takeOff(w, m);
  setMode(h, 'air');
  sponge.t = 0;
  sponge.on = 1;
  emit(w, 'bounce', sponge, { id, power: isBig ? 1 : 0.7 });
}

/** The water in this place, and how deep he sinks in it: he does not drown, he bobs, with only his eyes above it. */
export function waterFor(w: World, { input, isFree, tall }: Move) {
  const water = w.things.find((t) => t.def.kind === 'water' && t.shell === w.hero.shell);
  return water && { water, floatY: water.y - T.sunk * tall - (input.squash && isFree ? 0.22 : 0) };
}
export function float(w: World, m: Mind, { water, floatY }: NonNullable<ReturnType<typeof waterFor>>, q: Move) {
  const h = w.hero,
    { half, height, dt } = q;
  const bed = groundAt(w, h.shell, h.u, half, Math.max(h.y + Math.min(0, h.vy * dt) - 0.05, floatY - 0.02), h.y + 0.12);
  if (bed && h.vy <= 0 && bed.y >= floatY - 0.02) {
    m.highest = h.y;
    touch(w, m, noInput(), bed);
    return;
  }
  if (h.on !== water.def.id) {
    if (h.vy < -1.5) emit(w, 'splash', { ...h, y: water.y }, { power: clamp(-h.vy / 14, 0.15, 1), id: water.def.id });
    h.vy = Math.max(h.vy, -6);
    m.borrowedSpeed = 0;
    if (h.mode !== 'throw' && h.mode !== 'hurt') setMode(h, 'ground');
  }
  const to = floatY + 0.035 * Math.sin(w.t * 2.4);
  h.vy += ((to - h.y) * 70 - h.vy * 9) * dt;
  const y = h.y + h.vy * dt;
  if (blockAt(w, h.shell, h.u, y, half - 0.01, height)) h.vy = 0;
  else h.y = y;
  m.highest = h.y;
  h.on = water.def.id;
  h.onClay = 'wet';
  h.slope = 0;
  m.swimming = true;
  m.jumping = m.fullRise = false;
  if (!['throw', 'call', 'hurt'].includes(h.mode)) setMode(h, h.squash > 0.5 ? 'flat' : 'ground');
}
