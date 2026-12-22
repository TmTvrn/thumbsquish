/**
 * src/world/mass.ts: his mass, the big spotted lump of himself that he pushes along. The rules of it, and how it looks. (Director's.)
 * It rolls on whatever he can stand on, is held up by walls, runs away down slopes, and goes through holes with him.
 */
// @ts-nocheck
import { Group, Mesh, Quaternion, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp, damp, type World } from '../types';
import { blockAt, groundAt } from '../sim';
import { speedOf, scaleOf } from '../sim/tune';
import { lump, dice } from './sculpt';
import { matter } from './matter';
const { Fn, color, exp, float, mix, positionLocal, smoothstep, vec3 } = TSL as any;
/** How big it is with nothing taken from it. */
export const FULL_R = 0.57;
export interface Mass { shell: string; x: number; y: number; vx: number; vy: number; r: number; on: string | null; /** how far it has rolled, radians */ roll: number; pushed: number; squish: number; home: number }
export const massOf = (w: World): Mass => (w as any).mass;
export function addMass(w: World, shell: string, x: number, y: number) { (w as any).mass = { shell, x, y: y + 0.1, vx: 0, vy: 0, r: FULL_R, on: null, roll: 0, pushed: 0, squish: 0, home: 0 } satisfies Mass; }
/** `cup`: where it is home. */
export function rollMass(w: World, dt: number, cup?: { shell: string; u: number; y: number; r: number; rim: number }) {
  const m = massOf(w), h = w.hero; if (!m) return; const half = 0.36 * scaleOf(h.size), touch = m.r * 0.94 + half;
  for (const e of w.events as any[]) { if (e.type === 'door' && e.shell === m.shell && Math.abs(e.u - m.x) < 2.6) (m as any).with = true; if (e.type === 'doorOut' && (m as any).with && !e.seen) { e.seen = true; (m as any).with = false; Object.assign(m, { shell: e.shell, x: e.u + touch + 0.05, y: e.y + 0.15, vx: 0, vy: 0, on: null }); } }
  if (h.mode === 'lost' && h.modeT > 0.85 && m.shell === w.check.shell && Math.abs(m.x - w.check.u) > 30) m.x = w.check.u + 1.4;
  if (m.home > 0) { m.home = Math.min(1, m.home + dt * 1.2); m.x = damp(m.x, cup!.u, 6, dt); m.y = damp(m.y, cup!.y, 6, dt); m.vx = 0; return; }
  const near = h.shell === m.shell && h.mode !== 'door' && h.mode !== 'lost' && h.mode !== 'held', d = m.x - h.u, side = Math.sign(d) || 1, level = h.y < m.y + m.r * 1.1 && h.y + 0.9 > m.y; m.pushed = damp(m.pushed, 0, 8, dt);
  const g = groundAt(w, m.shell, m.x, 0.1, m.y - 0.3, m.y + 0.4), slope = m.on && g ? g.slope : 0;
  if (m.on) { m.vx -= 7 * slope * dt * (Math.abs(slope) > 0.12 ? 1 : 0); m.vx *= Math.exp(-dt * (Math.abs(slope) > 0.12 ? 0.9 : 2.6)); }
  if (near && level && Math.abs(d) < touch) { // he leans on it: they go together, slower uphill
    const top = 2.7 * clamp(1 - Math.max(0, slope * side) * 0.55, 0.25, 1), v = h.vx * side; if (v > 0.05 && h.on) { m.vx = side * Math.max(m.vx * side, Math.min(v, top)); m.pushed = 1; } else if (v > 0 && !h.on) m.vx += side * v * 0.12;
    const wall = blockAt(w, m.shell, m.x + side * 0.05, m.y + 0.05, m.r, m.r * 1.6); if (wall) m.vx = 0; const over = touch - Math.abs(d); if (h.on) { h.u -= side * over; if (h.vx * side > m.vx * side) h.vx = m.vx; } else m.vx += side * over * 6;
  } else if (near && h.vy <= 0 && Math.abs(d) < m.r * 0.8 && h.y > m.y + m.r * 1.1 && h.y < m.y + m.r * 2.05) { h.vy = 7.4; h.on = null; h.mode = 'air'; m.squish = 1; (w.events as any[]).push({ type: 'bounce', shell: m.shell, u: m.x, y: m.y + m.r * 2, power: 0.6, id: 'mass' }); } // on top of it: it gives, and gives back
  const x = m.x + m.vx * dt; if (blockAt(w, m.shell, x, m.y + 0.12, m.r, m.r * 1.5)) m.vx *= -0.2; else { m.roll += (m.vx * dt) / m.r; m.x = x; }
  const G = groundAt(w, m.shell, m.x, 0.12, m.y - 0.09 - Math.abs(m.vx) * dt * 2, m.y + 0.3); if (m.vy <= 0 && G) { if (!m.on && m.vy < -2) { m.squish = clamp(-m.vy / 9, 0.2, 1); (w.events as any[]).push({ type: 'land', shell: m.shell, u: m.x, y: G.y, power: m.squish, id: 'mass' }); } m.y = G.y; m.vy = 0; m.on = G.id; } else { m.on = null; m.vy = Math.max(-13, m.vy - 26 * dt); m.y += m.vy * dt; }
  m.squish = damp(m.squish, 0, 5, dt);
  if (cup && m.shell === cup.shell && Math.abs(m.x - cup.u) < cup.r * 0.75 && m.y < cup.rim + 0.5) { m.home = 0.01; (w.events as any[]).push({ type: 'home', shell: m.shell, u: cup.u, y: cup.y, id: 'mass' }); }
  if (m.y < (w.level.shells[m.shell].floor ?? -9)) { const c = w.level.things.find((t) => t.kind === 'check' && t.shell === m.shell); Object.assign(m, { x: (c?.u ?? 0) + 1.3, y: (c?.y ?? 0) + 2.5, vx: 0, vy: 0, on: null }); } // never lost for good
}
/** The lump itself: his clay, his spots, put together by the same thumbs. */
export function massView() {
  const r = dice(4), places = Array.from({ length: 13 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 13, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.2 + 0.17 * r()]; }), geo = lump(1, { seed: 3, rough: 0.055, scale: 1.1, detail: 72 });
  const make = (layer, tint) => matter({ layer, tint, by: 'local', size: 2.6, bump: 0.8, rough: 0.62, cavity: 0.45, contrast: 1.1 }), m = make('mass', undefined), p = make('mass', '#8d3f9c'); // one mesh; purple pressed into the lime
  const spot = Fn(() => { let k = float(0); for (const [x, y, z, s] of places) { const d = positionLocal.normalize().sub(vec3(x, y, z)).length().add(positionLocal.x.mul(9).add(positionLocal.y.mul(7)).sin().mul(0.018)); k = k.max(smoothstep(s + 0.012, s - 0.012, d)); } return k; })(), ring = Fn(() => { let k = float(0); for (const [x, y, z, s] of places) k = k.max(exp(positionLocal.normalize().sub(vec3(x, y, z)).length().sub(s).div(0.022).pow(2).negate())); return k; })();
  m.colorNode = mix(m.colorNode, p.colorNode, spot).mul(float(1).sub(ring.mul(0.45))); const mesh = new Mesh(geo, m), root = new Group(), Q = new Quaternion(), Z = new Vector3(0, 0, 1); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
  return { root, update(w: World, beat: number) { const q = massOf(w); root.visible = !!q && q.shell === w.hero.shell; if (!root.visible) return; const s = 1 - 0.22 * q.squish + (q.pushed > 0.3 ? 0.012 * Math.sin(beat * 1.9) : 0), wide = 1 / Math.sqrt(s); root.position.set(q.x, q.y + q.r * 0.93 * s, 0); root.scale.set(q.r * wide, q.r * s, q.r * wide); mesh.quaternion.copy(Q.setFromAxisAngle(Z, -q.roll)); } };
}
