/** src/sim/clay.ts: bits of himself. Tearing, aiming, throwing, whistling home, and what a lump does with itself out there. Clay is never lost. */
import { clamp, clayOf, damp, mix, type Clay, type Hero, type Input, type Lump, type Spot, type World } from '../types';
import { delta, ledgeY, wallTop, within, WALK } from '../geom';
import { DT, T, lumpHalf, lumpTop, scaleOf, throwSpeed } from './tune';
import { emit, groupOf, itemOf, lumpMind, setMode, shellOf, type LumpMind, type Mind, walkR } from './mind';
import { blockAt, clearOf, clearance, fits, groundAt, headroom, isGone, shelvesNear, swing } from './space';

/** The throw button: a tap throws where he aims, holding it whistles everything home. */
export function handleClay(w: World, m: Mind, i: Input, free: boolean, dt: number) {
  const h = w.hero,
    p = m.prev;
  m.upT = i.y > 0.4 ? 0.09 : Math.max(0, m.upT - dt); // letting go of up a moment too soon still aims up
  if (i.throw && !p.throw) {
    m.hold = 0;
    m.called = false;
    if (w.level.own && h.size <= 1 && free) {
      m.called = true;
      emit(w, 'empty', h);
    }
  }
  if (i.throw && !m.called) {
    m.hold += dt;
    const y = m.upT > 0 ? 1 : i.y < -0.4 || i.squash ? -1 : 0;
    m.aimUp = y;
    if (!h.aim) h.aim = { x: h.face, y };
    else {
      h.aim.x = h.face;
      h.aim.y = y;
    }
    if (w.level.own) {
      const was = h.wind;
      h.wind = clamp((m.hold - T.windAfter) / T.windTime, 0, 1);
      if (was === 0 && h.wind > 0) emit(w, 'wind', h);
      if (was < 1 && h.wind === 1) emit(w, 'wound', h);
      if (h.size <= 1) h.aim = null;
    } else if (m.hold >= T.whistle && w.lumps.some(out)) {
      m.called = true;
      h.aim = null;
      whistle(w, m);
    }
  }
  if (!i.throw && p.throw && !m.called && free && m.tear < 0) {
    if (h.size > 1) {
      m.tear = 0;
      m.aimY = m.aimUp;
      setMode(h, 'throw');
      emit(w, 'tear', h, { n: h.size });
    } else {
      h.aim = null;
      emit(w, 'empty', h);
    }
  }
  if (!i.throw && m.tear < 0 && h.mode !== 'throw') {
    h.aim = null;
    h.wind = 0;
  }
  if (m.tear >= 0 && (m.tear += dt) >= T.tear) {
    m.tear = -1;
    throwLump(w, m);
    h.wind = 0;
  }
  if (h.mode === 'throw' && m.tear < 0 && h.modeT > T.throwTime) {
    h.aim = null;
    setMode(h, h.on ? 'ground' : 'air');
  }
  if (i.call && !p.call && w.level.own && !w.lumps.some(out)) {
    if (!w.lumps.length) emit(w, 'empty', h, { id: 'call' });
  } else if (i.call && !p.call) whistle(w, m);
  if (h.mode === 'call' && (h.modeT > 0.4 || !h.on)) setMode(h, h.on ? 'ground' : 'air');
  // a fresh press on top of a lump takes it back in
  if (i.squash && h.squash > 0.9 && h.on && !m.swimming)
    for (const l of w.lumps) {
      if (l.state !== 'stuck' || l.shell !== h.shell || lumpMind(m, l).mark >= m.pressN) continue;
      if (
        h.on === `lump${l.id}` ||
        (Math.abs(delta(shellOf(w, h.shell), h.u, l.u)) * walkR(shellOf(w, h.shell), h.y) < 0.38 &&
          Math.abs(h.y - l.y) < 0.3)
      ) {
        goHome(w, m, l, 0);
        if (h.on === `lump${l.id}`) lumpMind(m, l).seen = -1;
      }
    }
}
const out = (l: Lump) => l.state === 'stuck' || l.state === 'fly';
function goHome(w: World, m: Mind, l: Lump, wait: number) {
  const a = lumpMind(m, l);
  l.state = 'home';
  l.t = 0;
  l.on = null;
  l.vx = l.vy = 0;
  a.delay = wait;
  a.grip = null;
  a.g = 0;
  void w;
}
export function whistle(w: World, m: Mind) {
  const h = w.hero;
  let n = 0;
  for (const l of w.lumps) if (out(l)) goHome(w, m, l, 0.06 * n++);
  emit(w, 'call', h, { n });
  if (h.on && h.mode !== 'pull') setMode(h, 'call');
}

/** What he could be throwing at: the nearest thing before him that wants a piece of clay, and where on it. */
function wanted(w: World, h: Hero): Spot[] {
  const s = shellOf(w, h.shell),
    R = walkR(s, h.y),
    all: { at: Spot; d: number }[] = [];
  for (const t of w.things) {
    if (t.shell !== h.shell) continue;
    const d = t.def,
      dx = delta(s, t.u, h.u) * R * h.face,
      dy = t.y - h.y;
    if (dx < 0.7 || dx > T.reach || dy > 2.1 || dy < -5) continue;
    let cost = 0,
      u = t.u,
      y = t.y;
    if (d.kind === 'plate') {
      const n = (t.data.load as number) ?? 0,
        half = (d.w ?? 1.4) / 2;
      if (n >= (d.need ?? 1) || dx < half + 0.2) continue;
      u += ([0, -0.55, 0.55, -0.3, 0.3][n % 5] * (half - 0.1)) / R;
    } // side by side, not in one heap
    else if (d.kind === 'friend') {
      if (t.on || ((t.data.shy as number) ?? 0) > 0) continue;
      y += 0.5;
    } else if (d.kind === 'finial') {
      if (!w.flags.ask) continue;
      y += 0.1;
    } else if (d.kind === 'print') {
      if (t.on) continue;
      cost = 3;
    } else continue;
    all.push({ at: { shell: t.shell, u, y }, d: cost + Math.abs(dx - 3.4) * 0.5 + Math.abs(dy) });
  }
  return all.sort((a, b) => a.d - b.d).map((x) => x.at);
}
/** Bends a straight throw so that it comes down there: the flattest arc that really arrives, tried out first. If none does, the throw stays what it was. */
function bend(w: World, h: Hero, l: Lump, at: Spot): boolean {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    dx = delta(s, at.u, l.u) * R,
    dy = at.y - l.y,
    g = T.lumpG,
    [slow, fast, high] = T.bend,
    vx0 = l.vx,
    vy0 = l.vy;
  for (const more of [0, 1.4, 2.8, 4.2]) {
    const vy = Math.max(T.throwFwd[1], Math.sqrt(2 * g * Math.max(0, dy + 0.3))) + more;
    if (vy > high) break;
    const t = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * dy))) / g,
      vx = dx / t;
    if (vx * h.face > fast) continue;
    if (vx * h.face < slow * 0.5) break;
    const q: Lump = { ...l, vx, vy },
      a = freshLump();
    let hit = false;
    for (let n = 0; n < 200 && !hit; n++) {
      const f = flight(w, q, a, DT, () => {});
      hit = Math.hypot(delta(s, q.u, at.u) * R, q.y - at.y) < 0.4;
      if (f !== 'fly') break;
    }
    if (hit) {
      l.vx = vx;
      l.vy = vy;
      return true;
    }
  }
  l.vx = vx0;
  l.vy = vy0;
  return false;
}
const freshLump = (): LumpMind => ({
  grip: null,
  bear: 0,
  sink: 0,
  g: 0,
  end: 0,
  mark: 0,
  delay: 0,
  slide: 0,
  dry: 0,
  o: WALK,
  ov: 0,
  seen: 0,
});

/** The heavy dish he stands on, and where on it. What he lays down there shall lie on it, wherever on it he happens to stand. */
function dishAt(w: World, at: Spot): { x: number; half: number; y: number } | null {
  const s = shellOf(w, at.shell),
    t = w.things.find(
      (q) =>
        q.def.kind === 'plate' &&
        q.shell === at.shell &&
        at.y > q.y - 0.2 &&
        at.y < q.y + 1.8 &&
        Math.abs(delta(s, at.u, q.u)) * walkR(s, at.y) < (q.def.w ?? 1.4) / 2 + 0.35,
    );
  return t ? { x: delta(s, at.u, t.u) * walkR(s, at.y), half: (t.def.w ?? 1.4) / 2, y: t.y } : null;
}
/** Leaves his hand. Used for the real thing and for the drawn path. */
function launchLump(w: World, h: Hero, aimY: number, id: number): [Lump, LumpMind] {
  const s = shellOf(w, h.shell),
    k = scaleOf(h.size),
    R = walkR(s, h.y),
    l: Lump = { id, shell: h.shell, u: h.u, y: h.y + 0.55 * k, r: h.r, vx: 0, vy: 0, state: 'fly', t: 0, on: null };
  const a = freshLump();
  if (h.squash > 0.5) l.y = h.y + 0.2 * k;
  const shut = (side: number) => !!blockAt(w, h.shell, h.u + (side * (0.25 * k + 0.55)) / R, h.y + 0.25, 0.25, 0.7),
    dish = aimY < 0 ? dishAt(w, h) : null,
    bad = (side: number) => shut(side) || (!!dish && Math.abs(dish.x + side * (0.3 * k + 0.35)) > dish.half - 0.05),
    face = aimY < 0 && bad(h.face) && !bad(-h.face) ? -h.face : h.face; // dropped where there is room: not against a wall, or into the door he means to crawl through, or beside the dish he stands on
  const hand = (face * 0.3 * k) / R;
  if (!blockAt(w, h.shell, l.u + hand, l.y, 0.2, 0.3)) l.u += hand;
  const wind = w.level.own ? h.wind : 0;
  if (aimY > 0 && wind < 0.08) {
    const [dx, dy] = T.throwUp,
      t = T.throwUpT,
      up = h.y + dy - l.y;
    l.vx = (h.face * dx - delta(s, l.u, h.u) * R) / t;
    l.vy = (2 * up) / t;
    a.g = (2 * up) / (t * t);
    a.end = t;
    l.on = 'wall';
  } // rises to exactly there and takes hold
  else {
    const v = throwSpeed(aimY, wind);
    l.vx = face * v[0] + h.vx * (aimY < 0 ? 0.15 : 0.35);
    l.vy = v[1] + (aimY < 0 ? Math.min(0, h.vy) : Math.max(0, h.vy) * 0.2);
    if (aimY === 0 && wind < 0.2) for (const at of wanted(w, h)) if (bend(w, h, l, at)) break;
    if (dish) {
      const x = dish.x + delta(s, l.u, h.u) * R,
        fall = (l.vy + Math.sqrt(l.vy * l.vy + 2 * T.lumpG * Math.max(0.02, l.y - dish.y))) / T.lumpG,
        land = x + l.vx * fall;
      if (Math.abs(land) > dish.half - 0.2) l.vx += (clamp(land, 0.2 - dish.half, dish.half - 0.2) - land) / fall;
    }
  }
  return [l, a];
}
function throwLump(w: World, m: Mind) {
  const h = w.hero;
  if (h.size <= 1) return;
  const [l, a] = launchLump(w, h, m.aimY, m.nextId++);
  a.o = m.o;
  a.mark = m.pressN;
  h.size--;
  w.lumps.push(l);
  m.lumps.set(l.id, a);
  emit(w, 'throw', l, { id: String(l.id), mood: m.aimY > 0 ? 'up' : m.aimY < 0 ? 'down' : 'forward' });
}

type Fate = 'fly' | 'stuck' | 'lost';
type Say = (type: string, l: Lump, more?: { clay?: Clay; power?: number; id?: string }) => void;
/** One step of flight, until it takes hold somewhere. Touches nothing but the lump. */
function flight(w: World, l: Lump, a: LumpMind, dt: number, say: Say): Fate {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    rising = a.g > 0;
  if (!l.china && !w.flags.ask)
    for (const t of w.things)
      if (
        t.def.kind === 'finial' &&
        t.shell === l.shell &&
        l.y < t.y + T.tink[1] &&
        l.y > t.y - 0.2 &&
        Math.abs(delta(s, l.u, t.u)) * R < T.tink[0]
      ) {
        // she is harder than he is. What touches her is glazed
        const side = Math.sign(delta(s, l.u, t.u) || -l.vx) || 1,
          hard = clamp(Math.hypot(l.vx, l.vy) / 12, 0.2, 1);
        l.china = true;
        l.vx = side * 1.7;
        l.vy = Math.min(2.2, Math.max(l.vy, 1.4));
        a.g = 0;
        a.end = 0;
        l.on = null;
        say('tink', l, { clay: 'glazed', power: hard });
      }
  if (l.china) return pebble(w, l, a, dt, say);
  if (l.on && l.on !== 'wall') {
    // sliding along glaze
    a.slide += dt;
    const under = groundAt(w, l.shell, l.u, 0.15, l.y - 0.12, l.y + 0.12);
    if (under && under.id === l.on) {
      l.vx -= clamp(under.slope, -1, 1) * 16 * dt;
      if (Math.abs(l.vx) < 1.4) l.vx = 1.4 * (Math.sign(l.vx) || 1);
      l.vy = 0;
      l.y = under.y;
      if (blockAt(w, l.shell, l.u + (l.vx * dt) / R, l.y, 0.2, 0.3)) l.vx *= -1;
      else l.u += (l.vx * dt) / R;
      return a.slide > 2.5 ? 'lost' : 'fly';
    }
    l.on = null;
  }
  const v0 = l.vy;
  l.vy = Math.max(l.vy - (rising ? a.g : T.lumpG) * dt, -14);
  let nu = l.u + (l.vx * dt) / R,
    ny = l.y + ((v0 + l.vy) / 2) * dt;
  const side = blockAt(w, l.shell, nu, l.y, 0.2, 0.3);
  if (side) {
    if (rising)
      nu = l.u; // up against a block: keep rising, take hold of its side
    else if (clayOf(w, side.b) === 'glazed') {
      l.vx *= -0.3;
      nu = l.u;
    } else {
      const e = clearOf(s, side, 0.2, l.y, l.vx > 0 ? -1 : 1);
      if (Math.abs(e) * R < 0.2) l.u = nu + e;
      l.on = 'wall';
      a.grip = side.b.id;
      say('stick', l, { clay: clayOf(w, side.b), power: 0.6, id: side.b.id });
      return 'stuck';
    }
  }
  const above = blockAt(w, l.shell, nu, ny, 0.2, 0.3);
  if (above) {
    if (l.vy > 0) {
      ny = l.y;
      l.vy = 0;
    } else if (above.b.y1 + above.dy - l.y > 0.1) ny = l.y;
  }
  if (rising && ((a.end -= dt) <= 0 || (above && l.vy <= 0))) {
    l.u = nu;
    l.y = ny;
    l.on = null;
    a.g = 0;
    l.vx *= 0.1;
    l.vy = 0;
    const lip = groundAt(w, l.shell, nu, 0.15, ny - 0.02, ny + 0.36);
    if (lip && !lip.sponge && lip.clay !== 'glazed') {
      l.y = lip.y;
      return rest(l, a, lip.id, lip.clay, say);
    }
    const grip = [1, -1].map((d) => blockAt(w, l.shell, nu + (d * 0.1) / R, ny, 0.2, 0.3)).find((b) => b),
      clay: Clay = grip ? clayOf(w, grip.b) : wallClay(w, l);
    if (
      clay === 'glazed' ||
      ny > wallTop(s, w.grow) - 0.1 ||
      (clearance(w, l.shell, nu, ny - 0.1, 0.35, 0.1, 0) > 0 && groundAt(w, l.shell, nu, 0.15, ny, ny + T.thick))
    ) {
      say('slide', l, { clay });
      return 'fly';
    }
    l.on = 'wall';
    a.grip = grip?.b.id ?? null;
    say('stick', l, { clay, power: 0.6, id: grip?.b.id });
    return 'stuck';
  }
  const land = l.vy < 0 ? groundAt(w, l.shell, nu, 0.15, ny - 0.02, l.y + 0.06, `lump${l.id}`) : null;
  if (
    land &&
    !(
      land.id.startsWith('lump') &&
      Math.abs(delta(s, nu, w.lumps.find((o) => `lump${o.id}` === land.id)!.u)) * R > 0.34 * (w.level.own ? 2 : 1)
    )
  ) {
    l.u = nu;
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
      a.slide = 0;
      l.vx *= 0.6;
      say('slide', l, { clay: 'glazed', id: land.id });
      return 'fly';
    }
    return rest(l, a, land.id, land.clay, say);
  }
  l.u = nu;
  l.y = ny;
  return l.y < s.floor ? 'lost' : 'fly';
}
/** A lump in its shell: holds on to nothing, bounces off walls, rolls a little on the ground and lies there. */
function pebble(w: World, l: Lump, a: LumpMind, dt: number, say: Say): Fate {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    step = (l.vx * dt) / R;
  if (blockAt(w, l.shell, l.u + step, l.y + 0.03, 0.2, 0.25)) l.vx *= -0.4;
  else l.u += step;
  const v0 = l.vy,
    on = l.on ? groundAt(w, l.shell, l.u, 0.1, l.y - 0.12, l.y + 0.12) : null;
  if (on) {
    l.y = on.y;
    l.vy = 0;
    l.on = on.id;
    l.vx -= clamp(on.slope, -1, 1) * (on.clay === 'glazed' ? 12 : 3) * dt;
    l.vx -= clamp(l.vx, -(on.clay === 'glazed' ? 0.6 : 4) * dt, (on.clay === 'glazed' ? 0.6 : 4) * dt);
    a.slide += dt;
    if (Math.abs(l.vx) < 0.06 || a.slide > 2.5) return rest(l, a, on.id, 'glazed', say);
    return 'fly';
  }
  l.on = null;
  l.vy = Math.max(l.vy - T.lumpG * dt, -14);
  let y = l.y + ((v0 + l.vy) / 2) * dt;
  if (l.vy > 0 && blockAt(w, l.shell, l.u, y, 0.18, 0.28)) {
    y = l.y;
    l.vy = 0;
  }
  const land = l.vy < 0 ? groundAt(w, l.shell, l.u, 0.1, y - 0.02, l.y + 0.06) : null;
  if (land) {
    l.y = land.y;
    if (l.vy < -3) {
      l.vy *= -0.28;
      l.vx *= 0.7;
      say('clink', l, { clay: 'glazed', power: clamp(-l.vy / 4, 0, 1), id: land.id });
      return 'fly';
    }
    l.vy = 0;
    l.on = land.id;
    a.slide = 0;
    return 'fly';
  }
  l.y = y;
  return l.y < s.floor ? 'lost' : 'fly';
}
const rest = (l: Lump, a: LumpMind, id: string, clay: Clay, say: Say): Fate => {
  l.on = id;
  a.sink = 0;
  l.vx = l.vy = 0;
  say('stick', l, { clay, power: 0.4, id });
  return 'stuck';
};
const wallClay = (w: World, l: Spot): Clay => {
  const s = shellOf(w, l.shell);
  return s.bands.some((b) => l.y >= b.y0 && l.y <= b.y1 && within(s, b.u0, b.u1, l.u) !== null)
    ? 'wet'
    : (w.clay[s.id] ?? s.clay);
};

/** Where a lump would go if he threw it now: places along the flight (with r, so it can be drawn round the shelves), and what happens at the end. */
export function aimPath(
  w: World,
  points = 14,
): { path: { shell: string; u: number; y: number; r: number }[]; holds: boolean; clay: Clay | null } {
  const h = w.hero,
    aimY = h.aim?.y ?? 0,
    [l, a] = launchLump(w, h, aimY, -1),
    path: { shell: string; u: number; y: number; r: number }[] = [],
    s = shellOf(w, h.shell);
  let clay: Clay | null = null,
    holds = false;
  a.o = Math.abs(h.r - walkR(s, h.y)) < 3 ? WALK + s.side * (h.r - walkR(s, h.y)) : WALK;
  const all = [{ shell: l.shell, u: l.u, y: l.y, r: h.r }];
  for (let n = 0; n < 170; n++) {
    const f = flight(w, l, a, DT, (_t, _l, more) => {
      clay = more?.clay ?? clay;
    });
    lumpOut(w, l, a, DT);
    all.push({ shell: l.shell, u: l.u, y: l.y, r: l.r });
    if (f !== 'fly' || a.slide > 0.3) {
      holds = f === 'stuck';
      break;
    }
  }
  for (let n = 0; n < points; n++) path.push(all[Math.round((n / (points - 1)) * (all.length - 1))]);
  return { path, holds, clay };
}
/** Lumps keep out of the clay in the picture too. */
function lumpOut(w: World, l: Lump, a: LumpMind, dt: number) {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    rest =
      l.on === 'wall' && l.state === 'stuck'
        ? 0.34
        : l.on === 'wall'
          ? mix(0.34, WALK, clamp(a.end / T.throwUpT, 0, 1))
          : WALK,
    g = a.g || T.lumpG;
  if (l.state === 'stuck') {
    a.o = damp(a.o, rest, 14, dt);
    l.r = R + s.side * (a.o - WALK);
    return;
  }
  const shelves = shelvesNear(w, l.shell, l.u, l.y, 7);
  swing(
    a,
    rest,
    (t) => {
      const tt = a.g ? Math.min(t, a.end) : t;
      return clearance(
        w,
        l.shell,
        l.u + (l.vx * tt) / R,
        l.y + l.vy * tt - (l.state === 'home' ? 0 : 0.5 * g * tt * tt) - 0.05,
        0.4,
        T.lumpR,
        0.1,
        tt,
        l.state === 'home',
        l.id,
        shelves,
      );
    },
    dt,
    6,
  );
  l.r = R + s.side * (a.o - WALK);
}

/** Room to grow by one pinch, here or a small shuffle away? Then he does. Growing never pushes him into anything. */
function grow(w: World, m: Mind): boolean {
  const h = w.hero;
  if (h.size >= h.max) return true;
  if (h.on && m.over.near) return false;
  /* not under something that is coming down */ const s = shellOf(w, h.shell),
    k = scaleOf(h.size + 1),
    half = T.half * k,
    low = T.low * k,
    R = walkR(s, h.y),
    y = h.y - m.step;
  for (const dx of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3])
    for (const dy of h.on ? [0] : [0, -0.15, -0.35]) {
      if (!fits(w, h.shell, h.u + dx / R, y + dy, half, low) || (dy < 0 && groundAt(w, h.shell, h.u, half, y + dy, y)))
        continue;
      if (h.on && dx !== 0 && !groundAt(w, h.shell, h.u + dx / R, half, y - 0.1, y + 0.1)) continue;
      h.u += dx / R;
      h.y += dy;
      h.size++;
      const room = headroom(w, h.shell, h.u, y + dy, half - 0.01);
      h.squash = Math.max(h.squash, clamp((T.tall * k - room) / ((T.tall - T.low) * k), 0, 1));
      if (m.step !== 0) {
        h.y -= m.step;
        m.step = 0;
      }
      return true;
    }
  return false;
}

export function moveLumps(w: World, m: Mind, dt: number) {
  const h = w.hero,
    k = scaleOf(h.size),
    say: Say = (type, l, more) =>
      emit(w, type, l, more ? { ...more, id: more.id ?? String(l.id), n: l.id } : { n: l.id });
  let gone = false;
  for (const l of w.lumps) {
    if (l.state === 'given' || l.state === 'taken') continue;
    const a = lumpMind(m, l),
      s = shellOf(w, l.shell),
      R = walkR(s, l.y);
    l.t += dt;
    if (l.state === 'home') {
      if ((a.delay -= dt) > 0) {
        lumpOut(w, l, a, dt);
        continue;
      }
      if (h.mode === 'lost' || h.mode === 'door') continue;
      if (l.shell !== h.shell) {
        if (l.t < 0.25 + a.delay) continue;
        const d = w.level.doors
          .flatMap((d) => [d.a, d.b])
          .find(
            (q) =>
              q.shell === h.shell && Math.abs(q.y - h.y) < 5 && Math.abs(delta(shellOf(w, h.shell), q.u, h.u)) < 1.2,
          );
        l.shell = h.shell;
        l.u = d ? d.u : h.u + 0.25 * (l.id % 2 ? 1 : -1);
        l.y = d ? d.y + 0.3 : h.y + 2.5;
        a.o = d ? 0 : WALK;
        l.t = 0.25;
        continue;
      } // it comes through the hole he came through
      const dx = delta(s, h.u, l.u) * R,
        dy = h.y + 0.4 * k - l.y,
        d = Math.hypot(dx, dy) || 1,
        v = T.homeSpeed * clamp(0.25 + l.t * 1.4, 0, 1.8);
      if (d < (w.level.own ? 0.3 + 0.3 * k : 0.35) + v * dt || a.seen < 0) {
        l.china = false;
        if (h.mode !== 'held' && (l.n ?? 1) > 1) {
          if (grow(w, m)) {
            l.n!--;
            emit(w, 'absorb', h, { n: h.size, id: String(l.id) });
          }
        } else if (h.mode !== 'held' && grow(w, m)) {
          l.on = 'home';
          gone = true;
          emit(w, 'absorb', h, { n: h.size, id: String(l.id) });
        } else {
          a.seen = 0;
          l.u = h.u - ((h.face * 0.5) / R) * Math.cos(l.t * 3 + l.id);
          l.y = h.y + 0.35 + 0.15 * Math.abs(Math.sin(l.t * 7 + l.id));
          lumpOut(w, l, a, dt);
        }
        continue;
      } // no room to grow: it waits at his heels
      l.vx = (dx / d) * v;
      l.vy = (dy / d) * v;
      l.u += (l.vx * dt) / R;
      l.y += (l.vy + Math.sin(l.t * 16) * 1.6) * dt;
      lumpOut(w, l, a, dt);
      continue;
    }
    if (l.state === 'stuck') {
      keep(w, m, l, a, dt);
      lumpOut(w, l, a, dt);
      continue;
    }
    const slip = w.things.find(
      (t) =>
        t.def.kind === 'slip' &&
        t.shell === l.shell &&
        l.y < t.y &&
        l.y > (t.def.y1 ?? 0) + t.y - t.def.y &&
        Math.abs(delta(s, l.u, t.u)) * R < (t.def.w ?? 1) / 2,
    );
    if (a.dry > 0) a.dry -= dt;
    else if (slip) {
      l.vy = Math.min(l.vy, -4);
      l.vx *= 1 - 6 * dt;
      if (a.g) {
        a.g = 0;
        l.on = null;
      }
    }
    const fate = flight(w, l, a, dt, say);
    lumpOut(w, l, a, dt);
    if (fate === 'stuck') {
      l.state = 'stuck';
      l.t = 0;
      l.vx = l.vy = 0;
      a.bear = 0;
      a.g = 0;
      a.mark = m.pressN;
      shove(w, m, l, a);
    } else if (fate === 'lost' || l.t > 6 || blockAt(w, l.shell, l.u, l.y + 0.03, 0.1, 0.2)) goHome(w, m, l, 0);
  }
  if (w.level.own) together(w, m, dt);
  if (gone) {
    for (const l of w.lumps) if (l.state === 'home' && l.on === 'home') m.lumps.delete(l.id);
    w.lumps = w.lumps.filter((l) => !(l.state === 'home' && l.on === 'home'));
  }
}

/** On the journey all his clay wants to be one again: chunks that lie close creep together and run into one, one that lands on another sinks into it, and whatever he walks into goes back into him. */
export function together(w: World, m: Mind, dt: number) {
  const h = w.hero,
    half = T.half * scaleOf(h.size);
  let gone = false;
  for (const l of w.lumps) {
    if (l.state !== 'stuck' || l.china || l.n === 0) continue;
    const s = shellOf(w, l.shell),
      R = walkR(s, l.y),
      d = delta(s, l.u, h.u) * R;
    if (
      l.shell === h.shell &&
      l.on !== 'wall' &&
      l.t > 0.45 &&
      h.on &&
      h.on !== `lump${l.id}` &&
      !h.on.startsWith('lump') &&
      Math.abs(h.y - l.y) < 0.2 &&
      Math.abs(d) < half + 0.3 + lumpHalf(l.n) * 0.6 &&
      h.vx * d > 0.2 &&
      h.mode === 'ground'
    ) {
      goHome(w, m, l, 0);
      continue;
    }
    for (const o of w.lumps) {
      if (
        o === l ||
        o.state !== 'stuck' ||
        o.china ||
        o.n === 0 ||
        o.shell !== l.shell ||
        (l.n ?? 1) > (o.n ?? 1) ||
        ((l.n ?? 1) === (o.n ?? 1) && l.id < o.id)
      )
        continue; // the smaller goes to the bigger
      const on = l.on === `lump${o.id}`,
        dx = delta(s, o.u, l.u) * R,
        gap = Math.abs(dx),
        near = (lumpHalf(l.n) + lumpHalf(o.n)) * 1.3;
      if (!on && (l.on !== o.on || Math.abs(o.y - l.y) > 0.4 || gap > near)) continue;
      if (l.t < (on ? 0.04 : 0.12) || o.t < 0.12) continue;
      const v = 0.22 + 1.1 * (1 - gap / near),
        a = (l.n ?? 1) / ((l.n ?? 1) + (o.n ?? 1));
      if (gap > 0.14) {
        l.u += (Math.sign(dx) * v * (1 - a) * dt) / R;
        if (l.on !== 'wall') o.u -= (Math.sign(dx) * v * a * dt) / R;
        break;
      }
      o.u -= (dx * a) / R;
      o.n = (o.n ?? 1) + (l.n ?? 1);
      o.t = 0.13;
      l.n = 0;
      gone = true;
      if (h.on === `lump${l.id}`) h.on = `lump${o.id}`;
      for (const q of w.lumps) if (q.on === `lump${l.id}`) q.on = `lump${o.id}`;
      emit(w, 'merge', o, { id: String(o.id), n: o.n, power: clamp(o.n / 5, 0.2, 1) });
      break;
    }
  }
  if (gone) {
    for (const l of w.lumps) if (l.n === 0) m.lumps.delete(l.id);
    w.lumps = w.lumps.filter((l) => l.n !== 0);
  }
}

/** A lump that has taken hold: rides, sags, sinks, peels, falls. */
function keep(w: World, m: Mind, l: Lump, a: LumpMind, dt: number) {
  const h = w.hero,
    s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    borne = h.on === `lump${l.id}`;
  const slip = w.things.find(
      (t) =>
        t.def.kind === 'slip' &&
        t.shell === l.shell &&
        l.y < t.y &&
        l.y > (t.def.y1 ?? 0) + t.y - t.def.y &&
        Math.abs(delta(s, l.u, t.u)) * R < (t.def.w ?? 1) / 2,
    ),
    off = () => {
      const ground = l.on !== 'wall';
      l.state = 'fly';
      l.on = null;
      l.t = 0;
      l.vx = l.vy = 0;
      a.grip = null;
      a.bear = 0;
      if (slip && ground) {
        l.vx = 2.4 * (Math.sign(delta(s, l.u, slip.u)) || 1);
        l.vy = 3;
        a.dry = 0.35;
      }
      emit(w, 'slide', l, { id: String(l.id), n: l.id });
    }; // under falling slip nothing stays lying: it is washed out at the side
  if (l.on === 'wall') {
    if (slip || (a.grip && (isGone(w, a.grip) || !itemOf(w, a.grip)))) return off();
    const g = groupOf(w, a.grip);
    if (g) {
      l.u += g.vu * dt;
      l.y += g.vy * dt;
    }
    const it = a.grip ? itemOf(w, a.grip)!.item : null,
      clay = it ? clayOf(w, it) : wallClay(w, l),
      max = T.hold[clay],
      before = a.bear;
    if (clay === 'glazed') return off();
    a.bear = borne ? a.bear + dt * (T.bear[0] + T.bear[1] * h.size) : Math.max(0, a.bear - dt * 0.3);
    if (borne) l.y -= 0.32 * Math.max(0, (a.bear / max) ** 2 - (before / max) ** 2);
    else if (clay === 'wet') l.y -= 0.12 * dt;
    if (a.bear > max) return off();
    if (clay === 'wet') {
      const under = groundAt(w, l.shell, l.u, 0.15, l.y - 0.05, l.y + 0.02, `lump${l.id}`);
      if (under) {
        l.on = under.id;
        a.grip = null;
      }
    }
  } else {
    if (!l.on || isGone(w, l.on)) return off();
    let y: number | null = null,
      clay: Clay = 'firm';
    if (l.on.startsWith('lump')) {
      const o = w.lumps.find((o) => `lump${o.id}` === l.on);
      if (!o || o.state !== 'stuck' || Math.abs(delta(s, l.u, o.u)) * R > 0.5) return off();
      y = o.y + lumpTop(o.n);
    } else {
      const it = itemOf(w, l.on),
        g = groupOf(w, l.on),
        r = it ? null : w.ridges.find((r) => r.id === l.on);
      if (g) l.u += g.vu * dt;
      if (it?.block) y = (it.item as { y1: number }).y1 + (g?.dy ?? 0);
      else if (it || r) y = ledgeY(s, (it?.item ?? r) as never, l.u, 0.2 / R, l.y + a.sink + (g ? g.vy * dt : 0), g);
      else {
        const t = w.things.find((t) => t.def.id === l.on);
        y = t?.def.kind === 'sponge' ? t.y + T.spongeTop : null;
      }
      if (it) clay = clayOf(w, it.item);
    }
    if (y === null || slip) return off();
    if (clay === 'glazed' && !l.china) {
      l.state = 'fly';
      l.t = 0;
      a.slide = 0;
      l.vx = h.face;
      emit(w, 'slide', l, { clay, id: l.on, n: l.id });
      return;
    } // the ground turned to glaze under it
    if (clay === 'wet' && !l.china) a.sink = Math.min(T.sinkMax, a.sink + T.sink * (borne ? 3 : 1) * dt);
    l.y = y - a.sink;
    l.wet = clay === 'wet';
  }
  shove(w, m, l, a);
}
/** A block has moved into it: it is pushed along, or comes home. */
function shove(w: World, m: Mind, l: Lump, a: LumpMind) {
  const s = shellOf(w, l.shell),
    R = walkR(s, l.y),
    hit =
      blockAt(w, l.shell, l.u, l.y + 0.03, 0.18, 0.2, a.grip ?? l.on ?? undefined) ??
      blockAt(w, l.shell, l.u, l.y + 0.03, 0.12, 0.2);
  if (hit) {
    const e = clearOf(s, hit, 0.2, l.y, delta(s, l.u, (hit.b.u0 + hit.b.u1) / 2 + hit.du) > 0 ? 1 : -1);
    if (Math.abs(e) * R < 0.3 && fits(w, l.shell, l.u + e, l.y + 0.03, 0.18, 0.2)) l.u += e;
    else goHome(w, m, l, 0);
  }
}
