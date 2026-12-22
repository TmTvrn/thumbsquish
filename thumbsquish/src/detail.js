// The clay's skin: a tileable map of fingerprints, tool drags and pits, made at load. R, G: slope; B: height; A: broad mottling.
import { DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from "three/webgpu";

export const TILE = 2.6; // model units one repeat covers
export function makeDetail(N = 1024) {
	let seed = 11; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
	const H = new Float32Array(N * N), A = new Float32Array(N * N), F = new Float32Array(N * N), W = N - 1;
	const lattice = (n) => { const g = Float32Array.from({ length: n * n }, () => rnd() * 2 - 1); return (x, y) => { const X = (x / N) * n, Y = (y / N) * n, i = Math.floor(X), j = Math.floor(Y), f = X - i, h = Y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), a = ((i % n) + n) % n, b = (a + 1) % n, c = (((j % n) + n) % n) * n, d = ((((j + 1) % n) + n) % n) * n; const t = g[c + a] + (g[c + b] - g[c + a]) * u, s = g[d + a] + (g[d + b] - g[d + a]) * u; return t + (s - t) * v; }; };
	const n4 = lattice(4), n9 = lattice(9), n17 = lattice(17), n40 = lattice(40), n110 = lattice(110), n300 = lattice(300);
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
		const o = y * N + x;
		A[o] = n4(x, y) * 0.5 + n9(x, y) * 0.35 + n17(x, y) * 0.2;
		H[o] = n17(x, y) * 0.5 + n40(x, y) * 0.32 + n110(x, y) * 0.2 + n300(x, y) * 0.12;
	}
	// fingerprints: arches, loops and whorls, each pressed at its own angle and fading at its edge
	const ppu = N / TILE;
	for (let k = 0; k < 46; k++) {
		const cx = rnd() * N, cy = rnd() * N, a = rnd() * 6.283, ca = Math.cos(a), sa = Math.sin(a), rx = ppu * (0.16 + 0.12 * rnd()), ry = rx * (1.25 + 0.5 * rnd()), kind = rnd(), amp = 0.12 + 0.16 * rnd(), pitch = ppu * (0.026 + 0.012 * rnd()), ox = (rnd() - 0.5) * rx, oy = (rnd() - 0.3) * ry * (kind < 0.35 ? 2.4 : 0.8), R = Math.ceil(ry * 1.05), wob = rnd() * 9;
		for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
			const u = i * ca + j * sa, v = -i * sa + j * ca, e = (u / rx) ** 2 + (v / ry) ** 2; if (e > 1) continue;
			const px = (Math.floor(cx + i) + N * 4) & W, py = (Math.floor(cy + j) + N * 4) & W, o = py * N + px;
			const w = u - ox + 0.07 * rx * Math.sin(v / (rx * 0.3) + wob), q = v - oy + 0.05 * rx * Math.sin(u / (rx * 0.24) + wob * 2);
			const d = kind < 0.35 ? q + (0.55 * w * w) / rx : Math.hypot(w * 1.35, q * (q < 0 ? 0.72 : 1)); // an arch, or a whorl drawn out below
			const m = Math.min(1, (1 - e) * 2.2) * Math.min(1, Math.max(0, 0.4 + n17(px, py) * 1.5 + n40(px, py) * 0.7)), r = Math.sin((d / pitch) * 6.283 + n40(px, py) * 1.2);
			F[o] = F[o] * (1 - Math.min(1, m * 1.6)) + amp * m * (r > 0 ? r * 0.8 : r); // a later press wipes the one under it
			if (e > 0.8) H[o] -= 0.05 * (e - 0.8) * 5 * m;
		}
	}
	for (let i = 0; i < H.length; i++) H[i] += F[i];
	// drags of a wooden tool: bundles of fine parallel scratches
	for (let k = 0; k < 26; k++) {
		const cx = rnd() * N, cy = rnd() * N, a = rnd() * 6.283, ca = Math.cos(a), sa = Math.sin(a), L = ppu * (0.16 + 0.3 * rnd()), B = ppu * (0.03 + 0.06 * rnd()), R = Math.ceil(L), bend = (rnd() - 0.5) * 0.7, f = 4 + rnd() * 7, ph = rnd() * 9, amp = 0.1 + 0.2 * rnd();
		for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
			const u = i * ca + j * sa, v = -i * sa + j * ca - (bend * u * u) / L; if (Math.abs(u) > L || Math.abs(v) > B) continue;
			const o = ((Math.floor(cy + j) + N * 4) & W) * N + ((Math.floor(cx + i) + N * 4) & W), m = (1 - (u / L) ** 2) * (1 - (v / B) ** 2);
			H[o] += amp * m * (Math.sin((v / B) * f + ph) * 0.7 + 0.5 * Math.sin((v / B) * f * 2.3 + ph * 2) - 0.4);
		}
	}
	// hairline creases where the clay was folded, wandering and branching
	for (let k = 0; k < 60; k++) {
		let x = rnd() * N, y = rnd() * N, a = rnd() * 6.283; const n = ppu * (0.08 + 0.22 * rnd()), d = 0.35 + 0.5 * rnd();
		for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 0.45; x += Math.cos(a); y += Math.sin(a); const f = Math.sin((i / n) * 3.1416) * d; for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) { const o = ((Math.floor(y + q) + 4 * N) & W) * N + ((Math.floor(x + r) + 4 * N) & W); H[o] -= f * 0.24 * Math.exp(-(q * q + r * r) / 2.6); } }
	}
	for (let k = 0; k < 170; k++) { // pits and crumbs
		const cx = rnd() * N, cy = rnd() * N, r = ppu * (0.004 + 0.012 * rnd() ** 2), s = rnd() < 0.75 ? -0.5 : 0.35, R = Math.ceil(r * 2);
		for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) H[((Math.floor(cy + j) + N) & W) * N + ((Math.floor(cx + i) + N) & W)] += s * Math.exp(-(i * i + j * j) / (r * r));
	}
	const px = new Uint8Array(N * N * 4), q = (v) => Math.max(0, Math.min(255, Math.round(v * 127 + 128)));
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
		const o = y * N + x, dx = H[y * N + ((x + 1) & W)] - H[y * N + ((x - 1) & W)], dy = H[((y + 1) & W) * N + x] - H[((y - 1) & W) * N + x];
		px[o * 4] = q(dx * 3); px[o * 4 + 1] = q(dy * 3); px[o * 4 + 2] = q(H[o] * 0.9); px[o * 4 + 3] = q(A[o] * 1.2);
	}
	const t = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType);
	t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
	return t;
}
