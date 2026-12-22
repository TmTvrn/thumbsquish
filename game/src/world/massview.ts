/** src/world/massview.ts: how his mass looks: his clay, his spots, put together by the same thumbs, in the shape that bag.ts gives it. The rules are in mass.ts. (Director's.) */
// @ts-nocheck
import { BufferAttribute, Group, Mesh, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame, World } from '../types';
import { blockAt, groundAt } from '../sim';
import { scaleOf } from '../sim/tune';
import { dice, fbm, lump } from './sculpt';
import { matter } from './matter';
import { FULL_R, massOf } from './mass';
import { bag } from './bag';
const { Fn, attribute, exp, float, mix, normalize, smoothstep, varying, vec3 } = TSL as any;
export function massView() {
  const r = dice(4), places = Array.from({ length: 13 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 13, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.2 + 0.17 * r()]; }), geo = lump(1, { rough: 0, detail: 84 });
  const make = (layer, tint) => matter({ layer, tint, by: 'rest', size: 2.6, bump: 0.8, rough: 0.62, cavity: 0.45, contrast: 1.1 }), m = make('mass', undefined), p = make('mass', '#8d3f9c'); // one mesh; purple pressed into the lime
  const rest = varying(attribute('rest', 'vec3')), dir = normalize(rest), spot = Fn(() => { let k = float(0); for (const [x, y, z, s] of places) { const d = dir.sub(vec3(x, y, z)).length().add(rest.x.mul(9).add(rest.y.mul(7)).sin().mul(0.018)); k = k.max(smoothstep(s + 0.012, s - 0.012, d)); } return k; })(), ring = Fn(() => { let k = float(0); for (const [x, y, z, s] of places) k = k.max(exp(dir.sub(vec3(x, y, z)).length().sub(s).div(0.022).pow(2).negate())); return k; })();
  m.colorNode = mix(m.colorNode, p.colorNode, spot).mul(float(1).sub(ring.mul(0.45)));
  // pressed together by thumbs: flat faces all over it, and a few lumps under the skin
  const at = geo.attributes.position, n = at.count, D = [], flats = Array.from({ length: 34 }, () => { const z = 2 * r() - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); return [Math.cos(a) * q, Math.sin(a) * q, z, 0.93 + 0.05 * r()]; });
  for (let i = 0; i < n; i++) { const v = new Vector3().fromBufferAttribute(at, i).normalize(); let d = 1.01 + 0.13 * fbm(v.x * 1.7 + 9, v.y * 1.7, v.z * 1.7, 3); for (const [x, y, z, h] of flats) { const c = v.x * x + v.y * y + v.z * z; if (c > 0.5) { const e = h / c - d; d -= 0.02 * Math.log(1 + Math.exp(-e / 0.02)); } } D.push({ v, d, a: Math.atan2(v.y, v.x), s: Math.sqrt(Math.max(0, 1 - v.z * v.z)), w: fbm(v.x * 2, v.y * 2, v.z * 2, 2) * 6 }); }
  geo.setAttribute('rest', new BufferAttribute(new Float32Array(D.flatMap(({ v, d }) => [v.x * d, v.y * d, v.z * d])), 3));
  const mesh = new Mesh(geo, m), root = new Group(); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh);
  const b = bag(FULL_R), q3 = [0, 0, 0], G = new Float32Array(15); let shell = '', beat = -1, was = null, gx = 0;
  const ground = (x) => { const f = clampf((x - gx) / 0.2 + 7, 0, 13.999), i = Math.floor(f), t = f - i; return G[i] < -90 || G[i + 1] < -90 ? (t < 0.5 ? G[i] : G[i + 1]) : G[i] + (G[i + 1] - G[i]) * t; }, clampf = (x, a, c) => Math.max(a, Math.min(c, x));
  function shape(q) {
    const P = at.array, cx = b.cx, low = b.low, py = low + (b.cy - low) * 0.8;
    for (let i = 0; i < n; i++) { const { v, d, a, s, w } = D[i]; b.at(a, q3); const under = q3[1] < py, k = (d - 1) * FULL_R * (under ? 0.35 : 1), fold = q3[2] * 0.05 * Math.sin(a * 17 + w) * s, X = cx + (q3[0] - cx) * s, Y = py + (q3[1] - py) * (under ? s ** 0.4 : s), Z = v.z * FULL_R * 1.07; P[i * 3] = X - q.x + v0(X - cx, s) * (k + fold); P[i * 3 + 1] = Y - q.y + (under ? 0 : (Y - py) / FULL_R) * (k + fold); P[i * 3 + 2] = Z * (1 + k); }
    at.needsUpdate = true; geo.computeVertexNormals(); geo.attributes.normal.needsUpdate = true;
  }
  const v0 = (dx) => clampf(dx / FULL_R, -1, 1);
  return {
    root, bag: b,
    update(w: World, f: Frame) {
      const q = massOf(w); root.visible = !!q && q.shell === w.hero.shell; if (!q) return; const now = { x: q.x, y: q.y, vx: q.vx, vy: q.vy, on: q.on }, jumped = shell !== q.shell || !was || Math.hypot(was.x - q.x, was.y - q.y) > 1; if (jumped) { shell = q.shell; b.put(q.x, q.y); was = now; }
      gx = q.x; for (let i = 0; i < 15; i++) { const x = gx + (i - 7) * 0.2; G[i] = q.home > 0 ? q.y + 0.9 * (x - gx) ** 2 : groundAt(w, q.shell, x, 0.02, q.y - 0.7, q.y + 0.45)?.y ?? -99; }
      const L = blockAt(w, q.shell, q.x - q.r, q.y + 0.15, 0.3, q.r), R = blockAt(w, q.shell, q.x + q.r, q.y + 0.15, 0.3, q.r), h = w.hero, k = scaleOf(h.size), top = h.y > q.y + q.r, hard = { ground, left: L ? L.b.u1 + L.du : -1e9, right: R ? R.b.u0 + R.du : 1e9, he: !q.home && h.shell === q.shell && h.mode !== 'door' && Math.abs(h.u - q.x) < 1.6 ? [h.u, h.y + (top ? 0.3 : 0.4) * k, (top ? 0.3 : 0.37) * k] : null }; if (hard.left > q.x) hard.left = -1e9; if (hard.right < q.x) hard.right = 1e9;
      b.run(jumped ? 0.12 : f.dt, was, now, hard); if (jumped) for (let i = 0; i < 6; i++) b.run(0.1, now, now, hard); was = now;
      root.position.set(q.x, q.y, 0); if (root.visible && (f.beat !== beat || f.dt === 0 || jumped)) { beat = f.beat; shape(q); } // the shape on twos, like him; where it is, smoothly
    },
  };
}
