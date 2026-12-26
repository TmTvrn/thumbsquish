/**
 * A low grey-green felt. One mesh for a whole place.
 * Many overlapping pieces that melt into one carpet: each a flat swelling with a frayed edge and ten little combs on it, which the shader cuts into fine blunt tufts. 27 triangles a piece.
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { LAYERS, MEAN } from '../materials/textures';
import { tri } from '../materials/matter';
import { dice, noise, type SpotOn } from '../sculpt';
import { rgb } from '../materials/living';
const {
  attribute,
  clamp,
  dot,
  float,
  fwidth,
  length,
  mix,
  normalViewGeometry,
  normalWorldGeometry,
  positionGeometry,
  positionLocal,
  smoothstep,
  uniform,
  varying,
  vec2,
  vec3,
} = TSL as any;
const COMBS = 10,
  v = (x, y, z) => new Vector3(x, y, z);

/** One piece of the carpet, radius 1: a low swelling with a frayed edge, and combs of fine tufts all over it, some hanging out over the edge. `leaf`: across -1..1, along 0..1 (the swelling: out from its middle), and 0 for the swelling or 1 + a random number for a comb. */
function cushion(seed: number) {
  const d = dice(seed),
    P = [],
    N = [],
    L = [],
    I = [],
    put = (p, n, l) => {
      P.push(p.x, p.y, p.z);
      N.push(n.x, n.y, n.z);
      L.push(...l);
      return P.length / 3 - 1;
    },
    up = v(0, 1, 0);
  const top = put(v(0.08, 0.2, -0.05), up, [0, 0, 0]),
    rim = Array.from({ length: 7 }, (_, i) => {
      const a = ((i + 0.6 * d()) / 7) * 6.283,
        r = 0.95 + 0.25 * d();
      return put(v(Math.cos(a) * r, -0.32, Math.sin(a) * r), v(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), [
        Math.cos(a),
        1,
        0,
      ]);
    });
  for (let i = 0; i < 7; i++) I.push(top, rim[(i + 1) % 7], rim[i]);
  for (let i = 0; i < COMBS; i++) {
    const t = (i + 0.5) / COMBS,
      r = 0.92 * Math.sqrt(t),
      a = i * 2.39996 + d() * 0.8,
      at = v(Math.cos(a) * r, 0.17 * (1 - r * r) - 0.03, Math.sin(a) * r),
      turn = a + 1.5708 + (d() - 0.5) * 1.5,
      side = v(Math.cos(turn), 0, Math.sin(turn)),
      out = v(Math.cos(a), 0, Math.sin(a)),
      lean = 0.35 + 0.95 * d(),
      dir = up
        .clone()
        .addScaledVector(out, lean * (0.5 + 0.6 * r))
        .normalize();
    const w = 0.4 + 0.16 * d(),
      h = (0.3 + 0.24 * d()) * (1 - 0.3 * r),
      k = 1 + d() * 0.98,
      n = up
        .clone()
        .addScaledVector(out, 0.28 * r)
        .normalize(),
      q = [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) =>
        put(
          at
            .clone()
            .addScaledVector(side, x * w * (0.86 + 0.22 * y))
            .addScaledVector(dir, y * h),
          n,
          [x, y, k],
        ),
      );
    I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('leaf', new BufferAttribute(new Float32Array(L), 3));
  g.setIndex(I);
  return g;
}
/** Colours: the gaps, the body, the tips, and what it turns to where it is old and sunny. */
export interface MossLook {
  deep?: string;
  mid?: string;
  tip?: string;
  old?: string;
}
function material(o: MossLook, him) {
  const m = new MeshStandardNodeMaterial(),
    leaf = varying(attribute('leaf', 'vec3')),
    own = varying(attribute('own', 'vec4')),
    x = leaf.x,
    y = leaf.y,
    comb = leaf.z.greaterThan(0.5),
    k = leaf.z.sub(1).mul(43);
  // colour comes from the place, not from the piece, so that no piece shows: fine grain, and slow drifts from grey-green to straw
  const at = positionLocal,
    t = tri(at.mul(1.15), normalWorldGeometry, float(LAYERS.indexOf('moss'))).toVar(),
    slow = tri(at.mul(0.21).add(0.37), normalWorldGeometry, float(LAYERS.indexOf('moss'))).a.toVar(),
    lobe = tri(at.mul(0.52).add(0.11), normalWorldGeometry, float(LAYERS.indexOf('moss'))).a.toVar(),
    r = dot(t.rgb.div(vec3(...MEAN.moss.map((q) => q ** 2.2))), vec3(0.333)).toVar();
  // a comb: six blunt little tufts, each its own height. From far away it is simply thinner toward the top
  const u = x.mul(3).add(y.mul(x).mul(0.5)).add(k).toVar(),
    cell = u.floor(),
    chance = cell.mul(12.9898).add(k.mul(7.13)).sin().mul(43758.5453).fract().toVar(),
    high = mix(float(0.45), float(1), chance).mul(float(1).sub(x.abs().pow(4).mul(0.55))),
    tuft = clamp(float(1).sub(y.div(high)), 0, 1)
      .pow(0.3)
      .mul(0.5)
      .sub(
        u
          .fract()
          .sub(0.5)
          .add(y.mul(chance.sub(0.5)).mul(0.4))
          .abs(),
      )
      .toVar(),
    px = fwidth(x.mul(3)).max(fwidth(y).mul(1.6)).toVar(),
    blade = clamp(tuft.div(px.max(0.03)).add(0.6), 0, 1),
    far = smoothstep(0.5, 1.4, px);
  const fray = clamp(float(1.02).sub(y).add(t.a.sub(0.5).mul(1.1)).mul(3.2), 0, 1),
    alpha = comb.select(mix(blade, smoothstep(0.35, 1, y.div(high.mul(0.4).add(0.6))).oneMinus(), far), fray);
  const lit = comb
      .select(
        y.mul(0.8).add(chance.mul(0.25)),
        smoothstep(0.3, 0.75, t.a)
          .mul(0.42)
          .mul(float(1.15).sub(y.mul(0.5))),
      )
      .toVar(),
    age = clamp(own.z.add(slow.sub(0.5).mul(1.1)).add(comb.select(chance.sub(0.6).mul(0.7), 0)), 0, 1);
  const mid = mix(rgb(o.mid ?? '#505a42'), rgb(o.old ?? '#766c42'), age.mul(0.7)),
    tip = mix(rgb(o.tip ?? '#959370'), rgb('#b39f68'), age.mul(0.8));
  let c = mix(rgb(o.deep ?? '#1d2621'), mid, smoothstep(0, 0.5, lit));
  c = mix(c, tip, smoothstep(0.55, 1.05, lit))
    .mul(mix(float(1), r, 0.45))
    .mul(mix(float(0.55), float(1.15), smoothstep(0.22, 0.68, lobe)))
    .mul(own.w.mul(0.65).add(0.55));
  m.colorNode = c;
  m.roughness = 0.95;
  m.metalness = 0;
  m.side = DoubleSide;
  m.normalNode = normalViewGeometry;
  m.opacityNode = alpha;
  m.alphaToCoverage = true;
  m.maskShadowNode = alpha.greaterThan(0.5);
  // it lies down where he stands and leans away from him
  const away = positionLocal.sub(him),
    near = smoothstep(0.1, 0.75, length(away.mul(vec3(1, 0.8, 0.8))))
      .oneMinus()
      .mul(clamp(positionGeometry.y.add(0.1), 0, 1));
  m.positionNode = positionLocal.add(vec3(away.x.sign().mul(0.07), -0.06, 0).mul(near));
  return m;
}
/** The mesh alone, not yet placed: big ones wear it too. at: [matrix, thickness 0..1, age 0..1] */
export function mossMesh(
  at: [Matrix4, number, number][],
  o: MossLook & { seed?: number } = {},
  him = uniform(new Vector3(0, -999, 0)),
) {
  const g = cushion(o.seed ?? 1),
    d = dice((o.seed ?? 1) + 40),
    own = new Float32Array(Math.max(1, at.length) * 4),
    M = new InstancedMesh(g, material(o, him), Math.max(1, at.length));
  at.forEach(([m, thick, age, high = 0.7], i) => {
    M.setMatrixAt(i, m);
    own.set([d(), thick, age, high], i * 4);
  });
  g.setAttribute('own', new InstancedBufferAttribute(own, 4));
  M.count = at.length;
  M.frustumCulled = false;
  M.castShadow = M.receiveShadow = true;
  return M;
}
/** How a cushion sits: its foot sunk a little, leaning up from a wall, turned any way. */
export function sit(p: Vector3, n: Vector3, r: number, d: () => number, up = 0.22) {
  const Q = new Quaternion().setFromUnitVectors(
      v(0, 1, 0),
      n
        .clone()
        .addScaledVector(v(0, 1, 0), up)
        .normalize(),
    ),
    T = new Quaternion().setFromAxisAngle(v(0, 1, 0), d() * 6.283);
  return new Matrix4().compose(
    p.clone().addScaledVector(n, -0.05 * r),
    Q.multiply(T),
    v(r * (0.8 + 0.5 * d()), r * (0.55 + 1.0 * d() * d() + 0.15), r * (0.8 + 0.5 * d())),
  );
}

export function moss(places: SpotOn[], o: { size?: [number, number]; seed?: number } & MossLook = {}) {
  const [a, b] = o.size ?? [0.07, 0.2],
    d = dice((o.seed ?? 1) + 7),
    list = places.length > 1500 ? places.filter((_, i) => i % Math.ceil(places.length / 1500) === 0) : places;
  // how many others are close by: the middle of a patch is thick, its edge is small
  const R = b * 2.4,
    cells = new Map(),
    key = (x, y, z) => `${Math.floor(x / R)},${Math.floor(y / R)},${Math.floor(z / R)}`;
  for (const s of list) {
    const k = key(s.p.x, s.p.y, s.p.z);
    cells.has(k) ? cells.get(k).push(s) : cells.set(k, [s]);
  }
  const crowd = list.map((s) => {
      let n = 0;
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (let k = -1; k < 2; k++)
            for (const q of cells.get(key(s.p.x + i * R, s.p.y + j * R, s.p.z + k * R)) ?? [])
              n += Math.max(0, 1 - q.p.distanceTo(s.p) / R);
      return n;
    }),
    full = [...crowd].sort((x, y) => x - y)[Math.floor(crowd.length * 0.8)] || 1;
  // the carpet swells and sinks: lobes a hand wide, with hollows between them
  const mound = (p) =>
      Math.min(1, Math.max(0, 0.5 + 0.95 * noise(p.x / (b * 1.5) + 3.1, p.y / (b * 1.5), p.z / (b * 1.5)))),
    him = uniform(new Vector3(0, -999, 0)),
    root = mossMesh(
      list.map((s, i) => {
        const t = Math.min(1, crowd[i] / full),
          r = a + (b - a) * Math.min(1, t ** 1.3 * 0.7 + s.r * 0.35 * t + 0.05),
          age = 0.12 + 0.75 * noise(s.p.x * 0.8, s.p.y * 0.8, s.p.z * 0.8 + 5);
        const c = mound(s.p),
          lift = 0.75 * b * t * c,
          e = 0.06,
          g = v(
            mound(v(s.p.x + e, s.p.y, s.p.z)) - c,
            mound(v(s.p.x, s.p.y + e, s.p.z)) - c,
            mound(v(s.p.x, s.p.y, s.p.z + e)) - c,
          ).multiplyScalar((-0.75 * b * t) / e);
        g.addScaledVector(s.n, -g.dot(s.n));
        return [
          sit(s.p.clone().addScaledVector(s.n, lift), s.n.clone().add(g.multiplyScalar(1.3)).normalize(), r, d),
          t,
          Math.max(0, age),
          c,
        ];
      }),
      o,
      him,
    );
  let beat = -1;
  return {
    root,
    update(w, f) {
      if (f.beat === beat) return;
      beat = f.beat;
      him.value.set(w.hero.u, w.hero.y + 0.1, 0);
      root.parent && root.worldToLocal(him.value);
    },
  };
}
