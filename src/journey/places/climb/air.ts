/** The evening round the sleeper: its sky with a moon, mist at its feet, the breath that comes out of the pore. */
// @ts-nocheck
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';
import { attribute, length, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
/** L10's sky, on the grid of the canyon's */
export const NIGHT = {
  up: 0.26,
  grid: [
    '26304e 222d4c 1d2847 192342 16203c 141d37 131b34',
    '313855 2a3353 222d4c 1c2747 182340 151f3a 141d37',
    '44455f 383d5a 2b3351 222c4b 1c2745 18233f 16203b',
    '63566a 4e4a63 393d58 2a3350 222c4a 1d2745 1a2340',
    '8d6c70 6d5b69 4d4a61 383d58 2b3452 242d4b 202846',
    'b98474 91706f 665867 494860 373d58 2d3551 28304c',
    'd0977a a67d72 78636b 555064 414460 353b57 2f3652',
    '5c5668 545368 4a4c64 41455e 3a405b 353b57 323852',
  ],
  lit: '#b57f78',
  shade: '#39405c',
  warm: '#ff9f70',
  sun: [0.9, 0.5, 0.05],
  sunColor: '#8791a8',
};
const PUFFS = 9;
const ARCH_MIST = [
  [-6.4, 0.45, -0.95, 3.6, 0.65, 0.55],
  [-3.8, 0.5, -1.15, 3.2, 0.7, 0.48],
];
export function mist(root, at) {
  const banks = [...at, ...ARCH_MIST],
    n = banks.length + PUFFS,
    a = new InstancedBufferAttribute(new Float32Array(n * 2), 2),
    g = new PlaneGeometry(2, 2),
    m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  a.setUsage(DynamicDrawUsage);
  g.setAttribute('how', a);
  const how = attribute('how', 'vec2'),
    q = uv().sub(0.5).mul(2),
    rag = softNoise(vec3(q.mul(2), how.y))
      .mul(0.42)
      .add(softNoise(vec3(q.mul(4.6), how.y.add(4))).mul(0.16));
  m.opacityNode = smoothstep(0.05, 1, length(q).add(rag)).oneMinus().mul(how.x);
  m.colorNode = mix(rgb('#66708c'), rgb('#c9aaa6'), q.y.sub(q.x).mul(0.4).add(0.4).add(rag).clamp(0, 1));
  const it = new InstancedMesh(g, m, n),
    M = new Matrix4();
  it.frustumCulled = false;
  it.renderOrder = 15;
  root.add(it);
  /** puffs: [x, y, size, how thick] each, on the beat */
  return (t, puffs) => {
    banks.forEach(([x, y, z, w, h, k], i) => {
      M.makeScale(w, h, 1);
      M.setPosition(x + 1.6 * Math.sin(t * 0.07 + i * 2.1), y, z);
      it.setMatrixAt(i, M);
      a.setXY(i, k * (0.85 + 0.15 * Math.sin(t * 0.11 + i)), i * 3.7 + t * 0.03);
    });
    for (let i = 0; i < PUFFS; i++) {
      const [x, y, r, k] = puffs[i] ?? [0, 0, 0, 0];
      M.makeScale(r, r, 1);
      M.setPosition(x, y, -0.75);
      it.setMatrixAt(banks.length + i, M);
      a.setXY(banks.length + i, k, i * 2.3);
    }
    it.instanceMatrix.needsUpdate = a.needsUpdate = true;
  };
}
