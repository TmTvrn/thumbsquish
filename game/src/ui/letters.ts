/**
 * src/ui/letters.ts: our own lettering, so that no computer font ever appears. Letters are a few strokes each.
 *   clayWord()    rolls them as coils of clay, dented by thumbs and lit by the lamp
 *   scratched()   draws them with a point, as an SVG path
 */
const RAW = `A 0,1 .42,0;.42,0 .84,1;.17,.66 .67,.66
B 0,0 0,1;0,0 .44,.02 .62,.23 .44,.46 0,.47;0,.47 .52,.5 .72,.74 .52,.99 0,1
C .78,.2 .5,0 .15,.15 0,.5 .15,.85 .5,1 .78,.8
D 0,0 0,1;0,0 .46,.06 .76,.5 .46,.94 0,1
E 0,0 0,1;0,0 .6,0;0,.49 .5,.49;0,1 .62,1
F 0,0 0,1;0,0 .6,0;0,.49 .5,.49
G .78,.2 .5,0 .15,.15 0,.5 .15,.85 .5,1 .78,.86 .8,.56;.8,.56 .5,.56
H 0,0 0,1;.72,0 .72,1;0,.5 .72,.5
I 0,0 0,1
J .5,0 .5,.76 .27,1 0,.8
K 0,0 0,1;.66,0 0,.56;.2,.41 .7,1
L 0,0 0,1;0,1 .58,1
M 0,1 .07,0;.07,0 .48,.74;.48,.74 .89,0;.89,0 .96,1
N 0,1 0,0;0,0 .72,1;.72,1 .72,0
O .44,0 .11,.14 0,.5 .11,.86 .44,1 .77,.86 .88,.5 .77,.14 .44,0
P 0,0 0,1;0,0 .5,.03 .68,.27 .5,.52 0,.54
Q .44,0 .11,.14 0,.5 .11,.86 .44,1 .77,.86 .88,.5 .77,.14 .44,0;.56,.7 .95,1.08
R 0,0 0,1;0,0 .5,.03 .68,.27 .5,.52 0,.54;.28,.54 .7,1
S .66,.16 .37,0 .06,.13 .08,.36 .36,.49 .64,.62 .68,.86 .36,1 .02,.85
T 0,0 .8,0;.4,0 .4,1
U 0,0 0,.62 .11,.9 .38,1 .65,.9 .76,.62 .76,0
V 0,0 .4,1;.4,1 .8,0
W 0,0 .26,1;.26,1 .54,.24;.54,.24 .82,1;.82,1 1.08,0
X 0,0 .72,1;.72,0 0,1
Y 0,0 .38,.5;.76,0 .38,.5;.38,.5 .38,1
Z 0,0 .68,0;.68,0 0,1;0,1 .7,1
0 .36,0 .07,.2 0,.5 .07,.8 .36,1 .65,.8 .72,.5 .65,.2 .36,0
1 0,.2 .26,0;.26,0 .26,1
2 .02,.22 .3,0 .6,.2 .5,.5 0,1;0,1 .64,1
3 .02,.12 .32,0 .58,.2 .3,.46;.3,.46 .64,.7 .34,1 0,.86
4 .46,1 .46,0;.46,0 0,.68;0,.68 .66,.68
5 .56,0 .08,0;.08,0 .04,.42;.04,.42 .4,.38 .62,.68 .36,1 0,.88
6 .5,0 .12,.34 0,.7 .3,1 .6,.7 .32,.44 .04,.62
7 0,0 .62,0;.62,0 .2,1
8 .32,.46 .06,.24 .32,0 .58,.24 .32,.46 .02,.74 .32,1 .62,.74 .32,.46
9 .56,.36 .28,.56 .02,.3 .3,0 .58,.28 .5,.7 .2,1
- 0,.5 .36,.5
. .04,.98 .05,.98
! .04,0 .04,.66;.04,.98 .05,.98
? 0,.2 .3,0 .58,.22 .3,.5 .28,.66;.28,.98 .29,.98
/ 0,1 .5,0`;
type P = [number, number]; const FONT: Record<string, P[][]> = {}, WIDE: Record<string, number> = { ' ': 0.42 };
/** A soft line through the points. */
const bend = (p: P[], n = 7): P[] => { if (p.length < 3) return p; const o: P[] = [], closed = p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1], at = (i: number): P => (i < 0 ? (closed ? p[p.length - 2] : p[0]) : i >= p.length ? (closed ? p[1] : p[p.length - 1]) : p[i]); for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]); } o.push(p[p.length - 1]); return o; };
for (const l of RAW.split('\n')) { const s = l.slice(2).split(';').map((q) => bend(q.split(' ').map((x) => x.split(',').map(Number) as P))); FONT[l[0]] = s; WIDE[l[0]] = Math.max(...s.flat().map((q) => q[0])); }
const wob = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) - 0.5; };
/** Every stroke of a word, letters 1 high, slightly unruly. */
export function strokes(text: string, gap = 0.3, wild = 1): { lines: P[][]; width: number; at: Record<number, number> } {
  let x = 0; const lines: P[][] = [], at: Record<number, number> = {}; [...text.toUpperCase()].forEach((c, i) => { at[i] = x; const tilt = wob(i + 3) * 0.1 * wild, up = wob(i + 11) * 0.09 * wild, big = 1 + wob(i + 23) * 0.09 * wild; for (const s of FONT[c] ?? []) lines.push(s.map(([a, b]) => [x + a * big + (0.5 - b) * tilt, (b - 0.5) * big + 0.5 + up])); x += (WIDE[c] ?? 0.4) * big + (c === ' ' ? 0 : gap); }); return { lines, width: x - gap, at };
}
/** As an SVG picture, scratched with a point. `h`: letter height in pixels. */
export function scratched(text: string, h = 18, color = '#e9d9c2', weight = 0.11): string {
  const { lines, width } = strokes(text, 0.3, 0.6), m = weight, r = (v: number) => (v * h).toFixed(1); return `<svg width="${r(width + 2 * m)}" height="${r(1.2 + 2 * m)}" viewBox="${r(-m)} ${r(-m - 0.06)} ${r(width + 2 * m)} ${r(1.2 + 2 * m)}" fill="none" stroke="${color}" stroke-width="${r(weight)}" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${text}">${lines.map((l) => `<path d="M${l.map((p, i) => `${r(p[0] + wob(i * 3.1 + p[1]) * 0.015)} ${r(p[1])}`).join('L')}"/>`).join('')}</svg>`;
}

/** A word made of rolled clay. Returns a canvas `h` pixels per letter height, with room around it. */
export function clayWord(text: string, h: number, o: { fat?: number; rgb?: [number, number, number]; gap?: number; spots?: boolean } = {}): HTMLCanvasElement {
  const fat = o.fat ?? 0.15, { lines, width } = strokes(text, o.gap ?? 0.42), pad = fat * 1.7, W = Math.ceil((width + 2 * pad) * h), H = Math.ceil((1.16 + 2 * pad) * h), z = new Float32Array(W * H), id = new Float32Array(W * H), [R, G, B] = o.rgb ?? [172, 200, 22];
  const n2 = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a: number, b: number) => wob(a * 1.7 + b * 57.3); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  lines.forEach((l, k) => { let run = 0; for (let i = 0; i < l.length - 1 || (l.length === 1 && i < 1); i++) { // each coil: a fat round line, thicker here and thinner there
    const [ax, ay] = l[i], [bx, by] = l[Math.min(i + 1, l.length - 1)], x0 = (ax + pad) * h, y0 = (ay + pad) * h, x1 = (bx + pad) * h, y1 = (by + pad) * h, L = Math.hypot(x1 - x0, y1 - y0) || 1e-6, m = fat * h * 1.35;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - m)); y < Math.min(H, Math.max(y0, y1) + m); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - m)); x < Math.min(W, Math.max(x0, x1) + m); x++) { const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (L * L))), d = Math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)), r = fat * h * (1 + 0.26 * n2((run + t * L) / (h * 0.3) + k * 7, k)), q = r * r - d * d; if (q > 0) { const v = Math.min(Math.sqrt(q), r * 0.86) + 0.0001 * k, p = y * W + x; if (v > z[p]) { z[p] = v; id[p] = k + 1; } } } run += L; } });
  for (let k = 0; k < text.length * 1.3; k++) { const l = lines[k % lines.length], p = l[Math.floor((wob(k * 3 + 1) + 0.5) * (l.length - 1))], cx = (p[0] + pad) * h, cy = (p[1] + pad) * h, r = fat * h * (0.62 + 0.3 * wob(k + 70)), a = wob(k + 90) * 3; for (let y = Math.floor(cy - r * 1.4); y < cy + r * 1.4; y++) for (let x = Math.floor(cx - r * 1.4); x < cx + r * 1.4; x++) { if (x < 0 || y < 0 || x >= W || y >= H) continue; const dx = (x - cx) * Math.cos(a) + (y - cy) * Math.sin(a), dy = (y - cy) * Math.cos(a) - (x - cx) * Math.sin(a), d = Math.hypot(dx / 0.8, dy / 1.15) / r; if (d < 1) z[y * W + x] = Math.max(0, z[y * W + x] - (1 - d * d) * fat * h * 0.34 + Math.sin(Math.hypot(dx, dy + r) * (28 / h) * 3.2) * (1 - d) * h * 0.004); } } // thumbs
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, im = g.createImageData(W, H), S = (x: number, y: number) => z[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x, v = z[p]; if (v <= 0) continue; const e = Math.max(1, h / 110), gx = (S(Math.round(x + e), y) - S(Math.round(x - e), y)) / (2 * e) + n2(x / (h * 0.035), y / (h * 0.035)) * 0.2, gy = (S(x, Math.round(y + e)) - S(x, Math.round(y - e))) / (2 * e) + n2(x / (h * 0.035) + 40, y / (h * 0.035)) * 0.2, nz = 1 / Math.hypot(gx, gy, 1), nx = -gx * nz, ny = -gy * nz;
    const key = Math.max(0, nx * -0.55 + ny * -0.62 + nz * 0.56), rim = Math.max(0, nx * 0.86 + ny * -0.1 - nz * 0.1) ** 1.6, deep = Math.min(1, v / (fat * h * 0.5)), mott = 1 + 0.16 * n2(x / (h * 0.16), y / (h * 0.16)), spot = o.spots !== false && n2(x / (h * 0.3) + id[p] * 5, y / (h * 0.3) + 9) > 0.27, [r, q, b] = spot ? [128, 58, 160] : [R, G, B], l = (0.2 + 0.98 * key) * (0.62 + 0.38 * deep) * mott, i = p * 4;
    im.data[i] = Math.min(255, r * l * 1.05 + 70 * rim); im.data[i + 1] = Math.min(255, q * l + 88 * rim); im.data[i + 2] = Math.min(255, b * l * 0.92 + 150 * rim); im.data[i + 3] = 255 * Math.min(1, v / (h * 0.022)); }
  g.putImageData(im, 0, 0); return c;
}
