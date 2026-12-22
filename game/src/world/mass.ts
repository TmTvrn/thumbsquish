/**
 * src/world/mass.ts: his mass, the big spotted lump of himself that he pushes along. The rules of it; how it looks is in massview.ts. (Director's.)
 * It is all him: he starts with it on (`worn`), throws it off, bites pieces out of it when he has none left, and what he throws at it goes back in. No clay is ever made or lost: 5 pinches of him and 8 of it.
 * It is a beanbag chair, not a football: he sinks into it before it moves, it goes in heaves, slumps down slopes, stops soon, and goes through holes with him. (Its shape: bag.ts.)
 */
// @ts-nocheck
import { clamp, damp, type World } from '../types';
import { blockAt, groundAt, springOn } from '../sim';
import { FULL, T, WHOLE, scaleOf } from '../sim/tune';
import { emit, lumpMind, mindOf, setMode } from '../sim/mind';
import { fits } from '../sim/space';
/** How big it is with nothing taken from it. */
export const FULL_R = 0.57;
/** Pinches in it then, and the few it keeps: the heart of it. */
export const MASS = 8, HEART = 3;
const radius = (clay: number) => FULL_R * Math.cbrt(clay / MASS);
/** How far up in it he sits when he has it on. */
const RISE = 0.62;
export interface Mass { shell: string; x: number; y: number; vx: number; vy: number; r: number; on: string | null; /** how far it has rolled, radians */ roll: number; pushed: number; squish: number; home: number; /** how deep he leans into it, 0..GIVE */ lean: number; clay: number; /** he has it on */ worn: boolean; /** seconds since he put it on or threw it off */ since: number; /** just thrown off: he does not run into it yet */ loose: number; /** something is pressing down on it: how high above the ground */ roof?: number }
/** How far it gives before it moves. */
export const GIVE = 0.2;
/** It goes over its own weight three times a turn: slow while it is heaped up, quick when it tips. 0.55..1.2 */
const heave = (roll: number) => { const a = roll * 3; return 0.88 + 0.32 * Math.sin(a + 0.55 * Math.sin(a)); };
export const massOf = (w: World): Mass => (w as any).mass;
export function addMass(w: World, shell: string, x: number, y: number, worn = false) { (w as any).mass = { shell, x, y: y + 0.1, vx: 0, vy: 0, r: FULL_R, on: null, roll: 0, pushed: 0, squish: 0, home: 0, lean: 0, clay: MASS, worn, since: 9, loose: 0 } satisfies Mass; if (worn) { w.hero.size = WHOLE; w.hero.rise = RISE; } }
const put = (m: Mass, clay: number) => { m.clay = clay; m.r = radius(clay); };
/** What he does with it: the level hands these to the rules (types.ts, Level.own). */
export const own = {
  /** Beside it: a chunk comes off, stretches, and is on its way to his mouth. With no room left in him, all the rest of it climbs on. */
  bite(w: World, fresh: boolean): boolean {
    const m = massOf(w), h = w.hero; if (!m || m.worn || m.home > 0 || h.shell !== m.shell || h.mode === 'door' || h.mode === 'lost') return false; const d = m.x - h.u, half = 0.36 * scaleOf(h.size); if (Math.abs(d) > m.r * 1.05 + half + 0.45 || h.y > m.y + m.r * 2.3 || h.y < m.y - 0.8) return false;
    const coming = w.lumps.filter((l) => l.state === 'home').length; if (h.size + coming >= FULL) return coming ? true : wear(w); if (m.clay <= HEART) { if (fresh) emit(w, 'empty', h, { id: 'call' }); return false; }
    const side = Math.sign(d) || h.face, l = { id: mindOf(w).nextId++, shell: m.shell, u: m.x - side * m.r * 0.75, y: m.y + m.r * 0.95, r: h.r, vx: 0, vy: 0, state: 'home' as const, t: 0, on: null, bite: true }; w.lumps.push(l as any); lumpMind(mindOf(w), l as any).delay = 0.12; if (h.on) h.face = side as 1 | -1; put(m, m.clay - 1); emit(w, 'bite', l, { id: String(l.id), n: m.clay }); return true;
  },
  heave(w: World, power: number) {
    const m = massOf(w), h = w.hero, f = h.face; if (!m?.worn) return; h.size = FULL; m.worn = false; m.since = 0; m.loose = 0.5; m.on = null; const x = h.u + f * 0.4; m.x = blockAt(w, h.shell, x, h.y + 0.2, m.r, m.r) ? h.u : x; m.y = h.y + 0.25; m.vx = f * (3.4 + 7 * power) + h.vx * 0.4; m.vy = 3.6 + 3.4 * power + Math.max(0, h.vy) * 0.4; h.vx -= f * (2.2 + 2 * power); emit(w, 'heave', { shell: m.shell, u: m.x, y: m.y + m.r }, { id: 'mass', power: 0.4 + 0.6 * power });
  },
  take(w: World): boolean {
    const m = massOf(w), h = w.hero; if (!m || (!m.worn && (h.shell !== m.shell || Math.abs(h.u - m.x) > 1.5 || m.home > 0))) return false; put(m, m.clay + 1); emit(w, 'merge', { shell: m.shell, u: h.u, y: h.y + 0.5 }, { id: 'mass', n: m.clay }); return true;
  },
};
/** All of it goes back on: if a mountain fits here. */
function wear(w: World): boolean {
  const m = massOf(w), h = w.hero, k = scaleOf(WHOLE); for (const dx of [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6]) { if (!fits(w, h.shell, h.u + dx, h.y, T.half * k, T.low * k)) continue; h.u += dx; h.size = WHOLE; m.worn = true; m.since = 0; m.on = null; m.lean = 0; emit(w, 'wear', h, { id: 'mass', power: 1 }); return true; } emit(w, 'empty', h, { id: 'call' }); return false;
}
/** `cup`: where it is home. */
export function rollMass(w: World, dt: number, cup?: { shell: string; u: number; y: number; r: number; rim: number }) {
  const m = massOf(w), h = w.hero; if (!m) return; const half = 0.36 * scaleOf(h.size), touch = m.r * 1.05 + half;
  for (const e of w.events as any[]) { if (e.type === 'door' && e.shell === m.shell && Math.abs(e.u - m.x) < 2.6) (m as any).with = true; if (e.type === 'doorOut' && (m as any).with && !e.seen) { e.seen = true; (m as any).with = false; Object.assign(m, { shell: e.shell, x: e.u + touch + 0.05, y: e.y + 0.15, vx: 0, vy: 0, on: null }); } }
  m.since += dt; m.loose = mindOf(w).spring?.id === 'mass' ? 0.25 : Math.max(0, m.loose - dt); h.rise = damp(h.rise, m.worn ? RISE * (m.r / FULL_R) * (1 - 0.42 * h.squash) : 0, m.worn ? 12 : 9, dt); if (h.rise < 0.004) h.rise = 0;
  if (m.worn) { // on him: it goes where he goes
    const q = Math.min(1, m.since / 0.3); if (m.shell !== h.shell || q >= 1) { m.shell = h.shell; m.x = h.u; m.y = h.y; } else { m.x = damp(m.x, h.u, 10 + 40 * q, dt); m.y = damp(m.y, h.y, 10 + 40 * q, dt); } m.vx = h.vx; m.vy = h.vy; m.on = h.on; m.lean = m.pushed = 0; m.squish = damp(m.squish, 0, 5, dt);
    if (cup && h.shell === cup.shell && Math.abs(h.u - cup.u) < cup.r * 0.75 && h.y < cup.rim + 0.5) { m.worn = false; h.size = FULL; m.home = 0.01; emit(w, 'home', { shell: m.shell, u: cup.u, y: cup.y }, { id: 'mass' }); } return;
  }
  // what is thrown at it goes back in
  if (!m.home) for (const l of w.lumps) if ((l.state === 'fly' || l.state === 'stuck') && l.shell === m.shell && l.t > 0.06 && h.on !== `lump${l.id}` && Math.hypot(l.u - m.x, l.y - m.y - m.r * 0.8) < m.r + 0.16) { put(m, m.clay + 1); m.vx += l.vx * 0.1; m.squish = Math.max(m.squish, 0.5); emit(w, 'merge', l, { id: 'mass', n: m.clay, power: clamp(Math.hypot(l.vx, l.vy) / 15, 0.2, 1) }); l.on = 'mass'; mindOf(w).lumps.delete(l.id); }
  if (w.lumps.some((l) => l.on === 'mass')) w.lumps = w.lumps.filter((l) => l.on !== 'mass');
  if (h.mode === 'lost' && h.modeT > 0.85 && m.shell === w.check.shell && Math.abs(m.x - w.check.u) > 30) m.x = w.check.u + 1.4;
  if (m.home > 0) { m.home = Math.min(1, m.home + dt * 1.2); m.x = damp(m.x, cup!.u, 6, dt); m.y = damp(m.y, cup!.y, 6, dt); m.vx = 0; return; }
  const near = h.shell === m.shell && h.mode !== 'door' && h.mode !== 'lost' && h.mode !== 'held', d = m.x - h.u, side = Math.sign(d) || 1, level = !m.loose && mindOf(w).spring?.id !== 'mass' && h.y < m.y + m.r * 1.1 && h.y + 0.9 > m.y; m.pushed = damp(m.pushed, 0, 8, dt);
  const g = groundAt(w, m.shell, m.x, 0.1, m.y - 0.3, m.y + 0.4), slope = m.on && g ? g.slope : 0;
  if (m.on) { m.vx -= 7 * slope * dt * (Math.abs(slope) > 0.12 ? (m.pushed > 0.5 && slope * m.vx > 0 ? 0.25 : 1) : 0); /* his shoulder holds most of it on the way up */ m.vx *= Math.exp(-dt * (Math.abs(slope) > 0.12 ? 1.7 - 0.6 * heave(m.roll) : 4.6)); }
  if (near && level && Math.abs(d) < touch) { // he leans on it: they go together, slower uphill
    const top = 2.7 * clamp(1 - Math.max(0, slope * side) * 0.5, 0.42, 1), v = h.vx * side; const over = touch - Math.abs(d); m.lean = over; if (v > 0.05 && h.on) { const to = top * heave(m.roll) * clamp(over / GIVE, 0, 1), had = m.vx * side; if (had < to) m.vx = side * damp(had, to, 9, dt); m.pushed = 1; } else if (v > 0 && !h.on) m.vx += side * v * 0.12;
    const wall = blockAt(w, m.shell, m.x + side * 0.05, m.y + 0.05, m.r, m.r * 1.6); if (wall) m.vx = 0; const deep = Math.max(0, over - GIVE); if (h.on) { h.u -= side * (deep + (v > 0.05 ? 0 : over * 2.5 * dt)); const most = m.vx * side + (GIVE - over) * 14; if (h.vx * side > most) h.vx = side * Math.max(0, most); } else { h.u -= side * deep; m.vx += side * over * 6 * dt * 20; }
  } else if (near && !m.loose && h.vy < -0.5 && !h.on && !mindOf(w).spring && Math.abs(d) < m.r * 0.85 && h.y > m.y + m.r * 1.0 && h.y < m.y + m.r * 1.75) { m.squish = 1; springOn(w, mindOf(w), 'mass', h.y, 1.7, 4.9, m.r * 0.75); } // on top of it: a beanbag to throw himself off (sim/spring.ts)
  if (m.lean && !(near && level && Math.abs(d) < touch)) m.lean = 0; const turn = Math.floor((m.roll * 3) / 6.2832 + 0.6);
  const x = m.x + m.vx * dt; if (blockAt(w, m.shell, x, m.y + 0.12, m.r, m.r * 1.5)) m.vx *= -0.2; else { m.roll += (m.vx * dt) / m.r; m.x = x; }
  const G = groundAt(w, m.shell, m.x, 0.12, m.y - 0.09 - Math.abs(m.vx) * dt * 2, m.y + 0.3); if (m.vy <= 0 && G) { if (!m.on && m.vy < -2) { m.squish = clamp(-m.vy / 9, 0.2, 1); (w.events as any[]).push({ type: 'land', shell: m.shell, u: m.x, y: G.y, power: m.squish, id: 'mass' }); } m.y = G.y; m.vy = 0; m.on = G.id; } else { m.on = null; m.vy = Math.max(-13, m.vy - 26 * dt); m.y += m.vy * dt; }
  if (m.on && Math.abs(m.vx) > 0.6 && Math.floor((m.roll * 3) / 6.2832 + 0.6) !== turn) (w.events as any[]).push({ type: 'slosh', shell: m.shell, u: m.x, y: m.y, power: clamp(Math.abs(m.vx) / 4, 0.2, 0.8), id: 'mass' });
  m.squish = damp(m.squish, 0, 5, dt);
  if (cup && m.shell === cup.shell && Math.abs(m.x - cup.u) < cup.r * 0.75 && m.y < cup.rim + 0.5) { m.home = 0.01; (w.events as any[]).push({ type: 'home', shell: m.shell, u: cup.u, y: cup.y, id: 'mass' }); }
  if (m.y < (w.level.shells[m.shell].floor ?? -9)) { const c = w.level.things.find((t) => t.kind === 'check' && t.shell === m.shell); Object.assign(m, { x: (c?.u ?? 0) + 1.3, y: (c?.y ?? 0) + 2.5, vx: 0, vy: 0, on: null }); } // never lost for good
}
