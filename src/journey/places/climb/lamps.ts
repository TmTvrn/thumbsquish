/** The amber lamps: the caps that throw him up, the pore, and small ones on stalks. After dark, whatever helps him glows, and lights the stone round it (clay.ts, LAMPS). */
// @ts-nocheck
import { Mesh, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { facing, rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
import { boulder, join, noise, strand } from '../../sculpt';
import { tone } from './giant';
const { float, mix, positionLocal, pow, smoothstep } = TSL as any;
/** Clear amber honey-jelly with a warm light low in the middle and fine suspended bubbles. high: how tall the thing is */
export function amber(high = 0.6, power = 1) {
  const m = new MeshPhysicalNodeMaterial(),
    f = facing(),
    y = positionLocal.y.div(high),
    low = float(1).sub(smoothstep(0.0, 1.1, y)),
    heart = float(1).sub(smoothstep(0.04, 1.22, y)),
    // suspended honey bubbles & fine golden flecks inside the translucent cap
    vein = softNoise(positionLocal.mul(4.0)).mul(0.22).add(0.88),
    b1 = smoothstep(0.24, 0.56, softNoise(positionLocal.mul(9.2).add(1.3))),
    b2 = smoothstep(0.32, 0.62, softNoise(positionLocal.mul(22.5).add(4.7))),
    bubbles = b1.mul(0.28).add(b2.mul(0.48));
  m.colorNode = mix(rgb('#783108'), rgb('#b86416'), y.clamp(0, 1)).mul(vein);
  m.roughness = 0.24;
  m.clearcoat = 0.9;
  m.clearcoatRoughness = 0.16;
  m.emissiveNode = mix(rgb('#c85210'), rgb('#ffd478'), pow(f, 2.2).mul(low))
    .mul(pow(f, 1.25).mul(heart).mul(1.05).add(0.14))
    .mul(vein)
    .add(rgb('#ffe299').mul(bubbles).mul(heart.mul(0.65).add(0.35)))
    .add(
      rgb('#ffaa4c')
        .mul(pow(float(1).sub(f), 2.4))
        .mul(0.38),
    )
    .mul(power);
  return m;
}
/** A cap: a dome whose foot is y 0. Its lower edge curls in. */
export function dome(r = 0.95, h = 0.58) {
  const g = boulder([r, h, r * 0.86], { seed: 31, rough: 0.03, scale: 0.9, detail: 26 }),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getY(i) < 0) P.setY(i, P.getY(i) * 0.16);
  g.computeVertexNormals();
  return g;
}
/** The short thick stalk under a cap, one unit high. */
export const stalk = () => {
  const g = strand(
    [
      [0, 0, 0],
      [0.02, 0.5, 0],
      [0, 1, 0],
    ],
    (t) => 0.3 - 0.1 * sin01(t) + 0.02 * noise(t * 9, 3),
    { sides: 14, step: 0.1, bark: 0.06, seed: 3 },
  );
  g.deleteAttribute('uv');
  return tone(g, (_x, y) => [0.68 + 0.42 * y, 0.52 + 0.3 * y, 0.44 + 0.2 * y]);
};
const sin01 = (t) => Math.sin(Math.PI * t);
/** Lanterns that grow: a few thin stalks, a clear ball on each. at: [x, y, z, how high, seed] */
export function lanterns(list, stem, root) {
  const stalks = [],
    balls = [];
  for (const [x, y, z, h, seed] of list) {
    const n = 3 + (seed % 3);
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 1.3 + 0.15 * Math.sin(seed * 7 + i),
        k = h * (0.62 + 0.38 * Math.abs(Math.sin(seed * 3 + i * 2))),
        tip = [x + Math.sin(a) * k * 0.72, y + k, z + 0.16 * h * Math.cos(i * 3 + seed)],
        g = strand(
          [[x, y - 0.12, z], [x + Math.sin(a) * k * 0.16, y + k * 0.45, z], tip],
          (t) => (0.045 + 0.025 * h) * (1.25 - 0.6 * t),
          {
            sides: 7,
            step: 0.12,
            bark: 0.05,
            seed: i,
          },
        );
      g.deleteAttribute('uv');
      stalks.push(tone(g, () => [0.75, 0.6, 0.55]));
      balls.push([tip, 0.13 * h ** 0.5 * (0.85 + 0.35 * Math.abs(Math.sin(i * 5 + seed)))]);
    }
  }
  const s = new Mesh(join(stalks), stem),
    b = new Mesh(
      join(balls.map(([p, r]) => boulder(r, { seed: 5, rough: 0.04, detail: 10 }).translate(...p))),
      glass(),
    );
  s.castShadow = true;
  root.add(s, b);
}
const glass = () => {
  const m = new MeshPhysicalNodeMaterial(),
    f = facing();
  m.colorNode = rgb('#a8581c');
  m.roughness = 0.2;
  m.clearcoat = 1;
  m.emissiveNode = mix(rgb('#ff7f22'), rgb('#ffcf80'), pow(f, 2.5)).mul(pow(f, 1.4).mul(0.95).add(0.16));
  return m;
};
