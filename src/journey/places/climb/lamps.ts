/** The amber lamps: the caps that throw him up, the pore, and small ones on stalks. After dark, whatever helps him glows, and lights the stone round it (clay.ts, LAMPS). */
// @ts-nocheck
import {
  AdditiveBlending,
  BufferAttribute,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { facing, rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
import { boulder, join, noise, strand } from '../../sculpt';
import { tone } from './giant';
import { BOUNCES, CAPS, PORE } from './level';
const { attribute, exp, float, length, mix, positionLocal, pow, smoothstep, uv } = TSL as any;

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
  m.emissiveNode = mix(rgb('#d45a12'), rgb('#ffda82'), pow(f, 2.0).mul(low))
    .mul(pow(f, 1.2).mul(heart).mul(1.18).add(0.18))
    .mul(vein)
    .add(rgb('#ffe49e').mul(bubbles).mul(heart.mul(0.65).add(0.35)))
    .add(
      rgb('#ffae52')
        .mul(pow(float(1).sub(f), 2.3))
        .mul(0.44),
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

/** One merged additive mesh of soft warm amber stone-bounce pools and dusk halos around every dome, bounce cushion, pore, and lantern cluster (+1 draw, < 0.2k tris). */
function warmPools(list, root, caps: boolean) {
  const quads = [];
  const addQuad = (
    w: number,
    h: number,
    pos: [number, number, number],
    col: [number, number, number],
    flat = false,
  ) => {
    const g = new PlaneGeometry(w, h);
    if (flat) g.rotateX(-Math.PI / 2);
    g.translate(...pos);
    const n = g.attributes.position.count,
      C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      C[i * 3] = col[0];
      C[i * 3 + 1] = col[1];
      C[i * 3 + 2] = col[2];
    }
    g.setAttribute('color', new BufferAttribute(C, 3));
    quads.push(g);
  };

  // only where the climb's own caps are: its lanterns also grow on the top of the sleeper
  if (caps) {
    for (const c of CAPS) {
      addQuad(4.4, 2.5, [c.u, c.on + 0.04, -0.12], [0.46, 0.21, 0.045], true);
      addQuad(3.9, 2.4, [c.u, c.y - 0.15, -0.48], [0.28, 0.13, 0.032], false);
    }
    // Warm bounce pools on the upper terrace beneath the bouncy amber cushions
    for (const b of BOUNCES) {
      addQuad(3.5, 2.1, [b.u, b.on + 0.04, -0.1], [0.38, 0.17, 0.038], true);
      addQuad(3.0, 2.0, [b.u, b.y - 0.14, -0.45], [0.23, 0.1, 0.025], false);
    }
    // Warm glow around the breathing pore
    addQuad(3.2, 2.0, [PORE.u, PORE.y + 0.04, -0.15], [0.32, 0.15, 0.035], true);
    addQuad(2.8, 2.0, [PORE.u, PORE.y + 0.45, -0.5], [0.2, 0.09, 0.024], false);
  }
  // Soft warm amber pools beneath and around the glowing stalk lanterns
  for (const [x, y, z, h] of list) {
    if (z > 2) continue; // skip foreground out-of-focus lens lantern
    addQuad(1.9 + h * 0.45, 1.5 + h * 0.35, [x, y + 0.04, z], [0.26, 0.12, 0.028], true);
    addQuad(1.8 + h * 0.55, 1.7 + h * 0.45, [x, y + h * 0.76, z - 0.14], [0.22, 0.1, 0.026], false);
  }

  const mat = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
  });
  const r = length(uv().sub(0.5).mul(2)),
    falloff = exp(r.mul(r).mul(-3.2)).mul(smoothstep(0.0, 1.0, r).oneMinus());
  mat.colorNode = attribute('color', 'vec3').mul(falloff);

  const m = new Mesh(join(quads), mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.renderOrder = 6;
  root.add(m);
}

/** Lanterns that grow: a few thin stalks, a clear ball on each. at: [x, y, z, how high, seed] */
export function lanterns(list, stem, root, caps = false) {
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
  warmPools(list, root, caps);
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
