/**
 * src/world/mass.ts: his mass, the big spotted lump of himself that he pushes along. The rules of it; how it looks is in massview.ts. (Director's.)
 * It is a beanbag chair, not a football: he sinks into it before it moves, it goes in heaves, slumps down slopes, stops soon, and goes through holes with him. (Its shape: bag.ts.)
 */
// @ts-nocheck
import { clamp, damp, type World } from '../types';
import { blockAt, groundAt } from '../sim';
import { speedOf, scaleOf } from '../sim/tune';
/** How big it is with nothing taken from it. */
export const FULL_R = 0.57;
export interface Mass { shell: string; x: number; y: number; vx: number; vy: number; r: number; on: string | null; /** how far it has rolled, radians */ roll: number; pushed: number; squish: number; home: number; /** how deep he leans into it, 0..GIVE */ lean: number; /** how long he still sinks into the top of it */ sink: number }
/** How far it gives before it moves. */
export const GIVE = 0.2;
/** It goes over its own weight three times a turn: slow while it is heaped up, quick when it tips. 0.55..1.2 */
const heave = (roll: number) => { const a = roll * 3; return 0.88 + 0.32 * Math.sin(a + 0.55 * Math.sin(a)); };
export const massOf = (w: World): Mass => (w as any).mass;
export function addMass(w: World, shell: string, x: number, y: number) { (w as any).mass = { shell, x, y: y + 0.1, vx: 0, vy: 0, r: FULL_R, on: null, roll: 0, pushed: 0, squish: 0, home: 0, lean: 0, sink: 0 } satisfies Mass; }
/** `cup`: where it is home. */
export function rollMass(w: World, dt: number, cup?: { shell: string; u: number; y: number; r: number; rim: number }) {
  const m = massOf(w), h = w.hero; if (!m) return; const half = 0.36 * scaleOf(h.size), touch = m.r * 1.05 + half;
  for (const e of w.events as any[]) { if (e.type === 'door' && e.shell === m.shell && Math.abs(e.u - m.x) < 2.6) (m as any).with = true; if (e.type === 'doorOut' && (m as any).with && !e.seen) { e.seen = true; (m as any).with = false; Object.assign(m, { shell: e.shell, x: e.u + touch + 0.05, y: e.y + 0.15, vx: 0, vy: 0, on: null }); } }
  if (h.mode === 'lost' && h.modeT > 0.85 && m.shell === w.check.shell && Math.abs(m.x - w.check.u) > 30) m.x = w.check.u + 1.4;
  if (m.home > 0) { m.home = Math.min(1, m.home + dt * 1.2); m.x = damp(m.x, cup!.u, 6, dt); m.y = damp(m.y, cup!.y, 6, dt); m.vx = 0; return; }
  const near = h.shell === m.shell && h.mode !== 'door' && h.mode !== 'lost' && h.mode !== 'held', d = m.x - h.u, side = Math.sign(d) || 1, level = !m.sink && h.y < m.y + m.r * 1.1 && h.y + 0.9 > m.y; m.pushed = damp(m.pushed, 0, 8, dt);
  const g = groundAt(w, m.shell, m.x, 0.1, m.y - 0.3, m.y + 0.4), slope = m.on && g ? g.slope : 0;
  if (m.on) { m.vx -= 7 * slope * dt * (Math.abs(slope) > 0.12 ? (m.pushed > 0.5 && slope * m.vx > 0 ? 0.25 : 1) : 0); /* his shoulder holds most of it on the way up */ m.vx *= Math.exp(-dt * (Math.abs(slope) > 0.12 ? 1.7 - 0.6 * heave(m.roll) : 4.6)); }
  if (near && level && Math.abs(d) < touch) { // he leans on it: they go together, slower uphill
    const top = 2.7 * clamp(1 - Math.max(0, slope * side) * 0.5, 0.42, 1), v = h.vx * side; const over = touch - Math.abs(d); m.lean = over; if (v > 0.05 && h.on) { const to = top * heave(m.roll) * clamp(over / GIVE, 0, 1), had = m.vx * side; if (had < to) m.vx = side * damp(had, to, 9, dt); m.pushed = 1; } else if (v > 0 && !h.on) m.vx += side * v * 0.12;
    const wall = blockAt(w, m.shell, m.x + side * 0.05, m.y + 0.05, m.r, m.r * 1.6); if (wall) m.vx = 0; const deep = Math.max(0, over - GIVE); if (h.on) { h.u -= side * (deep + (v > 0.05 ? 0 : over * 2.5 * dt)); const most = m.vx * side + (GIVE - over) * 14; if (h.vx * side > most) h.vx = side * Math.max(0, most); } else { h.u -= side * deep; m.vx += side * over * 6 * dt * 20; }
  } else if (near && h.vy <= 0 && Math.abs(d) < m.r * 0.8 && h.y > m.y + m.r * 1.1 && h.y < m.y + m.r * 2.05) { if (!m.sink) { m.sink = 0.16; m.squish = 1; (w.events as any[]).push({ type: 'slosh', shell: m.shell, u: m.x, y: m.y + m.r, power: 1, id: 'mass' }); } h.vy = Math.max(h.vy, -3.4); } // on top of it: he sinks in first, and then it gives him back
  if (m.sink > 0 && !h.on && h.shell === m.shell && Math.abs(d) < m.r * 1.2) { h.vy = Math.max(h.vy, -2.6); h.y = Math.max(h.y, m.y + m.r * 1.02); }
  if (m.sink > 0 && (m.sink = Math.max(0, m.sink - dt)) === 0 && h.shell === m.shell && !h.on && Math.abs(d) < m.r * 1.2) { h.vy = 7.4; h.mode = 'air'; (w.events as any[]).push({ type: 'bounce', shell: m.shell, u: m.x, y: m.y + m.r * 1.7, power: 0.6, id: 'mass' }); }
  if (m.lean && !(near && level && Math.abs(d) < touch)) m.lean = 0; const turn = Math.floor((m.roll * 3) / 6.2832 + 0.6);
  const x = m.x + m.vx * dt; if (blockAt(w, m.shell, x, m.y + 0.12, m.r, m.r * 1.5)) m.vx *= -0.2; else { m.roll += (m.vx * dt) / m.r; m.x = x; }
  const G = groundAt(w, m.shell, m.x, 0.12, m.y - 0.09 - Math.abs(m.vx) * dt * 2, m.y + 0.3); if (m.vy <= 0 && G) { if (!m.on && m.vy < -2) { m.squish = clamp(-m.vy / 9, 0.2, 1); (w.events as any[]).push({ type: 'land', shell: m.shell, u: m.x, y: G.y, power: m.squish, id: 'mass' }); } m.y = G.y; m.vy = 0; m.on = G.id; } else { m.on = null; m.vy = Math.max(-13, m.vy - 26 * dt); m.y += m.vy * dt; }
  if (m.on && Math.abs(m.vx) > 0.6 && Math.floor((m.roll * 3) / 6.2832 + 0.6) !== turn) (w.events as any[]).push({ type: 'slosh', shell: m.shell, u: m.x, y: m.y, power: clamp(Math.abs(m.vx) / 4, 0.2, 0.8), id: 'mass' });
  m.squish = damp(m.squish, 0, 5, dt);
  if (cup && m.shell === cup.shell && Math.abs(m.x - cup.u) < cup.r * 0.75 && m.y < cup.rim + 0.5) { m.home = 0.01; (w.events as any[]).push({ type: 'home', shell: m.shell, u: cup.u, y: cup.y, id: 'mass' }); }
  if (m.y < (w.level.shells[m.shell].floor ?? -9)) { const c = w.level.things.find((t) => t.kind === 'check' && t.shell === m.shell); Object.assign(m, { x: (c?.u ?? 0) + 1.3, y: (c?.y ?? 0) + 2.5, vx: 0, vy: 0, on: null }); } // never lost for good
}
