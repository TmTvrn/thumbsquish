// The clay's skin, made at load: a tiling map of what hands and tools leave behind, and the sheet of hero thumbprints.
import { DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter } from "three/webgpu";
import printBin from "./prints.bin";

export const TILE = 2.6; // model units one repeat covers
const tex = (px, N, wrap) => { const t = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = wrap; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
const PLANE = 2.2; // how much of his roundness a plane takes back
const q8 = (v) => Math.max(0, Math.min(255, Math.round(v * 127 + 128)));

/** R, G: slope; B: height (cavities dark); A: how rubbed the clay is here: 1 grainy, 0 pressed smooth. */
export function makeDetail(N = 1024) {
	let seed = 11; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
	const H = new Float32Array(N * N), A = new Float32Array(N * N), W = N - 1, ppu = N / TILE, at = (x, y) => ((Math.floor(y) + 8 * N) & W) * N + ((Math.floor(x) + 8 * N) & W);
	const lattice = (n) => { const g = Float32Array.from({ length: n * n }, () => rnd() * 2 - 1); return (x, y) => { const X = (x / N) * n, Y = (y / N) * n, i = Math.floor(X), j = Math.floor(Y), f = X - i, h = Y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), a = ((i % n) + n) % n, b = (a + 1) % n, c = (((j % n) + n) % n) * n, d = ((((j + 1) % n) + n) % n) * n; const t = g[c + a] + (g[c + b] - g[c + a]) * u, s = g[d + a] + (g[d + b] - g[d + a]) * u; return t + (s - t) * v; }; };
	const n5 = lattice(5), n12 = lattice(12), n33 = lattice(33), n90 = lattice(90), n240 = lattice(240), n420 = lattice(420);
	// presses: patches of every size, each a flat plane with its own tilt (told as slopes, so the planes are crisp at any
	// distance and cost nothing to draw), each keeping the direction its finger was rubbed in, some wiped quite smooth
	const GX = new Float32Array(N * N), GY = new Float32Array(N * N), cell = [], half = N / 2, wrap = (d) => (d > half ? d - N : d < -half ? d + N : d);
	for (let k = 0; k < 6000; k++) { const x = rnd() * N, y = rnd() * N, r = ppu * (0.11 + 0.33 * rnd() ** 1.6); if (cell.some((c) => Math.hypot(wrap(c.x - x), wrap(c.y - y)) < (c.r + r) * 0.86)) continue; const a = rnd() * 6.283, t = rnd() * 6.283, q = 0.17 * rnd(); cell.push({ x, y, r, c: Math.cos(a), s: Math.sin(a), k: 0.75 + 0.5 * rnd(), tx: q * Math.cos(t), ty: q * Math.sin(t), p: 6.283 / (4 + 3 * rnd()), a: rnd() < 0.45 ? 0 : 0.025 + 0.035 * rnd(), b: (rnd() - 0.5) * 0.006, g: rnd() }); }
	const Q = 32, qs = N / Q, near = Array.from({ length: Q * Q }, (_, o) => { const x = ((o % Q) + 0.5) * qs, y = (Math.floor(o / Q) + 0.5) * qs; return cell.map((c) => [Math.hypot(wrap(c.x - x), wrap(c.y - y)) / c.r, c]).sort((a, b) => a[0] - b[0]).slice(0, 9).map((v) => v[1]); });
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
		const o = y * N + x, wx = x + 9 * n12(x, y), wy = y + 9 * n12(y + 300, x); let d1 = 1e9, d2 = 1e9, B = null, E = null, bx = 0, by = 0, ex = 0, ey = 0;
		for (const k of near[Math.floor(y / qs) * Q + Math.floor(x / qs)]) { const dx = wrap(wx - k.x), dy = wrap(wy - k.y), u = dx * k.c + dy * k.s, v = -dx * k.s + dy * k.c, d = Math.sqrt(u * u + v * v * k.k * k.k) / k.r; if (d < d1) { d2 = d1; E = B; ex = bx; ey = by; d1 = d; B = k; bx = dx; by = dy; } else if (d < d2) { d2 = d; E = k; ex = dx; ey = dy; } }
		const gap = (d2 - d1) * B.r, m = 0.5 * Math.max(0, 1 - gap / 7), edge = Math.min(1, gap / 24), e = edge * edge * (3 - 2 * edge), v = -bx * B.s + by * B.c, u = bx * B.c + by * B.s, broken = Math.min(1, Math.max(0, 0.35 + 1.6 * n33(x, y) + 0.5 * n12(x, y)));
		GX[o] = (PLANE * ((bx * (1 - m) + ex * m) / ppu)) + (B.tx * (1 - m) + E.tx * m); GY[o] = (PLANE * ((by * (1 - m) + ey * m) / ppu)) + (B.ty * (1 - m) + E.ty * m);
		const rub = Math.min(1, Math.max(0, 0.5 * B.g * e + 0.35 + 0.7 * n5(x, y) + 0.3 * n12(x + 77, y)));
		H[o] = B.a * e * broken * Math.sin((v + B.b * u * u + 1.4 * n33(y, x)) * B.p) - 0.06 * (1 - e) ** 3 + rub * rub * (0.11 * n240(x, y) + 0.07 * n420(x, y)) + 0.05 * n90(x, y);
		A[o] = rub;
	}
	// drags of a wooden tool: bundles of fine parallel scratches
	for (let k = 0; k < 17; k++) {
		const cx = rnd() * N, cy = rnd() * N, a = rnd() * 6.283, ca = Math.cos(a), sa = Math.sin(a), L = ppu * (0.14 + 0.26 * rnd()), B = ppu * (0.02 + 0.045 * rnd()), R = Math.ceil(L), bend = (rnd() - 0.5) * 0.7, f = 4 + rnd() * 7, ph = rnd() * 9, amp = 0.08 + 0.13 * rnd();
		for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
			const u = i * ca + j * sa, v = -i * sa + j * ca - (bend * u * u) / L; if (Math.abs(u) > L || Math.abs(v) > B) continue;
			H[at(cx + i, cy + j)] += amp * (1 - (u / L) ** 2) * (1 - (v / B) ** 2) * (Math.sin((v / B) * f + ph) * 0.7 + 0.5 * Math.sin((v / B) * f * 2.3 + ph * 2) - 0.4);
		}
	}
	// cracks: fine, wandering, forking, deepest in the middle; one lip stands a little proud
	const crack = (x, y, a, n, d, w, fork) => { for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 0.62; x += Math.cos(a); y += Math.sin(a); const f = Math.sin(((i + 1) / (n + 1)) * 3.1416) * d; for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) { const s = q * Math.cos(a) - r * Math.sin(a); H[at(x + r, y + q)] -= f * 0.24 * (Math.exp(-(q * q + r * r) / w) - 0.22 * Math.exp(-(((s - 2) ** 2 + (q * q + r * r) * 0.3) / 3))); } if (fork && rnd() < 0.035) crack(x, y, a + (rnd() < 0.5 ? 0.9 : -0.9), n * 0.35, d * 0.8, w * 0.8, false); } };
	for (let k = 0; k < 95; k++) crack(rnd() * N, rnd() * N, rnd() * 6.283, ppu * (0.05 + 0.2 * rnd() ** 1.6), 0.3 + 0.6 * rnd(), 1.4 + 1.5 * rnd(), true);
	for (let k = 0; k < 15; k++) { // nicks of a fingernail: short deep crescents
		const cx = rnd() * N, cy = rnd() * N, a = rnd() * 6.283, r = ppu * (0.035 + 0.03 * rnd()), d = 0.3 + 0.3 * rnd();
		for (let i = 0; i <= 60; i++) { const t = a + (i / 60 - 0.5) * 1.9, f = Math.sin((i / 60) * 3.1416) * d * 0.14, x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r; for (let q = -3; q <= 3; q++) for (let s = -3; s <= 3; s++) { const v = s * Math.cos(t) + q * Math.sin(t), g = Math.exp(-(q * q + s * s) / 4); H[at(x + s, y + q)] -= f * g * (v > 0 ? 1.4 : 0.3); } }
	}
	for (let k = 0; k < 230; k++) { // pits and crumbs of every size, mostly tiny
		const cx = rnd() * N, cy = rnd() * N, r = ppu * (0.0035 + 0.017 * rnd() ** 4), s = rnd() < 0.72 ? -0.42 : 0.3, R = Math.ceil(r * 2.2), sq = 0.6 + 0.8 * rnd();
		for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) H[at(cx + i, cy + j)] += s * Math.exp(-(i * i * sq + (j * j) / sq) / (r * r));
	}
	const px = new Uint8Array(N * N * 4);
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = y * N + x; px[o * 4] = q8((H[y * N + ((x + 1) & W)] - H[y * N + ((x - 1) & W)]) * 3 + GX[o]); px[o * 4 + 1] = q8((H[((y + 1) & W) * N + x] - H[((y - 1) & W) * N + x]) * 3 + GY[o]); px[o * 4 + 2] = q8(H[o] * 1.5); px[o * 4 + 3] = Math.round(A[o] * 255); }
	return tex(px, N, RepeatWrapping);
}

/** The thumbprints (bake/prints.mjs, or any sheet with its layout): R, G slope of the ridges, B their height. */
export async function makePrints(N = 512) {
	const h = new Uint8Array(await new Response(new Blob([printBin]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()), px = new Uint8Array(N * N * 4), g = (x, y) => h[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))] / 128 - 1;
	const b = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) b[y * N + x] = (g(x, y) * 2 + g(x - 1, y) + g(x + 1, y) + g(x, y - 1) + g(x, y + 1)) / 6; // the sheet is stored coarse
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = y * N + x, f = (i, j) => b[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))]; px[o * 4] = q8((f(x + 1, y) - f(x - 1, y)) * 0.9); px[o * 4 + 1] = q8((f(x, y + 1) - f(x, y - 1)) * 0.9); px[o * 4 + 2] = q8(b[o]); px[o * 4 + 3] = 255; }
	return tex(px, N, ClampToEdgeWrapping);
}

/** Where fingers pressed him: [near this point of the rest pose, facing, half width, half height, turn, cell]. The last ones are small, and get reworked between poses. */
import { ARMS, EYES, TAIL, TEETH, add, mul, I, VF, VR, unit, DEG } from "./rigdef.js";
const pol = (az, y, r = 1.7) => [Math.sin(az * DEG) * r, y, Math.cos(az * DEG) * r], out = (az, up = 0.1) => unit([Math.sin(az * DEG), up, Math.cos(az * DEG)]);
const onCup = (i, a, tilt) => { const e = EYES[i], d = unit(add(add(mul(e.right, Math.cos(a)), mul(e.up, Math.sin(a))), mul(e.face, tilt))); return [add(e.c, mul(d, e.R * 1.15)), d]; }, onTail = (s, dn) => [add(add(TAIL.root, mul(TAIL.dir, TAIL.base + s)), mul(VF, 0.3)), unit(add(VF, [0, dn, 0]))];
export const DECALS = [
	[pol(66, 2.2), out(66), 0.24, 0.33, 0.5, 0], [pol(2, 0.85), out(2), 0.29, 0.4, -0.35, 4], [pol(-38, 0.95), out(-38), 0.22, 0.31, 0.8, 7], [pol(28, 2.75, 1.2), out(28, 0.5), 0.2, 0.27, -0.9, 2],
	[pol(150, 1.5), out(150), 0.28, 0.38, 0.3, 1], [pol(-125, 1.6), out(-125), 0.27, 0.37, -0.5, 0], [pol(100, 0.8), out(100), 0.25, 0.34, 0.2, 5],
	[...onCup(1, 2.35, 0.9), 0.17, 0.24, 0.9, 2], [...onCup(2, 0.55, 0.9), 0.16, 0.22, -0.7, 7], [...onCup(0, 2.6, 0.8), 0.13, 0.18, 0.4, 4], [...onCup(1, -0.7, 0.8), 0.15, 0.21, -0.4, 0],
	[...onTail(1.15, 0.2), 0.17, 0.23, 1.1, 3], [...onTail(2.35, -0.2), 0.14, 0.2, 0.4, 7],
	[add(TEETH[0].c, mul(TEETH[0].z, 0.14)), TEETH[0].z, 0.17, 0.23, 0.35, 4],
	[add(add(ARMS[0].root, mul(ARMS[0].dir, 1.1)), mul(ARMS[0].palm, -0.33)), mul(ARMS[0].palm, -1), 0.18, 0.25, 1.3, 2], [add(add(ARMS[1].root, mul(ARMS[1].dir, 1.0)), mul(ARMS[1].palm, -0.33)), mul(ARMS[1].palm, -1), 0.19, 0.26, 1.2, 0],
];
export const HEROES = DECALS.length;
for (const [az, y, r] of [[33, 0.7, 0.15], [82, 1.45, 0.13], [-62, 2.2, 0.12], [-12, 2.85, 0.11], [118, 2.1, 0.14], [-85, 0.9, 0.14], [-18, 1.5, 0.13], [-160, 1.4, 0.14]]) DECALS.push([pol(az, y, y > 2.5 ? 1.2 : 1.6), out(az), r, r * 1.35, az * 0.7, (DECALS.length * 5) % 8]);
