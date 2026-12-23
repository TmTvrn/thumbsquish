/**
 * Shapes with thumbs in them. Everything is made once, when a place is built.
 *   slab(...)     a thick piece cut from a side view, with a rounded, dented front: ground, ledges, cliffs, a hollow with holes in it, a cave cut open
 *   boulder(...)     a ball pushed out of shape      strand(...)  a tube along points       rope(...)  three twisted strands      join(...)  many into one mesh
 *   spots(...)    places on a surface to plant things at        planted(...)  one small shape at many places
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  InstancedMesh,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/noise';
export const v3 = (x, y, z = 0) => new Vector3(x, y, z);
/** The same dice every time. */
export const dice = (seed = 1) => rng((seed * 2654435761) >>> 0);
const X1 = 374761393,
  Y1 = 668265263,
  Z1 = 2147483647 ^ 0x5bd1e995,
  /** a number for every corner of the grid, -1..1 */ corner = (h) => {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  },
  ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
/** Smooth noise, -1..1, about one bump per unit. Asked hundreds of thousands of times while a place is built: hence written out. */
export function noise(x, y, z = 0) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z),
    u = ease(x - X),
    v = ease(y - Y),
    w = ease(z - Z),
    p = 1 - u,
    q = 1 - v,
    x0 = Math.imul(X, X1),
    x1 = Math.imul(X + 1, X1),
    y0 = Math.imul(Y, Y1),
    y1 = Math.imul(Y + 1, Y1),
    z0 = Math.imul(Z, Z1),
    near =
      q * (p * corner(x0 ^ y0 ^ z0) + u * corner(x1 ^ y0 ^ z0)) +
      v * (p * corner(x0 ^ y1 ^ z0) + u * corner(x1 ^ y1 ^ z0));
  if (w === 0) return near;
  const z1 = Math.imul(Z + 1, Z1);
  return (
    (1 - w) * near +
    w *
      (q * (p * corner(x0 ^ y0 ^ z1) + u * corner(x1 ^ y0 ^ z1)) +
        v * (p * corner(x0 ^ y1 ^ z1) + u * corner(x1 ^ y1 ^ z1)))
  );
}
export const fbm = (x, y, z = 0, n = 3) => {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < n; i++) {
    s += a * noise(x, y, z);
    x = x * 2.03 + 7.1;
    y = y * 2.03 + 3.7;
    z = z * 2.03 + 1.3;
    a *= 0.5;
  }
  return s * 1.15;
};
/** Points along a smooth closed (or open) line through these. */
export const curve = (pts, step = 0.12, closed = true) => {
  const c = new CatmullRomCurve3(
      pts.map((p) => v3(...p)),
      closed,
      'centripetal',
    ),
    n = Math.max(8, Math.ceil(c.getLength() / step));
  return c
    .getSpacedPoints(n)
    .slice(0, closed ? n : n + 1)
    .map((p) => [p.x, p.y]);
};
/** How far (x, y) is from a closed line: negative inside. */
export function outline(poly) {
  const n = poly.length;
  return (x, y) => {
    let d = Infinity,
      inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = poly[i],
        [bx, by] = poly[j],
        ex = bx - ax,
        ey = by - ay,
        wx = x - ax,
        wy = y - ay,
        t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))),
        dx = wx - ex * t,
        dy = wy - ey * t;
      d = Math.min(d, dx * dx + dy * dy);
      if (ay > y !== by > y && x < (ex * (y - ay)) / (ey || 1e-9) + ax) inside = !inside;
    }
    d = Math.sqrt(d);
    return inside ? -d : d;
  };
}

export interface Slab {
  /** its edge, side view, going round once. Joined smoothly (sharp: true for straight lines). A function (x, y) => distance, negative inside, works too: then give `box` */
  edge: [number, number][] | ((x: number, y: number) => number);
  box?: [number, number, number, number];
  sharp?: boolean;
  /** holes through it, front to back */ holes?: [number, number][][];
  /** z of its front (toward us) and back */ front: number;
  back: number;
  /** how far in from the edge the front curves away (0.5), and the size of a facet (0.12) */ round?: number;
  cell?: number;
  /** dents and thumb marks: how deep (0.06), how many units each (0.9) */ dents?: number;
  dent?: number;
  /** a slower swelling of the front (0.15), each about so many units (3) */ heave?: number;
  wave?: number;
  /** how deep each point lies for strata(): given (x, y, inside: distance in from the edge, z). Default: distance in from the edge, wavy */ band?: (
    x: number,
    y: number,
    inside: number,
    z: number,
  ) => number;
  /** more relief of your own, in units outwards */ carve?: (x: number, y: number, z: number, band: number) => number;
  seed?: number;
}
/** Attributes: position, normal, band. Lies where you drew it: no need to move it. */
export function slab(o: Slab): BufferGeometry {
  const cell = o.cell ?? 0.12,
    R = o.round ?? 0.5,
    sd = [],
    sm = (q) => (o.sharp ? q : curve(q, cell));
  let box = o.box;
  if (typeof o.edge === 'function') sd.push(o.edge);
  else {
    const p = sm(o.edge);
    sd.push(outline(p));
    box ??= [
      Math.min(...p.map((q) => q[0])),
      Math.min(...p.map((q) => q[1])),
      Math.max(...p.map((q) => q[0])),
      Math.max(...p.map((q) => q[1])),
    ];
  }
  const cut = (o.holes ?? []).map((h) => outline(sm(h))),
    d = (x, y) => {
      let v = sd[0](x, y);
      for (const c of cut) v = Math.max(v, -c(x, y));
      return v;
    },
    s = (o.seed ?? 1) * 17.3;
  const x0 = box[0] - cell,
    y0 = box[1] - cell,
    nx = Math.ceil((box[2] - box[0]) / cell) + 3,
    ny = Math.ceil((box[3] - box[1]) / cell) + 3,
    D = new Float32Array(nx * ny),
    id = new Int32Array(nx * ny).fill(-1),
    P = [],
    B = [],
    I = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[j * nx + i] = d(x0 + i * cell, y0 + j * cell);
  const put = (i, j) => {
    const k = j * nx + i;
    if (id[k] >= 0) return id[k];
    let x = x0 + i * cell,
      y = y0 + j * cell,
      q = D[k];
    if (q > -cell * 0.35)
      for (let n = 0; n < 4 && Math.abs(q) > 1e-4; n++) {
        const e = 0.01,
          gx = d(x + e, y) - d(x - e, y),
          gy = d(x, y + e) - d(x, y - e),
          l = Math.hypot(gx, gy) || 1;
        x -= (gx / l) * q;
        y -= (gy / l) * q;
        q = d(x, y);
      }
    const t = Math.min(1, Math.max(0, -q / R));
    P.push([x, y, o.front - R * (1 - Math.sqrt(Math.max(0, 1 - (1 - t) ** 2))), Math.max(0, -q)]);
    return (id[k] = P.length - 1);
  };
  const lim = cell * 0.62;
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i,
        q = [D[a], D[a + 1], D[a + nx + 1], D[a + nx]],
        ok = q.map((v) => v < lim),
        n = ok.filter(Boolean).length;
      if (n < 3 || Math.min(...q) > -cell * 0.05) continue;
      const c = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ];
      if (n === 4) {
        const [A, b, C, E] = c.map((p) => put(...p));
        if ((i + j) & 1) I.push(A, b, C, A, C, E);
        else I.push(A, b, E, b, C, E);
      } else I.push(...c.filter((_, k) => ok[k]).map((p) => put(...p)));
    }
  // the sides: from every open edge of the front straight back
  const seen = new Map();
  for (let i = 0; i < I.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = I[i + k],
        b = I[i + ((k + 1) % 3)],
        key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (seen.has(key)) seen.set(key, null);
      else seen.set(key, [a, b]);
    }
  const depth = o.front - R - o.back,
    rows = Math.max(1, Math.round(depth / Math.max(cell * 1.6, depth / 24))),
    side = new Map(),
    down = (a) => {
      if (!side.has(a)) {
        const l = [a];
        for (let r = 1; r <= rows; r++) {
          P.push([P[a][0], P[a][1], P[a][2] + (o.back - P[a][2]) * (r / rows), 0]);
          l.push(P.length - 1);
        }
        side.set(a, l);
      }
      return side.get(a);
    };
  for (const e of seen.values())
    if (e) {
      const A = down(e[0]),
        C = down(e[1]);
      for (let r = 0; r < rows; r++) I.push(A[r], A[r + 1], C[r], C[r], A[r + 1], C[r + 1]);
    }
  const g = new BufferGeometry(),
    pos = new Float32Array(P.length * 3);
  P.forEach((p, i) => pos.set(p.slice(0, 3), i * 3));
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const N = g.attributes.normal,
    w = o.wave ?? 3,
    k = o.dent ?? 0.9,
    band = o.band ?? ((x, y, q, z) => q + 0.16 * fbm(x * 0.7 + s, y * 0.7, z * 0.5));
  for (let i = 0; i < P.length; i++) {
    const [x, y, z, q] = P[i],
      b = band(x, y, q, z),
      h =
        (o.heave ?? 0.15) * noise(x / w + s, y / w, z / w) * Math.min(1, q / R) +
        (o.dents ?? 0.06) * fbm(x / k + s, y / k, z / k, 4) +
        (o.carve?.(x, y, z, b) ?? 0);
    B.push(b);
    pos[i * 3] += N.getX(i) * h;
    pos[i * 3 + 1] += N.getY(i) * h;
    pos[i * 3 + 2] += N.getZ(i) * h;
  }
  g.setAttribute('band', new BufferAttribute(new Float32Array(B), 1));
  g.computeVertexNormals();
  return g;
}
/** A ball, radii r, pushed about by noise. `band`: how far from its top, so strata() works on it. */
export function boulder(
  r: number | [number, number, number],
  o: { seed?: number; rough?: number; scale?: number; detail?: number } = {},
): BufferGeometry {
  const q = o.detail ?? 48,
    g = mergeVertices(
      new SphereGeometry(1, q, Math.round(q * 0.6)).deleteAttribute('uv').deleteAttribute('normal'),
      1e-5,
    ),
    a = g.attributes.position,
    R = Array.isArray(r) ? r : [r, r, r],
    s = (o.seed ?? 1) * 5.7,
    k = o.scale ?? 1.4,
    b = new Float32Array(a.count);
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i),
      d = 1 + (o.rough ?? 0.1) * fbm(x * k + s, y * k, z * k, 3) * 1.6;
    a.setXYZ(i, x * d * R[0], y * d * R[1], z * d * R[2]);
    b[i] = R[1] - a.getY(i);
  }
  g.setAttribute('band', new BufferAttribute(b, 1));
  g.computeVertexNormals();
  return g;
}
/** A tube along points. r: a number, or a function of 0..1 along it. uv in units: u round it, v along it (so matter({ by: 'uv' }) has its grain right). Ends are rounded. */
export function strand(
  pts,
  r: number | ((t: number) => number),
  o: { sides?: number; step?: number; bark?: number; seed?: number; closed?: boolean } = {},
): BufferGeometry {
  const c = Array.isArray(pts)
      ? new CatmullRomCurve3(
          pts.map((p) => (p.isVector3 ? p : v3(...p))),
          !!o.closed,
          'centripetal',
        )
      : pts,
    L = c.getLength(),
    n = Math.max(3, Math.ceil(L / (o.step ?? 0.12))),
    m = o.sides ?? 10,
    F = c.computeFrenetFrames(n, !!o.closed),
    P = [],
    U = [],
    I = [],
    f = typeof r === 'function' ? r : () => r,
    s = (o.seed ?? 1) * 3.1,
    caps = o.closed ? 0 : 3,
    rows = [];
  for (let i = -caps; i <= n + caps; i++) {
    const t = Math.min(1, Math.max(0, i / n)),
      e = i < 0 ? -i / caps : i > n ? (i - n) / caps : 0;
    rows.push([t, i < 0 ? -1 : i > n ? 1 : 0, e]);
  }
  for (const [t, end, e] of rows) {
    const p = c.getPointAt(t),
      k = Math.round(t * n),
      T = c.getTangentAt(t),
      q = f(t),
      a = Math.sqrt(Math.max(0.0004, 1 - e * e));
    if (end) p.addScaledVector(T, end * e * q);
    for (let j = 0; j <= m; j++) {
      const w = (j / m) * Math.PI * 2,
        d = q * a * (1 + (o.bark ?? 0) * fbm(Math.cos(w) * 1.5 + s, Math.sin(w) * 1.5, t * L * 1.2));
      const x = Math.cos(w) * d,
        y = Math.sin(w) * d,
        A = F.normals[k],
        Bn = F.binormals[k];
      P.push(p.x + A.x * x + Bn.x * y, p.y + A.y * x + Bn.y * y, p.z + A.z * x + Bn.z * y);
      U.push((j / m) * Math.PI * 2 * q, t * L);
    }
  }
  const R = rows.length;
  for (let i = 0; i < R - 1; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1;
      I.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < R; i++) {
    const a = i * (m + 1),
      b = a + m,
      n3 = v3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, n3.x, n3.y, n3.z);
    N.setXYZ(b, n3.x, n3.y, n3.z);
  }
  return g;
}
/** Three strands twisted round each other. r: how thick the whole rope is (radius). */
export function rope(pts, r = 0.07, o: { turns?: number; slack?: number } = {}): BufferGeometry {
  const c = new CatmullRomCurve3(
      pts.map((p) => (p.isVector3 ? p : v3(...p))),
      false,
      'centripetal',
    ),
    L = c.getLength(),
    n = Math.max(10, Math.ceil(L / (r * 0.75))),
    F = c.computeFrenetFrames(n),
    S = Array.from({ length: n + 1 }, (_, i) => c.getPointAt(i / n)),
    k = (o.turns ?? 1 / (r * 7)) * Math.PI * 2 * (L / n);
  return join(
    [0, 1, 2].map((q) =>
      strand(
        S.map((p, i) => {
          const a = i * k + (q * Math.PI * 2) / 3;
          return p
            .clone()
            .addScaledVector(F.normals[i], Math.cos(a) * r * 0.52)
            .addScaledVector(F.binormals[i], Math.sin(a) * r * 0.52);
        }),
        r * 0.6,
        { sides: 7, step: r * 0.8 },
      ),
    ),
  );
}
/** One geometry from many (same attributes). Give [geometry, Matrix4 | [x, y, z]] to place them. */
export const join = (list): BufferGeometry =>
  mergeGeometries(
    list.map((q) => {
      if (!Array.isArray(q)) return q;
      const [g, m] = q;
      return g.clone().applyMatrix4(m.isMatrix4 ? m : new Matrix4().makeTranslation(...m));
    }),
    false,
  );
export interface SpotOn {
  p: Vector3;
  n: Vector3;
  band: number;
  r: number;
}
/** n random places on a surface, evenly over its area, kept where `keep` says so. Same seed, same places. */
export function spots(g: BufferGeometry, n: number, keep: (s: SpotOn) => boolean = () => true, seed = 1): SpotOn[] {
  const d = dice(seed),
    P = g.attributes.position,
    N = g.attributes.normal,
    B = g.attributes.band,
    I = g.index,
    T = I.count / 3,
    a = v3(0, 0),
    b = v3(0, 0),
    c = v3(0, 0),
    S = new Float32Array(T);
  let sum = 0;
  for (let i = 0; i < T; i++) {
    a.fromBufferAttribute(P, I.getX(i * 3));
    b.fromBufferAttribute(P, I.getX(i * 3 + 1));
    c.fromBufferAttribute(P, I.getX(i * 3 + 2));
    sum += b.sub(a).cross(c.sub(a)).length();
    S[i] = sum;
  }
  const out = [];
  for (let t = 0; t < n * 12 && out.length < n; t++) {
    const w = d() * sum;
    let lo = 0,
      hi = T - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (S[m] < w) lo = m + 1;
      else hi = m;
    }
    let u = d(),
      v = d();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const k = [0, 1, 2].map((q) => I.getX(lo * 3 + q)),
      W = [1 - u - v, u, v],
      p = v3(0, 0),
      nn = v3(0, 0);
    let bb = 0;
    k.forEach((q, i) => {
      p.addScaledVector(a.fromBufferAttribute(P, q), W[i]);
      nn.addScaledVector(b.fromBufferAttribute(N, q), W[i]);
      if (B) bb += B.getX(q) * W[i];
    });
    const s = { p, n: nn.normalize(), band: bb, r: d() };
    if (keep(s)) out.push(s);
  }
  return out;
}
/** One small shape at many places, standing on the surface (its +y is out), turned any way, sizes between a and b. One draw call. */
export function planted(
  g: BufferGeometry,
  m,
  at: SpotOn[],
  size: [number, number] = [0.8, 1.2],
  seed = 1,
  sink = 0,
): InstancedMesh {
  const d = dice(seed),
    M = new InstancedMesh(g, m, Math.max(1, at.length)),
    Q = new Quaternion(),
    T = new Quaternion(),
    X = new Matrix4(),
    up = v3(0, 1);
  at.forEach((s, i) => {
    Q.setFromUnitVectors(up, s.n);
    T.setFromAxisAngle(up, d() * 6.283);
    const k = size[0] + (size[1] - size[0]) * s.r;
    X.compose(s.p.clone().addScaledVector(s.n, -sink * k), Q.multiply(T), v3(k, k * (0.85 + 0.3 * d()), k));
    M.setMatrixAt(i, X);
  });
  M.count = at.length;
  M.castShadow = M.receiveShadow = true;
  M.frustumCulled = false;
  return M;
}
