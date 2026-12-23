// @ts-nocheck
/**
 * src/view/pot/skin.ts: the clay's fine skin (pores, rubbed prints, scratches, cracks, nicks), one tiling square. The recipe is thumbsquish/src/detail.js to the
 * last bit; here it is worked out a row at a time, which takes a third of the time.
 */
export function skinPixels(N = 1024): Uint8Array {
  let seed = 11;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const TILE = 2.6,
    H = new Float32Array(N * N),
    A = new Float32Array(N * N),
    W = N - 1,
    ppu = N / TILE,
    at = (x, y) => ((Math.floor(y) + 8 * N) & W) * N + ((Math.floor(x) + 8 * N) & W),
    q8 = (v) => Math.max(0, Math.min(255, Math.round(v * 127 + 128)));
  // soft noise on an n by n grid. row(y): along x at height y. col(y): the same net read the other way round, noise(y, x)
  const lattice = (n) => {
    const g = Float32Array.from({ length: n * n }, () => rnd() * 2 - 1),
      table = (shift) => {
        const a = new Uint16Array(N),
          b = new Uint16Array(N),
          u = new Float64Array(N);
        for (let x = 0; x < N; x++) {
          const X = ((x + shift) / N) * n,
            i = Math.floor(X),
            f = X - i;
          a[x] = i % n;
          b[x] = (a[x] + 1) % n;
          u[x] = f * f * (3 - 2 * f);
        }
        return { a, b, u };
      };
    const T = new Map(),
      of = (s) => {
        let t = T.get(s);
        if (!t) T.set(s, (t = table(s)));
        return t;
      },
      R = new Float64Array(n),
      use = (t, out) => {
        const { a, b, u } = t;
        for (let x = 0; x < N; x++) {
          const p = R[a[x]];
          out[x] = p + (R[b[x]] - p) * u[x];
        }
        return out;
      },
      frac = (y) => {
        const Y = (y / N) * n,
          j = Math.floor(Y),
          h = Y - j;
        return [j % n, (j + 1) % n, h * h * (3 - 2 * h)];
      };
    return {
      row(y, out, shift = 0) {
        const [c, d, v] = frac(y);
        for (let k = 0; k < n; k++) {
          const t = g[c * n + k];
          R[k] = t + (g[d * n + k] - t) * v;
        }
        return use(of(shift), out);
      },
      col(y, out) {
        const [c, d, v] = frac(y);
        for (let k = 0; k < n; k++) {
          const t = g[k * n + c];
          R[k] = t + (g[k * n + d] - t) * v;
        }
        return use(of(0), out);
      },
    };
  };
  const n5 = lattice(5),
    n12 = lattice(12),
    n33 = lattice(33),
    n90 = lattice(90),
    n240 = lattice(240),
    n420 = lattice(420),
    line = () => new Float64Array(N),
    a5 = line(),
    a12 = line(),
    a12s = line(),
    a12c = line(),
    a33 = line(),
    a33c = line(),
    a90 = line(),
    a240 = line(),
    a420 = line();
  const C = 9,
    cs = N / C,
    cell = Array.from({ length: C * C }, () => {
      const a = rnd() * 6.283;
      return {
        x: rnd(),
        y: rnd(),
        c: Math.cos(a),
        s: Math.sin(a),
        p: 6.283 / (5 + 3 * rnd()),
        a: rnd() < 0.42 ? 0 : 0.03 + 0.06 * rnd(),
        b: (rnd() - 0.5) * 0.006,
        g: rnd(),
      };
    });
  const kx = new Float64Array(9),
    ky = new Float64Array(9),
    kc = new Array(9);
  for (let y = 0; y < N; y++) {
    n5.row(y, a5);
    n12.row(y, a12);
    n12.row(y, a12s, 77);
    n12.col(y + 300, a12c);
    n33.row(y, a33);
    n33.col(y, a33c);
    n90.row(y, a90);
    n240.row(y, a240);
    n420.row(y, a420);
    let li = 1e9,
      lj = 1e9;
    for (let x = 0; x < N; x++) {
      const o = y * N + x,
        wx = x + 16 * a12[x],
        wy = y + 16 * a12c[x],
        ci = Math.floor(wx / cs),
        cj = Math.floor(wy / cs);
      let d1 = 1e9,
        d2 = 1e9,
        best = 0;
      if (ci !== li || cj !== lj) {
        li = ci;
        lj = cj;
        let q = 0;
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++, q++) {
            const k = cell[((((cj + j) % C) + C) % C) * C + ((((ci + i) % C) + C) % C)];
            kc[q] = k;
            kx[q] = (ci + i + k.x) * cs;
            ky[q] = (cj + j + k.y) * cs;
          }
      }
      for (let q = 0; q < 9; q++) {
        const dx = wx - kx[q],
          dy = wy - ky[q],
          d = dx * dx + dy * dy;
        if (d < d1) {
          d2 = d1;
          d1 = d;
          best = q;
        } else if (d < d2) d2 = d;
      }
      const B = kc[best],
        bx = wx - kx[best],
        by = wy - ky[best],
        edge = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) / 26),
        e = edge * edge * (3 - 2 * edge),
        rub = Math.min(1, Math.max(0, 0.5 * B.g * e + 0.35 + 0.7 * a5[x] + 0.3 * a12s[x]));
      let press = 0;
      if (B.a && e > 0) {
        const v = -bx * B.s + by * B.c,
          u = bx * B.c + by * B.s,
          broken = Math.min(1, Math.max(0, 0.35 + 1.6 * a33[x] + 0.5 * a12[x]));
        if (broken > 0) press = B.a * e * broken * Math.sin((v + B.b * u * u + 1.4 * a33c[x]) * B.p);
      }
      H[o] = press - 0.05 * (1 - e) * (1 - e) * (1 - e) + rub * rub * (0.11 * a240[x] + 0.07 * a420[x]) + 0.05 * a90[x];
      A[o] = rub;
    }
  }
  // drags of a wooden tool: bundles of fine parallel scratches
  for (let k = 0; k < 17; k++) {
    const cx = rnd() * N,
      cy = rnd() * N,
      a = rnd() * 6.283,
      ca = Math.cos(a),
      sa = Math.sin(a),
      L = ppu * (0.14 + 0.26 * rnd()),
      B = ppu * (0.02 + 0.045 * rnd()),
      R = Math.ceil(L),
      bend = (rnd() - 0.5) * 0.7,
      f = 4 + rnd() * 7,
      ph = rnd() * 9,
      amp = 0.08 + 0.13 * rnd();
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const u = i * ca + j * sa,
          v = -i * sa + j * ca - (bend * u * u) / L;
        if (Math.abs(u) > L || Math.abs(v) > B) continue;
        H[at(cx + i, cy + j)] +=
          amp *
          (1 - (u / L) ** 2) *
          (1 - (v / B) ** 2) *
          (Math.sin((v / B) * f + ph) * 0.7 + 0.5 * Math.sin((v / B) * f * 2.3 + ph * 2) - 0.4);
      }
  }
  // cracks: fine, wandering, forking, deepest in the middle; one lip stands a little proud
  const crack = (x, y, a, n, d, w, fork) => {
    for (let i = 0; i < n; i++) {
      a += (rnd() - 0.5) * 0.62;
      x += Math.cos(a);
      y += Math.sin(a);
      const f = Math.sin(((i + 1) / (n + 1)) * 3.1416) * d;
      for (let q = -3; q <= 3; q++)
        for (let r = -3; r <= 3; r++) {
          const s = q * Math.cos(a) - r * Math.sin(a);
          H[at(x + r, y + q)] -=
            f *
            0.24 *
            (Math.exp(-(q * q + r * r) / w) - 0.22 * Math.exp(-(((s - 2) ** 2 + (q * q + r * r) * 0.3) / 3)));
        }
      if (fork && rnd() < 0.035) crack(x, y, a + (rnd() < 0.5 ? 0.9 : -0.9), n * 0.35, d * 0.8, w * 0.8, false);
    }
  };
  for (let k = 0; k < 95; k++)
    crack(
      rnd() * N,
      rnd() * N,
      rnd() * 6.283,
      ppu * (0.05 + 0.2 * rnd() ** 1.6),
      0.3 + 0.6 * rnd(),
      1.4 + 1.5 * rnd(),
      true,
    );
  for (let k = 0; k < 15; k++) {
    // nicks of a fingernail: short deep crescents
    const cx = rnd() * N,
      cy = rnd() * N,
      a = rnd() * 6.283,
      r = ppu * (0.035 + 0.03 * rnd()),
      d = 0.3 + 0.3 * rnd();
    for (let i = 0; i <= 60; i++) {
      const t = a + (i / 60 - 0.5) * 1.9,
        f = Math.sin((i / 60) * 3.1416) * d * 0.14,
        x = cx + Math.cos(t) * r,
        y = cy + Math.sin(t) * r;
      for (let q = -3; q <= 3; q++)
        for (let s = -3; s <= 3; s++) {
          const v = s * Math.cos(t) + q * Math.sin(t),
            g = Math.exp(-(q * q + s * s) / 4);
          H[at(x + s, y + q)] -= f * g * (v > 0 ? 1.4 : 0.3);
        }
    }
  }
  for (let k = 0; k < 520; k++) {
    // pits and crumbs of every size, mostly tiny
    const cx = rnd() * N,
      cy = rnd() * N,
      r = ppu * (0.0035 + 0.017 * rnd() ** 4),
      s = rnd() < 0.72 ? -0.42 : 0.3,
      R = Math.ceil(r * 2.2),
      sq = 0.6 + 0.8 * rnd();
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) H[at(cx + i, cy + j)] += s * Math.exp(-(i * i * sq + (j * j) / sq) / (r * r));
  }
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const o = y * N + x;
      px[o * 4] = q8((H[y * N + ((x + 1) & W)] - H[y * N + ((x - 1) & W)]) * 3);
      px[o * 4 + 1] = q8((H[((y + 1) & W) * N + x] - H[((y - 1) & W) * N + x]) * 3);
      px[o * 4 + 2] = q8(H[o] * 1.5);
      px[o * 4 + 3] = Math.round(A[o] * 255);
    }
  return px;
}
