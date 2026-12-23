// The set and the lens: softbox shadow filter, seamless gray sweep, tone curve, shallow focus, grain.
import { NodeMaterial, LightingModel, PlaneGeometry, Mesh, RenderPipeline, Vector2 } from "three/webgpu";
import { Fn, vec2, vec3, vec4, float, texture, uniform, screenUV, screenCoordinate, screenSize, pass, mix, smoothstep, clamp, max, min, dot, sin, cos, sqrt, fract, floor, positionWorld, length, exp, pow, interleavedGradientNoise, varyingProperty, attribute } from "three/tsl";
import { U, sphereAO } from "./clay.js";

const U_soft = { size: 0.0125, slope: 0.35 };
/** A wide soft shadow whose core stays tight: Vogel samples crowded toward the middle, turned per pixel. */
export const softShadow = (count) => Fn(({ depthTexture, shadowCoord, shadow }) => {
	const phi = interleavedGradientNoise(screenCoordinate.xy).mul(0.9), s = float(0).toVar();
	for (let i = 0; i < count; i++) {
		const r = ((i + 0.5) / count) ** 0.72, a = phi.add(i * 2.399963);
		s.addAssign(texture(depthTexture, shadowCoord.xy.add(vec2(cos(a), sin(a)).mul(L.size.mul(r)))).compare(shadowCoord.z.sub(L.size.mul(r * U_soft.slope))));
	}
	return s.div(count);
});
export const L = { studio: uniform(1), grain: uniform(1), vig: uniform(1), time: uniform(0), expo: uniform(1), mood: uniform(0), size: uniform(U_soft.size), px: uniform(new Vector2(1, 1)) };
const GRAY = 0.2159;

class SetLight extends LightingModel {
	start(b) { this.shadow = float(1).toVar("setShadow"); super.start(b); }
	direct({ lightNode }) { if (lightNode.shadowNode) this.shadow.mulAssign(lightNode.shadowNode); }
	finish({ context }) {
		const ao = varyingProperty("float", "vSetAO"), p = positionWorld, r = length(p.xz.sub(vec2(0.3, 0))).toVar();
		const near = smoothstep(9, 4, r), sh = mix(1, mix(vec3(0.5, 0.5, 0.53), vec3(1), this.shadow), near), dread = L.mood.negate().max(0), warm = L.mood.max(0), pool = exp(r.mul(r).mul(mix(-0.012, -0.05, dread))).mul(mix(0.14, 0.26, dread)).add(mix(0.98, 0.74, dread)).mul(mix(vec3(1), vec3(0.93, 0.98, 1.06), dread)).mul(mix(vec3(1), vec3(1.07, 1.02, 0.94), warm));
		context.outgoingLight.rgb.assign(vec3(GRAY).mul(mix(vec3(1), sh.mul(mix(vec3(0.05, 0.055, 0.03), vec3(1), ao)).mul(pool), L.studio)));
	}
}
export function makeSet() {
	const g = new PlaneGeometry(60, 40, 220, 150), P = g.attributes.position; // a table that curves up into its own backdrop
	for (let i = 0; i < P.count; i++) { let u = P.getX(i) / 30, v = P.getY(i) / 20; u = Math.sign(u) * (Math.abs(u) * 0.22 + Math.abs(u) ** 3 * 0.78) * 30; v = (v * 0.25 + v ** 3 * 0.75) * 26 + 2; const z = -v, k = Math.max(0, v - 7); P.setXYZ(i, u, k * k * 0.09, z < -20 ? -20 : z); }
	g.computeVertexNormals();
	const m = new NodeMaterial(); m.lights = true; m.name = "set";
	m.positionNode = Fn(() => { const p = vec3(P_attr()).toVar(); varyingProperty("float", "vSetAO").assign(sphereAO(p.add(vec3(0, 0.02, 0)), vec3(0, 1, 0), null).mul(float(1).sub(smoothstep(U.contact.z.mul(1.6), U.contact.z.mul(0.98), length(p.xz.sub(U.contact.xy))).mul(U.contact.w).mul(0.93)))); return p; })();
	m.colorNode = vec4(1); m.setupLightingModel = () => new SetLight();
	const mesh = new Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}
const P_attr = () => attribute("position", "vec3");

/** Straight through the middle (so the gray stays the gray), a soft toe, a long shoulder; very bright colour goes pale, not neon. */
const film = Fn(([c0]) => {
	const c = c0.mul(L.expo).toVar(), pk = max(c.x, max(c.y, c.z)).toVar();
	const k = float(0.7), top = float(1.08), d = top.sub(k), np = pk.lessThan(k).select(pk, top.sub(d.mul(d).div(pk.add(d).sub(k)))).toVar();
	c.mulAssign(np.div(pk.max(1e-4)));
	const g = float(1).sub(float(1).div(pk.sub(np).max(0).mul(0.03).add(1)));
	return mix(c, vec3(np), g);
});
export function makePipeline(renderer, scene, cam, samples) {
	const rp = new RenderPipeline(renderer), sp = pass(scene, cam, { samples }), tex = sp.getTextureNode("output");
	rp.outputColorTransform = true;
	rp.outputNode = Fn(() => {
		const uv = screenUV, c = tex.sample(uv).toVar();
		const col = film(c.rgb).toVar(), q = uv.sub(0.5);
		col.mulAssign(float(1).sub(dot(q, q).mul(0.42).mul(L.vig)));
		const n = fract(sin(dot(floor(screenCoordinate.xy).add(L.time.mul(17.13)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5);
		col.addAssign(n.mul(0.014).mul(L.grain).mul(sqrt(col.g.max(0.01))));
		return vec4(col, 1);
	})();
	rp.scenePass = sp;
	return rp;
}
