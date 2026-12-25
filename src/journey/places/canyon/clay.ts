/**
 * The canyon's clays. Like strata() in ../matter.ts, but every clay lies ON the next one: a rounded edge that hangs over a little, a dark crevice under it, pits and grit, worn paler tops.
 * All of them are one long list, so that ground, ledges and rock can be one mesh: each keeps its own stretch of `band` (see AT).
 */
// @ts-nocheck
import { Color, DoubleSide, MeshStandardNodeMaterial, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { craters } from './shapes';
import { LAYERS, MEAN, stack, type Layer } from '../../materials/textures';
import { softNoise } from '../../materials/noise';
const {
  Fn,
  abs,
  attribute,
  clamp,
  cross,
  dFdx,
  dFdy,
  dot,
  exp,
  float,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  normalView,
  normalWorld,
  normalize,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  sin,
  smoothstep,
  texture,
  uniform,
  varying,
  vec3,
  vec4,
} = TSL as any;
/** Where on `band` each thing's own clays begin. */
export const AT = { ground: 0, ledge: 20, rock: 40, hill: 60, peak: 80 };
/** How far hanging things bob just now, when something heavy puts its foot down far away. */
export const THUD = uniform(0);
/** Who stands on it: [x, y of his feet, how wide, how near the ground 0..1], him and his mass. The clay goes dark right under them. */
export const WHO = [new Vector4(0, -99, 1, 0), new Vector4(0, -99, 1, 0)];
const who = WHO.map((v) => uniform(v));
export const contact = () => {
  let k = float(1);
  for (const w of who) {
    const p = positionWorld,
      x = p.x.sub(w.x).sub(0.05).div(w.z),
      z = p.z.div(w.z.mul(0.85)),
      near = smoothstep(0.1, 0.4, abs(p.y.sub(w.y))).oneMinus(),
      d = x.mul(x).add(z.mul(z));
    k = k.mul(
      float(1).sub(
        exp(d.mul(-1.5))
          .mul(0.5)
          .add(exp(d.mul(-5)).mul(0.3))
          .mul(w.w)
          .mul(near),
      ),
    );
  }
  return k;
};
export interface Clay {
  /** ends at this band */ to: number;
  layer: Layer;
  tint: string;
  size?: number;
  rough?: number;
  bump?: number;
  /** how much of the picture's light and dark */ grain?: number;
}
/** As in ../matter.ts, but a touch softer: clay that thumbs went over, no sand. */
const tri = Fn(([p, n, layer, soft]) => {
  const w = pow(abs(n), vec3(5)).toVar();
  w.divAssign(w.x.add(w.y).add(w.z));
  const l = (q) => {
    const t = texture(stack, q).depth(layer).bias(soft);
    return vec4(pow(t.rgb.max(0.0001), vec3(2.2)), t.a);
  };
  return l(p.zy).mul(w.x).add(l(p.xz).mul(w.y)).add(l(p.xy).mul(w.z));
});
const hash3 = (c) =>
  fract(
    sin(
      vec3(dot(c, vec3(127.1, 311.7, 74.7)), dot(c, vec3(269.5, 183.3, 246.1)), dot(c, vec3(113.5, 271.9, 124.6))),
    ).mul(43758.5453),
  );
/** Little holes, one or none in each cell of a jittered grid: depth 0..1. */
const pits = (p, f, r, many) => {
  const q = p.mul(f),
    c = floor(q),
    h = hash3(c),
    d = fract(q)
      .sub(h.sub(0.5).mul(0.5).add(0.5))
      .mul(vec3(0.75, 1.15, 1))
      .length(),
    k = h.x.mul(h.z).mul(0.8).add(0.2).mul(r);
  return smoothstep(k, k.mul(0.35), d).mul(h.y.lessThan(many).select(1, 0));
};

/** Short strokes, as of a dry brush or a finger: -1..1. */
const strokes = (p) =>
  softNoise(vec3(p.x.mul(14).add(p.y.mul(9)), p.y.mul(29).sub(p.x.mul(13)), p.z.mul(21).add(p.y.mul(5)))).toVar();
/** The view normal, tilted by a height in units that can be asked for anywhere: high(place). Looks a small step along the surface instead of at the next pixel, so it stays clean close up (the idea is CAVE's `bumpy`). `more`: a slow extra height, by the next pixel. */
const tilt = (p, high, more) =>
  Fn(() => {
    const N = normalView,
      X = dFdx(positionView),
      Y = dFdy(positionView),
      px = dFdx(p),
      py = dFdy(p),
      lx = length(px).max(1e-6).toVar(),
      ly = length(py).max(1e-6).toVar(),
      s = max(0.007, max(lx, ly).mul(0.8)).toVar(),
      h0 = high(p).toVar(),
      hx = high(p.add(px.div(lx).mul(s)))
        .sub(h0)
        .div(s)
        .add(dFdx(more).div(lx)),
      hy = high(p.add(py.div(ly).mul(s)))
        .sub(h0)
        .div(s)
        .add(dFdy(more).div(ly)),
      tx = normalize(X).toVar(),
      ty = normalize(Y).toVar(),
      r1 = cross(ty, N),
      r2 = cross(N, tx),
      det = dot(tx, r1);
    return normalize(N.mul(abs(det)).sub(r1.mul(hx).add(r2.mul(hy)).mul(det.sign())));
  })();

export function clays(
  list: Clay[],
  o: {
    pits?: number;
    seam?: number;
    far?: boolean;
    top?: string;
    /** the shadow under him, where another place keeps its own (materials/contact.ts) */ under?: () => any;
  } = {},
) {
  const m = new MeshStandardNodeMaterial(),
    p = positionWorld,
    n = normalWorld,
    S = o.seam ?? 1,
    big = o.far ? 5 : 1;
  m.metalness = 0;
  if (!o.far) {
    m.shadowSide = DoubleSide;
    const a = attribute('band', 'float');
    m.positionNode = positionLocal.add(
      vec3(
        0,
        a
          .greaterThan(AT.ledge - 5)
          .and(a.lessThan(AT.rock - 5))
          .select(THUD, 0),
        0,
      ),
    );
  }
  const pre = tri(p.div(2.3 * big), n, float(LAYERS.indexOf('ochre')), 2).toVar(),
    dent = softNoise(p.mul(3.1 / big)).toVar(),
    fine = softNoise(p.mul(vec3(8.3, 10.5, 8.3)).div(big)).toVar(),
    band = varying(attribute('band', 'float')),
    b = band
      .add(dent.mul(0.05 * big ** 0.6))
      .add(fine.mul(0.012 * big))
      .toVar();
  const pick = (f) => {
      let v = float(f(list[list.length - 1]));
      for (let i = list.length - 2; i >= 0; i--) v = b.lessThan(list[i].to).select(float(f(list[i])), v);
      return v.toVar();
    },
    rgb = (f) => {
      let v = vec3(...f(list[list.length - 1]));
      for (let i = list.length - 2; i >= 0; i--) v = b.lessThan(list[i].to).select(vec3(...f(list[i])), v);
      return v.toVar();
    };
  let up = float(9),
    low = float(9);
  for (let i = 0; i < list.length - 1; i++) {
    const d = b.sub(list[i].to);
    up = min(up, max(d.negate(), 0).add(d.greaterThan(0).select(9, 0)));
    low = min(low, max(d, 0).add(d.lessThan(0).select(9, 0)));
  }
  const steep = max(
    0.5,
    b.dFdx().abs().add(b.dFdy().abs()).div(p.dFdx().length().add(p.dFdy().length()).max(1e-5)).mul(1.4),
  )
    .min(6)
    .toVar();
  up = up.div(steep).toVar();
  low = low.div(steep).toVar(); // how far to the edge below me, and to the one above me
  const t = tri(
      p.div(pick((s) => s.size ?? 3)),
      n,
      pick((s) => LAYERS.indexOf(s.layer)),
      0,
    ).toVar(),
    wide = o.far ? null : tri(p.div(11).add(0.37), n, float(LAYERS.indexOf('brick')), 1).toVar(),
    mean = rgb((s) => MEAN[s.layer].map((v) => Math.max(0.004, v ** 2.2))),
    r = t.rgb.add(0.03).div(mean.add(0.03));
  let want;
  if (o.far) {
    let v = vec3(...new Color(list[0].tint).toArray());
    for (let i = 1; i < list.length; i++)
      v = mix(
        v,
        vec3(...new Color(list[i].tint).toArray()),
        smoothstep(list[i - 1].to - 0.07, list[i - 1].to + 0.07, b),
      );
    want = v;
  } else want = rgb((s) => new Color(s.tint).toArray()); // far off the clays run into each other
  let c = mix(
    vec3(1),
    mix(vec3(dot(r, vec3(0.333))), r, 0.55),
    pick((s) => s.grain ?? 1),
  ).mul(want);
  if (wide) c = c.mul(wide.a.sub(0.5).mul(1.1).add(1).clamp(0.7, 1.35));
  // the tops are paler and worn: a peach skin over the ochre, brick showing through here and there
  if (o.top) {
    const T = new Color(o.top),
      flat = smoothstep(0.72, 0.98, n.y)
        .mul(b.add(1).mod(20).lessThan(1.55).select(1, 0))
        .mul(b.lessThan(AT.rock).select(1, 0))
        .toVar(),
      worn = smoothstep(
        0.0,
        0.42,
        softNoise(p.mul(vec3(0.7, 1, 2.1)))
          .add(fine.mul(0.25))
          .add(t.a.sub(0.5).mul(0.9)),
      );
    c = mix(
      c,
      mix(vec3(T.r, T.g, T.b), vec3(T.r * 0.72, T.g * 0.42, T.b * 0.4), worn.mul(0.75)).mul(
        mix(float(1), t.a.add(0.5), 0.6),
      ),
      flat.mul(0.85),
    );
  }
  // pits: round ones and torn nicks at four sizes, soft-edged, never black
  const holes = (q) =>
      max(
        pits(q, 2.6, 0.13, 0.5),
        max(
          pits(q.mul(vec3(1, 3.2, 1)).add(q.zxy.mul(vec3(0.6, 1.1, 0.3))), 2.3, 0.17, 0.6).mul(0.8),
          max(pits(q, 6.3, 0.24, 0.6).mul(0.65), pits(q, 17, 0.32, 0.55).mul(0.22)),
        ),
      ),
    hole = o.pits ? holes(p).toVar() : float(0),
    stroke = o.far ? fine : strokes(p),
    crumb = o.far ? float(0.5) : fract(sin(dot(floor(p.mul(41)), vec3(12.7, 78.2, 37.7))).mul(43758.5)).toVar();
  const crease = exp(low.div(0.028 * big * S).negate())
      .add(exp(up.div(0.01 * big * S).negate()))
      .clamp(0, 1)
      .mul(o.far ? 0 : 0.88),
    shade = exp(low.div(0.16 * big * S).negate()).mul(o.far ? 0.3 : 0.55),
    lip = exp(
      up
        .sub(0.05 * big)
        .div(0.045 * big)
        .pow(2)
        .negate(),
    ).mul(0.16);
  // far off, moss is only a dull green line along a seam, here and there
  if (o.far) {
    const g = new Color('#5f6f62'),
      at2 = (y, w) => exp(b.sub(y).div(w).pow(2).negate()),
      where = softNoise(vec3(p.x.mul(0.21), p.y.mul(0.3), p.z.mul(0.3))),
      k = max(
        at2(AT.hill + 0.22, 0.2).mul(smoothstep(0.02, 0.22, where)),
        at2(AT.hill + 1.1, 0.13).mul(smoothstep(0.02, 0.2, where.negate())),
      )
        .mul(fine.mul(0.9).add(0.95))
        .clamp(0, 1);
    c = mix(c, vec3(g.r, g.g, g.b), k.mul(0.72));
  }
  c = c
    .mul(mix(float(1), smoothstep(0.12, 0.58, t.a), 0.6))
    .mul(float(1).sub(crease))
    .mul(float(1).sub(shade))
    .mul(lip.add(1))
    .mul(dent.mul(0.05).add(1).add(stroke.mul(0.11)).add(crumb.sub(0.5).mul(0.13)))
    .mul(float(1).sub(hole.mul(0.42)))
    .mul(attribute('color', 'vec3'));
  if (!o.far) {
    // a face turned to him instead of the sun stays in the deep part of its colour: that is what gives the clay its weight
    c = c.mul(mix(float(1.12), float(0.76), smoothstep(0.45, 0.95, n.z))).mul((o.under ?? contact)());
    // the rock's round holes: dark inside with a crisp, crumbled rim, a little light on the lower one
    for (const [x, y, z, r] of o.under ? [] : craters) {
      const v = p
          .sub(vec3(x, y, z))
          .mul(vec3(1, 1, 0.4))
          .div(r),
        d = v.length().add(dent.mul(0.12)).add(fine.mul(0.1));
      c = c
        .mul(mix(float(0.1), float(1), smoothstep(0.62, 0.86, d.add(v.y.min(0).mul(0.2)))))
        .mul(exp(d.sub(0.95).div(0.12).pow(2).negate()).mul(v.y.lessThan(0).select(0.35, -0.2)).add(1));
    }
  }
  m.colorNode = c; // dry all over; only where an edge turns to the sun do the smoothed ridges catch it, in small broken glints
  const edge = smoothstep(0.3, 0.6, n.y)
      .mul(smoothstep(0.86, 0.99, n.y).oneMinus())
      .mul(smoothstep(0.35, 0.7, n.x.mul(-0.72).add(n.y.mul(0.6)).add(n.z.mul(0.38)))),
    glint = o.far ? float(0) : edge.mul(smoothstep(0.12, 0.5, stroke.add(t.a.sub(0.5).mul(0.8))));
  m.roughnessNode = clamp(
    pick((s) => s.rough ?? 0.7)
      .add(0.22)
      .add(t.a.sub(0.5).mul(-0.15))
      .sub(glint.mul(0.42)),
    0.36,
    1,
  );
  const round = o.far
    ? float(0)
    : exp(up.div(0.06 * big * S).negate())
        .mul(-0.05 * big * S)
        .sub(exp(low.div(0.25 * big * S).negate()).mul(0.05 * big * S)); // the edge of the upper clay curls down to the one below
  const calm = float(1).sub(
    exp(
      min(up, low)
        .div(0.05 * big)
        .negate(),
    ),
  ); // two clays' pictures do not meet at the same height: smooth it at the seam
  const layer = pick((s) => LAYERS.indexOf(s.layer)),
    w0 = pow(abs(n), vec3(5)).toVar(),
    w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar();
  const size = o.far ? 7 : 1.55,
    look = (q, k) => texture(stack, q).depth(layer).bias(k).a,
    tex = (q) =>
      look(q.zy.div(size), 0.5)
        .mul(w.x)
        .add(look(q.xz.div(size), 0.5).mul(w.y))
        .add(look(q.xy.div(size), 0.5).mul(w.z)),
    amp = o.far ? 0.1 : 0.03;
  const high = (q) => {
    const h = tex(q).mul(calm).mul(amp);
    return o.far ? h : h.add(strokes(q).mul(0.0024)).add(holes(q).mul(-0.017));
  };
  m.normalNode = tilt(p, high, round.add(dent.mul(0.008 * big)));
  return m;
}
