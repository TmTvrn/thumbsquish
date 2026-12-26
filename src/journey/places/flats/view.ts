/** The Salt Flats, seen: a floor of salt that dried in great plates, a finger of brine on it, and the sky and all that stands there a second time, upside down. */
// @ts-nocheck
import { Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
import { relief } from '../../materials/matter';
const { Fn, abs, cameraPosition, dot, float, floor, fract, fwidth, max, min, mix, normalView, normalize, positionWorld, pow, sin, smoothstep, vec2, vec3 } = TSL as any; // prettier-ignore

/** Where the brine lies. */
export const BRINE = -5.35;
const luck = (c) => fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))).mul(43758.5453));
/** How far it is to the nearest seam between two plates of salt. */
const seam = Fn(([p]) => {
  const n = floor(p).toVar(),
    f = fract(p).toVar(),
    a = float(8).toVar(),
    b = float(8).toVar();
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const g = vec2(i, j),
        r = g.add(luck(n.add(g)).mul(0.62).add(0.19)).sub(f),
        d = dot(r, r).toVar();
      b.assign(min(b, max(a, d)));
      a.assign(min(a, d));
    }
  return b.sqrt().sub(a.sqrt());
});
/** The floor. What is wet lets through what lies under it: the sky, which goes on down there (salt/skies.ts), and whatever `twice` has turned over. */
export function floorOf(lo: number, hi: number) {
  const m = new MeshStandardNodeMaterial({ transparent: true, metalness: 0 }),
    p = positionWorld.xz,
    bent = p.add(vec2(softNoise(vec3(p.mul(0.35), 1)), softNoise(vec3(p.mul(0.35), 7))).mul(0.5)),
    e = seam(bent.mul(vec2(0.21, 0.25))).toVar(),
    thin = fwidth(e).toVar(),
    // two rims with a groove between: they grew against each other
    rim = smoothstep(thin.add(0.12), 0.03, e).mul(smoothstep(0.5, 0.12, thin)).toVar(),
    split = smoothstep(0.03, 0.005, e).mul(smoothstep(0.05, 0.015, thin)),
    dry = softNoise(vec3(p.mul(vec2(0.045, 0.09)), 4)).add(softNoise(vec3(p.mul(0.21), 9)).mul(0.35)).toVar(),
    to = normalize(cameraPosition.sub(positionWorld)),
    steep = smoothstep(0.02, 0.32, to.y),
    wet = smoothstep(0.5, 0.15, dry).mul(rim.oneMinus()).toVar(),
    h = rim.mul(0.09).sub(split.mul(0.07)).add(softNoise(vec3(p.mul(2.2), 2)).mul(0.012).mul(wet.oneMinus()));
  m.colorNode = mix(rgb('#f6f1e8'), rgb('#8fb9bc'), wet).mul(split.mul(-0.35).add(1)).mul(softNoise(vec3(p.mul(0.6), 5)).mul(0.05).add(1)); // prettier-ignore
  m.opacityNode = mix(float(0.96), mix(float(0.06), float(0.42), steep), wet);
  m.roughnessNode = mix(float(0.8), float(0.22), wet);
  m.normalNode = relief(h, normalView);
  const q = new Mesh(new PlaneGeometry(hi - lo + 260, 190).rotateX(-Math.PI / 2), m);
  q.position.set((lo + hi) / 2, BRINE, -84);
  q.receiveShadow = true;
  q.renderOrder = 51; // after the sky, which it lets through
  return q;
}
/** The same once more, hanging under the brine. */
export function twice(g: Group) {
  const q = g.clone();
  q.scale.y *= -1;
  q.position.y = 2 * BRINE - g.position.y;
  return q;
}
