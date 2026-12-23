/**
 * src/world/shore/kit.ts: what everything on the shore is made with.
 *   nets(...)    a skin round any solid you can write down as a distance: the rocks          balls(...)   very many small balls in one mesh
 *   LAMPS        the living lights. They light the stone, shine in the water and have a soft glow, all worked out in the shaders: no real lights, so no cost
 *   wet(...)     dark wet stone, wood, rope: painted picture + fine grain + moonlit gloss + lamps
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  OctahedronGeometry,
  MeshPhysicalNodeMaterial,
  Vector3,
  Vector4,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYERS, MEAN, stack } from '../tex';
import { look, relief, tri } from '../matter';
const {
  Fn,
  Loop,
  exp,
  reflect,
  abs,
  cross,
  dFdx,
  dFdy,
  faceDirection,
  sign,
  texture,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  dot,
  float,
  max,
  mix,
  normalView,
  normalViewGeometry,
  normalWorld,
  normalWorldGeometry,
  normalize,
  positionWorld,
  positionView,
  pow,
  smoothstep,
  uniform,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;
export const at = (l) => float(LAYERS.indexOf(l)),
  rgb = (c, k = 1) => {
    const q = new Color(c);
    return vec3(q.r * k, q.g * k, q.b * k);
  };
/** The height pictures sit close round one middle value, each in its own way: this stretches them, so that 0 is a hollow, 1 a hump, and a half is the middle. */
const spans = {};
function span(l) {
  if (spans[l]) return spans[l];
  const d = stack.image.data,
    o = LAYERS.indexOf(l) * 1024 * 1024 * 4 + 3,
    v = [];
  for (let y = 0; y < 1024; y += 16)
    for (let x = 0; x < 1024; x += 16) {
      let s = 0;
      for (let j = 0; j < 8; j += 2) for (let i = 0; i < 8; i += 2) s += d[o + ((y + j) * 1024 + x + i) * 4];
      v.push(s / 16 / 255);
    }
  v.sort((a, b) => a - b);
  return (spans[l] = [
    v[Math.floor(v.length * 0.04)],
    Math.max(0.02, v[Math.floor(v.length * 0.96)] - v[Math.floor(v.length * 0.04)]),
  ]);
}
export const lift = (a, l) => {
    const [lo, k] = span(l);
    return a.sub(lo).div(k);
  },
  hump = (l, p2, soft = 0) => {
    const t = texture(stack, p2).depth(at(l));
    return lift((soft ? t.bias(soft) : t).a, l);
  };
/** Seconds: smooth for light and water, in twelfths for what is alive. */
export const NOW = { t: uniform(0), two: uniform(0) };

// ---------------------------------------------------------------- the living lights
/** x, y, z; how far it reaches; how strong; colour; its glow (0: none); how much the water shows it */
const L = (x, y, z, reach, power, color = '#ff8a3a', halo = 1, mirror = halo) => ({
  x,
  y,
  z,
  reach,
  power,
  color,
  halo,
  mirror,
});
export const LAMPS = {
  tunnel: L(-5.6, 0.9, -1.7, 1.5, 9, '#ff8a2c', 0),
  mouth: L(-5.0, 0.55, -0.75, 0.85, 14, '#ff8a2c', 0),
  plantA: L(-1.8, 1.25, -1.8, 1.25, 2.2),
  plantB: L(9.75, 1.75, -2.0, 1.1, 2.0),
  plantC: L(5.05, 4.75, -0.55, 0.6, 1.1),
  plantD: L(13.3, 2.6, -1.0, 1.2, 2.0),
  plantE: L(15.3, 2.2, -1.9, 1.2, 1.8),
  cap: L(8.05, 0.7, -0.6, 1.15, 2.9),
  one: L(11.15, 5.75, -1.6, 1.1, 1.6),
  two: L(11.5, 4.45, -1.85, 1.0, 1.5),
  three: L(12.42, 5.05, -1.46, 1.1, 1.6),
  cup: L(11.75, 1.95, 0, 0.8, 2.4, '#ff8c2c', 0),
  foot: L(11.8, 1.2, 1.0, 0.3, 2.3, '#ff8c2c', 0),
  drift: L(4.5, 0.3, -5, 0.7, 1.1, '#ff8c3c', 0, 1),
  belly: L(-3.4, 1.6, -21, 3.4, 1.0, '#ff7a34', 0, 0.5),
};
export const NAMES = Object.keys(LAMPS),
  NL = NAMES.length;
const place = NAMES.map((n) => new Vector4(LAMPS[n].x, LAMPS[n].y, LAMPS[n].z, LAMPS[n].reach)),
  shine = NAMES.map((n) => {
    const l = LAMPS[n],
      c = new Color(l.color);
    return new Vector4(c.r * l.power, c.g * l.power, c.b * l.power, l.mirror);
  });
export const lampAt = uniformArray(place, 'vec4'),
  lampIs = uniformArray(shine, 'vec4');
/** How bright one is now: 1 is its everyday self. */
export function lampPower(name, k) {
  const i = NAMES.indexOf(name),
    l = LAMPS[name],
    c = new Color(l.color);
  shine[i].set(c.r * l.power * k, c.g * l.power * k, c.b * l.power * k, l.mirror);
}
/** The lamps on a surface: xyz soft light (times its colour), and a separate wet glint. */
const warm = Fn(([P, N, V, alb, gloss, floor]) => {
  const R = reflect(V.negate(), N).toVar();
  const sum = vec3(0).toVar();
  Loop(NL, ({ i }) => {
    const q = lampAt.element(i),
      c = lampIs.element(i).xyz,
      l = q.xyz.sub(P).toVar(),
      d2 = dot(l, l).toVar(),
      r2 = q.w.mul(q.w),
      a = r2.div(r2.add(d2));
    l.divAssign(d2.sqrt().max(0.001));
    const dif = clamp(dot(N, l).mul(0.75).add(0.25), 0, 1),
      sp = pow(clamp(dot(N, normalize(l.add(V))), 0, 1), 48).mul(gloss);
    const k = dot(q.xyz.sub(P), R).max(0),
      o = q.xyz.sub(P).sub(R.mul(k)),
      lies = exp(dot(o, o).div(r2.mul(0.26)).negate())
        .mul(a.sqrt())
        .mul(floor)
        .mul(1.7);
    /* its broken reflection in the wet ground */ sum.addAssign(
      c.mul(
        a
          .mul(a)
          .mul(alb.mul(dif).mul(2.2).add(sp))
          .add(vec3(1, 1.5, 0.7).mul(lies)),
      ),
    );
  });
  return sum;
});

/** Relief without the blocks that screen derivatives of a picture give: the height is looked up again one pixel to the right and one down. */
const bumps = Fn(([p, n, layer, depth, N]) => {
  const w = pow(abs(n), vec3(5)).toVar();
  w.divAssign(w.x.add(w.y).add(w.z));
  const X = dFdx(p).toVar(),
    Y = dFdy(p).toVar(),
    H = (q) =>
      texture(stack, q.zy)
        .depth(layer)
        .a.mul(w.x)
        .add(texture(stack, q.xz).depth(layer).a.mul(w.y))
        .add(texture(stack, q.xy).depth(layer).a.mul(w.z));
  const h = H(p).toVar(),
    hx = H(p.add(X)).sub(h).mul(depth),
    hy = H(p.add(Y)).sub(h).mul(depth),
    px = dFdx(positionView),
    py = dFdy(positionView),
    r1 = cross(py, N),
    r2 = cross(N, px),
    det = dot(px, r1).mul(faceDirection),
    g = sign(det).mul(r1.mul(hx).add(r2.mul(hy)));
  return vec4(normalize(abs(det).mul(N).sub(g)), h);
});

// ---------------------------------------------------------------- wet things
/**
 * layer, tint (what you see, sRGB), size (units a tile covers), bump. by 'uv' for things with a grain. aux: the geometry has nets()' aux: growth, open sky, edge.
 * wetness: 0 dry .. 1 running with water. streak: water marks running down its sides.
 */
export function wet(o) {
  const m = new MeshPhysicalNodeMaterial(),
    P = positionWorld,
    n = normalWorldGeometry,
    size = o.size ?? 2.6,
    tune = MEAN[o.layer].map((v) => Math.max(0.004, v ** 2.2)),
    mean = vec3(...tune.map((v) => v + 0.02)),
    T = new Color(o.tint),
    L0 = at(o.layer),
    byUv = o.by === 'uv',
    stone = !!o.aux;
  const a = (byUv ? look(uv().div(size), L0) : tri(P.div(size), n, L0)).toVar(),
    b = (
      byUv
        ? look(
            uv()
              .div(size * 0.37)
              .add(0.37),
            L0,
          )
        : tri(P.div(size * 0.31).add(0.37), n, L0)
    ).toVar(),
    ratio = a.rgb.add(0.02).div(mean).toVar(),
    fine = b.rgb.add(0.02).div(mean).dot(vec3(0.333)).toVar(),
    grain = lift(b.a, o.layer).clamp(-0.3, 1.3).toVar(),
    bulk = lift(a.a, o.layer).clamp(-0.3, 1.3).toVar();
  const aux = stone ? varying(attribute('aux', 'vec3')) : vec3(0, 1, 0),
    up = clamp(n.y, 0, 1);
  let c = mix(vec3(dot(ratio, vec3(0.333))), ratio, 0.75)
    .mul(vec3(T.r, T.g, T.b))
    .mul(mix(float(0.35), fine.mul(fine), 0.65).add(0.12))
    .mul(grain.mul(0.5).add(0.68));
  if (o.logs)
    c = c.mul(mix(float(0.12), float(1), max(smoothstep(-0.37, -0.29, P.y), smoothstep(1.06, 1.2, P.z)))).mul(
      hump('moss', vec2(P.x.mul(0.07), P.z.mul(0.9).add(P.y)))
        .mul(0.7)
        .add(0.65),
    ); // dark between them, each its own brown
  // big slow stains, so that nothing is one even colour; growth where water runs over the edge
  const flat = vec2(P.x.add(P.z.mul(0.7)), P.y.sub(P.z.mul(0.5))),
    stain = stone ? hump('moss', flat.div(7.3)).clamp(0, 1).toVar() : float(0.5);
  c = c.mul(stain.mul(0.75).add(0.6));
  const patch = stone ? hump('moss', flat.div(3.1).add(0.13)).toVar() : float(0),
    grow = stone
      ? smoothstep(0.35, 0.75, aux.x.mul(0.55).add(patch.sub(0.5).mul(0.55)).add(grain.sub(0.5).mul(0.3)).add(0.1))
          .mul(smoothstep(0.05, 0.4, aux.x))
          .toVar()
      : float(0);
  c = mix(c, rgb('#655b20').mul(fine.mul(0.6).add(grain.mul(0.4))), grow.mul(0.85));
  // on his path water lies in long shallow patches, and only its little crests and rims catch the moon
  const lie = (q) =>
      hump('skin', q.div(vec2(3.3, 2.1)), 1)
        .mul(0.5)
        .add(hump('moss', q.div(vec2(4.1, 1.7)).add(0.4), 1.6).mul(0.5)),
    l0 = stone ? lie(P.xz).toVar() : float(0),
    pool = stone
      ? smoothstep(0.42, 0.62, l0)
          .mul(smoothstep(0.55, 0.9, up))
          .toVar()
      : float(0),
    run = stone
      ? smoothstep(0.55, 0.95, hump('wood', vec2(P.x.add(P.z).mul(0.9), P.y.mul(0.13))))
          .mul(up.oneMinus())
          .toVar()
      : float(0);
  const swell = stone
      ? vec3(l0.sub(lie(P.xz.add(vec2(0.03, 0)))), 0, l0.sub(lie(P.xz.add(vec2(0, 0.03)))))
          .div(0.03)
          .clamp(-6, 6)
          .mul(0.035)
          .mul(smoothstep(0.45, 0.85, up))
      : null,
    deep = (size * 0.0024 * (o.bump ?? 1)) / span(o.layer)[1];
  if (byUv) m.normalNode = relief(a.a.mul(deep * 2).add(b.a.mul(deep)), normalViewGeometry);
  else
    m.normalNode = normalize(
      bumps(
        P.div(size * 0.31).add(0.37),
        n,
        L0,
        up
          .mul(stone ? -0.8 : 0)
          .add(1)
          .mul(deep),
        normalViewGeometry,
      ).xyz.add(cameraViewMatrix.mul(vec4(swell ?? vec3(0), 0)).xyz),
    );
  const Nw = normalWorld,
    V = normalize(cameraPosition.sub(P)),
    w = float(o.wet ?? 0.7);
  c = c
    .mul(pool.mul(0.45).oneMinus())
    .mul(up.mul(stone ? 0.5 : 0).oneMinus())
    .mul(aux.x.mul(0.25).oneMinus())
    .mul(bulk.mul(0.3).add(0.75));
  const rough = clamp(
    mix(float(0.85), float(0.42), w)
      .sub(grain.sub(0.5).mul(0.22))
      .sub(pool.mul(0.2))
      .sub(run.mul(0.14))
      .add(grow.mul(0.12)),
    0.09,
    1,
  ).toVar();
  m.metalness = 0;
  m.ior = o.ior ?? 1.6;
  m.colorNode = c.mul(aux.y.mul(0.65).add(0.35));
  m.roughnessNode = rough;
  // the clean pale line along an edge he can walk on, and broken moonlight behind it: always seen against the light, brightest at a low angle
  const R = reflect(V.negate(), Nw),
    streak = stone
      ? hump('moss', vec2(P.x.mul(0.42).add(P.y.mul(0.3)), P.z.mul(0.9).sub(P.y.mul(0.25))), 0.6)
      : float(0),
    slant = smoothstep(0.97, 0.7, n.y),
    tilt = smoothstep(0.18, 0.5, R.y)
      .mul(smoothstep(0.25, -0.45, R.z))
      .mul(
        mix(
          float(1),
          smoothstep(0.3, 1.0, streak.mul(0.45).add(grain.mul(0.6))).mul(smoothstep(2, 3.4, P.y).mul(3).add(1.1)),
          slant,
        ),
      ),
    crest = smoothstep(0.56, 0.72, l0.add(grain.sub(0.5).mul(0.12))),
    gleam = stone
      ? tilt
          .mul(0.6)
          .add(crest.mul(0.55).mul(smoothstep(0.75, 0.95, n.y)))
          .mul(smoothstep(0.2, 0.6, n.y))
          .mul(
            stain
              .mul(0.35)
              .add(smoothstep(0.25, 0.7, hump('moss', P.xz.div(vec2(5.3, 2.7)).add(0.77), 2)).mul(0.95))
              .add(0.1),
          )
          .toVar()
      : float(0),
    rimlit = stone
      ? aux.z
          .mul(aux.z.lessThan(1.5).select(float(1), float(0)))
          .mul(smoothstep(0.35, 0.75, n.y))
          .mul(smoothstep(0.35, 0.95, grain).mul(1.3).add(0.12))
      : float(0);
  const wetlight = warm(
    P,
    Nw,
    V,
    c.mul(o.dull ?? 1).add(stone ? 0.018 : 0.004),
    pow(rough.oneMinus(), 2)
      .mul(0.55 * (o.warm ?? 1))
      .add(gleam.mul(1.7)),
    stone ? up.mul(up).mul(pool.mul(0.22).add(crest.mul(0.3)).add(0.07)) : float(0),
  );
  m.emissiveNode = rgb('#86a6e2')
    .mul(gleam.mul(0.62 * (o.gleam ?? 1)).add(rimlit.mul(o.edge ?? 0.2)))
    .add(wetlight.mul(aux.y.mul(0.5).add(0.5)));
  if (o.logs)
    m.emissiveNode = m.emissiveNode.add(
      rgb('#c9a58c').mul(
        smoothstep(-0.325, -0.283, P.y)
          .mul(smoothstep(-0.2, -0.28, P.y))
          .mul(grain.mul(0.8).add(0.2))
          .mul(0.13),
      ),
    );
  if (o.more) m.emissiveNode = m.emissiveNode.add(o.more({ P, Nw, V, c }));
  m.aoNode = aux.y;
  return m;
}

// ---------------------------------------------------------------- solids
export const hyp = Math.hypot,
  lerp = (a, b, t) => a + (b - a) * t,
  sat = (x) => Math.min(1, Math.max(0, x)),
  step3 = (a, b, x) => {
    const t = sat((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
/** Both, with an edge rounded by r. */ export const both = (a, b, r) =>
  Math.min(-r, Math.max(a, b)) + hyp(Math.max(a + r, 0), Math.max(b + r, 0));
/** Either, melted together over r. */ export const either = (a, b, r) => {
  const h = Math.max(r - Math.abs(a - b), 0) / r;
  return Math.min(a, b) - h * h * r * 0.25;
};
/** A line of heights: straight between its points, a little eased where they meet. */
export const heights = (pts, ease = 0.18) => {
  const f = (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++)
      if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
    return pts[pts.length - 1][1];
  };
  return (x) => (f(x - ease) + f(x + ease) + 2 * f(x)) / 4;
};
/** The skin of a solid (d < 0 inside), as a smooth mesh of about this cell size. aux: growth(p, n), how open to the sky it is, how much of an edge it is. */
export function nets(d, box, cell, growth = () => 0) {
  const [x0, y0, z0, x1, y1, z1] = box,
    nx = Math.ceil((x1 - x0) / cell) + 1,
    ny = Math.ceil((y1 - y0) / cell) + 1,
    nz = Math.ceil((z1 - z0) / cell) + 1,
    S = new Float32Array(nx * ny * nz),
    id = new Int32Array(nx * ny * nz).fill(-1),
    P = [],
    I = [],
    sx = 1,
    sy = nx,
    sz = nx * ny;
  for (let k = 0, q = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx;) {
        const v = d(x0 + i * cell, y0 + j * cell, z0 + k * cell);
        S[q++] = v;
        i++;
        let far = Math.floor((Math.abs(v) / cell) * 0.6) - 1;
        while (far-- > 0 && i < nx) {
          S[q++] = v;
          i++;
        }
      } // far from the skin: skip along
  const E = [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ],
    O = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const q = i + j * sy + k * sz;
        let m = 0;
        for (let c = 0; c < 8; c++) if (S[q + O[c]] < 0) m |= 1 << c;
        if (!m || m === 255) continue;
        let X = 0,
          Y = 0,
          Z = 0,
          n = 0;
        for (const [a, b] of E) {
          if (((m >> a) & 1) === ((m >> b) & 1)) continue;
          const va = S[q + O[a]],
            t = va / (va - S[q + O[b]]);
          X += lerp(a & 1, b & 1, t);
          Y += lerp((a >> 1) & 1, (b >> 1) & 1, t);
          Z += lerp((a >> 2) & 1, (b >> 2) & 1, t);
          n++;
        }
        id[q] = P.length / 3;
        P.push(x0 + (i + X / n) * cell, y0 + (j + Y / n) * cell, z0 + (k + Z / n) * cell);
      }
  const quad = (a, b, c, e, flip) => {
    if (a < 0 || b < 0 || c < 0 || e < 0) return;
    if (flip) I.push(a, c, b, a, e, c);
    else I.push(a, b, c, a, c, e);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const q = i + j * sy + k * sz,
          s = S[q] < 0;
        if (s !== S[q + sx] < 0) quad(id[q - sy - sz], id[q - sz], id[q], id[q - sy], !s);
        if (s !== S[q + sy] < 0) quad(id[q - sx - sz], id[q - sx], id[q], id[q - sz], !s);
        if (s !== S[q + sz] < 0) quad(id[q - sx - sy], id[q - sy], id[q], id[q - sx], !s);
      }
  const n = P.length / 3,
    pos = new Float32Array(P),
    N = new Float32Array(n * 3),
    A = new Float32Array(n * 3),
    e = cell * 0.5;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3],
      y = pos[i * 3 + 1],
      z = pos[i * 3 + 2],
      a = d(x + e, y - e, z - e),
      b = d(x - e, y - e, z + e),
      c = d(x - e, y + e, z - e),
      f = d(x + e, y + e, z + e);
    let X = a - b - c + f,
      Y = -a - b + c + f,
      Z = -a + b - c + f;
    const l = hyp(X, Y, Z) || 1;
    X /= l;
    Y /= l;
    Z /= l;
    const v = (a + b + c + f) / 4;
    pos[i * 3] -= X * v;
    pos[i * 3 + 1] -= Y * v;
    pos[i * 3 + 2] -= Z * v;
    N.set([X, Y, Z], i * 3);
    const w = 0.5;
    A.set(
      [
        growth(x, y, z, Y),
        sat(0.12 + d(x + X * w, y + Y * w + 0.1, z + Z * w) / w),
        sat(1.15 + d(x - X * 0.3, y - Y * 0.3, z - Z * 0.3) / 0.3),
      ],
      i * 3,
    );
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(N, 3));
  g.setAttribute('aux', new BufferAttribute(A, 3));
  g.setIndex(I);
  return g;
}
/** A ball smaller than this is two or three pixels: eight triangles do, a little bigger so that it covers as much. */
const TINY = 0.022;
/** Many small balls in one mesh. list: { p: [x, y, z], r, s?: [sx, sy, sz], k?: number }. mid: middle and size; own: a number of its own, and k. */
export function balls(list, detail = 1) {
  const solid = (g) => {
      const b = mergeVertices(g.deleteAttribute('uv').deleteAttribute('normal'), 1e-4);
      return { at: b.attributes.position, n: b.attributes.position.count, corners: b.index.array };
    },
    round = solid(new IcosahedronGeometry(1, detail)),
    plain = solid(new OctahedronGeometry(1.2)),
    shape = list.map((o) => (o.r < TINY ? plain : round)),
    n = shape.reduce((s, b) => s + b.n, 0),
    P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    M = new Float32Array(n * 4),
    W = new Float32Array(n * 2),
    I = new Uint32Array(shape.reduce((s, b) => s + b.corners.length, 0));
  let from = 0,
    corner = 0;
  list.forEach((o, i) => {
    const s = o.s ?? [1, 1, 1],
      own = (Math.sin(i * 78.233 + 1.7) * 43758.5453) % 1,
      b = shape[i];
    for (let v = 0; v < b.n; v++) {
      const q = from + v,
        x = b.at.getX(v),
        y = b.at.getY(v),
        z = b.at.getZ(v);
      P.set([o.p[0] + x * o.r * s[0], o.p[1] + y * o.r * s[1], o.p[2] + z * o.r * s[2]], q * 3);
      const l = hyp(x / s[0], y / s[1], z / s[2]);
      N.set([x / s[0] / l, y / s[1] / l, z / s[2] / l], q * 3);
      M.set([...o.p, o.r], q * 4);
      W.set([Math.abs(own), o.k ?? 0], q * 2);
    }
    for (const c of b.corners) I[corner++] = c + from;
    from += b.n;
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('normal', new BufferAttribute(N, 3));
  g.setAttribute('mid', new BufferAttribute(M, 4));
  g.setAttribute('own', new BufferAttribute(W, 2));
  g.setIndex(new BufferAttribute(I, 1));
  return g;
}
export const pts = (l) => l.map((p) => new Vector3(...p));
