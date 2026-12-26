/**
 * Comb as far as one can see: great tongues of it that hang from above and stand up from below, one behind the other, the evening shining through them.
 * The cells are not shapes but painted: six-sided, some shut, some open and full of light, some dark. lobes(root, [[x, y, z, half width, half height]])
 */
// @ts-nocheck
import {
  AdditiveBlending,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Group,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { softNoise } from '../materials/noise';
import { rgb } from '../materials/living';
import { bumps } from '../worlds/field';
const { abs, dot, float, floor, fract, max, mix, mod, positionGeometry, positionWorld, select, sin, smoothstep, vec2, vec3 } =
  TSL as any; // prettier-ignore

const SIZE = 1.9;
let M = null;
const cells = () => {
  if (M) return M;
  M = new MeshStandardNodeMaterial();
  const w = positionWorld,
    bent = vec2(softNoise(w.mul(0.45)), softNoise(w.mul(0.45).add(9))).mul(0.3),
    p = w.xy.add(bent).div(SIZE),
    s = vec2(1, 1.7320508),
    a = mod(p, s).sub(s.mul(0.5)),
    b = mod(p.sub(s.mul(0.5)), s).sub(s.mul(0.5)),
    g = select(dot(a, a).lessThan(dot(b, b)), a, b).toVar(),
    id = floor(p.sub(g).mul(2).add(0.5)),
    own = fract(sin(dot(id, vec2(127.1, 311.7)).add(floor(w.z.mul(0.1)))).mul(43758.5)).toVar(),
    // 0 in the middle of a cell .. 0.5 at its wall
    e = max(abs(g.x), dot(abs(g), s.mul(0.5))).toVar(),
    wall = smoothstep(0.33, 0.44, e),
    shut = smoothstep(0.62, 0.66, own),
    full = smoothstep(0.3, 0.34, own),
    // light pools at the foot of a cell
    low = smoothstep(0.35, -0.4, g.y),
    open = mix(rgb('#5e2c10'), mix(rgb('#b8641c'), rgb('#ffbe58'), low), full),
    // its walls are round: light on the side that looks up, dark on the other; nothing here is asked of the screen, whose steps one would see
    lean = smoothstep(0.3, 0.41, e).mul(smoothstep(0.5, 0.41, e)),
    side = g.y.div(e.max(0.05)).clamp(-1, 1),
    c = mix(mix(open, rgb('#d99a48').mul(e.mul(-0.5).add(1.08)), shut), rgb('#c98a42'), wall);
  M.colorNode = c.mul(0.68).mul(side.mul(lean).mul(-0.42).add(1));
  M.emissiveNode = open.mul(full).mul(float(1).sub(shut)).mul(float(1).sub(wall)).mul(low.mul(0.8).add(0.25)).mul(0.5).add(rgb('#8a4a14').mul(0.16)); // prettier-ignore
  M.roughness = 0.72;
  M.metalness = 0;
  return M;
};
const SHAPES = [];
const shape = (k: number) => {
  if (SHAPES[k]) return SHAPES[k];
  const g = new SphereGeometry(1, 44, 30),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      // a tongue: full above, narrower below, its edge never quite finished
      m = 1 + 0.16 * bumps(x * 1.9 + k * 7, y * 1.9, z) + 0.06 * bumps(x * 4, y * 4 + k, z * 2);
    p.setXYZ(i, x * m * (1 + 0.16 * y), y * m, z * m);
  }
  g.computeVertexNormals();
  return (SHAPES[k] = g);
};
export function lobes(root: Group, at: number[][]) {
  for (const [i, [x, y, z, w, h]] of at.entries()) {
    const m = new Mesh(shape(i % 3), cells());
    m.position.set(x, y, z);
    m.scale.set(w, h, 1.3 + w * 0.08);
    m.receiveShadow = false;
    root.add(m);
  }
}
/** The sun itself, low: a soft disc that stands still in the sky. dir: how far to the right and up of where the camera looks. */
export function sun(root: Group, stage, dir: [number, number], colour: string, power: number) {
  const m = new MeshBasicNodeMaterial(),
    r = positionGeometry.xy.length();
  m.transparent = true;
  m.blending = AdditiveBlending;
  m.depthWrite = false;
  m.fog = false;
  m.colorNode = rgb(colour).mul(
    smoothstep(0.24, 0.2, r)
      .mul(1.1)
      .add(smoothstep(1, 0.1, r).pow(2.6).mul(0.55))
      .mul(power),
  );
  const q = new Mesh(new PlaneGeometry(2, 2), m);
  q.scale.setScalar(42);
  q.renderOrder = 51;
  q.frustumCulled = false;
  root.add(q);
  return () => {
    const c = stage.camera.position;
    q.position.set(c.x + dir[0] * 180, c.y + dir[1] * 180, c.z - 180);
  };
}
