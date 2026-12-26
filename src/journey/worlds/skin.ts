/**
 * What a country is covered with: two painted pictures, one running into the other where the relief lets it (attribute `skin`, field.ts), in the colours the sculptor laid on.
 */
// @ts-nocheck
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { relief } from '../materials/matter';
import { tri } from '../materials/three-sides';
import { MEAN, slotOf, type Layer } from '../materials/textures';
import { rgb } from '../materials/living';
const { attribute, clamp, dot, float, mix, normalGeometry, normalView, normalWorldGeometry, positionGeometry, positionView, positionWorld, pow, smoothstep, varying, vec3 } = TSL as any; // prettier-ignore

export interface Cover {
  layer: Layer;
  size: number;
  rough: number;
  bump?: number;
  /** how much of the picture's own colours comes through, 0..1 (0.4), and its light and dark (1) */ own?: number;
  contrast?: number;
}
export function skin(
  a: Cover,
  b: Cover,
  o: {
    /** moves with the thing instead of lying in the world */ local?: boolean;
    /** a thin wet or waxy coat, 0..1 */ coat?: number;
    /** soft light round the edge, as on wool or frost */ fuzz?: { color: string; power: number };
    /** light that comes up from inside the clay */ lit?: { color: string; power: number };
    /** layered rock: the colours of its bands, one on the other and again from the beginning (Touch.band). Sharp however coarse the net is */ bands?: number[][];
    then?: (c, h, w) => any;
    /** where in the picture a point lies, if not where it lies in the world: a node, looked at from the front */ at?: any;
    /** bends the picture: the point it is looked up at, from the point that lies there */ warp?: (p) => any;
  } = {},
) {
  const m = o.coat ? new MeshPhysicalNodeMaterial() : new MeshStandardNodeMaterial(),
    p = o.at ?? (o.local ? positionGeometry : positionWorld),
    n = o.at ? vec3(0, 0, 1) : o.local ? normalGeometry : normalWorldGeometry,
    s = varying(attribute('skin', 'vec4')),
    one = (q: Cover) => {
      const t = tri((o.warp ? o.warp(p) : p).div(q.size), n, float(slotOf(q.layer))).toVar(),
        mean = MEAN[q.layer],
        r = t.rgb.add(0.03).div(vec3(...mean.map((v) => v + 0.03)));
      return { h: t.a, c: mix(vec3(1), mix(vec3(dot(r, vec3(0.333))), r, q.own ?? 0.4), q.contrast ?? 1) };
    },
    A = one(a),
    B = one(b),
    w = smoothstep(0.36, 0.64, s.w.add(B.h.sub(A.h).mul(0.55))).toVar(),
    h = mix(A.h, B.h, w).toVar();
  let own = s.rgb;
  if (o.bands) {
    const q = varying(attribute('band', 'vec3')),
      n = o.bands.length,
      // the seams crumble a little, as the clay does
      at = q.x.add(h.sub(0.5).mul(0.16)).mod(n).toVar(),
      soft = float(0.035);
    let r = vec3(...o.bands[0]);
    for (let i = 1; i <= n; i++) r = mix(r, vec3(...o.bands[i % n]), smoothstep(soft.negate(), soft, at.sub(i)));
    const d = at.sub(at.add(0.5).floor()).abs();
    r = r.mul(smoothstep(0, 0.07, d).mul(0.4).add(0.6));
    own = mix(r.mul(q.z), s.rgb, q.y);
  }
  let c = own.mul(mix(A.c, B.c, w)).mul(mix(float(0.62), float(1.06), smoothstep(0.15, 0.7, h)));
  if (o.then) c = o.then(c, h, w);
  m.metalness = 0;
  m.colorNode = c;
  m.roughnessNode = clamp(mix(float(a.rough), float(b.rough), w).add(h.sub(0.5).mul(0.25)), 0.08, 1);
  m.normalNode = relief(
    mix(A.h.mul((a.bump ?? 1) * a.size * 0.014), B.h.mul((b.bump ?? 1) * b.size * 0.014), w),
    normalView,
  );
  const f = clamp(dot(normalView, positionView.negate().normalize()), 0, 1);
  let e = null;
  if (o.fuzz)
    e = rgb(o.fuzz.color)
      .mul(s.rgb.add(0.15))
      .mul(pow(float(1).sub(f), 2.4))
      .mul(o.fuzz.power);
  if (o.lit) {
    const l = rgb(o.lit.color)
      .mul(pow(f, 1.4).mul(0.7).add(0.3))
      .mul(smoothstep(0.2, 0.8, h).mul(0.8).add(0.35))
      .mul(o.lit.power);
    e = e ? e.add(l) : l;
  }
  if (e) m.emissiveNode = e;
  if (o.coat) {
    m.clearcoat = o.coat;
    m.clearcoatRoughness = 0.25;
  }
  return m;
}
