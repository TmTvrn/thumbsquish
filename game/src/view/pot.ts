/** src/view/pot.ts: the clay world, first pass: a wall with throwing rings, and ledges a hand might have pulled out of it. */
import { BufferAttribute, BufferGeometry, FrontSide, Mesh, type Object3D } from 'three/webgpu';
import { TAU, clamp as cl, smooth, type Clay, type Frame, type Ledge, type Shell, type World } from '../types';
import { wallR } from '../geom';
import type { Stage } from './stage';
import { potClay } from './clay';

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const around = (a: number, y: number, k: number, ky: number) => noise(Math.cos(a) * k + 40, Math.sin(a) * k + 40 + y * ky);
const CLAY: Record<Clay, number[]> = { wet: [1, 0, 0, 0], firm: [0, 0, 0, 0], dry: [0, 1, 0, 0], fired: [0, 0, 1, 0], glazed: [0, 0, 0, 1] };

/** How far the bare wall leans in or out from its smooth curve: the rings a potter's fingers leave, and presses. */
export const relief = (a: number, y: number) => {
  // finger rings climb the wall in one long spiral, deep here, wiped away there
  const turn = y * 5.2 + a + 1.6 * around(a, y, 0.9, 0.12), ring = Math.pow(0.5 + 0.5 * Math.sin(turn), 1.7) - 0.4, how = smooth(0.25, 0.8, around(a, y, 1.6, 0.3));
  return 0.075 * ring * how + 0.16 * (around(a, y, 2.2, 0.5) - 0.5) + 0.3 * (around(a, y, 0.9, 0.16) - 0.5) + 0.035 * (around(a, y, 8, 2.1) - 0.5);
};

interface Build { pos: number[]; clay: number[]; occ: number[]; idx: number[] }
const mesh = (b: Build, mat: any) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(b.pos), 3)); g.setAttribute('clay', new BufferAttribute(new Float32Array(b.clay), 4)); g.setAttribute('occ', new BufferAttribute(new Float32Array(b.occ), 1)); g.setIndex(b.idx); g.computeVertexNormals(); const m = new Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

/** The wall: a grid around and up. `shade` darkens it under ledges. */
function wall(s: Shell, y0: number, y1: number): Build {
  const NA = 360, NY = Math.round((y1 - y0) / 0.09), b: Build = { pos: [], clay: [], occ: [], idx: [] };
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * TAU, y = y0 + ((y1 - y0) * j) / NY, r = wallR(s, y) + relief(a, y) * (s.side > 0 ? 1 : 0.8), u = a * s.side; b.pos.push(r * Math.sin(a), y, r * Math.cos(a));
    let o = 1; for (const l of s.ledges) { const top = near(l, u); if (top !== null) { const under = top - 0.5 - y; if (under > 0) o *= 1 - 0.62 * Math.exp(-under * 1.5); else if (y > top - 0.1) o *= 1 - 0.4 * Math.exp(-(y - top) * 3.5); } }
    const band = s.bands.some((q) => y > q.y0 && y < q.y1 + 0.6) ? 1 : 0, base = CLAY[s.clay]; b.clay.push(Math.max(base[0], band * smooth(0.2, 0.5, around(a, y, 2, 0.4) + 0.35)), base[1], base[2], base[3]); b.occ.push(o);
    if (i < NA && j < NY) { const k = j * (NA + 1) + i, q = k + NA + 1; if (s.side > 0) b.idx.push(k, k + 1, q, k + 1, q + 1, q); else b.idx.push(k, q, k + 1, k + 1, q, q + 1); }
  }
  return b;
}
function near(l: Ledge, u: number): number | null { const p = l.path, a = p[0][0], z = p[p.length - 1][0]; for (let k = Math.ceil((a - u) / TAU); u + k * TAU <= z; k++) { const x = u + k * TAU; let i = 1; while (i < p.length - 1 && p[i][0] < x) i++; const t = cl((x - p[i - 1][0]) / Math.max(1e-6, p[i][0] - p[i - 1][0]), 0, 1); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t; } return null; }

/** A ledge: a rounded shelf of clay, squeezed out of the wall. */
export function ledgeBuild(s: Shell, l: Ledge, b: Build = { pos: [], clay: [], occ: [], idx: [] }): Build {
  const p = l.path, u0 = p[0][0], u1 = p[p.length - 1][0], ring = u1 - u0 > TAU - 1e-3, R = wallR(s, p[0][1]), n = Math.max(6, Math.ceil(((u1 - u0) * R) / 0.16)), seed = l.id.length * 7 + l.id.charCodeAt(l.id.length - 1);
  // across: from inside the wall, along the top, over the lip, back under to the wall. [out 0..1, up]
  const C: [number, number][] = [[-0.25, 0.05], [0.0, 0.03], [0.3, 0.0], [0.62, 0.0], [0.86, 0.0], [0.97, -0.05], [1.0, -0.16], [0.95, -0.29], [0.78, -0.39], [0.5, -0.47], [0.2, -0.6], [-0.2, -0.95]], K = C.length, start = b.pos.length / 3;
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n, y = near(l, u + (i === n && !ring ? -1e-6 : 0)) ?? p[p.length - 1][1], arc = Math.min(i, n - i) * ((u1 - u0) * R / n), end = ring ? 1 : Math.sqrt(cl(1 - (1 - cl(arc / 0.55, 0, 1)) ** 2, 0.02, 1)), a = u * s.side, rw = wallR(s, y);
    for (let k = 0; k < K; k++) {
      const [o, v] = C[k], lump = 0.1 * (noise(u * R * 1.3 + seed, k * 0.45) - 0.5) + 0.07 * (noise(u * R * 3.1, k * 0.8 + seed) - 0.5), out = (o * l.depth * end + (o > 0.4 ? lump * 2 : lump)) * s.side, up = v * (o > 0 ? 0.55 + 0.45 * end : 1) + (k > 4 ? lump * 1.2 : k > 1 ? lump * 0.22 : 0), r = rw + out; b.pos.push(r * Math.sin(a), y + up, r * Math.cos(a)); b.clay.push(...CLAY[l.clay]); b.occ.push(k < 2 ? 0.62 : k < 3 ? 0.86 : k > 8 ? 0.5 : 1);
      if (i < n && k < K - 1) { const q = start + i * K + k; if (s.side > 0) b.idx.push(q, q + 1, q + K, q + 1, q + K + 1, q + K); else b.idx.push(q, q + K, q + 1, q + 1, q + K, q + K + 1); }
    }
  }
  return b;
}

export function createPotView(stage: Stage, w: World) {
  const mat = potClay(), inner = mat.clone(), shells: Record<string, Object3D[]> = {};
  for (const s of Object.values(w.level.shells)) {
    if (s.flat) continue; const p = s.profile, objs: Object3D[] = [mesh(wall(s, p[0][0], s.top ? s.top[0] : p[p.length - 1][0]), s.side > 0 ? mat : inner)]; if (s.side < 0) objs[0].castShadow = false; const b: Build = { pos: [], clay: [], occ: [], idx: [] }; for (const l of s.ledges) if (!l.group) ledgeBuild(s, l, b); objs.push(mesh(b, mat));
    shells[s.id] = objs; stage.pot.add(...objs);
  }
  inner.side = FrontSide;
  const ridges = new Map<string, Mesh>();
  return {
    update(w: World, _f: Frame) {
      for (const id in shells) for (const o of shells[id]) o.visible = id === stage.cam.shell;
      for (const r of w.ridges) { const old = ridges.get(r.id); if (old && old.userData.n === r.path.length) continue; if (old) { stage.pot.remove(old); old.geometry.dispose(); } const m = mesh(ledgeBuild(w.level.shells.out, r), mat); m.userData.n = r.path.length; ridges.set(r.id, m); stage.pot.add(m); }
    },
  };
}
