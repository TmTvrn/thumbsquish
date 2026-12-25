/** The big one as the shore's painting has it (LIFE's bigOne, changed from outside): a few uneven lights low in its rump, and straight thick legs with a flat top, like posts it leans on. */
// @ts-nocheck
import { InstancedMesh } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { tri } from '../../materials/matter';
import { bell, facing, ray, rgb, sight, upward } from '../../materials/living';
import { NOW, at } from './kit';
const {
  cameraPosition,
  dot,
  exp,
  float,
  mix,
  modelWorldMatrix,
  modelWorldMatrixInverse,
  normalGeometry,
  normalize,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  vec3,
  vec4,
} = TSL as any;
/** x, y, z in its body, how big, how bright: most of them in one heap, a few strays */
const EMBERS = [
  [-2.35, -0.95, 1.3, 0.34, 1.9],
  [-2.75, -0.7, 1.0, 0.2, 0.9],
  [-1.95, -1.35, 1.4, 0.2, 0.9],
  [-1.2, -0.95, 1.2, 0.27, 1.3],
  [-1.55, -1.6, 1.3, 0.2, 0.8],
  [-3.3, -0.95, 0.6, 0.2, 0.5],
  [-1.9, 0.5, 0.9, 0.2, 0.55],
  [-2.2, -0.1, 0.9, 0.17, 0.5],
  [0.15, -0.2, 1.2, 0.18, 0.45],
];
export function wader(big: any) {
  const all = [];
  big.root.traverse((m) => {
    if (m.isMesh) all.push(m);
  });
  const body = all.find((m) => !m.isInstancedMesh),
    legs = all.find((m) => m instanceof InstancedMesh && m.count === 4);
  const D = normalize(modelWorldMatrixInverse.mul(vec4(sight(), 0)).xyz).toVar(),
    pass = (c) => {
      const v = c.sub(positionGeometry);
      return v.sub(D.mul(dot(v, D))).length();
    },
    f = facing(),
    up = upward(),
    t = tri(positionGeometry.div(3.3), normalGeometry, at('jelly')).a.toVar();
  let g = float(0);
  for (const [x, y, z, r, p] of EMBERS) {
    const l = pass(vec3(x, y + 0.45, z)).toVar();
    g = g.add(bell(l, float(r)).mul(p)).add(bell(l, float(r * 2.8)).mul(p * 0.1));
  }
  const haze = bell(pass(vec3(-2.0, -1.5, 0.6)), float(1.6))
    .mul(0.13)
    .add(bell(pass(vec3(-0.6, -2, 0.6)), float(2.4)).mul(0.03));
  const beat = sin(NOW.two.mul(1.15)).mul(0.07).add(0.95),
    edge = pow(f.oneMinus(), 2.2),
    skin = mix(rgb('#3d3238'), rgb('#343a4e'), smoothstep(-0.7, 0.6, up));
  body.material.emissiveNode = rgb('#ff9a48')
    .mul(1.7)
    .mul(
      g
        .mul(t.mul(1.1).add(0.35))
        .add(haze)
        .mul(smoothstep(0.05, 0.6, f))
        .mul(beat),
    )
    .add(skin.mul(0.6))
    .add(rgb('#6b4a3e').mul(smoothstep(-0.5, 0.5, up).oneMinus().mul(0.3)))
    .add(rgb('#9fb4e4').mul(edge.mul(smoothstep(-0.1, 0.9, up)).mul(0.6)));
  {
    const c = modelWorldMatrix.mul(vec4(-2.3, 5.9, 1.2, 1)).xyz;
    legs.material.emissiveNode = legs.material.emissiveNode.add(rgb('#ff9a48').mul(bell(ray(c), float(1.5)).mul(0.16)));
  } // the light comes through the leg too
  for (const m of all) if (!m.isInstancedMesh || m === legs) m.material.colorNode = m.material.colorNode.mul(0.32); // it is far off in the night
  {
    const head = all.filter((m) => !m.isInstancedMesh)[1];
    head.material.emissiveNode = head.material.emissiveNode.mul(vec3(0.36, 0.6, 0.8));
  } // its chin less red
  const p = legs.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = (p.getY(i) / 1.27) * 2 - 1,
      z = p.getZ(i),
      r = Math.hypot(x, z);
    if (y <= 0 || r < 1e-4) continue;
    const was = Math.sqrt(Math.max(1e-6, 1 - y ** 3.2)),
      now = Math.sqrt(Math.max(0, 1 - y ** 14));
    const k = Math.min(1.04, (r / was) * now) / r;
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 1.26);
  p.needsUpdate = true;
  legs.geometry.computeVertexNormals();
  return big;
}
