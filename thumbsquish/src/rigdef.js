// Thumbsquish's skeleton in his REST pose: shared by the offline sculptor (bake/) and the page (src/).
// 1 unit = 100 px of the 640 px reference. y is up, the floor is y = 0, he faces +z. The reference looks at him
// straight on from REF_YAW to his left (+x), so he reads as turned a little to image-left.
export const DEG = Math.PI / 180;
export const REF_YAW = 22 * DEG;

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// the reference camera's axes
const cy = Math.cos(REF_YAW), sy = Math.sin(REF_YAW);
export const VR = [cy, 0, -sy], VF = [sy, 0, cy], VU = [0, 1, 0];
/** Where the reference camera looks: the middle of the image, (320, 320). */
export const VT = add(mul(VR, 0.3), [0, 2.77, 0]);
/** A reference-image pixel, z units toward the camera from the plane through his axis, as a model point. */
export const I = (x, y, z = 0) => add(add(add(VT, mul(VR, (x - 320) / 100)), mul(VU, (320 - y) / 100)), mul(VF, z));

// ---------------------------------------------------------------- eyes
// c: cup centre, R: cup radius, rb: eyeball radius, open: opening radius, off: the ball's centre in front of the cup's
export const EYES = [
	{ name: "short", c: I(185, 226, 0.75), R: 0.49, rb: 0.415, open: 0.348, off: 0.17, root: I(219, 312, 0.42), rs: 0.2, face: unit(add(VF, add(mul(VR, 0.02), mul(VU, -0.03)))), glint: [0.42, 0.42], pr: 0.44 },
	{ name: "tall", c: I(279.5, 110, 0.45), R: 0.668, rb: 0.565, open: 0.482, off: 0.23, root: I(290, 296, 0.12), rs: 0.2, face: unit(add(VF, add(mul(VR, -0.1), mul(VU, -0.1)))), glint: [0.4, 0.36], pr: 0.435 },
	{ name: "medium", c: I(399.5, 203, 0.2), R: 0.58, rb: 0.495, open: 0.418, off: 0.2, root: I(341, 310, 0.0), rs: 0.225, face: unit(add(VF, add(mul(VR, -0.08), mul(VU, -0.08)))), glint: [-0.26, 0.42], pr: 0.43 },
];
for (const e of EYES) {
	e.up = unit(sub([0, 1, 0], mul(e.face, e.face[1]))); e.right = cross(e.up, e.face);
	e.ball = add(e.c, mul(e.face, e.off));
}

// ---------------------------------------------------------------- arms: straight out in the rest pose
export const ARMS = [-1, 1].map((s) => {
	const az = (s < 0 ? 80 : 73) * DEG, root = [s * 1.14 * Math.sin(az), s < 0 ? 1.6 : 1.42, 1.14 * Math.cos(az)];
	const dir = unit([s * 0.94, -0.12, s < 0 ? 0.3 : 0.5]);
	const palm = unit(sub([0, -0.25, -1], mul(dir, dot([0, -0.25, -1], dir)))); // the way the palm faces: back and down
	return { side: s, root, dir, palm, b: unit(cross(palm, dir)), len: 2.12, wrist: 1.86 };
});
/** Fingers in the hand's frame: along b, length, radius, top to bottom. */
export const FINGERS = [{ b: 0.315, l: 0.62, r: 0.168 }, { b: -0.01, l: 0.68, r: 0.158 }, { b: -0.31, l: 0.58, r: 0.145 }];
for (const a of ARMS) {
	const up = a.b[1] > 0 ? 1 : -1;
	a.up = mul(a.b, up);
	a.fingers = FINGERS.map((f) => ({ ...f, p0: add(add(a.root, mul(a.dir, a.len - 0.1)), add(mul(a.up, f.b), mul(a.palm, -0.05))), dir: unit(add(a.dir, mul(a.up, f.b * 0.75))) }));
}

// ---------------------------------------------------------------- the tail: straight in the rest pose
const troot = I(436, 508, -0.55), tdir = unit(add(VR, mul(VF, -0.12)));
export const TAIL = { root: troot, dir: tdir, len: 4.78, base: 0.42 }; // base: how much of it is inside the body
/** Radius along the visible tail (s = 0 where it leaves the body). */
const TR = [[-0.6, 0.4], [0, 0.375], [0.5, 0.33], [0.95, 0.27], [1.4, 0.222], [1.9, 0.212], [2.4, 0.208], [2.8, 0.205], [3.2, 0.19], [3.6, 0.16], [3.95, 0.14], [4.2, 0.125], [4.44, 0.1]];
export const table = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const t = (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * t; } return T.at(-1)[1]; };
export const tailR = (s) => table(TR, s);
export const STRIPES = [0.05, 0.47, 0.92, 1.42, 1.88, 2.38, 2.74, 3.33, 3.72, 3.99];
/** The coil's centre line, traced on the reference (image pixels). */
export const COIL = [[436, 508], [473, 491], [506, 470], [530, 444], [541, 404], [529, 363], [490, 346], [451, 363], [449, 401], [476, 422], [505, 412], [513, 387], [497, 372], [481, 382], [483, 396]];

// ---------------------------------------------------------------- the mouth, on the face's cylinder: x = azimuth * MR
export const MR = 1.3, MW = 0.96, MX = -0.02;
const U = [-1, -0.72, -0.42, -0.08, 0.3, 0.66, 1];
const TOP = [2.05, 2.36, 2.53, 2.545, 2.43, 2.27, 1.95], BOT = [2.0, 1.93, 2.0, 2.09, 2.04, 1.88, 1.83];
const smoothTable = (V) => (u) => { // Catmull-Rom over U
	const n = U.length; if (u <= -1) return V[0]; if (u >= 1) return V[n - 1];
	let i = 0; while (u > U[i + 1]) i++;
	const h = U[i + 1] - U[i], t = (u - U[i]) / h, m = (k) => (k <= 0 ? (V[1] - V[0]) / (U[1] - U[0]) : k >= n - 1 ? (V[n - 1] - V[n - 2]) / (U[n - 1] - U[n - 2]) : (V[k + 1] - V[k - 1]) / (U[k + 1] - U[k - 1]));
	const t2 = t * t, t3 = t2 * t;
	return (2 * t3 - 3 * t2 + 1) * V[i] + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * V[i + 1] + (t3 - t2) * h * m(i + 1);
};
export const lipTop = smoothTable(TOP), lipBot = smoothTable(BOT);

export const TEETH = [
	{ c: I(214.5, 359.5, 0.76), half: [0.218, 0.22, 0.14], roll: 5 * DEG, u: -0.35, top: true, yaw: 9 * DEG },
	{ c: I(296, 390, 1.17), half: [0.135, 0.2, 0.125], roll: -27 * DEG, u: 0.45, top: false, yaw: 24 * DEG },
];
for (const t of TEETH) { // axes: x across, y up its length, z out of the mouth; turned with the face there
	const a = t.yaw, z = [Math.sin(a), 0.05, Math.cos(a)], x0 = unit(cross([0, 1, 0], z)), y0 = cross(unit(z), x0), c = Math.cos(t.roll), s = Math.sin(t.roll);
	t.z = unit(z); t.x = add(mul(x0, c), mul(y0, s)); t.y = add(mul(x0, -s), mul(y0, c));
}

// ---------------------------------------------------------------- bones
// A chain is a straight run of bones; a vertex takes three of them (a quadratic B-spline), so it bends without kinks.
export const CHAINS = [], BONES = [];
const chain = (name, p0, dir, length, n) => { const c = { name, p0, dir: unit(dir), len: length, n, first: BONES.length }; for (let i = 0; i < n; i++) BONES.push({ chain: name, i }); CHAINS.push(c); return c; };
const bone = (name) => { BONES.push({ chain: name, i: 0 }); return BONES.length - 1; };
export const SPINE = chain("spine", [0, 0, 0], [0, 1, 0], 3.1, 6);
for (const e of EYES) { const d = sub(e.c, e.root); e.chain = chain("stalk-" + e.name, e.root, d, len(d), 7); }
for (const e of EYES) { e.bCup = bone("cup"); e.bBall = bone("ball"); e.bUp = bone("lidU"); e.bLo = bone("lidL"); }
for (const a of ARMS) { a.chain = chain("arm", a.root, a.dir, a.len, 11); for (const f of a.fingers) f.chain = chain("finger", f.p0, f.dir, f.l, 4); }
TAIL.chain = chain("tail", TAIL.root, TAIL.dir, TAIL.len, 34);
for (const t of TEETH) t.bone = bone("tooth");
export const NB = BONES.length;

/** Quadratic B-spline weights over a chain at parameter t (0..1): [bone, weight] x3, scaled by k. */
export function chainWeights(c, t, k, out) {
	const x = clamp(t, 0, 1) * (c.n - 1), i = Math.round(x), f = x - i;
	const W = [0.5 * (0.5 - f) ** 2, 0.75 - f * f, 0.5 * (0.5 + f) ** 2];
	for (let j = -1; j <= 1; j++) if (W[j + 1] * k > 1e-4) out.push([c.first + clamp(i + j, 0, c.n - 1), W[j + 1] * k]);
	return out;
}
/** How much a point belongs to a limb, and where along it: axial and lateral falloff at the limb's root. */
function limb(c, p, r, a0, a1) {
	const d = sub(p, c.p0), ax = dot(d, c.dir), lat = len(sub(d, mul(c.dir, ax)));
	return { t: ax / c.len, k: sstep(a0, a1, ax) * (1 - sstep(r * 1.25, r * 1.9, lat)), ax, lat };
}
/** The skin weights of a rest-pose point of the one-piece body (dome, stalks, arms, hands, tail). */
export function bodyWeights(p) {
	const out = [];
	let left = 1;
	for (const e of EYES) { const l = limb(e.chain, p, 0.36, 0.0, 0.42); if (l.k > 0) { chainWeights(e.chain, l.t, l.k, out); left -= l.k; } }
	{ const l = limb(TAIL.chain, p, 0.42, 0.25, 0.72); if (l.k > 0) { chainWeights(TAIL.chain, l.t, l.k, out); left -= l.k; } }
	for (const a of ARMS) {
		const l = limb(a.chain, p, 0.38, 0.28, 0.75);
		const k = l.ax > 0.75 && l.lat < 0.95 ? 1 : l.k;
		if (k <= 0) continue;
		let fk = 0;
		if (l.ax > a.len - 0.1) { // fingers: the nearest two share a point, by distance
			const F = a.fingers.map((f) => { const d = sub(p, f.p0), ax = dot(d, f.chain.dir); return { f, ax, d: len(sub(d, mul(f.chain.dir, clamp(ax, 0, f.l)))) / f.r }; });
			const S = F.map((q) => Math.exp(-12 * (q.d - 1))), sum = S.reduce((x, y) => x + y, 0);
			const best = F.map((q, i) => ({ ...q, w: S[i] / sum })).sort((x, y) => y.w - x.w).slice(0, 2), bs = best[0].w + best[1].w;
			for (const q of best) { const w = (q.w / bs) * sstep(-0.06, 0.12, q.ax) * k; if (w > 0) { chainWeights(q.f.chain, q.ax / q.f.l, w, out); fk += w; } }
		}
		if (k - fk > 1e-4) chainWeights(a.chain, l.t, k - fk, out);
		left -= k;
	}
	if (left > 1e-4) chainWeights(SPINE, p[1] / SPINE.len, left, out);
	out.sort((a, b) => b[1] - a[1]); out.length = Math.min(out.length, 8);
	const s = out.reduce((a, b) => a + b[1], 0); for (const o of out) o[1] /= s;
	return out;
}
