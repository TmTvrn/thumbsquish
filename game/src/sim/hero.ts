/** src/sim/hero.ts: how he moves. Running, jumping, pressing flat, slamming, clinging, floating, falling on his face. */
import { clamp, clayOf, damp, mix, type Input, type Ledge, type World } from '../types';
import { delta, WALK } from '../geom';
import { T, gravityFor, bulkOf, jumpOf, launch, scaleOf, speedOf } from './tune';
import { emit, groupOf, itemOf, lumpMind, setMode, shellOf, waiting, type Mind, walkR } from './mind';
import {
  blockAt,
  clearOf,
  clearance,
  fits,
  groundAt,
  headroom,
  isGone,
  shelvesNear,
  swing,
  topAt,
  unstick,
  type Ground,
} from './space';
import { endPull, pullBand, raise } from './pull';
import { handleClay } from './clay';
import { grab, pourOver } from './ways';
import { lateSpring, springOn, springing } from './spring';

const STILL: Input = { x: 0, y: 0, jump: false, squash: false, throw: false, call: false };
/** How tall he is right now. */
export const heightOf = (w: World) => mix(T.tall, T.low, w.hero.squash) * scaleOf(w.hero.size);
export const waterIn = (w: World, shell: string) => w.things.find((t) => t.def.kind === 'water' && t.shell === shell);
export const slipAt = (w: World, shell: string, u: number, y: number) =>
  w.things.find(
    (t) =>
      t.def.kind === 'slip' &&
      t.shell === shell &&
      y < t.y &&
      y > (t.def.y1 ?? 0) + t.y - t.def.y &&
      Math.abs(delta(shellOf(w, shell), u, t.u)) * walkR(shellOf(w, shell), y) < (t.def.w ?? 1) / 2,
  );

/** How glaze slows him. Up to 0.8 he can always walk out of it; the last fifth sets like stone. */
const stiffness = (g: number) => (g < 0.8 ? 0.65 * clamp(g, 0, 0.8) : 0.52 + 0.48 * clamp((g - 0.8) / 0.18, 0, 1));

/** A ledge coming down on his head presses him flat, for a moment. Then he is up on top of it: one jumps up through ledges, after all. Returns the room it leaves him. */
function fromAbove(w: World, m: Mind, half: number, tall: number, low: number, g: number, dt: number): number {
  const h = w.hero,
    s = shellOf(w, h.shell),
    o = m.over,
    own = itemOf(w, h.on ?? '')?.item.group;
  let room = Infinity;
  o.near = false;
  if (!h.on || m.swimming) {
    o.id = '';
    o.t = 0;
  }
  if (o.past && (w.groups[itemOf(w, o.past)?.item.group ?? '']?.vy ?? 0) > -0.05) o.past = null;
  if (h.on && !m.swimming)
    for (const l of s.ledges) {
      const v = l.group ? w.groups[l.group] : undefined;
      if (!v || l.group === own || l.id === o.past || (o.id !== l.id && v.vy > -0.05) || isGone(w, l.id)) continue;
      const top = topAt(s, l, h.u, (half * 0.45) / walkR(s, h.y), h.y + tall, v);
      if (top === null) {
        if (o.id === l.id) {
          o.id = '';
          o.t = 0;
        }
        continue;
      }
      const r = top - T.thick - h.y;
      if (r > tall + 1.2 || (r < low * 0.4 && o.id !== l.id)) continue;
      o.near = true;
      if (r >= tall) continue;
      if (r > low && o.t === 0) {
        o.id = l.id;
        room = Math.min(room, r);
        continue;
      }
      if (o.t === 0) {
        o.id = l.id;
        emit(w, 'flattened', h, { id: l.id, power: clamp(-v.vy / 4, 0.3, 1) });
      }
      if (o.id !== l.id) continue;
      room = low;
      if ((o.t += dt) >= T.under) {
        if (m.pulling) endPull(w, m);
        h.vy = launch(g, Math.max(0.5, top - h.y + 0.35));
        m.splat = 0;
        m.jumping = false;
        m.bounce = true;
        airborne(w, m);
        m.helped = true;
        setMode(h, 'air');
        emit(w, 'peel', h, { power: 1, id: l.id });
        o.past = l.id;
        o.id = '';
        o.t = 0;
        o.near = false;
        return Infinity;
      }
    }
  return room;
}

export function moveHero(w: World, m: Mind, input: Input, dt: number) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    p = m.prev,
    stiff = stiffness(h.glaze),
    i = stiff >= 0.98 ? STILL : input;
  const k = scaleOf(h.size),
    half = T.half * k,
    tall = T.tall * k,
    low = T.low * k,
    g = gravityFor(jumpOf(h.size)),
    R = walkR(s, h.y);
  h.y -= m.step; // the eased picture of small steps is put back on at the end
  const tapped =
    (i.jump && !p.jump) ||
    (i.squash && !p.squash) ||
    (i.throw && !p.throw) ||
    (i.call && !p.call) ||
    (Math.abs(i.x) > 0.4 && Math.abs(p.x) <= 0.4);
  if (i.jump && !p.jump) m.buffer = T.buffer;
  if (i.squash && !p.squash) m.pressN++;
  if (!unstick(w, m, half, low)) h.squash = 1;
  const under = fromAbove(w, m, half, tall, low, g, dt);
  if (m.spring) {
    if (h.mode === 'hurt') m.spring = null;
    else {
      springing(w, m, i, dt);
      handleClay(w, m, i, false, dt);
      return;
    }
  }
  lateSpring(w, m, i, dt);
  const hurt = h.mode === 'hurt' && h.modeT < T.hurt;
  if (h.mode === 'hurt' && !hurt) setMode(h, h.on ? 'ground' : 'air');

  // ---- flat on his face after a long fall: he holds it a beat; any press cuts it short
  if (m.splat > 0) {
    m.splat -= dt;
    m.splatT += dt;
    m.poke ||= tapped;
    if ((m.poke && m.splatT > 0.05) || !h.on) {
      m.splat = 0;
      m.peel = m.poke ? 0 : T.peel;
      emit(w, 'peel', h, { power: 1 });
    } else if (m.splat <= 0) {
      m.peel = T.peel;
      emit(w, 'peel', h, { power: 0 });
    }
  }
  const down = m.splat > 0,
    free = !hurt && !down;
  m.peel = Math.max(0, m.peel - dt);
  if (!free && waiting(m, i)) m.buffer = T.buffer; // nothing eats a jump pressed while he cannot answer: it comes as soon as he can
  const x = !free ? 0 : Math.abs(i.x) > 0.2 ? clamp(i.x, -1, 1) : 0,
    grounded = h.on !== null;
  if (x !== 0) {
    m.leanX = x > 0 ? 1 : -1;
    m.leanT = 0;
  } else m.leanT += dt;
  if (grounded) m.noHaul = null;

  // ---- pressing flat. With no room to stand he stays flat, whatever is pressed
  const soft = !!w.level.own && bulkOf(h.size) > 0,
    heavy = w.level.own ? bulkOf(h.size) : 0,
    room = Math.min(
      headroom(w, h.shell, h.u, h.y, half - 0.01),
      soft && grounded && x ? headroom(w, h.shell, h.u + (x * 0.3) / R, h.y, half - 0.01) : Infinity,
    ),
    noStand = room < tall && !soft,
    was = h.squash; // a mountain of soft clay gives way to a low roof by itself
  if (h.mode === 'slam') h.squash = Math.min(0.6, h.squash + 8 * dt);
  else
    h.squash = clamp(
      h.squash + (grounded && ((i.squash && free) || noStand || down) ? T.press : m.peel > 0 ? -4 : -T.press) * dt,
      0,
      1,
    );
  h.squash = Math.max(h.squash, clamp((tall - Math.min(room - (soft ? 0.03 : 0), under)) / (tall - low), 0, 1));
  m.dent = Math.max(0, m.dent - 2.6 * dt);
  if (!grounded) h.squash = Math.max(h.squash, m.dent); // his head has met something hard: it goes in, and comes out again
  if (was < 1 && h.squash >= 1 && !down && under === Infinity)
    ((m.cracks = true), emit(w, 'squash', h, { power: k, clay: h.onClay ?? undefined }));
  if (h.squash >= 1 && i.squash && grounded) {
    m.charge += dt;
    m.grace = T.grace;
  } else if ((m.grace -= dt) <= 0) m.charge = 0;
  const flat = h.squash > 0.5 && grounded,
    H = mix(tall, low, h.squash);

  // ---- along the wall
  const ride = grounded ? groupOf(w, h.on) : undefined,
    slip = slipAt(w, h.shell, h.u, h.y + 0.3),
    band = pullBand(w, s),
    pulling = !!band && free && i.squash && grounded && !m.swimming && x !== 0;
  let top = pulling ? T.pullSpeed : m.swimming ? T.swim : flat ? T.flatSpeed : speedOf(h.size);
  if (slip && !flat) top *= 0.55;
  top *= 1 - stiff;
  if (heavy && grounded) top *= 1 - clamp(h.slope * x, -0.5, 0.6) * 0.5 * heavy; // all that clay: slow to get going, slow to stop, quick downhill
  if (w.front !== null && !s.flat) {
    const behind = delta(s, w.front, h.u);
    if (Math.sign(behind) === Math.sign(x)) top *= 1 + T.catchUp * clamp((Math.abs(behind) - 0.25) / 0.6, 0, 1);
  }
  const want = x * top + (grounded ? 0 : m.carry),
    against = x !== 0 && Math.sign(x) !== Math.sign(h.vx) && Math.abs(h.vx) > 0.1,
    faster = !against && Math.abs(h.vx) > Math.abs(want) && Math.sign(want) === Math.sign(h.vx);
  const ice = h.onClay === 'glazed' && grounded && !flat && !pulling;
  let rate = !grounded
    ? faster && x !== 0
      ? T.overAir
      : T.air
    : against
      ? T.turn
      : faster && x !== 0
        ? T.over
        : x === 0
          ? T.brake
          : T.accel;
  if (pulling && !against) {
    rate = T.pullAccel;
    if (Math.abs(h.vx) < T.pullStart) rate = T.accel;
  }
  if (ice) rate = x === 0 ? 1.2 : 8;
  if (m.swimming) rate = 9;
  rate *= 1 - 0.75 * stiff;
  if (heavy && !flat) rate *= 1 - (grounded ? 0.72 : 0.4) * heavy;
  if (!hurt) h.vx += clamp(want - h.vx, -rate * dt, rate * dt);
  if (ice) h.vx -= clamp(h.slope, -1, 1) * 22 * dt; // glaze runs downhill; pressed flat he holds on
  if (!grounded) m.carry *= 1 - 0.6 * dt;
  if (x !== 0) h.face = x > 0 ? 1 : -1;
  if (against && grounded && !flat && Math.abs(h.vx) > T.skid) {
    if (!m.skid) emit(w, 'skid', h, { power: Math.min(1, Math.abs(h.vx) / 6), clay: h.onClay ?? undefined });
    m.skid = true;
  } else if (!against) m.skid = false;
  const u0 = h.u;
  m.climbing = false;
  h.wall = 0;
  across(w, m, (h.vx * dt) / R + (ride ? ride.vu * dt : 0), half, H, low, x, dt);
  const moved = delta(s, h.u, u0) * R;

  // ---- a ridge rises under him
  if (pulling && Math.abs(h.vx) > 0.5) raise(w, m, band!, moved, half, low, dt);
  else if (m.pulling) endPull(w, m);

  // ---- leaving the ground
  if (h.on) {
    m.coyote = T.coyote;
    m.peak = h.y;
  }
  const cling = h.on === null && h.wall !== 0 && h.vy < 0.5 && free;
  if (cling) m.peak = h.y;
  if (
    m.buffer > 0 &&
    (m.coyote > 0 || cling) &&
    free &&
    headroom(w, h.shell, h.u, h.y, half - 0.01) > Math.max(H, tall - 0.02) + 0.03 &&
    stiff < 0.98
  ) {
    const spring = grounded && m.charge >= T.charge && m.grace > 0,
      from = h.on,
      sponge = from !== null && w.things.some((t) => t.def.id === from && t.def.kind === 'sponge');
    if (m.pulling) endPull(w, m);
    h.vy = launch(
      g,
      jumpOf(h.size) *
        (spring ? T.spring : 1) *
        (sponge ? 1.4 : cling ? T.wallJump[1] : 1) *
        (1 - 0.6 * stiff) *
        (slip ? 0.5 : 1),
    );
    if (cling) {
      h.vx = -h.wall * T.wallJump[0];
      h.face = -h.wall as 1 | -1;
      h.wall = 0;
    }
    if (ride) {
      h.vy += Math.max(0, ride.vy);
      m.carry = ride.vu * R;
      h.vx += m.carry;
    }
    m.kept = 9;
    m.buffer = m.coyote = m.charge = m.grace = 0;
    m.jumping = true;
    m.bounce = spring;
    airborne(w, m);
    setMode(h, 'air');
    emit(w, spring ? 'spring' : 'jump', h, { power: spring ? 1 : 0.5, id: from ?? undefined });
  }

  if (h.on === null && free && !m.climbing && !m.swimming && grab(w, m, half, low, tall, H, g)) {
    handleClay(w, m, i, false, dt);
    return;
  }

  // ---- up and down
  const water = waterIn(w, h.shell),
    floatY = water ? water.y - T.sunk * tall - (i.squash && free ? 0.22 : 0) : -Infinity;
  m.swimming = false;
  if (m.climbing) {
    h.vy = 0;
  } else if (h.on && !(water && h.y < floatY - 0.03 && h.on !== water.def.id) && h.on !== water?.def.id)
    follow(w, m, half, low, dt);
  else if (water && h.y < floatY + (h.on ? 0.25 : 0.02) && !(h.vy > 2)) float(w, m, floatY, half, H, dt);
  else {
    if (h.on) leave(w, m);
    fly(w, m, i, { g, half, tall, low, H, x, cling, slip: !!slip, hurt }, dt);
  }
  if (h.y < s.floor && h.mode !== 'lost') {
    m.step = 0;
    setMode(h, 'lost');
    emit(w, 'lost', h);
    return;
  }

  // ---- clay that cannot bear him
  let base = h.on,
    clay = h.onClay;
  for (let n = 0; base?.startsWith('lump') && n < 6; n++)
    base = w.lumps.find((l) => `lump${l.id}` === base)?.on ?? null; // a lump under his feet passes his weight on
  if (base !== h.on) {
    const it = base ? itemOf(w, base)?.item : undefined;
    clay = it ? clayOf(w, it) : null;
  }
  for (const id in m.standing)
    if (id !== base && (m.standing[id] -= dt * 1.5) <= 0) {
      delete m.standing[id];
      delete m.cracked[id];
    }
  if (h.on && base && clay === 'dry' && !base.startsWith('ridge')) {
    const id = base,
      t = (m.standing[id] = (m.standing[id] ?? 0) + dt * (h.size >= 4 ? 1.25 : h.size >= 2 ? 0.8 : 0.25));
    if (t > T.crumble * 0.4 && !m.cracked[id]) {
      m.cracked[id] = true;
      emit(w, 'crack', h, { id });
    }
    if (t > T.crumble) {
      m.gone[id] = T.regrow;
      delete m.standing[id];
      delete m.cracked[id];
      emit(w, 'crumble', h, { id, clay: 'dry' });
      if (h.on === id) leave(w, m);
    }
  }

  handleClay(w, m, i, free, dt);
  if (free) pourOver(w, m, i, dt);
  m.step = Math.abs(m.step) < 0.004 || !h.on ? 0 : damp(m.step, 0, 20, dt);
  h.y += m.step;
  if (m.step !== 0 && blockAt(w, h.shell, h.u, h.y, half - 0.01, heightOf(w))) {
    h.y -= m.step;
    m.step = 0;
  }
}

/** Feet off the ground: remember where from. */
function airborne(w: World, m: Mind) {
  const h = w.hero;
  h.on = null;
  h.onClay = null;
  h.slope = 0;
  m.fromY = m.peak = h.y;
  m.helped = false;
  m.rose = h.vy > 0;
}
/** The ground is no longer there: he falls, with whatever speed it gave him. */
export function leave(w: World, m: Mind) {
  const h = w.hero,
    ride = groupOf(w, h.on);
  if (m.pulling) endPull(w, m);
  h.vy = ride ? Math.min(0, ride.vy) : 0;
  if (ride) {
    m.carry = ride.vu * walkR(shellOf(w, h.shell), h.y);
    h.vx += m.carry;
  }
  m.jumping = m.bounce = false;
  airborne(w, m);
  h.y += m.step;
  m.step = 0;
  if (!['throw', 'hurt', 'held', 'door'].includes(h.mode)) setMode(h, 'air');
}

/** Sideways, up against blocks: small steps are climbed, everything else stops him. */
function across(w: World, m: Mind, du: number, half: number, H: number, low: number, x: number, dt: number) {
  const h = w.hero,
    s = shellOf(w, h.shell);
  for (let n = 0; n < 2; n++) {
    const hit = blockAt(w, h.shell, h.u + du, h.y, half - 0.005, H);
    if (!hit) break;
    const top = hit.b.y1 + hit.dy,
      side: 1 | -1 = delta(s, h.u + du, (hit.b.u0 + hit.b.u1) / 2 + hit.du) > 0 ? -1 : 1,
      edge = clearOf(s, hit, half, h.y, side > 0 ? -1 : 1) + du;
    if (
      top - h.y <= (h.on !== null ? T.step : 0.15) &&
      x === side &&
      (h.on !== null || h.vy <= 1.5) &&
      fits(w, h.shell, h.u + du, top, half, low) &&
      fits(w, h.shell, h.u, h.y + T.stepUp * dt, half, H)
    ) {
      h.y = Math.min(top, h.y + T.stepUp * dt);
      m.climbing = h.y < top - 0.02;
      if (!m.climbing) break;
      du = clamp(edge, -Math.abs(du), Math.abs(du));
      break;
    }
    du = Math.abs(edge) <= Math.abs(du) + 0.02 / walkR(s, h.y) ? edge : 0;
    if (Math.sign(h.vx) === side) h.vx = 0;
    if (x === side && hit.b.y1 + hit.dy > h.y + 0.4 && (w.clay[hit.b.id] ?? hit.b.clay) !== 'glazed') h.wall = side;
  }
  if (!blockAt(w, h.shell, h.u + du, h.y, half - 0.01, H)) h.u += du;
}

/** On the ground: feet follow slopes, spirals, small steps and moving things. */
function follow(w: World, m: Mind, half: number, low: number, dt: number) {
  const h = w.hero,
    ride = groupOf(w, h.on),
    lift = ride ? ride.vy * dt : 0,
    drop = 0.2 + Math.abs(h.vx * dt) * 2;
  const under = groundAt(w, h.shell, h.u, half, h.y - drop + Math.min(0, lift), h.y + T.step + Math.max(0, lift));
  if (!under || !fits(w, h.shell, h.u, under.y, half, low)) {
    if (under && under.id !== h.on) {
      const same = groundAt(w, h.shell, h.u, half, h.y - drop, h.y + 0.05);
      if (same && fits(w, h.shell, h.u, same.y, half, low)) return settle(w, m, same, lift);
    }
    return leave(w, m);
  }
  settle(w, m, under, lift);
}
function settle(w: World, m: Mind, under: Ground, lift: number) {
  const h = w.hero,
    jump = under.y - (h.y + lift);
  if (Math.abs(jump) > 0.035 && under.id !== h.on) m.step = clamp(m.step - jump, -T.step, T.step);
  h.y = under.y;
  h.vy = 0;
  h.on = under.id;
  h.onClay = m.pulling ? 'wet' : under.clay;
  h.slope = under.slope;
  if (h.mode !== 'throw' && h.mode !== 'call' && h.mode !== 'pull' && h.mode !== 'hurt')
    setMode(h, h.squash > 0.5 ? 'flat' : 'ground');
}

interface Fly {
  g: number;
  half: number;
  tall: number;
  low: number;
  H: number;
  x: number;
  cling: boolean;
  slip: boolean;
  hurt: boolean;
}
function fly(w: World, m: Mind, i: Input, f: Fly, dt: number) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    R = walkR(s, h.y),
    v0 = h.vy;
  if (i.squash && !m.prev.squash && !f.cling && !f.hurt && h.mode !== 'slam') {
    setMode(h, 'slam');
    h.vy = Math.min(h.vy, 0);
    m.jumping = m.bounce = false;
    emit(w, 'slam', h, { power: 0 });
  }
  if (!i.jump || h.vy <= -T.hangV) m.jumping = false;
  /* a spring (bounce) goes its whole height, however soon the button is let go */ if (h.vy <= 0) m.bounce = false;
  const hang = m.jumping && Math.abs(h.vy) < T.hangV ? T.hang : 1;
  h.vy -=
    f.g * hang * (h.vy < 0 ? (hang < 1 ? 1 : T.fall) : m.jumping || m.bounce || h.mode === 'hurt' ? 1 : T.cut) * dt;
  if (f.slip) h.vy = Math.max(h.vy - 22 * dt, -7);
  h.vy = Math.max(h.vy, f.cling ? (i.squash ? 0 : -T.slideDown) : -T.maxFall);
  if (h.mode === 'slam') h.vy = h.modeT > T.slamWait ? -T.slam : 0;
  let y1 = h.y + (h.mode === 'slam' ? h.vy : (v0 + h.vy) / 2) * dt;
  m.peak = Math.max(m.peak, y1);
  if (f.slip) m.peak = y1;
  if (h.vy > 0) {
    // round the corner: a shoulder that only clips a block from below slips past it, starting just before it touches
    const HP = f.H + 0.06,
      early = blockAt(w, h.shell, h.u, h.y + h.vy * 0.05, f.half - 0.005, HP),
      hit = blockAt(w, h.shell, h.u, y1, f.half - 0.005, HP); // his eyes stand a little higher than he is
    if (early) {
      let e = Infinity;
      for (const side of [1, -1] as const) {
        const c = clearOf(s, early, f.half, h.y, side);
        if (
          Math.abs(c) < Math.abs(e) &&
          Math.abs(c) * R <= T.corner &&
          fits(w, h.shell, h.u + c, y1, f.half, f.H) &&
          fits(w, h.shell, h.u + c, h.y, f.half, f.H)
        )
          e = c;
      }
      if (e !== Infinity) h.u += hit ? e : clamp(e, (-6 * dt) / R, (6 * dt) / R);
      else if (hit) {
        if (h.vy > 3) emit(w, 'bump', h, { power: clamp(h.vy / 12, 0, 1), id: hit.b.id });
        m.dent = Math.max(m.dent, 0.45 * clamp(h.vy / 7, 0, 1));
        y1 = Math.max(h.y, hit.b.y0 + hit.dy - HP);
        h.vy = 0;
        m.jumping = m.bounce = false;
      }
    }
    if (blockAt(w, h.shell, h.u, y1, f.half - 0.01, f.H)) {
      y1 = h.y;
      h.vy = 0;
    }
  }
  // a moving ledge can come up under him faster than he rises
  const land =
    h.mode === 'hurt' && h.modeT < 0.1
      ? null
      : groundAt(w, h.shell, h.u, f.half, y1 - 0.02, h.y + (h.vy <= 0 ? 0.12 : 0.02));
  if (land && fits(w, h.shell, h.u, land.y, f.half, f.low)) {
    const up = land.group ? (w.groups[land.group]?.vy ?? 0) : 0;
    if (h.vy <= Math.max(0, up) + 1e-6 && (h.vy <= 0 || up > h.vy)) {
      touch(w, m, i, land);
      return;
    }
  }
  // coming down just beside the end of a ledge, or a step on the wall: he drifts onto it, unless he is steering away
  if (m.rose && h.vy < 0 && h.mode === 'air' && !f.cling && !land && !groundAt(w, h.shell, h.u, f.half, y1 - 0.7, y1))
    for (const side of [1, -1] as const) {
      if (f.x === -side) continue;
      const beside = groundAt(w, h.shell, h.u + (side * T.edge) / R, f.half, y1 - 0.55, y1);
      if (!beside || beside.y < m.fromY + 0.4) continue;
      const du = (side * 2.6 * dt) / R;
      if (fits(w, h.shell, h.u + du, y1, f.half, f.H)) h.u += du;
      break;
    }
  // a hand up when he just misses a lip: only on the way up from below, only once
  if (m.rose && !m.helped && h.vy <= 0.4 && h.vy > -4 && h.mode !== 'slam' && !f.hurt)
    for (const off of f.x !== 0 ? [0, (f.x > 0 ? 0.3 : -0.3) / R] : [0]) {
      const lip = groundAt(w, h.shell, h.u + off, f.half, y1 + 0.03, y1 + T.lip);
      if (
        !lip ||
        lip.y < m.fromY + 0.4 ||
        !fits(w, h.shell, h.u + off, lip.y, f.half, f.low) ||
        !fits(w, h.shell, h.u, lip.y + 0.05, f.half, f.low)
      )
        continue;
      h.vy = Math.sqrt(2 * f.g * (lip.y - y1 + 0.07));
      m.bounce = m.helped = true;
      if (off) h.vx = Math.sign(off) * Math.max(2.4, Math.abs(h.vx));
      emit(w, 'lip', h, { id: lip.id });
      break;
    }
  h.y = y1;
  h.on = null;
  h.onClay = null;
  if (f.cling) {
    if (h.mode !== 'cling') {
      emit(w, 'cling', h);
      setMode(h, 'cling');
    }
  } else if (h.mode === 'cling' || h.mode === 'ground' || h.mode === 'flat' || h.mode === 'pull') setMode(h, 'air');
}

/** Feet meet something. */
function touch(w: World, m: Mind, i: Input, land: Ground) {
  const h = w.hero,
    hit = -h.vy,
    slam = h.mode === 'slam',
    fell = m.peak - land.y,
    ride = land.group ? w.groups[land.group] : undefined;
  if (land.sponge) {
    const t = w.things.find((t) => t.def.id === land.id)!;
    if (hit > 2.5 && w.level.own) {
      h.y = land.y;
      springOn(w, m, land.id, land.y, 2.5, 5.4, 0.42);
      return;
    }
    if (hit > 2.5) {
      h.y = land.y;
      h.vy = launch(gravityFor(jumpOf(h.size)), i.jump || slam ? T.bounceBig : T.bounce);
      m.bounce = true;
      m.jumping = false;
      m.buffer = 0;
      m.kept = 9;
      airborne(w, m);
      setMode(h, 'air');
      t.t = 0;
      t.on = 1;
      emit(w, 'bounce', t, { id: land.id, power: i.jump || slam ? 1 : 0.7 });
      return;
    }
  }
  m.step = clamp(h.y - land.y, -0.12, 0);
  h.y = land.y;
  h.vy = 0;
  h.on = land.id;
  h.onClay = land.clay;
  h.slope = land.slope;
  m.jumping = m.bounce = false;
  if (ride) h.vx -= ride.vu * walkR(shellOf(w, h.shell), h.y);
  m.carry = 0;
  emit(w, 'land', h, { power: clamp(hit / T.slam, 0, 1), clay: land.clay, id: land.id });
  if (slam) {
    h.squash = 1;
    m.charge = Math.max(m.charge, T.charge);
    m.grace = T.grace;
    h.vx *= 0.5;
    emit(w, 'slam', h, { power: scaleOf(h.size), clay: land.clay, id: land.id });
    if (land.clay === 'dry') m.standing[land.id] = (m.standing[land.id] ?? 0) + T.crumble * 0.5;
  } else if (fell >= T.splatFall && m.buffer <= 0 && h.mode !== 'hurt') {
    h.squash = 1;
    h.vx = 0;
    m.splat = T.splat;
    m.splatT = 0;
    m.poke = false;
    emit(w, 'splat', h, { power: clamp((fell - T.splatFall) / 10 + 0.4, 0, 1), clay: land.clay, id: land.id });
  }
  if (h.mode !== 'throw' && h.mode !== 'hurt') setMode(h, h.squash > 0.5 || i.squash ? 'flat' : 'ground');
}

/** Water: he does not drown, he bobs, with only his eyes above it. */
function float(w: World, m: Mind, floatY: number, half: number, H: number, dt: number) {
  const h = w.hero,
    water = waterIn(w, h.shell)!,
    fresh = h.on !== water.def.id;
  const bed = groundAt(w, h.shell, h.u, half, Math.max(h.y + Math.min(0, h.vy * dt) - 0.05, floatY - 0.02), h.y + 0.12);
  if (bed && h.vy <= 0 && bed.y >= floatY - 0.02) {
    m.peak = h.y;
    touch(w, m, STILL, bed);
    return;
  }
  if (fresh) {
    if (h.vy < -1.5) emit(w, 'splash', { ...h, y: water.y }, { power: clamp(-h.vy / 14, 0.15, 1), id: water.def.id });
    h.vy = Math.max(h.vy, -6);
    m.carry = 0;
    if (h.mode !== 'throw' && h.mode !== 'hurt') setMode(h, 'ground');
  }
  const to = floatY + 0.035 * Math.sin(w.t * 2.4);
  h.vy += ((to - h.y) * 70 - h.vy * 9) * dt;
  let y = h.y + h.vy * dt;
  if (blockAt(w, h.shell, h.u, y, half - 0.01, H)) {
    y = h.y;
    h.vy = 0;
  }
  h.y = y;
  m.peak = y;
  h.on = water.def.id;
  h.onClay = 'wet';
  h.slope = 0;
  m.swimming = true;
  m.jumping = m.bounce = false;
  if (h.mode !== 'throw' && h.mode !== 'call' && h.mode !== 'hurt') setMode(h, h.squash > 0.5 ? 'flat' : 'ground');
}

/** Where he stands in front of the wall: out around shelves on the way up, back in above them, in one arc. */
export function standOut(w: World, m: Mind, dt: number) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    k = scaleOf(h.size),
    H = m.over.near && h.on && m.over.t === 0 ? T.low * scaleOf(h.size) : heightOf(w),
    body = T.body * k * (1 + 0.15 * h.squash),
    g = gravityFor(jumpOf(h.size)),
    grounded = h.on !== null,
    over = grounded ? T.step + 0.03 : 0.12;
  let rest = WALK;
  const lump = h.on?.startsWith('lump') ? w.lumps.find((l) => `lump${l.id}` === h.on) : undefined;
  if (lump) rest = clamp(lumpMind(m, lump).o + 0.12, 0.44, WALK);
  if (h.mode === 'door') rest = h.modeT < 0.42 ? -0.35 : WALK;
  if (m.way?.kind === 'pour') rest = m.way.out;
  if (m.way?.kind === 'string') rest = m.way.t < T.string[1] - 0.2 ? T.stringOut : WALK;
  const R = walkR(s, h.y),
    vy = grounded ? h.slope * h.vx : h.vy,
    up = m.jumping || m.bounce || h.mode === 'hurt' ? 1 : T.cut,
    ride = groupOf(w, h.on);
  // where he will come down, so that landing on a shelf does not look like falling past it
  const ax = grounded ? 0 : (h.vx * 0.12) / R,
    high = vy > 0 ? h.y + (vy * vy) / (2 * g * up) : h.y + 0.12,
    bed = grounded ? null : groundAt(w, h.shell, h.u + ax, T.half * k, h.y - 3, high),
    soon = !grounded && Math.abs(h.vx) > 1 ? groundAt(w, h.shell, h.u + 2 * ax, T.half * k, h.y - 3, high) : bed,
    floor = bed && soon ? Math.max(bed.y, soon.y) : -Infinity;
  let shelves: Ledge[] = [];
  const path = (t: number) => {
    let y = h.y + vy * t;
    if (!grounded && t > 0) {
      if (h.mode === 'slam') y = Math.max(h.y - T.slam * Math.max(0, t - Math.max(0, T.slamWait - h.modeT)), floor);
      else if (vy > 0) {
        const a = g * up,
          tt = Math.min(t, vy / a);
        y = h.y + vy * tt - 0.5 * a * tt * tt;
        if (t > tt) y = Math.max(y - 0.5 * g * T.fall * (t - tt) ** 2, Math.min(y, floor));
      } else y = Math.max(h.y + vy * t - 0.5 * g * T.fall * t * t, h.y - T.maxFall * t, Math.min(floor, h.y));
    }
    if (ride) y += ride.vy * t;
    return clearance(
      w,
      h.shell,
      h.u + (h.vx * t) / R + (ride ? ride.vu * t : 0),
      y,
      H,
      body,
      over,
      t,
      false,
      -1,
      shelves,
    );
  };
  if (grounded && h.mode !== 'door' && !lump) {
    // under a low shelf he already stands a little further out, as far as his own ground reaches
    const own = itemOf(w, h.on!)?.item.depth ?? T.ridgeDepth,
      low = clearance(w, h.shell, h.u, h.y + 0.65, H, body, over + 0.1);
    if (low > 0) rest = Math.max(rest, Math.min(low, own - 0.35));
  }
  shelves = shelvesNear(w, h.shell, h.u, h.y, 7);
  swing(m, rest, h.mode === 'door' || h.mode === 'lost' || m.way?.kind === 'string' ? () => 0 : path, dt);
  h.r = R + s.side * (m.o - WALK);
}
