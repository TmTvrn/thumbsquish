// Thins the full sculpt (165 k triangles) out to what the game needs (about 45 k) and writes src/hero/body/hero.bin + hero.json with everything
// the page would otherwise have to work out at load: normals, skin, flat shape, prints. Run: node tools/bake/lighten.mjs
// Edges are collapsed onto one of their own ends, cheapest first (quadric error), so every kept point keeps its exact colours and weights.
import { writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { loadSculpt } from './full.mjs';
const S = await loadSculpt(),
  t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
const WANT = {
  body: 27000,
  cup0: 1900,
  cup1: 2900,
  cup2: 2400,
  ball0: 1100,
  ball1: 1700,
  ball2: 1400,
  lidU0: 620,
  lidL0: 420,
  lidU1: 900,
  lidL1: 600,
  lidU2: 760,
  lidL2: 500,
  tooth0: 620,
  tooth1: 460,
  tongue: 620,
};
/** Then the same goes on, for when he is small in the picture and for his shadow: these shares of the triangles, on the same points. */
const LIGHTER = [0.36, 0.12];
const P = S.position,
  sub = (a, b) => [P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const N = Float64Array.from(S.normal),
  tris = [],
  lighter = LIGHTER.map(() => []),
  keep = [];

for (const part of S.parts) {
  const v0 = part.start,
    nv = part.count,
    T = [];
  for (let t = 0; t < S.index.length; t += 3)
    if (S.index[t] >= v0 && S.index[t] < v0 + nv) T.push([S.index[t], S.index[t + 1], S.index[t + 2]]);
  const F = Array.from({ length: nv }, () => new Set()),
    alive = new Uint8Array(T.length).fill(1),
    Q = Array.from({ length: nv }, () => new Float64Array(10));
  let left = T.length;
  T.forEach((t, f) => {
    for (const v of t) F[v - v0].add(f);
    const c = cross(sub(t[1], t[0]), sub(t[2], t[0])),
      l = Math.hypot(...c) || 1e-12,
      n = [c[0] / l, c[1] / l, c[2] / l],
      d = -(n[0] * P[t[0] * 3] + n[1] * P[t[0] * 3 + 1] + n[2] * P[t[0] * 3 + 2]),
      q = [
        n[0] * n[0],
        n[0] * n[1],
        n[0] * n[2],
        n[0] * d,
        n[1] * n[1],
        n[1] * n[2],
        n[1] * d,
        n[2] * n[2],
        n[2] * d,
        d * d,
      ];
    for (const v of t) for (let k = 0; k < 10; k++) Q[v - v0][k] += (q[k] * l) / 3;
  });
  // where the eye goes and where the skin bends: lips, fingers, the seam round a spot, the ends of the stalks
  const care = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    const j = (v0 + i) * 4,
      y = P[(v0 + i) * 3 + 1],
      z = P[(v0 + i) * 3 + 2];
    let c = 1;
    if (part.kind === 0) {
      const g = S.ids[j + 1];
      if (Math.abs(S.data[j + 1] / 255 - 0.502) < 0.4) c = 2.2;
      if (Math.abs(S.data[j] - 128) < 20) c = Math.max(c, 1.6);
      if (g === 1 || g === 2) c = Math.max(c, S.ids[j + 2] > 200 ? 3 : 1.4);
      if (z < -0.4 && g === 0) c *= 0.5;
      if (y < 0.25 && g === 0) c *= 0.5;
    } else if (part.kind === 2) {
      const d = S.data[j];
      c = Math.abs(d - 128) < 90 && d < 250 ? 2.5 : 0.7;
    }
    care[i] = c;
  }
  const err = (q, v) => {
    const x = P[v * 3],
      y = P[v * 3 + 1],
      z = P[v * 3 + 2];
    return (
      q[0] * x * x +
      2 * q[1] * x * y +
      2 * q[2] * x * z +
      2 * q[3] * x +
      q[4] * y * y +
      2 * q[5] * y * z +
      2 * q[6] * y +
      q[7] * z * z +
      2 * q[8] * z +
      q[9]
    );
  };
  const area = T.reduce((s, t) => s + Math.hypot(...cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2, 0),
    ideal = Math.sqrt((area / WANT[part.name]) * 2.31),
    sum = new Float64Array(10);
  const cost = (a, b) => {
    for (let k = 0; k < 10; k++) sum[k] = Q[a - v0][k] + Q[b - v0][k];
    const e = Math.hypot(...sub(a, b));
    return (
      (Math.max(0, err(sum, b)) + 0.0035 * ideal ** 4 * (e / ideal) ** 4) * Math.max(care[a - v0], care[b - v0]) ** 2
    );
  };
  // a heap of [cost, from, to, stamp]
  const H = [],
    stamp = new Uint32Array(nv),
    push = (e) => {
      let i = H.push(e) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (H[p][0] <= e[0]) break;
        H[i] = H[p];
        i = p;
      }
      H[i] = e;
    },
    pop = () => {
      const top = H[0],
        e = H.pop();
      if (H.length) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= H.length) break;
          if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
          if (H[c][0] >= e[0]) break;
          H[i] = H[c];
          i = c;
        }
        H[i] = e;
      }
      return top;
    };
  const ring = (v) => {
      const r = new Set();
      for (const f of F[v - v0]) for (const w of T[f]) if (w !== v) r.add(w);
      return r;
    },
    offer = (a, b) => push([cost(a, b), a, b, stamp[a - v0] + stamp[b - v0] * 65536]);
  for (let v = v0; v < v0 + nv; v++) for (const w of ring(v)) offer(v, w);
  const dead = new Uint8Array(nv);
  const thinTo = (want) => {
    while (left > want && H.length) {
      const [, a, b, st] = pop();
      if (dead[a - v0] || dead[b - v0] || st !== stamp[a - v0] + stamp[b - v0] * 65536) continue;
      const ra = ring(a),
        rb = ring(b);
      let common = 0;
      for (const w of ra) if (rb.has(w)) common++;
      if (common !== 2 || ra.size > 11) continue; // it must stay one closed skin
      let bad = false;
      for (const f of F[a - v0]) {
        const t = T[f];
        if (t.includes(b)) continue;
        const u = t.map((v) => (v === a ? b : v)),
          n0 = cross(sub(t[1], t[0]), sub(t[2], t[0])),
          n1 = cross(sub(u[1], u[0]), sub(u[2], u[0])),
          l1 = Math.hypot(...n1),
          e = Math.max(
            dot(sub(u[1], u[0]), sub(u[1], u[0])),
            dot(sub(u[2], u[0]), sub(u[2], u[0])),
            dot(sub(u[2], u[1]), sub(u[2], u[1])),
          );
        if (dot(n0, n1) < 0.35 * Math.hypot(...n0) * l1 || l1 < 0.14 * e) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      for (const f of [...F[a - v0]]) {
        const t = T[f];
        if (t.includes(b)) {
          alive[f] = 0;
          left--;
          for (const v of t) F[v - v0].delete(f);
        } else {
          t[t.indexOf(a)] = b;
          F[b - v0].add(f);
        }
      }
      for (let k = 0; k < 10; k++) Q[b - v0][k] += Q[a - v0][k];
      dead[a - v0] = 1;
      for (let k = 0; k < 3; k++) N[b * 3 + k] += 0.8 * N[a * 3 + k]; // it speaks for the skin it swallowed
      stamp[b - v0]++;
      for (const w of ring(b)) {
        offer(b, w);
        offer(w, b);
      }
    }
  };
  thinTo(WANT[part.name]);
  const map = new Map(),
    start = keep.length;
  T.forEach((t, f) => {
    if (!alive[f]) return;
    for (const v of t) {
      if (!map.has(v)) {
        map.set(v, keep.length);
        keep.push(v);
      }
      tris.push(map.get(v));
    }
  });
  part.start = start;
  part.count = keep.length - start;
  log(part.name, T.length, '->', left, 'triangles', part.count, 'points');
  const spoken = N.slice(v0 * 3, (v0 + nv) * 3); // the points face as they do with all the triangles
  LIGHTER.forEach((share, i) => {
    thinTo(Math.max(60, WANT[part.name] * share));
    T.forEach((t, f) => alive[f] && lighter[i].push(...t.map((v) => map.get(v))));
  });
  N.set(spoken, v0 * 3);
}

// ---------------------------------------------------------------- pack: byte planes, each point told as its difference from the last one
const n = keep.length,
  planes = [],
  u8 = (f) => {
    const a = new Uint8Array(n);
    let p = 0;
    for (let i = 0; i < n; i++) {
      const v = Math.round(f(keep[i], i)) & 255;
      a[i] = (v - p) & 255;
      p = v;
    }
    planes.push(a);
  };
const u16 = (f) => {
  const lo = new Uint8Array(n),
    hi = new Uint8Array(n);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const v = f(keep[i], i);
    let d = ((v - p) << 16) >> 16;
    p = v;
    d = ((d << 1) ^ (d >> 31)) & 0xffff;
    lo[i] = d & 255;
    hi[i] = d >> 8;
  }
  planes.push(lo, hi);
};
const LO = [-8, -1, -8],
  SC = 16 / 65535;
for (const a of [0, 1, 2]) u16((v) => Math.round((P[v * 3 + a] - LO[a]) / SC));
for (const a of [0, 1, 2])
  u8((v) => {
    const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
    return (N[v * 3 + a] / l) * 127 + 128;
  });
for (const A of [S.data, S.ids, S.limb, S.boneA, S.boneB])
  for (const a of [0, 1, 2, 3]) if (A !== S.limb || a < 2) u8((v) => A[v * 4 + a]);
for (const A of [S.wA, S.wB]) for (const a of [0, 1, 2, 3]) u8((v) => A[v * 4 + a] / 257);
for (const a of [0, 1]) u8((v) => S.mark[v * 4 + a] / 257);
u8((v) => Math.round((S.mark[v * 4 + 2] / 65535) * 16));
u8((v) => S.mark[v * 4 + 3] / 257);
for (const a of [0, 1, 2]) u16((v) => S.pat[v * 4 + a]);
u8((v) => S.pat[v * 4 + 3] / 257);
for (const a of [0, 1, 2]) u8((v) => S.patN[v * 4 + a] / 257);
const m = tris.length,
  ix = new Uint8Array(m * 2);
{
  let hi = 0;
  for (let i = 0; i < m; i++) {
    const d = hi - tris[i];
    if (d === 0) hi++;
    ix[i] = d & 255;
    ix[m + i] = d >> 8;
  }
}
/** The lighter ones: sorted by their first corner, each corner told as its difference from the one before. */
const lists = lighter.map((l) => {
  const t = Array.from({ length: l.length / 3 }, (_, i) => {
      const [a, b, c] = l.slice(i * 3, i * 3 + 3);
      return a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b];
    }).sort((x, y) => x[0] - y[0] || x[1] - y[1]),
    out = new Uint8Array(l.length * 2);
  let p = 0;
  t.flat().forEach((v, i) => {
    const d = ((v - p) << 16) >> 16,
      e = ((d << 1) ^ (d >> 31)) & 0xffff;
    p = v;
    out[i] = e & 255;
    out[l.length + i] = e >> 8;
  });
  return out;
});
const z = deflateRawSync(Buffer.concat([...planes, ix, ...lists]), { level: 9 });
writeFileSync(new URL('../../src/hero/body/hero.bin', import.meta.url), z);
writeFileSync(
  new URL('../../src/hero/body/hero.json', import.meta.url),
  JSON.stringify({
    nv: n,
    nt: m / 3,
    lighter: lighter.map((l) => l.length / 3),
    lo: LO,
    sc: SC,
    planes: planes.length,
  }),
);
log(
  `${n} points, ${m / 3} triangles (lighter: ${lighter.map((l) => l.length / 3)}), ${(z.length / 1024).toFixed(0)} KB`,
);
