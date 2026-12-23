/** src/pot/cast/mesh.ts: lumps of clay from a formula: the skin of any distance function, as an even net. */
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
export type Sdf = (x: number, y: number, z: number) => number;
export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const known = new Float64Array(32 * 32 * 32).fill(-1),
  h3 = (x: number, y: number, z: number) => {
    const near = x >= -16 && x < 16 && y >= -16 && y < 16 && z >= -16 && z < 16,
      k = near ? ((x + 16) * 32 + y + 16) * 32 + z + 16 : 0;
    if (near && known[k] >= 0) return known[k];
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453,
      r = s - Math.floor(s);
    if (near) known[k] = r;
    return r;
  }; // asked for the same few thousand corners again and again
export const noise3 = (x: number, y: number, z: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    f = x - i,
    g = y - j,
    h = z - k,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g),
    w = h * h * (3 - 2 * h),
    L = (a: number, b: number, t: number) => a + (b - a) * t;
  return (
    L(
      L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v),
      L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v),
      w,
    ) *
      2 -
    1
  );
};
export const capsule = (x: number, y: number, z: number, a: number[], b: number[], ra: number, rb: number) => {
  const bx = b[0] - a[0],
    by = b[1] - a[1],
    bz = b[2] - a[2],
    px = x - a[0],
    py = y - a[1],
    pz = z - a[2],
    t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
};

/** Surface nets: one point in every cell the skin passes through. `cell`: how fine. */
export function skin(f: Sdf, lo: number[], hi: number[], cell: number): BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1),
    [nx, ny, nz] = n,
    V = new Float32Array(nx * ny * nz),
    at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // most of the box is far from the skin: ask once in the middle of a block, and only look closer where the skin could be in it
  const B = 3,
    reach = cell * B * 0.866 * 1.6;
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const h = (B - 1) / 2,
          mid = f(lo[0] + (i + h) * cell, lo[1] + (j + h) * cell, lo[2] + (k + h) * cell),
          far = Math.abs(mid) > reach,
          kk = Math.min(nz, k + B),
          jj = Math.min(ny, j + B),
          ii = Math.min(nx, i + B);
        for (let c = k; c < kk; c++)
          for (let b = j; b < jj; b++)
            for (let a = i; a < ii; a++)
              V[at(a, b, c)] = far ? mid : f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
      }
  const id = new Int32Array(nx * ny * nz).fill(-1),
    pos: number[] = [],
    nor: number[] = [],
    idx: number[] = [],
    e = cell * 0.35;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o0 = at(i, j, k),
          up = nx * ny,
          s0 = V[o0] < 0;
        if (
          V[o0 + 1] < 0 === s0 &&
          V[o0 + nx] < 0 === s0 &&
          V[o0 + nx + 1] < 0 === s0 &&
          V[o0 + up] < 0 === s0 &&
          V[o0 + up + 1] < 0 === s0 &&
          V[o0 + up + nx] < 0 === s0 &&
          V[o0 + up + nx + 1] < 0 === s0
        )
          continue;
        let c = 0,
          X = 0,
          Y = 0,
          Z = 0;
        for (let q = 0; q < 12; q++) {
          const ax = q >> 2,
            a = q & 1,
            b = (q >> 1) & 1,
            o = ax === 0 ? [0, a, b] : ax === 1 ? [a, 0, b] : [a, b, 0],
            p = [...o];
          p[ax] = 1;
          const v0 = V[at(i + o[0], j + o[1], k + o[2])],
            v1 = V[at(i + p[0], j + p[1], k + p[2])];
          if (v0 < 0 !== v1 < 0) {
            const t = v0 / (v0 - v1);
            X += o[0] + (p[0] - o[0]) * t;
            Y += o[1] + (p[1] - o[1]) * t;
            Z += o[2] + (p[2] - o[2]) * t;
            c++;
          }
        }
        if (!c) continue;
        let x = lo[0] + (i + X / c) * cell,
          y = lo[1] + (j + Y / c) * cell,
          z = lo[2] + (k + Z / c) * cell;
        const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)],
          l = Math.hypot(...g) || 1,
          d = f(x, y, z) / Math.max(0.4, l / (2 * e));
        x -= (g[0] / l) * d;
        y -= (g[1] / l) * d;
        z -= (g[2] / l) * d;
        id[at(i, j, k)] = pos.length / 3;
        pos.push(x, y, z);
        nor.push(g[0] / l, g[1] / l, g[2] / l);
      }
  const quad = (a: number, b: number, c: number, d: number, s: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (s) idx.push(a, b, c, a, c, d);
    else idx.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const v = V[at(i, j, k)] < 0;
        if (v !== V[at(i + 1, j, k)] < 0)
          quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], v);
        if (v !== V[at(i, j + 1, k)] < 0)
          quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], v);
        if (v !== V[at(i, j, k + 1)] < 0)
          quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], v);
      }
  const G = new BufferGeometry();
  G.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  G.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  G.setIndex(idx);
  return G;
}

/**
 * Normals for sheets of points that lie in rows (`rows` of `n` + 1, the last the same place as the first), worked out from the neighbours, straight into the array.
 * ring: the last row meets the first. flip: +1 or -1, which side is out.
 */
export function rowNormals(
  p: Float32Array,
  out: Float32Array,
  at: number,
  rows: number,
  n: number,
  ring: boolean,
  flip = 1,
) {
  const W = (n + 1) * 3,
    a0 = at * 3;
  for (let k = 0; k < rows; k++) {
    const row = a0 + k * W,
      up = a0 + (k + 1 < rows ? k + 1 : ring ? 0 : k) * W,
      dn = a0 + (k > 0 ? k - 1 : ring ? rows - 1 : 0) * W;
    for (let i = 0; i < n; i++) {
      const o = row + i * 3,
        l = row + (i ? i - 1 : n - 1) * 3,
        r = row + (i + 1 < n ? i + 1 : 0) * 3,
        u = up + i * 3,
        d = dn + i * 3,
        ax = p[u] - p[d],
        ay = p[u + 1] - p[d + 1],
        az = p[u + 2] - p[d + 2],
        bx = p[r] - p[l],
        by = p[r + 1] - p[l + 1],
        bz = p[r + 2] - p[l + 2];
      const x = ay * bz - az * by,
        y = az * bx - ax * bz,
        z = ax * by - ay * bx,
        q = flip / (Math.sqrt(x * x + y * y + z * z) || 1);
      out[o] = x * q;
      out[o + 1] = y * q;
      out[o + 2] = z * q;
    }
    out[row + n * 3] = out[row];
    out[row + n * 3 + 1] = out[row + 1];
    out[row + n * 3 + 2] = out[row + 2];
  }
}
/** a, moved toward b: every number in it. For poses. */
export function toward<T extends Record<string, number>>(a: T, b: T, names: (keyof T)[], k: number) {
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    (a as Record<keyof T, number>)[n] += (b[n] - a[n]) * k;
  }
}
