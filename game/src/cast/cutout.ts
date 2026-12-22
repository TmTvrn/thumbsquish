/**
 * src/cast/cutout.ts: Cutout. A sheet rolled out for somebody else's star. She turns sideways to hide the hole, and nearly disappears.
 * She acts by folding: corners, sides, the whole of her. Two pricks of a needle are all the face she has, pricked again wherever she looks.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clay, detail } from '../view/clay';
import { Marks, cutInto } from './marks';
import { noise } from './scratch';
import { beatOf, cl, keys, type Actor, type Cue } from './act';
const { attribute, mix, overrideNode, positionLocal, sin, smoothstep, texture, varying, vec3, vec4 } = TSL as any; // shading sums, untyped on purpose

const N = 100, HX = 0.0, HY = 0.41, TH = 0.036;
/** The hole: a star with soft corners. The sheet: what a rolling pin leaves, with two corners to stand on. */
const starR = (a: number, k = 1) => { const u = (((a - Math.PI / 2) / (Math.PI * 0.4)) % 1 + 1) % 1, v = Math.abs(u - 0.5) * 2, tip = v ** 1.25; return k * (0.112 + 0.128 * tip) * (1 - 0.07 * Math.exp(-(((1 - v) / 0.12) ** 2)) + (v > 0.94 ? -0.05 * (v - 0.94) / 0.06 : 0)); };
const sheetR = (a: number) => { const c = Math.cos(a), s = Math.sin(a), up = s > 0, hx = 0.45 - 0.025 * s, hy = up ? 0.57 : 0.41, n = 7; let r = 1 / ((Math.abs(c) / hx) ** n + (Math.abs(s) / hy) ** n) ** (1 / n); if (!up) { const x = r * c, foot = 0.12 * Math.exp(-(((x - 0.01) / 0.19) ** 4)); r *= 1 - (foot / 0.41) * Math.abs(s) ** 3; } return r * (1 + 0.03 * (noise(a * 3.1 + 20, 3) - 0.5) + 0.016 * (noise(a * 9 + 50, 5) - 0.5)); };

interface Built { rest: Float32Array; n: Float32Array; lime: Float32Array; idx: number[]; plug: number }
function build(): Built {
  const rest: number[] = [], lime: number[] = [], idx: number[] = [], V = (x: number, y: number, z: number, l: number) => { rest.push(x, y, z); lime.push(l); return rest.length / 3 - 1; }, W = N + 1;
  // the sheet, once round its own thickness: front from the hole to the edge, over the rim, back again, and through the hole
  const loop: [number, number][] = []; const RN = 9; for (let i = 0; i <= RN; i++) { const s = i / RN; loop.push([0.06 + 0.88 * s, 1]); } loop.push([0.985, 0.72], [1, 0.0], [0.985, -0.72]); for (let i = RN; i >= 0; i--) loop.push([0.06 + 0.88 * (i / RN), -1]); loop.push([0.012, -0.74], [0, 0], [0.012, 0.74]);
  const K = loop.length; for (let k = 0; k < K; k++) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, a0 = starR(a), a1 = sheetR(a), r = a0 + (a1 - a0) * loop[k][0], x = HX + Math.cos(a) * r, y = HY + Math.sin(a) * r; V(x, y, loop[k][1] * TH * (1 + 0.12 * (noise(x * 6 + 30, Math.round(y * 6)) - 0.5)), 0); }
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const q = k * W + i, p = ((k + 1) % K) * W + i; idx.push(q, p, q + 1, q + 1, p, p + 1); }
  const plug = rest.length / 3; const PR: [number, number][] = [[0, 1.75], [0.35, 1.7], [0.7, 1.5], [0.93, 1.15], [1.06, 0.6], [1.07, 0], [1.06, -0.6], [0.93, -1.1], [0.7, -1.3], [0.35, -1.4], [0, -1.42]];
  for (let k = 0; k < PR.length; k++) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, r = starR(a) * PR[k][0]; V(HX + Math.cos(a) * r, HY + Math.sin(a) * r, PR[k][1] * TH, 1); } for (let k = 0; k < PR.length - 1; k++) for (let i = 0; i < N; i++) { const q = plug + k * W + i, p = q + W; idx.push(q, p, q + 1, q + 1, p, p + 1); }
  return { rest: new Float32Array(rest), n: new Float32Array(rest.length), lime: new Float32Array(lime), idx, plug };
}
let shared: Built | null = null;

/** Rolls everything beyond a line around a pin. Angle A (minus: backwards), pin radius r. Works on x and z, or on y and z. */
const fold = (v: number, z: number, d: number, r: number, A: number): [number, number] => { const s = v - d; if (s <= 0 || Math.abs(A) < 1e-3) return [v, z]; const g = Math.sign(A), m = Math.abs(A), a = Math.min(s / r, m), rest = Math.max(0, s - r * m), Z = z * g, c = Math.cos(a), q = Math.sin(a); return [d + r * q + rest * c - Z * q, g * (r * (1 - c) + rest * q + Z * c)]; };

export function createCutout(): Actor {
  shared ??= build(); const B = shared, count = B.rest.length / 3, pos = new Float32Array(B.rest), g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage)); g.setAttribute('rest', new BufferAttribute(B.rest, 3)); g.setAttribute('lime', new BufferAttribute(B.lime, 1)); g.setIndex(B.idx); g.computeVertexNormals();
  const m = clay({ color: 0xd06a35, gloss: 0.18, bump: 0.3, size: 1.3 }), rest: any = varying(attribute('rest', 'vec3')), lime = varying(attribute('lime', 'float')) as any, marks = new Marks(8), d: any = texture(detail(), rest.xy.mul(0.8));
  // the detail stays on the sheet when the sheet bends; the cloth it was rolled on has left its weave
  const still = (n: any) => (overrideNode as any)(positionLocal, () => rest, n); m.colorNode = still(m.colorNode); m.normalNode = still(m.normalNode); m.roughnessNode = still(m.roughnessNode);
  const weave = sin(rest.x.mul(330)).mul(sin(rest.y.mul(330))).mul(smoothstep(0.35, 0.7, d.w)).mul(lime.oneMinus()); { const b: any = (m.colorNode as any).rgb, h = b.x.div(0.62).toVar(); m.colorNode = vec4(mix(b.mul(weave.mul(0.05).add(1)).mul(smoothstep(0.03, 0.0, rest.z.abs()).mul(-0.12).add(1)), vec3(0.413, 0.539, 0.0012).mul(h.mul(0.3).add(0.7)), smoothstep(0.4, 0.6, lime)), 1); m.normalNode = (m.normalNode as any).add(vec3(weave.mul(0.1), weave.mul(0.1), 0)).normalize(); }
  cutInto(m, marks, { inside: 0x2a0d05, ragged: 0.0015, lip: 0.012, at: rest, front: smoothstep(0.02, 0.03, rest.z).mul(lime.oneMinus()) });
  const root = new Group(), mesh = new Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh);
  const F = { yaw: 0, wrapL: 0, wrapR: 0, tl: 0, tr: 0, bow: 0, bend: 0, wave: 0, sq: 0, x: 0, y: 0, z: 0, rz: 0, rx: 0, ex: 0, ey: 0, eye: 1, blink: 0, sad: 0, feet: 0 }, G = { ...F }; let was = '', side = 1;
  return {
    root, height: 1,
    pose(c: Cue) {
      const { t, mode, beat } = c, fresh = was !== mode; was = mode; if (fresh) side = Math.sign(c.lookX || 1); Object.assign(G, { yaw: 0, wrapL: 0, wrapR: 0, tl: 0, tr: 0, bow: 0, bend: 0, wave: 0, sq: 0, x: 0, y: 0, z: 0, rz: 0, rx: 0, ex: cl(c.lookX, -1, 1), ey: cl(c.lookY, -1, 1), eye: 1, blink: 0, sad: 0, feet: 0 }); let snap = 0.6, fill = c.given ? 1 : 0, ph = t * 9; const b = (a: number) => (t % 3.7 > a && t % 3.7 < a + 0.1 ? 1 : 0);
      if (mode === 'need') { // wrapped up in herself like in a dressing gown, looking at the floor. now and then she looks inside, and shuts it again
        const s = t % 5.5, peek = keys(s, [0, 0], [2.4, 0], [2.8, 1], [3.7, 1], [3.95, 0, 1]); G.yaw = -0.78 + 0.1 * Math.sin(t * 0.9) + 0.35 * peek; G.wrapL = 1.35 - 0.8 * peek; G.wrapR = 1.7 - 1.1 * peek; G.tl = 0.75; G.tr = 1; G.bow = 0.2 + 0.16 * peek; G.ey = -1; G.ex = 0.2 - 0.4 * peek; G.eye = 0.85; G.sad = 1; G.sq = 0.25 + 0.15 * Math.sin(t * 1.7); G.blink = b(1.1);
      } else if (mode === 'see') { // gone! (she is only as thick as a finger.) one corner comes round to look. then an eye. then half of her. then no, too much
        const s = t < 5 ? t : 1 + ((t - 1) % 4); G.yaw = side * keys(s, [0, -0.5], [0.12, 1.5, 1], [1.6, 1.5], [2.1, 1.0], [2.9, 0.95], [3.3, 0.42], [4.35, 0.36], [4.5, 1.5, 1]); G.tl = side > 0 ? keys(s, [0.9, 0], [1.15, -1.3, 2], [1.6, -0.9], [2.2, 0.5]) : 0.4; G.tr = side < 0 ? keys(s, [0.9, 0], [1.15, -1.3, 2], [1.6, -0.9], [2.2, 0.5]) : 0.4; G.wrapL = keys(s, [0, 1.4], [0.12, 0, 1], [2, 0], [2.5, 1.1], [3.4, 1.3], [4.35, 1.2], [4.5, 0, 1]); G.wrapR = G.wrapL * 1.1; G.sq = keys(s, [0, 0], [0.12, -0.9, 1], [0.4, 0.1], [4.5, 0], [4.55, -0.7, 1], [4.9, 0]); G.ex = side; G.eye = keys(s, [0, 1.6, 1], [0.5, 1.2], [3, 1]); G.blink = (s > 2.6 && s < 2.7) || (s > 3.7 && s < 3.8) ? 1 : 0; G.y = 0.05 * beatOf(s, 0.08, 0.3); snap = 0.75;
      } else if (mode === 'gift') { // it goes right through the wrapping. she looks down. there is no hole. she opens, all the way, for the first time
        fill = keys(t, [0, 0.25, 1], [0.35, 0.34], [1.1, 1]); snap = 0.8; G.yaw = side * keys(t, [0, 0.8], [0.3, 0.55], [1.2, 0.2], [2.2, 0.08], [2.4, 0]); G.bend = keys(t, [0, -0.9, 1], [0.4, -0.2], [1, 0]); G.wrapL = keys(t, [0, 0.5, 1], [0.35, 0.9], [1.2, 0.55], [2.25, 0.5], [2.45, 1.3], [2.62, -0.5, 1], [2.9, -0.2]); G.wrapR = G.wrapL; G.bow = keys(t, [0.7, 0], [1.2, 0.3], [2.05, 0.3], [2.3, 0], [2.45, 0.2], [2.62, -0.25, 1]); G.ey = keys(t, [0.7, 0], [1.1, -1.2], [2.05, -1.2], [2.25, 0]); G.ex = t > 1.1 && t < 2.1 ? 0 : G.ex; G.eye = keys(t, [0, 0.6], [1.1, 1.3], [2.1, 1.75], [2.5, 1.2]); G.blink = t < 0.6 || (t > 1.75 && t < 1.84) || (t > 2.4 && t < 2.56) ? 1 : 0; G.sq = keys(t, [0, 0.7], [0.4, 0], [2.25, 0], [2.45, 1.3], [2.62, -1.3, 1], [3, 0]); G.y = 0.3 * Math.sin(cl((t - 2.6) / 0.42, 0, 1) * Math.PI); G.tl = G.tr = keys(t, [0.5, 0.8], [1.3, 0.3], [2.4, 0.7], [2.62, -0.5, 1], [2.95, 0]); G.sad = keys(t, [0, 0.6], [2.2, 0]);
      } else if (mode === 'glad') { // straight at you, corners fluttering, cannot stop looking down at it
        const s = t % 3.6; G.wave = 0.5; G.yaw = keys(s, [0, 0], [2.4, 0], [2.9, 6.283, 0]) % 6.283; G.tl = -0.5 - 0.5 * Math.sin(t * 13); G.tr = -0.5 + 0.5 * Math.sin(t * 13); G.bow = keys(s, [0.9, -0.08], [1.15, 0.4], [1.8, 0.4], [2, -0.1]); G.ey = s > 1 && s < 1.9 ? -1.2 : G.ey; G.wrapL = G.wrapR = -0.3; G.y = s < 0.9 ? 0.14 * Math.abs(Math.sin(t * 7)) : 0.18 * Math.sin(cl((s - 2.4) / 0.5, 0, 1) * Math.PI); G.eye = 1.25; G.blink = s > 1.4 && s < 1.5 ? 1 : 0; if (s > 2.35 && s < 3) { F.yaw = G.yaw; }
      } else if (mode === 'leave') { // steps off, lies down on the air, and swings to the ground like a leaf
        const v = Math.hypot(c.vx, c.vy); if (v > 0.3) { const q = t * 3.4; G.rx = -1.15 + 0.2 * Math.sin(q * 2); G.rz = 0.55 * Math.sin(q); G.x = 0.34 * Math.sin(q); G.y = 0.35 + 0.1 * Math.cos(q * 2); G.bend = 0.5 * Math.cos(q); G.tl = -0.5 * Math.sin(q + 1); G.tr = 0.5 * Math.sin(q + 1); G.eye = 1.3; G.wave = 0.3; } else { G.bow = keys(t, [0, 0], [0.4, 0.5], [0.8, 0]); G.ey = -1; G.wrapL = G.wrapR = keys(t, [0.6, 0], [0.9, -0.9]); }
      } else if (mode === 'idle') { G.wrapL = 0.25 + 0.15 * Math.sin(t * 1.3); G.wrapR = 0.2; G.yaw = 0.2 * Math.sin(t * 0.7); G.tr = t % 4 > 2.6 && t % 4 < 3.4 ? 0.9 * Math.abs(Math.sin(t * 11)) : 0.15; G.bow = 0.06 * Math.sin(t * 1.9); G.blink = b(2); G.sq = 0.1 * Math.sin(t * 1.9);
      } else if (mode === 'pedal') { // folds herself in half to be heavy
        const s = t % 1; G.bow = keys(s, [0, 0.25], [0.4, -0.35], [0.52, -0.4], [0.6, 1.35, 1], [1, 0.25]); G.y = keys(s, [0, 0], [0.2, 0], [0.45, 0.3], [0.52, 0.3], [0.6, 0, 1]); G.sq = keys(s, [0.1, 0], [0.22, 0.9], [0.4, -0.9], [0.6, 1.3, 1], [1, 0]); G.wrapL = G.wrapR = keys(s, [0.3, 0.1], [0.5, -0.7], [0.6, 0.8, 1], [1, 0.1]); G.blink = s > 0.56 && s < 0.75 ? 1 : 0; G.eye = 1.2; snap = 0.9; G.ey = -0.6;
      } else if (mode === 'cheer') { G.wave = 1.5; G.y = 0.2 * Math.abs(Math.sin(t * 6)); G.tl = -0.9 + 0.7 * Math.sin(t * 12); G.tr = -0.9 - 0.7 * Math.sin(t * 12); G.wrapL = G.wrapR = -0.5; G.eye = 1.4; G.rz = 0.14 * Math.sin(t * 6); G.sq = Math.abs(Math.sin(t * 6)) < 0.25 ? 0.8 : -0.4; snap = 0.85; ph = t * 14; }
      for (const k of Object.keys(F) as (keyof typeof F)[]) F[k] += (G[k] - F[k]) * (k === 'blink' ? 1 : fresh && mode !== 'gift' && mode !== 'see' ? 0.45 : snap);
      const sq = 1 - 0.13 * F.sq, wd = 1 / Math.sqrt(sq), cz = Math.SQRT1_2;
      for (let i = 0; i < count; i++) {
        let x = B.rest[i * 3], y = B.rest[i * 3 + 1], z = B.rest[i * 3 + 2]; if (i >= B.plug) { const u = fill < 0.03 ? 0 : fill * (1 + 0.4 * (1 - fill) * Math.sin(Math.atan2(y - HY, x) * 3 + beat)), th = 1 + 1.6 * (1 - fill), an = Math.atan2(y - HY, x), rr = Math.hypot(x, y - HY), ro = 0.62 * (1 - fill) ** 2 * (rr / starR(an)) * 0.25, k = fill < 0.03 ? 0 : rr > 1e-5 ? (ro + rr * u * (1 - (1 - fill) ** 2)) / rr : 0; x *= k; y = HY + (y - HY) * k; z *= fill < 0.03 ? 0 : th; }
        // top corners, along a slanting line
        for (const s of [1, -1]) { const A = s > 0 ? F.tr : F.tl; if (Math.abs(A) < 0.02) continue; const p = (x * s + (y - 0.55)) * cz, q = (x * s - (y - 0.55)) * cz, [P, Z] = fold(p, z, 0.395, 0.06, A * 1.7); x = s * (P + q) * cz; y = 0.55 + (P - q) * cz; z = Z; }
        if (Math.abs(F.bow) > 0.01) { const [Y, Z] = fold(y, z, 0.42, 0.5, F.bow); y = Y; z = Z; } // the whole of her bends at the middle
        { const [X, Z] = fold(x, z, 0.2, 0.11, F.wrapR); x = X; z = Z; } { const [X, Z] = fold(-x, z, 0.2, 0.13, F.wrapL); x = -X; z = Z; }
        z += F.bend * (x * x * 0.9 - 0.06) + F.wave * 0.055 * Math.sin(x * 8 - ph) * (0.35 + Math.max(0, y)); const f = F.rz ? Math.sin(F.rz) : 0; void f; pos[i * 3] = x * wd; pos[i * 3 + 1] = y * sq; pos[i * 3 + 2] = z;
      }
      g.getAttribute('position').needsUpdate = true; g.computeVertexNormals(); { const n = g.getAttribute('normal') as BufferAttribute, a = n.array as Float32Array; for (let k = 0; k * (N + 1) < count; k++) { const p = k * (N + 1) * 3, q = p + N * 3; for (let j = 0; j < 3; j++) a[p + j] = a[q + j] = a[p + j] + a[q + j]; } }
      mesh.position.set(F.x, F.y, F.z); mesh.rotation.set(F.rx, F.yaw, F.rz);
      const e = F.eye, ey = 0.785 + 0.03 * F.ey, ex = 0.038 * F.ex; marks.set([-1, 1].map((s) => (F.blink ? { p: [ex + s * 0.082 - 0.032, ey, ex + s * 0.082, ey - 0.008, ex + s * 0.082 + 0.032, ey], w: [0.003, 0.008, 0.003] } : { p: [ex + s * 0.082 - s * 0.006 * F.sad, ey + 0.013 * e, ex + s * 0.082 + s * 0.006 * F.sad, ey - 0.011 * e], w: [0.021 * e, 0.0225 * e] })));
      [-1, 1].forEach((s, i) => marks.g[i].set(ex + s * 0.082 - 0.004, ey + 0.006, 0.0105 * e, F.blink ? 0 : 0.85)); marks.light.value.setRGB(1.5 * c.light, 1.25 * c.light, 0.95 * c.light);
    },
  };
}
