/**
 * src/world/canyon/sky.ts: the sky and the sun's rays. No light falls on them and no fog. The colours are L1's own, on a coarse grid; the clouds are pieces of the painted sky, laid where L1 has them, drifting very slowly.
 */
// @ts-nocheck
import { AdditiveBlending, BufferAttribute, Color, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { picture } from '../tex';
import { seen } from './trace';
const { abs, attribute, cameraPosition, clamp, dot, exp, float, fract, max, mix, mx_noise_float, positionWorld, pow, sin, smoothstep, texture, uniform, varying, vec2, vec3 } = TSL as any;
const T = Math.tan((13.5 * Math.PI) / 180), X = [0, 0.05, 0.15, 0.3, 0.5, 0.75, 1], Y = [0, 1 / 12, 1 / 6, 1 / 4, 1 / 3, 0.42, 0.55, 1]; // where the grid's columns and rows are, in the picture
const GRID = ['dcb090 b89a86 6c7174 5a6f77 48656f 375d6c 2e5565', 'bc9c86 a89388 7a7f80 677d83 53707b 446674 325d6c', '8e8a85 8c8983 88847f 6c8186 5b7680 4e707d 416673', '8a8783 8a8884 87857f 6b8187 637b84 547783 4c6e7a', '8a8886 8b8784 8a8684 71848a 72868b 667f88 5c7780', '928986 908884 8c8684 8c8b8a 80888a 7a8589 6f7f86', '8a7a78 887876 86767a 86787c 7d777c 76747c 6c7078', '6e5a5c 6e5a5c 6c585c 6a585e 68585e 625660 5c545e'].map((r) => r.split(' ').map((c) => seen('#' + c)));
/** Where on the picture (0..1, y down) a point far away lands. Fixed to the camera's direction, so it never slides. */
const where = () => { const d = positionWorld.sub(cameraPosition); return vec2(d.x.div(d.z.negate()).div(T * (16 / 9)).mul(0.5).add(0.5), float(0.5).sub(d.y.div(d.z.negate()).add(0.0184).div(T).mul(0.5))); };
export async function sky() {
  const g = new PlaneGeometry(2, 2, 72, 48), n = g.attributes.position.count, c = new Float32Array(n * 3), time = uniform(0), tex = await picture('sky-canyon'), find = (A, v) => { let i = 0; while (i < A.length - 2 && v > A[i + 1]) i++; const t = Math.min(1, Math.max(0, (v - A[i]) / (A[i + 1] - A[i]))); return [i, t * t * (3 - 2 * t) * 0.5 + t * 0.5]; };
  for (let k = 0; k < n; k++) { const x = (g.attributes.uv.getX(k) - 0.5) * 1.5 + 0.5, y = (0.5 - g.attributes.uv.getY(k)) * 1.3 + 0.5, [i, a] = find(X, x), [j, b] = find(Y, y), q = new Color().copy(GRID[j][i]).lerp(GRID[j][i + 1], a).lerp(new Color().copy(GRID[j + 1][i]).lerp(GRID[j + 1][i + 1], a), b); c.set([q.r, q.g, q.b], k * 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); const m = new MeshBasicNodeMaterial(), p = varying(where()), pink = seen('#b08a80'), dusk = seen('#8d7a7e'); m.fog = false; m.depthWrite = false;
  let col = attribute('color', 'vec3'), all = float(0), lit = float(0);
  // [centre in L1, half its size] <- [centre in the sky picture, half its size]
  for (const [x, y, w, h, u, v, uw, vh, k] of [[0.52, 0.235, 0.13, 0.12, 0.555, 0.395, 0.11, 0.115, 1.2], [0.86, 0.105, 0.14, 0.085, 0.92, 0.2, -0.08, 0.1, 0.8], [0.3, 0.36, 0.13, 0.06, 0.255, 0.665, 0.075, 0.07, 0.55], [0.74, 0.33, 0.1, 0.06, 0.55, 0.68, 0.07, 0.07, 0.5], [0.02, 0.3, 0.11, 0.09, 0.1, 0.52, -0.075, 0.1, 0.6], [1.24, 0.3, 0.2, 0.13, 0.555, 0.4, -0.115, 0.13, 0.8]]) {
    const d = vec2(p.x.sub(x).sub(sin(time.mul(0.012).add(u * 40)).mul(0.012)).div(w), p.y.sub(y).div(h)), fall = smoothstep(1, 0.55, d.x.abs()).mul(smoothstep(1, 0.5, d.y.abs())), t = texture(tex, vec2(float(u).add(d.x.mul(uw)), float(1).sub(float(v).add(d.y.mul(vh))))).rgb, warm = t.r.div(t.b.add(0.02)), base = v > 0.6 ? 1.05 : v > 0.45 ? 0.85 : 0.52, a = smoothstep(base, base + 0.95, warm).mul(fall).mul(k); all = max(all, a); lit = max(lit, a.mul(t.r)); }
  const puff = mx_noise_float(vec3(p.x.mul(26), p.y.mul(30), time.mul(0.01))).mul(0.5).add(mx_noise_float(vec3(p.x.mul(60), p.y.mul(64), 3)).mul(0.25)); all = clamp(all.mul(puff.mul(1.3).add(1.15)), 0, 1);
  col = mix(col, mix(vec3(dusk.r, dusk.g, dusk.b), vec3(pink.r, pink.g, pink.b), smoothstep(0.02, 0.35, lit)), all.mul(0.66)); const grain = fract(sin(dot(p.mul(911), vec2(12.99, 78.23))).mul(43758.5)).sub(0.5); m.colorNode = col.mul(grain.mul(0.03).add(1)).mul(mx_noise_float(vec3(p.x.mul(5), p.y.mul(9), 1)).mul(0.03).add(1));
  const mesh = new Mesh(g, m), Z = 200; mesh.scale.set(T * (16 / 9) * Z * 1.5, T * Z * 1.3, 1); mesh.frustumCulled = false; mesh.renderOrder = -5;
  // the rays: light in the dusty air between the far things and the near ones
  const r = new MeshBasicNodeMaterial(), s = varying(where()), v = s.sub(vec2(-0.05, -0.12)).mul(vec2(16 / 9, 1)), ang = v.x.div(v.y.add(0.0001)).atan(), len = v.length(), beam = mx_noise_float(vec3(ang.mul(9), time.mul(0.05), 2)).mul(0.6).add(mx_noise_float(vec3(ang.mul(17), time.mul(0.04), 5)).mul(0.35)).add(0.6).clamp(0, 1.4), warm = seen('#ffd4a8'); r.fog = false; r.transparent = true; r.depthWrite = false; r.blending = AdditiveBlending; r.colorNode = vec3(warm.r, warm.g, warm.b).mul(exp(len.mul(-5.2)).mul(0.75).mul(beam.mul(0.45).add(0.4)));
  const rays = new Mesh(new PlaneGeometry(2, 2), r); rays.frustumCulled = false; rays.renderOrder = 20;
  return { root: [mesh, rays], update(cam, t) { time.value = t; mesh.position.set(cam.x, cam.y - 0.0184 * Z, cam.z - Z); const D = cam.z + 8; rays.position.set(cam.x, cam.y - 0.0184 * D, -8); rays.scale.set(T * (16 / 9) * D * 1.6, T * D * 1.2, 1); } };
}
