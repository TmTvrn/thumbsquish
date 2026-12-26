/**
 * Salt the wind has cut (look-1/L6): long scoops that sweep across a wall and meet in soft crests, and in them, as fine as pages, the layers it was laid down in.
 * The scoops are in the shape (`cut`), the pages in the clay (`carvedClay`): both follow the same line, `flow`, which the paint hands over in `o.mix`.
 */
// @ts-nocheck
import { BufferAttribute, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { relief } from '../materials/matter';
import { tri } from '../materials/three-sides';
import { MEAN, slotOf } from '../materials/textures';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
import { bumps, step } from '../worlds/field';
import { lay, over } from '../worlds/shapes';
import { BEAT } from './clays';
const { attribute, clamp, dot, float, floor, fract, fwidth, mix, normalView, normalWorld, positionView, positionWorld, positionGeometry, normalGeometry, pow, sin, smoothstep, varying, vec3 } = TSL as any; // prettier-ignore

export interface Cut {
  /** how many scoops lie over each other in one unit of height, of length, toward us */ up: number;
  run: number;
  deep: number;
  /** how far their lines wander */ bend: number;
  /** how deep they are */ much: number;
  seed: number;
}
/** Which layer a point lies in: whole numbers are crests. */
export const flowOf = (k: Cut) => (x, y, z) =>
  y * k.up +
  x * k.run -
  z * k.deep +
  k.bend * bumps(x * 0.075 + k.seed, y * 0.11, z * 0.1) +
  0.3 * k.bend * bumps(x * 0.21, y * 0.24 + k.seed, z * 0.24);
/** 0 in the middle of a scoop, 1 on the crest between two. */
export const scoop = (s) => {
  const c = 1 - Math.abs(Math.pow(s - Math.floor(s), 0.72) * 2 - 1),
    a = 1 - (Math.sqrt(c * c + 0.12) - 0.346) * 1.4; // the crest is as round as a thumb leaves it
  return a * a;
};
export const cut = (k: Cut) => {
  const flow = flowOf(k);
  return (x, y, z) => {
    const h = scoop(flow(x, y, z)),
      // some of it the wind has left alone
      vary = 0.55 + 0.45 * bumps(x * 0.13 + 7, y * 0.17 + k.seed, z * 0.2);
    return k.much * vary * (h - 0.42) + 0.2 * k.much * bumps(x * 0.2, y * 0.24, z * 0.26 + k.seed);
  };
};
/** Pale on its crests, its shade in the scoops, white where it lies flat to the sky. */
export function paintCut(k: Cut, { crest, scoop: low, shade, top }) {
  const flow = flowOf(k);
  return (x, y, z, nx, ny, nz, o) => {
    const s = flow(x, y, z),
      h = scoop(s);
    const a = s - Math.floor(s);
    lay(o, low, crest, step(0.02, 0.75, h + 0.25 * bumps(x * 0.35, y * 0.5, z)));
    // under each crest it is cold
    over(o, shade, Math.min(0.85, 0.5 * step(0.1, -0.75, ny) + 0.75 * step(0.3, 0.72, a) * step(1, 0.78, a)));
    over(o, top, step(0.35, 0.85, ny));
    o.mix = s;
  };
}
/** The same for a shape that was not made by a field: it gets its colours, and shade in what hangs over. */
export function dressCut(g, paint) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    C = new Float32Array(P.count * 4),
    o = { r: 1, g: 1, b: 1, mix: 0 };
  for (let i = 0; i < P.count; i++) {
    paint(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), o);
    const d = 0.75 + 0.25 * Math.min(1, 1 + N.getY(i));
    C.set([o.r * d, o.g * d, o.b * d, o.mix], 4 * i);
  }
  g.setAttribute('skin', new BufferAttribute(C, 4));
  for (const k of ['uv', 'band', 'color', 'rest']) g.deleteAttribute(k);
  return g;
}
const LUMA = vec3(0.333);
/**
 * pages: layers in one scoop; line: how dark they are; frost: what lies on top, and how much; dust: grains of it blown into the scoops (old crust); gloss: smooth as if somebody had rubbed it;
 * leaf: how far the pages stand out; pit: how deep its own grain is;
 * layer: the painted picture its grain is from; far: for what stands far off (no grains, no glints).
 */
export function carvedClay({
  pages = 9,
  line = 0.16,
  frost = '#fbf6f0',
  dust = 0,
  gloss = 0,
  layer = 'salt',
  grain = 0.3,
  size = 0.8,
  far = false,
  local = false,
  cold = '#a9c9cb',
  rim = 0.07,
  bump = 1,
  leaf = 0.6,
  pit = 1,
  /** frost that lies along the upper side of every layer: how much */ ledge = 0,
} = {}) {
  const m = gloss ? new MeshPhysicalNodeMaterial() : new MeshStandardNodeMaterial(),
    p = local ? positionGeometry : positionWorld,
    n = local ? normalGeometry : normalWorld,
    q = varying(attribute('skin', 'vec4')),
    s = q.w,
    // pages of all thicknesses: noise along the line of the layers, and hardly any across it
    f1 = s.mul(pages),
    thin = smoothstep(1.1, 0.25, fwidth(f1)),
    f2 = s.mul(pages * 3.1),
    hair = smoothstep(1, 0.2, fwidth(f2)),
    a = softNoise(vec3(p.x.mul(0.28), f1, p.z.mul(0.28)))
      .mul(thin)
      .toVar(),
    b = softNoise(vec3(p.x.mul(0.55).add(9), f2, p.z.mul(0.55)))
      .mul(hair)
      .toVar(),
    soft = softNoise(p.mul(vec3(0.5, 0.8, 0.5))),
    side = smoothstep(0.75, 0.35, normalWorld.y).toVar(); // on top there are no layers to be seen
  let c = q.rgb.mul(
      a
        .mul(line)
        .add(b.mul(line * 0.7))
        .mul(side)
        .add(soft.mul(0.06))
        .add(1),
    ),
    h = a.mul(0.05).add(b.mul(0.018)).mul(side).mul(leaf),
    rough = float(gloss ? 0.42 : 0.7);
  if (!far) {
    const t = tri(p.div(size), n, float(slotOf(layer))).toVar(),
      mean = MEAN[layer],
      r = dot(t.rgb.add(0.03).div(vec3(...mean.map((v) => v + 0.03))), LUMA),
      top = smoothstep(0.45, 0.85, normalWorld.y.add(t.a.sub(0.5).mul(0.5)).add(soft.mul(0.12))).toVar();
    c = c.mul(mix(float(1), r, grain));
    if (dust) {
      // blown into what lies low, and along the pages
      const d = smoothstep(
        0.66,
        0.92,
        t.a
          .mul(0.7)
          .add(soft.mul(0.34))
          .add(softNoise(p.mul(2.7)).mul(0.14))
          .add(normalWorld.y.mul(0.35))
          .add(0.12),
      ).mul(dust);
      c = mix(c, rgb(frost).mul(0.8), d);
    }
    if (ledge) {
      // it is laid by the line of the layers and not by the net, or it would have teeth
      const e = fract(s.add(soft.mul(0.035)).add(t.a.sub(0.5).mul(0.05))).toVar(),
        aa = fwidth(s).mul(1.2).clamp(0.002, 0.2),
        lies = smoothstep(0, aa.add(0.025), e)
          .mul(smoothstep(soft.mul(0.1).add(0.2), 0.05, e))
          .mul(smoothstep(-0.35, 0.3, softNoise(p.mul(vec3(0.33, 0.6, 0.33)).add(5))));
      c = mix(c, rgb(frost).mul(mix(float(0.9), r, 0.3)), lies.mul(side).mul(ledge));
    }
    c = mix(c, rgb(frost).mul(mix(float(1), r, 0.34)), top.mul(0.9));
    h = h.add(t.a.mul(mix(float(0.004 * pit), float(0.026), top)).mul(size));
    rough = rough.add(top.mul(0.12));
    // here and there, for one drawing, a grain of it looks into the light
    const at = floor(p.mul(26)),
      luck = fract(sin(dot(at, vec3(12.99, 78.23, 37.7)).add(floor(BEAT.div(4)).mul(0.731))).mul(43758.5)),
      near = smoothstep(30, 12, positionView.z.negate());
    m.emissiveNode = rgb(frost)
      .mul(smoothstep(0.9965, 0.999, luck))
      .mul(top.mul(0.8).add(0.2))
      .mul(near)
      .mul(0.8);
  }
  m.metalness = 0;
  m.colorNode = c;
  m.roughnessNode = clamp(rough, 0.05, 1);
  m.normalNode = relief(h.mul(bump), normalView);
  // light goes a little way into salt: what turns away from us is never black, and cold
  const f = clamp(dot(normalView, positionView.negate().normalize()), 0, 1),
    e = mix(rgb(cold), q.rgb, 0.4)
      .mul(pow(float(1).sub(f), 2.2).add(0.12))
      .mul(rim);
  m.emissiveNode = m.emissiveNode ? m.emissiveNode.add(e) : e;
  if (gloss) {
    m.clearcoat = gloss;
    m.clearcoatRoughness = 0.22;
  }
  return m;
}
/** drop(x): how much lower it all lies there. Dunes far off, one behind the other: [z, height, how high they swing, how long they are, seed]. Their backs are long and soft, and down their faces run the same scoops. */
export function dunes(rows: number[][], { face = 0.85, folds = 0.62, base = -9, drop = null } = {}) {
  const line = (x, len, seed) => {
      const t = x / len;
      return 0.62 * Math.sin(t * 6.283 + seed) + 0.38 * Math.sin(t * 2.7 * 6.283 + seed * 2.3) * (0.6 + 0.4 * Math.sin(t * 1.3 + seed)); // prettier-ignore
    },
    at = (x, y, z) => {
      let d = 99,
        s = 0;
      // the whole land goes down with the way
      if (drop) y -= drop(x);
      for (const [z0, h, swing, len, seed] of rows) {
        const wind = z0 + 2.4 * line(x + 11, len * 1.3, seed + 2),
          dz = z - wind,
          top = h + swing * line(x, len, seed),
          // steep from the crest down, then it runs out
          fall = dz > 0 ? (top - base) * (1 - Math.exp((-dz * face) / Math.max(2, (top - base) * 0.62))) : -dz * 0.7,
          k = x * 0.21 + dz * 0.34 + seed + 0.7 * bumps(x * 0.07, z * 0.1, seed),
          deep = folds * step(0, 3.5, dz),
          e = (y - (top - fall) + 0.5 * deep * Math.cos(k * 6.283)) * 0.62;
        if (e < d) {
          d = e;
          s = dz > 0 ? k : y * 0.5;
        }
      }
      return [d, s];
    };
  return { field: (x, y, z) => at(x, y, z)[0], flow: (x, y, z) => at(x, y, z)[1] };
}
