// The clay: one vertex deformer (lip warp, poke, boil, then skinning) and one light model, in TSL, so the same source runs
// on WebGPU and on WebGL2. From the acting test; the light now comes from the room (LIGHT in render/stage.ts), and glaze can creep up him.
import { Color, NodeMaterial, LightingModel, Vector3, Vector4 } from 'three/webgpu';
import {
  Fn,
  vec2,
  vec3,
  vec4,
  dFdx,
  dFdy,
  sign,
  floor,
  fract,
  float,
  int,
  attribute,
  uniform,
  uniformArray,
  texture,
  varyingProperty,
  positionWorld,
  cameraPosition,
  cameraViewMatrix,
  If,
  mix,
  smoothstep,
  clamp,
  max,
  min,
  dot,
  cross,
  normalize,
  length,
  sin,
  abs,
  exp,
  pow,
  fwidth,
  step,
  atan,
  reflect,
  select,
} from 'three/tsl';
const TILE = 2.6; // model units one repeat of the clay detail covers
import { MR, MW, MX, EYES, ARMS, TAIL, TONGUE, SPINE } from './skeleton.js';
import { ring, limbs, lobeS, frame, RN, LIMBN, LOBES, MID } from './big-body.js';
import { bones, lips, spheres, limbS, LIPN, LIP0, LIP1, SPHERES } from './rig.js';

const vecs = (n) => Array.from({ length: n }, () => new Vector4());
// Everything the vertices read lives in one buffer: phones allow only a dozen separate ones.
const PARTS = [],
  BUF = { n: 0 };
const slot = (n, init) => {
  const o = BUF.n;
  BUF.n += n;
  PARTS.push([o, n, init]);
  return {
    o,
    n,
    element: (i) => ALL.element(typeof i === 'number' ? int(o + i) : i.add(o)),
    at: (i) => ALL.array[o + i],
  };
};
let ALL;
export const U = {
  bones: slot(bones.length / 4),
  lips: slot(LIPN * 2),
  spheres: slot(SPHERES),
  ring: slot(RN),
  hang: slot(LIMBN * 2),
  lobe: slot(LOBES * 2),
  bulk: slot(3), // the big body (hero/body/big-body.js)
  limb: slot(11),
  eyeB: slot(3), // each limb's stretch along and across; how far each cup's rim is forced open
  eyeC: slot(3),
  eyeF: slot(3),
  eyeU: slot(3),
  eyeL: slot(3), // centre and cos(opening), forward and pupil size, upper and lower lid normals
  tail: uniform(new Vector4(0, 0, 1, 1)),
  wet: uniform(0),
  flat: uniform(0),
  fist: uniform(new Vector3(1, 1, 0)), // how tightly each hand is closed
  contact: uniform(new Vector4(0, 0, 1, 1)), // where he sits: x, z, radius, how firmly
  pokeAt: uniform(new Vector3()),
  pokeN: uniform(new Vector3(0, 0, 1)),
  poke: uniform(0),
  glaze: uniform(0), // how far Finial's glaze has climbed
  near: uniform(1), // 1 close up, 0 when he is a hundred pixels tall: then grooves and grain ease off and the broad planes carry him
  redo: uniform(0), // how often the small prints have been reworked
  boil: uniform(new Vector4(0, 0, 0, 0)), // three phases and an amplitude
  key: uniform(new Vector3(-0.44, 0.56, 0.7).normalize()),
  rim: uniform(new Vector3(0.62, 0.45, -0.7).normalize()),
  fill: uniform(new Vector3(0.8, 0.15, 0.6).normalize()),
  keyC: uniform(new Vector3(1, 0.972, 0.93)),
  keyI: uniform(1.2),
  fillI: uniform(0.24),
  rimI: uniform(1.1),
  rimC: uniform(new Vector3(1, 0.86, 0.7)),
  ambI: uniform(1),
  ambC: uniform(new Vector3(1, 1, 1)),
  detail: uniform(1),
  dirt: uniform(0), // how much of the ground he has rolled up, 0..1
  dirtC: uniform(new Color('#8a3d22')), // and what ground that was
  dust: uniform(0), // fine dry dust, on whatever faces up
  scratch: uniform(0), // thin sparse drag scratches, 0..1
  rub: uniform(0.65), // places rubbed smooth by sliding and handling, 0..1
  focus: uniform(20),
  dof: uniform(0),
};
export function upload(eyeInfo, cosOpen, pupil, ball) {
  const put = (src, s) => {
    for (let i = 0; i < s.n; i++) s.at(i).fromArray(src, i * 4);
  };
  put(bones, U.bones);
  put(lips, U.lips);
  put(spheres, U.spheres);
  put(limbS, U.limb);
  put(ring, U.ring);
  put(limbs, U.hang);
  put(lobeS, U.lobe);
  put(frame, U.bulk);
  ball.forEach((b, i) => {
    U.eyeB.at(i).x = (b - 1) * 0.9;
  });
  eyeInfo.forEach((e, i) => {
    U.eyeC.at(i).set(...e.c, cosOpen[i]);
    U.eyeF.at(i).set(...e.f, pupil[i]);
    U.eyeU.at(i).set(...e.u, 0);
    U.eyeL.at(i).set(...e.l, 0);
  });
}

const slotOf = (a) => slot(a.length, a);
const LIMBS = [
  { root: [0, 0, 0], dir: [0, 1, 0] },
  ...ARMS,
  TAIL,
  ...EYES.map((e) => ({ root: e.root, dir: e.chain.dir })),
  ...EYES.map((e) => ({ root: e.ball, dir: e.up })),
  TONGUE,
];
const LROOT = slotOf(LIMBS.map((l) => new Vector4(...l.root, 0))),
  LDIR = slotOf(LIMBS.map((l) => new Vector4(...l.dir, 0))),
  aLimb = attribute('limb', 'uvec4');
/** Where a point of skin would lie if he were partly stretched (never bent): the presses are laid on here, so they are drawn out with him, but never smear. */
const layout = Fn(([p]) => {
  const S0 = pow(U.limb.element(int(0)).max(0.01), vec4(0.4)),
    k = aLimb.x.toInt(),
    S = pow(U.limb.element(k).max(0.01), vec4(0.4)),
    C = LROOT.element(k).xyz,
    A = LDIR.element(k).xyz,
    v = p.sub(C),
    s0 = vec3(S0.y, S0.x, S0.y);
  return mix(
    p.mul(s0),
    C.mul(s0)
      .add(v.mul(S.y))
      .add(A.mul(dot(v, A).mul(S.x.sub(S.y)))),
    float(aLimb.y).div(255),
  );
});
const CUP_C = slotOf(EYES.map((e) => new Vector4(...e.c, e.R)));
const REST_C = slotOf(EYES.map((e) => new Vector4(...e.ball, e.rb))),
  REST_F = slotOf(EYES.map((e) => new Vector4(...e.face, 0)));
ALL = uniformArray(vecs(BUF.n), 'vec4');
for (const [o, n, init] of PARTS) if (init) for (let i = 0; i < n; i++) ALL.array[o + i].copy(init[i]);
// ---------------------------------------------------------------- vertex: rest pose -> set
const aIds = attribute('ids', 'uvec4'),
  aData = attribute('data', 'vec4'),
  aPos = attribute('position', 'vec3'),
  aNor = attribute('normal', 'vec3');
/** The lip curves at u: a quadratic B-spline over the stations (soft enough to difference for normals). */
const lipAt = Fn(([x, row]) => {
  const i = x.round(),
    f = x.sub(i),
    a = i.toInt().mul(2).add(row);
  const g = (k) => U.lips.element(a.add(k * 2));
  return g(-1)
    .mul(float(0.5).sub(f).pow2().mul(0.5))
    .add(g(0).mul(float(0.75).sub(f.mul(f))))
    .add(g(1).mul(float(0.5).add(f).pow2().mul(0.5)));
});
const warp = Fn(([p, face]) => {
  const q = p.toVar();
  If(aIds.x.equal(2), () => {
    // a pupil grows or shrinks by sliding the ball's skin along it, glint and all
    const e = aIds.w.toInt(),
      F = REST_F.element(e),
      C = REST_C.element(e),
      v = p.sub(C.xyz),
      l = length(v),
      along = dot(v, F.xyz),
      s = U.eyeF.element(e).w,
      side = v.sub(F.xyz.mul(along)),
      k = length(side).max(1e-4),
      a = atan(k, along),
      b = a.mul(mix(s, 1, smoothstep(0.5, 1.5, a)));
    q.assign(
      C.xyz.add(
        F.xyz
          .mul(b.cos())
          .add(side.div(k).mul(sin(b)))
          .mul(l),
      ),
    );
  });
  If(aIds.x.equal(1), () => {
    // a swollen eyeball forces the rim of its cup open, like a sock over a ball
    const e = aIds.w.toInt(),
      F = REST_F.element(e).xyz,
      C = CUP_C.element(e),
      v = p.sub(C.xyz),
      z = dot(v, F),
      f = U.eyeB.element(e).x.mul(smoothstep(-0.6, 0.62, z.div(C.w)));
    q.assign(C.xyz.add(F.mul(z.mul(f.mul(0.25).add(1)))).add(v.sub(F.mul(z)).mul(f.add(1))));
  });
  If(face.greaterThan(0.001), () => {
    const az = atan(p.x, p.z),
      u = az.mul(MR).sub(MX).div(MW),
      x = clamp(
        u
          .sub(LIP0)
          .div(LIP1 - LIP0)
          .mul(LIPN - 1),
        1,
        LIPN - 2,
      ).toVar();
    const A = lipAt(x, int(0)).toVar(),
      B = lipAt(x, int(1)).toVar(),
      v = p.y;
    const k = smoothstep(A.y, max(A.x, A.y.add(0.1)), v);
    const fall = face
      .mul(smoothstep(3.02, A.x.add(0.1), v))
      .mul(smoothstep(1.7, 0.12, A.y.sub(v)))
      .mul(smoothstep(1.95, 1.22, abs(u)))
      .mul(smoothstep(0.0, 0.35, p.z));
    const dy = mix(A.w, A.z, k).mul(fall),
      dz = mix(B.z, B.y, k).mul(fall),
      da = B.x.mul(fall).div(MR);
    const r = vec2(p.x, p.z).length(),
      a2 = az.add(da),
      r2 = r.add(dz);
    q.assign(vec3(sin(a2).mul(r2), v.add(dy), a2.cos().mul(r2)));
  });
  const d = q.sub(U.pokeAt),
    e = dot(d, d);
  q.addAssign(
    U.pokeN
      .mul(
        exp(e.mul(-7))
          .mul(-1)
          .add(exp(e.mul(-2.6)).mul(0.28)),
      )
      .mul(U.poke),
  );
  q.addAssign(
    sin(p.yzx.mul(2.9).add(U.boil.xyz))
      .add(sin(p.zxy.mul(6.7).add(U.boil.zxy.mul(1.7))).mul(0.45))
      .mul(U.boil.w),
  );
  return q;
});

const V = {
  rest: varyingProperty('vec3', 'vRest'),
  nor: varyingProperty('vec3', 'vNor'),
  deep: varyingProperty('float', 'vDeep'),
  c0: varyingProperty('vec3', 'vC0'),
  c1: varyingProperty('vec3', 'vC1'),
  c2: varyingProperty('vec3', 'vC2'),
  data: varyingProperty('vec4', 'vData'),
  aux: varyingProperty('vec4', 'vAux'),
  mark: varyingProperty('vec4', 'vMark'),
  rise: varyingProperty('float', 'vRise'),
};
/** Soft occlusion of a point by the pose's spheres, skipping the group (spheres are ordered body, arm, arm, tail). */
const sphereAO = (p, n, group) => {
  const occ = float(0).toVar(),
    groups = [
      [0, 4, 0],
      [4, 10, 1],
      [10, 16, 2],
      [16, 19, 3],
    ];
  for (const [a, b, g] of groups) {
    const s = float(0).toVar(),
      near = float(0).toVar();
    for (let i = a; i < b; i++) {
      const S = U.spheres.element(int(i)),
        d = S.xyz.sub(p),
        l = length(d),
        h = l.div(S.w).max(1.02);
      const f = clamp(dot(n, d).div(l).add(0.12), 0, 1).div(h.mul(h)).toVar();
      if (g === 1 || g === 2) near.addAssign(f.div(h.mul(h).mul(h)));
      s.addAssign(f);
    }
    occ.addAssign(
      group
        ? select(
            group.equal(g),
            float(0),
            g === 1 || g === 2
              ? select(group.equal(0), near.mul(0.4).add(s.mul(2.2)).min(1.4), near.mul(0.4).min(0.35))
              : s.min(0.95),
          )
        : s.min(0.9),
    );
  }
  return exp(occ.mul(-1.05));
};
/** The big body: a finished point of him, laid on the soft ring. k: which limb it belongs to, w: how much. */
const laid = Fn(([p, k, w]) => {
  const F0 = U.bulk.element(0),
    F1 = U.bulk.element(1),
    v = p.xy.sub(vec2(MID[0], MID[1])).toVar(),
    d = v.length().max(1e-4),
    f = fract(
      atan(v.y, v.x)
        .div(Math.PI * 2)
        .add(1),
    ).mul(RN),
    i = f.round(),
    t = f.sub(i),
    at = (o) =>
      U.ring.element(
        i
          .add(RN + o)
          .toInt()
          .mod(int(RN)),
      );
  const q = at(-1)
      .mul(float(0.5).sub(t).pow2().mul(0.5))
      .add(at(0).mul(float(0.75).sub(t.mul(t))))
      .add(at(1).mul(float(0.5).add(t).pow2().mul(0.5)))
      .toVar(),
    s = d.div(q.z).toVar(),
    g = s.min(1),
    e = smoothstep(0.2, 0.85, s).mul(U.bulk.element(2).z.oneMinus()); // pressed flat he is one wide cake, face and all
  const flat = vec2(F0.x.mul(v.x).add(F0.y.mul(v.y)), F0.z.mul(v.x).add(F0.w.mul(v.y))).mul(0.7),
    r = q.xy.length().max(1e-3),
    rim = q.xy.mul(g.mul(g.mul(g).mul(0.3).add(0.7))).add(q.xy.div(r).mul(s.sub(1).max(0).mul(q.z)));
  const b = vec3(F1.xy.add(mix(flat, rim, e)), p.z.mul(F1.z)).toVar(),
    o = b.sub(vec3(F1.xy, 0)),
    n = normalize(o.add(1e-4)),
    reachS = smoothstep(0.35, 0.8, s.max(p.z.abs().div(1.5))).toVar();
  for (let j = 0; j < LOBES; j++) {
    const L = U.lobe.element(j * 2),
      c = dot(n, L.xyz),
      near = exp(
        c
          .oneMinus()
          .div(U.lobe.element(j * 2 + 1).x.max(0.02))
          .negate(),
      )
        .mul(L.w)
        .mul(reachS);
    b.addAssign(L.xyz.mul(near).sub(n.sub(L.xyz.mul(c)).mul(near.abs().mul(0.25))));
  }
  const l = select(k.greaterThan(6), k.sub(4), k.sub(1))
      .clamp(0, LIMBN - 1)
      .mul(2),
    A = U.hang.element(l),
    B = U.hang.element(l.add(1)),
    h = p.sub(A.xyz),
    size = vec2(A.w, B.w).length(),
    c = vec3(A.w.mul(h.x).sub(B.w.mul(h.y)), B.w.mul(h.x).add(A.w.mul(h.y)), size.mul(h.z)).add(B.xyz);
  const m = select(k.equal(0).or(k.equal(10)), 0, smoothstep(0.05, 0.9, w)),
    z = mix(b, c, m).toVar(),
    G = U.bulk.element(2),
    low = z.y.sub(G.x).sub(z.x.mul(G.y)),
    lift = select(
      low.lessThan(0.5).and(m.greaterThan(0.01)),
      exp(low.sub(0.5).div(0.42)).mul(0.42).add(0.08).sub(low),
      0,
    ); // what would go into the ground is pressed flat on it
  z.y.addAssign(lift.mul(smoothstep(0, 0.4, m)));
  return mix(p, z, F1.w);
});
const deform = (full) =>
  Fn(() => {
    const face = select(aIds.y.equal(0).and(aPos.z.greaterThan(0)), float(aIds.z).div(255), float(0)).toVar();
    const wa = attribute('wA', 'vec4'),
      wb = attribute('wB', 'vec4'),
      ia = attribute('boneA', 'uvec4'),
      ib = attribute('boneB', 'uvec4');
    // S: the spine's share of him. As he goes flat, that much of the skin is carried to its place on the pancake (pancake.js)
    const S = [0, 1, 2].map(() => vec4(0).toVar()),
      own = float(0).toVar(),
      lies = attribute('pat', 'vec4'),
      melt = U.flat.greaterThan(0).and(aIds.x.equal(0));
    const R = [0, 1, 2].map(() => vec4(0).toVar()),
      sum = dot(wa, vec4(1)).add(dot(wb, vec4(1)));
    const add = (i, w) =>
      If(w.greaterThan(0), () => {
        const o = i.toInt().mul(3);
        R.forEach((r, k) => r.addAssign(U.bones.element(o.add(k)).mul(w)));
        If(melt.and(i.lessThan(SPINE.n)), () => {
          S.forEach((r, k) => r.addAssign(U.bones.element(o.add(k)).mul(w)));
          own.addAssign(w);
        });
      });
    for (const c of 'xyzw') add(ia[c], wa[c]);
    If(wb.x.greaterThan(0), () => {
      for (const c of 'xyzw') add(ib[c], wb[c]);
    });
    R.forEach((r) => r.divAssign(sum));
    S.forEach((r) => r.divAssign(sum));
    own.divAssign(sum);
    const w0 = warp(aPos, face).toVar(),
      wr = w0.toVar(),
      h = vec4(w0, 1),
      pos = vec3(dot(R[0], h), dot(R[1], h), dot(R[2], h)).toVar(),
      k0 = own.mul(U.flat).toVar();
    If(k0.greaterThan(0), () => {
      const go = lies.xyz.mul(16).sub(8).sub(w0).mul(U.flat).toVar();
      pos.addAssign(vec3(dot(S[0].xyz, go), dot(S[1].xyz, go), dot(S[2].xyz, go)));
      w0.addAssign(go.mul(own));
    });
    If(aIds.x.equal(2), () => {
      // under a lid the ball draws in a little, or the glint on it would poke through
      const e = aIds.w.toInt(),
        v = pos.sub(U.eyeC.element(e).xyz),
        d = normalize(v),
        hid = max(
          smoothstep(0.0, 0.12, dot(d, U.eyeU.element(e).xyz)),
          smoothstep(0.0, 0.12, dot(d, U.eyeL.element(e).xyz)),
        );
      pos.subAssign(v.mul(hid.mul(0.11)));
    });
    const lk = aLimb.x.toInt(),
      lw = float(aLimb.y).div(255),
      big = U.bulk.element(1).w.greaterThan(0.001);
    if (!full) {
      If(big, () => {
        pos.assign(laid(pos, lk, lw));
      });
      return pos;
    }
    const E = 0.012,
      lin = (v) => vec3(dot(R[0].xyz, v), dot(R[1].xyz, v), dot(R[2].xyz, v));
    const jx = lin(
        warp(aPos.add(vec3(E, 0, 0)), face)
          .sub(wr)
          .div(E),
      ).toVar(),
      jy = lin(
        warp(aPos.add(vec3(0, E, 0)), face)
          .sub(wr)
          .div(E),
      ).toVar(),
      jz = lin(
        warp(aPos.add(vec3(0, 0, E)), face)
          .sub(wr)
          .div(E),
      ).toVar();
    If(k0.greaterThan(0), () => {
      jx.assign(mix(jx, lin(vec3(1, 0, 0)), k0));
      jy.assign(mix(jy, lin(vec3(0, 1, 0)), k0));
      jz.assign(mix(jz, lin(vec3(0, 0, 1)), k0));
    });
    const c0 = cross(jy, jz).toVar(),
      c1 = cross(jz, jx).toVar(),
      c2 = cross(jx, jy).toVar();
    const n = normalize(c0.mul(aNor.x).add(c1.mul(aNor.y)).add(c2.mul(aNor.z))).toVar();
    const turned = aNor.toVar(); // the same facing, told in the frame of the bones, as the pixels want it
    If(k0.greaterThan(0), () => {
      const f = attribute('patN', 'vec4').xyz.mul(2).sub(1),
        a = cross(S[1].xyz, S[2].xyz),
        b = cross(S[2].xyz, S[0].xyz),
        c = cross(S[0].xyz, S[1].xyz),
        g = normalize(vec3(dot(a, f), dot(b, f), dot(c, f)).add(1e-9));
      n.assign(normalize(mix(n, g, k0)));
      turned.assign(vec3(dot(jx, n), dot(jy, n), dot(jz, n)));
    });
    const flatN = n.toVar(),
      flatP = pos.toVar();
    If(big, () => {
      // and how the skin faces, once it lies there
      const H = 0.02,
        o = laid(pos, lk, lw).toVar(),
        kx = laid(pos.add(vec3(H, 0, 0)), lk, lw)
          .sub(o)
          .div(H)
          .toVar(),
        ky = laid(pos.add(vec3(0, H, 0)), lk, lw)
          .sub(o)
          .div(H)
          .toVar(),
        kz = laid(pos.add(vec3(0, 0, H)), lk, lw)
          .sub(o)
          .div(H)
          .toVar(),
        x1 = cross(ky, kz).toVar(),
        x2 = cross(kz, kx).toVar(),
        x3 = cross(kx, ky).toVar(),
        go = (v) => x1.mul(v.x).add(x2.mul(v.y)).add(x3.mul(v.z));
      pos.assign(o);
      n.assign(normalize(go(n)));
      c0.assign(go(c0));
      c1.assign(go(c1));
      c2.assign(go(c2));
    });
    const kind0 = aIds.x;
    V.rest.assign(layout(w0).mul(mix(1, 1.5, U.bulk.element(1).w.mul(select(lk.equal(0), 1, float(1).sub(lw))))));
    {
      const nn = turned.toVar();
      If(kind0.equal(2), () => {
        const e = aIds.w.toInt();
        nn.assign(
          normalize(
            mix(
              aNor,
              normalize(aPos.sub(REST_C.element(e).xyz)),
              clamp(abs(U.eyeF.element(e).w.sub(1)).mul(1.1), 0, 0.8),
            ),
          ),
        );
      });
      V.nor.assign(nn);
    }
    V.deep.assign(select(kind0.equal(0), vec2(aPos.x, aPos.z).length(), select(kind0.equal(5), aPos.z.add(0.1), 9)));
    V.c0.assign(c0);
    V.c1.assign(c1);
    V.c2.assign(c2);
    V.data.assign(aData);
    // occlusion that follows the pose: limbs over the body, coils against coils, lids and rims over eyeballs
    {
      // where in a thumbprint this is; the small ones wander when he is handled, and ridges fade where the clay is drawn out
      const mk = attribute('mark', 'vec4'),
        c = mk.z
          .mul(65535 / 4096)
          .round()
          .toVar(),
        S0 = U.limb.element(int(0)),
        pull = clamp(abs(S0.x.div(S0.y).log()).sub(0.25).div(0.5), 0, 1),
        k = c.mul(2.4).add(U.redo.mul(3.7));
      const uv = mk.xy
        .mul(8)
        .sub(4)
        .add(
          select(
            c.greaterThan(7.5).and(U.redo.greaterThan(0.5)),
            vec2(sin(k), sin(k.mul(1.7).add(1))).mul(0.42),
            vec2(0),
          ),
        );
      V.mark.assign(vec4(uv, c.add(0.2).add(pull.mul(0.5)), mk.w));
    }
    const kind = aIds.x,
      ramp = float(aIds.z).div(255),
      ao = select(aIds.x.equal(1), aData.z.mul(0.7).add(0.3), aData.z).toVar();
    If(kind.equal(0).and(aIds.y.equal(4)), () => {
      ao.assign(ao.max(0.5));
    }); // the end of a stalk, drawn out of its cup
    If(k0.greaterThan(0), () => {
      ao.assign(mix(ao, float(1).sub(lies.w.mul(0.8)), k0));
    });
    const dyn = sphereAO(flatP, flatN, aIds.y).toVar();
    If(aIds.y.equal(1).or(aIds.y.equal(2)), () => {
      dyn.assign(mix(1, dyn, ramp.mul(0.85).add(0.15)));
    });
    If(kind.equal(0).and(aIds.y.equal(1).or(aIds.y.equal(2))), () => {
      dyn.mulAssign(
        float(1).sub(
          float(aIds.w)
            .div(255)
            .mul(select(aIds.y.equal(1), U.fist.x, U.fist.y))
            .mul(0.62),
        ),
      );
    });
    If(aIds.y.equal(3), () => {
      const f = abs(dot(flatN, U.tail.xyz));
      dyn.assign(dyn.mul(mix(1, mix(0.42, 1, smoothstep(0.0, 0.75, f)), smoothstep(0.24, 0.45, ramp).mul(U.tail.w))));
    });
    If(kind.equal(2), () => {
      const e = aIds.w.toInt(),
        C = U.eyeC.element(e),
        d = normalize(flatP.sub(C.xyz));
      dyn.assign(
        smoothstep(C.w.sub(0.1), C.w.add(0.2), dot(d, U.eyeF.element(e).xyz))
          .mul(0.62)
          .add(0.38)
          .mul(
            smoothstep(-0.06, 0.4, dot(d, U.eyeU.element(e).xyz).negate())
              .mul(0.5)
              .add(0.5),
          )
          .mul(
            smoothstep(-0.06, 0.3, dot(d, U.eyeL.element(e).xyz).negate())
              .mul(0.4)
              .add(0.6),
          ),
      );
    });
    If(kind.equal(5), () => {
      dyn.assign(0.9);
    });
    // when the glaze gets here: feet first, then belly, tail and arms, the stalks, two eyes; the tall eye last of all
    V.rise.assign(
      select(
        kind.equal(0),
        select(
          aIds.y.equal(0),
          aPos.y.mul(0.2),
          select(
            aIds.y.equal(3),
            ramp.mul(0.3).add(0.2),
            select(aIds.y.equal(4), aPos.y.sub(3).mul(0.1).add(0.64), ramp.mul(0.16).add(0.4)),
          ),
        ),
        select(kind.greaterThan(3.5), 0.5, select(aIds.w.equal(1), 1.12, float(aIds.w).mul(0.05).add(0.78))),
      ),
    );
    dyn.mulAssign(
      float(1).sub(
        smoothstep(0.55, 0.0, pos.y)
          .mul(clamp(float(0.45).sub(n.y.mul(0.8)), 0, 1))
          .mul(0.75),
      ),
    ); // the table takes light from his underside
    V.aux.assign(vec4(float(kind), ao.mul(dyn), dyn, float(aIds.w)));
    return pos;
  })();

// ---------------------------------------------------------------- fragment
const RAKE = vec3(-0.62, 0.77, 0.12);
const lin = (h) => {
  const c = [16, 8, 0]
    .map((s) => ((h >> s) & 255) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return vec3(...c);
};
export const PAL = {
  lime: 0xacc202,
  purple: 0x8f4a98,
  cream: 0xe6d3b6,
  black: 0x262424,
  white: 0xe9e5dc,
  red: 0x86302f,
  tongue: 0xb9565c,
};
const S = { Ng: null, alb: null, N: null, rough: null, thin: null, ao: null, gl: null };

/** How light falls on his clay. S says what the clay is like here: Ng, N its facing (without and with the print), alb, rough, thin, sss, ao, dyn, maw, gl, eye. His chunks use it too. */
export class ClayLight extends LightingModel {
  constructor(skin) {
    super();
    this.skin = skin;
  }
  start(b) {
    this.shadow = float(1).toVar('keyShadow');
    super.start(b);
  }
  direct({ lightNode }) {
    if (lightNode.shadowNode) this.shadow.mulAssign(lightNode.shadowNode);
  }
  finish({ context }) {
    const S = this.skin,
      { alb, N, rough, thin, ao, sss } = S,
      Vw = normalize(cameraPosition.sub(positionWorld)),
      nv = clamp(dot(N, Vw), 0.02, 1);
    // key: a big softbox. Light bleeds a little past the terminator, warmer and yellower the thinner the clay.
    const w = sss.mul(float(0.22).add(thin.mul(0.5))).add(0.18),
      nl = dot(N, U.key),
      wrap = clamp(nl.add(w).div(w.add(1)), 0, 1).pow(1.1);
    const sh = pow(
      mix(mix(float(1), this.shadow, smoothstep(-0.05, 0.5, dot(S.Ng, U.key))), float(0.3), S.maw),
      vec3(1).div(w.mul(1.6).add(1)),
    );
    const spec = (L, a, k) => {
      const H = normalize(L.add(Vw)),
        nh = clamp(dot(N, H), 0, 1),
        l = clamp(dot(N, L), 0, 1),
        a2 = a.mul(a).mul(a).mul(a),
        d = nh.mul(nh).mul(a2.sub(1)).add(1),
        D = a2.div(d.mul(d).mul(3.14159)),
        kk = a.add(1).pow2().div(8),
        G = l.div(l.mul(kk.oneMinus()).add(kk)).div(nv.mul(kk.oneMinus()).add(kk)).mul(0.25),
        F = float(0.045).add(clamp(dot(H, Vw), 0, 1).oneMinus().pow(5).mul(0.955));
      return D.mul(G).mul(F).mul(k).mul(3.14159);
    };
    const keyC = U.keyC.mul(U.keyI),
      fillC = vec3(0.78, 0.88, 1.0).mul(U.fillI),
      rimC = U.rimC.mul(U.rimI);
    const diff = wrap.mul(sh).mul(pow(S.dyn, 0.8)).mul(keyC).toVar();
    diff.addAssign(clamp(dot(N, U.fill).mul(0.6).add(0.4), 0, 1).pow(1.5).mul(ao).mul(fillC));
    // the room: a pale ceiling, a dim gray table, a touch of front bounce; clay lights its own creases (multi-bounce occlusion)
    const up = N.y.mul(0.5).add(0.5),
      amb = mix(vec3(0.15, 0.15, 0.145), vec3(0.34, 0.35, 0.37), smoothstep(0, 1, up)).add(
        vec3(0.16, 0.158, 0.152).mul(clamp(N.z, 0, 1)),
      );
    const a = alb.mul(2.0404).sub(0.3324),
      bb = alb.mul(-4.7951).add(0.6417),
      c = alb.mul(2.7552).add(0.6903),
      mb = max(vec3(ao), ao.mul(a).add(bb).mul(ao).add(c).mul(ao));
    diff.addAssign(amb.mul(mb).mul(U.ambI).mul(U.ambC));
    // a low light rakes across him and picks out every plane, even where the key falls straight on it
    diff.mulAssign(clamp(dot(N.sub(S.Ng), RAKE).mul(S.eye.mul(-0.4).add(1)), -0.3, 0.3).add(1));
    // rim, and what of it soaks through ears of thin clay
    const back = clamp(dot(N, U.rim), 0, 1),
      edge = nv.oneMinus().pow(1.6);
    diff.addAssign(rimC.mul(back.mul(float(0.35).add(edge.mul(0.9)))).mul(ao));
    diff.addAssign(
      rimC
        .mul(sss)
        .mul(thin)
        .mul(clamp(dot(Vw.negate(), U.rim.add(N.mul(0.35))), 0, 1).pow(2))
        .mul(0.5)
        .mul(ao),
    );
    const lum = clamp(dot(diff, vec3(0.3, 0.6, 0.1)), 0, 1),
      out = pow(alb.max(1e-4), vec3(lum.oneMinus().mul(0.26).add(1)))
        .mul(diff)
        .mul(lum.oneMinus().mul(0.32).add(1))
        .toVar(); // light that has been round inside a hollow comes out the clay's own colour
    const wetless = S.maw.mul(1.1).oneMinus().mul(S.gl.mul(5).add(1)),
      back2 = S.gl;
    out.addAssign(keyC.mul(spec(U.key, rough, wetless.mul(0.5))).mul(this.shadow));
    out.addAssign(
      keyC
        .mul(spec(normalize(U.key.add(vec3(0.5, 0, 0.35))), rough, wetless.mul(0.3)))
        .mul(this.shadow.mul(0.6).add(0.4))
        .mul(ao),
    );
    out.addAssign(rimC.mul(spec(U.rim, rough, wetless.mul(0.7))).mul(ao));
    // soft fuzz at glancing angles, and the room in the sheen
    out.addAssign(
      amb
        .mul(U.ambI)
        .mul(mix(vec3(1), alb.add(0.2), 0.6))
        .mul(nv.oneMinus().pow(4))
        .mul(0.16)
        .mul(ao),
    );
    out.addAssign(
      mix(vec3(0.1), vec3(0.75, 0.8, 0.86), smoothstep(-0.3, 0.9, reflect(Vw.negate(), N).y))
        .mul(back2.mul(0.16).add(0.028))
        .mul(U.ambI.min(1))
        .mul(wetless)
        .mul(rough.oneMinus().add(0.4))
        .mul(ao)
        .mul(ao),
    );
    context.outgoingLight.rgb.assign(out);
  }
}

export function clayMaterial(detailTex, printTex) {
  const m = new NodeMaterial();
  m.lights = true;
  m.name = 'clay';
  m.positionNode = deform(true);
  m.castShadowPositionNode = deform(false);
  const kind = V.aux.x,
    is = (k) => abs(kind.sub(k)).lessThan(0.5);
  const nR = normalize(V.nor),
    p = V.rest.div(TILE);
  S.Ng = normalize(V.c0.mul(nR.x).add(V.c1.mul(nR.y)).add(V.c2.mul(nR.z))).toVar();
  // the laid-out frame's axes, as they stand now: the print's slopes are taken there and turned back with these
  const R0 = normalize(V.c0),
    R1 = normalize(V.c1),
    R2 = normalize(V.c2),
    nL = vec3(dot(R0, S.Ng), dot(R1, S.Ng), dot(R2, S.Ng)).toVar();
  const bw = pow(abs(nL), vec3(36)).toVar(),
    w = bw.div(bw.x.add(bw.y).add(bw.z)).toVar();
  const tx = texture(detailTex, p.zy.add(vec2(0.13, 0.31))).toVar(),
    ty = texture(detailTex, p.xz.add(vec2(0.57, 0.11))).toVar(),
    tz = texture(detailTex, p.xy.add(vec2(0.31, 0.77))).toVar();
  const sx = tx.xy.mul(2).sub(1),
    sy = ty.xy.mul(2).sub(1),
    sz = tz.xy.mul(2).sub(1);
  const g = vec3(0, sx.y, sx.x)
    .mul(w.x)
    .add(vec3(sy.x, 0, sy.y).mul(w.y))
    .add(vec3(sz.x, sz.y, 0).mul(w.z))
    .toVar();
  const height = tx.z.mul(w.x).add(ty.z.mul(w.y)).add(tz.z.mul(w.z)).mul(2).sub(1).toVar(),
    mott = tx.w.mul(w.x).add(ty.w.mul(w.y)).add(tz.w.mul(w.z)).mul(2).sub(1).toVar();
  // inlays: crisp at any distance, their edges a little torn
  const cov = (d) => {
    const e = max(fwidth(d).mul(0.75), 0.0015);
    return smoothstep(e, e.negate(), d);
  };
  const inlaid = select(is(0).or(is(2)), 1, 0),
    tear = height.mul(select(is(0), 0.015, 0.005));
  const rawB = V.data.x.mul((255 / 127) * 0.2).toVar(),
    rawC = V.data.y.mul((255 / 127) * 0.2).toVar(),
    dB = rawB
      .sub((0.2 * 128) / 127)
      .add(tear)
      .toVar(),
    dC = rawC
      .sub((0.2 * 128) / 127)
      .add(tear.mul(0.5))
      .toVar();
  const inB = cov(dB).mul(inlaid).toVar(),
    inC = cov(dC)
      .mul(inlaid)
      .mul(select(is(0), U.flat.oneMinus(), 1))
      .toVar(),
    groove = (d, w) => exp(d.div(w).pow2().negate()),
    gB = groove(dB, 0.013).mul(inlaid).toVar(),
    gC = groove(dC, 0.012).mul(inlaid).toVar();

  // a thumbprint: first a dent, then the clay it pushed up round itself, last the ridges
  const M = V.mark,
    r = length(M.xy).toVar(),
    cell = floor(M.z).toVar(),
    deep = smoothstep(0.96, 1, M.w)
      .mul(select(is(4), 0.55, select(cell.greaterThan(7.5), 0.7, 1)))
      .toVar(),
    c8 = cell.sub(floor(cell.div(8)).mul(8)),
    col = c8.sub(floor(c8.div(4)).mul(4)),
    st = clamp(M.xy, -1.09, 1.09);
  const pt = texture(
    printTex,
    vec2(col.mul(128).add(64).add(st.x.mul(58)), floor(c8.div(4)).mul(256).add(128).add(st.y.mul(118))).div(512),
  ).toVar();
  const inP = smoothstep(1.06, 0.9, r).mul(deep).mul(fract(M.z).sub(0.2).mul(1.4).oneMinus()).toVar(),
    ring = exp(r.sub(1.1).div(0.13).pow2().negate()).mul(deep).toVar(),
    inside = clamp(r.mul(r).oneMinus(), 0, 1).toVar(),
    bowl = inside.pow2().mul(deep).toVar();
  // all that is raised or sunk by more than grain, as one height in his own units; slopes come from the screen's derivatives, so any pose will do
  // (raised or sunk by h: only dh/dr and dh/dd are written out, each times how r or d runs across the screen)
  const dhr = ring
      .mul(r.sub(1.1))
      .mul((-2 * 0.008) / 0.13 ** 2)
      .add(
        inside
          .mul(r)
          .mul(deep)
          .mul(4 * 0.016),
      ),
    dhB = gB
      .mul(dB)
      .mul((2 * 0.007) / 0.013 ** 2)
      .sub(gB.mul(0.25)),
    dhC = gC.mul(dC).mul((2 * 0.004) / 0.012 ** 2);
  const ridge = pt.xy.mul(2).sub(1).mul(inP).mul(0.09),
    dx = dFdx(positionWorld),
    dy = dFdy(positionWorld),
    q1 = cross(dy, S.Ng).toVar(),
    q2 = cross(S.Ng, dx).toVar(),
    det = dot(dx, q1).toVar(),
    ux = dFdx(M.xy),
    uy = dFdy(M.xy);
  const near = U.near,
    run = ridge.add(M.xy.mul(dhr.div(r.max(0.05)))).toVar(),
    hx = dot(run, ux).add(dFdx(rawB).mul(dhB)).add(dFdx(rawC).mul(dhC)),
    hy = dot(run, uy).add(dFdy(rawB).mul(dhB)).add(dFdy(rawC).mul(dhC)),
    slope = q1.mul(hx).add(q2.mul(hy)).mul(sign(det)).div(abs(det).max(1e-9)).toVar(),
    sl = length(slope),
    steep = slope.mul(min(sl, 0.9).div(sl.max(1e-5))).toVar();

  const gl = smoothstep(
    -0.012,
    0.012,
    U.glaze
      .mul(1.09)
      .sub(0.03)
      .sub(V.rise)
      .add(
        sin(V.rest.x.mul(3.1))
          .add(sin(V.rest.z.mul(4.3).add(1)))
          .mul(0.014),
      )
      .add(mott.mul(0.02)),
  )
    .mul(step(0.001, U.glaze))
    .toVar('clayGlaze');
  S.gl = gl;
  const calm = inP.mul(0.75).oneMinus().mul(gl.mul(0.86).oneMinus()); // a pressed patch has lost its grain
  const amp = select(is(2), 0.42, select(is(4), 0.42, select(is(1), 0.52, select(is(5), 0.25, 0.52))))
    .mul(calm)
    .mul(U.detail)
    .mul(mix(1.35, 1, near))
    .mul(mix(select(is(0), 0.45, 1), 1, smoothstep(0.34, 0.6, V.data.w)))
    .mul(inC.mul(select(is(0), 0.6, 0)).oneMinus())
    .mul(select(is(0), clamp(fract(M.z).sub(0.2).mul(2), 0, 1).mul(0.55).oneMinus(), 1)); // gentler on thin round parts (fingers), calm down his throat, and eased out where he is drawn long
  const gW = R0.mul(g.x).add(R1.mul(g.y)).add(R2.mul(g.z)),
    N = normalize(
      S.Ng.sub(gW.sub(S.Ng.mul(dot(gW, S.Ng))).mul(amp)).sub(
        steep.mul(U.detail).mul(near.mul(0.6).add(0.4)).mul(gl.mul(0.7).oneMinus()),
      ),
    ).toVar();
  m.normalNode = normalize(cameraViewMatrix.transformDirection(S.Ng));

  const C = Object.fromEntries(Object.entries(PAL).map(([k, h]) => [k, lin(h)]));
  const base = select(is(0), C.lime, select(is(2).or(is(4)), C.cream, select(is(5), C.tongue, C.purple)));
  const second = select(is(2), C.black, C.purple),
    third = select(is(2), C.white, C.red);
  const relief = height.mul(calm).add(pt.z.mul(2).sub(1).mul(inP).mul(0.8)).toVar();
  let alb = mix(mix(base, second, inB), third, inC);
  // fingers that touch everything: a little of each clay is wiped over its neighbour's edge
  const wipe = smoothstep(0.35, 0.95, mott.add(height.mul(0.6)))
    .mul(select(is(0), 1, 0))
    .toVar();
  alb = mix(
    alb,
    C.purple,
    wipe
      .mul(smoothstep(0.11, 0, dB))
      .mul(inB.oneMinus())
      .mul(inC.oneMinus())
      .mul(0.3),
  );
  alb = mix(
    alb,
    C.lime,
    wipe
      .mul(smoothstep(-0.09, 0, dB))
      .mul(inB)
      .mul(0.22),
  );
  const dark = inB.mul(select(is(2), 1, 0));
  // every hollow is the same clay, only deeper: darker, warmer, richer. Never soot
  const hollow = clamp(
    smoothstep(0.1, -0.85, relief)
      .mul(0.75)
      .add(gB.mul(0.8))
      .add(gC.mul(0.4))
      .mul(near.mul(0.75).add(0.25))
      .add(bowl.mul(0.12)),
    0,
    1,
  );
  alb = alb.mul(mott.mul(0.05).add(1)).mul(clamp(relief, 0, 1).mul(0.1).add(1));
  alb = mix(alb, pow(alb.max(1e-4), vec3(1.3)).mul(0.62), hollow);
  // what he has rolled over stays on him: rubbed into every hollow, wiped on in broad smears that follow no pattern of the clay itself,
  // most of it low down, where he sits. Read off the same tile once more, three times as large, from three sides
  const pd = V.rest.div(TILE * 3.1),
    dx3 = texture(detailTex, pd.zy.add(vec2(0.41, 0.07))),
    dy3 = texture(detailTex, pd.xz.add(vec2(0.19, 0.63))),
    dz3 = texture(detailTex, pd.xy.add(vec2(0.83, 0.29))),
    smear = dx3.zw.mul(w.x).add(dy3.zw.mul(w.y)).add(dz3.zw.mul(w.z)).toVar(), // x: strokes and grit, y: broad patches
    skinOnly = select(is(0), inC.oneMinus(), select(is(4), 0.45, 0)), // not his eyes, not his mouth, a little on his teeth
    low = smoothstep(0.75, 0.05, V.rise).mul(0.3),
    q3 = V.rest.mul(1.9),
    // where a hand or the ground has wiped: broad and soft, bent round him
    cloud = sin(q3.x.mul(1.3).add(sin(q3.y.mul(1.7)).mul(1.4)))
      .mul(sin(q3.y.mul(1.1).add(sin(q3.z.mul(1.3).add(1)).mul(1.6))))
      .add(sin(q3.z.mul(2.3).add(q3.x).add(2)).mul(0.35)),
    // its edge breaks up into strokes and grit
    broken = height.mul(0.55).add(smear.x.sub(0.5).mul(2.4)).add(mott.mul(0.15)),
    wiped = smoothstep(-0.1, 1.15, cloud.add(broken).add(low.mul(1.5)).add(U.dirt.mul(1.25)).sub(0.75)),
    grit = smoothstep(0.12, 0.5, height.add(low.mul(0.6)).add(cloud.mul(0.15))),
    soil = clamp(wiped.mul(0.55).add(hollow.mul(0.7)).add(grit.mul(0.3)), 0, 0.68)
      .mul(smoothstep(0, 0.5, U.dirt))
      .mul(skinOnly)
      .toVar(),
    dusty = smoothstep(0.35, 0.95, S.Ng.y).mul(cloud.mul(0.3).add(0.6)).mul(U.dust).mul(skinOnly).mul(0.26).toVar();
  alb = mix(alb, U.dirtC.mul(smear.x.mul(0.5).add(0.72)).mul(mix(1, 0.6, hollow)), soil);
  alb = mix(alb, mix(U.dirtC, vec3(0.75, 0.66, 0.55), 0.6), dusty);
  // thin sparse drag scratches in small parallel groups (none on eyes or teeth): mostly roughness, a little height, hardly colour
  const clayOnly = select(is(0), inC.oneMinus(), 0),
    scCoordA = V.rest.x.mul(0.84).add(V.rest.y.mul(0.54)).add(V.rest.z.mul(0.22)),
    scAlongA = V.rest.y.mul(0.84).sub(V.rest.x.mul(0.54)),
    scBandA = smoothstep(
      0.56,
      0.92,
      sin(scAlongA.mul(1.7).add(sin(V.rest.z.mul(2.1)))).mul(sin(V.rest.z.mul(1.3).add(0.8))),
    ),
    scLineA = pow(clamp(abs(sin(scCoordA.mul(26).add(smear.x.mul(1.4)))).oneMinus(), 0, 1), 14),
    scCoordB = V.rest.z.mul(0.78).sub(V.rest.y.mul(0.62)).add(V.rest.x.mul(0.31)),
    scAlongB = V.rest.y.mul(0.78).add(V.rest.z.mul(0.62)),
    scBandB = smoothstep(0.62, 0.95, sin(scAlongB.mul(1.4).add(2.1)).mul(sin(V.rest.x.mul(1.9).sub(0.6)))),
    scLineB = pow(clamp(abs(sin(scCoordB.mul(31).sub(mott.mul(1.1)))).oneMinus(), 0, 1), 16),
    scratched = clamp(scLineA.mul(scBandA).add(scLineB.mul(scBandB).mul(0.85)), 0, 1)
      .mul(U.scratch)
      .mul(clayOnly)
      .mul(gl.mul(0.9).oneMinus())
      .toVar();
  // subtle height slope for scratches via screen-space derivatives
  const scSlope = q1
      .mul(dFdx(scratched))
      .add(q2.mul(dFdy(scratched)))
      .mul(sign(det))
      .div(abs(det).max(1e-9))
      .mul(0.065),
    N2 = normalize(N.sub(scSlope.mul(U.detail).mul(near.mul(0.6).add(0.4)))).toVar();
  // rubbed places: a touch shinier where he slides and where hands go (belly, knuckles/sides, crown of head)
  const rubBelly = smoothstep(0.46, 0.08, V.rise).mul(smoothstep(-0.25, 0.45, V.rest.z)),
    rubCrown = smoothstep(0.64, 0.94, S.Ng.y).mul(smoothstep(0.34, 0.68, V.rise)),
    rubSides = smoothstep(0.36, 0.56, V.rise).mul(smoothstep(0.72, 0.3, abs(S.Ng.y))),
    rubbed = clamp(rubBelly.mul(0.85).add(rubCrown.mul(0.75)).add(rubSides.mul(0.55)), 0, 1)
      .mul(mott.mul(0.22).add(0.82))
      .mul(U.rub)
      .mul(clayOnly)
      .mul(soil.mul(0.75).oneMinus())
      .mul(dusty.mul(1.4).oneMinus().max(0))
      .toVar();
  alb = mix(alb, alb.mul(1.06).add(vec3(0.014, 0.015, 0.01)), scratched.mul(0.22));
  const gullet = mix(float(1), smoothstep(0.12, 0.85, V.deep), max(inC, select(is(5), 0.8, 0))).toVar();
  alb = alb.mul(mix(vec3(0.16, 0.08, 0.1), vec3(1), gullet)); // it darkens on the way down
  alb = mix(alb, mix(vec3(0.8, 0.82, 0.8), alb, dark.mul(0.6)), gl.mul(0.94)); // white as a good cup, his eyes still showing through
  S.alb = clamp(alb, 0, 1).toVar('clayAlbedo');
  S.N = N2;
  S.rough = clamp(
    float(0.7)
      .add(mott.mul(0.09))
      .add(hollow.mul(0.12))
      .sub(inP.mul(0.17))
      .add(soil.mul(0.22))
      .add(dusty.mul(0.3))
      .add(scratched.mul(0.24))
      .sub(rubbed.mul(0.16))
      .sub(dark.mul(0.12))
      .sub(select(is(2), U.wet, 0).mul(0.3)),
    0.24,
    0.92,
  ).mul(gl.mul(0.78).oneMinus());
  S.maw = select(is(0), inC, select(is(5), 1, 0))
    .mul(0.8)
    .toVar('clayMaw'); // his mouth keeps an even gloom: no tooth shadows wandering over it
  S.thin = smoothstep(0.75, 0.12, V.data.w).mul(dark.oneMinus());
  S.sss = mix(
    vec3(0.5, 0.42, 0.12),
    mix(vec3(0.42, 0.18, 0.4), vec3(0.45, 0.3, 0.2), select(is(2).or(is(4)), 1, 0)),
    select(is(0), inB, 1),
  ).mul(dark.mul(0.8).oneMinus());
  S.ao = pow(clamp(mix(V.aux.y, V.aux.y.mul(0.62).add(0.2), inC), 0, 1), near.mul(0.35).add(0.65)).toVar('clayAO');
  m.colorNode = vec4(S.alb, 1);
  S.dyn = V.aux.z;
  S.eye = select(is(2), 1, 0);
  m.setupLightingModel = () => new ClayLight(S);
  m.opacityNode = null;
  return m;
}
/** What shows of him through the skin of the water: the same drawing once more, dim and blue, wavering, gone a little way down. level: where the water stands. */
export function sunkMaterial(level, clock) {
  const m = new NodeMaterial();
  m.name = 'sunk';
  m.transparent = true;
  m.polygonOffset = true;
  m.polygonOffsetFactor = 0;
  m.polygonOffsetUnits = -4e5;
  m.stencilWrite = false;
  const q = deform(true);
  m.positionNode = vec3(q.x.add(sin(q.y.mul(2.3).add(clock.mul(2.6))).mul(0.13)), q.y, q.z);
  const nR = normalize(V.nor),
    n = normalize(V.c0.mul(nR.x).add(V.c1.mul(nR.y)).add(V.c2.mul(nR.z))),
    kind = V.aux.x,
    is = (k) => abs(kind.sub(k)).lessThan(0.5),
    d = level.sub(positionWorld.y);
  const spot = smoothstep(0.012, -0.012, V.data.x.mul((255 / 127) * 0.2).sub((0.2 * 128) / 127)).mul(
      select(is(0), 1, 0),
    ),
    alb = mix(
      select(is(0), lin(PAL.lime), select(is(2).or(is(4)), lin(PAL.cream), lin(PAL.purple))),
      lin(PAL.purple),
      spot,
    );
  const light = clamp(n.y.mul(0.5).add(0.5), 0, 1).pow(1.3).mul(0.8).add(0.12).mul(V.aux.y.mul(0.6).add(0.4));
  m.fragmentNode = vec4(
    alb
      .mul(light)
      .mul(vec3(0.3, 0.52, 0.62))
      .add(vec3(0.004, 0.012, 0.02)),
    exp(d.mul(-1.9)).mul(0.66).mul(step(0.0, d)),
  );
  m.maskNode = d.greaterThan(0);
  return m;
}
export { lin };
