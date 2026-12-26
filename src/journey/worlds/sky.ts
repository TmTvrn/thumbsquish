/** A painted sky (materials/textures/sky-*.webp), hung behind everything and fixed to the camera's direction, so that it never slides. */
// @ts-nocheck
import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { picture } from '../materials/textures';
import { softNoise } from '../materials/noise';
import { rgb } from '../materials/living';
const { cameraPosition, exp, float, fract, mix, positionWorld, sin, dot, smoothstep, texture, time, vec2, vec3 } =
  TSL as any;

export async function paintedSky(
  name,
  o: {
    /** the haze at the horizon, and how high it reaches (0.12) */ haze: string;
    high?: number;
    /** where the sun stands, seen from the camera: right, up; its colour */ sun?: [number, number];
    glow?: string;
    power?: number;
  },
) {
  const t = await picture(`sky-${name}`),
    m = new MeshBasicNodeMaterial(),
    d = positionWorld.sub(cameraPosition),
    x = d.x.div(d.z.negate()),
    y = d.y.div(d.z.negate()),
    at = vec2(x.mul(0.36).add(0.5).add(time.mul(0.0006)), y.mul(0.95).add(0.16).clamp(0.01, 0.99));
  let c = texture(t, at).rgb;
  const haze = rgb(o.haze);
  c = mix(
    c,
    haze,
    exp(
      y
        .max(0)
        .div(o.high ?? 0.12)
        .negate(),
    ).mul(0.85),
  );
  c = mix(c, haze, smoothstep(0, -0.05, y));
  if (o.sun) {
    const q = vec2(x.sub(o.sun[0]), y.sub(o.sun[1])).length();
    c = c.add(rgb(o.glow ?? '#ffd9a0').mul(exp(q.mul(-3.2)).mul(o.power ?? 0.5)));
  }
  const grain = fract(sin(dot(at.mul(911), vec2(12.99, 78.23))).mul(43758.5)).sub(0.5);
  m.colorNode = c.mul(grain.mul(0.025).add(1)).mul(
    softNoise(vec3(x.mul(4), y.mul(8), 1))
      .mul(0.03)
      .add(1),
  );
  m.fog = false;
  m.depthWrite = false;
  const mesh = new Mesh(new PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 50; // after everything solid: only what nothing covers is painted
  mesh.scale.set(260, 170, 1);
  mesh.userData.follow = 190;
  mesh.onBeforeRender = () => {};
  return mesh;
}
