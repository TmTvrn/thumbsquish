/** src/world/shore/raft.ts: thick stalks lashed together, afloat; the two posts and the wet rope between them; the ropes of the hanging ledge; the drops on all of it. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { damp } from '../../types';
import { massOf } from '../mass';
import { dice, join, lump, rope, strand } from '../sculpt';
import { rgb, wet } from './kit';
import { drops } from './water';
const TOP = -0.28;
/** Twine wound round something round: a few loose turns. */
const coil = (x, y, z, r, axis, turns, r0, seed) => { const d = dice(seed), P = []; for (let i = 0; i <= turns * 9; i++) { const a = (i / 9) * Math.PI * 2, s = (i / (turns * 9) - 0.5) * turns * r0 * 2.1 + (d() - 0.5) * 0.012, q = r + r0 * 0.7 + (d() - 0.5) * 0.012; P.push(axis === 'x' ? [x + s, y + Math.cos(a) * q, z + Math.sin(a) * q] : [x + Math.cos(a) * q, y + s, z + Math.sin(a) * q]); } return strand(P, r0, { sides: 6, step: 0.045 }); };
export function raft() {
  const root = new Group(), float = new Group(), d = dice(12), wood = [], still = [], twine = [], ropes = [], wet1 = [], wet2 = [];
  const rows = []; for (let z = 1.27, i = 0; z > -1.35; i++) { const r = 0.115 + 0.03 * d(); rows.push([z - r, r]); z -= r * 2 + 0.03; }
  for (const [z, r] of rows) { const y = TOP - r - 0.022 * d(), a = 2.36 + 0.13 * d(), b = 6.06 + 0.1 * d(), bow = 0.012 * (d() - 0.5); wood.push(strand([[a, y - 0.01, z + 0.02 * (d() - 0.5)], [3.4, y + bow, z], [5.0, y - bow, z + 0.012], [b, y - 0.01, z + 0.02 * (d() - 0.5)]], (t) => r * (1 - 0.03 * Math.sin(t * 9 + z * 5)), { sides: 14, step: 0.09, bark: 0.07, seed: 3 + z * 7 })); }
  for (let z = 1.12; z > -1.2; z -= 0.42) wood.push(strand([[2.5 + 0.1 * d(), -0.7, z], [4.2, -0.69 + 0.02 * d(), z], [5.95 + 0.1 * d(), -0.7, z + 0.03]], 0.15, { sides: 12, step: 0.12, bark: 0.1, seed: 8 + z }));
  // lashings: over the top, dipping between the stalks, down and round the front
  const first = rows[0]; for (const x0 of [2.82, 3.32, 3.86, 4.42, 4.95, 5.6]) for (const k of [-1, 1]) { const x = x0 + k * 0.036 + 0.02 * d(), P = [[x, -0.86, first[0] - 0.1], [x + 0.01, -0.72, first[0] + first[1] + 0.05], [x, -0.52, first[0] + first[1] * 0.98 + 0.03], [x, TOP - first[1], first[0] + first[1] + 0.022]]; for (const [z, r] of rows) { P.push([x + 0.02 * (d() - 0.5), TOP + 0.006, z], [x + 0.02 * (d() - 0.5), TOP - r * 0.62, z - r - 0.004]); } twine.push(strand(P, 0.024, { sides: 6, step: 0.05 })); if (k > 0) { twine.push(coil(x0 - 0.02, TOP - first[1], first[0], first[1], 'x', 2 + (d() > 0.5), 0.023, x0 * 9)); const e = 0.1 + 0.1 * d(); twine.push(strand([[x0 + 0.03, TOP - 0.18, first[0] + first[1] + 0.045], [x0 + 0.05 + 0.05 * d(), TOP - 0.26, first[0] + first[1] + 0.08], [x0 + 0.03 + 0.09 * d(), TOP - 0.3 - e, first[0] + first[1] + 0.05]], 0.02, { sides: 5, step: 0.05 })); } }
  for (let i = 0; i < 44; i++) wet1.push({ p: [2.5 + 3.5 * d(), (d() > 0.45 ? -0.865 : -0.575) - 0.0, 1.13 + 0.05 * d()], r: 0.012 + 0.018 * d() });
  // posts, driven in askew, and the rope he pulls it across by
  const posts = [[1.93, 2.1, 1.86], [6.86, 6.64, 1.86]]; for (const [a, b, top] of posts) { const lean = (y) => a + ((b - a) * (y + 0.3)) / 2.2; still.push(strand([0, 0.25, 0.5, 0.75, 1].map((q) => { const y = -0.5 + q * (top + 0.45); return [lean(y) + 0.035 * Math.sin(q * 3.14), y, -1.35]; }), (t) => 0.185 - 0.03 * t + 0.012 * Math.sin(t * 13 + a), { sides: 20, step: 0.07, bark: 0.12, seed: a })); ropes.push(coil(lean(1.56), 1.56, -1.35, 0.165, 'y', 2.4, 0.034, a * 7), strand([[lean(1.56) + 0.1, 1.52, -1.2], [lean(1.56) + 0.13, 1.4, -1.14], [lean(1.56) + 0.1, 1.24, -1.15]], 0.026, { sides: 6, step: 0.05 })); }
  const sag = [[2.22, 1.56, -1.24], [3.1, 1.2, -1.3], [3.8, 1.06, -1.32], [4.4, 1.02, -1.33], [5.0, 1.07, -1.32], [5.7, 1.22, -1.3], [6.55, 1.58, -1.24]]; ropes.push(rope(sag, 0.066, {})); for (let i = 1; i < sag.length; i++) for (let k = 0; k < 4; k++) { const t = d(), a = sag[i - 1], b = sag[i]; wet2.push({ p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.062 + (i < 3 || i > 4 ? -0.01 : 0), a[2]], r: 0.013 + 0.02 * d() }); }
  for (const x of [5.1, 6.5]) { ropes.push(rope([[x, 3.9, -0.62], [x + 0.015, 6, -0.8], [x + 0.06, 9.5, -1.1], [x + 0.1, 15, -1.5]], 0.066)); for (let i = 0; i < 6; i++) wet2.push({ p: [x + 0.05, 4.4 + 4 * d(), -0.62], r: 0.016 + 0.012 * d() }); }
  for (let i = 0; i < 17; i++) { const a = -0.1 - 2.95 * ((i + d()) / 17), y = 4.1 + 0.84 * Math.sin(a); if (y < 3.95) wet2.push({ p: [5.8 + 1.24 * Math.cos(a), y - 0.03, 0.72 - 0.25 * d()], r: 0.02 + 0.024 * d() }); }
  const tw = wet({ layer: 'rope', tint: '#806a55', by: 'uv', size: 0.55, wet: 0.62, bump: 0.5, warm: 1.2 }), wo = wet({ layer: 'wood', tint: '#7c5c44', logs: true, by: 'uv', size: 1.1, wet: 0.66, bump: 0.28, warm: 0.4, dull: 0.45 });
  const mk = (g, m, to) => { const q = new Mesh(g, m); q.castShadow = q.receiveShadow = true; to.add(q); return q; }; mk(join(wood), wo, float); mk(join(twine), tw, float); mk(join(still), wo, root); mk(join(ropes), tw, root); float.add(drops(wet1)); root.add(drops(wet2));
  const hinge = new Group(); hinge.position.set(4.26, TOP, 0); float.position.set(-4.26, -TOP, 0); hinge.add(float); root.add(hinge); let tilt = 0, dip = 0;
  return { root, update(w, f) { const h = w.hero, m = massOf(w); let to = 0; if (h.on === 'raft') to -= (h.u - 4.26) * 0.004; if (m?.on === 'raft') to -= (m.x - 4.26) * 0.007; tilt = damp(tilt, Math.max(-0.014, Math.min(0.014, to)), 2.4, f.dt); dip = Math.sin(f.t * 0.8) * 0.003; hinge.rotation.z = tilt + Math.sin(f.t * 0.63) * 0.0022; hinge.rotation.x = Math.sin(f.t * 0.51 + 1) * 0.006; hinge.position.y = TOP + (w.groups.raft?.dy ?? 0) + dip; } };
}
