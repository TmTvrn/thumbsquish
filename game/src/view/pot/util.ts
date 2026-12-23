/** src/view/pot/util.ts: seeded chance and soft noise. Everything on the pot is made with these, so it looks the same every time. */
export const rng = (seed: number) => {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const seedOf = (id: string) => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
};
const hash = (i: number, j: number) => {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth value noise, 0..1. */
export const noise = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g),
    a = hash(i, j),
    b = hash(i, j + 1);
  return a + (hash(i + 1, j) - a) * u + (b + (hash(i + 1, j + 1) - b) * u - a - (hash(i + 1, j) - a) * u) * v;
};
/** ring() for a whole row of N angles at once, same numbers, a tenth of the work. */
const tables = new Map<number, { p: Uint16Array; q: Uint16Array; u: Float64Array }>(),
  knots = new Float64Array(256);
export const ringRow = (N: number, n: number, y: number, seed: number, out: Float64Array) => {
  let t = tables.get(N * 1000 + n);
  if (!t) {
    t = { p: new Uint16Array(N), q: new Uint16Array(N), u: new Float64Array(N) };
    for (let x = 0; x < N; x++) {
      const X = (x / N) * n,
        i = Math.floor(X),
        f = X - i;
      t.p[x] = i % n;
      t.q[x] = (i + 1) % n;
      t.u[x] = f * f * (3 - 2 * f);
    }
    tables.set(N * 1000 + n, t);
  }
  const j = Math.floor(y),
    g = y - j,
    v = g * g * (3 - 2 * g),
    s = seed * 131;
  for (let k = 0; k < n; k++) {
    const a = hash(k + s, j);
    knots[k] = a + (hash(k + s, j + 1) - a) * v;
  }
  const { p, q, u } = t;
  for (let x = 0; x < N; x++) {
    const a = knots[p[x]];
    out[x] = a + (knots[q[x]] - a) * u[x];
  }
  return out;
};
/** Noise on the pot's skin, without a seam: `n` patches round the pot (whole number), `y` already scaled. */
export const ring = (a: number, n: number, y: number, seed = 0) => {
  const x = ((((a / 6.283185307) % 1) + 1) % 1) * n,
    i = Math.floor(x),
    f = x - i,
    u = f * f * (3 - 2 * f),
    j = Math.floor(y),
    g = y - j,
    v = g * g * (3 - 2 * g),
    p = i % n,
    q = (i + 1) % n,
    s = seed * 131,
    A = hash(p + s, j),
    B = hash(q + s, j),
    C = hash(p + s, j + 1),
    D = hash(q + s, j + 1),
    t = A + (B - A) * u;
  return t + (C + (D - C) * u - t) * v;
};
