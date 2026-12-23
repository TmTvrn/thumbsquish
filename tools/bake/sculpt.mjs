// Sculpts Thumbsquish as signed distance fields, polygonises them, presses thumb facets in, bakes occlusion and the
// clay-inlay distances, and writes tools/bake/full.bin (deflated); then run tools/bake/lighten.mjs. Run: node tools/bake/sculpt.mjs [gridStep]
import { writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import * as R from '../../src/hero/body/skeleton.js';
const {
  add,
  sub,
  mul,
  dot,
  len,
  unit,
  cross,
  clamp,
  sstep,
  I,
  EYES,
  ARMS,
  TAIL,
  TEETH,
  TONGUE,
  MR,
  MW,
  MX,
  smin,
  smax,
  ell,
  pear,
} = R;
const H = +(process.argv[2] || 0.0446);

// ---------------------------------------------------------------- noise and SDF kit
const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 506952113);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    f = x - i,
    g = y - j,
    h = z - k,
    u = f * f * f * (f * (f * 6 - 15) + 10),
    v = g * g * g * (g * (g * 6 - 15) + 10),
    w = h * h * h * (h * (h * 6 - 15) + 10);
  const L = (a, b, t) => a + (b - a) * t,
    c = (a, b, d) => hash(i + a, j + b, k + d);
  return (
    L(
      L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
      L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v),
      w,
    ) *
      2 -
    1
  );
}
let seed = 7;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** A sausage along a segment, radius by a function of the distance along it, with round ends. */
const rod = (p, a, dir, l, rf) => {
  const d = sub(p, a),
    t = clamp(dot(d, dir), 0, l);
  return Math.hypot(d[0] - dir[0] * t, d[1] - dir[1] * t, d[2] - dir[2] * t) - rf(t);
};

// ---------------------------------------------------------------- the body
/** Signed distance to the mouth's outline on the unrolled face (< 0 inside), from a polyline of it. */
const OUT = [];
for (let i = 0; i <= 40; i++) {
  const u = -1 + i / 20;
  OUT.push([u * MW, R.lipTop(u)]);
}
for (let i = 40; i >= 0; i--) {
  const u = -1 + i / 20;
  OUT.push([u * MW, R.lipBot(u)]);
}
function outline(x, y) {
  let d = 1e9,
    s = 1;
  for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) {
    const a = OUT[i],
      b = OUT[j],
      ex = b[0] - a[0],
      ey = b[1] - a[1],
      wx = x - a[0],
      wy = y - a[1],
      t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12), 0, 1);
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    const c1 = y >= a[1],
      c2 = y < b[1],
      c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
const mouth2 = (p) => outline(Math.atan2(p[0], p[2]) * MR - MX, p[1]) - 0.035; // the corners rounded
const CAV = 0.5;
const maw = (p, base) =>
  smin(
    Math.max(ell(p, [0, 2.06, 0.55], [0.8, 0.44, 0.5]), base + 0.2),
    rod(p, [0, 2.12, 0.25], unit([0, -0.55, -0.8]), 0.75, (t) => 0.27 - 0.1 * t),
    0.16,
  );
const GUMS = TEETH.map((t) => ({ t, c: add(t.c, add(mul(t.y, (t.top ? 0.9 : -0.9) * t.half[1]), mul(t.z, -0.1))) })),
  gum = (p, g) => {
    const v = sub(p, g.c);
    return ell([dot(v, g.t.x), dot(v, g.t.y), dot(v, g.t.z)], [0, 0, 0], [g.t.half[0] * 1.2, 0.1, g.t.half[2] * 1.15]);
  };
const tongueSDF = (p) => {
  // a fat roll with a round end, dented by thumbs, creased down the middle above and below (in a scream it is the underside that shows)
  const x = p[0],
    y = p[1] - TONGUE.root[1],
    z = p[2] - TONGUE.root[2];
  let d = smin(ell([x, y, z], [0, 0, 0.28], [0.25, 0.17, 0.4]), ell([x, y, z], [0, 0, 0.6], [0.31, 0.2, 0.25]), 0.14);
  d +=
    0.11 *
    Math.exp(-(((x - 0.025 * Math.sin(z * 7)) / 0.06) ** 2)) *
    sstep(0.02, 0.1, Math.abs(y)) *
    sstep(0.86, 0.7, z);
  for (const [a, b, c] of [
    [0.16, 0.5, 1],
    [-0.17, 0.66, 1],
    [-0.13, 0.3, 0.8],
    [0.17, 0.72, -1],
    [-0.15, 0.48, -1],
  ])
    d +=
      0.04 * Math.abs(c) * Math.exp(-(((x - a) / 0.1) ** 2 + ((z - b) / 0.11) ** 2)) * sstep(0, 0.08, y * Math.sign(c));
  return d + 0.012 * noise(x * 4 + 3, y * 4, z * 4);
};
const armR = (t) =>
  R.table(
    [
      [0, 0.3],
      [0.5, 0.325],
      [0.95, 0.34],
      [1.4, 0.315],
      [1.86, 0.27],
      [2.12, 0.25],
    ],
    t,
  );
const SR = EYES.map((e, i) => {
  const L = e.chain.len;
  return (t) =>
    e.rs * (0.95 + (i ? 0.34 : 0.1) * (1 - sstep(0, 0.42, t)) + 0.32 * sstep(L - e.R - 0.42, L - e.R + 0.1, t));
});
function bodySDF(p) {
  const face = p[2] > 0.2 && p[1] > 1.2 && p[1] < 3.2 && Math.abs(p[0]) < 1.9;
  const base = pear(p);
  let d =
    base + 0.028 * noise(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3) + 0.012 * noise(p[0] * 2.7 + 9, p[1] * 2.7, p[2] * 2.7);
  if (face && base < 0.6 && base > -0.8) {
    const m = mouth2(p),
      up = sstep(2.0, 2.25, p[1]);
    // the lips: a fat roll outside the outline, fuller below
    const q = Math.hypot(m - 0.1, base - (0.05 - 0.035 * up)),
      front = sstep(0.25, 0.7, p[2]);
    d = smin(
      d,
      q - (0.155 - 0.02 * up) * front + 0.02 * (1 - 2 * front) + 0.012 * noise(p[0] * 4, p[1] * 4, p[2] * 4),
      0.12,
    );
    // a crease over the upper lip and the shadowed hollow under the lower one
    d += front * 0.05 * Math.exp(-(((m - 0.36) / 0.11) ** 2)) * (1.2 - 0.85 * up);
    d = smax(d, -Math.max(m, -(base + CAV)), 0.1);
  }
  if (p[2] > -0.8 && p[2] < 1.3 && p[1] > 1.1 && p[1] < 2.9 && Math.abs(p[0]) < 1.1) d = smax(d, -maw(p, base), 0.07); // behind the lips it opens out, then runs down his throat
  for (const g of GUMS) if (len(sub(p, g.c)) < 0.7) d = smin(d, gum(p, g), 0.07);
  for (let i = 0; i < 3; i++) {
    const e = EYES[i];
    d = smin(d, rod(p, e.root, e.chain.dir, e.chain.len - e.R * 0.7, SR[i]), 0.17);
  }
  d = smin(
    d,
    rod(p, TAIL.root, TAIL.dir, TAIL.len - 0.07, (t) => R.tailR(t - TAIL.base)) +
      0.012 * noise(p[0] * 2.5, p[1] * 2.5, p[2] * 2.5 + 40),
    0.12,
  );
  for (const a of ARMS) {
    const v = sub(p, a.root),
      ax = dot(v, a.dir);
    if (ax < -0.8) continue;
    let h = rod(p, a.root, a.dir, a.len - 0.16, armR) + 0.02 * noise(p[0] * 2.1 + 5, p[1] * 2.1, p[2] * 2.1);
    if (ax > 1.3) {
      h = smin(h, ell([ax - 1.84, dot(v, a.up), dot(v, a.palm) + 0.01], [0, 0, 0], [0.32, 0.37, 0.25]), 0.14); // the palm: a flat pad
      let fd = 1e9;
      for (const f of a.fingers)
        fd = smin(
          fd,
          rod(p, f.p0, f.dir, f.l - 0.02, (t) => f.r * (0.93 + 0.17 * sstep(0.5, 0.95, t / f.l))),
          0.012,
        );
      h = smin(h, fd, 0.06);
    }
    d = smin(d, h, 0.15);
  }
  return d;
}

// ---------------------------------------------------------------- the other parts
const local = (o, x, y, z) => (p) => {
  const v = sub(p, o);
  return [dot(v, x), dot(v, y), dot(v, z)];
};
const cupSDF = (e, i) => {
  const L = local(e.c, e.right, e.up, e.face);
  return (p) => {
    const q = L(p),
      l = Math.hypot(...q);
    let d =
      l -
      e.R *
        (1 +
          0.035 * noise(q[0] * 2.4 + i * 7, q[1] * 2.4, q[2] * 2.4) +
          0.012 * noise(q[0] * 6 + i * 3, q[1] * 6, q[2] * 6));
    const x = q[0] - e.slip[0],
      y = q[1] - e.slip[1],
      lat = Math.hypot(x, y),
      a = Math.atan2(y, x),
      brow = 0.5 + 0.5 * Math.sin(a - e.slip[0] * 6),
      rim = e.R * (0.125 + 0.085 * brow);
    const wob = e.open * (1 + 0.03 * Math.sin(3 * a + i * 2) + 0.02 * Math.sin(5 * a + i));
    d = smin(d, Math.hypot(lat - wob - rim * 0.9, q[2] - e.R * (0.44 + 0.1 * brow)) - rim, 0.12); // a fat rolled rim, heaviest over the brow
    const hole = Math.max(lat - wob - 0.4 * clamp(q[2] - e.R * 0.45, 0, 1), -(q[2] - e.off)),
      bowl = Math.hypot(x, y, q[2] - e.off) - e.rb;
    return smax(d, -Math.min(hole, bowl + 0.03), 0.09);
  };
};
const ballSDF = (e, i) => {
  const L = local(e.ball, e.right, e.up, e.face);
  return (p) => {
    const q = L(p),
      l = Math.hypot(...q);
    let d = l - e.rb * (1 + 0.012 * noise(q[0] * 3.5 + i * 5, q[1] * 3.5, q[2] * 3.5));
    if (q[2] > 0) {
      const n = mul(q, 1 / l),
        a = Math.asin(Math.min(1, Math.hypot(n[0], n[1]))) * e.rb,
        r = e.pr * e.rb;
      d -= 0.018 * (1 - sstep(r - 0.03, r + 0.012, a)) - 0.012 * Math.exp(-(((a - r - 0.02) / 0.02) ** 2)); // the pupil: a disc pressed on, its rim dug in
      const g = Math.hypot(n[0] * e.rb - e.glint[0] * r, n[1] * e.rb - e.glint[1] * r),
        gr = r * 0.34;
      d -= 0.022 * (1 - sstep(gr - 0.025, gr + 0.01, g));
    }
    return d;
  };
};
const lidSDF = (e, sgn, i) => {
  const L = local(e.ball, e.right, e.up, e.face),
    r = e.rb + 0.05 + 0.06 * e.rb;
  return (p) => {
    // solid: what is inside the eyeball is never seen
    const q = L(p),
      l = Math.hypot(...q);
    const h = (sgn * q[1]) / e.rb,
      F = sgn > 0 ? 1 : 0.4; // a rolled hem, then a fold pressed in above it
    return smax(
      l -
        r -
        F * 0.022 * Math.exp(-(((h - 0.12) / 0.13) ** 2)) +
        F * 0.045 * Math.exp(-(((h - 0.4) / 0.075) ** 2)) -
        F * 0.02 * Math.exp(-(((h - 0.6) / 0.14) ** 2)) +
        0.006 * noise(q[0] * 5 + i * 11 + sgn * 3, q[1] * 5, q[2] * 5),
      -(sgn * q[1]),
      0.07,
    );
  };
};
const toothSDF = (t, i) => {
  const L = local(t.c, t.x, t.y, t.z);
  return (p) => {
    const q = L(p),
      h = t.half,
      tp = 1 - (0.1 * (t.top ? -q[1] : q[1])) / h[1],
      r = 0.045;
    const x = Math.abs(q[0]) / tp - h[0] + r,
      y = Math.abs(q[1]) - h[1] + r,
      z = Math.abs(q[2]) - h[2] + r;
    const d =
      Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) +
      Math.min(Math.max(x, y, z), 0) -
      r +
      0.008 * noise(q[0] * 7 + i * 5, q[1] * 7, q[2] * 7);
    const cut = q[0] - 0.012 * Math.sin(q[1] * 14 + i); // the scored line down it
    return d + 0.028 * Math.exp(-((cut / 0.016) ** 2)) * sstep(0, h[2] * 0.6, q[2]);
  };
};

// ---------------------------------------------------------------- polygonise: sparse surface nets, projected onto the field
function mesh(f, lo, hi, h, slack = 1.35) {
  const B = 8,
    nb = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / (h * B))),
    blocks = [];
  for (let a = 0; a < nb[0]; a++)
    for (let b = 0; b < nb[1]; b++)
      for (let c = 0; c < nb[2]; c++) {
        if (
          Math.abs(f([lo[0] + (a + 0.5) * B * h, lo[1] + (b + 0.5) * B * h, lo[2] + (c + 0.5) * B * h])) >
          B * h * 0.87 * slack + 0.08
        )
          continue;
        const V = new Float32Array(729);
        let neg = 0;
        for (let i = 0; i < 9; i++)
          for (let j = 0; j < 9; j++)
            for (let k = 0; k < 9; k++) {
              const v = f([lo[0] + (a * B + i) * h, lo[1] + (b * B + j) * h, lo[2] + (c * B + k) * h]);
              V[(i * 9 + j) * 9 + k] = v;
              if (v < 0) neg++;
            }
        if (neg && neg < 729) blocks.push({ a, b, c, V });
      }
  const P = [],
    idx = new Map(),
    ck = (i, j, k) => (i * 8192 + j) * 8192 + k,
    quads = [];
  for (const { a, b, c, V } of blocks)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++)
        for (let k = 0; k < 8; k++) {
          const o = (i * 9 + j) * 9 + k,
            v = [V[o], V[o + 81], V[o + 9], V[o + 90], V[o + 1], V[o + 82], V[o + 10], V[o + 91]];
          let mask = 0;
          for (let q = 0; q < 8; q++) if (v[q] < 0) mask |= 1 << q;
          if (mask === 0 || mask === 255) continue;
          const s = [0, 0, 0];
          let m = 0;
          for (let q = 0; q < 8; q++)
            for (const e of [1, 2, 4]) {
              if (q & e) continue;
              const w = q | e;
              if (v[q] < 0 === v[w] < 0) continue;
              const t = v[q] / (v[q] - v[w]);
              s[0] += (q & 1) + (e === 1 ? t : 0);
              s[1] += ((q >> 1) & 1) + (e === 2 ? t : 0);
              s[2] += ((q >> 2) & 1) + (e === 4 ? t : 0);
              m++;
            }
          const g = [a * 8 + i, b * 8 + j, c * 8 + k];
          idx.set(ck(...g), P.length);
          P.push([0, 1, 2].map((e) => lo[e] + (g[e] + s[e] / m) * h));
          for (const e of [0, 1, 2]) if (v[0] < 0 !== v[1 << e] < 0) quads.push([e, ...g, v[0] < 0]);
        }
  const F = [];
  for (const [ax, i, j, k, inside] of quads) {
    const u = (ax + 1) % 3,
      w = (ax + 2) % 3,
      c = [0, 1, 2, 3].map((q) => {
        const o = [i, j, k];
        if (q === 1 || q === 2) o[u]--;
        if (q >= 2) o[w]--;
        return idx.get(ck(...o));
      });
    if (c.some((q) => q === undefined)) continue;
    F.push(inside ? c : c.reverse());
  }
  const grad = (p, e = h * 0.4) =>
    unit(
      [0, 1, 2].map((a) => {
        const x = [...p],
          y = [...p];
        x[a] += e;
        y[a] -= e;
        return f(x) - f(y);
      }),
    );
  // relax along the surface, then put every vertex back on it
  const nei = P.map(() => []);
  for (const q of F) for (let e = 0; e < 4; e++) nei[q[e]].push(q[(e + 1) % 4]);
  for (let it = 0; it < 3; it++) {
    const Q = P.map((p, i) => {
      const N = nei[i];
      if (!N.length) return p;
      let s = [0, 0, 0];
      for (const j of N) s = add(s, P[j]);
      s = mul(s, 1 / N.length);
      const g = grad(p),
        v = mul(sub(s, p), 0.6),
        r = add(p, sub(v, mul(g, dot(v, g))));
      return sub(r, mul(g, clamp(f(r), -h, h) * 0.9));
    });
    for (let i = 0; i < P.length; i++) P[i] = Q[i];
  }
  const T = [];
  for (const q of F) {
    if (len(sub(P[q[0]], P[q[2]])) < len(sub(P[q[1]], P[q[3]]))) T.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    else T.push([q[1], q[2], q[3]], [q[1], q[3], q[0]]);
  }
  const N = P.map((p) => grad(p));
  let bad = 0,
    tw = new Map();
  for (const t of T) {
    if (dot(cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]])), N[t[0]]) < 0) bad++;
    for (let e = 0; e < 3; e++) {
      const a = t[e],
        b = t[(e + 1) % 3],
        k = Math.min(a, b) * 1e6 + Math.max(a, b);
      tw.set(k, (tw.get(k) || 0) + 1);
    }
  }
  let open = 0;
  for (const v of tw.values()) if (v === 1) open++;
  if (bad > T.length * 0.002 || open) console.log(`  ! ${bad} flipped, ${open} open edges of ${T.length} triangles`);
  return { P, N, T };
}

// ---------------------------------------------------------------- thumb presses: the surface pulled toward flat planes
/** Scatter sites on the mesh (spacing from size(p)), then pull each vertex toward its nearest site's own tilted plane. */
function press(m, size, amount, cap = 0.05) {
  const { P, N } = m,
    order = P.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const G = 0.25,
    grid = new Map(),
    key = (a, b, c) => ((a + 64) * 128 + b + 64) * 128 + c + 64,
    fl = (p) => p.map((v) => Math.floor(v / G));
  let n = 0;
  const near = (p, r, fn) => {
    const k = Math.ceil(r / G),
      [a, b, c] = fl(p);
    for (let i = -k; i <= k; i++)
      for (let j = -k; j <= k; j++)
        for (let l = -k; l <= k; l++) {
          const A = grid.get(key(a + i, b + j, c + l));
          if (A) for (const s of A) if (fn(s) === false) return false;
        }
    return true;
  };
  for (const i of order) {
    const p = P[i],
      r = size(p) * (0.5 + 1.4 * rnd() ** 1.7);
    if (!near(p, r, (s) => dot(s.n, N[i]) < 0.2 || len(sub(s.p, p)) > Math.min(r, s.r))) continue;
    const s = {
        p,
        n: unit(add(N[i], mul([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], 0.24))),
        r,
        o: (rnd() - 0.55) * 0.05 * r,
        bowl: m.kind === 0 ? 0.1 + 0.26 * rnd() : 0.05 + 0.12 * rnd(),
      },
      k = key(...fl(p));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(s);
    n++;
  }
  const nb = P.map(() => []);
  for (const t of m.T) for (let e = 0; e < 3; e++) nb[t[e]].push(t[(e + 1) % 3]);
  const blur = (A, k, n) => {
    for (let it = 0; it < n; it++) {
      const E = A.map((d, i) => {
        let s = 0;
        for (const j of nb[i]) s += A[j];
        return nb[i].length ? d * (1 - k) + (k * s) / nb[i].length : d;
      });
      for (let i = 0; i < A.length; i++) A[i] = E[i];
    }
    return A;
  };
  // how far the surface bulges (+) or dips (-) here
  const conv = blur(
    P.map((p, i) => {
      let s = 0,
        w = 0;
      for (const j of nb[i]) {
        const v = sub(p, P[j]),
          l = dot(v, v);
        s += (2 * dot(v, N[i])) / l;
        w++;
      }
      return w ? s / w : 0;
    }),
    0.7,
    5,
  );
  // where it bulges, the presses meet as the faces of a cut stone (the lowest plane wins); in the dips, the highest does
  const D = P.map((p, i) => {
    const S = [];
    let ml = 1e9,
      best = 1e9;
    near(p, 0.8, (s) => {
      const c = dot(s.n, N[i]);
      if (c < 0.4) return;
      const d = len(sub(s.p, p)) / s.r + (1 - c) * 0.6;
      if (d > 1.9) return;
      const h = Math.max(-0.012, dot(sub(s.p, p), s.n) / c) + s.o - s.bowl * s.r * 0.3 * (1 - Math.min(1, d) ** 2),
        a = h + s.r * 0.4 * Math.max(0, d - 0.85) ** 2 + 0.1 * (1 - sstep(0.4, 0.7, c));
      S.push([a, h, d]);
      ml = Math.min(ml, a);
      best = Math.min(best, d);
    });
    if (!S.length) return 0;
    let lo = 0,
      wl = 0,
      av = 0,
      wa = 0;
    for (const [a, h, d] of S) {
      const x = Math.exp(-(a - ml) / 0.0018),
        y = Math.exp(-(d * d - best * best) * 7);
      lo += x * a;
      wl += x;
      av += y * h;
      wa += y;
    }
    const k = sstep(0.1, 0.9, conv[i]);
    return cap * Math.tanh((((av / wa) * (1 - k) * 0.6 + (lo / wl) * k) * amount(p)) / cap);
  });
  blur(D, 0.18, 1);
  for (let i = 0; i < P.length; i++) P[i] = add(P[i], mul(N[i], D[i]));
  return n;
}

/** Firm the presses into planes: face normals gather with those that nearly agree and stand off from those that don't, then the skin is moved to fit. */
function plane(m, rounds, sig, keep = () => 1) {
  const O = [...m.P];
  const { P, T } = m,
    F = P.map(() => []);
  T.forEach((t, f) => t.forEach((v) => F[v].push(f)));
  const nb = T.map((t) => [...new Set([...F[t[0]], ...F[t[1]], ...F[t[2]]])]);
  const mid = () => T.map((t) => mul(add(add(P[t[0]], P[t[1]]), P[t[2]]), 1 / 3)),
    raw = () => T.map((t) => cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]])));
  for (let r = 0; r < rounds; r++) {
    const R0 = raw(),
      A = R0.map(len);
    let N = R0.map(unit);
    for (let k = 0; k < 6; k++)
      N = N.map((n, f) => {
        let s = [0, 0, 0];
        for (const g of nb[f]) {
          const w = A[g] * Math.exp((dot(n, N[g]) - 1) / (sig * sig));
          s = add(s, mul(N[g], w));
        }
        return unit(s);
      });
    for (let k = 0; k < 8; k++) {
      const C = mid();
      for (let i = 0; i < P.length; i++) {
        let v = [0, 0, 0];
        for (const f of F[i]) v = add(v, mul(N[f], dot(N[f], sub(C[f], P[i]))));
        if (F[i].length) P[i] = add(P[i], mul(v, 0.7 / F[i].length));
      }
    }
  }
  for (let i = 0; i < P.length; i++) P[i] = add(O[i], mul(sub(P[i], O[i]), keep(O[i])));
}

/** Ease out the spikes a press leaves in a tight crease (an armpit): wherever two faces fold back on each other, the skin round them relaxes. */
function unfold(m) {
  const { P, T } = m,
    nb = P.map(() => []),
    E = new Map();
  let seen = 0;
  T.forEach((t, f) => {
    for (let e = 0; e < 3; e++) {
      const a = t[e],
        b = t[(e + 1) % 3],
        k = Math.min(a, b) * 1e6 + Math.max(a, b);
      nb[a].push(b);
      if (E.has(k)) E.get(k).push(f);
      else E.set(k, [f]);
    }
  });
  for (let it = 0; it < 24; it++) {
    const F = T.map((t) => unit(cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]])))),
      hot = new Set();
    for (const [f, g] of E.values())
      if (g !== undefined && dot(F[f], F[g]) < 0.1) for (const i of [...T[f], ...T[g]]) hot.add(i);
    if (!it) seen = hot.size;
    if (!hot.size) break;
    for (const i of [...hot]) for (const j of nb[i]) hot.add(j);
    const Q = [...hot].map((i) => {
      let c = [0, 0, 0];
      for (const j of nb[i]) c = add(c, P[j]);
      return [i, R.mix3(P[i], mul(c, 1 / nb[i].length), 0.5)];
    });
    for (const [i, q] of Q) P[i] = q;
  }
  return seen;
}

/** Straighten a crease that the triangles cross in a zigzag, without filling it in (smooth, then swell back). where(p): how much, 0..1. */
function comb(m, where, rounds) {
  const { P, T } = m,
    nb = new Map(),
    W = P.map((p) => where(p));
  for (const t of T)
    for (let e = 0; e < 3; e++)
      if (W[t[e]] > 0.02) {
        if (!nb.has(t[e])) nb.set(t[e], new Set());
        nb.get(t[e])
          .add(t[(e + 1) % 3])
          .add(t[(e + 2) % 3]);
      }
  for (let it = 0; it < rounds * 2; it++)
    for (const [i, q] of [...nb].map(([i, s]) => {
      let c = [0, 0, 0];
      for (const j of s) c = add(c, P[j]);
      return [i, R.mix3(P[i], mul(c, 1 / s.size), W[i] * (it % 2 ? -0.52 : 0.5))];
    }))
      P[i] = q;
}

// ---------------------------------------------------------------- spots, found by looking through the reference's camera
function hit(x, y) {
  let p = I(x, y, 4);
  for (let i = 0; i < 200; i++) {
    const s = pear(p);
    if (s < 0.002) return p;
    p = add(p, mul(R.VF, -s * 0.9));
  }
  return p;
}
const polar = (az, y) => {
  const a = az * R.DEG;
  let r = 3;
  for (let i = 0; i < 60; i++) r -= pear([Math.sin(a) * r, y, Math.cos(a) * r]) * 0.8;
  return [Math.sin(a) * r, y, Math.cos(a) * r];
};
const SPOTS = [
  // point, half width, half height (on the surface)
  [hit(280, 295), 0.25, 0.17],
  [hit(236, 283), 0.13, 0.13],
  [hit(384, 357), 0.32, 0.32],
  [hit(391, 411), 0.155, 0.15],
  [hit(433, 466), 0.4, 0.38],
  [hit(406, 537), 0.3, 0.25],
  [hit(174, 535), 0.42, 0.32],
  [polar(-60, 2.62), 0.2, 0.22],
  [polar(-63, 1.96), 0.16, 0.18],
  [polar(150, 2.35), 0.26, 0.32],
  [polar(-150, 2.1), 0.4, 0.42],
  [polar(172, 1.62), 0.17, 0.18],
  [polar(-112, 0.8), 0.33, 0.29],
  [polar(-138, 1.25), 0.16, 0.17],
  [polar(-160, 2.66), 0.15, 0.13],
  [polar(162, 0.62), 0.4, 0.33],
  [polar(-164, 0.66), 0.33, 0.27],
  [polar(176, 2.75), 0.27, 0.17],
  [polar(-100, 2.3), 0.13, 0.16],
];
function spotD(p) {
  let d = 9;
  const wob = 0.055 * noise(p[0] * 4.2, p[1] * 4.5, p[2] * 4.5) + 0.014 * noise(p[0] * 11, p[1] * 11, p[2] * 11);
  for (const [c, a, b] of SPOTS) {
    const v = sub(p, c),
      y = v[1],
      x = Math.sqrt(Math.max(0, dot(v, v) - y * y));
    d = Math.min(d, (Math.hypot(x / a, y / b) - 1) * Math.min(a, b) + wob);
  }
  const v = sub(p, TAIL.root),
    ax = dot(v, TAIL.dir),
    lat = len(sub(v, mul(TAIL.dir, ax))),
    s = ax - TAIL.base;
  if (lat < 0.6 && s > -0.35) {
    let t = 9;
    const w = s + 0.05 * noise(p[0] * 3, p[1] * 3.4 + 5, p[2] * 3.4) + 0.014 * noise(p[0] * 9, p[1] * 9, p[2] * 9);
    for (let i = 0; i < R.STRIPES.length; i += 2) t = Math.min(t, Math.max(R.STRIPES[i] - w, w - R.STRIPES[i + 1]));
    d = s > -0.05 ? t : Math.min(d, t);
  }
  return d;
}
const redD = (p) => {
  if (p[1] < 1.1 || p[1] > 2.95 || Math.abs(p[0]) > 1.6 || p[2] < -0.9) return 9;
  const b = pear(p);
  let d = Math.max((p[2] > 0.1 ? mouth2(p) : 9) - 0.03 - 60 * Math.max(0, -(b + 0.15)), b + 0.1); // everything well inside him is mouth
  for (const g of GUMS) d = Math.min(d, gum(p, g) - 0.02);
  return Math.min(d, 9) + 0.012 * noise(p[0] * 8, p[1] * 8, p[2] * 8);
};

// ---------------------------------------------------------------- build
const t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
const box = (c, r) => [sub(c, [r, r, r]), add(c, [r, r, r])];
const parts = [];
const part = (name, f, lo, hi, h, o) => {
  const m = mesh(f, lo, hi, h, o.slack);
  m.name = name;
  m.f = f;
  Object.assign(m, o);
  parts.push(m);
  log(name, m.P.length, 'verts');
  return m;
};
// colour slots: 0 lime, 1 purple, 2 cream, 3 near-black, 4 white, 5 dark red
const te = add(TAIL.root, mul(TAIL.dir, TAIL.len));
part('body', bodySDF, [-4.4, -0.15, Math.min(-2, te[2] - 0.4)], [te[0] + 0.5, 5.2, 2.6], H, {
  kind: 0,
  cols: [0, 1, 5],
  bone: -1,
  slack: 1.6,
});
EYES.forEach((e, i) => {
  part('cup' + i, cupSDF(e, i), ...box(e.c, e.R + 0.3), H, { kind: 1, cols: [1, 1, 1], bone: e.bCup });
  part('ball' + i, ballSDF(e, i), ...box(e.ball, e.rb + 0.12), H * 0.85, { kind: 2, cols: [2, 3, 4], bone: e.bBall });
  part('lidU' + i, lidSDF(e, 1, i), ...box(e.ball, e.rb + 0.2), H * 1.25, { kind: 3, cols: [1, 1, 1], bone: e.bUp });
  part('lidL' + i, lidSDF(e, -1, i), ...box(e.ball, e.rb + 0.2), H * 1.25, { kind: 3, cols: [1, 1, 1], bone: e.bLo });
});
TEETH.forEach((t, i) =>
  part('tooth' + i, toothSDF(t, i), ...box(t.c, 0.45), H * 0.55, { kind: 4, cols: [2, 2, 2], bone: t.bone }),
);

part(
  'tongue',
  tongueSDF,
  [-0.45, TONGUE.root[1] - 0.3, TONGUE.root[2] - 0.25],
  [0.45, TONGUE.root[1] + 0.3, TONGUE.root[2] + 1],
  H,
  { kind: 5, cols: [5, 5, 5], bone: -2 },
);

// inlay distances on the smooth surface, then occlusion, then the presses
const cups = EYES.map(cupSDF);
const all = (p) => {
  let d = bodySDF(p);
  EYES.forEach((e, i) => {
    const l = len(sub(p, e.c)) - e.R - 0.25;
    if (l < d) d = Math.min(d, l > 0.25 ? l : Math.min(cups[i](p), len(sub(p, e.ball)) - e.rb));
  });
  return d;
};
const ND = 40,
  DIRS = Array.from({ length: ND }, (_, i) => {
    const z = 1 - (2 * i + 1) / ND,
      a = i * 2.399963;
    return [Math.sqrt(1 - z * z) * Math.cos(a), z, Math.sqrt(1 - z * z) * Math.sin(a)];
  });
const occ = (p, n, f, far = 1.1) => {
  let s = 0,
    w = 0;
  const o = add(p, mul(n, 0.03));
  for (const d0 of DIRS) {
    let d = d0,
      c = dot(d, n);
    if (c < 0) {
      d = mul(d, -1);
      c = -c;
    }
    w += c;
    let t = 0.02,
      r = 1;
    for (let k = 0; k < 9 && t < far; k++) {
      const s2 = f(add(o, mul(d, t)));
      if (s2 < 0.004) {
        r = Math.min(1, (t / far) ** 1.2);
        break;
      }
      t += Math.max(s2 * 0.95, 0.02);
    }
    s += c * r;
  }
  return s / w;
};
const thick = (p, n, f) => {
  let t = 0.05;
  for (let k = 0; k < 12; k++) {
    const s = f(sub(p, mul(n, t)));
    if (s > -0.005) break;
    t += Math.max(-s, 0.03);
    if (t > 1) break;
  }
  return clamp(t, 0, 1);
};
for (const m of parts) {
  const n = m.P.length;
  m.dB = new Float32Array(n).fill(0.3);
  m.dC = new Float32Array(n).fill(0.3);
  m.ao = new Float32Array(n).fill(1);
  m.th = new Float32Array(n).fill(1);
  const e = m.kind === 1 || m.kind === 2 || m.kind === 3 ? EYES[+m.name.at(-1)] : null;
  for (let i = 0; i < n; i++) {
    const p = m.P[i];
    if (m.kind === 0) {
      m.dB[i] = spotD(p);
      m.dC[i] = redD(p);
      m.ao[i] = occ(p, m.N[i], all);
      m.th[i] = thick(p, m.N[i], bodySDF);
    }
    if (m.kind === 1) {
      m.ao[i] = occ(p, m.N[i], (q) => Math.min(m.f(q), len(sub(q, e.ball)) - e.rb), 0.5);
      m.th[i] = 0.6;
    }
    if (m.kind === 2) {
      const v = sub(p, e.ball),
        q = [dot(v, e.right), dot(v, e.up), dot(v, e.face)],
        l = Math.hypot(...q),
        nx = q[0] / l,
        ny = q[1] / l,
        r = e.pr * e.rb;
      if (q[2] > 0) {
        m.dB[i] = Math.asin(Math.min(1, Math.hypot(nx, ny))) * e.rb - r * (1 + 0.02 * Math.sin(5 * Math.atan2(ny, nx)));
        m.dC[i] = Math.hypot(nx * e.rb - e.glint[0] * r, ny * e.rb - e.glint[1] * r) - r * 0.34;
      }
      m.th[i] = 0.7;
    }
    if (m.kind === 3) m.th[i] = 0.25;
    if (m.kind === 5) {
      m.ao[i] = occ(p, m.N[i], m.f, 0.4);
      m.th[i] = 0.4;
    }
    if (m.kind === 4) {
      m.ao[i] = occ(p, m.N[i], m.f, 0.3);
      m.th[i] = 0.35;
    }
  }
  log('bake', m.name);
}
const limbAx = (c, p) => {
  const v = sub(p, c.p0),
    a = dot(v, c.dir);
  return [a, len(sub(v, mul(c.dir, a)))];
};
const sizeBody = (p) => {
  for (const a of ARMS) {
    const [x, l] = limbAx(a.chain, p);
    if (l < 0.8 && x > 0.35) return x > 1.8 ? 0.2 : 0.34;
  }
  {
    const [x, l] = limbAx(TAIL.chain, p);
    if (l < 0.6 && x > 0.4) return clamp(R.tailR(x - TAIL.base) * 1.35, 0.14, 0.36);
  }
  for (const e of EYES) {
    const [x, l] = limbAx(e.chain, p);
    if (l < 0.4 && x > 0.2) return 0.27;
  }
  return p[2] > 0.3 && p[1] > 1.5 && p[1] < 2.8 ? 0.28 : 0.38;
};
for (const m of parts) {
  const amt = {
    0: (p) => {
      const r = redD(p);
      {
        const [x, l] = limbAx(TAIL.chain, p);
        if (l < 0.6 && x > 0.4) return 1;
      }
      for (const a of ARMS) {
        const [x, l] = limbAx(a.chain, p);
        if (l < 0.5 && x > 0.3 && x <= 1.6) return 1;
        if (l < 0.9 && x > 1.6) return 1 - 0.8 * sstep(1.75, 2.1, x);
      }
      return r < 0.05 ? 0.25 : mouth2(p) < 0.2 && p[2] > 0.4 && pear(p) > -0.3 ? 0.9 : 1.2;
    },
    1: () => 1,
    2: (p) => {
      const e = EYES.find((e) => len(sub(p, e.ball)) < e.rb * 1.2),
        v = unit(sub(p, e.ball)),
        a = Math.acos(clamp(dot(v, e.face), -1, 1));
      return 1.1 * sstep(e.pr * 0.9, e.pr * 1.4, a) + 0.08;
    },
    3: () => 0.4,
    4: () => 0.3,
    5: () => 0.6,
  }[m.kind];
  const n = press(
    m,
    m.kind === 0 ? sizeBody : m.kind === 2 ? () => 0.24 : m.kind === 4 ? () => 0.2 : () => 0.25,
    amt,
    m.kind === 3 ? 0.01 : 0.085,
  );
  if (m.kind < 3)
    plane(
      m,
      2,
      0.13,
      m.kind === 0
        ? (p) => {
            let k = 1 - 0.8 * sstep(0.06, -0.04, redD(p));
            for (const a of ARMS) {
              const [x, l] = limbAx(a.chain, p);
              if (l < 0.95) k = Math.min(k, 1 - sstep(1.8, 2.1, x));
            }
            return k;
          }
        : undefined,
    ); // fingers stay round and fat, the throat stays calm
  // the seam where two clays meet: a hair of a groove
  if (m.kind === 0)
    for (let i = 0; i < m.P.length; i++)
      m.P[i] = add(m.P[i], mul(m.N[i], -0.014 * Math.exp(-((m.dB[i] / 0.035) ** 2))));
  if (m.kind === 0)
    comb(
      m,
      (p) =>
        p[2] > 0.3
          ? Math.exp(-(((mouth2(p) - 0.31) / 0.1) ** 2)) * sstep(2.15, 1.9, p[1]) * sstep(1.2, 0.95, Math.abs(p[0]))
          : 0,
      12,
    ); // the crease under his lip, which the take draws out long
  log('press', m.name, n, 'facets', unfold(m), 'folded');
}

// ---------------------------------------------------------------- pack (see tools/bake/full.mjs for the reader)
const nv = parts.reduce((a, m) => a + m.P.length, 0),
  nt = parts.reduce((a, m) => a + m.T.length, 0);
const LO = [-8, -1, -8],
  SC = 16 / 65535,
  pos = [new Uint16Array(nv), new Uint16Array(nv), new Uint16Array(nv)],
  b8 = [0, 1, 2, 3].map(() => new Uint8Array(nv)),
  ind = [];
let v0 = 0;
const meta = { nv, nt, lo: LO, sc: SC, parts: [] };
for (const m of parts) {
  const map = new Int32Array(m.P.length).fill(-1);
  let k = 0;
  for (const t of m.T) for (const i of t) if (map[i] < 0) map[i] = k++; // renumbered in triangle order: tiny index deltas
  for (let i = 0; i < m.P.length; i++) if (map[i] < 0) map[i] = k++;
  const q = (d) => Math.round(clamp(d / 0.2, -1, 1) * 127) + 128,
    q1 = (d) => Math.round(clamp(d, 0, 1) * 255);
  m.P.forEach((p, i) => {
    const j = v0 + map[i];
    for (let a = 0; a < 3; a++) pos[a][j] = Math.round((p[a] - LO[a]) / SC);
    b8[0][j] = q(m.dB[i]);
    b8[1][j] = q(m.dC[i]);
    b8[2][j] = q1(m.ao[i]);
    b8[3][j] = q1(m.th[i]);
  });
  for (const t of m.T) ind.push(v0 + map[t[0]], v0 + map[t[1]], v0 + map[t[2]]);
  meta.parts.push({
    name: m.name,
    kind: m.kind,
    cols: m.cols,
    bone: m.bone,
    start: v0,
    count: m.P.length,
    eye: m.kind >= 1 && m.kind <= 3 ? +m.name.at(-1) : -1,
  });
  v0 += m.P.length;
}
const n3 = ind.length,
  out = new Uint8Array(nv * 10 + n3 * 3);
let o = 0;
for (const A of pos) {
  let p = 0;
  for (let i = 0; i < nv; i++) {
    let d = ((A[i] - p) << 16) >> 16;
    p = A[i];
    d = ((d << 1) ^ (d >> 31)) & 0xffff;
    out[o + i] = d & 255;
    out[o + nv + i] = d >> 8;
  }
  o += nv * 2;
}
for (const A of b8) {
  let p = 0;
  for (let i = 0; i < nv; i++) {
    out[o + i] = (A[i] - p) & 255;
    p = A[i];
  }
  o += nv;
}
{
  let hi = 0;
  for (let i = 0; i < n3; i++) {
    const d = hi - ind[i];
    if (d === 0) hi++;
    out[o + i] = d & 255;
    out[o + n3 + i] = (d >> 8) & 255;
    out[o + 2 * n3 + i] = d >> 16;
  }
}
const z = deflateRawSync(out, { level: 9 });
writeFileSync(new URL('./full.bin', import.meta.url), z);
writeFileSync(new URL('./full.json', import.meta.url), JSON.stringify(meta));
log(`${nv} vertices, ${nt} triangles, ${(z.length / 1024).toFixed(0)} KB`);
