/**
 * Everything hands and tools did to a wall, worked out once at load.
 *  rough  (float, 512 round): the shape you can see at the edge: throwing rings, bulges, holes. Moves the wall itself; relief() reads it.
 *  marks  (up to 2048 square, made on the graphics card): slopes, hollows and tone of every press, drag, scrape, nick and smear.
 *  state  (512 square): shade under ledges, and where the wall is wet, dry or painted.
 * rough and marks are stuck to the clay ("m", which stretches when the neck is raised); state is stuck to the room's heights.
 */
import {
  AdditiveBlending,
  ClampToEdgeWrapping,
  DataTexture,
  FloatType,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  NodeMaterial,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RenderTarget,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  type Texture,
  type WebGPURenderer,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { TAU, clamp, smooth, wrap } from '../../core/math';
import type { Level, Shell } from '../../core/level';
import { wallR } from '../../core/geometry';
import { detail, weave } from '../../render/clay';
import { prints } from '../../render/prints';
import { ringRow, rng, noise } from '../../core/noise';
const {
  Fn,
  If,
  abs,
  attribute,
  clamp: tclamp,
  exp,
  float,
  floor,
  fract,
  int,
  ivec2,
  max,
  min,
  mix: tmix,
  positionGeometry,
  select,
  sin,
  smoothstep,
  sqrt,
  texture,
  textureLoad,
  uv,
  varying,
  vec2,
  vec4,
} = TSL as any; // node types are more trouble than help here

export const NA = 512,
  STEP = 0.06;
export interface WallMap {
  shell: Shell;
  /** the clay's own height covered: from m0, `high` units */ m0: number;
  high: number;
  rows: number;
  h: Float32Array;
  rough: Texture;
  marks: Texture;
  state: Texture;
  /** state map: from y0, `tall` units */ y0: number;
  tall: number;
  /** above `bend` the neck stretches */ bend: number;
}
/** The four sides of the outside. 1 in the middle of its side, 0 well before the next. */
export const sideOf = (u: number, at: number, wide = 0.95) => smooth(wide, wide * 0.55, Math.abs(wrap(u - at)));

/** Which bit of clay is at height y once the neck has risen? Below `bend` nothing moves. */
export const clayAt = (s: Shell, y: number, grow: number) => {
  if (!s.top) return y;
  const b = s.top[0] - 10;
  return y <= b ? y : b + ((y - b) * 10) / (10 + grow * (s.top[1] - s.top[0]));
};

const maps = new Map<string, WallMap>(),
  byShell = new WeakMap<Shell, WallMap>();
/** How far the bare wall leans toward us from its smooth curve at an angle and height: rings, bulges, dents. */
export function relief(a: number, y: number, shell = 'out', grow = 0): number {
  const m = maps.get(shell);
  return m ? reliefOf(m, a, clayAt(m.shell, y, grow)) : 0;
}
export function reliefOf(m: WallMap, a: number, my: number): number {
  const x = ((((a / TAU) % 1) + 1) % 1) * NA,
    i = Math.floor(x),
    f = x - i,
    y = clamp((my - m.m0) / STEP, 0, m.rows - 1.001),
    j = Math.floor(y),
    g = y - j,
    i1 = (i + 1) % NA,
    p = j * NA,
    h = m.h;
  return (
    (h[p + (i % NA)] * (1 - f) + h[p + i1] * f) * (1 - g) + (h[p + NA + (i % NA)] * (1 - f) + h[p + NA + i1] * f) * g
  );
}
export const mapOf = (s: Shell) => byShell.get(s)!;

export function makeMap(renderer: WebGPURenderer, level: Level, s: Shell): WallMap {
  const lo = s.profile[0][0],
    hi = (s.top ? s.top[0] : s.profile[s.profile.length - 1][0]) + 0.6,
    rows = Math.ceil((hi - lo) / STEP) + 1,
    out = s.side > 0,
    h = new Float32Array(NA * rows),
    px = new Float32Array(NA * rows * 4);
  const holes = holesOf(level, s).map((q) => ({ ...q, a: q.u * s.side, R: wallR(s, q.y) })),
    L = () => new Float64Array(NA),
    r1 = L(),
    r2 = L(),
    r3 = L(),
    r4 = L();
  for (let j = 0; j < rows; j++) {
    const y = lo + j * STEP,
      soft = s.bands.some((b) => y > b.y0 - 0.3 && y < b.y1 + 0.5) ? 1 : 0,
      sway = 0.9 * (noise(y * 0.31, 7) - 0.5),
      how = 0.35 + 0.9 * noise(y * 1.1, 2),
      foot = out ? smooth(1.5, 0.1, y) : 0,
      nearH = holes.filter((q) => Math.abs(y - q.y - 0.42) < 2.7);
    ringRow(NA, 5, y * 0.35, 1, r1);
    ringRow(NA, 11, y * 0.55, 2, r2);
    ringRow(NA, 3, y * 0.16, 3, r3);
    ringRow(NA, 26, y * 0.9, 4, r4);
    for (let i = 0; i < NA; i++) {
      const a = (i / NA) * TAU,
        w1 = r1[i],
        w2 = r2[i],
        w3 = r3[i],
        w4 = r4[i];
      // a potter's fingers climb the wall in one long spiral: scooped grooves with soft crests between, deep here, wiped flat there
      const t = (y + 0.5 * (w1 - 0.5) + 0.16 * (w2 - 0.5) + sway) / 1.02 + a / TAU,
        x = (t - Math.floor(t)) * 2 - 1,
        groove = x * x * (1.25 - 0.25 * x * x),
        deep = clamp(smooth(0.34, 0.72, w3 * 0.45 + w1 * 0.55) * 1.15 + soft * 0.25, 0, 1.2) * how;
      let v =
        0.105 * (groove - 0.42) * deep + 0.34 * (w3 - 0.5) + 0.16 * (w1 - 0.5) + 0.075 * (w2 - 0.5) + 0.03 * (w4 - 0.5);
      if (foot) {
        v += foot * 0.1 * noise(a * 3, 9);
      } // the foot spreads where it was pressed onto the wheel
      let hole = 0;
      for (const q of nearH) {
        const dx = wrap(a - q.a) * q.R;
        if (Math.abs(dx) > 2.7) continue;
        const dy = y - q.y - 0.42,
          d =
            Math.hypot(dx, dy * (dy > 0 ? 0.92 : 1.02)) /
            (0.98 + 0.12 * (noise(Math.atan2(dy, dx) * 1.1 + 9, q.u) - 0.5));
        if (d < 2.2) {
          v += 0.16 * Math.exp(-(((d - 1.12) / 0.2) ** 2));
          hole = Math.max(hole, smooth(1.02, 0.86, d));
        }
      }
      v = v * (1 - hole) - 1.7 * hole;
      h[j * NA + i] = v;
      px[(j * NA + i) * 4 + 3] = clamp(
        0.5 + (groove - 0.45) * 0.55 * deep + (w4 - 0.5) * 0.35 + (w2 - 0.5) * 0.2,
        0,
        1,
      );
    }
  }
  for (let j = 0; j < rows; j++) {
    const R = wallR(s, lo + j * STEP),
      da = (TAU / NA) * R;
    for (let i = 0; i < NA; i++) {
      const o = j * NA + i,
        up = Math.min(rows - 1, j + 1),
        dn = Math.max(0, j - 1);
      px[o * 4] = h[o];
      px[o * 4 + 1] = (h[j * NA + ((i + 1) % NA)] - h[j * NA + ((i + NA - 1) % NA)]) / (2 * da);
      px[o * 4 + 2] = (h[up * NA + i] - h[dn * NA + i]) / ((up - dn) * STEP);
    }
  }
  const rough = new DataTexture(px, NA, rows, RGBAFormat, FloatType);
  rough.minFilter = rough.magFilter = NearestFilter;
  rough.wrapS = RepeatWrapping;
  rough.needsUpdate = true;
  const y0 = lo,
    tall = s.profile[s.profile.length - 1][0] - lo + 0.6,
    m: WallMap = {
      shell: s,
      m0: lo,
      high: (rows - 1) * STEP,
      rows,
      h,
      rough,
      marks: null as any,
      state: null as any,
      y0,
      tall,
      bend: s.top ? s.top[0] - 10 : 1e6,
    };
  maps.set(s.id, m);
  byShell.set(s, m);
  m.state = stateMap(level, s, y0, tall);
  m.marks = marksMap(renderer, m);
  return m;
}

/** Where a shell has a hole to climb through. `mouth` is no hole: it is only the open top of the pot. */
export const holesOf = (level: Level, s: Shell) =>
  level.doors
    .filter((d) => d.id !== 'mouth')
    .flatMap((d) => [
      { id: d.id, ...d.a },
      { id: d.id, ...d.b },
    ])
    .filter((q) => q.shell === s.id);
/** R: 1 open, 0 deep in a corner. G: wet. B: dry. A: white slip (up to 0.5) with cobalt brushed over it (up to 1). */
function stateMap(level: Level, s: Shell, y0: number, tall: number): Texture {
  const N = 512,
    M = 512,
    px = new Uint8Array(N * M * 4),
    occ = new Float32Array(N * M).fill(1),
    dy = tall / M,
    out = s.id === 'out';
  const over = (u0: number, u1: number, f: (i: number, u: number) => void) => {
    const full = u1 - u0 > TAU - 1e-3,
      a = Math.floor((u0 / TAU) * N),
      n = full ? N : Math.ceil(((u1 - u0) / TAU) * N) + 1;
    for (let k = 0; k < n; k++) {
      const u = ((a + k) / N) * TAU;
      f((((s.side > 0 ? a + k : -a - k) % N) + N) % N, u);
    }
  };
  for (const l of s.ledges) {
    if (l.group === 'rim') continue;
    const p = l.path,
      u0 = p[0][0],
      u1 = p[p.length - 1][0],
      ringy = u1 - u0 > TAU - 1e-3,
      k = l.clay === 'dry' || l.group ? 0.6 : 1;
    let i = 1;
    over(u0 - 0.12, u1 + 0.12, (c, u) => {
      const x = clamp(u, u0, u1);
      if (x < p[i - 1][0]) i = 1;
      while (i < p.length - 1 && p[i][0] < x) i++;
      const top =
          p[i - 1][1] +
          (p[i][1] - p[i - 1][1]) * clamp((x - p[i - 1][0]) / Math.max(1e-6, p[i][0] - p[i - 1][0]), 0, 1),
        e = ringy ? 1 : smooth(-0.12, 0.1, Math.min(u - u0, u1 - u)) * k,
        big = clamp(l.depth / 1.1, 0.5, 1.5);
      for (let j = Math.max(0, Math.floor((top - 3.2 - y0) / dy)); j < Math.min(M, (top + 1 - y0) / dy); j++) {
        const y = y0 + (j + 0.5) * dy,
          under = top - 0.45 - y;
        const o =
          under > 0
            ? 1 - 0.6 * e * Math.exp((-under * 1.35) / big)
            : 1 - 0.42 * e * Math.exp(-Math.max(0, y - top) * 3.2);
        const q = j * N + c;
        occ[q] *= o;
      }
    });
  }
  for (const b of s.blocks)
    if ((b.look as string) !== 'none')
      over(b.u0 - 0.15, b.u1 + 0.15, (c, u) => {
        const e = smooth(-0.15, 0.05, Math.min(u - b.u0, b.u1 - u));
        for (let j = Math.max(0, Math.floor((b.y0 - 2 - y0) / dy)); j < Math.min(M, (b.y1 + 0.6 - y0) / dy); j++) {
          const y = y0 + j * dy;
          occ[j * N + c] *=
            1 - 0.5 * e * (y < b.y0 ? Math.exp((y - b.y0) * 1.6) : Math.exp(-Math.max(0, y - b.y1) * 4));
        }
      });
  for (const q of holesOf(level, s)) {
    const R = wallR(s, q.y);
    for (let j = Math.max(0, Math.floor((q.y - 1.4 - y0) / dy)); j < Math.min(M, (q.y + 2.4 - y0) / dy); j++)
      for (let i = 0; i < N; i++) {
        const dd = Math.hypot(wrap((i / N) * TAU - q.u * s.side) * R, y0 + j * dy - q.y - 0.42);
        if (dd < 1.3) occ[j * N + i] *= smooth(0.72, 1.12, dd) * 0.97 + 0.03;
      }
  }
  // cobalt: a stem wound up the handle's side by someone who had done it a thousand times, with leaves either side. [angle, height] from, along, longest, widest
  const stem = (y: number) => Math.PI / 2 + 0.17 * Math.sin(y * 0.62 + 0.8) + 0.05 * Math.sin(y * 1.7),
    leaves = Array.from({ length: 15 }, (_, k) => {
      const y = 1.9 + k * 0.86 + 0.25 * noise(k * 3.1, 1),
        sd = k % 2 ? 1 : -1,
        t = 0.55 + 0.45 * noise(k * 2.7, 4);
      return {
        y,
        a: stem(y),
        c: Math.cos(t) * sd,
        s: Math.sin(t),
        len: 1.15 + 0.75 * noise(k * 5.7, 2),
        w: 0.17 + 0.1 * noise(k * 1.9, 3),
        curl: 0.25 + 0.3 * noise(k * 7.1, 6),
      };
    });
  const lit = holesOf(level, s).map((q) => ({ a: q.u * s.side, y: q.y, R: wallR(s, q.y) }));
  const V = (f?: (u: number, i: number) => number) =>
      Float64Array.from({ length: N }, (_, i) => (f ? f(wrap((i / N) * TAU * s.side), i) : 0)),
    cs = V((u) => sideOf(u, -Math.PI / 2, 1.45) * 0.95),
    cd = V((u) => sideOf(u, Math.PI, 1.35)),
    ce = V((u) => sideOf(u, Math.PI / 2, 1.25) * 0.95),
    cq = V((u) => wrap(u - Math.PI / 2)),
    be = s.bands.map((b) => {
      const mid = (b.u0 + b.u1) / 2,
        half = (b.u1 - b.u0) / 2;
      return V((u) => (half > Math.PI - 0.01 ? 1 : smooth(half + 0.12, half - 0.05, Math.abs(wrap(u - mid)))));
    }),
    v1 = V(),
    v2 = V(),
    v4 = V(),
    vd = V(),
    vr = ringRow(N, 120, 0.5, 12, V()).map((v) => 0.2 + 3.2 * Math.pow(v, 7)),
    firm = out && s.clay === 'firm';
  for (let j = 0; j < M; j++) {
    const y = y0 + (j + 0.5) * dy,
      near = leaves.filter((l) => Math.abs(y - l.y) < 2.4),
      high = 1 - smooth(16.5, 14, y) + 0.4 * smooth(3, 0.5, y),
      sw = [noise(y * 0.8 + 3, 5), noise(y * 0.8 + 3, 13)];
    ringRow(N, 24, y * 0.5, 5, v1);
    if (firm) {
      ringRow(N, 7, y * 0.3, 6, v2);
      ringRow(N, 90, y * 0.12, 8, vd);
      ringRow(N, 12, y * 0.9, 9, v4);
    }
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU,
        o = j * N + i,
        n1 = v1[i],
        n2 = v2[i];
      let wet = s.clay === 'wet' ? 1 : 0,
        dry = s.clay === 'dry' ? 1 : 0,
        paint = 0;
      for (let k = 0; k < be.length; k++) {
        const b = s.bands[k],
          e = be[k][i];
        if (!e || y > b.y1 + 0.9 || y < b.y0 - 5) continue;
        const run = vr[i] + 0.6 * n1;
        wet = Math.max(wet, e * smooth(b.y0 - run, b.y0 - run + 0.35, y) * smooth(b.y1 + 0.9, b.y1 + 0.2, y));
      }
      if (firm) {
        const q0 = cq[i],
          drip = vd[i] * vd[i] - 0.25,
          n4 = v4[i];
        wet = Math.max(
          wet,
          0.92 * smooth(0.4, 0.66, cs[i] + (n1 - 0.5) * 0.3 + drip * 0.5 + (n2 - 0.5) * 0.35 + (n4 - 0.5) * 0.35),
        );
        dry =
          Math.max(dry, smooth(0.25, 0.85, cd[i] + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.55 + (n4 - 0.5) * 0.4)) *
          (1 - wet);
        const sweep = sw[q0 > 0 ? 1 : 0],
          hair = !ce[i] ? 0.5 : noise(y * 9, q0 * 1.3),
          eng = !ce[i]
            ? 0
            : smooth(0.36, 0.62, ce[i] + (sweep - 0.5) * 0.75 + (hair - 0.5) * 0.22 + (n1 - 0.5) * 0.25 - high) *
              (1 - wet) *
              0.9;
        let co = 0;
        if (eng > 0.05 && y < 15) {
          // how deep inside the nearest stroke, 0.5 at its edge
          const R = 4.9;
          let q = 1 - ((Math.abs(wrap(a - stem(y))) * R) / (0.09 + 0.05 * Math.sin(y * 2.2))) * 0.5;
          if (y < 1.5 || y > 14.6) q = 0;
          co = q;
          for (const l of near) {
            const dx = wrap(a - l.a) * R,
              dyy = y - l.y;
            if (Math.abs(dx) > 2.4 || Math.abs(dyy) > 2.4) continue;
            const t = (dx * l.c + dyy * l.s) / l.len,
              v = -dx * l.s * Math.sign(l.c) + dyy * Math.abs(l.c) - l.curl * t * t * l.len * 0.6;
            if (t < 0.06 || t > 1.1) continue;
            const ww =
              l.w * Math.pow(Math.min(1, (t - 0.06) * 3.2), 0.6) * Math.pow(Math.max(0, 1.08 - t), 0.55) + 0.012;
            co = Math.max(co, 1 - (Math.abs(v) / ww) * 0.5);
          }
          co = clamp(co, 0, 1);
        }
        paint = eng * 0.5 + co * 0.5 * eng;
      }
      // inside, this channel is lamplight instead: what falls in through the holes and lies on the sill and the wall round them
      if (s.side < 0)
        for (const d of lit) {
          const dx = wrap(a - d.a) * d.R,
            dyy = y - d.y - 0.35;
          if (Math.abs(dx) > 4.2 || Math.abs(dyy) > 4) continue;
          const low = dyy < 0 ? 0.62 : 1.05,
            q = Math.hypot(dx * (0.8 + 0.1 * n1), dyy * low);
          paint = Math.max(paint, q < 0.95 ? 1 : 0.86 * Math.exp(-(q - 0.95) * 1.15) * smooth(4, 2.4, q));
        }
      px[o * 4] = occ[o] * 255;
      px[o * 4 + 1] = clamp(wet, 0, 1) * 255;
      px[o * 4 + 2] = clamp(dry, 0, 1) * 255;
      px[o * 4 + 3] = clamp(paint, 0, 1) * 255;
    }
  }
  const t = new DataTexture(px, N, M, RGBAFormat, UnsignedByteType);
  t.wrapS = RepeatWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Read a picture we rendered ourselves: those lie top side down. */
export const film = (t: any, p: any) => texture(t, vec2(p.x, p.y.oneMinus()));
const enum K {
  thumb,
  drag,
  scrape,
  score,
  nail,
  slurry,
  crumb,
  wire,
  comb,
}
/** Every mark on this wall: where, how big, which way, how deep. */
function marksOn(m: WallMap): number[][] {
  const s = m.shell,
    r = rng(s.side > 0 ? 77 : 78),
    L: number[][] = [],
    out = s.side > 0,
    top = m.m0 + m.high;
  const put = (k: K, a: number, y: number, w: number, l: number, rot: number, deep: number, tone = 0, bend = 0) => {
    const R = wallR(s, y),
      q = [a, y, w, l, rot, k, deep, r(), 1 / R, tone, bend, Math.floor(r() * 8)];
    const A = ((a % TAU) + TAU) % TAU;
    q[0] = A;
    L.push(q);
    const e = (w + l) / R;
    if (A < e) L.push([A + TAU, ...q.slice(1)]);
    if (A > TAU - e) L.push([A - TAU, ...q.slice(1)]);
  };
  const any = () => r() * TAU,
    high = () => m.m0 + 0.3 + r() * (m.high - 0.8),
    n = m.high / 26;
  for (let i = 0; i < 46 * n; i++)
    put(
      K.scrape,
      any(),
      high(),
      0.35 + r() * 0.75,
      1.0 + r() * 2.4,
      Math.PI / 2 + (r() - 0.5) * 0.5,
      0.035 + r() * 0.03,
      0,
      (r() - 0.5) * 0.4,
    ); // rib, held flat, going round
  for (let i = 0; i < 26 * n; i++)
    put(
      K.slurry,
      any(),
      high(),
      0.4 + r() * 0.6,
      0.8 + r() * 1.5,
      r() < 0.6 ? Math.PI / 2 + (r() - 0.5) * 0.9 : (r() - 0.5) * 0.8,
      0.02 + r() * 0.018,
      0.7,
      (r() - 0.5) * 0.8,
    );
  for (let i = 0; i < 42 * n; i++) {
    const a = any(),
      y = high(),
      rot = r() * TAU,
      w = 0.17 + r() * 0.08,
      l = 0.7 + r() * 1.7,
      d = 0.05 + r() * 0.05,
      b = (r() - 0.5) * 0.9,
      k = r() < 0.5 ? 1 : r() < 0.6 ? 2 : 3;
    for (let f = 0; f < k; f++) {
      const off = f * w * 1.75,
        R = wallR(s, y);
      put(
        K.drag,
        a + (Math.cos(rot) * off) / R,
        y + Math.sin(rot) * off,
        w,
        l * (1 - 0.14 * Math.abs(f - 1)),
        rot,
        d * (0.75 + r() * 0.5),
        0,
        b,
      );
    }
  }
  for (let i = 0; i < 90 * n; i++) {
    const w = 0.19 + r() * 0.12;
    put(K.thumb, any(), high(), w, w * (1.2 + r() * 0.35), (r() - 0.5) * 2.4, 0.05 + r() * 0.055);
  }
  for (let i = 0; i < 9 * n; i++) {
    const a = any(),
      y = high(),
      R = wallR(s, y),
      k = 3 + Math.floor(r() * 4);
    for (let f = 0; f < k; f++)
      put(
        K.thumb,
        a + (f * 0.44 + r() * 0.1) / R,
        y + r() * 0.14,
        0.2 + r() * 0.04,
        0.27 + r() * 0.05,
        (r() - 0.5) * 0.5,
        0.06 + r() * 0.05,
      );
  } // a row of presses
  for (let i = 0; i < 12 * n; i++)
    put(K.score, any(), high(), 0.35 + r() * 0.3, 0.4 + r() * 0.5, r() * 3, 0.045 + r() * 0.03);
  for (let i = 0; i < 9 * n; i++)
    put(
      K.comb,
      any(),
      high(),
      0.22 + r() * 0.15,
      1.2 + r() * 2.2,
      Math.PI / 2 + (r() - 0.5) * 0.7,
      0.03 + r() * 0.02,
      0,
      (r() - 0.5) * 1.4,
    ); // a fork or a comb, dragged round
  for (let i = 0; i < 70 * n; i++)
    put(K.nail, any(), high(), 0.1 + r() * 0.05, 0.1 + r() * 0.05, r() * TAU, 0.05 + r() * 0.05);
  for (let i = 0; i < 150 * n; i++) {
    const q = 0.03 + 0.09 * r() ** 2;
    put(K.crumb, any(), high(), q, q * (1 + r() * 0.7), r() * 3, q * 0.5);
  }
  // ledges: fingers wiped each one into the wall above and below, and crumbs stayed in the corner
  for (const l of s.ledges) {
    if (l.group === 'rim' || (l.look && !['ring', 'handle'].includes(l.look))) continue;
    const p = l.path,
      u0 = p[0][0],
      u1 = p[p.length - 1][0];
    let i = 1;
    for (let u = u0; u < u1; u += (0.3 + r() * 0.5) / wallR(s, p[0][1])) {
      while (i < p.length - 1 && p[i][0] < u) i++;
      const y = p[i][1],
        a = u * s.side;
      if (y > top) continue;
      if (r() < 0.75)
        put(
          K.drag,
          a,
          y - 1.0 - r() * 0.45,
          0.15 + r() * 0.08,
          0.42 + r() * 0.4,
          (r() - 0.5) * 0.9,
          0.05 + r() * 0.045,
          0,
          (r() - 0.5) * 0.4,
        );
      if (r() < 0.4)
        put(
          K.drag,
          a,
          y + 0.42 + r() * 0.2,
          0.13 + r() * 0.07,
          0.3 + r() * 0.25,
          Math.PI + (r() - 0.5) * 1.2,
          0.03 + r() * 0.035,
        );
      if (r() < 0.6) {
        const q = 0.03 + r() * 0.05;
        put(K.crumb, a + (r() - 0.5) * 0.1, y + 0.16 + r() * 0.12, q, q * 1.3, r() * 3, q * 0.6);
      }
    }
  }
  if (out)
    for (let i = 0; i < 9; i++)
      put(K.wire, (i / 9) * TAU + r() * 0.3, 0.55 + r() * 0.2, 1.7 + r() * 0.5, 0.75, 0, 0.05); // the wire that cut the pot loose leaves shells at the foot
  return L;
}

function marksMap(renderer: WebGPURenderer, m: WallMap): Texture {
  const s = m.shell,
    out = s.side > 0,
    W = out ? 2048 : 1024,
    H = out ? 2048 : 1024,
    d = detail(),
    wv = weave(),
    pr = prints(),
    rt = (type: any, mip: boolean) => {
      const t = new RenderTarget(W, H, {
        type,
        format: RGBAFormat,
        depthBuffer: false,
        wrapS: RepeatWrapping,
        wrapT: ClampToEdgeWrapping,
        magFilter: LinearFilter,
        minFilter: mip ? LinearMipmapLinearFilter : LinearFilter,
        generateMipmaps: mip,
      });
      t.texture.anisotropy = mip ? 4 : 1;
      return t;
    };
  const A = rt(HalfFloatType, false),
    B = rt(UnsignedByteType, true),
    scene = new Scene(),
    cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1),
    p: any = uv(),
    R = 30 / TAU;
  // ---- the ground coat: fine lines from the turning wheel, broken up, and places wiped smooth
  const base = new NodeMaterial();
  base.depthTest = base.depthWrite = false;
  {
    const at = vec2(p.x.mul(30), p.y.mul(m.high)),
      lines: any = texture(wv, vec2(at.x.div(30).mul(2), at.y.mul(0.9))).w,
      fine: any = texture(wv, vec2(at.x.div(30).mul(3), at.y.mul(2.7).add(at.x.div(30)))).w,
      big: any = texture(wv, at.div(15)).w,
      mid: any = texture(d, at.div(10)),
      where = smoothstep(0.42, 0.66, texture(wv, at.div(vec2(10, 7))).w);
    base.fragmentNode = vec4(
      lines
        .sub(0.5)
        .mul(0.042)
        .mul(where)
        .add(fine.sub(0.5).mul(0.02).mul(where.mul(0.9).add(0.1)))
        .add(mid.z.sub(0.5).mul(0.05)),
      big.sub(0.5).mul(0.5),
      0,
      1,
    );
  }
  const ground = new Mesh(new PlaneGeometry(2, 2), base);
  ground.frustumCulled = false;
  scene.add(ground);
  // ---- marks, one little square each, added up
  const L = marksOn(m),
    g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = L.length;
  for (const [k, n] of [
    [0, 'mA'],
    [4, 'mB'],
    [8, 'mC'],
  ] as const)
    g.setAttribute(n, new InstancedBufferAttribute(Float32Array.from(L.flatMap((q) => q.slice(k, k + 4))), 4));
  const mm = new NodeMaterial();
  mm.transparent = true;
  mm.blending = AdditiveBlending;
  mm.premultipliedAlpha = true;
  mm.depthTest = mm.depthWrite = false;
  const mA: any = attribute('mA', 'vec4'),
    mB: any = attribute('mB', 'vec4'),
    mC: any = attribute('mC', 'vec4'),
    P: any = varying((positionGeometry as any).xy.mul(1.35)),
    vB = varying(mB),
    vC = varying(mC),
    vS = varying(mA.zw);
  mm.vertexNode = Fn(() => {
    const q = P.mul(mA.zw),
      c = mB.x.cos(),
      n = mB.x.sin(),
      x = q.x.mul(c).sub(q.y.mul(n)),
      y = q.x.mul(n).add(q.y.mul(c));
    return vec4(mA.x.add(x.mul(mC.x)).div(TAU).mul(2).sub(1), mA.y.add(y).sub(m.m0).div(m.high).mul(2).sub(1), 0, 1);
  })();
  mm.fragmentNode = Fn(() => {
    const q = P.toVar(),
      k = vB.y,
      D = vB.z,
      seed = vB.w,
      h = float(0).toVar(),
      tone = float(0).toVar(),
      smoothed = float(0).toVar(),
      is = (n: number) => abs(k.sub(n)).lessThan(0.5),
      size = vS,
      wob: any = texture(wv, q.mul(size).div(3).add(seed.mul(7)))
        .w.sub(0.5)
        .toVar(),
      grain: any = texture(d, q.mul(size).div(2.2).add(seed.mul(5))).toVar();
    If(is(K.thumb), () => {
      const r2 = q.x.mul(q.x).add(q.y.mul(q.y)).mul(wob.mul(0.7).add(1)),
        r = sqrt(r2),
        inside = tclamp(r2.oneMinus(), 0, 1),
        rim = exp(r.sub(1.08).div(0.15).pow(2).negate()).mul(q.y.mul(0.45).add(0.6));
      h.assign(inside.pow(1.4).mul(-1).add(rim.mul(0.42)).mul(D));
      const c = vC.w,
        st = tclamp(q, -1.05, 1.05),
        pv: any = texture(
          pr,
          vec2(
            fract(c.div(4)).mul(512).add(64).add(st.x.mul(56)),
            floor(c.div(4)).mul(256).add(128).add(st.y.mul(114)),
          ).div(512),
        ).z;
      h.addAssign(pv.sub(0.5).mul(inside).mul(0.02));
      smoothed.assign(inside);
      tone.assign(inside.mul(-0.12));
    })
      .ElseIf(is(K.drag), () => {
        const y = q.y,
          x = q.x
            .sub(vC.z.mul(y.mul(y).sub(0.4)))
            .add(wob.mul(0.35))
            .toVar(),
          end = smoothstep(1.0, 0.72, abs(y)),
          t = y.mul(0.5).add(0.5),
          w = tclamp(x.mul(x).oneMinus(), 0, 1),
          rims = exp(abs(x).sub(1.08).div(0.17).pow(2).negate());
        const streak: any = texture(wv, vec2(x.mul(0.31).add(seed), y.mul(size.y).mul(0.05))).w;
        h.assign(
          w
            .mul(w.add(1))
            .mul(-0.5)
            .mul(tmix(1, 0.45, t))
            .add(rims.mul(tmix(0.25, 0.5, t)))
            .mul(end),
        );
        h.addAssign(exp(x.mul(x).add(y.sub(0.9).div(0.13).pow(2)).negate()).mul(0.7));
        h.addAssign(streak.sub(0.5).mul(w).mul(end).mul(0.5));
        h.mulAssign(D);
        smoothed.assign(w.mul(end).mul(0.7));
      })
      .ElseIf(is(K.scrape), () => {
        const x = q.x.sub(vC.z.mul(q.y.mul(q.y))).toVar(),
          e = smoothstep(1.0, 0.94, abs(x).add(wob.mul(0.12))).mul(smoothstep(1.0, 0.7, abs(q.y).add(wob.mul(0.5)))),
          l1: any = texture(wv, vec2(x.mul(size.x).mul(0.8).add(seed), q.y.mul(size.y).mul(0.02))).w,
          chatter = sin(q.y.mul(size.y).mul(34).add(wob.mul(9))).mul(smoothstep(0.62, 0.8, fract(seed.mul(9.7))));
        h.assign(x.mul(0.5).sub(0.5).mul(1.1).add(l1.sub(0.5).mul(0.55)).add(chatter.mul(0.14)).mul(e).mul(D));
        h.addAssign(
          exp(x.add(1).div(0.07).pow(2).negate())
            .mul(smoothstep(1, 0.8, abs(q.y)))
            .mul(D)
            .mul(0.5),
        );
        smoothed.assign(e.mul(0.8));
        tone.assign(e.mul(0.1));
      })
      .ElseIf(is(K.score).or(is(K.comb)), () => {
        const f = select(is(K.score), 5.5, 7),
          jig = wob.mul(0.5),
          line = (x: any, ph: number) => {
            const t = x.mul(f).add(ph).add(seed.mul(9)),
              c = fract(t).sub(0.5).abs(),
              id = floor(t),
              long = fract(sin(id.mul(12.99).add(seed.mul(40))).mul(437.5));
            return smoothstep(0.17, 0.02, c)
              .mul(smoothstep(long.mul(0.5).add(0.5), long.mul(0.5).add(0.42), abs(q.y).max(abs(q.x))))
              .sub(smoothstep(0.3, 0.2, c).mul(0.25));
          };
        h.assign(line(q.x.sub(vC.z.mul(q.y.mul(q.y))).add(jig), 0).negate());
        If(is(K.score), () => {
          h.subAssign(line(q.y.mul(1.2).add(q.x.mul(0.5)).add(jig), 3.3));
        });
        h.mulAssign(D);
      })
      .ElseIf(is(K.nail), () => {
        const c = q.add(vec2(0.55, 0)),
          r = sqrt(c.x.mul(c.x).add(c.y.mul(c.y))),
          arc = r.sub(1),
          along = smoothstep(0.95, 0.4, abs(q.y));
        h.assign(
          select(
            arc.greaterThan(0),
            exp(arc.div(0.12).negate()).negate(),
            exp(arc.div(0.5))
              .mul(-0.75)
              .add(exp(arc.div(0.5)).mul(0)),
          )
            .mul(along)
            .mul(D),
        );
      })
      .ElseIf(is(K.slurry), () => {
        const x = q.x.sub(vC.z.mul(q.y.mul(q.y).sub(0.3))),
          l1: any = texture(wv, vec2(x.mul(size.x).mul(0.35).add(seed), q.y.mul(size.y).mul(0.045))).w,
          e = tclamp(
            float(1.02).sub(x.mul(x)).sub(q.y.mul(q.y).mul(0.8)).add(wob.mul(1.0)).add(l1.sub(0.5).mul(1.3)),
            0,
            1,
          ),
          c = smoothstep(0.02, 0.3, e);
        h.assign(c.mul(l1.mul(0.9).add(0.55)).mul(D));
        tone.assign(c.mul(vC.y));
        smoothed.assign(c.mul(0.5));
      })
      .ElseIf(is(K.crumb), () => {
        const r2 = q.x.mul(q.x).add(q.y.mul(q.y)).mul(grain.z.add(0.5));
        h.assign(tclamp(r2.oneMinus(), 0, 1).pow(0.6).mul(D));
        tone.assign(tclamp(r2.oneMinus(), 0, 1).mul(0.25));
      })
      .Else(() => {
        const c = q.sub(vec2(0, -1.5)),
          r = sqrt(c.x.mul(c.x).mul(0.8).add(c.y.mul(c.y))).add(wob.mul(0.2)),
          t = fract(r.mul(3.4)),
          e = smoothstep(1, 0.8, abs(q.x)).mul(smoothstep(1, 0.6, q.y));
        h.assign(t.mul(t).sub(0.4).mul(e).mul(D));
      });
    const far = max(abs(q.x), abs(q.y));
    h.mulAssign(smoothstep(1.35, 1.2, far));
    return vec4(h, tone, smoothed, 0);
  })();
  const stamps = new Mesh(g, mm);
  stamps.frustumCulled = false;
  stamps.renderOrder = 1;
  scene.add(stamps);
  const keep = renderer.getRenderTarget();
  renderer.setRenderTarget(A);
  renderer.render(scene, cam);
  // ---- slopes and hollows, with the big rings added from the rough map
  const f = new NodeMaterial();
  f.depthTest = f.depthWrite = false;
  f.fragmentNode = Fn(() => {
    const e = vec2(1 / W, 1 / H),
      at = (x: number, y: number) => film(A.texture, p.add(e.mul(vec2(x, y)))) as any,
      c = at(0, 0).toVar(),
      ux = float((30 / W) * 2),
      uy = float((m.high / H) * 2),
      sx = at(1, 0).x.sub(at(-1, 0).x).div(ux),
      sy = at(0, 1).x.sub(at(0, -1).x).div(uy);
    const wide = at(7, 0)
        .x.add(at(-7, 0).x)
        .add(at(0, 7).x)
        .add(at(0, -7).x)
        .add(at(5, 5).x)
        .add(at(-5, 5).x)
        .add(at(5, -5).x)
        .add(at(-5, -5).x)
        .div(8),
      tight = at(2, 0).x.add(at(-2, 0).x).add(at(0, 2).x).add(at(0, -2).x).div(4);
    const g = vec2(p.x.mul(NA), p.y.mul(m.rows - 1)),
      i = floor(g),
      t = g.sub(i),
      ld = (a: number, b: number) =>
        textureLoad(m.rough, ivec2(int(i.x).add(a).mod(NA), min(int(i.y).add(b), int(m.rows - 1)))) as any,
      r = tmix(tmix(ld(0, 0), ld(1, 0), t.x), tmix(ld(0, 1), ld(1, 1), t.x), t.y).toVar();
    const cav = c.x.sub(wide).mul(5.5).add(c.x.sub(tight).mul(5)).add(r.w.sub(0.5).mul(0.9)),
      dither = fract(sin(p.x.mul(W * 12.9898).add(p.y.mul(H * 78.233))).mul(43758.5))
        .sub(0.5)
        .div(255);
    const all = vec2(sx.mul(R / (30 / TAU)), sy).add(r.yz),
      len = all.length().max(1e-4),
      soft = all.mul(min(len, 1.25).div(len));
    return vec4(soft.div(2.5).add(0.5), cav.mul(0.5).add(0.5), c.y.mul(0.5).add(0.5)).add(dither);
  })();
  ground.material = f;
  stamps.visible = false;
  renderer.setRenderTarget(B);
  renderer.render(scene, cam);
  renderer.setRenderTarget(keep);
  A.dispose();
  base.dispose();
  mm.dispose();
  f.dispose();
  g.dispose();
  return B.texture;
}
