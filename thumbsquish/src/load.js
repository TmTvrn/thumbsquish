// Unpacks the sculpt (bake/sculpt.mjs wrote it): positions, inlay distances, occlusion, indices; then works out normals and skin.
import bin from "./thumbsquish.bin";
import meta from "./meta.json";
import { bodyWeights, ARMS, EYES, TAIL, clamp, dot, sub, len, mul, sstep } from "./rigdef.js";

/** Which occluder group a vertex belongs to: it is not darkened by its own. */
export const GROUP = { body: 0, armL: 1, armR: 2, tail: 3, eye: 4, tooth: 5 };

const CARVE = [1.2, 0.9, 0.95, 0.3, 0.2]; // by kind: body, cup, ball, lid, tooth
export async function loadSculpt() {
	const raw = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
	const { nv, nt, lo, sc, parts } = meta, n3 = nt * 3;
	let o = 0;
	const position = new Float32Array(nv * 3), data = new Uint8Array(nv * 4), index = new Uint32Array(n3);
	for (let a = 0; a < 3; a++) { let p = 0; for (let i = 0; i < nv; i++) { const z = raw[o + i] | (raw[o + nv + i] << 8); p = (p + ((z >>> 1) ^ -(z & 1))) & 0xffff; position[i * 3 + a] = p * sc + lo[a]; } o += nv * 2; }
	for (let a = 0; a < 4; a++) { let p = 0; for (let i = 0; i < nv; i++) { p = (p + raw[o + i]) & 255; data[i * 4 + a] = p; } o += nv; }
	for (let i = 0, hi = 0; i < n3; i++) { const d = raw[o + i] | (raw[o + n3 + i] << 8) | (raw[o + 2 * n3 + i] << 16); index[i] = hi - d; if (d === 0) hi++; }

	const normal = new Float32Array(nv * 3);
	for (let t = 0; t < n3; t += 3) {
		const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3, P = position;
		const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
		for (const i of [a, b, c]) { normal[i] += x; normal[i + 1] += y; normal[i + 2] += z; }
	}
	for (let i = 0; i < nv * 3; i += 3) { const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1; normal[i] /= l; normal[i + 1] /= l; normal[i + 2] /= l; }

	// carve the presses deeper than they are: push each normal away from its smoothed neighbourhood, and note crest or dip
	{
		const sm = normal.slice(), acc = new Float32Array(nv * 3), cnt = new Uint8Array(nv);
		for (let it = 0; it < 7; it++) {
			acc.fill(0); cnt.fill(0);
			for (let t = 0; t < n3; t += 3) for (let e = 0; e < 3; e++) { const a = index[t + e] * 3, b = index[t + ((e + 1) % 3)] * 3; acc[a] += sm[b]; acc[a + 1] += sm[b + 1]; acc[a + 2] += sm[b + 2]; cnt[index[t + e]]++; }
			for (let i = 0; i < nv; i++) { const k = 1 / (cnt[i] || 1), a = i * 3; const x = sm[a] * 0.3 + 0.7 * acc[a] * k, y = sm[a + 1] * 0.3 + 0.7 * acc[a + 1] * k, z = sm[a + 2] * 0.3 + 0.7 * acc[a + 2] * k, l = Math.hypot(x, y, z) || 1; sm[a] = x / l; sm[a + 1] = y / l; sm[a + 2] = z / l; }
		}
		for (const part of parts) { const G = CARVE[part.kind]; for (let i = part.start; i < part.start + part.count; i++) { const a = i * 3, x = normal[a] + G * (normal[a] - sm[a]), y = normal[a + 1] + G * (normal[a + 1] - sm[a + 1]), z = normal[a + 2] + G * (normal[a + 2] - sm[a + 2]), l = Math.hypot(x, y, z) || 1; normal[a] = x / l; normal[a + 1] = y / l; normal[a + 2] = z / l; } }
	}

	const boneA = new Uint8Array(nv * 4), boneB = new Uint8Array(nv * 4), wA = new Uint16Array(nv * 4), wB = new Uint16Array(nv * 4), ids = new Uint8Array(nv * 4);
	for (const part of parts) for (let i = part.start; i < part.start + part.count; i++) {
		const p = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]], j = i * 4;
		let group = part.kind === 4 ? GROUP.tooth : GROUP.eye, ramp = 1;
		if (part.bone >= 0) { boneA[j] = part.bone; wA[j] = 65535; }
		else {
			const W = bodyWeights(p);
			W.forEach(([b, w], k) => { if (k < 4) { boneA[j + k] = b; wA[j + k] = w * 65535; } else { boneB[j + k - 4] = b; wB[j + k - 4] = w * 65535; } });
			group = GROUP.body;
			ARMS.forEach((a, k) => { const ax = dot(sub(p, a.root), a.dir); let w = 0; for (const [b, x] of W) if (b >= a.chain.first && b < a.fingers[2].chain.first + 4) w += x; if (w > 0.5) { group = GROUP.armL + k; ramp = sstep(0.3, 1.0, ax); } });
			{ const v = sub(p, TAIL.root), ax = dot(v, TAIL.dir); if (ax > TAIL.base && len(sub(v, mul(TAIL.dir, ax))) < 0.5) { group = GROUP.tail; ramp = clamp((ax - TAIL.base) / (TAIL.len - TAIL.base), 0, 1); } }
			for (const e of EYES) { const v = sub(p, e.root), ax = dot(v, e.chain.dir); if (ax > 0.35 && len(sub(v, mul(e.chain.dir, ax))) < 0.5) group = GROUP.eye; }
			// how freely the lips may pull this point about: not at all where a limb is rooted
			if (group === GROUP.body) { ramp = 1; for (const [c, r] of [...ARMS.map((a) => [a.chain, 0.3]), ...EYES.map((e) => [e.chain, 0.3])]) { const v = sub(p, c.p0), ax = dot(v, c.dir), lat = len(sub(v, mul(c.dir, ax))); ramp *= 1 - sstep(-0.12, 0.26, ax) * (1 - sstep(r, r + 0.5, lat)); } }
		}
		ids[j] = part.kind; ids[j + 1] = group; ids[j + 2] = Math.round(ramp * 255); ids[j + 3] = Math.max(0, part.eye);
	}
	return { nv, nt, position, normal, data, index, boneA, boneB, wA, wB, ids, parts };
}
