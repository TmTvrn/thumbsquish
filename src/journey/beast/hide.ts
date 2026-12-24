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
import { painted, SIGHT, SIGHTS, SLOPE, STALK } from './maps';
const {
  abs,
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

/** The bands, one after the other, over and over: how wide, and what clay. */
export const BANDS = [
    [0.21, '#7e4347'],
    [0.1, '#9a5048'],
    [0.16, '#b0733f'],
    [0.07, '#a85a44'],
    [0.2, '#86464a'],
    [0.09, '#b26544'],
    [0.17, '#944e4a'],
  ],
  /** Everything else it is made of. */
  CLAY = {
    skin: '#8a4b46',
    rust: '#b05e44',
    rose: '#8f5648',
    belly: '#bb905f',
    moss: '#755a30',
    maw: '#58181a',
    coral: '#c67c6c',
    lip: '#a05846',
    lid: '#86484d',
    dirt: '#371714',
    fin: '#aa5640',
    finEdge: '#cf7654',
    finRoot: '#6f3630',
  };
/** Where the seams between the bands are, 0..1. */
const EDGES = [0];
for (const [w] of BANDS) EDGES.push(EDGES[EDGES.length - 1] + w);
/** 0 in a seam, 1 in the middle of a band. body.ts swells the clay by it. */
export function creaseAt(band: number): number {
  const t = band - Math.floor(band);
  let i = 0;
  while (i < BANDS.length - 1 && t >= EDGES[i + 1]) i++;
  const k = (t - EDGES[i]) / BANDS[i][0];
  return Math.sin(Math.PI * clamp(k, 0, 1)) ** 0.8;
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
  // clay from close by: soft lumps, the lines of a finger here and there, pores and grit. Second: how clean it is (0 in a pore)
  const grain = tile('beast grain', (x, y, o) => {
    const a = n1(x, y, 4),
      b = n2(x, y, 9),
      lump = 0.3 * a + 0.2 * b + 0.12 * n1(x, y, 21) + 0.07 * n2(x, y, 45),
      // prints: whorls, only where a finger has been
      px = x + 0.06 * n3(x, y, 3) + 0.02 * n1(x, y, 7),
      py = y + 0.06 * n2(x, y, 3) + 0.02 * n3(x, y, 7),
      whorl = Math.sin((4 * Math.sin(px * 6.2832) * Math.cos(py * 6.2832) + 6 * n3(x, y, 2) + 2 * n1(x, y, 5)) * 7),
      been = clamp(n2(x + 0.3, y, 5) * 2.2 - 0.25, 0, 1),
      pit = clamp((n3(x, y, 58) - 0.42) * 3.4, 0, 1) * clamp(n1(x, y, 6) * 1.5 + 0.7, 0, 1),
      grit = clamp((n1(x + 0.5, y, 62) - 0.62) * 4, 0, 1);
    o[0] = lump + 0.03 * whorl * been - 0.16 * pit + 0.1 * grit;
    o[1] = 1 - pit * 0.95;
  });
  // clay that has been pulled: long wrinkles along the bands. x: across them, y: along. Second: 0 in the bottom of a wrinkle
  const pulled = tile('beast wrinkles', (x, y, o) => {
    const q = x + 0.035 * n1(x, y, 5, 6) + 0.012 * n2(x, y, 9, 14),
      line = (n, seed, m) => 1 - Math.abs(seed(q, y, n, m)),
      a = line(13, n1, 3) ** 5,
      b = line(27, n2, 7) ** 4,
      c = line(50, n3, 12) ** 3,
      fade = 0.5 + 0.5 * n3(x, y, 4, 5);
    o[0] = 0.28 * n2(q, y, 8, 3) - 0.3 * a * fade - 0.15 * b - 0.06 * c;
    o[1] = 1 - clamp(0.9 * a * fade + 0.5 * b * (1 - fade) + 0.25 * c, 0, 1);
  });
  // the bands: colour, and 0 in a seam
  const W = 1024,
    px = new Uint8Array(W * 4),
    c = new Color();
  for (let i = 0; i < W; i++) {
    const t = i / W;
    let k = 0;
    while (k < BANDS.length - 1 && t >= EDGES[k + 1]) k++;
    c.set(BANDS[k][1]);
    // a little lighter in its middle: colour is rubbed off the seams
    const m = creaseAt(t),
      s = 0.86 + 0.2 * m;
    px.set(
      [c.r, c.g, c.b].map((v) => clamp(Math.sqrt(v * s), 0, 1) * 255),
      i * 4,
    );
    px[i * 4 + 3] = m * 255;
  }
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
  let flow, strata;
  if (isBody) {
    const f = attribute('flow', 'vec3');
    flow = f.xy;
    strata = f.z;
  } else if (part === 'stalk') {
    // rings, a little askew. The place where the ring closes is on the far side
    const a = atan(p.y, p.z.add(0.0001));
    flow = vec2(
      p.x
        .mul(0.46)
        .add(sin(a.add(p.x.mul(0.7))).mul(0.07))
        .add(sin(a.mul(2).sub(p.x.mul(1.6))).mul(0.045)),
      a.mul(0.6366),
    );
    // on the lids they fade out into one dusty clay, and only fine wrinkles go round
    strata = float(1).sub(smoothstep(0.05, 0.75, lid));
  } else if (isFin) {
    flow = vec2(uv().x.mul(2.4), uv().y.mul(0.5));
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
    band = texture(T.bands, vec2(flow.x.add(fine.x.sub(0.5).mul(0.045)).add(pull.b.sub(0.5).mul(0.03)), 0.5)).toVar();

  // ---- colour
  const own = isFin
    ? mix(
        mix(lin(CLAY.finRoot), lin(CLAY.fin), smoothstep(0.05, 0.7, uv().y)),
        lin(CLAY.finEdge),
        smoothstep(0.8, 0.97, uv().y).mul(0.7),
      )
    : part === 'lid'
      ? lin(CLAY.lid)
      : band.rgb.mul(band.rgb);
  let c = isStalk ? mix(lin(CLAY.lid), own, strata) : own,
    moss = float(0);
  if (isBody) {
    const f = fine.x.sub(0.5);
    // nowhere quite one colour: rust comes through in large soft patches
    const patch = sin(p.x.mul(2.1).add(p.y.mul(1.3))).mul(sin(p.y.mul(2.7).sub(p.z.mul(1.9)).add(1)));
    c = mix(lin(CLAY.skin), c, strata);
    c = mix(c, lin(CLAY.rust), smoothstep(0.1, 0.9, patch.add(f)).mul(0.4));
    c = mix(c, lin(CLAY.lip), more.y.mul(0.75));
    c = mix(c, lin(CLAY.rose), smoothstep(0.3, 0.75, mask.x.add(f.mul(0.8))));
    c = mix(c, lin(CLAY.belly), smoothstep(0.3, 0.7, mask.y.add(f.mul(0.9))));
    c = mix(c, lin(CLAY.coral), more.z);
    c = mix(c, lin(CLAY.maw), mask.w);
    moss = smoothstep(0.5, 0.75, mask.z.add(f.mul(1.8)).add(pull.b.sub(0.5).mul(0.5))).toVar();
    c = mix(c, lin(CLAY.moss).mul(fine.x.mul(2.2).add(0.1)), moss);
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
      .mul(mix(float(isStalk ? 0.7 : 0.42), float(1), fine.y))
      .toVar(),
    seam = mix(float(1), smoothstep(0.0, 0.42, band.a), strata).toVar(),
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
    deepPull = isFin ? 0.05 : 0.023,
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
      .add(slopeP ?? 0),
    hx = dot(sg, Px).add(dot(sp, fx)),
    hy = dot(sg, Py).add(dot(sp, fy)),
    r1 = cross(dy, normalView),
    r2 = cross(normalView, dx),
    det = dot(dx, r1),
    N = normalize(normalView.mul(abs(det)).sub(r1.mul(hx).add(r2.mul(hy)).mul(det.sign()))).toVar();

  // ---- how it shines: dry clay, but wet in the creases and on the lips, and little sparks of water on the ridges
  let wet = float(1)
    .sub(seam)
    .mul(0.5)
    .add(smoothstep(0.54, 0.64, fine.x.mul(0.6).add(pull.b.mul(0.4))).mul(0.8))
    .add(isBody ? more.y.mul(0.35).add(mask.w.mul(0.25)) : float(0))
    .mul(float(1).sub(moss))
    .clamp(0, 1)
    .toVar();
  let rough = float(0.72)
    .sub(fine.x.sub(0.5).mul(0.35))
    .add(moss.mul(0.25))
    .sub(isBody ? mask.w.mul(0.35) : 0)
    .clamp(0.2, 1);
  if (paint?.has.rough) rough = mix(rough, paint.second.b, paint.amount);
  if (paint?.has.last && !isFin) wet = mix(wet, paint.second.a, paint.amount);
  m.colorNode = c;
  m.normalNode = N;
  m.roughnessNode = rough;
  m.clearcoatNode = wet
    .mul(0.85)
    .add(isStalk ? lid.mul(0.35).add(0.2) : 0.15)
    .mul(shade);
  m.clearcoatNormalNode = N;
  m.clearcoatRoughness = 0.24;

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
  m.colorNode = mix(lin('#4a1518'), lin('#a04a46'), ao).mul(t.b.mul(0.7).add(0.65));
  m.normalNode = normalize(normalView.sub(vec3(t.xy.sub(0.5).mul(STEEP * 0.07), 0)));
  m.roughness = 0.55;
  m.clearcoatNode = ao.mul(smoothstep(0.35, 0.6, t.b)).mul(0.5);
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
