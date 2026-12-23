// Thumbsquish: the page. Loads the sculpt, plays the performance, and lets you turn him, catch his eye and poke him.
import { WebGPURenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute, Mesh, DirectionalLight, NoToneMapping, SRGBColorSpace, PCFShadowMap, Vector3, Color, Sphere } from "three/webgpu";
import { loadSculpt } from "./load.js";
import { makeDetail, makePrints } from "./detail.js";
import { clayMaterial, U, upload } from "./clay.js";
import { solve, eyeInfo, tailAxis, skinPoint, spheres } from "./rig.js";
import { softShadow, makeSet, makePipeline, L } from "./look.js";
import { perform, camera, cadence, mood, handled, fill, base, LOOP, REACT } from "./act.js";
import { flatness } from "./flat.js";
import { EYES, REF_YAW, DEG, clamp, sstep } from "./rigdef.js";

const Q = new URLSearchParams(location.search), num = (k, d) => (Q.has(k) ? +Q.get(k) : d), $ = (id) => document.getElementById(id);
const still = Q.has("still") || Q.has("match"), canvas = $("c"), COS = EYES.map((e) => Math.sqrt(1 - (e.open / e.rb) ** 2));
if (still) document.body.classList.add("still");

async function start() {
	// WebGL2 unless ?webgpu asks for the other: the live WebGPU page has not been seen running yet (stills match)
	let gl = !Q.has("webgpu") || Q.has("webgl") || !navigator.gpu;
	if (!gl) gl = !(await navigator.gpu.requestAdapter().catch(() => null));
	const renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL: gl, powerPreference: "high-performance" });
	// a WebGPU device that dies (driver reset, blocked adapter) hands over to WebGL2, once
	if (!gl) renderer.onDeviceLost = () => { const u = new URL(location.href); u.searchParams.set("webgl", ""); location.replace(u); };
	await renderer.init();
	renderer.toneMapping = NoToneMapping; renderer.outputColorSpace = SRGBColorSpace;
	renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;

	const S = await loadSculpt(), geo = new BufferGeometry(), at = (n, a, s, norm = false) => geo.setAttribute(n, new BufferAttribute(a, s, norm));
	/** Four-wide streams of one type share a buffer: WebGPU promises only eight. */
	const weave = (Type, list) => { const k = list.length, a = new Type(S.nv * 4 * k), b = new InterleavedBuffer(a, 4 * k); list.forEach(([n, src, norm], j) => { for (let i = 0; i < S.nv; i++) for (let c = 0; c < 4; c++) a[(i * k + j) * 4 + c] = src[i * 4 + c]; geo.setAttribute(n, new InterleavedBufferAttribute(b, 4, j * 4, !!norm)); }); };
	at("position", S.position, 3); at("normal", S.normal, 3); weave(Uint8Array, [["data", S.data, true], ["ids", S.ids], ["boneA", S.boneA], ["boneB", S.boneB], ["limb", S.limb]]); weave(Uint16Array, [["wA", S.wA, true], ["wB", S.wB, true], ["mark", S.mark, true], ["pat", S.pat, true], ["patN", S.patN, true]]);
	geo.setIndex(new BufferAttribute(S.index, 1)); geo.boundingSphere = new Sphere(new Vector3(0, 3, 0), 9);
	const scene = new Scene(), cam = new PerspectiveCamera(12.2, 1, 8, 90), guy = new Mesh(geo, clayMaterial(makeDetail(), await makePrints()));
	scene.background = new Color(0x808080);
	guy.frustumCulled = false; guy.castShadow = guy.receiveShadow = true;
	const sun = new DirectionalLight(0xffffff, 1), aim = new Vector3(0.2, 3.0, 0);
	sun.castShadow = true; sun.position.copy(U.key.value).multiplyScalar(15).add(aim); sun.target.position.copy(aim);
	Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 3, far: 36 });
	sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0006; sun.shadow.filterNode = softShadow(20); sun.shadow.autoUpdate = false;
	scene.add(sun, sun.target, makeSet(), guy);
	const rp = makePipeline(renderer, scene, cam, 4);

	// ---------------------------------------------------------------- state
	const show = perform(), vec = new Float64Array(show.n), P = base(), rest = base();
	const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const st = { t: num("t", reduce ? 15.9 : 0), play: !reduce, twos: !Q.has("smooth"), spin: false, yaw: num("yaw", 0) * DEG, vyaw: 0, pitch: num("pitch", 5) * DEG, vpitch: 0, zoom: num("zoom", 1), cx: num("cx", 0.12), cy: Q.has("cy") ? num("cy") : null, t0: num("fix", -1), match: Q.has("match") };
	const live = { gaze: EYES.map(() => ({ y: 0, p: 0, vy: 0, vp: 0 })), look: 0, lookAt: [0, 0], lastMove: -9, poke: 0, vpoke: 0, press: 0, sy: 0, vsy: 0, lean: 0, vlean: 0, side: 0, vside: 0, react: null, hot: 0, count: 0, lastPoke: -99 };

	const lay = (P, o) => { for (const k in o) if (P[k] && typeof o[k] === "object") lay(P[k], o[k]); else P[k] = o[k]; };
	/** Pose him at loop time t, with whatever the visitor is doing to him on top. */
	function pose(t, tick) {
		if (st.match) { Object.assign(P, base()); } else fill(P, show.at(t, vec));
		if (st.over) lay(P, st.over); // pose trials, still mode only
		P.yaw = -REF_YAW + st.yaw;
		const lock = live.react ? 0 : 1 - 0.85 * sstep(5.6, 6.0, t) * (1 - sstep(11.4, 12.0, t)), lw = live.look * lock;
		P.sy *= 1 + live.sy; P.lean += live.lean; P.side += live.side;
		EYES.forEach((e, i) => {
			const E = P.eye[i], G = live.gaze[i], K = P.stalk[i];
			E.yaw += (G.y - E.yaw) * lw; E.pitch += (G.p - E.pitch) * lw; E.cy += (0.42 * (G.y - rest.eye[i].yaw) - E.cy) * lw; E.cp += (0.35 * (G.p - rest.eye[i].pitch) - E.cp) * lw;
			K.fz += 0.16 * G.y * lw - live.side * (1.1 + 0.3 * i); K.fx += -0.12 * G.p * lw - live.lean * (1.2 + 0.25 * i); K.len *= 1 - live.sy * 0.6;
		});
		const R = st.react ?? live.react; if (R) REACT[R.k].f(P, R.u, R.side);
		solve(P);
		const h = (k) => { const s = Math.sin(tick * k) * 43758.5453; return (s - Math.floor(s)) * 6.2832; };
		U.boil.value.set(h(12.9898), h(78.233), h(37.719), st.match ? 0 : 0.0026);
		if (!st.match && !st.twos) U.boil.value.set(1, 2, 3, 0.0026);
		U.redo.value = st.match || !st.twos || reduce ? 0 : handled(t); // between poses somebody's thumbs have been at him
		U.flat.value = flatness(P.sy); U.contact.value.set(P.x, P.z, 1.12 * P.sy ** -0.5 * (1 + P.belly * 0.7) * (1 + 0.12 * U.flat.value), Math.exp(-P.y * 9)); U.fist.value.set(...P.spread.map((s) => clamp(1 - (s + 0.45) / 0.5, 0, 1)), 0); U.wet.value = st.match ? 0 : clamp((Math.max(P.eye[1].pupil, 0)) * 3, 0, 1); U.poke.value = live.poke; U.tail.value.set(...tailAxis, clamp(P.curl * 1.6 - 0.6, 0, 1)); L.time.value = tick % 97;
		{ const m = st.match || st.flat ? 0 : mood(t), d = Math.max(0, -m), w = Math.max(0, m); L.mood.value = m; U.keyC.value.set(1 - 0.07 * d, 0.972 - 0.02 * d + 0.004 * w, 0.93 + 0.05 * d - 0.05 * w); U.fillI.value = 0.24 * (1 - 0.35 * d + 0.25 * w); }
		upload(eyeInfo, COS.map((c, i) => c + (-0.1 - c) * clamp((P.eye[i].ball - 1) * 2.2, 0, 1)), P.eye.map((e) => 1 + clamp(e.pupil, -0.84, 0.65)), P.eye.map((e) => e.ball));
		{ // the shadow's own camera widens for the leap; its softness keeps its size on the table
			const half = st.match ? 5 : clamp(camera(t)[0] * 0.66, 4.6, 8), c = sun.shadow.camera; if (Math.abs(c.right - half) > 0.02) { Object.assign(c, { left: -half, right: half, top: half * 1.15, bottom: -half * 0.85 }); c.updateProjectionMatrix(); aim.y = 3 + (half - 5) * 0.35; sun.target.position.copy(aim); sun.position.copy(U.key.value).multiplyScalar(18).add(aim); L.size.value = (0.0125 * 5) / half; }
		}
		sun.shadow.needsUpdate = true;
	}
	/** A long lens, square on. Fits the whole performance, standing or stretched, into any window. */
	const view = () => { // [height, least width, the width he really needs, a step aside]; a poke needs more of both
		const R = st.react ?? live.react, c = camera(st.t), on = (a, b, y, z) => sstep(a, b, R.u) * (1 - sstep(y, z, R.u)), more = (v, to, k) => v + (Math.max(v, to) - v) * k;
		if (!R) return c; const w = [on(0, 0.07, 1.0, 1.5), on(0, 0.08, 2.2, 2.5), 0][R.k];
		return [more(c[0], 9.2, R.k === 0 ? on(0.1, 0.22, 1.0, 1.5) : 0), c[1], more(c[2], 8.4, w), c[3] + (-0.2 - c[3]) * w * (c[2] < 8.4 ? 1 : 0)];
	};
	function frame() {
		const w = innerWidth, h = innerHeight, a = w / h, [tall, least, slim = 0, aside = 0] = st.match ? [6.4, 6.5] : st.t0 >= 0 ? [7.5, 6.5] : view(), wide = Math.max(least, slim), bar = still ? 0 : 66, room = h / (h - Math.min(bar, h * 0.3)), need = st.match ? tall : Math.max(tall * room, wide / a), d = 34; // the controls get their own strip under his feet
		cam.aspect = a; cam.fov = (2 * Math.atan(need / st.zoom / 2 / d)) / DEG;
		const x = st.match ? 0.3 : st.cx + aside * clamp((wide / a / (tall * room) - 0.9) * 10, 0, 1), // only where the width decides
			 y = st.match ? num("cy", 2.77) : (st.cy ?? tall / 2 - 0.55 - (tall * (room - 1)) / 2);
		cam.position.set(st.match ? num("cx", x) : x, y + Math.sin(st.pitch) * d, Math.cos(st.pitch) * d); cam.lookAt(cam.position.x, y, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
	}
	let dpr = Math.min(devicePixelRatio || 1, 2), tier = 1;
	const size = () => { renderer.setPixelRatio(Q.has("dpr") ? num("dpr", 1) : Math.max(0.6, dpr * tier)); renderer.setSize(innerWidth, innerHeight, false); frame(); };

	if (Q.has("flat")) { st.flat = true; L.studio.value = L.grain.value = L.vig.value = 0; }
	if (st.match) { L.studio.value = L.grain.value = L.vig.value = 0; st.pitch = 0; }
	U.detail.value = num("detail", 1);
	size();
	const hz = (t) => (live.hot > 0 ? 24 : cadence(t)), quant = (t) => { const r = hz(t); return Math.floor(t * r + 1e-6) / r; };
	const draw = (t) => { const q = st.twos ? quant(t) : t; pose(q, Math.round(q * 24)); frame(); rp.render(); };
	const info = () => ({ backend: renderer.backend.isWebGPUBackend ? "webgpu" : "webgl2", tris: S.nt, verts: S.nv, draws: renderer.info.render.drawCalls, dpr: renderer.getPixelRatio() });
	if (still) {
		draw(st.t); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		window.__shot = async (o) => { for (const k of ["yaw", "pitch"]) if (k in o) st[k] = o[k] * DEG; for (const k of ["t", "zoom", "cx", "cy", "over", "react"]) if (k in o) st[k] = o[k]; draw(st.t); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
		window.__ready = info(); return;
	}

	// ---------------------------------------------------------------- hands on: turn, look, poke
	const now = () => performance.now() / 1000; let drag = null; const touches = new Map();
	canvas.addEventListener("pointermove", (e) => {
		live.lookAt = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]; live.lastMove = now();
		if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
		if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag?.pinch) st.zoom = clamp(st.zoom * (d / drag.pinch), 0.8, 3); drag = { pinch: d, far: true }; return; }
		if (!drag || drag.pinch) return;
		const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.path += Math.hypot(dx, dy); if (drag.path > 7) drag.far = true;
		if (drag.far) { const T = now(), h = Math.max(0.008, T - drag.t); drag.t = T; st.yaw += dx * 0.006; st.pitch = clamp(st.pitch + dy * 0.003, PITCH[0], PITCH[1]); st.vyaw = clamp((st.vyaw + (dx * 0.006) / h) / 2, -4, 4); st.vpitch = 0; }
	});
	const PITCH = [-1 * DEG, 32 * DEG];
	canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, path: 0, far: false, t: now() }; st.vyaw = st.vpitch = 0; });
	const up = (e) => { if (drag && now() - drag.t > 0.12) st.vyaw = 0; // held still before letting go
		 if (drag && !drag.far && e.type === "pointerup") poke((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); touches.delete(e.pointerId); if (!touches.size) drag = null; };
	canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
	canvas.addEventListener("wheel", (e) => { e.preventDefault(); st.zoom = clamp(st.zoom * Math.exp(-e.deltaY * 0.0012), 0.8, 3); }, { passive: false });

	/** Press a thumb into him where the ray lands: the nearest skinned vertex to the eye, along the ray. */
	function poke(nx, ny) {
		const o = cam.position, d = new Vector3(nx, ny, 0.5).unproject(cam).sub(o).normalize(); let best = 1e9, hit = -1;
		for (let i = 0; i < S.nv; i += 5) {
			const p = skinPoint([S.position[i * 3], S.position[i * 3 + 1], S.position[i * 3 + 2]], S.boneA, S.boneB, S.wA, S.wB, i * 4), x = p[0] - o.x, y = p[1] - o.y, z = p[2] - o.z, a = x * d.x + y * d.y + z * d.z;
			if (a < best && x * x + y * y + z * z - a * a < 0.012) { best = a; hit = i; }
		}
		if (hit < 0) return;
		const j = hit * 3; U.pokeAt.value.set(S.position[j], S.position[j + 1], S.position[j + 2]); U.pokeN.value.set(S.normal[j], S.normal[j + 1], S.normal[j + 2]);
		live.press = 1;
		// the first time he squeaks, the second he hides, the third he has had enough; leave him be and he forgets
		if (!live.react || live.react.u > 0.5) { const T = now(); if (T - live.lastPoke > 9) live.count = 0; live.lastPoke = T; live.react = { k: live.count++ % REACT.length, u: 0, side: clamp(-(o.x + d.x * best - 0.1) * 1.4, -1, 1) }; if (reduce) live.react = null; }
		else live.vsy -= 1.4;
	}

	const set = (b, on, a, c) => { if (a) b.textContent = on ? a : c; else b.setAttribute("aria-pressed", on); };
	const ui = { play: () => { st.play = !st.play; set($("play"), st.play, "Pause", "Play"); }, twos: () => { st.twos = !st.twos; set($("twos"), st.twos, "On twos", "Smooth"); dirty = true; }, spin: () => { st.spin = !st.spin; set($("spin"), st.spin); } };
	for (const k in ui) $(k).addEventListener("click", ui[k]);
	$("twos").removeAttribute("aria-pressed"); set($("play"), st.play, "Pause", "Play");
	addEventListener("keydown", (e) => {
		if (e.ctrlKey || e.metaKey || e.altKey) return; const onBtn = e.target.tagName === "BUTTON", k = e.key;
		if (k === " " && !onBtn) { e.preventDefault(); ui.play(); } else if (k === "t") ui.twos(); else if (k === "s") ui.spin(); else if (k === "Enter" && !onBtn) poke(0, -0.28);
		else if (k === "ArrowLeft") st.vyaw = -2.6; else if (k === "ArrowRight") st.vyaw = 2.6; else if (k === "ArrowUp") st.vpitch = 1; else if (k === "ArrowDown") st.vpitch = -1; else if (k === "+" || k === "=") st.zoom = clamp(st.zoom * 1.1, 0.8, 3); else if (k === "-") st.zoom = clamp(st.zoom / 1.1, 0.8, 3); else return;
	});
	let dirty = true; addEventListener("resize", () => { dpr = Math.min(devicePixelRatio || 1, 2); size(); dirty = true; });

	// ---------------------------------------------------------------- the clock
	const spring = (o, x, v, to, hz, z, dt) => { const w = hz * 6.2832; o[v] += (w * w * (to - o[x]) - 2 * z * w * o[v]) * dt; o[x] += o[v] * dt; };
	function step(dt) {
		const T = now(), want = drag?.far ? 0 : 1 - sstep(1.6, 3.2, T - live.lastMove); live.look += (want * 0.92 - live.look) * (1 - Math.exp(-dt * 5));
		if (live.look > 0.01) {
			const h = Math.tan((cam.fov * DEG) / 2) * 34, px = live.lookAt[0] * h * cam.aspect + st.cx, py = live.lookAt[1] * h + cam.position.y - Math.sin(st.pitch) * 34, turn = st.yaw - Math.round(st.yaw / 6.2832) * 6.2832;
			EYES.forEach((e, i) => { const c = eyeInfo[i].c, y = clamp(Math.atan2(px - c[0], 4.2) - turn, -0.85, 0.85), p = clamp(Math.atan2(py - c[1], 4.6), -0.6, 0.6), G = live.gaze[i]; spring(G, "y", "vy", y, [4.2, 2.6, 3.3][i], 0.68, dt); spring(G, "p", "vp", p, [4.2, 2.6, 3.3][i], 0.68, dt); });
		}
		live.press = Math.max(0, live.press - dt / 0.13); spring(live, "poke", "vpoke", live.press > 0 ? 0.3 : 0, live.press > 0 ? 7 : 4.4, live.press > 0 ? 0.6 : 0.2, dt);
		spring(live, "sy", "vsy", 0, 4, 0.17, dt); spring(live, "lean", "vlean", 0, 3.1, 0.2, dt); spring(live, "side", "vside", 0, 2.8, 0.18, dt);
		if (live.react) { live.react.u += dt; live.hot = 0.1; if (live.react.u > REACT[live.react.k].len) live.react = null; } live.hot = Math.max(0, live.hot - dt);
	}
	const moving = () => Math.abs(live.poke) + Math.abs(live.sy) + Math.abs(live.lean) + Math.abs(live.side) > 0.004 || live.react || live.look > 0.02;
	let last = now(), key = "", cost = 0, count = 0, drew = false, warm = 0;
	function tickFrame() {
		requestAnimationFrame(tickFrame);
		const T = now(), dt = Math.min(0.1, T - last), raw = T - last; last = T;
		if (document.hidden) return;
		for (let left = dt; left > 1e-5; left -= 1 / 120) step(Math.min(left, 1 / 120));
		if (st.play && !live.react) st.t = (st.t + dt) % LOOP; // the show waits while he deals with you
		if (st.spin) st.yaw += dt * 0.55;
		if (!drag) { st.yaw += st.vyaw * dt; st.pitch = clamp(st.pitch + st.vpitch * dt, PITCH[0], PITCH[1]); }
		const f = Math.exp(-dt * 6); st.vyaw *= f; st.vpitch *= f;
		// draw only when something changed: a held pose costs nothing
		const beat = st.twos ? (live.hot > 0 || (moving() && !st.play) ? Math.floor(T * (live.hot > 0 ? 24 : 12)) : quant(st.t)) : st.play || moving() ? T : 0;
		const k = [beat, st.twos, st.yaw.toFixed(4)].join(), c = [st.pitch.toFixed(4), st.zoom.toFixed(4), cam.aspect, view().map((v) => v.toFixed(3))].join();
		// quality follows the clock: resolution drops if frames that drew run long, and creeps back if there is plenty of room
		if (drew && ++warm > 4 && raw < 4) { cost += raw; if (++count >= 24 || cost > 1.5) { const m = cost / count; if (m > 0.026 && tier > 0.5) { tier = Math.max(0.5, tier * (m > 0.045 ? 0.7 : 0.85)); size(); dirty = true; warm = 0; } else if (m < 0.0135 && tier < 1) { tier = Math.min(1, tier * 1.1); size(); dirty = true; warm = 0; } cost = count = 0; } }
		drew = false;
		if (k + "|" + c === key && !dirty) return;
		if (k !== key.split("|")[0] || dirty) { const q = st.twos ? quant(st.t) : st.t; pose(q, st.twos && (live.hot > 0 || !st.play) ? Math.floor(T * 24) : Math.round(q * 24)); }
		key = k + "|" + c; dirty = false; drew = true; frame(); rp.render();
	}
	draw(st.t); $("msg").remove(); document.querySelector("nav").hidden = false; window.__ready = info(); window.__live = { live, st, info, poke };
	last = now(); requestAnimationFrame(tickFrame);
}
start().catch((e) => { console.error(e); const m = $("msg"); if (m) m.textContent = "He could not be drawn: this browser offers neither WebGPU nor WebGL 2."; });
