/** What the sleeper is made of: him, so old that he has become stone. Slate and dusty violet-grey, cracked like a dry lake; and the light of the amber lamps on it. */
// @ts-nocheck
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  UnsignedByteType,
  Vector4,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { contact } from '../../materials/contact';
import { rgb } from '../../materials/living';
import { matter, relief } from '../../materials/matter';
import { dice, noise } from '../../sculpt';
const {
  abs,
  exp,
  float,
  mix,
  normalLocal,
  normalWorld,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  smoothstep,
  texture,
  uniform,
  vec3,
} = TSL as any;

/** A tile of cracks: 0 in the crack, 255 in the middle of a plate. */
let tile;
function cracks() {
  if (tile) return tile;
  const N = 512,
    C = 9,
    d = dice(12),
    pts = Array.from({ length: C * C }, () => [0.12 + 0.76 * d(), 0.12 + 0.76 * d()]),
    a = new Uint8Array(N * N),
    // a wobble that closes on itself at the tile's edge
    ring = (u, v, s) => noise(Math.cos(u) * 1.5 + s, Math.sin(u) * 1.5 + Math.cos(v) * 1.5, Math.sin(v) * 1.5 + s);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const u = (i / N) * 2 * Math.PI,
        v = (j / N) * 2 * Math.PI,
        x = (i / N) * C + 0.26 * ring(u * 3, v * 3, 1) + 0.13 * ring(u * 9, v * 9, 5),
        y = (j / N) * C + 0.26 * ring(u * 3, v * 3, 7) + 0.13 * ring(u * 9, v * 9, 3),
        ci = Math.floor(x),
        cj = Math.floor(y);
      let f1 = 9,
        f2 = 9;
      for (let q = -1; q <= 1; q++)
        for (let p = -1; p <= 1; p++) {
          const o = pts[((cj + q + C) % C) * C + ((ci + p + C) % C)],
            e = Math.hypot(ci + p + o[0] - x, cj + q + o[1] - y);
          if (e < f1) ((f2 = f1), (f1 = e));
          else if (e < f2) f2 = e;
        }
      a[j * N + i] = Math.min(255, (f2 - f1) * 420);
    }
  tile = new DataTexture(a, N, N, RedFormat, UnsignedByteType);
  tile.wrapS = tile.wrapT = RepeatWrapping;
  tile.magFilter = LinearFilter;
  tile.minFilter = LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}
/** Every lamp: where it is, and how bright (x, y, z, power). lamps.ts fills this in; the light it throws on stone is worked out here, without a real light. */
export const LAMPS = Array.from({ length: 9 }, () => new Vector4(0, -99, 0, 0));
const lamps = LAMPS.map((v) => uniform(v));
export const lampLight = () => {
  let sum = float(0);
  for (const l of lamps) {
    const to = l.xyz.sub(positionWorld),
      d = to.length();
    sum = sum.add(
      exp(d.mul(-0.75))
        .mul(
          normalWorld
            .dot(to.div(d.max(0.01)))
            .mul(0.6)
            .add(0.5)
            .clamp(0, 1),
        )
        .mul(l.w),
    );
  }
  return rgb('#ff9a48').mul(sum);
};
/** o: as matter(). crack: how deep, tile: units one tile of cracks covers, ember: how bright the light in the cracks is (a node), coat: what grows on it (colour in, colour out). */
export function stony(o = {}) {
  const m = matter({
      layer: 'shorestone',
      tint: '#7c8694',
      size: 3.4,
      by: 'local',
      bump: 1.7,
      rough: 0.82,
      cavity: 0.8,
      vertexColors: true,
      ...o,
    }),
    p = positionLocal.div(o.tile ?? 19),
    w = pow(abs(normalLocal), vec3(5)).toVar(),
    T = cracks(),
    sum = w.x.add(w.y).add(w.z),
    c = texture(T, p.zy).x.mul(w.x).add(texture(T, p.xz).x.mul(w.y)).add(texture(T, p.xy).x.mul(w.z)).div(sum).toVar(),
    deep = o.crack ?? 1,
    line = smoothstep(0.02, 0.17, c).oneMinus().mul(deep),
    // far off the cracks are only drawn, not dug: they would glitter
    dip = smoothstep(0.0, 0.4, c)
      .mul(0.06 * deep)
      .mul(smoothstep(0.012, 0.045, positionView.dFdx().length()).oneMinus());
  const isTerrace = !o.coat && (o.tile ?? 19) < 18,
    walkTop = smoothstep(0.42, 0.85, normalWorld.y),
    walkRim = smoothstep(0.26, 0.72, normalWorld.y).mul(smoothstep(0.12, 0.75, normalWorld.z)),
    crackAmt = isTerrace ? line.mul(float(1).sub(walkTop.mul(0.55))) : line;
  m.colorNode = m.colorNode
    .mul(float(1).sub(crackAmt.mul(0.82)))
    .mul(
      smoothstep(0.1, 0.24, c)
        .mul(smoothstep(0.24, 0.42, c).oneMinus())
        .mul(0.22 * deep)
        .add(0.94),
    )
    .mul(contact());
  if (isTerrace) m.colorNode = mix(m.colorNode, rgb('#ded0bc'), walkTop.mul(0.34));
  if (o.coat) m.colorNode = o.coat(m.colorNode);
  m.normalNode = relief(dip, m.normalNode);
  m.emissiveNode = m.colorNode.mul(lampLight()).mul(2.6);
  if (isTerrace)
    m.emissiveNode = m.emissiveNode.add(rgb('#d8ccb8').mul(walkTop.mul(0.12).add(walkRim.mul(0.15))));
  if (o.ember)
    m.emissiveNode = m.emissiveNode.add(
      rgb('#ff7a22')
        .mul(smoothstep(0.02, 0.17, c).oneMinus())
        .mul(o.ember),
    );
  return m;
}
