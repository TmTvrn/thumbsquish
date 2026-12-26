/** A floor of rubbed salt, far out behind the way: dull where one looks down on it, and further off a mirror. */
// @ts-nocheck
import { Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
const { cameraPosition, float, normalize, positionWorld, smoothstep, vec3 } = TSL as any;
/** As far toward us as such a floor goes: whatever he walks on stands before it. */
export const FRONT = 0.7;
/** Where the look meets a floor at height y, also where there is none any more. */
export const hit = (y: number) => {
  const d = positionWorld.sub(cameraPosition);
  return cameraPosition.add(d.mul(float(y).sub(cameraPosition.y).div(d.y.min(-0.001))));
};
/** A pane hung from the front edge of such a floor, of the same clay (which must be painted by `hit`): through it one sees the floor go on, and it never comes to lie before what he walks on. half: how far the edge is before its middle. */
export function under(lo: number, hi: number, half: number, m) {
  const g = new PlaneGeometry(hi - lo + 120, 24),
    N = g.attributes.normal;
  for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0);
  const q = new Mesh(g, m);
  q.position.set(0, -12, half);
  q.renderOrder = 51;
  return q;
}
export function rubbed(lo: number, hi: number, y: number, colour = '#f7f1e9', most = 0.93, least = 0.6, lit = 1) {
  const m = new MeshStandardNodeMaterial({ transparent: true, metalness: 0, roughness: 0.85 }),
    p = hit(y).xz,
    up = normalize(cameraPosition.sub(positionWorld)).y,
    cloud = softNoise(vec3(p.x.mul(0.07), 2, p.y.mul(0.16))).mul(0.12);
  m.colorNode = rgb(colour).mul(cloud.mul(0.4).add(1)).mul(lit);
  m.opacityNode = smoothstep(0.03, 0.3, up).mul(most - least).add(least).add(cloud).clamp(0, 1); // prettier-ignore
  const q = new Mesh(new PlaneGeometry(hi - lo + 260, 180).rotateX(-Math.PI / 2), m);
  // (no shadows: those of the lamp end at a straight line out there)
  q.position.set((lo + hi) / 2, y, FRONT - 90);
  q.renderOrder = 51;
  q.add(under(lo, hi, 90, m));
  return q;
}
