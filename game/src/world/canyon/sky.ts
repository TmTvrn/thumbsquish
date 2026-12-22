/**
 * src/world/canyon/sky.ts: the sky and the sun's rays. No light falls on them and no fog. The colours are L1's own, on a coarse grid; the clouds are soft heaps of puffs, laid where L1 has them, drifting very slowly.
 */
// @ts-nocheck
import { AdditiveBlending, BufferAttribute, Color, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { seen } from './trace';
const { attribute, cameraPosition, clamp, dot, exp, float, fract, mix, mx_noise_float, positionWorld, pow, sin, smoothstep, uniform, varying, vec2, vec3 } = TSL as any;
const T = Math.tan((13.5 * Math.PI) / 180), X = [0, 0.05, 0.15, 0.3, 0.5, 0.75, 1], Y = [0, 1 / 12, 1 / 6, 1 / 4, 1 / 3, 0.42, 0.55, 1]; // where the grid's columns and rows are, in the picture
const GRID = ['e4bf9e bfa28c 6c7174 5a6f77 48656f 375d6c 2e5565', 'bc9c86 a89388 7a7f80 677d83 53707b 446674 325d6c', '8e8a85 8c8983 88847f 6c8186 5b7680 4e707d 416673', '8a8783 8a8884 87857f 6b8187 637b84 547783 4c6e7a', '8a8886 8b8784 8a8684 71848a 72868b 667f88 5c7780', '928986 908884 8c8684 8c8b8a 80888a 7a8589 6f7f86', '8a7a78 887876 86767a 86787c 7d777c 76747c 6c7078', '6e5a5c 6e5a5c 6c585c 6a585e 68585e 625660 5c545e'].map((r) => r.split(' ').map((c) => seen('#' + c)));
/** Where on the picture (0..1, y down) a point far away lands. Fixed to the camera's direction, so it never slides. */
const where = () => { const d = positionWorld.sub(cameraPosition); return vec2(d.x.div(d.z.negate()).div(T * (16 / 9)).mul(0.5).add(0.5), float(0.5).sub(d.y.div(d.z.negate()).add(0.0184).div(T).mul(0.5))); };
export async function sky() {
  const g = new PlaneGeometry(2, 2, 72, 48), n = g.attributes.position.count, c = new Float32Array(n * 3), time = uniform(0), find = (A, v) => { let i = 0; while (i < A.length - 2 && v > A[i + 1]) i++; const t = Math.min(1, Math.max(0, (v - A[i]) / (A[i + 1] - A[i]))); return [i, t * t * (3 - 2 * t) * 0.5 + t * 0.5]; };
  for (let k = 0; k < n; k++) { const x = (g.attributes.uv.getX(k) - 0.5) * 1.5 + 0.5, y = (0.5 - g.attributes.uv.getY(k)) * 1.3 + 0.5, [i, a] = find(X, x), [j, b] = find(Y, y), q = new Color().copy(GRID[j][i]).lerp(GRID[j][i + 1], a).lerp(new Color().copy(GRID[j + 1][i]).lerp(GRID[j + 1][i + 1], a), b); c.set([q.r, q.g, q.b], k * 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); const m = new MeshBasicNodeMaterial(), p = varying(where()), pink = seen('#b08a80'), dusk = seen('#8d7a7e'); m.fog = false; m.depthWrite = false;
  // clouds: soft heaps, each a few round puffs [x, y, half width, half height] on a sheet 1280 x 720, their edges pulled about by noise
  let col = attribute('color', 'vec3'), all = float(0), lit = float(0); const q = p.mul(vec2(1280, 720)), n1 = mx_noise_float(vec3(q.x.div(42), q.y.div(30), time.mul(0.02))), n2 = mx_noise_float(vec3(q.x.div(15), q.y.div(12), time.mul(0.03).add(7))), pull = q.add(vec2(n1.mul(13).add(n2.mul(6)), n2.mul(5).add(mx_noise_float(vec3(q.y.div(30), q.x.div(36), 4)).mul(9))));
  for (const [x, y, w, h, k] of [[598, 170, 30, 15, 0.9], [634, 148, 30, 21, 1], [668, 160, 30, 19, 0.9], [640, 180, 70, 11, 0.8], [720, 178, 34, 10, 0.55], [1092, 66, 27, 15, 0.9], [1062, 80, 44, 11, 0.7], [1132, 74, 42, 14, 0.8], [1190, 78, 50, 10, 0.6], [1250, 90, 60, 8, 0.5], [24, 216, 52, 13, 0.7], [-20, 200, 40, 20, 0.7], [392, 262, 60, 13, 0.6], [452, 248, 44, 9, 0.45], [420, 285, 80, 9, 0.5], [936, 246, 52, 14, 0.55], [990, 262, 60, 10, 0.5], [700, 262, 80, 10, 0.4], [330, 120, 60, 7, 0.25], [860, 232, 70, 9, 0.35]]) { const d = vec2(pull.x.sub(x).sub(sin(time.mul(0.01).add(x)).mul(10)).div(w), pull.y.sub(y).div(h)), g = exp(dot(d, d).mul(-0.9)).mul(k); all = all.add(g); lit = lit.add(g.mul(smoothstep(0.9, -0.9, d.y))); }
  lit = lit.div(all.add(0.02)); all = smoothstep(0.06, 1.25, all.add(n2.mul(0.1)));
  col = mix(col, mix(vec3(dusk.r, dusk.g, dusk.b), vec3(pink.r, pink.g, pink.b), lit), all.mul(0.8)); const grain = fract(sin(dot(p.mul(911), vec2(12.99, 78.23))).mul(43758.5)).sub(0.5); m.colorNode = col.mul(grain.mul(0.03).add(1)).mul(mx_noise_float(vec3(p.x.mul(5), p.y.mul(9), 1)).mul(0.03).add(1));
  const mesh = new Mesh(g, m), Z = 200; mesh.scale.set(T * (16 / 9) * Z * 1.5, T * Z * 1.3, 1); mesh.frustumCulled = false; mesh.renderOrder = -5;
  // the rays: light in the dusty air between the far things and the near ones
  const r = new MeshBasicNodeMaterial(), s = varying(where()), v = s.sub(vec2(-0.05, -0.12)).mul(vec2(16 / 9, 1)), ang = v.x.div(v.y.add(0.0001)).atan(), len = v.length(), beam = mx_noise_float(vec3(ang.mul(9), time.mul(0.05), 2)).mul(0.6).add(mx_noise_float(vec3(ang.mul(17), time.mul(0.04), 5)).mul(0.35)).add(0.6).clamp(0, 1.4), warm = seen('#ffd4a8'); r.fog = false; r.transparent = true; r.depthWrite = false; r.blending = AdditiveBlending; r.colorNode = vec3(warm.r, warm.g, warm.b).mul(exp(len.mul(-5.2)).mul(0.75).mul(beam.mul(0.45).add(0.4)));
  const rays = new Mesh(new PlaneGeometry(2, 2), r); rays.frustumCulled = false; rays.renderOrder = 20;
  return { root: [mesh, rays], update(cam, t) { time.value = t; mesh.position.set(cam.x, cam.y - 0.0184 * Z, cam.z - Z); const D = cam.z + 8; rays.position.set(cam.x, cam.y - 0.0184 * D, -8); rays.scale.set(T * (16 / 9) * D * 1.6, T * D * 1.2, 1); } };
}
