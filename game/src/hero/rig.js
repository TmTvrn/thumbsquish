// Turns a pose (a flat set of numbers) into bone matrices, lip curves and occluder spheres. From the acting test, with what a game needs
// on top: eyes that keep their size while he shrinks (eyeK), hands that hold on to a place in the room (arm.pin), and a last shear of
// everything together (roll, str) that leaves his eyes round.
import * as D from "./rigdef.js";
import { flatness, flatRest, rim } from "./flat.js";
const { add, sub, mul, dot, len, unit, cross, clamp, sstep, DEG, EYES, ARMS, TAIL, TEETH, TONGUE, SPINE, BONES, NB } = D;

// ---------------------------------------------------------------- small rotations (row-major 3x3) and quaternions [x, y, z, w]
export const qId = [0, 0, 0, 1];
export const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qAxis = (ax, a) => { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; };
export const qInv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const qRot = (q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
export const qNorm = (q) => { const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const qSlerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d = Math.min(1, d * s); if (d > 0.9995) return qNorm(a.map((v, i) => v + (b[i] * s - v) * t)); const o = Math.acos(d), so = Math.sin(o), x = Math.sin((1 - t) * o) / so, y = (s * Math.sin(t * o)) / so; return a.map((v, i) => v * x + b[i] * y); };
/** The rotation taking unit vector a to unit vector b the short way. */
export const qFromTo = (a, b) => { const d = dot(a, b); if (d < -0.9999) return qAxis(unit(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), Math.PI); const c = cross(a, b); return qNorm([c[0], c[1], c[2], 1 + d]); };
/** From a rotation given by its columns. */
export const qCols = (x, y, z) => { const t = x[0] + y[1] + z[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; } return qNorm(q); };
/** The rotation taking the orthonormal frame (a, b) to (a2, b2). */
export const qFrame = (a, b, a2, b2) => qMul(qCols(a2, b2, cross(a2, b2)), qInv(qCols(a, b, cross(a, b))));

const M = new Float32Array(NB * 12); // rows of 3x4 matrices
export const bones = M;
/** bone i := T(pos) R(q) S(scale along axis `ax`, `rad` across it) T(-rest) */
function setBone(i, rest, pos, q, axis, along, rad) {
	// written out: this runs for every bone of every drawing
	const o = i * 12, x = q[0], y = q[1], z = q[2], w = q[3], k = along - rad; let p0 = pos[0], p1 = pos[1], p2 = pos[2];
	for (let e = 0; e < 3; e++) {
		const f = k * axis[e], v0 = axis[0] * f + (e === 0 ? rad : 0), v1 = axis[1] * f + (e === 1 ? rad : 0), v2 = axis[2] * f + (e === 2 ? rad : 0), tx = 2 * (y * v2 - z * v1), ty = 2 * (z * v0 - x * v2), tz = 2 * (x * v1 - y * v0);
		const c0 = v0 + w * tx + y * tz - z * ty, c1 = v1 + w * ty + z * tx - x * tz, c2 = v2 + w * tz + x * ty - y * tx, u = rest[e]; M[o + e] = c0; M[o + 4 + e] = c1; M[o + 8 + e] = c2; p0 -= c0 * u; p1 -= c1 * u; p2 -= c2 * u;
	}
	M[o + 3] = p0; M[o + 7] = p1; M[o + 11] = p2;
}
const applyR = (o, r, p) => M[o + r * 4] * p[0] + M[o + r * 4 + 1] * p[1] + M[o + r * 4 + 2] * p[2] + M[o + r * 4 + 3];
const applyM = (o, p) => [applyR(o, 0, p), applyR(o, 1, p), applyR(o, 2, p)];
/** Where the dome carries a rest point, and how it turns the things stuck there. */
const FLAT = new Map(); let FL = 0; // FL: how flat he is in this pose
function onBody(p, key = p) {
	const W = D.chainWeights(SPINE, p[1] / SPINE.len, 1, []); let s = 0; const q = [0, 0, 0], X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0];
	if (FL > 0) { let f = FLAT.get(key); if (!f) FLAT.set(key, (f = sub(flatRest(key).p, key))); p = add(p, mul(f, FL)); }
	for (const [b, w] of W) { const o = b * 12; s += w; for (let r = 0; r < 3; r++) { q[r] += w * applyR(o, r, p); X[r] += w * M[o + r * 4]; Y[r] += w * M[o + r * 4 + 1]; Z[r] += w * M[o + r * 4 + 2]; } }
	const y = unit(Y), x = unit(sub(X, mul(y, dot(X, y))));
	return { p: mul(q, 1 / s), q: qCols(x, y, cross(x, y)), X, Y, Z };
}

/** A place on the rim of the pancake, carried along by the spine. */
function onRim(az, a, out) {
	const f = rim(az, a, out), W = D.chainWeights(SPINE, 0.2, 1, []); let s = 0; const p = [0, 0, 0];
	for (const [b, w] of W) { s += w; for (let r = 0; r < 3; r++) p[r] += w * applyR(b * 12, r, f.p); }
	const qb = onBody(LOW).q; return { p: mul(p, 1 / s), n: qRot(qb, f.n), t: qRot(qb, f.t) };
}

// ---------------------------------------------------------------- the tail's coil: curvature traced from the reference
const COILTH = (() => { // tangent angle at each bone of the tail, in the plane (tail direction, up)
	const P = D.COIL.map(([x, y]) => [(x - 320) / 100, (320 - y) / 100]), S = [];
	for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < 20; j++) { const t = j / 20; S.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3))); } }
	S.push(P.at(-1));
	const L = [0]; for (let i = 1; i < S.length; i++) L.push(L[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]));
	const total = L.at(-1), th = []; let prev = 0;
	for (let i = 1; i < S.length; i++) { let a = Math.atan2(S[i][1] - S[i - 1][1], S[i][0] - S[i - 1][0]); while (a - prev > Math.PI) a -= 2 * Math.PI; while (a - prev < -Math.PI) a += 2 * Math.PI; th.push([(L[i] + L[i - 1]) / 2, a]); prev = a; }
	const at = (s) => D.table(th, s), N = 200, sm = (s) => { let v = 0, w = 0; for (let k = -6; k <= 6; k++) { const g = Math.exp(-((k / 3) ** 2)); v += g * at(clamp(s + k * 0.026, 0, total)); w += g; } return v / w; };
	return { total, th: Array.from({ length: N + 1 }, (_, i) => sm((i / N) * total)), at(s) { const x = clamp(s / this.total, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)); return this.th[i] + (this.th[i + 1] - this.th[i]) * (x - i); } };
})();
export const coilLength = COILTH.total;
const SNUG = 0.9, PLUG = 0.95; // how tight a bend the tail takes before it thins (bend x radius), and how fat its tip stays in the coil
const TUP = unit(sub([0, 1, 0], mul(TAIL.dir, TAIL.dir[1]))), TZ = cross(TAIL.dir, TUP);

// ---------------------------------------------------------------- a sausage of bones along a curve
/** Bones i0..i1 of a chain along a cubic Bezier, frames carried along it without twist, then turned to meet qEnd. */
function sausage(c, i0, i1, restLen, A, TA, TB, B, qStart, qEnd, fat = 1, mid = 0) {
	const N = 24, P = [], L = [0];
	for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; P.push([0, 1, 2].map((k) => a * A[k] + b * TA[k] + d * TB[k] + e * B[k])); if (i) L.push(L[i - 1] + len(sub(P[i], P[i - 1]))); }
	const total = L[N], st = total / restLen, rad = fat * clamp(st, 0.3, 3) ** -0.5;
	const at = (s) => { if (s >= total) return { p: P[N], t: unit(sub(P[N], P[N - 1])) }; let i = 0; while (L[i + 1] < s) i++; const f = (s - L[i]) / (L[i + 1] - L[i] || 1), t0 = unit(sub(P[Math.min(N, i + 1)], P[i])), t1 = unit(sub(P[Math.min(N, i + 2)], P[Math.min(N - 1, i + 1)])), tm = i ? unit(sub(P[i], P[i - 1])) : t0; return { p: D.mix3(P[i], P[i + 1], f), t: unit(D.mix3(D.mix3(tm, t0, 0.5 + f / 2), t1, f / 2)) }; };
	const n = i1 - i0 + 1, F = []; let q = qStart, t = qRot(qStart, c.dir);
	for (let k = 0; k < n; k++) { const s = ((k * c.len) / (c.n - 1)) * st, f = at(s); q = qMul(qFromTo(t, f.t), q); t = f.t; F.push({ p: f.p, q, t, s }); }
	// the twist left over at the end, shared out along the length
	const e = F[n - 1], side = unit(cross(c.dir, Math.abs(c.dir[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])), want = qRot(qEnd, side), have = qRot(e.q, side), w = unit(sub(want, mul(e.t, dot(want, e.t))));
	let tw = Math.atan2(dot(cross(have, w), e.t), dot(have, w)); tw -= Math.round((tw - mid) / 6.283185) * 6.283185; // stay on one side of the half turn, so it never flips
	F.forEach((f, k) => { const a = tw * sstep(0, 1, k / (n - 1)), i = i0 + k, rest = add(c.p0, mul(c.dir, (i * c.len) / (c.n - 1))); setBone(c.first + i, rest, f.p, qMul(qAxis(f.t, a), f.q), c.dir, st, rad); });
	return { st, rad, F, tw };
}

// ---------------------------------------------------------------- the pose
/** Lip shapes: heights of the upper and lower lip at 7 stations from his right (image left) to his left, corner widths, how far each lip is pushed out. */
export const LU = [-1, -0.72, -0.42, -0.08, 0.3, 0.66, 1];
const NU = 15, U0 = -1.45, U1 = 1.45; // the lip curve as the shader reads it
export const LIPN = NU, LIP0 = U0, LIP1 = U1;
const cubicAt = (V, u) => { const n = 7; if (u <= -1) return V[0]; if (u >= 1) return V[6]; let i = 0; while (u > LU[i + 1]) i++; const h = LU[i + 1] - LU[i], t = (u - LU[i]) / h, m = (k) => (V[Math.min(n - 1, k + 1)] - V[Math.max(0, k - 1)]) / (LU[Math.min(n - 1, k + 1)] - LU[Math.max(0, k - 1)]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * V[i] + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * V[i + 1] + (t3 - t2) * h * m(i + 1); };
export const lips = new Float32Array(NU * 8); // per station: [top0, bot0, dyTop, dyBot], [dx, dzTop, dzBot, 0]
for (let i = 0; i < NU; i++) { const u = U0 + ((U1 - U0) * i) / (NU - 1); lips[i * 8] = D.lipTop(u) - 0.035 * 0; lips[i * 8 + 1] = D.lipBot(u); }

export const SPHERES = 19, spheres = new Float32Array(SPHERES * 4); // body 0-3, arm 4-9, arm 10-15, coil 16-18
export const eyeInfo = [0, 1, 2].map(() => ({ c: [0, 0, 0], f: [0, 0, 1], u: [0, 1, 0], l: [0, -1, 0] }));

/**
 * pose: { yaw, x, z, y, lean, side, twist, sy, belly, chest,
 *   stalk: [{ fx, fz, len, fat }], eye: [{ yaw, pitch, cy, cp, cr, up, lo, tilt, s }],
 *   arm: [{ p, q, raise, out, h0, h1, wr, fat }], fingers: [[a, b, c], ...], spread: [l, r],
 *   bow, taper, lump, lumpAt, stiff, tailLen, tongue: { up, curl, side, len, fat, ws, wc },
 *   curl, wag, tailUp, tailWave, mouth: { top[7], bot[7], xl, xr, zt, zb }, tooth: [{ z, rx, rz }] }
 */
export function solve(P) {
	FL = flatness(P.sy);
	const qr = qAxis([0, 1, 0], P.yaw), root = [P.x, P.y, P.z];
	// spine: from the table up, bending and stretching as it goes
	{
		const n = SPINE.n, dy = SPINE.len / (n - 1), rad = P.sy ** -0.5; let p = add(root, [0, 0, 0]);
		for (let i = 0; i < n; i++) {
			const t = i / (n - 1), k = t * (0.4 + 0.6 * t);
			const q = qMul(qr, qMul(qAxis([0, 1, 0], P.twist * t), qMul(qAxis([1, 0, 0], P.lean * k), qAxis([0, 0, 1], -P.side * k - P.bow * Math.sin(t * 3.1416)))));
			const along = P.sy * (1 + 0.0 * t), r = (1 + (rad - 1) * (1.15 - 0.3 * t)) * (1 + P.belly * Math.exp(-(((t - 0.22) / 0.26) ** 2)) + P.chest * Math.exp(-(((t - 0.72) / 0.28) ** 2)) + P.taper * (t - 0.42) + P.lump * Math.exp(-(((t - P.lumpAt) / 0.13) ** 2)));
			setBone(SPINE.first + i, [0, i * dy, 0], p, q, [0, 1, 0], along, r);
			p = add(p, qRot(q, [0, dy * along, 0]));
		}
		setLimb(0, P.sy, 1 + (rad - 1) * 1.0);
	}
	// stalks and eyes
	EYES.forEach((e, i) => {
		const s = P.stalk[i], b = onBody(e.root), L = e.chain.len, dir = e.chain.dir;
		const bend = (k) => qMul(b.q, qMul(qAxis([1, 0, 0], s.fx * k), qAxis([0, 0, 1], -s.fz * k)));
		const qb = bend(1); let tip = add(b.p, mul(qRot(qb, dir), L * s.len)); const E = P.eye[i], K = P.eyeK * E.size; tip = add(tip, mul(qRot(qb, dir), (K - 1) * e.R * 0.45)); if (s.hang > 1e-3) tip = D.mix3(tip, hangAt[i], s.hang); // hung in the air where he left them
		const qe = qMul(bend(1.25), qMul(qAxis([0, 1, 0], E.cy), qMul(qAxis(e.right, -E.cp), qAxis(e.face, E.cr))));
		const h = len(sub(tip, b.p)) / 3, r = sausage(e.chain, 0, e.chain.n - 1, L, b.p, add(b.p, mul(qRot(bend(0.15), dir), h)), sub(tip, mul(qRot(bend(1.75), dir), h)), tip, b.q, qe, s.fat * Math.min(1, E.size * 1.2) * P.eyeK ** 0.45); setLimb(4 + i, r.st, r.rad); setLimb(7 + i, E.ball * K, E.ball * K);
		const sr = E.s ** -0.5; setBone(e.bCup, e.c, tip, qe, e.up, E.s * K, sr * K);
		const S = (v) => qRot(qe, add(mul(v, sr * K), mul(e.up, (E.s - sr) * K * dot(v, e.up)))), bc = add(add(tip, S(sub(e.ball, e.c))), qRot(qe, mul(e.face, (E.ball - 1) * e.rb * 0.62 * K)));
		// the ball and its lids squash with the cup: the turn goes inside the stretch
		const put = (bone, q, k) => { const c = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => S(mul(qRot(q, v), k))), o = bone * 12; for (let a = 0; a < 3; a++) { for (let j = 0; j < 3; j++) M[o + a * 4 + j] = c[j][a]; M[o + a * 4 + 3] = bc[a] - (c[0][a] * e.ball[0] + c[1][a] * e.ball[1] + c[2][a] * e.ball[2]); } };
		put(e.bBall, qMul(qAxis(e.up, E.yaw), qAxis(e.right, -E.pitch)), E.ball);
		const qt = qAxis(e.face, E.tilt), tuck = (a) => 1 - 0.085 * sstep(40, 78, a);
		const qu = qMul(qt, qAxis(e.right, -E.up * DEG)), ql = qMul(qt, qAxis(e.right, E.lo * DEG));
		put(e.bUp, qu, tuck(E.up) * E.ball); put(e.bLo, ql, tuck(E.lo) * 0.985 * E.ball);
		Object.assign(eyeInfo[i], { c: bc, f: qRot(qe, e.face), u: qRot(qe, qRot(qu, e.up)), l: qRot(qe, qRot(ql, mul(e.up, -1))), tip, qe });
	});
	// arms and hands
	const chest = onBody(CHEST);
	ARMS.forEach((a, k) => {
		const A = P.arm[k], b = onBody(a.root), c = a.chain, step = c.len / (c.n - 1), s = a.side; let hq = qMul(chest.q, qNorm(A.q)); // A.q: rest hand -> posed hand, in the chest's frame
		const wide = 1 + Math.max(0, P.sy ** -0.5 - 1) * 0.85, low = Math.min(1, P.sy * 1.05), off = sub(A.p, CHEST); let hand = add(chest.p, qRot(chest.q, [off[0] * wide, off[1] * low, off[2] * wide])); hand[1] = Math.max(hand[1], P.y + 0.24); if (A.pin > 0) { hand = D.mix3(hand, A.w, A.pin); hq = qSlerp(hq, qNorm(A.wq), A.pin); } // the palm's middle: pushed out when he spreads, and never through the table
		const lie = FL * A.hug, g = 1 - 0.24 * lie, REACH = 2.04 - a.wrist, az0 = Math.atan2(a.root[0], a.root[2]); let R = null; // flat out, the arms lie along the rim of the pancake, pressed into it
		if (lie > 0) { R = onRim(A.az, -0.36, 0.06); hq = qSlerp(hq, qFrame(a.dir, a.palm, mul(R.t, -s), mul(R.n, -1)), lie); hand = D.mix3(hand, R.p, lie); }
		const d = qRot(hq, a.dir), W = sub(hand, mul(d, REACH * g));
		const t0 = qRot(b.q, unit([s * (0.75 + A.out), A.raise, 0.35]));
		const dist = len(sub(W, b.p)), h0 = A.h0 * (0.6 + 0.25 * dist), h1 = A.h1 * (0.55 + 0.25 * dist); let TA = add(b.p, mul(t0, h0)), TB = sub(W, mul(unit(add(d, [0, A.wr, 0])), h1)), fat = A.fat;
		if (lie > 0) { const az1 = A.az + (s * REACH * g) / 2.4, D1 = az1 - az0, r = onRim(az0 + D1 * 0.3, -0.25, 0.16), q = onRim(az0 + D1 * 0.7, -0.36, 0.14); TA = D.mix3(TA, r.p, lie); TB = D.mix3(TB, q.p, lie); fat *= 1 + (Math.min(1, 1.18 * Math.sqrt(dist / a.wrist)) - 1) * lie; }
		const q0 = qMul(qFromTo(qRot(b.q, a.dir), unit(D.mix3(t0, unit(sub(TA, b.p)), lie))), b.q);
		const { st, rad, F, tw } = sausage(c, 0, 8, a.wrist, b.p, TA, TB, W, q0, hq, fat, 0);
		setLimb(1 + k, st, rad); dbg.st[k] = +st.toFixed(2); dbg.tw[k] = tw;
		for (let i = 9; i < c.n; i++) setBone(c.first + i, add(a.root, mul(a.dir, i * step)), add(W, mul(d, (i * step - a.wrist) * g)), hq, a.dir, g, g);
		const upA = unit(cross(a.dir, a.palm)), sg = dot(upA, a.up) > 0 ? 1 : -1; // turning about it curls toward the palm
		a.fingers.forEach((f, j) => {
			const fc = f.chain, cu = P.fingers[k][j] * (1 - 0.62 * lie), sp = P.spread[k] * f.b * 2.2, ax = unit(cross(fc.dir, a.palm)); let q = qMul(hq, qMul(qAxis(a.palm, -sp * sg), qId)), p = add(W, qRot(hq, mul(sub(f.p0, add(a.root, mul(a.dir, a.wrist))), g)));
			const fs = fc.len / (fc.n - 1);
			for (let i = 0; i < fc.n; i++) { q = qMul(q, qAxis(ax, cu * [0.5, 0.95, 0.95, 0.72][i])); setBone(fc.first + i, add(f.p0, mul(fc.dir, i * fs)), p, q, fc.dir, g, g); p = add(p, mul(qRot(q, fc.dir), fs * g)); }
		});
		const o = (4 + k * 6) * 4, put = (i, p, r) => { spheres[o + i * 4] = p[0]; spheres[o + i * 4 + 1] = p[1]; spheres[o + i * 4 + 2] = p[2]; spheres[o + i * 4 + 3] = r; };
		put(0, F[3].p, 0.27 * rad); put(1, F[4].p, 0.29 * rad); put(2, F[6].p, 0.27 * rad); put(3, F[8].p, 0.22 * rad); Object.assign(handInfo[k], { p: hand, d, n: qRot(hq, a.palm), root: b.p }); put(4, hand, 0.27 * g); put(5, add(hand, mul(add(mul(d, 0.3), mul(qRot(hq, a.palm), 0.08)), g)), 0.24 * g);
	});
	// the tail: its traced curvature, wound tighter or looser, with a wag that runs down it
	{
		const c = TAIL.chain, b = onBody(TAIL.root), step = c.len / (c.n - 1), pts = [], tr = P.tailLen ** -0.5; let p = b.p; setLimb(3, P.tailLen, tr);
		const q0 = qMul(b.q, qMul(qAxis(TUP, P.wag), qAxis(TZ, P.tailUp)));
		const th0 = COILTH.at(0), ang = (i) => { const f = i / (c.n - 1), g = COILTH.at(f * COILTH.total) - th0; return th0 + g * (1 - P.stiff) * (1 + (P.curl - 1) * (0.35 + 0.65 * f + 0.65 * (1 - f) * sstep(0.7, 0.25, P.curl))) + P.tailWave * Math.sin(f * 5) * f; }, turn = (i) => qMul(q0, qMul(qAxis(TUP, (P.wag * 0.9 * i) / (c.n - 1)), qAxis(TZ, ang(i))));
		// wound tight, the inner turns press thinner instead of folding through themselves; the tip stays fat and plugs the middle
		const thin = Array.from({ length: c.n }, (_, i) => { const bend = Math.abs(ang(Math.min(c.n - 1, i + 1)) - ang(i - 1)) / (2 * step * P.tailLen); return clamp(SNUG / Math.max(1e-3, bend * tr * D.tailR(i * step - TAIL.base)), 0.7, 1); }), slim = (i) => { const n = c.n - 1, v = 0.25 * thin[Math.max(0, i - 1)] + 0.5 * thin[i] + 0.25 * thin[Math.min(n, i + 1)]; return v + (PLUG - v) * sstep(n - 3.5, n - 0.5, i) * sstep(0.6, 0.95, P.curl) * (1 - P.stiff); };
		for (let i = 0; i < c.n; i++) {
			setBone(c.first + i, add(TAIL.root, mul(TAIL.dir, i * step)), p, turn(i), c.dir, P.tailLen, tr * slim(i));
			pts.push(p); p = add(p, mul(qRot(turn(i + 0.5), c.dir), step * P.tailLen));
		}
		const put = (i, a, r) => { const o = (16 + i) * 4; spheres[o] = a[0]; spheres[o + 1] = a[1]; spheres[o + 2] = a[2]; spheres[o + 3] = r; };
		put(0, pts[5], 0.32); put(1, pts[9], 0.28); put(2, D.mix3(pts[14], pts[24], 0.5), 0.5);
		tailAxis.splice(0, 3, ...qRot(q0, TZ));
	}
	[[0.75, 1.32], [1.25, 1.3], [1.9, 1.12], [2.5, 0.8]].forEach(([y, r], i) => { const b = onBody(MID[i]); spheres.set([...b.p, r * (len(b.X) * 0.6 + 0.4) * (1 - FL) + 0.72 * FL], i * 4); });
	// lips
	const m = P.mouth;
	for (let i = 0; i < NU; i++) {
		const u = U0 + ((U1 - U0) * i) / (NU - 1), o = i * 8, uc = clamp(u, -1, 1);
		lips[o + 2] = cubicAt(m.top, uc) - D.lipTop(uc); lips[o + 3] = cubicAt(m.bot, uc) - D.lipBot(uc);
		lips[o + 4] = uc < 0 ? uc * m.xl : uc * m.xr; const b = Math.cos((uc * Math.PI) / 2) ** 0.7; lips[o + 5] = m.zt * b; lips[o + 6] = m.zb * b;
	}
	// teeth ride their lip
	TEETH.forEach((t, i) => {
		const T = P.tooth[i], x = ((t.u - U0) / (U1 - U0)) * (NU - 1), j = Math.floor(x), f = x - j, L = (k) => lips[j * 8 + k] * (1 - f) + lips[j * 8 + 8 + k] * f;
		const gap = Math.max(0, L(0) + L(2) - L(1) - L(3)), shy = Math.max(0, 0.34 - gap), gape = t.top ? 0 : sstep(0.8, 1.6, gap); // a shut mouth: the big tooth hangs over the lip, the small one sinks into it
		const off = add([0, L(t.top ? 2 : 3) - (t.top ? -0.12 : 1.05) * shy + 0.13 * gape, 0], add(mul(t.x, L(4)), mul(t.z, L(t.top ? 5 : 6) * 0.6 + T.z + (t.top ? 0.34 + 0.7 * Math.max(0, P.sy - 1) : -0.2) * shy + 0.03 * gape))), b = onBody(add(t.c, off), t.c);
		const q = qMul(b.q, qMul(qAxis(t.z, T.rz), qAxis(t.x, T.rx - (t.top ? 1.5 * shy : 0))));
		const gone = sstep(0.25, 0.75, FL); // pressed right into him while he is a pancake
		setBone(t.bone, t.c, D.mix3(b.p, onBody(LOW).p, gone * 0.6), q, t.y, clamp(P.sy * 1.35 - 0.12 * sstep(0.5, 0.38, P.sy), 0.35, 1) * (1 - 0.8 * gone), 1 - 0.8 * gone);
	});
	// the tongue: sunk in the floor of the mouth, riding half-way with the lower lip; it can lift, hang and carry a wave
	{
		const T = P.tongue, c = TONGUE.chain, j = (NU - 1) / 2, low = lips[j * 8 + 3], gap = clamp(lips[j * 8] + lips[j * 8 + 2] - lips[j * 8 + 1] - low, 0, 2), b = onBody(add(TONGUE.root, [-0.25 * sstep(0.8, 1.6, gap), low * 0.72 + 0.1 * sstep(0.35, 0.05, gap), 0]), TONGUE.root), wideOpen = sstep(0.8, 1.6, gap), room = clamp(gap * Math.min(1, P.sy) * 2.4, 0.3, 1), fat = T.fat * room;
		let p = b.p; const step = (c.len / (c.n - 1)) * T.len;
		for (let i = 0; i < c.n; i++) {
			const at = (f) => qMul(b.q, qMul(qAxis([0, 1, 0], T.side * f - 0.16 * wideOpen), qAxis([1, 0, 0], -(T.up + T.curl * f + f * (T.ws * Math.cos(4.2 * f) - T.wc * Math.sin(4.2 * f)))))), f = i / (c.n - 1), q = at(f);
			setBone(c.first + i, add(TONGUE.root, mul(TONGUE.dir, (i * c.len) / (c.n - 1))), p, q, c.dir, T.len, fat);
			p = add(p, mul(qRot(at(f + 0.5 / (c.n - 1)), c.dir), step));
		}
		setLimb(10, T.len, fat);
	}
	if (P.roll || P.str || P.slope) shear(P);
	return P;
}
/** Where his hands are: the palm's middle, the way the fingers point, the way the palm faces, and where the arm comes out of him. */
export const handInfo = [0, 1].map(() => ({ p: [0, 0, 0], d: [1, 0, 0], n: [0, 0, 1], root: [0, 0, 0] }));
/** The last thing done to a drawing: rolled in the picture's plane about a point inside him, and pulled long along one direction. His eyes only travel with it. */
function shear(P) {
	const c = Math.cos(P.slope - P.roll), s = Math.sin(P.slope - P.roll), a = Math.exp(P.str), b = a ** -0.5, u = Math.cos(P.strA), v = Math.sin(P.strA), O = [P.x, P.y + P.pivot, P.z], O2 = [O[0] * Math.cos(P.slope) - O[1] * Math.sin(P.slope), O[0] * Math.sin(P.slope) + O[1] * Math.cos(P.slope), O[2]]; // the slope of the ground turns him about his feet
	const R = [[c, -s, 0], [s, c, 0], [0, 0, 1]], T = [[b + (a - b) * u * u, (a - b) * u * v, 0], [(a - b) * u * v, b + (a - b) * v * v, 0], [0, 0, b]];
	const A = T.map((r) => [0, 1, 2].map((k) => r[0] * R[0][k] + r[1] * R[1][k] + r[2] * R[2][k])), by = (m, p) => m.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]), C = [P.x, P.y + Math.min(P.pivot, P.y * 3), P.z], O3 = add(by(T, sub(O2, C)), C), go = (p) => add(by(A, sub(p, O)), O3); // he is pulled long from where he touches the ground, or from his middle in the air
	const turn = (o, m, q) => { const L = [0, 1, 2].map((k) => by(m, [M[o + k], M[o + 4 + k], M[o + 8 + k]])); for (let r = 0; r < 3; r++) { for (let k = 0; k < 3; k++) M[o + r * 4 + k] = L[k][r]; M[o + r * 4 + 3] = q[r]; } };
	const eyes = new Set(); EYES.forEach((e, i) => { const I = eyeInfo[i], tip = go(I.tip); for (const [bn, rest] of [[e.bCup, e.c], [e.bBall, e.ball], [e.bUp, e.ball], [e.bLo, e.ball]]) { const o = bn * 12, at = add(tip, by(R, sub(applyM(o, rest), I.tip))); turn(o, R, [0, 0, 0]); const w = [0, 1, 2].map((r) => M[o + r * 4] * rest[0] + M[o + r * 4 + 1] * rest[1] + M[o + r * 4 + 2] * rest[2]); for (let r = 0; r < 3; r++) M[o + r * 4 + 3] = at[r] - w[r]; eyes.add(bn); } I.c = add(tip, by(R, sub(I.c, I.tip))); I.tip = tip; for (const k of ["f", "u", "l"]) I[k] = by(R, I[k]); });
	for (let i = 0; i < NB; i++) if (!eyes.has(i)) { const o = i * 12; turn(o, A, go([M[o + 3], M[o + 7], M[o + 11]])); }
	for (let i = 0; i < SPHERES; i++) { const o = i * 4, p = go([spheres[o], spheres[o + 1], spheres[o + 2]]); for (let k = 0; k < 3; k++) spheres[o + k] = p[k]; }
	for (const h of handInfo) { h.p = go(h.p); h.root = go(h.root); h.d = unit(by(A, h.d)); h.n = unit(by(R, h.n)); }
	tailAxis.splice(0, 3, ...by(R, tailAxis));
}
/** Stretch of each limb (along, across), for the shader to keep the clay's print at its own size: body, arms, tail, stalks, eyes, tongue. */
export const limbS = new Float32Array(11 * 4); const setLimb = (i, along, rad) => { limbS[i * 4] = along; limbS[i * 4 + 1] = rad; };
/** Where the eyes hang (in the picture, from his feet) when he drops from under them. */
export const hangAt = EYES.map((e) => [...e.c]);
const LOW = [0, 0.6, 0], MID = [0.75, 1.25, 1.9, 2.5].map((y) => [0, y, 0.05]), CHEST = [0, 1.75, 0.3];
// the middle of him has no skin to follow: say where it goes when he is flat (rest units: heights count for 0.4, widths for 1.6)
for (const [k, to] of [[CHEST, [0, 1.75, 0.3]], [LOW, [0, 1.4, 0.4]], ...[[-0.75, 1.35, 0], [0.75, 1.35, 0], [0, 1.35, 0.5], [0, 1.35, -0.5]].map((q, i) => [MID[i], q])]) FLAT.set(k, sub(to, k));
export const dbg = { st: [], tw: [] };
export const tailAxis = [0, 0, 1];
