/**
 * The sky of the felt country: blue, with heaped clouds the sun has warmed. The picture (textures/sky-felt.webp) holds no colours but numbers: how much light a cloud gets, how thick it is, thin wisps.
 * So every place has its own hour (Air). It hangs behind everything and goes with the camera.
 */
// @ts-nocheck
import { LinearFilter, Mesh, MeshBasicNodeMaterial, NoColorSpace, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../materials/living';
import { picture } from '../materials/textures';
const { cameraPosition, dot, exp, float, fract, mix, positionWorld, sin, smoothstep, texture, time, vec2 } = TSL as any;

export interface Air {
  /** straight up, and just over the haze */ up: string;
  low: string;
  haze: string;
  /** how high the haze reaches (0.08) */ high?: number;
  /** a cloud where the sun is on it, and where it is not */ lit: string;
  shade: string;
  /** how much of the clouds there is, 0..1 */ clouds?: number;
  /** which part of the round one sees, 0..1; how fast they go */ from?: number;
  drift?: number;
  /** where the sun stands, seen from the camera: right, up; its glow */ sun: [number, number];
  glow: string;
  power: number;
}
let loaded = null;
export async function sky(o: Air) {
  const t = (loaded ??= await picture('sky-felt'));
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  const m = new MeshBasicNodeMaterial(),
    d = positionWorld.sub(cameraPosition),
    x = d.x.div(d.z.negate()),
    y = d.y.div(d.z.negate()).toVar(),
    q = texture(
      t,
      vec2(
        x
          .mul(1.02)
          .add(o.from ?? 0)
          .add(time.mul(o.drift ?? 0.0007)),
        y.mul(2.15).add(0.17).clamp(0.01, 0.99),
      ),
    ).toVar(),
    haze = rgb(o.haze);
  let c = mix(rgb(o.low), rgb(o.up), smoothstep(0, 0.3, y));
  c = mix(c, rgb(o.lit), q.b.mul(0.4));
  c = mix(c, mix(rgb(o.shade), rgb(o.lit), smoothstep(0.12, 0.85, q.r)), q.g.mul(o.clouds ?? 1).mul(0.95));
  c = mix(
    c,
    haze,
    exp(
      y
        .max(0)
        .div(o.high ?? 0.08)
        .negate(),
    ),
  );
  const far = vec2(x.sub(o.sun[0]), y.sub(o.sun[1])).length();
  c = c.add(rgb(o.glow).mul(exp(far.mul(-4.5)).mul(o.power)));
  const grain = fract(sin(dot(vec2(x, y).mul(911), vec2(12.99, 78.23))).mul(43758.5)).sub(0.5);
  m.colorNode = c.mul(grain.mul(0.02).add(float(1)));
  m.fog = false;
  m.depthWrite = false;
  const mesh = new Mesh(new PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 50; // after everything solid: only what nothing covers is painted
  mesh.scale.set(260, 170, 1);
  return mesh;
}
