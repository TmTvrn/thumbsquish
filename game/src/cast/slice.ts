/**
 * src/cast/slice.ts: Slice. Cut clean in half by the wire, and determined to be cheerful about it.
 * The cut is the smile: the wire bowed a little on its way through. The eyes are two nicks it left in passing, and they never stop laughing.
 * Marbled clay all the way through, so when the top half slides off, the stripes come apart, and only his gift lines them up again.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Matrix4, Mesh, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clay, detail } from '../view/clay';
import { LIME, Marks, cutInto, type Mark } from './marks';
import { noise3, rowNormals, toward } from './mesh';
import { cl, keys, type Actor, type Cue } from './act';
const { attribute, mix, normalGeometry, positionLocal, sin, smoothstep, texture, varying, vec3, vec4 } = TSL as any; // shading sums, untyped on purpose

const SEG = 56, TOP = 0.97;
/** A gumdrop: how wide it is, by height and by angle. */
const wide = (y: number, a: number) => { const t = cl(y / TOP, 0, 1), base = t < 0.12 ? 0.88 + 0.12 * Math.sin((t / 0.12) * 1.5708) : t < 0.42 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2.5)); return 0.375 * base * (1 + 0.035 * Math.sin(a * 2 + 1) + 0.03 * noise3(Math.cos(a) * 1.7 + 4, y * 3, Math.sin(a) * 1.7)); };
/** The cut: lowest in the middle, up at the corners, and leaning a little. */
const cut = (x: number) => 0.43 + 0.92 * x * x + 0.07 * x;
const DEEP = 0.88; // deep: how much flatter front to back
const edge = (a: number): [number, number, number] => { let y = 0.46; for (let i = 0; i < 9; i++) y = cut(wide(y, a) * Math.sin(a)); const r = wide(y, a); return [r * Math.sin(a), y, r * Math.cos(a) * DEEP]; };
function half(top: boolean): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], nSide = 13, nCap = 7, W = SEG + 1, hard: number[] = [];
  for (let j = 0; j <= nSide; j++) for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * Math.PI * 2 + Math.PI, e = edge(a), t = j / nSide; let y: number, r: number; if (top) { const u = Math.sin((t * Math.PI) / 2), y0 = e[1]; y = y0 + (TOP - y0) * u; r = wide(Math.min(y, TOP * 0.9999), a); if (j === nSide) r = 0; } else { y = e[1] * (1 - t); r = wide(y, a); if (t > 0.999) r *= 0.96; } pos.push(r * Math.sin(a), y, r * Math.cos(a) * DEEP); }
  for (let j = 0; j < nSide; j++) for (let i = 0; i < SEG; i++) { const q = j * W + i; if (top) idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); else idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); }
  const s0 = pos.length / 3; for (let j = 0; j <= nCap; j++) for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * Math.PI * 2 + Math.PI, e = edge(a), k = 1 - j / nCap, x = e[0] * k; pos.push(x, cut(x), e[2] * k); hard.push(1); }
  for (let j = 0; j < nCap; j++) for (let i = 0; i < SEG; i++) { const q = s0 + j * W + i; if (top) idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); else idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); }
  if (!top) { const b = pos.length / 3; pos.push(0, 0.004, 0); for (let i = 0; i < SEG; i++) idx.push(nSide * W + i, b, nSide * W + i + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.getAttribute('normal') as BufferAttribute, v = new Vector3(), w = new Vector3(); for (let j = 0; j <= nSide + 1 + nCap; j++) { const a = j * W, b = a + SEG; if (b < n.count) { v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  if (top) for (let i = 0; i <= SEG; i++) n.setXYZ(nSide * W + i, 0, 1, 0); for (let i = 0; i <= SEG; i++) n.setXYZ(s0 + nCap * W + i, 0, top ? -1 : 1, 0);
  const c = new Float32Array(pos.length / 3); c.fill(1, s0, s0 + (nCap + 1) * W); g.setAttribute('face', new BufferAttribute(c, 1)); return g;
}
let halves: [BufferGeometry, BufferGeometry] | null = null;
/** Two clays folded into each other and never quite mixed. */
function marbled(marks?: Marks) {
  const m = clay({ color: 0xffffff, gloss: 0.12, bump: 0.3, size: 1.2 }), p: any = positionLocal, face = varying(attribute('face', 'float')) as any, g: any = texture(detail(), p.xy.mul(0.55)), g2: any = texture(detail(), p.zy.mul(0.6).add(0.2));
  const w = sin(p.x.mul(5.2).add(p.z.mul(3.4))).mul(0.055).add(sin(p.z.mul(7.5).sub(p.x.mul(2.1)).add(1)).mul(0.032)).add(g.w.add(g2.w).sub(1).mul(0.02)), h = p.y.add(p.x.mul(0.3)).add(p.z.mul(0.16)).add(w).toVar(), band = (a: number, b: number, s = 0.006) => smoothstep(a - s, a + s, h).mul(smoothstep(b - s, b + s, h).oneMinus());
  const dark = band(-1, 0.075).add(band(0.135, 0.185)).add(band(0.262, 0.355)).add(band(0.4, 0.418)).add(band(0.487, 0.52)).add(band(0.862, 0.93)).add(band(0.965, 2)), red = band(0.205, 0.236).add(band(0.443, 0.468)).add(band(0.818, 0.836)), cream = vec3(0.74, 0.55, 0.37), brown = vec3(0.105, 0.043, 0.024), rust = vec3(0.42, 0.115, 0.045);
  const b: any = (m.colorNode as any).rgb; m.colorNode = vec4(b.mul(mix(mix(cream, rust, red.min(1)), brown, dark.min(1))), 1); m.normalNode = (m.normalNode as any).add(vec3(sin(p.x.mul(210).add(g.z.mul(9))).mul(0.09).mul(face), 0, 0)).normalize(); // the wire dragged
  if (marks) cutInto(m, marks, { inside: 0x2a1108, ragged: 0.0012, lip: 0.012, at: p, front: smoothstep(0.02, 0.2, varying((normalGeometry as any).z)).mul(face.oneMinus()) }); return m;
}

export function createSlice(): Actor {
  halves ??= [half(false), half(true)]; const marks = new Marks(24), root = new Group(), all = new Group(), low = new Mesh(halves[0], marbled()), up = new Mesh(halves[1], marbled(marks)); for (const q of [low, up]) { q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; all.add(q); } root.add(all);
  // the seam: his clay, squeezed between the two halves. It is spun between them afresh on every beat, so it can stretch like gum
  const SR = 9, sp = new Float32Array(SR * (SEG + 1) * 3), sg = new BufferGeometry(), si: number[] = []; for (let j = 0; j < SR - 1; j++) for (let i = 0; i < SEG; i++) { const q = j * (SEG + 1) + i; si.push(q, q + 1, q + SEG + 1, q + 1, q + SEG + 2, q + SEG + 1); } sg.setAttribute('position', new BufferAttribute(sp, 3).setUsage(DynamicDrawUsage)); const sn = new Float32Array(sp.length); sg.setAttribute('normal', new BufferAttribute(sn, 3).setUsage(DynamicDrawUsage)); sg.setIndex(si); const OOZE = Float32Array.from({ length: SEG + 1 }, (_, i) => { const a = (i / SEG) * 6.2832; return 0.05 + 0.022 * noise3(Math.cos(a) * 2.2, 7, Math.sin(a) * 2.2) + 0.012 * Math.sin(a * 5 + 1); });
  const seam = new Mesh(sg, clay({ color: LIME, gloss: 0.25, bump: 0.22, size: 0.9 })); seam.castShadow = seam.receiveShadow = true; seam.frustumCulled = false; all.add(seam); const rim = Array.from({ length: SEG + 1 }, (_, i) => edge((i / SEG) * Math.PI * 2 + Math.PI));
  const F = { slide: 0.05, lift: 0, tip: 0, twist: 0, nod: 0, x: 0, y: 0, lean: 0, sq: 0, turn: 0, eye: 1, wide: 0, far: 0, arcX: 0, blink: 0 }, G = { ...F }, Z0 = { ...F, slide: 0, eye: 1 }, names = Object.keys(F) as (keyof typeof F)[], kept = new Float32Array(18), L: Mark[] = [0, 1].map(() => ({ p: new Array(14).fill(0), w: new Array(7).fill(0) })); let was = ''; const ML = new Matrix4(), MU = new Matrix4(), T1 = new Matrix4(), T2 = new Matrix4();
  return {
    root, height: 1,
    pose(c: Cue) {
      const { t, mode, beat } = c, fresh = was !== mode; was = mode; Object.assign(G, Z0); let snap = 0.7, lime = c.given ? 1 : 0, gap = 0.05, d = Math.sign(c.lookX || 1), bounce = Math.abs(Math.sin(t * 6)); const lx = cl(c.lookX, -1, 1);
      /** Off she goes: slower, then quicker, a teeter at the very edge, and a shove back into place. */
      const slip = (s: number, a: number, dir: number, far = 0.34) => { G.slide = dir * keys(s, [a, 0], [a + 0.75, far * 0.55], [a + 1.0, far], [a + 1.35, far * 1.06], [a + 1.5, -0.05, 1], [a + 1.7, 0]); G.tip = -dir * keys(s, [a, 0], [a + 0.8, 0.09], [a + 1.05, 0.4], [a + 1.2, 0.33], [a + 1.35, 0.44], [a + 1.5, -0.06, 1], [a + 1.7, 0]); G.x = dir * keys(s, [a + 1.1, 0], [a + 1.38, -0.09], [a + 1.5, 0.13, 1], [a + 1.9, 0]); G.lean = -dir * keys(s, [a + 1.1, 0], [a + 1.38, -0.1], [a + 1.5, 0.12, 1], [a + 1.8, 0]); if (s > a + 0.95 && s < a + 1.48) { G.eye = 0.05; G.wide = 0.6; } };
      if (mode === 'need') { // so very cheerful, all by himself. his top goes; he gets it just in time. and when nobody is looking, not cheerful
        const s = t % 5.4, side = Math.floor(t / 5.4) % 2 ? -1 : 1; G.lift = 0.02; G.nod = 0.03; if (s < 1) G.tip = 0.06 * Math.sin(t * 9); slip(s, 0.9, side, 0.42); if (s > 1.7 && s < 2.4) G.lift += 0.03 * (beat % 2); if (c.level && c.far < 10) { G.turn = lx * 0.4; G.arcX = lx; }
        if (s > 2.9) { G.eye = keys(s, [2.9, 1], [3.3, -0.8], [4.7, -0.8], [4.85, 1, 1]); G.sq = keys(s, [2.9, 0], [3.4, 1.1], [4.7, 1.0], [4.85, -0.9, 1], [5.3, 0]); G.nod = keys(s, [3, 0.03], [3.5, 0.24], [4.7, 0.24], [4.85, -0.08, 1]); G.slide = side * keys(s, [3, 0], [4.6, 0.09], [4.85, 0, 1]); }
      } else if (mode === 'see') { // hello! hello! never better! (talks with the whole top half)
        const s = t < 4.6 ? t : 0.9 + ((t - 0.9) % 3.7), talk = s > 0.5 && s < 2.3; G.y = 0.2 * Math.max(0, Math.sin(cl((t - 0.12) / 0.38, 0, 1) * Math.PI)); G.sq = keys(t, [0, 0.9], [0.12, -0.9, 1], [0.45, -0.3], [0.52, 1, 1], [0.8, 0]); G.turn = lx * 0.35; if (talk) { G.lift = [0.09, 0.02, 0.12, 0.05, 0, 0.1][beat % 6]; G.nod = -G.lift * 1.6; G.tip = [0.06, -0.05, 0.1, 0][(beat >> 1) % 4]; } slip(s, 1.7, d, 0.35); if (s > 1.7 && s < 2.7) G.lift += 0.03 * (beat % 2); if (s > 3.3) { G.lift = 0.05 * (beat % 2); G.nod = -0.05; }
      } else if (mode === 'gift') { // it lands in the smile. for once the eyes stop laughing, and are simply open
        lime = keys(t, [0, 0.3, 1], [0.3, 0.34], [1.15, 1]); gap = keys(t, [0, 0.16, 1], [0.3, 0.13], [1.15, 0.075], [2.4, 0.075], [2.55, 0.05]); G.slide = keys(t, [0, 0.12 * d], [0.4, 0.1 * d], [1.1, 0]); G.tip = keys(t, [0, -0.16 * d], [1.1, 0]); G.x = keys(t, [0, -0.1 * d], [0.5, 0]); G.sq = keys(t, [0, 0.8], [0.35, 0], [2.2, 0.06], [2.45, 1.2], [2.62, -1.1, 1], [2.9, 0]); G.eye = keys(t, [0, 0, 1], [2.3, 0], [2.5, 1.2, 1]); G.wide = keys(t, [0, 0.5, 1], [0.8, 0.75], [1.25, 1.05], [2.3, 1.05], [2.45, 0, 1]); G.nod = keys(t, [0.9, 0], [1.3, 0.13], [2, 0.13], [2.3, 0]); G.y = 0.26 * Math.sin(cl((t - 2.6) / 0.4, 0, 1) * Math.PI); G.far = keys(t, [1.1, 0], [1.35, -0.8], [2, -0.8], [2.2, 0]); G.blink = t > 1.7 && t < 1.78 ? 1 : 0;
      } else if (mode === 'glad') { // tries to slide off, out of habit. does not. tries again, to be sure
        const s = t % 3.4, h = (x: number) => 0.24 * Math.sin(cl(x / 0.36, 0, 1) * Math.PI); G.slide = keys(s, [0, 0], [0.45, 0.12], [0.6, -0.04, 1], [0.8, 0], [1.2, -0.13], [1.35, 0.04, 1], [1.6, 0]); G.tip = -G.slide * 0.9; G.wide = s > 1.5 && s < 1.9 ? 0.7 : 0; G.eye = s > 1.5 && s < 1.9 ? 0 : 1.15; G.y = s > 2 ? h((s - 2) % 0.45) : 0; G.sq = s > 2 ? ((s - 2) % 0.45 > 0.36 ? 1 : -0.6) : 0; G.twist = keys(s, [2, 0], [2.3, 0.5, 2], [2.8, -0.4, 2], [3.3, 0]); gap = 0.05 + Math.abs(G.slide) * 0.35;
      } else if (mode === 'leave') { // over the top half goes, the lime stretches, and the rest of him is pulled after it. again. again
        const s = ((t % 0.8) / 0.8), v = Math.hypot(c.vx, c.vy) > 0.3 ? 1 : 0, dir = Math.sign(c.vx || 1); if (v || t > 0.6) { gap = 0.04 + 0.62 * Math.sin(Math.PI * s) * (0.4 + 0.6 * v); G.slide = dir * 0.34 * Math.sin(Math.PI * 2 * s); G.tip = -dir * (s < 0.5 ? 0.9 * Math.sin(Math.PI * 2 * s) : -0.35 * Math.sin(Math.PI * 2 * s)); G.sq = s > 0.88 ? 1 : -0.3; G.wide = s < 0.4 ? 0.8 : 0; G.eye = s < 0.4 ? 0 : 1.2; snap = 1; } else { G.nod = 0.25; G.eye = 0; G.wide = 0.6; }
      } else if (mode === 'idle') { const s = t % 5, u = Math.max(0, c.lookY); G.sq = 0.16 * Math.sin(t * 2.2) - 0.3 * u; G.turn = lx * 0.4; G.tip = 0.06 * Math.sin(t * 2.6) - 0.08 * lx * u; G.nod = -0.26 * u; G.far = u; G.lift = s > 3 && s < 3.6 ? 0.05 * (beat % 2) : 0; G.blink = s > 1.2 && s < 1.3 ? 1 : 0; G.arcX = lx * 0.7; // his top half looks up for him
      } else if (mode === 'pedal') { // the bottom half stays, the top half does the jumping
        const s = t % 1; gap = keys(s, [0, 0.04], [0.42, 0.34, 2], [0.52, 0.36], [0.6, 0.0, 1], [0.8, 0.04]); G.sq = keys(s, [0, 0], [0.4, -0.3], [0.6, 1.7, 1], [1, 0]); G.eye = s > 0.35 && s < 0.62 ? 0 : 1.2; G.wide = s > 0.35 && s < 0.6 ? 0.8 : 0; G.tip = 0.08 * Math.sin(t * 6.283); snap = 0.95;
      } else if (mode === 'cheer') { const s = t % 0.5; G.y = 0.3 * Math.sin(cl((s - 0.08) / 0.34, 0, 1) * Math.PI); G.sq = s < 0.08 || s > 0.42 ? 1 : -0.7; G.eye = 1.25; gap = 0.05 + 0.12 * bounce; G.twist = 0.5 * Math.sin(t * 6.28); G.lift = 0; G.nod = -0.12 * bounce; snap = 0.9; }
      toward(F, G, names, fresh && mode !== 'gift' ? 0.5 : snap); if (!fresh || mode === 'gift') { F.blink = G.blink; F.eye = G.eye; F.wide = G.wide; }
      const sq = 1 - 0.11 * F.sq, w = 1 / Math.sqrt(sq); all.position.set(F.x, F.y, 0); all.rotation.set(0, F.turn, F.lean); all.scale.set(w, sq, w); if (lime <= 0) gap = 0.004;
      // the top half slides along the bow of the cut, so it climbs as it goes
      const sx = F.slide, dy = 0.92 * sx * sx * 0.55 + 0.07 * sx + F.lift + gap, py = 0.46; ML.identity(); MU.makeTranslation(sx, dy + py, 0).multiply(T1.makeRotationZ(F.tip + sx * 0.5 * (Math.abs(sx) > 0.02 ? 1 : 0))).multiply(T2.makeRotationY(F.twist)).multiply(T1.makeRotationX(-F.nod)).multiply(T2.makeTranslation(0, -py, 0)); low.matrix.copy(ML); up.matrix.copy(MU); low.matrixWorldNeedsUpdate = up.matrixWorldNeedsUpdate = true;
      const ew = 0.056; for (let n = 0; n < 2; n++) { const s = n ? 1 : -1, x = s * 0.112 + 0.012 * F.arcX + 0.01, y = 0.675 + 0.012 * s, e = F.eye, r = F.blink ? 0.1 : F.wide, { p, w: W } = L[n] as { p: number[]; w: number[] }; for (let i = 0; i <= 6; i++) { const u = i / 6 * 2 - 1, k = r > 0.05 ? 0.4 : 1; p[i * 2] = x + u * ew * k + 0.013 * lx * (r > 0.05 ? 1 : 0); p[i * 2 + 1] = y + (r > 0.05 ? 0.3 * e : e) * 0.034 * (1 - u * u) + F.far * 0.02; W[i] = 0.0035 + 0.0085 * (1 - u * u) + r * 0.024 * Math.sqrt(1 - (u * 0.85) ** 2); } marks.g[n].set(x + 0.02 * lx - 0.006, y + 0.012 + F.far * 0.02, 0.0125, r > 0.3 ? 1.1 : 0); }
      marks.set(L); marks.light.value.setRGB(1.6 * c.light, 1.35 * c.light, 1.05 * c.light);
      seam.visible = lime > 0; if (lime <= 0) return; const U = MU.elements; let moved = lime < 1 || kept[17] < 1; for (let i = 0; i < 16; i++) if (Math.abs(U[i] - kept[i]) > 1e-3) moved = true; if (Math.abs(gap - kept[16]) > 1e-3) moved = true; if (!moved) return; for (let i = 0; i < 16; i++) kept[i] = U[i]; kept[16] = gap; kept[17] = lime;
      const long = cl((gap - 0.1) / 0.6, 0, 1), fat = cl(lime * 1.6 - 0.6, 0, 1);
      for (let i = 0; i <= SEG; i++) {
        const e = rim[i], ooze = OOZE[i] * (1 - 0.8 * long); let grow = 1; if (lime < 1) { const a = (i / SEG) * 6.2832; grow = Math.min(1.02, lime * (1 + 0.35 * (1 - lime) * noise3(Math.cos(a) * 1.3, beat * 0.2, Math.sin(a) * 1.3))); }
        for (let j = 0; j < SR; j++) { const v = j / (SR - 1), tube = Math.sin(Math.PI * v), k = grow * (j === 0 || j === SR - 1 ? 0.94 : 0.985) * (1 - long * 0.62 * tube) + (ooze * tube * fat) / 0.36, x = e[0] * k, y = cut(x) - (j === 1 ? 0.012 : 0.004), z = e[2] * k, o = (j * (SEG + 1) + i) * 3; sp[o] = x + (U[0] * x + U[4] * y + U[8] * z + U[12] - x) * v; sp[o + 1] = y + (U[1] * x + U[5] * y + U[9] * z + U[13] - y) * v - tube * ooze * 0.22 * (1 - long); sp[o + 2] = z + (U[2] * x + U[6] * y + U[10] * z + U[14] - z) * v; }
      }
      rowNormals(sp, sn, 0, SR, SEG, false, -1); sg.attributes.position.needsUpdate = sg.attributes.normal.needsUpdate = true;
    },
  };
}
