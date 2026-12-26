/**
 * Many small pieces of clay in one draw. Every piece has its own placement (a 3 x 4 matrix), colour and shape.
 * Chunks, crumbs, drops and puffs are all one ball, pushed about: that is how you would make them.
 */
// @ts-nocheck
import {
  DoubleSide,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  NodeMaterial,
} from 'three/webgpu';
import {
  Fn,
  abs,
  atan,
  attribute,
  cameraViewMatrix,
  clamp,
  cos,
  cross,
  dot,
  exp,
  float,
  length,
  min,
  mix,
  normalize,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  texture,
  transformNormalToView,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { detail } from '../../render/clay';
import { ClayLight, PAL, lin } from '../body/clay.js';

/** His own torn-off pieces: a fat pat of clay with a thumb's dent, sagging. shape: x how splatted, y how deep the dent, z its own number, w how far it has sagged; more: x where the dent is, up or down; y half of a shell: which side is there (0 all of it). */
const patted = Fn(([p, s, k]) => {
  const a = atan(p.y, p.x),
    n = s.z.mul(40),
    lobe = sin(a.mul(2).add(n))
      .mul(0.1)
      .add(sin(a.mul(3).add(n.mul(1.7))).mul(0.08))
      .add(sin(a.mul(5).add(n.mul(0.6))).mul(0.035)),
    rim = p.xy.length();
  // squeezed out over what it lies on: widest low down, a fat rounded lip, flat underneath
  const foot = smoothstep(-0.1, 0.75, p.z).oneMinus(),
    wide = mix(float(1), lobe.add(1.0).add(foot.mul(0.16)).add(s.w.mul(foot).mul(0.16)), s.x),
    up = p.z.max(0).pow(mix(1, 0.72, s.x)),
    top = p.z.greaterThan(0).select(up, p.z.mul(mix(float(1), float(0.22), s.x)));
  const chunk = sin(p.x.mul(2.9).add(n))
      .add(sin(p.y.mul(3.3).add(n.mul(1.3))))
      .add(sin(p.z.mul(4.1).add(n.mul(0.7))))
      .mul(0.035)
      .add(sin(p.x.mul(6.7).add(p.y.mul(5.9)).add(n)).mul(0.018)),
    q = vec3(p.xy.mul(wide), top).mul(chunk.add(1)).toVar();
  // the thumb: a deep oval, pressed in slantwise, and what it pushed up standing round it in a ridge
  const d = vec2(p.x.add(sin(n).mul(0.08)).mul(1.15), p.y.sub(k.x).mul(0.92)),
    r = d.length(),
    on = smoothstep(-0.05, 0.35, p.z).mul(s.y);
  q.z.subAssign(
    on.mul(
      exp(r.mul(r).mul(-6.5))
        .mul(0.78)
        .sub(exp(r.sub(0.62).pow(2).mul(-26)).mul(0.15)),
    ),
  );
  q.y.subAssign(s.w.mul(p.z.add(0.3).max(0)).mul(0.62).mul(s.x));
  q.x.assign(k.y.abs().greaterThan(0.5).select(q.x.mul(k.y).max(0.0).mul(k.y), q.x));
  return q;
});
/** Where each corner of a ball goes. shape: x how splatted (0 ball .. 1 pressed on, z being out of the surface), y how deep the thumb went in, z a number of its own, w how much it sags to one side. */
const pushed = Fn(([p, s]) => {
  const a = atan(p.y, p.x),
    lobe = sin(a.mul(3).add(s.z.mul(9)))
      .mul(0.13)
      .add(sin(a.mul(5).add(s.z.mul(23))).mul(0.07)),
    wob = sin(p.x.mul(3.1).add(s.z.mul(31)))
      .add(sin(p.y.mul(3.7).add(s.z.mul(17))))
      .add(sin(p.z.mul(4.3).add(s.z.mul(5))))
      .add(sin(p.x.mul(7.7).add(p.y.mul(5.9)).add(s.z.mul(50))).mul(0.6))
      .mul(0.05);
  const wide = mix(float(1), lobe.add(1.12), s.x),
    top = p.z.greaterThan(0).select(p.z, p.z.mul(mix(float(1), float(0.3), s.x))),
    q = vec3(p.xy.mul(wide), top).mul(wob.add(1)).toVar();
  const d = vec2(p.x, p.y.sub(0.12).mul(0.8)),
    r2 = dot(d, d),
    up = smoothstep(0, 0.5, p.z);
  q.z.subAssign(
    s.y.mul(up).mul(
      exp(r2.mul(-7))
        .mul(0.62)
        .sub(exp(r2.sub(0.42).mul(r2.sub(0.42)).mul(-16)).mul(0.13)),
    ),
  );
  q.y.subAssign(s.w.mul(p.z.add(0.4).max(0)).mul(0.6));
  return q;
});

export function createPieces(max_, { round = 1, rough = 0.72, bump = 0.4, cast = true, bare = false } = {}) {
  const ball = new IcosahedronGeometry(1, round),
    g = new InstancedBufferGeometry();
  g.setAttribute('position', ball.getAttribute('position'));
  g.setAttribute('normal', ball.getAttribute('normal'));
  const names = ['iR0', 'iR1', 'iR2', 'iCol', 'iShape'],
    A = names.map((n) => {
      const a = new InstancedBufferAttribute(new Float32Array(max_ * 4), 4);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    });
  g.instanceCount = 0;
  const mesh = new Mesh(g);
  if (!bare) {
    const m = new MeshStandardNodeMaterial(),
      vN = varyingProperty('vec3', 'vPieceN'),
      vP = varyingProperty('vec3', 'vPieceP'),
      vB = varyingProperty('vec3', 'vPieceB'),
      col = attribute('iCol', 'vec4');
    m.positionNode = Fn(() => {
      const p = positionGeometry,
        s = attribute('iShape', 'vec4'),
        t = normalize(
          cross(
            p,
            abs(p.y)
              .lessThan(0.9)
              .select(vec3(0, 1, 0), vec3(1, 0, 0)),
          ),
        ),
        b = cross(p, t),
        E = 0.09,
        rows = ['iR0', 'iR1', 'iR2'].map((n) => attribute(n, 'vec4')),
        put = (q) => vec3(dot(rows[0], vec4(q, 1)), dot(rows[1], vec4(q, 1)), dot(rows[2], vec4(q, 1)));
      const at = pushed(p, s).toVar(),
        w = put(at).toVar(),
        u = put(pushed(normalize(p.add(t.mul(E))), s)),
        v = put(pushed(normalize(p.add(b.mul(E))), s));
      vN.assign(normalize(cross(u.sub(w), v.sub(w)).add(1e-9)));
      vP.assign(at.add(s.z));
      vB.assign(p);
      return w;
    })();
    const tx = texture(detail(), vP.xy.mul(0.33)),
      slope = tx.xy.mul(2).sub(1),
      n = normalize(vN);
    m.normalNode = transformNormalToView(normalize(n.sub(vec3(slope.x, slope.y, slope.x.negate()).mul(bump))));
    let c = col.xyz.mul(tx.z.sub(0.5).mul(0.6).add(1)).mul(tx.w.sub(0.5).mul(0.16).add(1));
    m.colorNode = vec4(c, 1);
    m.roughnessNode = clamp(float(rough).sub(col.w.mul(0.55)), 0.12, 1);
    m.side = DoubleSide;
    mesh.material = m;
  }
  mesh.frustumCulled = false;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  let n_ = 0;
  return {
    mesh,
    begin() {
      n_ = 0;
    },
    /** A piece at p with axes X, Y, Z (already scaled: long axes make long pieces). */
    add(p, X, Y, Z, colour, gloss = 0, splat = 0, dent = 0, own = 0, sag = 0) {
      if (n_ >= max_) return;
      const o = n_++ * 4;
      for (let r = 0; r < 3; r++) {
        const a = A[r].array;
        a[o] = X[r];
        a[o + 1] = Y[r];
        a[o + 2] = Z[r];
        a[o + 3] = p[r];
      }
      A[3].array.set([colour[0], colour[1], colour[2], gloss], o);
      A[4].array.set([splat, dent, own, sag], o);
    },
    end() {
      g.instanceCount = n_;
      mesh.visible = n_ > 0;
      for (const a of A) a.needsUpdate = true;
    },
  };
}
/** His chunks: one draw. add(p, X, Y, Z, china, half, splat, dent, own, sag, dentAt). */
export function createPats(max_) {
  const P = createPieces(max_, { round: 9, bare: true }),
    at = positionGeometry,
    s = attribute('iShape', 'vec4'),
    col = attribute('iCol', 'vec4'),
    k = vec4(col.w, col.y, 0, 0),
    m = new NodeMaterial();
  m.lights = true;
  m.side = DoubleSide;
  const vN = varyingProperty('vec3', 'vPatN'),
    vP = varyingProperty('vec3', 'vPatP'),
    vB = varyingProperty('vec3', 'vPatB'),
    vO = varyingProperty('vec4', 'vPatO');
  m.positionNode = Fn(() => {
    const p = at,
      t = normalize(
        cross(
          p,
          abs(p.y)
            .lessThan(0.9)
            .select(vec3(0, 1, 0), vec3(1, 0, 0)),
        ),
      ),
      b = cross(p, t),
      E = 0.06,
      rows = ['iR0', 'iR1', 'iR2'].map((n) => attribute(n, 'vec4')),
      put = (q) => vec3(dot(rows[0], vec4(q, 1)), dot(rows[1], vec4(q, 1)), dot(rows[2], vec4(q, 1)));
    const q = patted(p, s, k).toVar(),
      w = put(q).toVar(),
      u = put(patted(normalize(p.add(t.mul(E))), s, k)),
      v = put(patted(normalize(p.add(b.mul(E))), s, k));
    vN.assign(normalize(cross(u.sub(w), v.sub(w)).add(1e-9)));
    vP.assign(vec3(p.x, p.y, q.z));
    vB.assign(p);
    const d = vec2(p.x.mul(1.15), p.y.sub(col.w).mul(0.92)),
      hole = exp(dot(d, d).mul(-7))
        .mul(s.y)
        .mul(smoothstep(-0.05, 0.35, p.z)),
      foot = smoothstep(0.0, 0.5, q.z).oneMinus().mul(s.x); // where light has a hard time getting in: down the dent, and under the lip
    vO.assign(vec4(hole, foot, col.x, s.z));
    return w;
  })();
  const tx = texture(detail(), vP.xy.mul(0.42).add(vO.w)),
    sx = texture(detail(), vP.yz.mul(0.42).add(vO.w)),
    n = normalize(vN).toVar(),
    side = smoothstep(0.35, 0.75, abs(normalize(vB).z)).oneMinus(),
    slope = mix(tx.xy, sx.xy, side).mul(2).sub(1),
    relief = mix(tx.z, sx.z, side).mul(2).sub(1),
    mott = mix(tx.w, sx.w, side).mul(2).sub(1);
  const L = lin(PAL.lime),
    Q = lin(PAL.purple),
    B = normalize(vB),
    o = vO.w.mul(40),
    gl = vO.z.toVar();
  // his speckles run right through him: patches of three sizes, no two chunks alike, their edges a little torn
  const spot = (i, r) => {
    const a = o.mul(1.7).add(i * 2.399),
      z = float(0.86 - i * 0.17).add(sin(o.add(i * 3.1)).mul(0.12));
    return length(
      B.sub(
        normalize(
          vec3(cos(a).mul(z.mul(z).oneMinus().max(0.05).sqrt()), sin(a).mul(z.mul(z).oneMinus().max(0.05).sqrt()), z),
        ),
      ).mul(vec3(1, sin(o.add(i)).mul(0.25).add(1.1), 1)),
    ).sub(r);
  };
  const d = [0.2, 0.13, 0.17, 0.11, 0.15, 0.1]
      .map((r, i) => spot(i, r))
      .reduce((a, b) => min(a, b))
      .add(relief.mul(0.025))
      .toVar(),
    inlay = smoothstep(-0.012, 0.012, d).oneMinus().toVar(),
    seam = exp(d.div(0.028).pow2().negate());
  const dd = vec2(vB.x.mul(1.15), vB.y.sub(col.w)),
    print = sin(
      dd
        .length()
        .mul(46)
        .add(sin(vB.x.mul(6)).mul(1.4))
        .add(sin(vB.y.mul(5).add(o)).mul(1.2)),
    ).mul(smoothstep(0.35, 0.8, vO.x)); // the lines of the thumb, down in the dent
  const hollow = clamp(
    vO.x
      .mul(0.45)
      .add(smoothstep(-0.9, 0.1, relief).oneMinus().mul(0.5))
      .add(seam.mul(0.55)),
    0,
    1,
  ).mul(gl.oneMinus());
  let alb = mix(L, Q, inlay).mul(mott.mul(0.07).add(1)).mul(print.mul(0.05).add(1));
  alb = mix(alb, pow(alb.max(1e-4), vec3(1.28)).mul(0.66), hollow);
  alb = mix(alb, vec3(0.8, 0.82, 0.8), gl.mul(0.97));
  const S = {};
  S.Ng = n;
  S.N = normalize(n.sub(vec3(slope.x, slope.y, slope.x.negate()).mul(gl.mul(0.9).oneMinus()).mul(0.85))).toVar();
  S.alb = clamp(alb, 0, 1).toVar();
  S.rough = clamp(float(0.7).add(mott.mul(0.09)).add(hollow.mul(0.1)), 0.24, 0.92).mul(gl.mul(0.8).oneMinus());
  S.thin = float(0.12);
  S.sss = mix(vec3(0.5, 0.42, 0.12), vec3(0.42, 0.18, 0.4), inlay);
  S.dyn = vO.x.mul(0.62).oneMinus().mul(vO.y.mul(0.6).oneMinus()).toVar();
  S.ao = S.dyn.mul(relief.mul(0.1).add(0.9)).toVar();
  S.maw = float(0);
  S.gl = gl;
  S.eye = float(0);
  m.normalNode = normalize(cameraViewMatrix.transformDirection(n));
  m.colorNode = vec4(S.alb, 1);
  m.setupLightingModel = () => new ClayLight(S);
  P.mesh.material = m;
  return {
    mesh: P.mesh,
    begin: P.begin,
    end: P.end,
    add(p, X, Y, Z, china = 0, half = 0, splat = 0, dent = 0, own = 0, sag = 0, dentAt = 0.1) {
      P.add(p, X, Y, Z, [china, half, 0], dentAt, splat, dent, own, sag);
    },
  };
}
export const LIME = [0.5, 0.68, 0.006];
const norm = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Axes for a ball of size r pulled long along d by e^k, its volume kept. */
export const along = (d, r, k) => {
  const Y = norm(d),
    X = norm(cr(Y, Math.abs(Y[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])),
    Z = cr(X, Y),
    a = r * Math.exp(k),
    b = r * Math.exp(-k / 2);
  return [X.map((v) => v * b), Y.map((v) => v * a), Z.map((v) => v * b)];
};
