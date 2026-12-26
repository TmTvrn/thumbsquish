/** A floor of rubbed salt, far out behind the way: dull where one looks down on it, and further off a mirror. */
// @ts-nocheck
import { Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
const { cameraPosition, normalize, positionWorld, smoothstep, vec3 } = TSL as any;
export function rubbed(lo: number, hi: number, y: number, colour = '#f7f1e9', most = 0.93, least = 0.6, lit = 1) {
  const m = new MeshStandardNodeMaterial({ transparent: true, metalness: 0, roughness: 0.85 }),
    p = positionWorld.xz,
    up = normalize(cameraPosition.sub(positionWorld)).y,
    cloud = softNoise(vec3(p.x.mul(0.07), 2, p.y.mul(0.16))).mul(0.12);
  m.colorNode = rgb(colour).mul(cloud.mul(0.4).add(1)).mul(lit);
  m.opacityNode = smoothstep(0.03, 0.3, up).mul(most - least).add(least).add(cloud).clamp(0, 1); // prettier-ignore
  const q = new Mesh(new PlaneGeometry(hi - lo + 260, 180).rotateX(-Math.PI / 2), m);
  // (no shadows: those of the lamp end at a straight line out there)
  q.position.set((lo + hi) / 2, y, -79);
  q.renderOrder = 51;
  return q;
}
