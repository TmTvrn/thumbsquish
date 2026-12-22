// The pose vocabulary: a neutral pose, hand placements, and mouth shapes, all authored in his rest-pose space.
import { I, VR, VF, VU, add, mul, sub, dot, unit, ARMS, REF_YAW, DEG, lipTop, lipBot } from "./rigdef.js";
import { qFrame, LU } from "./rig.js";

const v = (x, y, z) => add(add(mul(VR, x), mul(VU, y)), mul(VF, z)); // a direction as the reference camera sees it: right, up, near
/** A hand: palm at reference pixel (x, y), z near; fingers point along d, the palm faces n (both in view directions). */
export const hand = (k, x, y, z, d, n) => { const D = unit(v(...d)), N0 = v(...n), N = unit(sub(N0, mul(D, dot(N0, D)))); return { p: I(x, y, z), q: qFrame(ARMS[k].dir, ARMS[k].palm, D, N) }; };

const top0 = LU.map(lipTop), bot0 = LU.map(lipBot);
const lip = (top, bot, xl = 0, xr = 0, zt = 0, zb = 0) => ({ top, bot, xl, xr, zt, zb });
export const MOUTH = {
	fret: lip(top0, bot0),
	catch: lip([2.1, 2.3, 2.42, 2.42, 2.36, 2.24, 2.02], [2.05, 2.08, 2.06, 2.08, 2.05, 2.0, 1.95], -0.14, -0.12, 0.03, 0.05), // a held breath
	press: lip([1.9, 2.1, 2.25, 2.2, 2.29, 2.15, 1.86], [1.84, 2.03, 2.17, 2.13, 2.21, 2.07, 1.8], -0.1, -0.08, 0.05, 0.06), // lips pressed, wavering
	bite: lip([1.96, 2.12, 2.2, 2.16, 2.2, 2.12, 1.92], [1.9, 2.05, 2.13, 2.1, 2.13, 2.05, 1.86], -0.26, -0.24, 0.1, 0.1),
	scream: lip([2.26, 2.56, 2.7, 2.72, 2.64, 2.48, 2.14], [1.8, 1.34, 1.17, 1.25, 1.12, 1.2, 1.62], -0.24, -0.2, 0.08, 0.1),
	oh: lip([2.18, 2.3, 2.4, 2.43, 2.38, 2.28, 2.12], [2.12, 2.02, 1.93, 1.9, 1.94, 2.02, 2.04], -0.34, -0.32, 0.1, 0.1),
	gasp: lip([2.22, 2.4, 2.52, 2.55, 2.5, 2.38, 2.14], [2.14, 1.96, 1.82, 1.78, 1.82, 1.94, 2.04], -0.24, -0.22, 0.06, 0.06),
	puff: lip([2.12, 2.2, 2.29, 2.31, 2.28, 2.2, 2.08], [2.08, 2.06, 2.05, 2.04, 2.05, 2.06, 2.03], -0.46, -0.44, 0.2, 0.2), // blowing it all out
	sag: lip([2.12, 2.2, 2.25, 2.24, 2.22, 2.2, 2.12], [2.07, 2.08, 2.07, 2.05, 2.05, 2.07, 2.06], -0.05, 0.0, 0.03, 0.08),
	smile: lip([2.46, 2.36, 2.25, 2.3, 2.2, 2.27, 2.41], [2.4, 2.04, 1.85, 1.86, 1.81, 1.98, 2.34], 0.05, 0.08, 0.04, 0.06), // hopeful, not steady
};
export { hand as handAt };
export const base = () => ({
	yaw: -REF_YAW, x: 0, y: 0, z: 0, lean: 0, side: 0, twist: 0, sy: 1, belly: 0, chest: 0,
	stalk: [0, 1, 2].map(() => ({ fx: 0, fz: 0, len: 1, fat: 1 })),
	eye: [[20, 11], [17, 4], [-19, 13]].map(([y, p]) => ({ yaw: y * DEG, pitch: p * DEG, cy: 0, cp: 0, cr: 0, up: 82, lo: 82, tilt: 0, s: 1, pupil: 0 })),
	arm: [{ ...hand(0, 189, 451, 1.8, [0.9, 0.2, -0.3], [-0.15, -0.06, -1]), raise: -1.6, out: -0.3, h0: 1.0, h1: 0.7, fat: 1.45 }, { ...hand(1, 266, 456, 1.85, [-0.88, 0.3, -0.3], [0.15, -0.06, -1]), raise: -1.9, out: -0.75, h0: 1.05, h1: 0.85, fat: 1.35 }],
	fingers: [[0.8, 0.85, 0.9], [0.8, 0.85, 0.9]], spread: [-0.45, -0.45],
	curl: 1, wag: 0, tailUp: 0, tailWave: 0, mouth: structuredClone(MOUTH.fret), tooth: [{ z: 0, rx: 0, rz: 0 }, { z: 0, rx: 0, rz: 0 }],
});
