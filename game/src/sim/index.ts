/**
 * src/sim/index.ts: the rules. No DOM, no Math.random, fixed steps: the same level and the same inputs replay the same.
 *   createWorld(level) -> World;  step(world, input) moves it on by DT;  world.events fills up for whoever is watching.
 */
import { TAU, clamp, clayOf, damp, mix, noInput, type Band, type Clay, type Ev, type Hero, type HeroMode, type Input, type Ledge, type Level, type Lump, type Shell, type Spot, type Thing, type World } from '../types';
import { delta, ledgeY, wallR, walkR, within, WALK } from '../geom';
import { DT, FULL, T, gravityFor, jumpOf, scaleOf, speedOf } from './tune';

export { DT } from './tune';

interface Mind { prev: Input; coyote: number; buffer: number; jumping: boolean; charge: number; standing: Record<string, number>; gone: Record<string, number>; nextId: number; ridge: Ledge | null; ridgeDir: 1 | -1; door: { to: Spot; id: string } | null; thrown: boolean; doorLock: string | null }
const minds = new WeakMap<World, Mind>();

export function createWorld(level: Level): World {
  const s = level.start;
  const hero: Hero = { ...s, r: walkR(level.shells[s.shell], s.y), vx: 0, vy: 0, face: 1, mode: 'air', modeT: 0, size: FULL, max: FULL, squash: 0, on: null, onClay: null, slope: 0, wall: 0, aim: null, safe: 0, look: null, glaze: 0, act: null };
  const w: World = {
    t: 0, level, hero, lumps: [], ridges: [], groups: {}, flags: {}, clay: {}, grow: 0, spin: 0.15, front: null, shot: null, dawn: 0, check: { ...s }, prints: [], friends: [], events: [],
    things: level.things.map((def): Thing => ({ def, shell: def.shell, u: def.u, y: def.y, on: 0, t: 0, data: {} })),
  };
  for (const sh of Object.values(level.shells)) for (const g of [...sh.ledges, ...sh.blocks]) if (g.group) w.groups[g.group] ??= { du: 0, dy: 0, vu: 0, vy: 0 };
  minds.set(w, { prev: noInput(), coyote: 0, buffer: 0, jumping: false, charge: 0, standing: {}, gone: {}, nextId: 1, ridge: null, ridgeDir: 1, door: null, thrown: false, doorLock: null });
  return w;
}

const emit = (w: World, type: Ev['type'], at: Spot, more: Partial<Ev> = {}) => { w.events.push({ type, shell: at.shell, u: at.u, y: at.y, ...more }); };
const setMode = (h: Hero, m: HeroMode) => { if (h.mode !== m) { h.mode = m; h.modeT = 0; } };
export const shellOf = (w: World, id: string): Shell => w.level.shells[id];
/** Is this ledge or block there right now? Dry clay that has crumbled is not, for a while. */
export const isGone = (w: World, id: string): boolean => (minds.get(w)!.gone[id] ?? 0) > 0;
/** 0..1: how close a dry ledge is to giving way. */
export const strain = (w: World, id: string): number => clamp((minds.get(w)!.standing[id] ?? 0) / T.crumble, 0, 1);

interface Ground { id: string; y: number; clay: Clay; slope: number; group?: string }
/** The highest thing to stand on at u whose top is between `lo` and `hi`. */
export function groundAt(w: World, shell: string, u: number, half: number, lo: number, hi: number): Ground | null {
  const s = shellOf(w, shell), pad = half / walkR(s, hi); let best: Ground | null = null;
  const see = (l: Ledge) => {
    if (isGone(w, l.id)) return;
    const g = l.group ? w.groups[l.group] : undefined, y = ledgeY(s, l, u, pad * 0.45, hi, g);
    if (y !== null && y <= hi + 1e-6 && y >= lo && (!best || y > best.y)) { const e = 0.04, a = ledgeY(s, l, u - e, pad, y, g) ?? y, b = ledgeY(s, l, u + e, pad, y, g) ?? y; best = { id: l.id, y, clay: clayOf(w, l), slope: (b - a) / (2 * e * walkR(s, y)), group: l.group }; }
  };
  s.ledges.forEach(see); if (shell === w.hero.shell) w.ridges.forEach(see);
  for (const b of s.blocks) { if (isGone(w, b.id)) continue; const g = b.group ? w.groups[b.group] : undefined, y = b.y1 + (g?.dy ?? 0); if (y <= hi + 1e-6 && y >= lo && (!best || y > (best as Ground).y) && within(s, b.u0 + (g?.du ?? 0), b.u1 + (g?.du ?? 0), u, pad * 0.8) !== null) best = { id: b.id, y, clay: clayOf(w, b), slope: 0, group: b.group }; }
  for (const l of w.lumps) if (l.state === 'stuck' && l.shell === shell) { const y = l.y + T.lumpTop; if (y <= hi + 1e-6 && y >= lo && (!best || y > (best as Ground).y) && Math.abs(delta(s, u, l.u)) * walkR(s, y) < T.lumpHalf + half * 0.55) best = { id: `lump${l.id}`, y, clay: 'firm', slope: 0 }; }
  return best;
}
/** The first block a box at (u, y) with this half width and height overlaps. */
export function blockAt(w: World, shell: string, u: number, y: number, half: number, tall: number) {
  const s = shellOf(w, shell);
  for (const b of s.blocks) { if (isGone(w, b.id)) continue; const g = b.group ? w.groups[b.group] : undefined, dy = g?.dy ?? 0; if (y >= b.y1 + dy - 0.02 || y + tall <= b.y0 + dy + 0.02) continue; const v = within(s, b.u0 + (g?.du ?? 0), b.u1 + (g?.du ?? 0), u, half / walkR(s, y)); if (v !== null) return { b, dy, du: g?.du ?? 0, v }; }
  return null;
}

export function step(w: World, input: Input, dt = DT): void {
  const m = minds.get(w)!, h = w.hero, p = m.prev;
  w.t += dt; h.modeT += dt; h.safe = Math.max(0, h.safe - dt); m.buffer = Math.max(0, m.buffer - dt); m.coyote = Math.max(0, m.coyote - dt);
  for (const k in m.gone) if ((m.gone[k] -= dt) <= 0) delete m.gone[k];
  moveGroups(w, dt);
  if (h.mode === 'lost') { if (h.modeT > 0.9) comeBack(w); }
  else if (h.mode === 'door') throughDoor(w, m);
  else if (h.mode !== 'held') moveHero(w, m, input, p, dt);
  moveLumps(w, m, dt);
  runThings(w, m, input, dt);
  w.level.script?.(w, dt);
  const s = shellOf(w, h.shell); h.r = damp(h.r, wallR(s, h.y) + s.side * WALK, 12, dt);
  m.prev = { ...input };
}

function moveGroups(w: World, dt: number) {
  const rim = w.groups.rim, top = w.level.shells.out?.top; if (rim && top) { const dy = w.grow * (top[1] - top[0]); rim.vy = (dy - rim.dy) / dt; rim.dy = dy; }
  for (const t of w.things) {
    if (t.def.kind !== 'mover' || !t.def.group) continue; const g = (w.groups[t.def.group] ??= { du: 0, dy: 0, vu: 0, vy: 0 });
    const k = t.def.flag ? (t.on = damp(t.on, w.flags[t.def.flag] ? 1 : 0, 2.2, dt)) : (t.on = 0.5 - 0.5 * Math.cos(((w.t % (t.def.period ?? 6)) / (t.def.period ?? 6)) * TAU));
    const du = (t.def.du ?? 0) * k, dy = (t.def.dy ?? 0) * k; g.vu = (du - g.du) / dt; g.vy = (dy - g.dy) / dt; g.du = du; g.dy = dy;
  }
}

function moveHero(w: World, m: Mind, i: Input, p: Input, dt: number) {
  const h = w.hero, s = shellOf(w, h.shell), k = scaleOf(h.size), half = T.half * k, R = walkR(s, h.y), g = gravityFor(jumpOf(h.size));
  if (i.jump && !p.jump) m.buffer = T.buffer;
  const hurt = h.mode === 'hurt'; if (hurt && h.modeT > T.hurt) setMode(h, 'air');
  const x = hurt ? 0 : Math.abs(i.x) > 0.2 ? clamp(i.x, -1, 1) : 0, grounded = h.on !== null;

  // ---- pressing flat
  const roof = blockAt(w, h.shell, h.u, h.y, half * 0.8, T.tall * k) !== null, wantFlat = (i.squash && !hurt) || (grounded && roof);
  const was = h.squash; h.squash = clamp(h.squash + (wantFlat && grounded ? T.press : -T.press) * dt, 0, 1);
  if (was < 1 && h.squash >= 1) emit(w, 'squash', h, { power: k, clay: h.onClay ?? undefined }); m.charge = h.squash >= 1 ? m.charge + dt : m.charge > 0 && grounded ? Math.max(0, m.charge - dt * 6) : 0;

  // ---- along
  const band = s.bands.find((b) => (b.grow ? h.on === 'rim' : h.y >= b.y0 - 0.3 && h.y <= b.y1) && within(s, b.u0, b.u1, h.u) !== null), pulling = !!band && i.squash && grounded && x !== 0 && (band.grow || h.y < band.y1 - 0.05);
  const top = pulling ? T.pullSpeed : h.squash > 0.5 && grounded ? T.flatSpeed : speedOf(h.size), grip = h.onClay === 'glazed' && grounded ? 0.16 : 1;
  const want = x * top, rate = (grounded ? (x === 0 || Math.sign(want) !== Math.sign(h.vx) ? T.brake : T.accel) : T.air) * grip;
  if (!hurt) h.vx += clamp(want - h.vx, -rate * dt, rate * dt);
  if (x !== 0 && h.mode !== 'throw') h.face = x > 0 ? 1 : -1;
  const ride = grounded ? groupOf(w, h.on!) : undefined;
  let du = (h.vx * dt) / R + (ride ? ride.vu * dt : 0); const low = mix(T.tall, T.low, h.squash) * k;
  const wall = blockAt(w, h.shell, h.u + du, h.y + 0.05, half, low - 0.05);
  h.wall = 0;
  if (wall && !blockAt(w, h.shell, h.u, h.y + 0.05, half * 0.96, low - 0.05)) { const side = wall.v > (wall.b.u0 + wall.b.u1) / 2 + wall.du ? -1 : 1; const edge = side > 0 ? wall.b.u0 + wall.du : wall.b.u1 + wall.du; du = delta(s, edge - (side * half) / R, h.u); h.vx = 0; if (x === side) h.wall = side as 1 | -1; }
  h.u += du;

  // ---- up and down
  if (grounded) m.coyote = T.coyote;
  if (h.mode === 'pull' || pulling) pull(w, m, band ?? null, pulling);
  const cling = !grounded && h.wall !== 0 && h.vy < 0.5 && !hurt;
  if (m.buffer > 0 && (m.coyote > 0 || cling) && !hurt && !roof) {
    const spring = grounded && m.charge > 0.12, from = h.on;
    h.vy = Math.sqrt(2 * g * jumpOf(h.size) * (spring ? T.spring : 1)); if (cling) { h.vx = -h.wall * T.wallJump[0]; h.face = -h.wall as 1 | -1; }
    if (ride) h.vy += Math.max(0, ride.vy); m.buffer = m.coyote = 0; m.jumping = true; m.charge = 0; h.on = null; setMode(h, 'air'); emit(w, spring ? 'spring' : 'jump', h, { power: spring ? 1 : 0.5, id: from ?? undefined });
  }
  if (h.on === null) {
    if (i.squash && !p.squash && !cling && !hurt && h.mode !== 'slam') { setMode(h, 'slam'); h.vy = Math.min(h.vy, 0); emit(w, 'slam', h, { power: 0 }); }
    if (h.vy <= 0 || !i.jump) m.jumping = m.jumping && h.vy > 0 && i.jump;
    h.vy -= g * (h.vy < 0 ? T.fall : m.jumping || h.mode === 'hurt' ? 1 : T.cut) * dt; h.vy = Math.max(h.vy, cling ? -T.slideDown : h.mode === 'slam' ? -T.slam : -T.maxFall); if (h.mode === 'slam' && h.modeT > 0.07) h.vy = -T.slam;
    const y0 = h.y, y1 = h.y + h.vy * dt;
    if (h.vy > 0) { const roofed = blockAt(w, h.shell, h.u, y1, half * 0.7, T.tall * k); if (roofed && !blockAt(w, h.shell, h.u, y0, half * 0.7, T.tall * k)) { h.vy = 0; h.y = roofed.b.y0 + roofed.dy - T.tall * k; } else h.y = y1; }
    else {
      const land = groundAt(w, h.shell, h.u, half, y1 - 0.02, y0 + 0.12);
      if (land) { const hit = -h.vy, slam = h.mode === 'slam'; h.y = land.y; h.vy = 0; standOn(h, land); setMode(h, i.squash ? 'flat' : 'ground'); emit(w, 'land', h, { power: clamp(hit / T.slam, 0, 1), clay: land.clay, id: land.id }); if (slam) emit(w, 'slam', h, { power: k, clay: land.clay, id: land.id }); }
      else { h.y = y1; if (cling) { if (h.mode !== 'cling') emit(w, 'cling', h); setMode(h, 'cling'); } else if (h.mode === 'cling' || h.mode === 'ground' || h.mode === 'flat') setMode(h, 'air'); }
    }
  } else {
    const drop = 0.18 + Math.abs(h.vx * dt) * 2, under = groundAt(w, h.shell, h.u, half, h.y - drop - (ride ? Math.abs(ride.vy * dt) : 0), h.y + 0.3 + (ride ? Math.abs(ride.vy * dt) : 0));
    if (under) { h.y = under.y; standOn(h, under); if (h.mode !== 'throw' && h.mode !== 'call' && h.mode !== 'pull') setMode(h, h.squash > 0.5 ? 'flat' : 'ground'); }
    else { h.on = null; h.onClay = null; h.vy = 0; if (h.mode !== 'throw') setMode(h, 'air'); }
  }
  if (h.y < s.floor) { setMode(h, 'lost'); emit(w, 'lost', h); return; }

  // ---- clay that cannot bear him
  for (const id in m.standing) if (id !== h.on) { m.standing[id] -= dt * 1.5; if (m.standing[id] <= 0) delete m.standing[id]; }
  if (h.on && h.onClay === 'dry' && !h.on.startsWith('lump')) { m.standing[h.on] = (m.standing[h.on] ?? 0) + dt * (h.size >= 4 ? 1.25 : h.size >= 2 ? 0.8 : 0.25); if (m.standing[h.on] > T.crumble) { m.gone[h.on] = T.regrow; delete m.standing[h.on]; emit(w, 'crumble', h, { id: h.on }); h.on = null; h.onClay = null; } }

  // ---- tearing, throwing, calling
  if (i.throw) h.aim = { x: h.face, y: Math.abs(i.y) > 0.4 ? Math.sign(i.y) : 0 };
  if (!i.throw && p.throw && h.size > 1 && !hurt && h.mode !== 'throw') { setMode(h, 'throw'); m.thrown = false; emit(w, 'tear', h, { n: h.size }); }
  if (!i.throw && h.mode !== 'throw') h.aim = null;
  if (h.mode === 'throw') { if (!m.thrown && h.modeT >= T.tear) { m.thrown = true; throwLump(w, m); } if (h.modeT > T.throwTime) { h.aim = null; setMode(h, h.on ? 'ground' : 'air'); } }
  if (i.call && !p.call && w.lumps.some((l) => l.state === 'stuck')) { for (const l of w.lumps) if (l.state === 'stuck') { l.state = 'home'; l.t = 0; l.on = null; } emit(w, 'call', h); if (h.on) setMode(h, 'call'); }
  if (h.mode === 'call' && h.modeT > 0.4) setMode(h, 'ground');
}
const standOn = (h: Hero, g: Ground) => { h.on = g.id; h.onClay = g.clay; h.slope = g.slope; };
const groupOf = (w: World, id: string) => { for (const s of Object.values(w.level.shells)) for (const l of [...s.ledges, ...s.blocks]) if (l.id === id && l.group) return w.groups[l.group]; return undefined; };

/** Pressing and running on wet wall: a ridge rises under him and carries him up. */
function pull(w: World, m: Mind, band: Band | null, on: boolean) {
  const h = w.hero, dir = h.vx >= 0 ? 1 : -1;
  if (on && band?.grow) { if (h.mode !== 'pull') { setMode(h, 'pull'); emit(w, 'pull', h, { id: band.id }); } const top = shellOf(w, h.shell).top; if (top) w.grow = Math.min(1, w.grow + (Math.abs(h.vx) * T.growRise * DT) / (top[1] - top[0])); return; }
  if (!on || !band || Math.abs(h.vx) < 0.5) { if (h.mode === 'pull') { setMode(h, h.on ? 'ground' : 'air'); emit(w, 'pullEnd', h, { id: m.ridge?.id }); } m.ridge = null; return; }
  if (!m.ridge || m.ridgeDir !== dir) { m.ridge = { id: `ridge${m.nextId++}`, path: [[h.u - dir * 0.02, h.y], [h.u, h.y]], depth: 0.95, clay: 'firm', look: 'ring' }; m.ridgeDir = dir; w.ridges.push(m.ridge); emit(w, 'pull', h, { id: m.ridge.id }); }
  setMode(h, 'pull'); h.y = Math.min(band.y1, h.y + Math.abs(h.vx) * T.pullRise * DT); h.on = m.ridge.id; h.onClay = 'wet';
  const path = m.ridge.path, tip: [number, number] = [h.u + dir * 0.03, h.y];
  const last = dir > 0 ? path[path.length - 1] : path[0], before = dir > 0 ? path[path.length - 2] : path[1];
  if (Math.abs(last[0] - before[0]) > 0.05) { if (dir > 0) path.push(tip); else path.unshift(tip); } else { last[0] = tip[0]; last[1] = tip[1]; }
}

function throwLump(w: World, m: Mind) {
  const h = w.hero, k = scaleOf(h.size), up = h.aim?.y ?? 0, R = walkR(shellOf(w, h.shell), h.y);
  h.size--; const l: Lump = { id: m.nextId++, shell: h.shell, u: h.u + (h.face * 0.3 * k) / R, y: h.y + 0.55 * k, r: h.r, vx: 0, vy: 0, state: 'fly', t: 0, on: null };
  if (up > 0) { const [dx, dy] = T.throwUp, t = 0.3; l.vx = (h.face * dx) / t; l.vy = (h.y + dy - l.y) / t + 0.5 * T.lumpG * t; l.on = 'wall'; } // on: 'wall' = it will take hold at the top of its arc
  else { const v = up < 0 ? T.throwDown : T.throwFwd; l.vx = h.face * v[0] + h.vx * 0.35; l.vy = v[1] + Math.max(0, h.vy) * 0.2; }
  w.lumps.push(l); emit(w, 'throw', l, { id: String(l.id) });
}

function moveLumps(w: World, m: Mind, dt: number) {
  const h = w.hero, k = scaleOf(h.size);
  for (const l of w.lumps) {
    l.t += dt; const s = shellOf(w, l.shell), R = walkR(s, l.y); l.r = damp(l.r, wallR(s, l.y) + s.side * (l.on === 'wall' ? 0.3 : WALK), 14, dt);
    if (l.state === 'home') {
      if (l.shell !== h.shell && l.t > 0.25) { l.shell = h.shell; l.u = h.u + 1.2 * (l.id % 2 ? 1 : -1); l.y = h.y + 2; }
      const dx = delta(s, h.u, l.u) * R, dy = h.y + 0.4 * k - l.y, d = Math.hypot(dx, dy) || 1, v = T.homeSpeed * clamp(0.25 + l.t * 1.4, 0, 1.8);
      if (d < 0.35 + v * dt) { h.size = Math.min(h.max, h.size + 1); l.state = 'given'; l.on = 'home'; emit(w, 'absorb', h, { n: h.size, id: String(l.id) }); continue; }
      l.u += ((dx / d) * v * dt) / R; l.y += ((dy / d) * v + Math.sin(l.t * 16) * 1.6) * dt; continue;
    }
    if (l.state === 'stuck') {
      const g = l.on && l.on !== 'wall' ? groupOf(w, l.on) : undefined; if (g) { l.u += g.vu * dt; l.y += g.vy * dt; }
      const clay = shellOf(w, l.shell).clay, borne = h.on === `lump${l.id}`;
      if (l.on === 'wall') { if (borne) { const max = T.hold[clay]; m.standing[`lump${l.id}`] = (m.standing[`lump${l.id}`] ?? 0) + dt * (0.6 + 0.1 * h.size); l.y -= 0.16 * dt; if (m.standing[`lump${l.id}`] > max) drop(w, l); } else if (clay === 'wet') l.y -= 0.12 * dt; }
      else if (l.on && isGone(w, l.on)) drop(w, l);
      if (!borne && l.t > 0.35 && l.shell === h.shell && h.mode !== 'hurt' && Math.abs(delta(s, h.u, l.u)) * R < 0.3 && Math.abs(h.y - l.y) < 0.35 && h.squash > 0.9) { l.state = 'home'; l.t = 0.5; } // press down on one to take it back in
      continue;
    }
    if (l.state !== 'fly') continue;
    l.vy -= T.lumpG * dt; const nu = l.u + (l.vx * dt) / R, ny = l.y + l.vy * dt;
    const hit = blockAt(w, l.shell, nu, ny, 0.2, 0.3), land = l.vy < 0 ? groundAt(w, l.shell, nu, 0.15, ny - 0.02, l.y + 0.05) : null;
    if (l.on === 'wall' && l.vy <= 0) { const clay = s.clay; if (clay === 'glazed') { l.on = null; emit(w, 'slide', l); } else { l.state = 'stuck'; l.t = 0; l.vx = l.vy = 0; emit(w, 'stick', l, { clay, power: 0.6 }); } continue; }
    if (hit) { if (clayOf(w, hit.b) === 'glazed') { l.vx *= -0.3; } else { l.state = 'stuck'; l.on = 'wall'; l.t = 0; l.vx = l.vy = 0; emit(w, 'stick', l, { clay: hit.b.clay, power: 0.6, id: hit.b.id }); } continue; }
    if (land && !land.id.startsWith('lump')) { l.u = nu; l.y = land.y; l.vx = l.vy = 0; l.state = 'stuck'; l.on = land.id; l.t = 0; emit(w, 'stick', l, { clay: land.clay, power: 0.4, id: land.id }); continue; }
    l.u = nu; l.y = ny; if (l.y < s.floor) { l.state = 'home'; l.t = 0; }
  }
  w.lumps = w.lumps.filter((l) => !(l.state === 'given' && l.on === 'home'));
}
const drop = (w: World, l: Lump) => { l.state = 'fly'; l.on = null; l.vx = 0; l.vy = 0; l.t = 0; emit(w, 'slide', l); };

/** Knock a pinch off him. It lies where it falls: he can have it back. */
export function hurt(w: World, from: number, id?: string) {
  const h = w.hero, m = minds.get(w)!; if (h.safe > 0 || h.mode === 'lost' || h.mode === 'held' || h.mode === 'door') return;
  h.safe = T.safe; const dir = delta(shellOf(w, h.shell), h.u, from) >= 0 ? 1 : -1; emit(w, 'hurt', h, { id, n: h.size });
  if (h.size <= 1) { setMode(h, 'lost'); emit(w, 'lost', h); return; }
  h.size--; w.lumps.push({ id: m.nextId++, shell: h.shell, u: h.u, y: h.y + 0.6, r: h.r, vx: -dir * 2.5, vy: 6, state: 'fly', t: 0, on: null });
  h.vx = dir * 4.4; h.vy = 6.5; h.on = null; h.onClay = null; setMode(h, 'hurt');
}
function comeBack(w: World) {
  const h = w.hero, c = w.check; for (const l of w.lumps) if (l.state !== 'given' && l.state !== 'taken') l.state = 'given', l.on = 'home';
  Object.assign(h, { ...c, y: c.y + 0.05, vx: 0, vy: 0, size: h.max - w.lumps.filter((l) => l.state === 'taken').length, on: null, onClay: null, squash: 0, safe: 1.2 }); h.r = walkR(shellOf(w, c.shell), c.y); setMode(h, 'air'); emit(w, 'back', h);
}
function throughDoor(w: World, m: Mind) {
  const h = w.hero; if (h.modeT > 0.42 && m.door) { Object.assign(h, { shell: m.door.to.shell, u: m.door.to.u, y: m.door.to.y, vx: 0, vy: 0, on: null }); h.r = walkR(shellOf(w, h.shell), h.y); m.doorLock = m.door.id; m.door = null; h.modeT = 0.42; }
  if (h.modeT > 0.95) setMode(h, 'air');
}

const near = (w: World, a: Spot, b: Spot, d: number) => a.shell === b.shell && Math.hypot(delta(shellOf(w, a.shell), a.u, b.u) * walkR(shellOf(w, a.shell), a.y), a.y - b.y) < d;
export { near };
/** How much clay is pressing on a place this wide. */
export function weightAt(w: World, at: Spot, width: number): number {
  const s = shellOf(w, at.shell), R = walkR(s, at.y), over = (o: Spot) => o.shell === at.shell && Math.abs(delta(s, o.u, at.u)) * R < width / 2 + 0.15 && o.y > at.y - 0.4 && o.y < at.y + 0.6;
  let n = over(w.hero) && w.hero.on ? w.hero.size : 0; for (const l of w.lumps) if (l.state === 'stuck' && over(l)) n++; for (const t of w.things) if (t.def.kind === 'friend' && t.on >= 1 && over(t)) n += 2; return n;
}

function runThings(w: World, m: Mind, i: Input, dt: number) {
  const h = w.hero;
  for (const d of w.level.doors) for (const [here, there] of [[d.a, d.b], [d.b, d.a]] as const) {
    const on = near(w, h, here, d.r); if (!on) { if (m.doorLock === d.id && !near(w, h, there, d.r * 1.3)) m.doorLock = null; continue; }
    if (h.mode !== 'door' && h.mode !== 'lost' && h.mode !== 'held' && m.doorLock !== d.id && (!d.flag || w.flags[d.flag]) && (d.auto || i.y > 0.5)) { m.door = { to: { ...there }, id: d.id }; setMode(h, 'door'); h.vx = h.vy = 0; emit(w, 'door', h, { id: d.id }); }
  }
  for (const t of w.things) {
    const d = t.def; if (d.group && w.groups[d.group] && d.kind !== 'mover') { t.u = d.u + w.groups[d.group].du; t.y = d.y + w.groups[d.group].dy; }
    if (d.kind === 'plate') { const on = weightAt(w, t, d.w ?? 1.4) >= (d.need ?? 1), was = t.data.down === true; t.data.down = on; t.data.weight = weightAt(w, t, d.w ?? 1.4); t.on = damp(t.on, clamp((t.data.weight as number) / (d.need ?? 1), 0, 1), 10, dt); if (d.flag) w.flags[d.flag] = on ? 1 : 0; if (on !== was) emit(w, 'plate', t, { id: d.id, power: on ? 1 : 0 }); }
    else if (d.kind === 'sponge') { t.t += dt; if (h.shell === t.shell && h.vy < 0 && near(w, h, { ...t, y: t.y + 0.3 }, 0.8)) { h.vy = T.bounce * (h.mode === 'slam' ? 1.2 : 1); h.on = null; setMode(h, 'air'); t.t = 0; emit(w, 'bounce', t, { id: d.id }); } }
    else if (d.kind === 'needle') { if (near(w, { ...h, y: h.y + 0.3 }, { ...t, y: t.y + 0.35 }, 0.62)) hurt(w, t.u, d.id); }
    else if (d.kind === 'wire') { const T0 = d.period ?? 4; t.u = d.u + (d.span ?? 0.5) * Math.sin((w.t / T0) * TAU); if (h.squash < 0.6 && Math.abs(delta(shellOf(w, t.shell), h.u, t.u)) * walkR(shellOf(w, t.shell), t.y) < 0.35 && h.shell === t.shell && h.y < t.y + 0.75 && h.y > t.y - 0.9) hurt(w, t.u, d.id); }
    else if (d.kind === 'slip') { const R = walkR(shellOf(w, t.shell), h.y); if (h.shell === t.shell && Math.abs(delta(shellOf(w, t.shell), h.u, t.u)) * R < (d.w ?? 1) / 2 && h.y < d.y && h.y > (d.y1 ?? 0)) { if (!h.on) h.vy = Math.max(h.vy - 30 * dt, -7); h.vx *= 1 - 3 * dt; } }
    else if (d.kind === 'print') { if (!t.on && h.squash >= 1 && near(w, h, t, 0.7)) { t.t += dt; if (t.t > 0.35) { t.on = 1; w.prints.push(d.id); emit(w, 'print', t, { id: d.id, n: w.prints.length }); } } }
    else if (d.kind === 'check') { if (near(w, h, t, 1.6) && h.on) { if (w.check.u !== t.u || w.check.y !== t.y) { w.check = { shell: t.shell, u: t.u, y: t.y }; emit(w, 'check', t, { id: d.id }); } } }
    else if (d.kind === 'friend') { if (!t.on) { const l = w.lumps.find((l) => l.state === 'fly' && near(w, l, { ...t, y: t.y + 0.5 }, 0.85)); if (l) { l.state = 'given'; l.on = d.id; h.max = Math.max(1, h.max - 1); t.on = 1; w.friends.push(d.who ?? d.id); emit(w, 'friend', t, { id: d.id, who: d.who }); } } }
  }
}
