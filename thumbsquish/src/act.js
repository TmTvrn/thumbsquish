// The performance: about fifteen seconds of worrying, keyed by hand, then run through springs so soft parts follow late.
// Everything is worked out once at load into a table (a pose every 1/120 s of the loop), so any time can be asked for.
import { base, hand, MOUTH } from "./pose.js";
import { qAxis, qMul, qNorm } from "./rig.js";
import { DEG, VF, clamp, sstep } from "./rigdef.js";

export const LOOP = 15, RATE = 120;

// ---------------------------------------------------------------- a pose as a flat list of numbers
const walk = (o, path, out) => { for (const k of Object.keys(o)) { const v = o[k], p = path ? path + "." + k : k; if (typeof v === "number") out.push(p); else walk(v, p, out); } return out; };
export const CH = walk(base(), "", []);
const steps = CH.map((p) => p.split("."));
export const flat = (P, out) => { for (let i = 0; i < steps.length; i++) { let o = P; for (const k of steps[i]) o = o[k]; out[i] = o; } return out; };
export const fill = (P, a) => { for (let i = 0; i < steps.length; i++) { const s = steps[i]; let o = P; for (let j = 0; j < s.length - 1; j++) o = o[s[j]]; o[s[s.length - 1]] = a[i]; } return P; };

// ---------------------------------------------------------------- keys
const ease = {
	io: (t) => t * t * (3 - 2 * t), l: (t) => t, i: (t) => t * t * t, o: (t) => 1 - (1 - t) ** 3, h: (t) => (t < 1 ? 0 : 1),
	b: (t) => { const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; }, // shoots past, comes back
	a: (t) => { const c = 1.4; return (c + 1) * t * t * t - c * t * t; }, // winds up first
};
const mixV = (a, b, t) => { if (typeof a === "number") return a + (b - a) * t; if (Array.isArray(a)) return a.map((v, i) => mixV(v, b[i], t)); const o = {}; for (const k in a) { o[k] = mixV(a[k], b[k], t); if (k === "q") { let d = 0; for (let i = 0; i < 4; i++) d += a.q[i] * b.q[i]; if (d < 0) o.q = a.q.map((v, i) => v + (-b.q[i] - v) * t); o.q = qNorm(o.q); } } return o; };
/** keys: [time, value, ease into it]. The loop's last key leads back to its first. */
const track = (keys) => { const K = [...keys]; if (K[0][0] > 0) K.unshift([K.at(-1)[0] - LOOP, K.at(-1)[1], "l"]); if (K.at(-1)[0] < LOOP) K.push([LOOP + keys[0][0], keys[0][1], "io"]); return (t) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; const [t0, a] = K[i], [t1, b, e = "io"] = K[i + 1]; return mixV(a, b, ease[e](clamp((t - t0) / (t1 - t0 || 1), 0, 1))); }; };

// ---------------------------------------------------------------- the poses he passes through
const B = base();
const arm = (k, x, y, z, d, n, o) => ({ ...B.arm[k], ...hand(k, x, y, z, d, n), ...o });
const L = { // image left: his right arm
	wring: B.arm[0],
	bite: arm(0, 205, 428, 1.86, [0.9, 0.42, -0.1], [0, -0.2, -1], { raise: -0.5, out: 0.15 }),
	hug: arm(0, 225, 455, 1.72, [0.95, 0.25, -0.1], [0, -0.1, -1], { raise: -0.8, out: -0.15 }),
	fling: arm(0, 28, 322, 1.0, [-0.5, 0.84, 0.2], [0.1, 0.1, 1], { raise: -0.15, out: 0.3, h0: 1, h1: 1, fat: 1.12 }),
	hang: arm(0, 106, 474, 0.7, [-0.08, -1, 0.12], [0.75, 0, -0.65], { raise: -0.7, out: 0.1, h0: 0.7, h1: 0.7, fat: 1.3 }),
	windup: arm(0, 120, 455, 1.35, [-0.2, 0.7, 0.6], [0.1, -0.5, 0.6], { raise: -0.9, out: 0.2, h0: 0.8, h1: 0.8, fat: 1.25 }),
	wave: arm(0, 74, 340, 1.35, [-0.2, 0.96, 0.12], [0.08, -0.1, 1], { raise: -0.75, out: 0.1, h0: 1.05, h1: 1.05, fat: 1.15 }),
};
const R = { // image right: his left arm
	wring: B.arm[1],
	bite: arm(1, 262, 434, 1.88, [-0.75, 0.62, -0.05], [0, -0.2, -1], { raise: -1.1 }),
	hug: arm(1, 292, 470, 1.8, [-0.95, 0.2, -0.05], [0, -0.1, -1], { raise: -1.0, out: -0.2 }),
	fling: arm(1, 520, 388, 1.35, [0.8, 0.55, 0.2], [-0.1, 0.0, 1], { raise: 0.0, out: 0.6, h0: 1.1, h1: 1, fat: 1.12 }),
	hang: arm(1, 436, 486, 1.35, [0.1, -1, 0.15], [-0.6, 0, -0.8], { raise: -0.8, out: 0.1, h0: 0.7, h1: 0.7, fat: 1.25 }),
	windup: arm(1, 400, 440, 1.8, [0.1, 0.8, 0.5], [-0.1, -0.4, 0.7], { raise: -0.6, out: 0.2, h0: 0.9, h1: 0.8, fat: 1.2 }),
	heart: arm(1, 300, 508, 1.75, [-0.86, 0.45, 0], [0, -0.15, -1], { raise: -1.1, out: -0.1 }),
};
const M = MOUTH, fist = [0.8, 0.85, 0.9], open = [-0.12, -0.15, -0.1], soft = [0.3, 0.34, 0.4];

const T = {
	sy: track([[0, 1], [2.55, 1], [2.75, 1.025, "o"], [3.1, 1.02], [3.45, 1.06, "o"], [4.25, 1.05], [5.7, 0.84, "io"], [6.0, 0.82], [6.22, 0.7, "io"], [6.42, 1.46, "o"], [6.78, 1.32], [7.35, 1.28], [7.85, 1.02], [8.25, 1.0], [8.75, 1.1, "io"], [8.95, 1.1], [9.75, 0.85, "io"], [10.1, 0.86], [10.75, 0.98], [12.2, 1.0], [12.6, 1.03, "o"], [13.1, 1.02], [13.9, 0.99]]),
	belly: track([[0, 0], [4.3, 0], [5.8, 0.05], [6.22, 0.12], [6.42, -0.06, "o"], [7.4, -0.03], [8.8, -0.02], [9.8, 0.075], [10.8, 0.03], [12.5, 0]]),
	chest: track([[0, 0], [4.3, 0], [5.8, -0.05], [6.24, 0], [6.42, -0.1, "o"], [7.35, -0.08], [8.3, 0], [8.8, 0.075], [9.7, -0.03], [10.8, 0]]),
	y: track([[0, 0], [6.24, 0], [6.42, 0.34, "o"], [6.64, 0, "i"], [14, 0]]),
	lean: track([[0, 0.02], [2.6, 0.02], [3.4, -0.06], [4.2, -0.05], [5.8, 0.1], [6.2, 0.16], [6.42, -0.12, "o"], [7.3, -0.1], [8.0, 0.0], [8.8, -0.08], [9.7, 0.12], [10.6, 0.04], [11.4, 0.05], [12.5, 0.0], [13.6, 0.02]]),
	side: track([[0, 0.02], [1.2, -0.02], [2.6, 0.02], [3.3, 0.05], [4.2, 0.05], [5.8, 0.02], [6.22, -0.05], [6.42, 0.2, "o"], [7.4, 0.15], [8.4, 0], [9.8, 0.03], [10.8, -0.085], [12.0, -0.07], [12.7, 0.03], [13.8, 0.02]]),
	twist: track([[0, 0], [2.7, 0], [3.4, -0.1], [4.6, -0.08], [5.8, 0.02], [6.4, 0.06], [8, 0], [10.4, 0.12], [12.1, 0.12], [12.9, -0.06], [14, 0]]),
	wring: track([[0, 1], [2.6, 1], [2.72, 0, "o"], [4.4, 0], [5.4, 0.35], [6.1, 0.2], [6.3, 0], [13.4, 0], [14.2, 1]]),
	breath: track([[0, 1], [2.6, 1], [2.8, 0], [4.3, 0.1], [5.2, 1], [6.1, 0.4], [6.3, 0], [12.9, 0], [14, 1]]),
	shiver: track([[0, 0.12], [2.6, 0.1], [2.8, 0], [4.4, 0.1], [5.8, 1], [6.2, 1], [6.4, 0.5], [7.2, 0.7], [7.7, 0], [12.7, 0], [14, 0.12]]),
	wave: track([[0, 0], [10.75, 0], [11.0, 1], [11.95, 1], [12.25, 0]]),
	arm0: track([[0, L.wring], [2.6, L.wring], [2.95, L.hug], [4.3, L.hug], [5.6, L.bite], [6.05, L.bite], [6.24, L.hug], [6.31, L.windup, "l"], [6.42, L.fling, "o"], [7.45, L.fling], [8.1, L.windup], [8.8, L.windup], [9.6, L.hang], [10.15, L.hang], [10.42, L.windup, "io"], [10.8, L.wave, "b"], [12.05, L.wave], [12.75, L.windup], [13.6, L.wring]]),
	arm1: track([[0, R.wring], [2.6, R.wring], [3.0, R.hug], [4.3, R.hug], [5.5, R.bite], [6.05, R.bite], [6.24, R.hug], [6.33, R.windup, "l"], [6.44, R.fling, "o"], [7.55, R.fling], [8.3, R.heart], [8.8, R.heart], [9.7, R.hang], [10.4, R.hang], [11.0, R.heart], [12.5, R.heart], [13.4, R.wring]]),
	f0: track([[0, fist], [2.7, fist], [4.4, soft], [5.6, fist], [6.24, [1, 1, 1]], [6.42, open, "o"], [7.5, open], [8.2, soft], [10.3, soft], [10.8, [-0.02, 0.0, 0.08]], [12.2, soft], [13.4, fist]]),
	f1: track([[0, fist], [2.75, fist], [4.4, soft], [5.5, fist], [6.24, [1, 1, 1]], [6.44, open, "o"], [7.6, open], [8.3, soft], [12.9, soft], [13.5, fist]]),
	spread: track([[0, -0.45], [2.7, -0.45], [3.4, -0.2], [4.4, -0.2], [5.4, -0.45], [6.24, -0.3], [6.42, 0.62, "o"], [7.6, 0.5], [8.3, -0.1], [10.4, -0.1], [10.8, 0.4], [12.1, 0.36], [12.7, -0.1], [13.6, -0.45]]),
	curl: track([[0, 1], [2.7, 1], [3.3, 0.93], [4.4, 1], [5.9, 1.09], [6.24, 1.12], [6.46, 0.12, "o"], [7.3, 0.1], [8.3, 0.95], [8.8, 0.9], [9.9, 0.84], [11.2, 1.0], [12.4, 1.0], [13, 1.04], [14, 1]]),
	tailUp: track([[0, 0], [5.8, -0.1], [6.24, -0.16], [6.48, 0.3, "o"], [7.4, 0.26], [8.6, 0], [9.8, -0.2], [11, 0.05], [12.4, 0], [14, 0]]),
	mouth: track([[0, M.fret], [2.6, M.fret], [2.85, M.catch, "o"], [4.2, M.catch], [4.7, M.press], [6.05, M.press], [6.24, M.bite], [6.42, M.scream, "o"], [7.35, M.scream], [7.8, M.oh], [8.3, M.oh], [8.7, M.gasp], [8.98, M.gasp], [9.2, M.puff], [9.65, M.puff], [10.1, M.sag], [10.7, M.smile, "o"], [12.15, M.smile], [12.6, M.press, "io"], [13.0, M.press], [13.9, M.fret]]),
	// eyes: [yaw, pitch] in degrees from straight at the camera; 0 the short one, 1 the tall one, 2 the middling one
	g0: track([[0, [20, 11]], [0.55, [20, 11]], [0.62, [-14, -16]], [1.35, [-14, -16]], [1.43, [18, -20]], [2.1, [18, -20]], [2.18, [8, 4]], [2.6, [8, 4]], [2.68, [-46, 10], "o"], [4.3, [-46, 10]], [5.6, [-40, 14]], [6.2, [-10, -10]], [6.4, [-34, 6], "o"], [7.3, [-34, 6]], [7.8, [-42, 4]], [8.35, [-42, 4]], [8.6, [-8, -14]], [10.2, [-6, -12]], [10.42, [-1, -1], "o"], [12.75, [0, 0]], [12.84, [-34, 8], "o"], [13.5, [-34, 8]], [13.6, [22, -8]], [14.4, [20, 11]]]),
	g1: track([[0, [17, 4]], [0.9, [17, 4]], [0.98, [-18, -10]], [1.75, [-18, -10]], [1.83, [14, -22]], [2.5, [12, -18]], [3.1, [12, -18]], [3.2, [-40, 2], "o"], [4.3, [-38, 2]], [5.6, [-34, 6]], [6.2, [0, -12]], [6.4, [-26, 0], "o"], [7.3, [-26, 0]], [7.9, [-36, -4]], [8.4, [-36, -4]], [8.65, [0, -18]], [10.05, [0, -16]], [10.25, [0, -7], "o"], [12.2, [0, -7]], [12.3, [-36, 4], "o"], [13.7, [-34, 4]], [13.8, [-10, -14]], [14.5, [17, 4]]]),
	g2: track([[0, [-19, 13]], [0.35, [-19, 13]], [0.43, [10, -20]], [1.1, [10, -20]], [1.18, [-24, -8]], [2.3, [-24, -8]], [3.24, [-22, -6]], [3.35, [-52, 6], "o"], [4.3, [-50, 6]], [5.6, [-44, 8]], [6.2, [-8, -12]], [6.4, [-38, 4], "o"], [7.3, [-38, 4]], [8.0, [-46, 0]], [8.45, [-46, 0]], [8.7, [-6, -16]], [10.35, [-6, -14]], [10.6, [-3, -5], "o"], [12.5, [-3, -5]], [12.6, [-46, 6], "o"], [13.3, [-44, 6]], [13.4, [6, -18]], [14.3, [-19, 13]]]),
	plead: track([[0, 0], [10.2, 0], [10.9, 0.09], [12.2, 0.09], [12.5, 0], [14, 0]]), // hope makes them big
	pupil: track([[0, 0], [2.7, 0], [2.9, -0.02], [4.3, -0.01], [5.8, -0.03], [6.42, -0.085, "o"], [7.3, -0.075], [8.1, 0], [10.2, 0], [10.9, 0.07], [12.2, 0.07], [12.4, -0.02], [14, 0]]),
	// lids: how far each upper and lower lid stands open (degrees above and below the eye's middle), and the worried slant
	up: track([[0, [66, 74, 70]], [2.6, [66, 74, 70]], [2.75, [84, 74, 70]], [3.3, [84, 84, 84]], [4.3, [82, 82, 82]], [5.7, [40, 46, 42]], [6.05, [30, 34, 30]], [6.22, [-2, -2, -2], "io"], [6.38, [90, 90, 90], "o"], [7.4, [90, 90, 90]], [8.2, [64, 68, 62]], [8.8, [58, 62, 56]], [9.7, [20, 27, 17]], [10.15, [22, 29, 18]], [10.6, [72, 78, 72]], [12.2, [74, 80, 74]], [12.6, [84, 84, 84]], [14, [66, 74, 70]]]),
	lo: track([[0, [74, 78, 74]], [4.3, [80, 80, 80]], [5.7, [48, 54, 50]], [6.05, [36, 40, 36]], [6.22, [6, 6, 6], "io"], [6.38, [88, 88, 88], "o"], [7.4, [86, 86, 86]], [9.7, [66, 68, 64]], [10.7, [44, 50, 42]], [12.2, [46, 52, 44]], [12.6, [82, 82, 82]], [14, [74, 78, 74]]]),
	slant: track([[0, 1], [2.8, 0.3], [4.3, 0.3], [5.7, 1.4], [6.4, 0], [8.4, 0.6], [10.7, 1.0], [12.4, 0.4], [14, 1]]),
	// stalks: [toward the viewer, toward image right, length]
	s0: track([[0, [0, 0, 1]], [2.6, [0, 0, 1]], [2.9, [0.05, -0.3, 1.12], "o"], [4.3, [0.02, -0.26, 1.08]], [5.8, [-0.12, 0.12, 0.8]], [6.2, [0.1, 0.1, 0.72]], [6.44, [-0.12, -0.72, 1.55], "o"], [7.3, [-0.1, -0.64, 1.42]], [8.2, [0.05, -0.1, 1.02]], [8.8, [-0.08, -0.05, 1.08]], [9.8, [0.36, -0.16, 0.9]], [10.6, [0.08, 0.0, 1.03]], [12.3, [0.05, 0, 1.0]], [12.9, [0, -0.12, 1.04]], [14, [0, 0, 1]]]),
	s1: track([[0, [0, 0, 1]], [2.6, [0, 0, 1]], [3.15, [0, 0.06, 0.97]], [3.42, [0.08, -0.26, 1.1], "o"], [4.3, [0.05, -0.22, 1.06]], [5.8, [-0.1, -0.02, 0.72]], [6.2, [0.12, 0, 0.62]], [6.43, [-0.1, -0.24, 1.3], "o"], [7.3, [-0.08, -0.2, 1.22]], [8.3, [0, 0, 1.0]], [8.8, [-0.1, 0, 1.08]], [9.9, [0.42, 0.1, 0.84]], [10.7, [0.05, 0.1, 1.0]], [12.1, [0.05, 0.1, 1.0]], [12.4, [0, -0.16, 1.06]], [14, [0, 0, 1]]]),
	s2: track([[0, [0, 0, 1]], [2.6, [0, 0, 1]], [3.28, [0, 0.05, 0.98]], [3.55, [0.1, -0.24, 1.14], "o"], [4.3, [0.06, -0.2, 1.1]], [5.8, [-0.1, -0.14, 0.76]], [6.2, [0.1, -0.12, 0.68]], [6.45, [-0.12, 0.16, 1.6], "o"], [7.3, [-0.1, 0.12, 1.46]], [8.35, [0.02, 0.02, 1.02]], [8.8, [-0.06, 0.04, 1.08]], [9.9, [0.34, 0.26, 0.88]], [10.8, [0.08, 0.04, 1.04]], [12.4, [0.06, 0.02, 1.0]], [12.8, [0, -0.12, 1.06]], [14, [0, 0, 1]]]),
};
// blinks: [eye, when, how long shut]; hard ones slam and stick
const BLINKS = [[2, 0.36, 0.05], [0, 1.36, 0.04], [1, 1.76, 0.05], [1, 3.86, 0.1], [2, 3.98, 0.08], [0, 4.14, 0.14], [2, 4.22, 0.05], [0, 7.62, 0.06], [1, 7.74, 0.1], [2, 7.9, 0.06], [0, 8.12, 0.05], [2, 10.28, 0.05], [0, 10.4, 0.05], [1, 11.5, 0.05], [2, 11.56, 0.05], [0, 11.6, 0.05], [1, 12.24, 0.04], [2, 13.36, 0.05], [0, 13.56, 0.05]];
const shut = (e, t) => { let v = 0; for (const [i, at, hold] of BLINKS) if (i === e) { const d = t - at; if (d > -0.09 && d < hold + 0.2) v = Math.max(v, d < 0 ? sstep(-0.09, 0, d) : d < hold ? 1 : 1 - sstep(hold, hold + 0.2, d)); } return v; };
const TAU = Math.PI * 2, wv = (t, cycles, ph = 0) => Math.sin(((t * cycles) / LOOP) * TAU + ph); // whole cycles in a loop: seamless
const jit = (t, k) => Math.sin(t * 71 + k * 2.3) * 0.6 + Math.sin(t * 113 + k * 5.1) * 0.4;

/** The keyed pose at time t of the loop, before the springs. */
function keyed(t, P) {
	const g = (k) => T[k](t), wr = g("wring"), br = g("breath"), sh = g("shiver"), w = g("wave"), bw = wv(t, 27), hw = wv(t, 21);
	P.sy = g("sy") * (1 + 0.016 * br * bw) ; P.belly = g("belly") + 0.012 * br * bw; P.chest = g("chest") + 0.022 * br * wv(t, 27, -0.6);
	P.y = g("y"); P.x = 0.006 * sh * jit(t, 0); P.z = 0;
	P.lean = g("lean") + 0.012 * wr * wv(t, 8); P.side = g("side") + 0.012 * sh * jit(t, 1) + 0.012 * wr * wv(t, 5); P.twist = g("twist") + 0.02 * wr * hw;
	[0, 1, 2].forEach((i) => {
		const s = g("s" + i), S = P.stalk[i], E = P.eye[i], G = g("g" + i), b = shut(i, t), R0 = B.eye[i];
		S.fx = s[0] + 0.03 * wv(t, 6 + i, i * 2) + 0.012 * sh * jit(t, 3 + i); S.fz = s[1] + 0.035 * wv(t, 7 - i, i) + 0.02 * sh * jit(t, 6 + i); S.len = s[2] * (1 + 0.01 * br * bw) - 0.035 * b; S.fat = 1;
		E.yaw = 31 * Math.tanh(G[0] / 31) * DEG; E.pitch = G[1] * DEG; E.cy = 0.42 * (E.yaw - R0.yaw); E.cp = 0.35 * (E.pitch - R0.pitch); E.cr = -0.3 * s[1];
		const up = g("up")[i], lo = g("lo")[i]; E.up = up + (-9 - up) * b; E.lo = lo + (9 - lo) * b; E.tilt = g("slant") * [0.32, 0.14, -0.32][i];
		E.s = 1 - 0.1 * b + (Math.min(s[2], 1.3) - 1) * 0.16 + g("plead"); E.pupil = 4 * g("pupil") * [0.8, 1, 0.9][i];
	});
	[0, 1].forEach((k) => {
		const a = g("arm" + k), A = P.arm[k], s = k ? -1 : 1; Object.assign(A, a, { p: [...a.p], q: [...a.q] });
		// wringing: the hands roll round each other, half a beat apart
		const c = wv(t, 21, k * 2.4), d = wv(t, 21, k * 2.4 + 1.57);
		A.p[1] += wr * 0.055 * c; A.p[2] += wr * 0.05 * d; A.p[0] += wr * 0.03 * s * d + 0.012 * sh * jit(t, 9 + k); A.p[1] += 0.014 * sh * jit(t, 12 + k);
		A.q = qMul(qAxis(VF, wr * 0.16 * c * s), A.q);
		P.fingers[k] = g("f" + k).map((v, j) => v + wr * 0.16 * wv(t, 21, k * 2.4 + j * 0.8) + 0.05 * sh * jit(t, 20 + j + k * 3)); P.spread[k] = (k && t > 8 ? Math.min(g("spread"), -0.1) : g("spread"));
	});
	if (w > 0) { const c = Math.sin((t - 10.8) * TAU * 2.6); P.arm[0].q = qMul(qAxis(VF, -0.34 * w * c), P.arm[0].q); P.arm[0].p[0] -= 0.055 * w * c; P.fingers[0] = P.fingers[0].map((v, j) => v + w * (0.14 + 0.16 * Math.sin((t - 10.8) * TAU * 2.6 - 0.9 - j * 0.4))); P.side += 0.012 * w * c; }
	P.curl = g("curl") + 0.012 * wv(t, 9); P.tailUp = g("tailUp") + 0.03 * wv(t, 7); P.wag = 0.05 * wv(t, 11) + 0.02 * sh * jit(t, 30); P.tailWave = 0.05 * wv(t, 13, 1);
	const m = g("mouth"), tr = 0.012 * wr + 0.02 * sh + (t > 10.5 && t < 12.6 ? 0.012 : 0);
	P.mouth.top = m.top.map((v, i) => v + tr * jit(t * 0.32, i * 1.9)); P.mouth.bot = m.bot.map((v, i) => v + tr * 1.4 * jit(t * 0.32, i * 1.7 + 9) - 0.012 * br * bw); for (const k of ["xl", "xr", "zt", "zb"]) P.mouth[k] = m[k];
	return P;
}

// ---------------------------------------------------------------- springs: [how fast it follows (Hz), how much it settles (1 = no bounce)]
const RULES = [[/^sy$/, 4.2, 0.34], [/^belly$/, 3.2, 0.28], [/^chest$/, 3.6, 0.35], [/^(lean|side|twist)$/, 3.4, 0.45], [/^stalk\.0\.f/, 3.3, 0.3], [/^stalk\.1\.f/, 2.5, 0.27], [/^stalk\.2\.f/, 2.9, 0.29], [/^stalk\.\d\.len/, 4.6, 0.42], [/^eye\.\d\.(cy|cp|cr)/, 3.6, 0.45], [/^eye\.\d\.s$/, 6, 0.4], [/^eye\.\d\.(yaw|pitch)/, 11, 0.62], [/^eye\.\d\.pupil/, 8, 0.6], [/^arm\.\d\.p/, 5.2, 0.5], [/^arm\.\d\.q/, 6.5, 0.72], [/^arm/, 4.5, 0.7], [/^fingers/, 6, 0.45], [/^spread/, 6, 0.5], [/^curl$/, 2.6, 0.4], [/^(wag|tailUp|tailWave)$/, 2.6, 0.3], [/^mouth\.(top|bot)/, 7.5, 0.5], [/^mouth/, 7, 0.55]];
export const SPR = CH.map((c) => { const r = RULES.find(([re]) => re.test(c)); return r ? [r[1] * TAU, r[2]] : null; });
const IX = Object.fromEntries(CH.map((c, i) => [c, i]));

export function perform() {
	const n = CH.length, N = LOOP * RATE, table = new Float32Array(N * n), P = base(), x = new Float64Array(n), v = new Float64Array(n), k = new Float64Array(n), sub = 2, h = 1 / RATE / sub;
	flat(keyed(0, P), x); let pvy = 0, pvl = 0, pvs = 0, py = 0, pl = x[IX.lean], ps = x[IX.side], psy = 1, pvsy = 0;
	for (let i = -N; i < N; i++) {
		const t = (((i % N) + N) % N) / RATE; flat(keyed(t, P), k);
		// what the body does shakes what stands on it: accelerations at the crown
		const vy = (k[IX.y] - py) * RATE, vl = (x[IX.lean] - pl) * RATE, vs = (x[IX.side] - ps) * RATE, vsy = (x[IX.sy] - psy) * RATE;
		const ay = clamp((vy - pvy) * RATE + (vsy - pvsy) * RATE * 2.4, -60, 60), al = clamp((vl - pvl) * RATE, -40, 40), as = clamp((vs - pvs) * RATE, -40, 40);
		py = k[IX.y]; pvy = vy; pl = x[IX.lean]; pvl = vl; ps = x[IX.side]; pvs = vs; psy = x[IX.sy]; pvsy = vsy;
		for (let j = 0; j < 3; j++) { k[IX[`stalk.${j}.fx`]] -= al * 0.006; k[IX[`stalk.${j}.fz`]] -= as * 0.006 - (j - 1) * ay * 0.0016; k[IX[`stalk.${j}.len`]] -= ay * 0.0018; }
		k[IX.tailUp] -= ay * 0.006; k[IX.curl] += ay * 0.0006;
		for (let c = 0; c < n; c++) { const s = SPR[c]; if (!s) { x[c] = k[c]; continue; } for (let q = 0; q < sub; q++) { v[c] += (s[0] * s[0] * (k[c] - x[c]) - 2 * s[1] * s[0] * v[c]) * h; x[c] += v[c] * h; } }
		if (i >= 0) table.set(x, i * n);
	}
	return { table, n, N, at(t, out) { const f = (((t % LOOP) + LOOP) % LOOP) * RATE, i = Math.floor(f) % N, j = (i + 1) % N, u = f - Math.floor(f); for (let c = 0; c < n; c++) out[c] = table[i * n + c] * (1 - u) + table[j * n + c] * u; return out; } };
}
/** The camera breathes with him: creeps in on the dread, jumps back at the fright, settles close for the smile. [height of the view] */
const VIEW = track([[0, 6.9], [4.2, 6.9], [6.2, 6.0], [6.48, 9.3, "o"], [7.4, 9.0], [8.9, 7.3], [10.3, 6.5], [11.6, 6.25], [12.3, 6.3], [14, 6.9]]);
export const camera = (t) => VIEW(((t % LOOP) + LOOP) % LOOP);
/** Fast moves are shot on ones (24 a second), the rest on twos (12). */
export const cadence = (t) => { const u = ((t % LOOP) + LOOP) % LOOP; return (u > 2.6 && u < 2.85) || (u > 3.05 && u < 3.5) || (u > 6.12 && u < 6.95) || (u > 10.35 && u < 11.0) ? 24 : 12; };
export { base, clamp };
