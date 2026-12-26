/**
 * The hide of the one with the eye: every layer of it. Made by code, until somebody paints it: see `painted` below and docs/creature-textures.md.
 *   hide({ size, rest, lit })          the stalk (rest: true, stuck to the tube's `rest`) and the lids: takes the place of parts.ts `flesh`
 *   hide({ part: 'body' })             the skin that body.ts makes (its attributes `flow`, `mask`, `more`)
 *   hide({ part: 'fin' })              the bellows on its back (uv: across, from the root to the edge)
 * The layers: colour (bands of clay, knuckles, belly, moss, dirt in the creases), height, the slopes of that height, roughness, a wet coat in the creases, worked-in shadow, light through whatever is thin.
 * Five looks into a texture for each point, no more (painted, the body has eight on top). Everything is stuck to the shape at rest, so nothing swims when it stretches.
 */
// @ts-nocheck
import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalNodeMaterial,
  RepeatWrapping,
  RGBAFormat,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { LIGHT } from '../../render/stage';
import { clamp } from '../../core/math';
import { dice } from '../sculpt';
import { painted, SIGHT, SIGHTS, SLOPE, STALK } from './maps';
const {
  abs,
  exp,
  atan,
  attribute,
  cameraViewMatrix,
  cross,
  dFdx,
  dFdy,
  dot,
  float,
  mix,
  normalGeometry,
  normalView,
  normalize,
  positionGeometry,
  positionView,
  pow,
  select,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;
const lin = (h) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};

/** The rolls of clay across it, by how far across the bands one is (0 the belly .. 1 the ridge of its back, and round again): the seams between them. No two as wide. */
const SEAMS = [0, 0.15, 0.27, 0.44, 0.6, 0.77, 0.88, 1];
/** Which clay lies where: 0 plum, a third oxblood, two thirds rust, 1 ochre. The ground is plum and oxblood; three long bands wander over it from the tail to the neck and the lip, a broad ochre one with rust running along both its sides, a rusty one below it and one above. */
const TONES = [
  [0, 0.1],
  [0.13, 0.32],
  [0.22, 0.1],
  [0.29, 0.34],
  [0.32, 0.6],
  [0.36, 0.6],
  [0.4, 0.3],
  [0.47, 0.06],
  [0.55, 0.36],
  [0.585, 0.62],
  [0.63, 0.68],
  [0.65, 0.92],
  [0.71, 0.93],
  [0.73, 0.66],
  [0.765, 0.58],
  [0.8, 0.3],
  [0.88, 0.08],
  [0.92, 0.34],
  [0.94, 0.58],
  [0.965, 0.4],
  [1, 0.1],
];
/** Where one clay begins and the last one ends: over these numbers it is rust, and ochre. There a line is pressed in. */
export const RUST = 0.47,
  OCHRE = 0.79;
export const toneAt = (band: number): number => {
  const t = band - Math.floor(band);
  let i = 1;
  while (i < TONES.length - 1 && t > TONES[i][0]) i++;
  const [a, b] = [TONES[i - 1], TONES[i]];
  return a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
};
/** Everything it is made of. The first four are the clays of the bands. */
export const CLAY = {
  plum: '#6a3b3d',
  ox: '#7f4642',
  rust: '#935034',
  ochre: '#a3683a',
  rose: '#854b45',
  belly: '#9d7a4b',
  moss: '#5c4a28',
  maw: '#5e1a1c',
  coral: '#b56e62',
  lip: '#8b4a41',
  lid: '#6a3a3f',
  dirt: '#241010',
  fin: '#a54f34',
  finEdge: '#cb7f5c',
  finRoot: '#6b3230',
};
/** 0 in a seam, 1 in the middle of a roll. body.ts swells the clay by it. */
export function creaseAt(band: number): number {
  const t = band - Math.floor(band);
  let i = 0;
  while (i < SEAMS.length - 2 && t >= SEAMS[i + 1]) i++;
  const k = (t - SEAMS[i]) / (SEAMS[i + 1] - SEAMS[i]);
  return Math.sin(Math.PI * clamp(k, 0, 1)) ** 0.9;
}

const ready = (t, name) => {
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.name = name;
  t.needsUpdate = true;
  return t;
};
/** Smooth noise that comes round again after `n` bumps: a tile. */
function tiled(seed: number) {
  const v = new Float32Array(4096);
  let s = seed * 7919 + 13;
  for (let i = 0; i < v.length; i++) v[i] = ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296) * 2 - 1;
  const e = (t) => t * t * (3 - 2 * t);
  /** x, y: 0..1 over the tile; m bumps across, n up */
  return (x, y, m, n = m) => {
    const X = Math.floor(x * m),
      Y = Math.floor(y * n),
      a = e(x * m - X),
      b = e(y * n - Y),
      q = (i, j) => v[(((j % n) + n) % n) * 64 + (((i % m) + m) % m)];
    return (q(X, Y) * (1 - a) + q(X + 1, Y) * a) * (1 - b) + (q(X, Y + 1) * (1 - a) + q(X + 1, Y + 1) * a) * b;
  };
}
const SIZE = 512;
/** A tile out of a height and a second number: [slope across, slope up, height, second]. Slopes in units of `STEEP`. */
const STEEP = 12;
function tile(name, fn) {
  const h = new Float32Array(SIZE * SIZE),
    px = new Uint8Array(SIZE * SIZE * 4),
    o = [0, 0];
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      fn(i / SIZE, j / SIZE, o);
      h[j * SIZE + i] = o[0];
      px[(j * SIZE + i) * 4 + 3] = clamp(o[1], 0, 1) * 255;
    }
  const w = SIZE - 1;
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const dx = (h[j * SIZE + ((i + 1) & w)] - h[j * SIZE + ((i - 1) & w)]) * SIZE * 0.5,
        dy = (h[((j + 1) & w) * SIZE + i] - h[((j - 1) & w) * SIZE + i]) * SIZE * 0.5,
        k = (j * SIZE + i) * 4;
      px[k] = clamp(127.5 + (dx / STEEP) * 127.5, 0, 255);
      px[k + 1] = clamp(127.5 + (dy / STEEP) * 127.5, 0, 255);
      px[k + 2] = clamp(127.5 + h[j * SIZE + i] * 127.5, 0, 255);
    }
  return ready(new DataTexture(px, SIZE, SIZE, RGBAFormat), name);
}
let made = null;
/** The three pictures that all of it is made of. A quarter of a second, once. */
function pictures() {
  if (made) return made;
  const n1 = tiled(1),
    n2 = tiled(2),
    n3 = tiled(3);
  // clay from close by. Pores are pressed in one by one, round, of all sizes; crumbs and beads of water sit on it. Second: how clean it is (0 in a pore)
  const dots = new Float32Array(SIZE * SIZE),
    holes = new Float32Array(SIZE * SIZE),
    d = dice(41),
    press = (into, r, deep, shape) => {
      const cx = d() * SIZE,
        cy = d() * SIZE,
        long = 1 + 0.35 * d(),
        turn = d() * 3.14,
        c = Math.cos(turn),
        s = Math.sin(turn),
        n = Math.ceil(r * 1.6);
      for (let j = -n; j <= n; j++)
        for (let i = -n; i <= n; i++) {
          const u = (i * c + j * s) / long,
            v = (j * c - i * s) * long,
            q = Math.sqrt(u * u + v * v) / r;
          if (q >= 1) continue;
          const k = ((Math.floor(cy) + j) & (SIZE - 1)) * SIZE + ((Math.floor(cx) + i) & (SIZE - 1));
          into[k] = Math.max(into[k], deep * shape(q));
        }
    };
  const bowl = (q) => 1 - q * q * (3 - 2 * q),
    bead = (q) => Math.sqrt(1 - q * q);
  for (let i = 0; i < 950; i++) press(holes, 1.7 + 2.2 * d() ** 2, 0.35 + 0.3 * d(), bowl);
  for (let i = 0; i < 130; i++) press(holes, 4 + 4.5 * d() ** 2, 0.55 + 0.45 * d(), bowl);
  for (let i = 0; i < 620; i++) press(dots, 1.7 + 2 * d() ** 2, 0.45 + 0.3 * d(), bead);
  for (let i = 0; i < 70; i++) press(dots, 3.5 + 3 * d(), 0.8, bead);
  const grain = tile('beast grain', (x, y, o) => {
    const k = Math.floor(y * SIZE) * SIZE + Math.floor(x * SIZE),
      a = n1(x, y, 4),
      b = n2(x, y, 9),
      lump = 0.26 * a + 0.17 * b + 0.1 * n1(x, y, 21) + 0.055 * n2(x, y, 45) + 0.03 * n3(x, y, 62),
      // prints: whorls, only where a finger has been
      px = x + 0.06 * n3(x, y, 3) + 0.02 * n1(x, y, 7),
      py = y + 0.06 * n2(x, y, 3) + 0.02 * n3(x, y, 7),
      whorl = Math.sin((4 * Math.sin(px * 6.2832) * Math.cos(py * 6.2832) + 6 * n3(x, y, 2) + 2 * n1(x, y, 5)) * 7),
      been = clamp(n2(x + 0.3, y, 5) * 2.2 - 0.25, 0, 1);
    o[0] = lump + 0.03 * whorl * been - 0.17 * holes[k] + 0.13 * dots[k];
    // (over a half: a bead)
    o[1] = holes[k] > 0.02 ? 0.5 - 0.5 * holes[k] : 0.5 + 0.5 * dots[k];
  });
  // clay that has been pulled: long wrinkles along the bands, and short fine ones across. x: across the bands, y: along. Second: 0 in the bottom of a wrinkle
  const pulled = tile('beast wrinkles', (x, y, o) => {
    const q = x + 0.04 * n1(x, y, 5, 6) + 0.014 * n2(x, y, 9, 14),
      e = y + 0.03 * n3(x, y, 6, 5) + 0.012 * n1(x, y, 15, 9),
      line = (n, seed, m) => 1 - Math.abs(seed(q, y, n, m)),
      a = line(11, n1, 3) ** 7,
      b = line(23, n2, 7) ** 5,
      c = line(47, n3, 12) ** 3,
      over = (1 - Math.abs(n3(x, e, 9, 26))) ** 7,
      over2 = (1 - Math.abs(n2(x, e, 16, 44))) ** 4,
      fade = clamp(0.5 + 0.8 * n3(x, y, 4, 5), 0, 1),
      fade2 = clamp(0.35 + 1.1 * n1(x, y, 3, 6), 0, 1);
    o[0] =
      0.25 * n2(q, y, 7, 3) -
      0.3 * a * fade -
      0.14 * b * (0.4 + 0.6 * fade2) -
      0.05 * c -
      0.13 * over * fade2 -
      0.05 * over2 * (1 - fade);
    o[1] = 1 - clamp(0.95 * a * fade + 0.45 * b * fade2 + 0.2 * c + 0.4 * over * fade2, 0, 1);
  });
  // the bands: which clay (red), and 0 in a seam (alpha)
  const W = 1024,
    px = new Uint8Array(W * 4);
  for (let i = 0; i < W; i++) px.set([toneAt(i / W) * 255, 0, 0, creaseAt(i / W) * 255], i * 4);
  return (made = { grain, pulled, bands: ready(new DataTexture(px, W, 1, RGBAFormat), 'beast bands') });
}

/** A part's painted pictures, looked up at this point, or null: the two of them blended out of whatever sights see it, how much they count here, and the slope of the painted height as an arrow in the shape's own room. */
function paintOf(part, p, n, maw) {
  const T = painted(part);
  if (!T) return null;
  let first, second, slope, much;
  const lean = (q) => q.xy.sub(0.5).mul(2 * SLOPE);
  if (part === 'body') {
    const sees = attribute('seen', 'vec4'),
      facing = [abs(n.z), n.y.max(0), n.x.max(0), n.x.negate().max(0)],
      by = [sees.x, sees.y, sees.z, sees.w].map((s, i) => pow(facing[i], float(4)).mul(s).toVar());
    much = by[0].add(by[1]).add(by[2]).add(by[3]).toVar();
    const o = p.sub(vec3(SIGHT.x, SIGHT.y, 0));
    first = second = vec4(0);
    slope = vec3(0);
    SIGHTS.forEach((S, i) => {
      const k = by[i].div(much.max(0.0001)),
        right = vec3(...S.right),
        up = vec3(...S.up),
        at = vec2(dot(o, right).div(SIGHT.wide).add(0.5), float(0.5).sub(dot(o, up).div(SIGHT.wide)))
          .add(vec2(...S.at))
          .mul(0.5),
        b = texture(T.second, at).toVar(),
        s = lean(b);
      first = first.add(texture(T.first, at).mul(k));
      second = second.add(b.mul(k));
      slope = slope.add(right.mul(s.x).add(up.mul(s.y)).mul(k));
    });
    // where nobody looks, and in its mouth, it stays as the code has it
    much = smoothstep(0.02, 0.12, much).mul(float(1).sub(maw));
  } else {
    // a fin: across, and up from the root. The stalk: round, and up from the shoulders. Their slopes are left to the picture's own directions
    const round = atan(p.y, p.z.add(0.0001)),
      at = part === 'fin' ? vec2(uv().x, float(1).sub(uv().y)) : vec2(round.mul(0.15915), float(1).sub(p.x.div(STALK)));
    first = texture(T.first, at);
    second = texture(T.second, at);
    const s = lean(second);
    slope =
      part === 'fin'
        ? vec3(0, s.y.mul(-0.7), s.x)
        : vec3(s.y, 0, 0).add(normalize(vec3(0, p.z, p.y.negate())).mul(s.x));
    much = float(1);
  }
  return { first: first.toVar(), second: second.toVar(), slope, amount: much.mul(T.on).toVar(), has: T.has };
}

export interface HideLook {
  /** how large its grain is: 1.7 as it was made */ size?: number;
  /** stuck to the shape before it was stretched: the geometry's `rest` (x along the stalk, y and z round it) */ rest?: boolean;
  /** a place's own light, added to its glow (parts.ts, eyeball) */ lit?: any;
  part?: 'body' | 'fin' | 'stalk' | 'lid';
}
/** Which way the sun is, for the light that comes through. */
const sun = uniform(new Vector3(0, 1, 0)).onRenderUpdate(() => LIGHT.key.dir),
  sunny = uniform(new Color()).onRenderUpdate((_, u) => u.value.copy(LIGHT.key.color).multiplyScalar(LIGHT.key.power));

/** Procedural lived-in wear on the creature (B-10): every layer can be turned down to 0. */
export const WEAR = {
  dust: uniform(0.75), // red-land dust on whatever faces up
  mud: uniform(0.8), // dried red-earth mud on feet and jaw
  scratch: uniform(0.7), // sparse parallel drag scratches
  rub: uniform(0.7), // rubbed-smooth sheen on knuckles, belly, and ridges
};

export function hide({ size = 1.7, rest = false, lit = null, part = rest ? 'stalk' : 'lid' }: HideLook = {}) {
  const T = pictures(),
    m = new MeshPhysicalNodeMaterial(),
    isBody = part === 'body',
    isFin = part === 'fin',
    isStalk = part === 'stalk',
    p = isStalk ? varying(attribute('rest', 'vec3')) : positionGeometry,
    n = isStalk ? normalize(attribute('restN', 'vec3')) : normalGeometry,
    /** 0 on the stalk, 1 on the lids, which are one skin with it */ lid = isStalk
      ? varying(attribute('lid', 'float'))
      : float(0),
    more = isBody ? attribute('more', 'vec4') : vec4(1, 0, 0, 0),
    mask = isBody ? attribute('mask', 'vec4') : vec4(0);
  // ---- the grain, from three sides: [slope as an arrow in the shape's own room, height, pores]
  const w0 = pow(abs(n), vec3(4)).toVar(),
    w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar();
  const g = p.mul((isStalk ? 1.45 : 1.9) / size),
    side = texture(T.grain, g.xy).toVar(),
    front = texture(T.grain, g.zy).toVar(),
    top = texture(T.grain, g.xz).toVar(),
    s = (q) => q.xy.sub(0.5).mul(2 * STEEP),
    sSide = s(side).mul(w.z),
    sFront = s(front).mul(w.x),
    sTop = s(top).mul(w.y),
    slope = vec3(sSide.x.add(sTop.x), sSide.y.add(sFront.y), sFront.x.add(sTop.y)).toVar(),
    fine = side.ba.mul(w.z).add(front.ba.mul(w.x)).add(top.ba.mul(w.y)).toVar();
  // ---- where it lies in the bands
  let flow,
    strata,
    /** where in the bands its colour is from */ hue = null,
    /** how far the colours go by the bands */ banded = float(0),
    /** and where they do not: soft patches, -1..1 */ patch = float(0);
  if (isBody) {
    const f = attribute('flow', 'vec4');
    flow = f.xy;
    strata = f.z;
    banded = f.w;
    hue = attribute('hue', 'float');
    // arms: patches that follow the rolls. By where the point is, not by the bands: those jump in the fold at the shoulder
    const at = positionGeometry,
      roll = at.x.mul(0.62).sub(at.y.mul(0.4)).add(at.z.abs().mul(0.45));
    // whole rings round the arm, wider and thinner, never blots
    patch = sin(
      roll
        .mul(8.2)
        .add(sin(at.y.mul(3.1).add(at.x)).mul(0.5))
        .add(1.2),
    ).add(sin(at.y.mul(1.7).add(at.x.mul(2.3)).sub(at.z).add(1.1)).mul(0.22));
  } else if (part === 'stalk') {
    // rings, a little askew. The place where the ring closes is on the far side
    const a = atan(p.y, p.z.add(0.0001));
    flow = vec2(
      mix(sin(a.add(0.5)).mul(0.42), p.x.mul(0.46), smoothstep(0.5, 1.5, p.x))
        .add(sin(a.add(p.x.mul(0.7))).mul(0.07))
        .add(sin(a.mul(2).sub(p.x.mul(1.6))).mul(0.045)),
      a.mul(0.6366),
    );
    // at the root the streaks come up out of the forehead; further on they lean over, until they lie round it
    const up = sin(
        a
          .mul(2)
          .add(sin(p.x.mul(2.2)).mul(0.5))
          .sub(0.9),
      ),
      over = sin(
        p.x
          .mul(3.9)
          .add(sin(a.add(p.x.mul(0.4))).mul(1.5))
          .add(0.6),
      ).add(sin(a.add(p.x)).mul(0.3));
    patch = mix(up, over, smoothstep(0.9, 1.7, p.x));
    // on the lids all of it fades out into one dusty clay, and only fine wrinkles go round
    strata = float(1).sub(smoothstep(0.0, 0.4, lid));
  } else if (isFin) {
    flow = vec2(uv().x.mul(1.6), uv().y.mul(0.45));
    strata = float(0);
  } else {
    // a lid: wrinkles that run round it as its edge does
    flow = vec2(p.y.mul(0.9).add(sin(p.x.mul(2)).mul(0.05)), p.x.add(p.z.mul(0.3)).mul(0.5));
    strata = float(0);
  }
  flow = flow.toVar();
  const many = isFin ? 1 : 1.55,
    pull = texture(T.pulled, flow.mul(vec2(many, 0.8))).toVar(),
    soft = isBody ? float(1).sub(mask.x.max(mask.w).max(more.z)) : float(1), // knuckles are smooth, but for the pores
    band = texture(T.bands, vec2(flow.x.add(fine.x.sub(0.5).mul(0.045)).add(pull.b.sub(0.5).mul(0.03)), 0.5)).toVar(),
    clayAt = hue
      ? texture(T.bands, vec2(hue.add(fine.x.sub(0.5).mul(0.07)).add(pull.b.sub(0.5).mul(0.05)), 0.5)).r
      : band.r;

  // ---- colour. Four clays, one worked into the next
  const mottle = fine.x.sub(0.5).mul(0.5).add(pull.b.sub(0.5).mul(0.35)),
    clays = (t) => {
      let q = mix(lin(CLAY.plum), lin(CLAY.ox), smoothstep(0.08, 0.36, t));
      q = mix(q, lin(CLAY.rust), smoothstep(RUST - 0.035, RUST + 0.035, t));
      return mix(q, lin(CLAY.ochre), smoothstep(OCHRE - 0.04, OCHRE + 0.04, t));
    };
  // tide marks: large and soft, so that no stretch of it is one colour
  const tide = sin(p.x.mul(2.1).add(p.y.mul(1.3))).mul(sin(p.y.mul(2.7).sub(p.z.mul(1.9)).add(1))),
    own0 = float(0.22)
      .add(tide.mul(0.1))
      .add(smoothstep(0.2, 0.95, patch).mul(isStalk ? smoothstep(2.6, 3.6, p.x).oneMinus().mul(0.7) : 0.7)),
    tone = mix(own0, clayAt.add(tide.mul(0.07)), banded)
      .add(fine.x.sub(0.5).mul(0.12))
      .add(pull.b.sub(0.5).mul(0.42))
      .toVar(),
    /** the pressed line where one clay meets the next */ line = exp(pow(tone.sub(RUST).div(0.05), 2).negate())
      .add(exp(pow(tone.sub(OCHRE).div(0.045), 2).negate()))
      .mul(isFin || part === 'lid' ? 0 : 1);
  let c,
    moss = float(0),
    crumbs = null;
  if (isFin) {
    const rib = sin(uv().x.mul(Math.PI * 16))
      .mul(0.5)
      .add(0.5);
    c = mix(lin(CLAY.finRoot), lin(CLAY.fin), smoothstep(0.0, 0.6, uv().y.add(mottle.mul(0.3))));
    c = mix(c.mul(mix(float(0.55), float(1.12), rib)), lin(CLAY.finEdge), smoothstep(0.82, 0.97, uv().y).mul(0.85));
  } else if (part === 'lid') c = lin(CLAY.lid);
  else c = clays(tone);
  c = c.mul(line.mul(-0.3).add(1));
  if (isStalk) c = mix(lin(CLAY.lid), c, strata);
  if (isBody) {
    const f = fine.x.sub(0.5);
    c = mix(c, lin(CLAY.lip), more.y.mul(0.7));
    c = mix(c, lin(CLAY.rose), smoothstep(0.3, 0.75, mask.x.add(f.mul(0.8))));
    c = mix(c, lin(CLAY.belly).mul(mottle.mul(0.9).add(1)), smoothstep(0.3, 0.7, mask.y.add(f.mul(0.9))));
    c = mix(c, lin(CLAY.coral), more.z);
    c = mix(c, lin(CLAY.maw), mask.w);
    // moss is crumbs: the same grain, much smaller
    crumbs = texture(
      T.grain,
      select(w.z.add(f.mul(0.9)).greaterThan(0.45), g.xy, select(w.y.sub(f.mul(0.9)).greaterThan(w.x), g.xz, g.zy)).mul(
        2.3,
      ),
    ).toVar();
    moss = smoothstep(0.42, 0.55, mask.z.add(f.mul(1.3)).add(crumbs.b.sub(0.5).mul(0.6))).toVar();
    c = mix(c, mix(lin(CLAY.moss).mul(0.3), lin('#87754a'), smoothstep(0.3, 0.72, crumbs.b)), moss);
  }
  // where the bands are crowded together the wrinkles would turn into hair: there they fade
  const P = varying(p),
    Px = dFdx(P),
    Py = dFdy(P),
    fx = dFdx(flow),
    fy = dFdy(flow),
    crowd = dot(fx, fx)
      .add(dot(fy, fy))
      .div(dot(Px, Px).add(dot(Py, Py)).max(1e-9)),
    loose = float(1.6).div(crowd.max(1.6)).toVar();
  const tint = fine.x.sub(0.5).mul(0.9).add(pull.b.sub(0.5).mul(0.7).mul(soft).mul(loose)).add(1),
    crease = mix(float(1), pull.a, soft.mul(loose).mul(isStalk ? mix(float(0.45), float(0.22), lid) : 0.62))
      .mul(mix(float(isStalk ? 0.6 : 0.4), float(1), fine.y.mul(2).min(1)))
      .toVar(),
    seam = mix(float(1), smoothstep(0.0, 0.5, band.a), (isStalk ? strata.mul(0.35) : strata).mul(loose)).toVar(),
    shade = isBody
      ? more.x.mul(float(1).sub(mask.w.mul(0.45)))
      : isFin
        ? mix(float(0.45), float(1), smoothstep(0.0, 0.55, uv().y))
        : float(1);
  c = c.mul(tint.clamp(0.45, 1.6));
  c = mix(lin(CLAY.dirt), c, crease.mul(mix(float(0.35), float(1), seam)).clamp(0, 1));
  c = c.mul(mix(float(0.35), float(1.18), shade)).toVar();

  // ---- whatever has been painted goes over that, layer by layer (maps.ts)
  const paint = paintOf(part, p, n, isBody && mask.w);
  let slopeP = null,
    byPaint = float(0);
  if (paint) {
    const { amount, first, second, has } = paint;
    slopeP = has.height ? paint.slope : null;
    if (has.height) byPaint = amount;
    // what is cut in is darker, as in the clay
    const cut = has.height ? smoothstep(0.05, 0.42, first.a).mul(0.45).add(0.55) : crease;
    c = mix(
      c,
      first.rgb
        .mul(first.rgb)
        .mul(cut)
        .mul(mix(float(0.3), float(1), shade)),
      amount,
    ).toVar();
  }

  // ---- the slopes of all the heights together, laid on the skin as it is now
  const deepGrain = (0.02 * size) / 1.7,
    deepPull = isFin ? 0.03 : 0.026,
    dx = dFdx(positionView),
    dy = dFdy(positionView),
    sp = pull.xy
      .sub(0.5)
      .mul(2 * STEEP * deepPull)
      .mul(vec2(many, 0.8))
      .mul(soft)
      .mul(loose)
      .mul(float(1).sub(byPaint)),
    grown = moss.mul(1.6).add(1),
    sg = slope
      .mul(deepGrain * (1.9 / size))
      .mul(grown)
      .mul(float(1).sub(lid.mul(0.45)))
      .mul(float(1).sub(byPaint.mul(0.5)))
      .add(slopeP ?? 0)
      .add(crumbs ? vec3(s(crumbs).mul(moss).mul(0.07), 0) : 0),
    /** where the clay is pushed together hard (a folded elbow) its grain would stand up like needles */ calm = isBody
      ? float(1.5)
          .div(
            dot(Px, Px)
              .add(dot(Py, Py))
              .div(dot(dx, dx).add(dot(dy, dy)).max(1e-9))
              .sqrt()
              .max(1.5),
          )
          .pow(2)
      : float(1),
    hx = dot(sg, Px).add(dot(sp, fx)).mul(calm),
    hy = dot(sg, Py).add(dot(sp, fy)).mul(calm),
    r1 = cross(dy, normalView),
    r2 = cross(normalView, dx),
    det = dot(dx, r1),
    N = normalize(normalView.mul(abs(det)).sub(r1.mul(hx).add(r2.mul(hy)).mul(det.sign()))).toVar();

  // ---- lived-in wear from the red land (B-10): dust on upward faces, mud on feet & jaw, sparse drag scratches, rubbed knuckles/belly/ridges
  const drySkin = (isBody ? float(1).sub(mask.w) : float(1)).mul(float(1).sub(moss)).toVar(),
    upDust = smoothstep(0.34, 0.92, n.y)
      .mul(fine.x.mul(0.55).add(0.45))
      .mul(tide.mul(0.28).add(0.76))
      .mul(WEAR.dust)
      .mul(drySkin)
      .mul(isStalk ? 0.25 : 0.44)
      .toVar(),
    feetMud = isBody
      ? smoothstep(0.65, -0.35, p.y)
          .add(more.y.mul(smoothstep(0.42, -0.25, n.y)).mul(0.85))
          .clamp(0, 1)
          .mul(smoothstep(0.22, 0.78, fine.x.mul(0.65).add(pull.b.mul(0.5))))
          .mul(WEAR.mud)
          .mul(drySkin)
          .mul(0.62)
          .toVar()
      : float(0),
    scCoord = p.x.mul(0.76).add(p.y.mul(0.48)).add(p.z.mul(0.32)),
    scAlong = p.y.mul(0.76).sub(p.x.mul(0.48)),
    scBand = smoothstep(0.58, 0.92, sin(scAlong.mul(1.8).add(sin(p.z.mul(2.0)))).mul(sin(p.z.mul(1.4).add(0.7)))),
    scLine = pow(
      abs(sin(scCoord.mul(22).add(fine.x.mul(1.5))))
        .oneMinus()
        .clamp(0, 1),
      float(14),
    ),
    scratched = (isBody ? scLine.mul(scBand) : float(0)).mul(WEAR.scratch).mul(drySkin).toVar(),
    rubbed = (
      isBody
        ? mask.x
            .mul(0.85)
            .add(mask.y.mul(0.7))
            .add(smoothstep(0.55, 0.95, fine.x).mul(0.28))
        : float(0)
    )
      .clamp(0, 1)
      .mul(WEAR.rub)
      .mul(drySkin)
      .mul(float(1).sub(upDust.mul(1.4)).clamp(0, 1))
      .mul(float(1).sub(feetMud.mul(1.5)).clamp(0, 1))
      .toVar();

  c = mix(c, lin('#b67855'), upDust);
  c = mix(c, lin('#4d2219').mul(mix(float(0.65), float(1.05), crease)), feetMud);
  c = mix(c, c.mul(1.12).add(vec3(0.015, 0.012, 0.01)), scratched.mul(0.18));

  const scSlope = r1
      .mul(dFdx(scratched))
      .add(r2.mul(dFdy(scratched)))
      .mul(det.sign())
      .div(abs(det).max(1e-9))
      .mul(0.08),
    Nwear = normalize(N.sub(scSlope)).toVar();

  // ---- how it shines: dry clay, but wet in the creases and on the lips, and little sparks of water on the ridges
  const beads = smoothstep(0.62, 0.8, fine.y).toVar();
  let wet = beads
    .add(float(1).sub(seam).mul(0.35))
    .add(smoothstep(0.6, 0.68, fine.x.mul(0.6).add(pull.b.mul(0.4))).mul(0.5))
    .add(isBody ? more.y.mul(0.3).add(mask.w.mul(0.5)) : float(0))
    .add(isStalk ? lid.mul(0.2) : float(0))
    .add(rubbed.mul(0.14))
    .mul(float(1).sub(moss))
    .mul(float(1).sub(upDust.mul(1.3)).clamp(0, 1))
    .mul(float(1).sub(feetMud.mul(1.2)).clamp(0, 1))
    .clamp(0, 1)
    .toVar();
  let rough = float(0.78)
    .sub(fine.x.sub(0.5).mul(0.35))
    .add(moss.mul(0.25))
    .add(upDust.mul(0.26))
    .add(feetMud.mul(0.28))
    .add(scratched.mul(0.22))
    .sub(rubbed.mul(0.16))
    .sub(isBody ? mask.w.mul(0.1) : 0)
    .clamp(0.2, 1);
  if (paint?.has.rough) rough = mix(rough, paint.second.b, paint.amount);
  if (paint?.has.last && !isFin) wet = mix(wet, paint.second.a, paint.amount);
  m.colorNode = c;
  m.normalNode = Nwear;
  m.roughnessNode = rough;
  m.clearcoatNode = wet
    .mul(0.85)
    .add(isStalk ? lid.mul(0.35).add(0.2) : 0.15)
    .mul(isBody ? shade.mul(shade) : shade);
  m.clearcoatNormalNode = Nwear;
  m.clearcoatRoughness = 0.17;

  // ---- light through what is thin: seen from the shaded side it glows, most of all where it is thinnest
  let glow = null;
  if (isFin || isBody) {
    const L = normalize(cameraViewMatrix.mul(vec4(sun, 0)).xyz),
      ownThin = smoothstep(0.1, 1.0, uv().y).mul(pull.a.mul(0.6).add(0.4)),
      behind = dot(N, L).negate().mul(0.7).add(0.35).clamp(0, 1),
      thin = isFin
        ? paint?.has.last
          ? mix(ownThin, paint.second.a, paint.amount)
          : ownThin
        : more.z.mul(0.25).add(more.y.mul(0.06));
    glow = sunny
      .mul(lin(isFin ? '#e8542a' : '#c2402c'))
      .mul(behind)
      .mul(thin)
      .mul(shade)
      .mul(isFin ? 0.1 : 0.1);
  }
  if (!lit) {
    // low sun from behind draws a warm line round all of it
    const L = normalize(cameraViewMatrix.mul(vec4(sun, 0)).xyz),
      edge = pow(float(1).sub(abs(normalView.z)).clamp(0, 1), float(2.5))
        .mul(dot(N, L).mul(0.75).add(0.25).clamp(0, 1))
        .mul(shade)
        .mul(calm);
    const rim = sunny.mul(lin('#ff9468')).mul(edge).mul(0.34);
    glow = glow ? glow.add(rim) : rim;
  }
  if (lit) {
    const place = lit.sunOn(c, N, 0.35);
    glow = glow ? glow.add(place) : place;
  }
  if (glow) m.emissiveNode = glow;
  return m;
}

/** Its tongue: smooth, wet, with the pores of the same clay. Needs `ao`. */
export function wetRose() {
  const m = new MeshPhysicalNodeMaterial(),
    ao = attribute('ao', 'float'),
    t = texture(pictures().grain, uv());
  m.colorNode = mix(lin('#4a1518'), lin('#7a2c2c'), ao).mul(t.b.mul(0.7).add(0.65));
  m.normalNode = normalize(normalView.sub(vec3(t.xy.sub(0.5).mul(STEEP * 0.07), 0)));
  m.roughness = 0.7;
  m.clearcoatNode = ao.mul(smoothstep(0.45, 0.65, t.b)).mul(0.3);
  m.clearcoatRoughness = 0.25;
  return m;
}
/** Its teeth: old bone, stained where they come out of the gum, and a little light gets into them. Needs `ao`. */
export function tooth() {
  const m = new MeshPhysicalNodeMaterial(),
    ao = attribute('ao', 'float'),
    t = texture(pictures().grain, positionGeometry.xy.add(positionGeometry.zz.mul(0.7)).mul(1.4)),
    worn = t.b
      .sub(0.5)
      .mul(0.7)
      .add(1)
      .mul(mix(float(0.55), float(1), t.a));
  m.colorNode = mix(lin('#6b3a26'), lin('#cda070'), smoothstep(0.35, 0.85, ao.add(t.b.sub(0.5).mul(0.3)))).mul(worn);
  m.emissiveNode = vec3(0.07, 0.03, 0.01).mul(ao);
  m.roughnessNode = float(0.5).add(t.b.sub(0.5).mul(0.3));
  m.clearcoat = 0.35;
  m.clearcoatRoughness = 0.25;
  return m;
}
/** Its spit: clear as glass. One looks through the middle of a drop, its rim is bright, and one spark of light sits on it. */
export function spittle() {
  const m = new MeshPhysicalNodeMaterial(),
    rim = pow(float(1).sub(abs(normalView.z)), float(2)),
    spark = smoothstep(0.92, 0.97, dot(normalView, normalize(vec3(-0.45, 0.5, 0.75))));
  m.transparent = true;
  m.depthWrite = false;
  m.colorNode = lin('#c9a99a');
  m.opacityNode = rim.mul(0.5).add(0.12).max(spark.mul(0.95));
  m.emissiveNode = lin('#fff0e4').mul(spark.mul(0.7));
  m.roughness = 0.06;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.05;
  return m;
}
