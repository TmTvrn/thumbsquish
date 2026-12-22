/**
 * src/world/cave/rock.ts: the rock, cut open like a cake. One sheet for the cut face with the tunnels running back from it, one craggy sheet for the wall deep inside.
 * Each point of the face knows how far it is from the ochre and from the dark clay (negative: inside), so the seams stay sharp however coarse the mesh is. Heights follow the same distances: the brick swells up over its neighbours, and long folds run along the tunnels.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { fbm, noise } from '../sculpt';
import { MEAN, LAYERS } from '../tex';
import { tri } from '../matter';
import { FACE, at, folds, holes, ochre, oxblood } from './draw';
import { floors, from, out } from './level';
import { U, beam, sunOn } from './light';
import { bumpy } from './skin';
const { abs, attribute, clamp, dot, exp, float, max, min, mix, normalView, normalWorld, positionWorld, pow, smoothstep, varying, vec3, vec4 } = TSL as any;
const clamp1 = (o) => Math.min(0.1, Math.max(-0.06, o - 0.02)), mixn = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far from a line, quickly: stretches of it that are too far to matter are skipped. Negative inside when closed. `side`: which side of an open line. */
function ruler(line, closed = true, reach = 1.1) {
  const n = line.length, m = closed ? n : n - 1, C = []; for (let s = 0; s < m; s += 12) { const seg = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = s; i < Math.min(m, s + 12); i++) { const a = line[i], b = line[(i + 1) % n]; seg.push(a[0], a[1], b[0], b[1]); x0 = Math.min(x0, a[0], b[0]); y0 = Math.min(y0, a[1], b[1]); x1 = Math.max(x1, a[0], b[0]); y1 = Math.max(y1, a[1], b[1]); } C.push([x0, y0, x1, y1, new Float64Array(seg)]); }
  return (x, y) => { let d = reach * reach, inside = false, side = 1, u = 0; for (let c = 0; c < C.length; c++) { const [x0, y0, x1, y1, q] = C[c], ax = Math.max(x0 - x, 0, x - x1), ay = Math.max(y0 - y, 0, y - y1), near = ax * ax + ay * ay < d, cross = closed && y >= y0 && y <= y1 && x <= x1; if (!near && !cross) continue; for (let i = 0; i < q.length; i += 4) { const px = q[i], py = q[i + 1], ex = q[i + 2] - px, ey = q[i + 3] - py; if (near) { const wx = x - px, wy = y - py, t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))), dx = wx - ex * t, dy = wy - ey * t, k = dx * dx + dy * dy; if (k < d) { d = k; side = ex * wy - ey * wx > 0 ? 1 : -1; u = (c * 12 + i / 4 + t) / m; } } if (cross && py > y !== py + ey > y && x < (ex * (y - py)) / ey + px) inside = !inside; } } d = Math.sqrt(d); ruler.side = side; ruler.u = u; return inside ? -d : d; };
}
const LINES = () => ({ O: ochre.map((l) => ruler(l)), X: oxblood.map((l) => ruler(l)), H: [holes.way, holes.up, holes.low].map((l) => ruler(l)), F: folds.map((f) => ({ ...f, at: ruler(f.line, false, f.wide * 3) })) });
const least = (L, x, y) => { let d = 1.1; for (const f of L) { const q = f(x, y); if (q < d) d = q; } return d; };

const wetAt = (x, y, z) => ss(0.05, 0.4, fbm(x * 0.5 + 7, y * 0.7, z * 0.5, 2)), spotAt = (x, y, z) => ss(0.1, 0.4, fbm(x * 0.8 + 1, y * 1.1, z + 5, 3));
export function face() {
  const { O, X, H, F } = LINES(), hole = (x, y) => least(H, x, y), c = 0.05;
  // the sheet: fine where the camera goes, coarse beyond
  const axis = (a, b, lo, hi) => { const v = []; for (let x = a; x < b; ) { v.push(x); const e = x < lo ? lo - x : x > hi ? x - hi : 0; x += c * (1 + Math.min(9, e * 2.2)); } return v; }, xs = axis(-15, 16, -8.5, 8.7), ys = axis(-9, 13, -3.4, 6.1), nx = xs.length, ny = ys.length, D = new Float32Array(nx * ny), id = new Int32Array(nx * ny).fill(-1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[j * nx + i] = hole(xs[i], ys[j]);
  const P = [], K = [], Q = [], I = [], edge = [];
  const push = (x, y, z, k, q) => { P.push(x, y, z); K.push(...k); Q.push(...q); return P.length / 3 - 1; };
  const put = (i, j) => {
    const n = j * nx + i; if (id[n] >= 0) return id[n]; let x = xs[i], y = ys[j], q = D[n]; const step = Math.max(xs[Math.min(nx - 1, i + 1)] - x, 0.03); const e = 0.012, G = () => { const gx = hole(x + e, y) - hole(x - e, y), gy = hole(x, y + e) - hole(x, y - e), l = Math.hypot(gx, gy) || 1; return [gx / l, gy / l]; };
    let g = q < 0.8 ? G() : [0, 1]; const rim = q < step * 0.36; if (rim) for (let t = 0; t < 4 && Math.abs(q) > 1e-4; t++) { x -= g[0] * q; y -= g[1] * q; q = hole(x, y); g = G(); } if (rim) q = Math.max(0, q);
    const rough = 0.035 * fbm(x * 2.6, y * 2.6, 7, 3), o = least(O, x, y) + rough, k = least(X, x, y) + rough, up = ss(0.35, 0.8, -g[1]) * ss(0.8, 0.5, q); // up: this is the lip of a floor
    // heights: broad swelling, the brick high and round over the ochre, dark clay low, folds, thumb marks
    const inner = Math.min(o, k > 0 ? k : 9, q, 0.7); let z = 0.1 * noise(x / 2.6 + 3, y / 2.2, 1) + 0.045 * fbm(x * 1.1, y * 1.3, 4, 3); if (o > 0 && k > 0) z += 0.05 * ss(0, 0.12, inner) + 0.12 * ss(0, 0.5, inner); else if (o <= 0) z += 0.045 * ss(0, 0.16, -o) * (1 - 0.3 * up); else z += 0.06 * ss(0, 0.17, -k) - 0.02;
    const free = Math.min(1, Math.max(0, inner) / 0.3), far = Math.min(Math.max(o, 0), Math.max(q, 0)); if (free > 0 && k > 0) { const w = 0.9 * fbm(x * 0.5 + 9, y * 0.5, 2, 2) + 0.12 * noise(x * 1.7, y * 1.7, 5), s = Math.sin((far + w) * 8); z += free * 0.016 * ss(0, 0.6, noise(x * 0.55, y * 0.75, 8)) * (0.5 - Math.abs(s)) + free * (0.05 * noise(x * 0.9 + y * 0.3, y * 1.4, 3) + 0.022 * noise(x * 2.4 + 5, y * 2.9, 6)); }
    for (const f of F) { const d = f.at(x, y); if (d < f.wide * 3) { const s = ruler.side, t = d / f.wide, end = ss(0, 0.16, ruler.u) * ss(1, 0.84, ruler.u); z += f.deep * end * (s > 0 ? 0.55 * Math.exp(-((t - 0.8) ** 2) * 1.6) - 0.65 * Math.exp(-t * t * 9) : 0.12 * Math.exp(-((t - 1.6) ** 2)) - 0.65 * Math.exp(-t * t * 5)); } }
    z += 0.2 * ss(-6.4, -8.6, x) * ss(1.7, 2.6, y) + 0.3 * ss(-6.55, -7.4, x + 0.25 * noise(y, 3)) * ss(0.35, -0.3, y); // the two shoulders at the left stand nearer
    const R = mixn(0.42, 0.13, up), t = Math.min(1, q / R); z += FACE - R * (1 - Math.sqrt(1 - (1 - t) ** 2));
    const tint = 0.5 * noise(x * 0.35 + 5, y * 0.5, 3) + (o < 0 ? (y > 1.4 && x < -2.2 ? 0.45 : 0) + ((x > 0 && y > 2 && q < 9 && O[1](x, y) < 0) || O[2](x, y) < 0 || O[3](x, y) < 0 || (y < -2.3 && up > 0) ? 0.85 : 0) : (O[0](x, y) > 0 && X[2](x, y) < 0.02 ? -1 : 0));
    const v = push(x, y, z, [o, k, (0.66 + 0.34 * ss(-3.2, 3, y - x * 0.2)) * (1 + 0.16 * noise(x * 0.8 + 3, y * 0.9, 9)), tint], [q, 0, wetAt(x, y, 0), spotAt(x, y, 0)]); if (rim) edge[v] = [g[0], g[1], up]; return (id[n] = v);
  };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, d = [D[a], D[a + 1], D[a + nx + 1], D[a + nx]], lim = -0.62 * Math.min(xs[i + 1] - xs[i], ys[j + 1] - ys[j]), ok = d.map((v) => v > lim), n = ok.filter(Boolean).length; if (n < 3 || Math.max(...d) < -lim * 0.08) continue; const C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].filter((_, q) => ok[q]).map((q) => put(...q)); if (n === 3) I.push(...C); else if ((i + j) & 1) I.push(C[0], C[1], C[2], C[0], C[2], C[3]); else I.push(C[0], C[1], C[3], C[1], C[2], C[3]); }
  // from every edge of a tunnel, back into the rock (a corner the first pass left short of the edge is pulled onto it)
  const settle = (v) => { if (edge[v]) return; let x = P[v * 3], y = P[v * 3 + 1], q = hole(x, y), g = [0, 1]; if (Math.abs(q) > 0.3) return; const e = 0.012; for (let t = 0; t < 5; t++) { const gx = hole(x + e, y) - hole(x - e, y), gy = hole(x, y + e) - hole(x, y - e), l = Math.hypot(gx, gy) || 1; g = [gx / l, gy / l]; x -= g[0] * q; y -= g[1] * q; q = hole(x, y); } const up = ss(0.35, 0.8, -g[1]); P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = FACE - mixn(0.42, 0.13, up) + 0.05; edge[v] = [g[0], g[1], up]; };
  const seen = new Map(), key = (a, b) => (a < b ? a * 4e5 + b : b * 4e5 + a); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + ((k + 1) % 3)], q = key(a, b); seen.set(q, seen.has(q) ? null : [a, b]); }
  const rows = 22, side = new Map(), BACK = -2.9, down = (a) => {
    if (side.has(a)) return side.get(a); const [gx, gy, up] = edge[a] ?? [0, 1, 0], x = P[a * 3], y = P[a * 3 + 1], z0 = P[a * 3 + 2], o = K[a * 4], l = [a], roofy = ss(0.2, 0.7, gy), way = y > -1.4 && y < 2.18;
    for (let r = 1; r <= rows; r++) { const t = r / rows, z = z0 + (BACK - z0) * t ** 1.25, deep = z0 - z, calm = up * ss(-1.4, -0.9, z), wide = way && x > 5.2 ? ss(0.3, 0.8, gx) * 1.25 * ss(0.3, 2.2, deep) : 0, in_ = -wide + (1 - up) * (way ? 0.1 : 0.26) * ss(0.15, 1.2, deep) * (0.6 + 0.8 * noise(x * 1.1, y * 1.1, z)), crag = (1 - up) * ss(0.1, 0.5, deep) * 0.13 * fbm(x * 1.7 + 4, y * 1.7, z * 1.5, 4) + up * (0.012 * fbm(x * 2, 5, z * 2, 2) + (1 - calm) * 0.1 * fbm(x * 1.2, 3, z * 1.4, 3)), h = -in_ + crag, step = z < -1.6 && !way ? 0 : 0;
      const wash = 0.5 * fbm(x * 0.7 + 2, y, z * 1.1, 3), lit = mixn(0.2 + 0.8 * Math.exp(-deep / (0.55 + 0.3 * roofy)), (way ? 1 : y < -1 ? 0.58 : 0.9) * (0.25 + 0.75 * ss(way ? -2.4 : -1.7, way ? 0.1 : 0.85, z + wash)), up);
      l.push(push(x + gx * h * (1 - calm), y + gy * h, z, [mixn(Math.max(o, -0.06) + ss(0.05, 0.28, deep) * 0.6, way && x < 2.4 ? clamp1(o) + ss(-1.0, -2.0, z + wash * 0.8) * 0.3 : clamp1(o) + ss(0.35, -0.6, z + wash * 0.9) * 0.3, ss(0.3, 0.7, up)), mixn(0.24 - deep * 0.9 + wash * 0.25, 0.3 + Math.min(0, z + (way && x < 2.6 ? 1.6 : 0.4)) * 0.4 + wash * 0.5, ss(0.3, 0.7, up)), mixn(K[a * 4 + 2], lit, ss(0, up > 0.5 ? 0.9 : 0.25, deep)), K[a * 4 + 3]], [deep * 1.2 + 0.8 * up * ss(0, 0.15, deep), up * ss(0, 0.3, deep), wetAt(x, y, z), spotAt(x, y, z)])); }
    side.set(a, l); return l; }; 
  for (const e of seen.values()) if (e) { settle(e[0]); settle(e[1]); } for (const e of seen.values()) if (e && edge[e[0]] && edge[e[1]]) { const A = down(e[0]), C = down(e[1]); for (let r = 0; r < rows; r++) I.push(A[r], A[r + 1], C[r], C[r], A[r + 1], C[r + 1]); }
  return finish(P, I, K, Q);
}
const finish = (P, I, K, Q) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('kind', new BufferAttribute(new Float32Array(K), 4)); g.setAttribute('more', new BufferAttribute(new Float32Array(Q), 4)); g.setIndex(I); g.computeVertexNormals(); return g; };

/** The left end of the wall deep inside, where the daylight starts: x at a height. */
const torn = (y) => at(264, 0, -2.4)[0] + 0.1 * noise(y * 2.3, 7) + 0.07 * noise(y * 6, 2) + 0.12 * (y - 1) * (y > 1 ? -1.4 : 0.6);
export const pits = [{ x: from.u - 0.35, y: from.y + 0.62, r: 0.56, cold: 0 }, { x: out.u + 0.62, y: out.y + 0.66, r: 0.72, cold: 1 }];
/** The wall deep inside: craggy, nearly black, wet; two round side tunnels go on from it. */
export function deep() {
  const P = [], K = [], Q = [], I = [], x1 = 11, y0 = -4.4, y1 = 6.4, c = 0.085, ny = Math.round((y1 - y0) / c), nx = Math.round((x1 + 6.5) / c);
  for (let j = 0; j <= ny; j++) { const y = y0 + j * c, x0 = y < 2.6 && y > -0.6 ? torn(y) : -6.6; for (let i = 0; i <= nx; i++) { const u = i / nx, x = x0 + (x1 - x0) * u ** (1); let z = -2.35, lip = 0, black = 1, cold = 0; const r1 = 1 - Math.abs(fbm(x * 0.55 + 0.35 * y, y * 0.8, 6, 3)) * 2.4, r2 = 1 - Math.abs(fbm(x * 1.5 + 8, y * 1.9, 3, 3)) * 2.4; z += 0.24 * (r1 - 0.4) + 0.1 * r2 + 0.09 * fbm(x * 3.6, y * 4.6, 1, 3); z = Math.min(z, -1.72); const curl = Math.exp(-(x - x0) / 0.35); z += curl * 0.35;
      for (const q of pits) { const a = Math.atan2(y - q.y, x - q.x), r = Math.hypot(x - q.x, y - q.y) / (q.r * (1 + 0.2 * noise(Math.cos(a) * 1.3 + q.x, Math.sin(a) * 1.3))), ring = Math.exp(-(((r - 1.12) / (q.cold ? 0.17 : 0.26)) ** 2)), inn = ss(1.02, 0.5, r); z = mixn(z, -2.0, Math.exp(-((Math.max(0, r - 1) / 0.35) ** 2))) + ring * (q.cold ? 0.17 : 0.1) - inn * 1.5; lip = Math.max(lip, ring * q.cold); black *= 1 - 0.9 * ss(1.0, 0.7, r); cold += q.cold * ss(1.25, 0.2, r); }
      P.push(x, y, z); K.push(0.3 - lip * 0.6 * Math.min(1, cold * 3), -0.5 + lip * 1.1, 0.62 * black, -0.6); Q.push(Math.exp(-(x - x0) / 0.09) * (y > -0.3 && y < 2.3 ? 1 : 0), cold, 0, ss(0.28, 0.5, fbm(x * 0.8 + 2, y * 1.15, 4, 2) + 0.35 * noise(x * 3, y * 3.4, 2)) + 0.04); } }
  const w = nx + 1; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * w + i; I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } return finish(P, I, K, Q);
}

const lin = (h) => { const c = new Color(h); return vec3(c.r, c.g, c.b); };
/** Brick, ochre and oxblood in one skin. kind: how far from the ochre, from the dark clay, how much light gets here, its hue. deep: the wall inside. */
export function clay(inside = false) {
  const m = new MeshPhysicalNodeMaterial(); m.metalness = 0; const p = positionWorld, n = normalWorld, k = varying(attribute('kind', 'vec4')), more = varying(attribute('more', 'vec4'));
  const o = k.x.toVar(), x = k.y.toVar(), isO = o.lessThan(0), isX = x.lessThan(0), pick = (a, b, c) => isO.select(a, isX.select(b, c)).toVar(), layer = pick(float(LAYERS.indexOf('ochre')), float(LAYERS.indexOf('oxblood')), float(LAYERS.indexOf('brick'))), size = float(2.4); // one size for all three: a jump in it would show as a dotted line along every seam
  const t = tri(p.div(size), n, layer).toVar(), fine = tri(p.div(0.83), n, layer).toVar(), M = (l) => vec3(...MEAN[l].map((v) => v ** 2.2 + 0.02)), mean = pick(M('ochre'), M('oxblood'), M('brick')), hue = k.w;
  const wantO = mix(mix(lin('#a44c12'), lin('#cc7614'), smoothstep(-0.5, 0.35, hue)), lin('#cc8838'), smoothstep(0.45, 0.95, hue)), wantB = mix(mix(lin('#6d3044'), lin('#8e3f30'), smoothstep(-0.9, -0.35, hue)), lin('#98423a'), smoothstep(-0.2, 0.5, hue)), dark = mix(lin(inside ? '#3a1a1c' : '#4d141c'), lin('#7a3a50'), smoothstep(-0.7, -1, hue)).toVar(), want = pick(wantO, inside ? dark : mix(dark, lin('#6e3a22'), more.y), inside ? wantB : mix(wantB, lin('#a8602c'), more.y));
  const r = t.rgb.add(0.02).div(mean), q = fine.rgb.add(0.02).div(mean), l = dot(r, vec3(0.333)), grain = mix(vec3(l), r, 0.5).mul(mix(float(1), dot(q, vec3(0.333)), 0.9)).pow(vec3(1.35));
  const seam = exp(pow(min(abs(o), abs(x).add(isO.select(9, 0))).div(0.022), 2).negate()).toVar(), under = isO.select(exp(o.div(0.1)), float(0)); // the brick hangs over the ochre: a soft dark along it
  // near a tunnel's lip the brick is thin and takes on the ochre's warmth
  const warm = isO.or(isX).select(float(0), inside ? float(0) : exp(more.x.max(0).div(-0.13)).mul(0.55));
  let c = want.mul(mix(vec3(1), grain, 1)); c = mix(c, lin('#c4561a').mul(grain), warm).mul(warm.mul(1.1).add(1)); c = c.mul(mix(float(0.62), float(1.08), smoothstep(0.15, 0.6, t.a))).mul(float(1).sub(seam.mul(0.65).mul(inside ? 1 : float(1).sub(more.y)))).mul(float(1).sub(under.mul(0.3))).mul(k.z); c = c.toVar();
  m.colorNode = c; const N = bumpy(p.div(1.55), n, layer, inside ? 0.05 : 0.04).toVar(); m.normalNode = N; m.clearcoatNormalNode = N;
  // wet in patches, wetter in the dark and on the floors
  const patch = more.z, floor = inside ? float(0) : more.y; m.roughnessNode = clamp(float(inside ? 0.82 : 0.62).sub(patch.mul(0.2)).sub(floor.mul(0.3)).add(t.a.sub(0.5).mul(0.3)), 0.14, 1); m.clearcoatNode = clamp(patch.mul(0.55).add(inside ? 0.02 : 0.12).mul(float(1).sub(floor.mul(0.85))), 0, 1); m.clearcoatRoughnessNode = float(inside ? 0.24 : 0.27); m.specularIntensityNode = inside ? float(0.35) : float(0.8).sub(floor.mul(0.55));
  // small glints where it is wet: they belong to the picture, not to a lamp, so they stay when the camera moves
  const shine = (x, y, z, q) => pow(dot(N, vec3(x, y, z).normalize()).max(0), q), wetSpot = more.w, glints = inside ? lin('#8f9cd8').mul(shine(0.05, 0.5, 0.86, 48)).mul(wetSpot).mul(k.z).mul(0.8).mul(float(1).sub(beam(p).mul(4)).max(0)) : mix(vec3(1, 0.62, 0.48), vec3(1, 0.8, 0.72), wetSpot).mul(shine(-0.2, 0.72, 0.66, 60)).mul(wetSpot.mul(0.75).add(0.08)).mul(k.z).add(lin('#a9a4e0').mul(shine(-0.05, 0.8, 0.6, 40)).mul(wetSpot.add(0.12)).mul(floor).mul(k.z).mul(1.1));
  m.emissiveNode = glints.add(sunOn(inside ? c.mul(0.13) : c, N, inside ? 0.05 : floor.mul(0.8).add(0.3))).add(inside ? mix(lin('#1c3f6e'), lin('#5f9cc8'), more.y).mul(pow(more.y, 2)).mul(0.36).mul(t.a.add(0.4)) .add(U.sun.mul(more.x).mul(t.a.add(0.3)).mul(U.open).mul(1.7)) : vec3(0)); return m;
}
