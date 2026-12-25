/**
 * One continuous wet rock: dark and pitted, olive where water runs over an edge, and everywhere the cold sky and the warm lamps broken up in its wet skin.
 * The wet light is worked out here (a bright cloud bank behind, mirrored in a dented surface), because that is what the painting is made of: broad broken patches on the tops, a hot line along every edge.
 * We look at the tops at a very low angle, which squashes round pits into stripes: so on flat ground every picture is stretched toward us, and from here it looks even.
 */
// @ts-nocheck
import { Color, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { MEAN, stack } from '../../materials/textures';
import { NL, at, lampAt, lampIs, lift, rgb } from './kit';
import { softNoise } from '../../materials/noise';
import { grounded } from '../../materials/contact';
const {
  Fn,
  Loop,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  cross,
  dot,
  exp,
  float,
  length,
  max,
  mix,
  normalWorldGeometry,
  normalize,
  positionView,
  positionWorld,
  pow,
  reflect,
  smoothstep,
  texture,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;
export function wetStone(o: any = {}) {
  const m = new MeshPhysicalNodeMaterial(),
    P = positionWorld,
    n = normalize(normalWorldGeometry),
    aux = varying(attribute('aux', 'vec3')),
    T = new Color(o.tint ?? '#3a3d40'),
    far = positionView.z.negate();
  const flat = smoothstep(0.72, 0.95, n.y).toVar(),
    side = normalize(vec3(n.z, 0, n.x.negate()).add(vec3(0.001, 0, 0))).toVar(),
    A = P.xz.mul(vec2(1, 0.34)),
    B = vec2(P.x.add(P.z.mul(0.2)), P.y);
  const see = (l, q, bias) => texture(stack, q).depth(at(l)).bias(bias),
    high = (l, q, bias) => lift(see(l, q, bias).a, l);
  /** Slopes of a height picture, in the world: size units a tile, deep units high. */
  const dents = (l, size, deep, bias, e, shift = 0) => {
    const h = (q, d) => high(l, q.add(d).div(size).add(shift), bias),
      a0 = h(A, vec2(0)).toVar(),
      b0 = h(B, vec2(0)).toVar(),
      E = max(float(e), far.mul(0.0006));
    const ax = h(A, vec2(E, 0)).sub(a0),
      az = h(A, vec2(0, E)).sub(a0),
      bx = h(B, vec2(E, 0)).sub(b0),
      by = h(B, vec2(0, E)).sub(b0);
    const top = vec3(ax, 0, az),
      wall = side.mul(bx.mul(side.x.add(side.z.mul(0.2)).sign())).add(vec3(0, by, 0));
    return { g: mix(wall, top, flat).mul(deep).div(E), h: mix(b0, a0, flat) };
  };
  /** Big soft dents, as if pressed by a hand: smooth noise, no picture. */
  const soft = (p) =>
      softNoise(p.mul(1.5))
        .mul(0.62)
        .add(softNoise(p.mul(4.3).add(7)).mul(0.3)),
    S0 = P.mul(vec3(1, 1, 0.4)),
    s0 = soft(S0).toVar(),
    se = 0.05,
    L = {
      h: s0.mul(0.95).add(0.5).clamp(0, 1),
      g: vec3(soft(S0.add(vec3(se, 0, 0))), soft(S0.add(vec3(0, se, 0))), soft(S0.add(vec3(0, 0, se))))
        .sub(s0)
        .div(se)
        .mul(mix(float(0.07), float(0.17), smoothstep(0.35, 0.8, n.y))),
    };
  const M = dents('shorestone', o.size ?? 1.15, (o.bump ?? 1) * 0.0052, 1.1, 0.02, 0.37),
    hL = L.h.toVar(),
    hM = M.h.clamp(-0.3, 1.3).toVar();
  const N1 = normalize(n.sub(L.g).sub(M.g.mul(mix(float(0.16), float(1), flat.oneMinus())))).toVar(),
    N2 = normalize(n.sub(L.g.mul(1.2)).sub(M.g.mul(mix(float(0.9), float(2.1), flat.oneMinus())))).toVar();
  // colour: dark, neutral, flecked; slow stains; olive growth
  const mean = MEAN.shorestone.map((v) => Math.max(0.004, v ** 2.2)),
    t = mix(see('shorestone', B.div(1.9).add(0.37), 0), see('shorestone', A.div(1.9).add(0.37), 0), flat)
      .rgb.max(0.0001)
      .pow(vec3(2.2))
      .add(0.02)
      .div(vec3(...mean).add(0.02))
      .toVar(),
    grey = dot(t, vec3(0.333)),
    stain = mix(high('moss', B.div(6.3), 1), high('moss', A.div(5.1), 1), flat).toVar(),
    patch = mix(high('moss', B.div(2.3).add(0.13), 1), high('moss', A.div(2.1).add(0.5), 1), flat).toVar();
  const grow = smoothstep(
    0.45,
    0.8,
    aux.x.mul(0.62).add(patch.sub(0.5).mul(0.7)).add(hM.sub(0.5).mul(0.35)).add(flat.oneMinus().mul(0.16)),
  )
    .mul(0.85)
    .toVar();
  let c = vec3(T.r, T.g, T.b)
    .mul(mix(vec3(grey), t, 0.6).mul(0.6).add(0.4))
    .mul(stain.mul(0.7).add(0.62))
    .mul(mix(hM.mul(0.75).add(0.5), hM.mul(0.3).add(0.62), flat));
  c = mix(c, rgb('#4f4a1e').mul(hM.mul(0.8).add(0.45)), grow.mul(0.8));
  const open = aux.y.toVar(),
    wetness = clamp(smoothstep(0.15, 0.75, hL.mul(0.6).add(patch.mul(0.45))).add(aux.z.min(1).mul(0.4)), 0, 1).toVar();
  m.metalness = 0;
  m.ior = 1.45;
  m.colorNode = c.mul(open.mul(0.65).add(0.35));
  m.roughnessNode = mix(float(0.7), float(0.32), wetness.mul(flat.mul(0.6).add(0.4))).add(grow.mul(0.12));
  m.normalNode = cameraViewMatrix.mul(vec4(N1, 0)).xyz.normalize();
  m.specularIntensity = 0.45;
  m.aoNode = open.mul(0.42);
  // what the wet skin shows
  const V = normalize(P.sub(cameraPosition)).toVar(),
    R1 = reflect(V, N1).toVar(),
    R2 = reflect(V, N2).toVar(),
    fres = pow(clamp(dot(V, N1).add(1), 0, 1), 3)
      .mul(0.85)
      .add(0.15)
      .toVar();
  const bank = (R, a, b) => smoothstep(a, b, R.y).mul(smoothstep(0.35, -0.25, R.z)),
    cold = bank(R1, 0.3, 0.72)
      .mul(wetness.mul(0.85).add(0.15))
      .mul(mix(hM.mul(0.9).add(0.25), hM.mul(0.25).add(0.75), flat)),
    glitter = pow(bank(R2, 0.42, 0.9), 2).mul(smoothstep(0.55, 0.95, hM)),
    edge = aux.z.mul(aux.z.lessThan(1.5).select(float(1), float(0))).mul(smoothstep(0.3, 0.7, n.y));
  // the crown of anything high: moonlight that skims over it from behind
  const glide = softNoise(vec3(P.x.mul(0.95), P.y.mul(1.7), P.z.mul(1.5)))
    .mul(0.6)
    .add(softNoise(vec3(P.x.mul(2.6), P.y.mul(5), P.z.mul(4)).add(3)).mul(0.4))
    .toVar(); // long smooth shapes: where the wet skin happens to face the sky
  // on the hood: a soft wet moonlight sheen over the curve, with fine glistening micro-beads (like L7)
  const hoodBand = exp(P.z.add(1.55).div(0.78).pow(2).negate()).mul(0.95).add(0.14),
    hoodBroad = softNoise(P.mul(2.1)).mul(0.28).add(0.72).clamp(0.42, 1.0),
    hoodBead = smoothstep(0.26, 0.56, softNoise(P.mul(27).add(3)))
      .mul(smoothstep(0.45, 0.9, hM))
      .mul(0.55),
    hoodLight = hoodBand.mul(hoodBroad.mul(0.48).mul(hM.mul(0.45).add(0.55)).add(hoodBead)),
    farLight = float(0.5)
      .mul(smoothstep(-0.22, 0.25, glide))
      .mul(hM.mul(0.35).add(0.75)),
    crown = smoothstep(0.05, 0.52, n.y)
      .mul(smoothstep(1.8, 4.3, P.y))
      .mul(P.x.lessThan(0).select(hoodLight, farLight)),
    wetter = hL.mul(0.65).add(patch.mul(0.35)).toVar(),
    film = smoothstep(0.08, 0.26, glide)
      .mul(0.55)
      .add(smoothstep(0.26, 0.42, glide).mul(0.6))
      .add(0.07)
      .mul(smoothstep(0.5, 0.85, n.y))
      .mul(P.x.lessThan(0).and(P.y.greaterThan(1)).select(float(0.12), float(1)))
      .mul(mix(float(0.3), float(0.5), smoothstep(0.985, 0.8, n.y)))
      .mul(grow.mul(0.6).oneMinus()),
    /* the sky lies on it like a thin film, thickest where the ground tilts */ icy = cold
      .mul(fres)
      .mul(0.45)
      .add(glitter.mul(0.8))
      .add(edge.mul(smoothstep(0.5, 0.85, hM.mul(0.75).add(hL.mul(0.3)))).mul(0.55))
      .add(crown.mul(hM.mul(0.5).add(0.6)).mul(0.6))
      .add(film)
      .mul(open.mul(0.8).add(0.2));
  const warm = Fn(() => {
    const sum = vec3(0).toVar();
    Loop(NL, ({ i }) => {
      const q = lampAt.element(i),
        k = lampIs.element(i).xyz,
        d = q.xyz.sub(P).toVar(),
        r = q.w,
        low = vec3(d.x, d.y.mul(0.62), d.z.mul(0.8)),
        fall = r
          .mul(r)
          .div(r.mul(r).add(dot(low, low)))
          .toVar(),
        l = normalize(d),
        dif = clamp(dot(N1, l).mul(0.95).add(0.05), 0, 1),
        faces = smoothstep(-0.05, 0.35, dot(n, l)); // it soaks into the stone ...
      const s = d.dot(R1).max(0),
        off = d.sub(R1.mul(s)),
        miss = vec3(off.x, off.y.mul(0.42), off.z.mul(0.42)),
        sheen = exp(dot(miss, miss).div(r.mul(r).mul(0.16)).negate()).mul(wetness.mul(0.8).add(0.2)),
        spark = pow(clamp(dot(N2, normalize(l.sub(V))), 0, 1), 60); // ... lies in its wet skin as a long broken streak, and glints on the grain
      sum.addAssign(
        k
          .mul(
            fall
              .mul(fall)
              .mul(
                c
                  .add(0.006)
                  .mul(dif)
                  .mul(3.3)
                  .add(spark.mul(smoothstep(0.35, 0.9, hM)).mul(0.6)),
              )
              .add(
                fall
                  .mul(sheen)
                  .mul(faces)
                  .mul(hM.mul(0.7).add(0.2))
                  .mul(flat.mul(0.75).add(0.25))
                  .mul(smoothstep(0.35, 0.65, wetter).mul(1.3).add(0.4))
                  .mul(0.17),
              ),
          )
          .mul(vec3(1, 1.2, 0.9)),
      );
    });
    return sum;
  })();
  m.emissiveNode = rgb('#86a3da')
    .mul(icy.mul(o.ice ?? 1))
    .add(warm.mul(open.mul(0.55).add(0.45)));
  {
    const hung = smoothstep(3.05, 3.2, P.y)
        .mul(smoothstep(4.3, 4.4, P.x))
        .mul(smoothstep(7.35, 7.25, P.x)),
      lone = o.lone ? float(1) : hung,
      thin = pow(clamp(dot(V.negate(), N1), 0, 1).oneMinus(), 2.6);
    m.emissiveNode = m.emissiveNode.add(c.mul(vec3(0.85, 1, 1.3)).mul(lone.mul(o.lone ? 0.14 : 0.3).add(0.14))).add(
      rgb('#86a3da').mul(
        thin
          .mul(lone)
          .mul(hM.mul(0.6).add(0.4))
          .mul(o.lone ? float(0.26) : smoothstep(0.45, 0.85, P.z).mul(0.42).add(0.04)),
      ),
    );
  }
  /* what stands alone against the night gets a cold rim */ if (o.more)
    m.emissiveNode = m.emissiveNode.add(o.more({ P, c }));
  return grounded(m);
}
