/** src/world/massview.ts: how his mass looks: his clay, his spots, put together by the same thumbs. The rules are in mass.ts. (Director's.) */
// @ts-nocheck
import { Group, Mesh, Quaternion, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { World } from '../types';
import { dice, lump } from './sculpt';
import { matter } from './matter';
import { massOf } from './mass';
const { Fn, exp, float, mix, positionLocal, smoothstep, vec3 } = TSL as any;
export function massView() {
  const r = dice(4), places = Array.from({ length: 13 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 13, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.2 + 0.17 * r()]; }), geo = lump(1, { seed: 3, rough: 0.055, scale: 1.1, detail: 72 });
  const make = (layer, tint) => matter({ layer, tint, by: 'local', size: 2.6, bump: 0.8, rough: 0.62, cavity: 0.45, contrast: 1.1 }), m = make('mass', undefined), p = make('mass', '#8d3f9c'); // one mesh; purple pressed into the lime
  const spot = Fn(() => { let k = float(0); for (const [x, y, z, s] of places) { const d = positionLocal.normalize().sub(vec3(x, y, z)).length().add(positionLocal.x.mul(9).add(positionLocal.y.mul(7)).sin().mul(0.018)); k = k.max(smoothstep(s + 0.012, s - 0.012, d)); } return k; })(), ring = Fn(() => { let k = float(0); for (const [x, y, z, s] of places) k = k.max(exp(positionLocal.normalize().sub(vec3(x, y, z)).length().sub(s).div(0.022).pow(2).negate())); return k; })();
  m.colorNode = mix(m.colorNode, p.colorNode, spot).mul(float(1).sub(ring.mul(0.45))); const mesh = new Mesh(geo, m), root = new Group(), Q = new Quaternion(), Z = new Vector3(0, 0, 1); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
  return { root, update(w: World, beat: number) { const q = massOf(w); root.visible = !!q && q.shell === w.hero.shell; if (!root.visible) return; const s = 1 - 0.22 * q.squish + (q.pushed > 0.3 ? 0.012 * Math.sin(beat * 1.9) : 0), wide = 1 / Math.sqrt(s); root.position.set(q.x, q.y + q.r * 0.93 * s, 0); root.scale.set(q.r * wide, q.r * s, q.r * wide); mesh.quaternion.copy(Q.setFromAxisAngle(Z, -q.roll)); } };
}
