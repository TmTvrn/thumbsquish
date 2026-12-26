/**
 * What things are made of. Painted textures projected from three sides (nothing is unwrapped), real relief from their height.
 *   matter({ layer: 'wood', tint: '#a86a45', size: 2 })         one material
 *   strata([{ to: 0.3, layer: 'ochre' }, { to: 1.2, layer: 'brick' }, { to: 9, layer: 'oxblood' }])     clays in bands: needs a `band` attribute (see sculpt.ts), the depth below the edge
 * `tint` is the average colour you will SEE (sRGB) before light: the picture is moved to it. Leave it out to keep the painted colour.
 */
// @ts-nocheck
import { Color, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { slotOf, MEAN, stack, type Layer } from './textures';
const {
  Fn,
  abs,
  attribute,
  clamp,
  cross,
  dFdx,
  dFdy,
  dot,
  faceDirection,
  float,
  mix,
  normalLocal,
  normalView,
  normalWorld,
  normalize,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  sign,
  smoothstep,
  texture,
  uv,
  varying,
  vec3,
  vec4,
} = TSL as any;

export interface Matter {
  layer: Layer;
  tint?: string | number;
  /** units one tile covers (default 3) */ size?: number;
  /** how deep the relief is: 1 is as painted, 0 smooth */ bump?: number;
  /** 0 glassy .. 1 dry (default 0.8) */ rough?: number;
  /** wet: a clear coat of water, 0..1 */ wet?: number;
  /** how strong the picture's own light and dark is (default 1) */ contrast?: number;
  /** 'world' (default): the picture stands still while the thing moves through it, right for ground. 'local': it is stuck to the thing, right for whatever moves. 'uv': along the geometry's own uv, for ropes and posts (v runs along the grain; `size` counts for both) */ by?:
    'world' | 'local' | 'uv' | /** its shape before it was bent: the geometry's `rest` */ 'rest';
  /** multiply by the geometry's `color` attribute */ vertexColors?: boolean;
  /** darker in the hollows of the relief (default 0.5) */ cavity?: number;
  /** light that comes through thin or glowing things */ glow?: string;
  glowPower?: number;
}
/** A tile's relief, as a part of its size. */ const DEEP = 0.012;
const lin = (c) => new Color(c),
  at = (l) => float(slotOf(l));
/** One look into the stack: linear colour and height. */
export const look = (p2, layer) => {
  const t = texture(stack, p2).depth(layer);
  return vec4(pow(t.rgb.max(0.0001), vec3(2.2)), t.a);
};
/** Three looks, weighed by which way the surface faces. p in units / size. */
export const tri = Fn(([p, n, layer]) => {
  const w = pow(abs(n), vec3(5)).toVar();
  w.divAssign(w.x.add(w.y).add(w.z));
  return look(p.zy, layer).mul(w.x).add(look(p.xz, layer).mul(w.y)).add(look(p.xy, layer).mul(w.z));
});
/** The view normal, tilted by a height in units. */
export const relief = Fn(([h, N0]) => {
  const px = dFdx(positionView),
    py = dFdy(positionView),
    N = N0,
    r1 = cross(py, N),
    r2 = cross(N, px),
    det = dot(px, r1).mul(faceDirection),
    g = sign(det).mul(r1.mul(dFdx(h)).add(r2.mul(dFdy(h))));
  return normalize(abs(det).mul(N).sub(g));
});
const tinted = (o) => {
  if (o.tint === undefined) return null;
  const m = MEAN[o.layer],
    t = lin(o.tint);
  return [m.map((v) => Math.max(0.004, v ** 2.2)), t];
};
const paint = (t, o) => {
  const q = tinted(o);
  let c = t.rgb;
  if (q) {
    const [m, k] = q;
    const r = c.add(0.03).div(vec3(...m.map((v) => v + 0.03)));
    c = mix(vec3(dot(r, vec3(0.333))), r, 0.6).mul(vec3(k.r, k.g, k.b));
  }
  if ((o.contrast ?? 1) !== 1) {
    const k = q ? q[1] : { r: MEAN[o.layer][0] ** 2.2, g: MEAN[o.layer][1] ** 2.2, b: MEAN[o.layer][2] ** 2.2 };
    c = mix(vec3(k.r, k.g, k.b), c, o.contrast);
  }
  return c;
};
const base = (o) => {
  const m = o.wet ? new MeshPhysicalNodeMaterial() : new MeshStandardNodeMaterial();
  m.metalness = 0;
  if (o.wet) {
    m.clearcoat = o.wet;
    m.clearcoatRoughness = 0.18;
  }
  return m;
};
const where = (o) =>
  o.by === 'rest'
    ? [varying(attribute('rest', 'vec3')), normalize(varying(attribute('rest', 'vec3')))]
    : o.by === 'local'
      ? [positionLocal, normalLocal]
      : [positionWorld, normalWorld];

export function matter(o: Matter) {
  const m = base(o),
    size = o.size ?? 3,
    [p, n] = where(o),
    t = (o.by === 'uv' ? look(uv().div(size), at(o.layer)) : tri(p.div(size), n, at(o.layer))).toVar();
  let c = paint(t, o);
  c = c.mul(mix(float(1), smoothstep(0.1, 0.6, t.a), o.cavity ?? 0.5));
  if (o.vertexColors) c = c.mul(attribute('color', 'vec3'));
  m.colorNode = c;
  m.roughnessNode = clamp(float(o.rough ?? 0.8).add(t.a.sub(0.5).mul(0.25)), 0.08, 1);
  if (o.bump ?? 1) m.normalNode = relief(t.a.mul((o.bump ?? 1) * size * DEEP), normalView);
  if (o.glow) {
    const g = lin(o.glow);
    m.emissiveNode = vec3(g.r, g.g, g.b).mul(o.glowPower ?? 1);
  }
  return m;
}
