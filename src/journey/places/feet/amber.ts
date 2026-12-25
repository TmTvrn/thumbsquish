/** Amber, by day: whatever throws him up is made of it. */
// @ts-nocheck
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { float, mix as blend, positionLocal, pow, smoothstep } from 'three/tsl';
import { facing, rgb } from '../../materials/living';

/** Whatever throws him up is amber, with a little light held in it. */
export function amber() {
  const m = new MeshPhysicalNodeMaterial(),
    edge = pow(float(1).sub(facing()), 2.2);
  m.colorNode = blend(rgb('#7a3806'), rgb('#c26d10'), smoothstep(-0.1, 0.32, positionLocal.y));
  m.roughness = 0.16;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.08;
  m.emissiveNode = rgb('#ff9a2e').mul(0.14).add(rgb('#ffc890').mul(edge).mul(0.4));
  return m;
}
