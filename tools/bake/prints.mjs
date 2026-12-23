// Grows eight thumbprints and writes src/render/prints.bin: one 512 x 512 sheet, 4 columns x 2 rows of 128 x 256 cells, one byte a
// pixel, 128 = untouched, brighter = ridge pressed proud (deflated). Any sheet with this layout can take its place.
// Ridges start as noise and are combed again and again along a loop, whorl or arch flow: so they split, end and wander by
// themselves, as skin's do. No print here is, or is drawn from, a real person's. Run: node tools/bake/prints.mjs [preview.pgm]
import { writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
const W = 128,
  HT = 256,
  N = 512,
  sheet = new Uint8Array(N * N).fill(128);
let seed = 5;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const smooth = (n, sx, sy) => {
  const w = Math.ceil(W / sx) + 3,
    h = Math.ceil(HT / sy) + 3,
    g = Float32Array.from({ length: w * h }, () => rnd() * 2 - 1);
  return (x, y) => {
    const X = x / sx,
      Y = y / sy,
      i = Math.floor(X),
      j = Math.floor(Y),
      f = X - i,
      k = Y - j,
      u = f * f * (3 - 2 * f),
      v = k * k * (3 - 2 * k),
      a = g[j * w + i],
      b = g[j * w + i + 1],
      c = g[(j + 1) * w + i],
      d = g[(j + 1) * w + i + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
};
for (let k = 0; k < 8; k++) {
  const kind = ['loop', 'whorl', 'loop', 'arch', 'loop', 'whorl', 'arch', 'loop'][k],
    side = k % 2 ? 1 : -1,
    cx = 64 + (rnd() - 0.5) * 14,
    cy = 104 + rnd() * 24,
    wob = smooth(1, 40, 46),
    freq = smooth(1, 50, 60);
  // the flow: singular points bend it (cores +1/2, deltas -1/2), as in real prints
  const cores =
      kind === 'arch'
        ? []
        : kind === 'loop'
          ? [[cx, cy]]
          : [
              [cx, cy - 13],
              [cx + 3, cy + 15],
            ],
    deltas =
      kind === 'arch'
        ? []
        : kind === 'loop'
          ? [[cx + side * 44, cy + 74]]
          : [
              [cx - 50, cy + 72],
              [cx + 52, cy + 78],
            ];
  const theta = (x, y) => {
    let a = 0;
    for (const [u, v] of cores) a += 0.5 * Math.atan2(y - v, x - u);
    for (const [u, v] of deltas) a -= 0.5 * Math.atan2(y - v, x - u);
    if (kind === 'arch') a = 0.85 * Math.exp(-(((y - cy - 18) / 62) ** 2)) * Math.sin(((x - 64) / 64) * 2.6);
    return a + 0.16 * wob(x, y);
  };
  const R = 7,
    TH = 24,
    kern = []; // combs at 24 angles
  for (let a = 0; a < TH; a++) {
    const t = (a / TH) * Math.PI,
      c = Math.cos(t),
      s = Math.sin(t),
      K = [];
    let m = 0;
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const u = i * c + j * s,
          v = -i * s + j * c;
        K.push([u, v, Math.exp(-(u * u) / 18 - (v * v) / 9)]);
      }
    kern.push(K);
  }
  const lam = 6.1 + rnd() * 0.7,
    A = new Uint8Array(W * HT),
    P = new Float32Array(W * HT);
  let F = Float32Array.from({ length: W * HT }, () => rnd() * 2 - 1);
  for (let y = 0; y < HT; y++)
    for (let x = 0; x < W; x++) {
      const t = theta(x, y);
      A[y * W + x] = ((Math.round((t / Math.PI) * TH) % TH) + TH) % TH;
      P[y * W + x] = 6.2832 / (lam * (1 + 0.13 * freq(x, y)));
    }
  for (let it = 0; it < 14; it++) {
    const G = new Float32Array(W * HT);
    let top = 0;
    for (let y = 0; y < HT; y++)
      for (let x = 0; x < W; x++) {
        const o = y * W + x,
          K = kern[A[o]],
          p = P[o];
        let s = 0,
          q = 0;
        for (let j = -R; j <= R; j++)
          for (let i = -R; i <= R; i++, q++) {
            const yy = Math.min(HT - 1, Math.max(0, y + j)),
              xx = Math.min(W - 1, Math.max(0, x + i)),
              e = K[q];
            s += F[yy * W + xx] * e[2] * Math.cos(e[1] * p);
          }
        G[o] = s;
        top += s * s;
      }
    const g = 1.5 / Math.sqrt(top / G.length);
    for (let i = 0; i < G.length; i++) F[i] = Math.tanh(G[i] * g);
  }
  // pressure: heavy in the middle, patchy at the edge; creases of the skin cut across; ridges bead where the pores are
  const pr = smooth(1, 22, 26),
    bead = smooth(1, 3.2, 3.2),
    cut = Array.from({ length: 3 }, () => [40 + rnd() * 170, (rnd() - 0.5) * 0.7, rnd() * 9]);
  for (let y = 0; y < HT; y++)
    for (let x = 0; x < W; x++) {
      const o = y * W + x,
        u = (x - 64) / 58,
        v = (y - 128) / 118,
        e = Math.hypot(u, v),
        edge = Math.min(1, Math.max(0, (1 - e + 0.1 * pr(x, y)) * 4)),
        press = Math.min(1, Math.max(0, 0.78 + 0.62 * pr(x, y)));
      let h = Math.max(-0.75, F[o]) * (0.82 + 0.3 * bead(x, y));
      for (const [c, m, w] of cut)
        h -= 1.3 * Math.exp(-(((y - c - m * (x - 64) - 2.5 * Math.sin(x * 0.09 + w)) / 1.3) ** 2)) * (0.5 + 0.5 * h);
      sheet[((k >> 2) * HT + y) * N + (k % 4) * W + x] =
        128 + 8 * Math.round((h * edge * edge * (3 - 2 * edge) * press * 104) / 8);
    }
}
const z = deflateRawSync(sheet, { level: 9 });
writeFileSync(new URL('../../src/render/prints.bin', import.meta.url), z);
console.log(`prints.bin ${(z.length / 1024).toFixed(0)} KB`);
if (process.argv[2]) writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P5 ${N} ${N} 255\n`), sheet]));
