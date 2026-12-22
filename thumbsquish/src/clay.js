// The clay: one vertex deformer (lip warp, poke, boil, then skinning) and one light model, in TSL, so the same source runs
// on WebGPU and on WebGL2.
import { NodeMaterial, LightingModel, Vector3, Vector4 } from "three/webgpu";
import { Fn, vec2, vec3, vec4, float, int, attribute, uniform, uniformArray, texture, varyingProperty, positionWorld, cameraPosition, cameraViewMatrix, If, mix, smoothstep, clamp, max, min, dot, cross, normalize, length, sin, abs, exp, pow, fwidth, atan, reflect, select } from "three/tsl";
import { TILE } from "./detail.js";
import { MR, MW, MX, EYES } from "./rigdef.js";
import { bones, lips, spheres, LIPN, LIP0, LIP1, SPHERES } from "./rig.js";

const vecs = (n) => Array.from({ length: n }, () => new Vector4());
export const U = {
	bones: uniformArray(vecs(bones.length / 4), "vec4"), lips: uniformArray(vecs(LIPN * 2), "vec4"), spheres: uniformArray(vecs(SPHERES), "vec4"),
	eyeC: uniformArray(vecs(3), "vec4"), eyeF: uniformArray(vecs(3), "vec4"), eyeU: uniformArray(vecs(3), "vec4"), eyeL: uniformArray(vecs(3), "vec4"), // centre and cos(opening), forward and pupil size, upper and lower lid normals
	tail: uniform(new Vector4(0, 0, 1, 1)), wet: uniform(0), contact: uniform(new Vector4(0, 0, 1, 1)), // where he sits: x, z, radius, how firmly
	 pokeAt: uniform(new Vector3()), pokeN: uniform(new Vector3(0, 0, 1)), poke: uniform(0),
	boil: uniform(new Vector4(0, 0, 0, 0)), // three phases and an amplitude
	key: uniform(new Vector3(-0.35, 0.77, 0.56).normalize()), rim: uniform(new Vector3(0.62, 0.45, -0.7).normalize()), fill: uniform(new Vector3(0.8, 0.15, 0.6).normalize()),
	keyI: uniform(1.26), fillI: uniform(0.3), rimI: uniform(1.1), ambI: uniform(1), flat: uniform(0), detail: uniform(1), focus: uniform(20), dof: uniform(0),
};
export function upload(eyeInfo, cosOpen, pupil) {
	const put = (src, arr) => { for (let i = 0; i < arr.length; i++) arr[i].fromArray(src, i * 4); };
	put(bones, U.bones.array); put(lips, U.lips.array); put(spheres, U.spheres.array);
	eyeInfo.forEach((e, i) => { U.eyeC.array[i].set(...e.c, cosOpen[i]); U.eyeF.array[i].set(...e.f, pupil[i]); U.eyeU.array[i].set(...e.u, 0); U.eyeL.array[i].set(...e.l, 0); });
}

const REST_C = uniformArray(EYES.map((e) => new Vector4(...e.ball, e.rb)), "vec4"), REST_F = uniformArray(EYES.map((e) => new Vector4(...e.face, 0)), "vec4");
// ---------------------------------------------------------------- vertex: rest pose -> set
const aIds = attribute("ids", "uvec4"), aData = attribute("data", "vec4"), aPos = attribute("position", "vec3"), aNor = attribute("normal", "vec3");
/** The lip curves at u: a quadratic B-spline over the stations (soft enough to difference for normals). */
const lipAt = Fn(([x, row]) => {
	const i = x.round(), f = x.sub(i), a = i.toInt().mul(2).add(row);
	const g = (k) => U.lips.element(a.add(k * 2));
	return g(-1).mul(float(0.5).sub(f).pow2().mul(0.5)).add(g(0).mul(float(0.75).sub(f.mul(f)))).add(g(1).mul(float(0.5).add(f).pow2().mul(0.5)));
});
const warp = Fn(([p, face]) => {
	const q = p.toVar();
	If(aIds.x.equal(2), () => { // a pupil grows or shrinks by sliding the ball's skin along it, glint and all
		const e = aIds.w.toInt(), F = REST_F.element(e), C = REST_C.element(e), v = p.sub(C.xyz), l = length(v), along = dot(v, F.xyz), s = U.eyeF.element(e).w, side = v.sub(F.xyz.mul(along)), k = length(side).max(1e-4), a = atan(k, along), b = a.mul(mix(s, 1, smoothstep(0.5, 1.5, a)));
		q.assign(C.xyz.add(F.xyz.mul(b.cos()).add(side.div(k).mul(sin(b))).mul(l)));
	});
	If(face.greaterThan(0.001), () => {
		const az = atan(p.x, p.z), u = az.mul(MR).sub(MX).div(MW), x = clamp(u.sub(LIP0).div(LIP1 - LIP0).mul(LIPN - 1), 1, LIPN - 2).toVar();
		const A = lipAt(x, int(0)).toVar(), B = lipAt(x, int(1)).toVar(), v = p.y;
		const k = smoothstep(A.y, max(A.x, A.y.add(0.1)), v);
		const fall = face.mul(smoothstep(3.02, A.x.add(0.1), v)).mul(smoothstep(1.7, 0.12, A.y.sub(v))).mul(smoothstep(1.95, 1.22, abs(u))).mul(smoothstep(0.0, 0.35, p.z));
		const dy = mix(A.w, A.z, k).mul(fall), dz = mix(B.z, B.y, k).mul(fall), da = B.x.mul(fall).div(MR);
		const r = vec2(p.x, p.z).length(), a2 = az.add(da), r2 = r.add(dz);
		q.assign(vec3(sin(a2).mul(r2), v.add(dy), a2.cos().mul(r2)));
	});
	const d = q.sub(U.pokeAt), e = dot(d, d);
	q.addAssign(U.pokeN.mul(exp(e.mul(-7)).mul(-1).add(exp(e.mul(-2.6)).mul(0.28))).mul(U.poke));
	q.addAssign(sin(p.yzx.mul(2.9).add(U.boil.xyz)).add(sin(p.zxy.mul(6.7).add(U.boil.zxy.mul(1.7))).mul(0.45)).mul(U.boil.w));
	return q;
});

export const V = { rest: varyingProperty("vec3", "vRest"), nor: varyingProperty("vec3", "vNor"), c0: varyingProperty("vec3", "vC0"), c1: varyingProperty("vec3", "vC1"), c2: varyingProperty("vec3", "vC2"), data: varyingProperty("vec4", "vData"), aux: varyingProperty("vec4", "vAux") };
/** Soft occlusion of a point by the pose's spheres, skipping the group (spheres are ordered body, arm, arm, tail). */
export const sphereAO = (p, n, group) => {
	const occ = float(0).toVar(), groups = [[0, 4, 0], [4, 10, 1], [10, 16, 2], [16, 19, 3]];
	for (const [a, b, g] of groups) {
		const s = float(0).toVar();
		for (let i = a; i < b; i++) { const S = U.spheres.element(int(i)), d = S.xyz.sub(p), l = length(d), h = l.div(S.w).max(1.02); s.addAssign(clamp(dot(n, d).div(l).add(0.12), 0, 1).div(h.mul(h))); }
		occ.addAssign(group ? select(group.equal(g), float(0), s.min(0.95)) : s.min(0.9));
	}
	return exp(occ.mul(-1.05));
};
const deform = (full) => Fn(() => {
	const face = select(aIds.y.equal(0).and(aPos.z.greaterThan(0)), float(aIds.z).div(255), float(0)).toVar();
	const wa = attribute("wA", "vec4"), wb = attribute("wB", "vec4"), ia = attribute("boneA", "uvec4"), ib = attribute("boneB", "uvec4");
	const R = [0, 1, 2].map(() => vec4(0).toVar()), sum = dot(wa, vec4(1)).add(dot(wb, vec4(1)));
	const add = (i, w) => If(w.greaterThan(0), () => { const o = i.toInt().mul(3); R.forEach((r, k) => r.addAssign(U.bones.element(o.add(k)).mul(w))); });
	for (const c of "xyzw") add(ia[c], wa[c]);
	If(wb.x.greaterThan(0), () => { for (const c of "xyzw") add(ib[c], wb[c]); });
	R.forEach((r) => r.divAssign(sum));
	const w0 = warp(aPos, face).toVar(), h = vec4(w0, 1), pos = vec3(dot(R[0], h), dot(R[1], h), dot(R[2], h)).toVar();
	if (!full) return pos;
	const E = 0.012, lin = (v) => vec3(dot(R[0].xyz, v), dot(R[1].xyz, v), dot(R[2].xyz, v));
	const jx = lin(warp(aPos.add(vec3(E, 0, 0)), face).sub(w0).div(E)).toVar(), jy = lin(warp(aPos.add(vec3(0, E, 0)), face).sub(w0).div(E)).toVar(), jz = lin(warp(aPos.add(vec3(0, 0, E)), face).sub(w0).div(E)).toVar();
	const c0 = cross(jy, jz).toVar(), c1 = cross(jz, jx).toVar(), c2 = cross(jx, jy).toVar();
	const n = normalize(c0.mul(aNor.x).add(c1.mul(aNor.y)).add(c2.mul(aNor.z))).toVar();
	V.rest.assign(aPos); V.nor.assign(aNor); V.c0.assign(c0); V.c1.assign(c1); V.c2.assign(c2); V.data.assign(aData);
	// occlusion that follows the pose: limbs over the body, coils against coils, lids and rims over eyeballs
	const kind = aIds.x, ramp = float(aIds.z).div(255), ao = select(aIds.x.equal(1), aData.z.mul(0.7).add(0.3), aData.z).toVar();
	If(kind.equal(0).and(aIds.y.equal(4)), () => { ao.assign(ao.max(0.5)); }); // the end of a stalk, drawn out of its cup
	const dyn = sphereAO(pos, n, aIds.y).toVar();
	If(aIds.y.equal(1).or(aIds.y.equal(2)), () => { dyn.assign(mix(1, dyn, ramp.mul(0.85).add(0.15))); });
	If(aIds.y.equal(3), () => { const f = abs(dot(n, U.tail.xyz)); dyn.assign(dyn.mul(mix(1, mix(0.42, 1, smoothstep(0.0, 0.75, f)), smoothstep(0.24, 0.45, ramp).mul(U.tail.w)))); });
	If(kind.equal(2), () => {
		const e = aIds.w.toInt(), C = U.eyeC.element(e), d = normalize(pos.sub(C.xyz));
		dyn.assign(smoothstep(C.w.sub(0.1), C.w.add(0.2), dot(d, U.eyeF.element(e).xyz)).mul(0.62).add(0.38).mul(smoothstep(-0.06, 0.4, dot(d, U.eyeU.element(e).xyz).negate()).mul(0.5).add(0.5)).mul(smoothstep(-0.06, 0.3, dot(d, U.eyeL.element(e).xyz).negate()).mul(0.4).add(0.6)));
	});
	dyn.mulAssign(float(1).sub(smoothstep(0.55, 0.0, pos.y).mul(clamp(float(0.45).sub(n.y.mul(0.8)), 0, 1)).mul(0.75))); // the table takes light from his underside
	V.aux.assign(vec4(float(kind), ao.mul(dyn), dyn, float(aIds.w)));
	return pos;
})();

// ---------------------------------------------------------------- fragment
const lin = (h) => { const c = [16, 8, 0].map((s) => ((h >> s) & 255) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return vec3(...c); };
export const PAL = { lime: 0xabc504, purple: 0x8f4a98, cream: 0xe9d0aa, black: 0x262424, white: 0xe9e5dc, red: 0x86302f };
const S = { Ng: null, alb: null, N: null, rough: null, thin: null, ao: null, cav: null };

class ClayLight extends LightingModel {
	start(b) { this.shadow = float(1).toVar("keyShadow"); super.start(b); }
	direct({ lightNode }) { if (lightNode.shadowNode) this.shadow.mulAssign(lightNode.shadowNode); }
	finish({ context }) {
		const { alb, N, rough, thin, ao, sss } = S, Vw = normalize(cameraPosition.sub(positionWorld)), nv = clamp(dot(N, Vw), 0.02, 1);
		// key: a big softbox. Light bleeds a little past the terminator, warmer and yellower the thinner the clay.
		const w = sss.mul(float(0.22).add(thin.mul(0.5))).add(0.26), nl = dot(N, U.key), wrap = clamp(nl.add(w).div(w.add(1)), 0, 1).pow(1.1);
		const sh = pow(mix(mix(float(1), this.shadow, smoothstep(-0.05, 0.5, dot(S.Ng, U.key))), float(0.3), S.maw), vec3(1).div(w.mul(1.6).add(1)));
		const spec = (L, a, k) => { const H = normalize(L.add(Vw)), nh = clamp(dot(N, H), 0, 1), l = clamp(dot(N, L), 0, 1), a2 = a.mul(a).mul(a).mul(a), d = nh.mul(nh).mul(a2.sub(1)).add(1), D = a2.div(d.mul(d).mul(3.14159)), kk = a.add(1).pow2().div(8), G = l.div(l.mul(kk.oneMinus()).add(kk)).div(nv.mul(kk.oneMinus()).add(kk)).mul(0.25), F = float(0.045).add(clamp(dot(H, Vw), 0, 1).oneMinus().pow(5).mul(0.955)); return D.mul(G).mul(F).mul(k).mul(3.14159); };
		const keyC = vec3(1.0, 0.965, 0.91).mul(U.keyI), fillC = vec3(0.78, 0.88, 1.0).mul(U.fillI), rimC = vec3(1.0, 0.86, 0.7).mul(U.rimI);
		const diff = wrap.mul(sh).mul(keyC).toVar();
		diff.addAssign(clamp(dot(N, U.fill).mul(0.6).add(0.4), 0, 1).pow(1.5).mul(ao).mul(fillC));
		// the room: a pale ceiling, a dim gray table, a touch of front bounce; clay lights its own creases (multi-bounce occlusion)
		const up = N.y.mul(0.5).add(0.5), amb = mix(vec3(0.15, 0.15, 0.145), vec3(0.34, 0.35, 0.37), smoothstep(0, 1, up)).add(vec3(0.19, 0.187, 0.18).mul(clamp(N.z, 0, 1)));
		const a = alb.mul(2.0404).sub(0.3324), bb = alb.mul(-4.7951).add(0.6417), c = alb.mul(2.7552).add(0.6903), mb = max(vec3(ao), ao.mul(a).add(bb).mul(ao).add(c).mul(ao));
		diff.addAssign(amb.mul(mb).mul(U.ambI));
		// rim, and what of it soaks through ears of thin clay
		const back = clamp(dot(N, U.rim), 0, 1), edge = nv.oneMinus().pow(1.6);
		diff.addAssign(rimC.mul(back.mul(float(0.35).add(edge.mul(0.9)))).mul(ao));
		diff.addAssign(rimC.mul(sss).mul(thin).mul(clamp(dot(Vw.negate(), U.rim.add(N.mul(0.35))), 0, 1).pow(2)).mul(0.5).mul(ao));
		const out = alb.mul(diff).toVar();
		out.addAssign(keyC.mul(spec(U.key, rough, 0.6)).mul(this.shadow));
		out.addAssign(keyC.mul(spec(normalize(U.key.add(vec3(0.5, 0, 0.35))), rough, 0.3)).mul(this.shadow.mul(0.6).add(0.4)).mul(ao));
		out.addAssign(rimC.mul(spec(U.rim, rough, 0.7)).mul(ao));
		// soft fuzz at glancing angles, and the room in the sheen
		out.addAssign(amb.mul(mix(vec3(1), alb.add(0.2), 0.6)).mul(nv.oneMinus().pow(4)).mul(0.16).mul(ao));
		out.addAssign(mix(vec3(0.1), vec3(0.75, 0.8, 0.86), smoothstep(-0.3, 0.9, reflect(Vw.negate(), N).y)).mul(0.028).mul(rough.oneMinus().add(0.4)).mul(ao).mul(ao));
		context.outgoingLight.rgb.assign(out);
	}
}

export function clayMaterial(detailTex) {
	const m = new NodeMaterial(); m.lights = true; m.name = "clay";
	m.positionNode = deform(true); m.castShadowPositionNode = deform(false);
	const kind = V.aux.x, is = (k) => abs(kind.sub(k)).lessThan(0.5);
	const nR = normalize(V.nor), p = V.rest.div(TILE);
	const bw = pow(abs(nR), vec3(14)).toVar(), w = bw.div(bw.x.add(bw.y).add(bw.z)).toVar();
	const tx = texture(detailTex, p.zy.add(vec2(0.13, 0.31))).toVar(), ty = texture(detailTex, p.xz.add(vec2(0.57, 0.11))).toVar(), tz = texture(detailTex, p.xy.add(vec2(0.31, 0.77))).toVar();
	const sx = tx.xy.mul(2).sub(1), sy = ty.xy.mul(2).sub(1), sz = tz.xy.mul(2).sub(1);
	const g = vec3(0, sx.y, sx.x).mul(w.x).add(vec3(sy.x, 0, sy.y).mul(w.y)).add(vec3(sz.x, sz.y, 0).mul(w.z)).toVar();
	const height = tx.z.mul(w.x).add(ty.z.mul(w.y)).add(tz.z.mul(w.z)).mul(2).sub(1).toVar(), mott = tx.w.mul(w.x).add(ty.w.mul(w.y)).add(tz.w.mul(w.z)).mul(2).sub(1).toVar();
	const amp = select(is(2), 0.26, select(is(4), 0.3, select(is(1), 0.42, 0.4))).mul(U.detail);
	const n = normalize(nR.sub(g.sub(nR.mul(dot(g, nR))).mul(amp)));
	const N = normalize(V.c0.mul(n.x).add(V.c1.mul(n.y)).add(V.c2.mul(n.z))).toVar();
	S.Ng = normalize(V.c0.mul(nR.x).add(V.c1.mul(nR.y)).add(V.c2.mul(nR.z))).toVar();
	m.normalNode = normalize(cameraViewMatrix.transformDirection(S.Ng));

	// inlays: crisp at any distance, their edges a little torn
	const cov = (d) => { const e = max(fwidth(d).mul(0.75), 0.0015); return smoothstep(e, e.negate(), d); };
	const dB = V.data.x.mul(255 / 127).sub(128 / 127).mul(0.2).add(height.mul(0.007)).toVar(), dC = V.data.y.mul(255 / 127).sub(128 / 127).mul(0.2).add(height.mul(0.004)).toVar();
	const dP = dB;
	const mB = cov(dP).toVar(), mC = cov(dC).toVar();
	const C = Object.fromEntries(Object.entries(PAL).map(([k, h]) => [k, lin(h)]));
	const base = select(is(0), C.lime, select(is(2).or(is(4)), C.cream, C.purple));
	const second = select(is(2), C.black, C.purple), third = select(is(2), C.white, C.red);
	const inB = select(is(0).or(is(2)), mB, 0).toVar(), inC = select(is(0).or(is(2)), mC, 0).toVar();
	const seam = select(is(0).or(is(2)), exp(dP.div(0.011).pow2().negate()).mul(0.5).max(exp(dC.div(0.012).pow2().negate()).mul(select(is(2), 0.25, 0.3))), 0);
	let alb = mix(mix(base, second, inB), third, inC);
	// kneaded colour is never even: broad mottling, a lighter crest, a dirtier groove, crumbs of the other clay
	const dark = inB.mul(select(is(2), 1, 0));
	alb = alb.mul(mott.mul(0.12).add(1)).mul(mix(vec3(1), vec3(1.06, 1, 0.9), mott.mul(0.8))).mul(height.mul(0.16).add(1));
	alb = alb.mul(seam.oneMinus());
	S.alb = clamp(alb, 0, 1).toVar("clayAlbedo"); S.N = N; S.rough = clamp(float(0.62).add(height.mul(0.16)).add(mott.mul(0.07)).sub(dark.mul(0.1)).sub(select(is(2), U.wet, 0).mul(0.3)), 0.24, 0.85);
	S.maw = select(is(0), inC, 0).mul(0.8).toVar("clayMaw"); // his mouth keeps an even gloom: no tooth shadows wandering over it
	S.thin = smoothstep(0.75, 0.12, V.data.w).mul(dark.oneMinus()); S.sss = mix(vec3(0.5, 0.42, 0.12), mix(vec3(0.42, 0.18, 0.4), vec3(0.45, 0.3, 0.2), select(is(2).or(is(4)), 1, 0)), select(is(0), inB, 1)).mul(dark.mul(0.8).oneMinus());
	S.ao = clamp(mix(V.aux.y, V.aux.y.mul(0.35).add(0.3), inC).mul(smoothstep(-0.9, 0.25, height).mul(0.22).add(0.78)), 0, 1).toVar("clayAO");
	m.colorNode = vec4(S.alb, 1);
	m.setupLightingModel = () => new ClayLight();
	m.opacityNode = null;
	return m;
}
export { S, lin };
