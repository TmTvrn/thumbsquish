/**
 * Cave exit alcove polish (u = 5.7..6.9): replaces the flat dead-end feel with a recessed
 * sculpted clay arch opening out to the cool dusk twilight of the sleeper, with a worn curved
 * clay threshold and soft twilight spill. Strictly right of u = 5.4; ~1.5k tris, 4 draws.
 */
// @ts-nocheck
import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  TorusGeometry,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { fbm, join } from '../../sculpt';
import { damp1 } from './small';

const { exp, float, length, mix, normalWorld, positionWorld, pow, smoothstep, uv, vec2, vec3, vec4 } = TSL as any;

const lin = (h: string) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};

/** Hand-pressed clay deformation for an arch or threshold mesh. */
function sculptClay(g: any, amp: number, seed: number) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const n = fbm(x * 2.1 + seed, y * 2.1 + seed * 1.7, z * 2.1, 2);
    pos.setXYZ(i, x + n * amp, y + n * amp * 0.8, z + n * amp);
  }
  g.computeVertexNormals();
  return g;
}

export function exitAlcove(root: Group) {
  const g = new Group();
  root.add(g);

  const AX = 6.52,
    AY = -0.82,
    AZ = -1.32;

  // ---- 1. Sculpted wet clay arch surround (2 overlapping organic clay ribs planted solidly into the floor)
  const outerArch = sculptClay(new TorusGeometry(0.98, 0.24, 9, 18, Math.PI * 1.18), 0.055, 13);
  outerArch.rotateZ(-0.09);
  const innerArch = sculptClay(new TorusGeometry(0.8, 0.16, 8, 16, Math.PI * 1.14), 0.04, 29);
  innerArch.rotateZ(-0.07);

  const archGeo = join([
    [outerArch, [AX, AY, AZ + 0.14]],
    [innerArch, [AX + 0.06, AY + 0.02, AZ - 0.18]],
  ]);
  const archMat = damp1('oxblood', '#58252b', { wet: 0.85, rough: 0.34, bump: 1.2 });
  // Cool dusk twilight rim spill catching the inner face of the clay arch
  const toOpen = vec3(AX + 0.1, AY + 0.35, AZ - 0.45).sub(positionWorld);
  const rimDist = exp(length(toOpen).mul(-0.9));
  const rimFace = smoothstep(-0.2, 0.75, normalWorld.x.negate().mul(0.55).add(normalWorld.z.negate().mul(0.45)).add(0.35));
  archMat.emissiveNode = archMat.emissiveNode.add(lin('#7aa8f0').mul(rimDist.mul(rimFace).mul(0.7)));

  const archMesh = new Mesh(archGeo, archMat);
  archMesh.receiveShadow = true;
  archMesh.castShadow = false;
  archMesh.frustumCulled = false;
  g.add(archMesh);

  // ---- 2. Worn curved clay threshold leading into the dusk opening (cleanly above floor, zero z-fighting)
  const stepGeo = new BoxGeometry(1.5, 0.12, 1.35, 10, 2, 6);
  {
    const pos = stepGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const r = Math.hypot(x / 0.8, z / 0.75);
      if (r > 1) {
        x /= r;
        z /= r;
      }
      const dish = Math.max(0, 1 - r * r) * 0.025;
      const n = fbm(x * 2.4 + 41, y * 3, z * 2.4, 2) * 0.018;
      pos.setXYZ(i, x, y - dish + n, z);
    }
    stepGeo.computeVertexNormals();
  }
  const threshMat = damp1('ochre', '#b48248', { wet: 0.72, rough: 0.38 });
  const spill = exp(pow(positionWorld.x.sub(AX).div(0.9), 2).negate())
    .mul(smoothstep(0.25, -1.35, positionWorld.z));
  threshMat.emissiveNode = threshMat.emissiveNode.add(lin('#78a6eb').mul(spill.mul(0.48)));

  const thresh = new Mesh(stepGeo, threshMat);
  thresh.position.set(AX - 0.2, -1.01, -0.78);
  thresh.receiveShadow = true;
  thresh.castShadow = false;
  thresh.frustumCulled = false;
  g.add(thresh);

  // ---- 3. Recessed dusk-twilight sky opening deep inside the arch (1 draw)
  const skyMat = new MeshBasicNodeMaterial();
  skyMat.fog = false;
  const u = uv(),
    rad = length(u.sub(vec2(0.5, 0.44)).mul(vec2(1.15, 1.0))),
    vign = smoothstep(0.54, 0.14, rad),
    skyCol = mix(lin('#162148'), lin('#5a86cc'), smoothstep(0.9, 0.25, u.y)),
    horizonGlow = lin('#a8c9f8').mul(exp(pow(length(u.sub(vec2(0.52, 0.36))).div(0.28), 2).negate()).mul(0.7));
  skyMat.colorNode = skyCol.add(horizonGlow).mul(vign.mul(0.9).add(0.1));

  const sky = new Mesh(new CircleGeometry(0.84, 20), skyMat);
  sky.position.set(AX + 0.05, AY + 0.34, AZ - 0.42);
  sky.scale.set(1.04, 0.96, 1);
  sky.frustumCulled = false;
  g.add(sky);

  // ---- 4. Soft cool twilight air-spill drifting forward from the arch (1 draw)
  const mistMat = new MeshBasicNodeMaterial();
  mistMat.transparent = true;
  mistMat.depthWrite = false;
  mistMat.blending = AdditiveBlending;
  const mu = uv(),
    md = length(mu.sub(vec2(0.5, 0.42)).mul(vec2(1.0, 1.15)));
  mistMat.fragmentNode = vec4(lin('#7aa8f0'), smoothstep(0.52, 0.05, md).mul(0.18));

  const mist = new Mesh(new PlaneGeometry(2.1, 1.65), mistMat);
  mist.position.set(AX - 0.15, AY + 0.3, AZ + 0.32);
  mist.renderOrder = 3;
  mist.frustumCulled = false;
  g.add(mist);
}
