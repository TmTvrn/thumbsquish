/**
 * src/view/clay.ts: what clay looks like. Textures made once at load, and the materials.
 * Exports are shared (pot, cast, fx): keep their shape, improve what is inside.
 */
import {
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardNodeMaterial,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
  Vector3,
  Vector4,
  type Texture,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
// @ts-ignore plain JS, shared with the character
import { makePrints } from '../../../thumbsquish/src/detail.js';
import { rng } from './pot/util';
import { skinPixels } from './pot/skin';
const {
  Fn,
  If,
  abs,
  atan,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  dot,
  float,
  mix: tmix,
  modelWorldMatrix,
  normalize,
  normalLocal,
  pmremTexture,
  positionLocal,
  positionWorld,
  uniform,
  pow,
  sin,
  smoothstep,
  texture,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any; // node types are more trouble than help here

let shared: Texture | null = null,
  woven: Texture | null = null,
  printed: Texture | null = null;
/** Pores, creases, prints and mottling, tiling. xy: slope, z: height, w: mottling (all 0..1, 0.5 = flat). */
export const detail = (): Texture => {
  if (!shared) {
    shared = new DataTexture(skinPixels(1024), 1024, 1024, RGBAFormat, UnsignedByteType);
    const t = shared;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
  }
  return shared;
};
/** Real fingerprints, eight on a sheet. Loaded once by the stage before anything is built. */
export const prints = (): Texture => printed!;
export const loadPrints = async () => {
  printed ??= (await makePrints()) as Texture;
};

/** x: how far from the nearest crack (0 in it), yz: which way it lies, w: soft cloudy noise. Tiling. */
export function weave(): Texture {
  if (woven) return woven;
  const N = 512,
    C = 7,
    r = rng(5),
    px = new Uint8Array(N * N * 4),
    D = new Float32Array(N * N),
    pts = Array.from({ length: C * C }, () => [r() * 0.9 + 0.05, r() * 0.9 + 0.05]),
    W = N - 1;
  const grids = [4, 8, 16, 32].map((n) => ({ n, g: Float32Array.from({ length: n * n }, r) })),
    fbm = (x: number, y: number, k0 = 0) => {
      let v = 0,
        a = 0.5,
        s = 0;
      for (let k = k0; k < 4; k++) {
        const { n, g } = grids[k],
          X = (x / N) * n,
          Y = (y / N) * n,
          i = Math.floor(X),
          j = Math.floor(Y),
          f = X - i,
          h = Y - j,
          u = f * f * (3 - 2 * f),
          w = h * h * (3 - 2 * h),
          p = ((i % n) + n) % n,
          q = (p + 1) % n,
          c = (((j % n) + n) % n) * n,
          d = ((((j + 1) % n) + n) % n) * n,
          t = g[c + p] + (g[c + q] - g[c + p]) * u;
        v += a * (t + (g[d + p] + (g[d + q] - g[d + p]) * u - t) * w);
        s += a;
        a *= 0.55;
      }
      return v / s;
    };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const wx = x + 60 * (fbm(x, y, 1) - 0.5) + 14 * (fbm(x + 90, y, 3) - 0.5),
        wy = y + 60 * (fbm(y + 200, x, 1) - 0.5) + 14 * (fbm(x, y + 70, 3) - 0.5),
        cs = N / C,
        ci = Math.floor(wx / cs),
        cj = Math.floor(wy / cs);
      let d1 = 1e9,
        d2 = 1e9;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const p = pts[((((cj + j) % C) + C) % C) * C + ((((ci + i) % C) + C) % C)],
            d = Math.hypot(wx - (ci + i + p[0]) * cs, wy - (cj + j + p[1]) * cs);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
      D[y * N + x] = Math.min(
        1,
        ((d2 - d1) / cs) * (0.8 + 0.9 * fbm(x + 33, y + 150, 1)) + 0.22 * Math.max(0, fbm(x + 300, y + 11, 0) - 0.5),
      );
    }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const o = y * N + x,
        q = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
      px[o * 4] = q(D[o]);
      px[o * 4 + 1] = q(0.5 + (D[y * N + ((x + 1) & W)] - D[y * N + ((x - 1) & W)]) * 5);
      px[o * 4 + 2] = q(0.5 + (D[((y + 1) & W) * N + x] - D[((y - 1) & W) * N + x]) * 5);
      px[o * 4 + 3] = q((fbm(x, y) - 0.5) * 1.7 + 0.5);
    }
  const t = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (woven = t);
}

/** The slope of the detail texture laid on from three sides, as an object-space vector, plus height and mottling. `size`: units per repeat. */
function pressed(size: number) {
  const map = detail(),
    p: any = positionLocal.div(size),
    n = normalize(normalLocal),
    w0 = pow(abs(n), vec3(8)),
    w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar();
  const tx: any = texture(map, p.zy).toVar(),
    ty: any = texture(map, p.xz.add(0.37)).toVar(),
    tz: any = texture(map, p.xy.add(0.71)).toVar();
  const all = (k: 'z' | 'w') => tx[k].mul(w.x).add(ty[k].mul(w.y)).add(tz[k].mul(w.z)).mul(2).sub(1).toVar(),
    sx = tx.xy.mul(2).sub(1),
    sy = ty.xy.mul(2).sub(1),
    sz = tz.xy.mul(2).sub(1);
  return {
    n,
    height: all('z'),
    mottle: all('w'),
    slope: vec3(0, sx.y, sx.x)
      .mul(w.x)
      .add(vec3(sy.x, 0, sy.y).mul(w.y))
      .add(vec3(sz.x, sz.y, 0).mul(w.z)),
  };
}
const dent = (n: any, g: any, k: any): any =>
  normalize(
    cameraViewMatrix.transformDirection(
      (modelWorldMatrix as any).transformDirection(normalize(n.sub(g.sub(n.mul(dot(g, n))).mul(k)))),
    ),
  );

/** The morning sun, for whatever lets light through: thin glazed rims glow when it stands behind them. dir: toward it, in the room. */
export const SUN = { k: uniform(0), dir: uniform(new Vector3(0.9, 0.3, 0.1)) };
const lit = (n: any, c: any, rough: any, metal: any) => {
  const N = normalize((modelWorldMatrix as any).transformDirection(n)),
    V = normalize(cameraPosition.sub(positionWorld)),
    edge = float(1)
      .sub(abs(dot(N, V)))
      .toVar(),
    side = dot(N, SUN.dir).mul(0.5).add(0.5);
  return c
    .mul(vec3(1.25, 0.82, 0.42))
    .mul(edge.mul(edge).mul(1.5).add(0.05))
    .mul(side.mul(side).mul(0.85).add(0.15))
    .mul(smoothstep(0.35, 0.15, rough))
    .mul(metal.oneMinus())
    .mul(SUN.k);
};

export interface ClayLook {
  color?: number;
  /** 0 chalky .. 1 glassy */ gloss?: number;
  /** how deep the prints and pores are */ bump?: number;
  /** units per repeat of the detail, in the object's own space */ size?: number;
  /** multiply by the geometry's `color` attribute */ vertexColors?: boolean;
}
/** Clay for anything that is not the pot: characters, props, lumps. */
export function clay(o: ClayLook = {}): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(),
    c = new Color(o.color ?? 0xc8794a),
    { n, height, mottle, slope } = pressed(o.size ?? 1.6),
    gloss = o.gloss ?? 0.15;
  let alb: any = vec3(c.r, c.g, c.b);
  if (o.vertexColors) alb = alb.mul(attribute('color', 'vec3'));
  m.colorNode = vec4(alb.mul(mottle.mul(0.16).add(1)).mul(height.mul(0.3).add(1)), 1);
  m.roughnessNode = clamp(float(0.86 - 0.74 * gloss).add(mottle.mul(0.08)), 0.06, 1);
  m.metalnessNode = float(0);
  m.normalNode = dent(n, slope, float(o.bump ?? 0.35));
  return m;
}
/** Studio things of any stuff. Vertex attributes `color` (vec3) and `stuff` (vec3: roughness, metal, how deep the grain is). */
export function stuff(size = 1.4): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(),
    s: any = varying(attribute('stuff', 'vec3')),
    c: any = varying(attribute('color', 'vec3')),
    { n, height, mottle, slope } = pressed(size);
  m.colorNode = vec4(c.mul(mottle.mul(s.z.min(0.5)).mul(0.4).add(1)).mul(height.mul(s.z).mul(0.7).add(1)), 1);
  m.roughnessNode = clamp(s.x.add(mottle.mul(s.z.min(0.5)).mul(0.2)), 0.05, 1);
  m.metalnessNode = s.y;
  m.normalNode = dent(n, slope, s.z);
  m.emissiveNode = lit(n, c, s.x, s.y);
  return m;
}

/** Clay that is not on the wall but goes through the same five states. Needs vertex attributes `clay` (vec4: how wet, dry, fired, glazed) and `occ` (float: 1 open, 0 deep in a corner). */
export function potClay(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(),
    { n, slope, height } = pressed(3),
    p: any = positionLocal,
    N3 = normalize(normalLocal),
    T = normalize(vec3(N3.z, 0, N3.x.negate()).add(vec3(1e-4, 0, 0)));
  dress(m, {
    N: normalize(n),
    T,
    B: vec3(0, 1, 0),
    at: vec2(p.x.add(p.z), p.y),
    slope: vec2(dot(slope, T), slope.y).mul(0.4),
    cav: height,
    tone: float(0),
    occ: varying(attribute('occ', 'float')),
    state: varying(attribute('clay', 'vec4')),
  });
  m.side = DoubleSide;
  return m;
}

/** Where the picture's middle is, for the beam of moonlight inside the pot, and which angle is cut away there. */
export const WELL = {
  y: uniform(0),
  a: uniform(0),
  /** where the water stands, and the clock its glints run by */ water: uniform(-99),
  t: uniform(0),
};
/** Linear colours of the glazes. White is Finial's. */
export const GLAZE = {
  white: [0.8, 0.82, 0.8],
  celadon: [0.16, 0.4, 0.31],
  cobalt: [0.004, 0.085, 0.3],
  honey: [0.52, 0.24, 0.035],
} as const;

export interface Skin {
  /** Unit vectors in the object's own frame: out of the surface, along it, up it. */ N: any;
  T: any;
  B: any;
  /** Where we are on the surface, in units. Must repeat every 30. */ at: any;
  /** What the marks do here: slope along T and B, hollow (-1) or proud (1), smeared with slip (0..1). */ slope: any;
  cav: any;
  tone: any;
  /** 1 open, 0 deep in a corner. */ occ: any;
  /** wet, dry, fired, glazed: 0..1 each */ state: any;
  glaze?: any;
  /** 0..1: about to give way */ strain?: any;
  /** White slip up to 0.5, cobalt over it up to 1. */ paint?: any;
  /** rgb, and how little clay it is */ thing?: any;
  /** roughness and metal of a thing that is not clay */ hard?: any;
  /** 1 where this is ground to stand on */ ground?: any;
  /** what it mirrors, if not the room */ env?: any;
  /** where on the pot this is, for Finial's glaze: side of the wall, angle, height */ frost?: {
    side: number;
    a: any;
    y: any;
  };
  /** lamplight that has come in through a hole, 0..1 */ glow?: any;
  /** the same place on the pot's angle, height for the cloudy colours */ cloud?: any;
}
/** Finial's glaze on the wall, one for outside and one for inside. x, y: her place (pot angle, height), z: how far it reaches, w: how far a thin skin of it still lies. */
export const FROST = {
  out: { at: uniform(new Vector4(0, 0, 0, 0)), R: uniform(4) },
  in: { at: uniform(new Vector4(0, 0, 0, 0)), R: uniform(4) },
};
/** How it lies at a place: x cover, y and z slope along the wall and up it, w the wet bead at its edge (1), or the thin skin it leaves (up to -1). */
export const frostAt = (side: number, a: any, y: any): any =>
  Fn(() => {
    const F: any = side > 0 ? FROST.out : FROST.in,
      o = vec4(0).toVar(),
      wv = weave(),
      dx = sin(a.sub(F.at.x).mul(0.5)).mul(2).mul(F.R),
      dy = y.sub(F.at.y),
      far = dx
        .mul(dx)
        .add(dy.mul(dy).mul(dy.lessThan(0).select(0.8, 1.15)))
        .sqrt()
        .toVar(),
      reach = F.at.z.max(F.at.w);
    If(reach.greaterThan(0.02).and(far.lessThan(reach.mul(1.5).add(1))), () => {
      // round her it is one smooth pool. Upward its edge is only a slow wave; downward it has run, in a few fat drops with round ends, and stopped
      const n = texture(wv, vec2(dx.mul(0.07), dy.mul(0.07)))
          .level(2)
          .w.sub(0.5),
        reach1 = reach.min(3),
        down = smoothstep(0.1, 1.5, dy.negate()),
        wave = sin(dx.mul(1.15).add(dy.mul(0.7)).add(F.at.x.mul(3)))
          .mul(0.5)
          .add(sin(dx.mul(0.6).sub(dy.mul(1.3))).mul(0.5)),
        q = dx.add(sin(dx.mul(0.9).add(F.at.x)).mul(0.35)),
        runs = pow(sin(q.mul(2.7)).mul(0.5).add(0.5), 3).mul(sin(q.mul(1.1).add(1)).mul(0.4).add(0.6)),
        own = wave.mul(0.11).add(n.mul(0.22)).add(runs.mul(0.62).sub(0.12).mul(down)).mul(reach1);
      const v = F.at.z
          .sub(far)
          .add(own.mul(F.at.z.min(1)))
          .toVar(),
        left = F.at.w.sub(far).add(own.mul(F.at.w.min(1)));
      // it stands up at its edge as thick glaze does: a round lip, and a shallow groove behind it
      const live = smoothstep(0.02, 0.12, F.at.z),
        cover = smoothstep(0, 0.045, v).mul(live),
        bead = v.sub(0.15).div(0.13).pow(2).negate().exp().mul(live),
        fall = smoothstep(0.0, 0.05, v)
          .mul(smoothstep(0.24, 0.05, v))
          .mul(3.2)
          .sub(
            smoothstep(0.17, 0.3, v)
              .mul(smoothstep(0.62, 0.32, v))
              .mul(1.1),
          )
          .mul(live);
      const dir = vec2(dx, dy).div(far.max(0.05));
      o.assign(
        vec4(
          cover,
          dir.mul(fall).negate(),
          bead
            .max(0)
            .mul(cover)
            .sub(
              smoothstep(0, 0.35, left)
                .mul(cover.oneMinus())
                .mul(clamp(F.at.w.sub(F.at.z).mul(2.5), 0, 1)),
            )
            .sub(smoothstep(-0.16, 0, v).mul(cover.oneMinus()).mul(live).mul(0.35)),
        ),
      );
    });
    return o;
  })();
/** Puts clay on a material: one look for the wall, the ledges, ridges and rim. */
export function dress(m: MeshStandardNodeMaterial, s: Skin): void {
  const d = detail(),
    wv = weave(),
    big: any = texture(d, s.at.div(6)).toVar(),
    fine: any = texture(d, s.at.yx.div(2.5).add(0.31)).toVar(),
    wide: any = texture(wv, (s.cloud ?? s.at).div(15)).w.toVar(),
    cr: any = texture(wv, s.at.div(5)).toVar();
  const n0 = wide
    .sub(0.5)
    .mul(0.9)
    .add(cr.w.sub(0.5).mul(0.6))
    .add(big.w.sub(0.5).mul(0.35))
    .add(0.5)
    .clamp(0.06, 1)
    .toVar(); // which bits change first
  const front = (v: any) => smoothstep(n0.mul(0.62), n0.mul(0.62).add(0.34), v),
    wet = front(s.state.x).toVar(),
    dry = front(s.state.y).toVar(),
    fired = front(s.state.z).toVar(),
    g0 = s.state.w,
    glz = smoothstep(n0.mul(0.85), n0.mul(0.85).add(0.09), g0).toVar();
  const thing = s.thing
      ? smoothstep(0.42, 0.58, s.thing.w.add(n0.sub(0.5).mul(0.7)).add(big.z.sub(0.5).mul(0.25))).toVar()
      : float(0),
    soft = thing.oneMinus(),
    strain = s.strain ?? float(0),
    up = clamp(s.N.y, 0, 1),
    ground = s.ground ?? float(0);
  if (s.env) m.envNode = pmremTexture(s.env);
  const cav = clamp(s.cav.add(big.z.sub(0.5).mul(0.9)), -1, 1).toVar(),
    grit = fine.z.sub(0.5).mul(2).toVar();
  // ---- cracks: hairlines on dry clay that open as it gives way
  const cw = dry.mul(0.045).add(strain.mul(0.16)).mul(cr.w.mul(1.1).add(0.35)).toVar(),
    crack = smoothstep(cw, cw.mul(0.35), cr.x)
      .mul(clamp(dry.add(strain.mul(2)), 0, 1))
      .mul(soft)
      .toVar(),
    curl = smoothstep(cw.add(0.22), cw, cr.x).mul(dry).mul(soft).mul(crack.oneMinus());
  // ---- puddles lie where wet clay is level and low
  const pud = wet
    .mul(smoothstep(0.86, 0.97, up))
    .mul(smoothstep(0.52, 0.62, n0.sub(cav.mul(0.12))))
    .mul(soft)
    .toVar();
  // ---- the shape under the light
  const k = float(1).sub(wet.mul(0.42)).sub(glz.mul(0.78)).sub(fired.mul(0.25)),
    kf = float(1).sub(wet.mul(0.8)).sub(glz.mul(0.95)).sub(fired.mul(0.35)).add(dry.mul(0.25));
  let sl: any = s.slope
    .mul(k)
    .add(
      big.xy
        .sub(0.5)
        .mul(0.62)
        .mul(kf)
        .mul(tmix(float(0.35), float(1), soft)),
    )
    .add(fine.yx.sub(0.5).mul(0.6).mul(kf).mul(soft))
    .sub(cr.yz.sub(0.5).mul(curl.mul(0.55).add(crack.mul(1.6))))
    .mul(pud.mul(0.94).oneMinus())
    .toVar();
  const fr: any = s.frost ? frostAt(s.frost.side, s.frost.a, s.frost.y).toVar() : null,
    ice = fr ? fr.x : float(0),
    film = fr ? clamp(fr.w.negate(), 0, 1) : float(0); // it swallows prints and cracks, all but a breath of them
  if (fr) {
    sl = sl.mul(ice.mul(0.93).oneMinus()).add(fr.yz.mul(ground.mul(0.5).oneMinus()));
  }
  const n = normalize(s.N.sub(s.T.mul(sl.x)).sub(s.B.mul(sl.y)));
  m.normalNode = normalize(cameraViewMatrix.transformDirection((modelWorldMatrix as any).transformDirection(n))) as any;
  // ---- colour. Real clay is never one brown: iron red, ochre, a grey bloom where slip has dried
  const hue = clamp(wide.sub(0.5).mul(2.1).add(0.5), 0, 1),
    hue2 = clamp(cr.w.sub(0.5).mul(1.8).add(0.5), 0, 1);
  let firm: any = tmix(vec3(0.36, 0.115, 0.05), vec3(0.47, 0.215, 0.1), hue);
  firm = tmix(firm, vec3(0.5, 0.27, 0.155), hue2.mul(hue2).mul(0.55));
  firm = tmix(firm, vec3(0.55, 0.33, 0.215), clamp(s.tone, 0, 1).mul(0.7));
  firm = tmix(firm, vec3(0.31, 0.085, 0.036), clamp(s.tone.negate(), 0, 1));
  if (s.paint) {
    const slip = smoothstep(0.1, 0.36, s.paint.add(cr.w.sub(0.5).mul(0.28)).add(cav.mul(0.08))),
      co = smoothstep(
        0.71,
        0.77,
        s.paint.add(cr.w.sub(0.5).mul(0.05)).add(fine.w.sub(0.5).mul(0.1)).add(cav.mul(0.07)),
      );
    firm = tmix(firm, vec3(0.62, 0.52, 0.4).mul(cr.w.mul(0.3).add(0.85)), slip.mul(0.88));
    firm = tmix(
      firm,
      tmix(vec3(0.008, 0.05, 0.2), vec3(0.03, 0.16, 0.4), clamp(cr.w.sub(fine.w.mul(0.5)).mul(1.8), 0, 1)),
      co.mul(0.94),
    );
  }
  let alb: any = firm;
  const wetC = tmix(vec3(0.085, 0.03, 0.016), vec3(0.16, 0.062, 0.03), hue).add(
    vec3(0.05, 0.03, 0.02).mul(clamp(s.tone, 0, 1)),
  );
  alb = tmix(alb, tmix(vec3(0.6, 0.43, 0.3), vec3(0.72, 0.6, 0.47), hue2).mul(hue.mul(0.24).add(0.88)), dry);
  alb = tmix(alb, wetC, wet);
  alb = tmix(alb, tmix(vec3(0.72, 0.17, 0.035), vec3(0.8, 0.29, 0.085), hue2), fired);
  alb = alb.mul(ground.mul(float(0.3).sub(wet.mul(0.05))).add(1)); // the top of a ledge has been trodden and has dried a little: paler ground
  const low = clamp(cav.negate(), 0, 1),
    high = clamp(cav, 0, 1);
  alb = tmix(alb, pow(alb.max(1e-4), vec3(1.28)).mul(0.62), low.mul(0.85));
  alb = tmix(alb, alb.mul(1.16).add(0.035), high.mul(dry.mul(0.2).add(0.6)).mul(wet.mul(0.7).oneMinus()));
  alb = alb.mul(grit.mul(0.2).mul(glz.oneMinus()).add(1)); // hollows are the same clay, deeper; crests dry first
  alb = tmix(alb, alb.mul(vec3(0.3, 0.22, 0.17)), crack);
  alb = tmix(alb, alb.mul(1.12).add(0.02), curl.mul(0.5));
  alb = alb.mul(pud.mul(0.4).oneMinus());
  if (s.thing)
    alb = tmix(
      alb,
      s.thing.xyz.div(s.thing.w.max(0.1)).mul(grit.mul(0.12).add(1)).mul(big.w.sub(0.5).mul(0.3).add(1)),
      thing,
    );
  // ---- glaze: runs off the crests and lies thick in the hollows, darkest along its own edge
  const thick = clamp(float(0.62).sub(cav.mul(0.55)).sub(up.mul(0.1)), 0, 1),
    lip = smoothstep(n0.mul(0.85).add(0.32), n0.mul(0.85).add(0.06), g0),
    gc = s.glaze ?? vec3(...GLAZE.celadon),
    lum = dot(gc, vec3(0.3, 0.6, 0.1)),
    milk = smoothstep(0.5, 0.7, lum);
  const glass = tmix(
    tmix(tmix(gc.mul(1.35).add(0.02), vec3(0.4, 0.2, 0.09), high.mul(0.5)), gc.mul(0.62), thick),
    tmix(gc.mul(vec3(1, 0.93, 0.84)), gc.mul(vec3(0.93, 0.98, 1.02)), thick),
    milk,
  );
  alb = tmix(alb, glass.mul(lip.mul(0.35).mul(milk.mul(0.6).oneMinus()).oneMinus()), glz);
  if (fr) {
    alb = tmix(alb, alb.mul(0.72).add(vec3(0.1, 0.105, 0.105)), film);
    alb = tmix(
      alb,
      tmix(vec3(0.8, 0.81, 0.79), vec3(0.62, 0.72, 0.74), clamp(fr.w, 0, 1).mul(0.55)),
      ice.mul(0.96),
    ).mul(s.env ? ice.mul(0.45).oneMinus() : 1);
  }
  if (s.env) {
    // down in the pot: colours drain to moonlight, which falls in one broad slanting beam from the open top
    const w = positionWorld,
      bx = w.x.sub(w.y.sub(WELL.y).mul(0.24)).sub(0.4).div(2.7),
      beam = bx.mul(bx).negate().exp();
    alb = tmix(
      alb.mul(1.5),
      vec3(1.15, 1.62, 2.05)
        .mul(dot(alb, vec3(0.35, 0.55, 0.1)))
        .add(vec3(0.004, 0.009, 0.015)),
      0.62,
    )
      .mul(beam.mul(1.35).add(0.3).max(ground.min(1).mul(1.15)))
      .mul(up.mul(0.4).oneMinus());
  }
  if (s.env) {
    // the wet floor throws the moonlight back up: undersides are dim, but they are clay, and round
    const w = positionWorld,
      n1 = normalize((modelWorldMatrix as any).transformDirection(n)),
      under = clamp(n1.y.negate(), 0, 1),
      h = w.y.sub(WELL.water),
      near = h.max(0).mul(-0.16).exp();
    let e: any = alb
      .mul(vec3(0.09, 0.14, 0.2))
      .mul(
        under
          .mul(tmix(float(0.8), float(2.2), near))
          .add(clamp(n1.x.mul(-0.5).add(0.5), 0, 1).mul(0.45))
          .add(0.12),
      )
      .mul(s.occ.mul(0.55).add(0.45));
    // glints: two nets of light sliding over each other, strongest just above the water
    const g = (a: number, k: number) => {
      const p = vec2(
        w.x.mul(k).add(sin(w.y.mul(1.7 * k).add(WELL.t.mul(0.5 + a))).mul(0.35)),
        w.y
          .mul(k * 1.5)
          .add(sin(w.x.mul(1.3 * k).sub(WELL.t.mul(0.4))).mul(0.4))
          .sub(WELL.t.mul(0.12)),
      );
      return abs(sin(p.x.add(p.y.mul(0.8)).add(a)).add(sin(p.y.mul(1.4).sub(p.x.mul(0.7)))));
    };
    const net = smoothstep(0.75, 0, g(0, 1.5).add(g(0.3, 2.1).mul(0.5)));
    e = e.add(
      vec3(0.032, 0.066, 0.092)
        .mul(net)
        .mul(h.max(0).mul(-0.62).exp())
        .mul(smoothstep(-0.05, 0.15, h))
        .mul(up.oneMinus())
        .mul(0.9),
    );
    if (s.glow)
      e = e.add(
        vec3(0.62, 0.27, 0.075)
          .mul(s.glow.mul(s.glow))
          .mul(up.mul(0.75).add(0.4))
          .mul(
            dot(alb, vec3(0.6, 0.6, 0.6))
              .mul(0.9)
              .add(0.06),
          )
          .mul(s.occ.mul(0.6).add(0.4)),
      );
    if (fr)
      e = e.add(
        vec3(0.05, 0.075, 0.1).mul(ice).mul(fr.w.max(0).mul(2.2).add(0.45)).mul(s.occ.mul(0.6).add(0.4)),
      ); /* and in the dark the white is what little light there is, thrown back */
    m.emissiveNode = e;
  }
  m.colorNode = vec4(clamp(alb.mul(pow(s.occ, 0.85)), 0, 1), 1);
  m.aoNode = s.occ.mul(low.mul(0.45).oneMinus()).mul(crack.mul(0.7).oneMinus());
  let rough: any = float(0.74)
    .add(grit.mul(-0.08))
    .add(n0.sub(0.5).mul(0.14))
    .sub(clamp(s.tone, 0, 1).mul(0.05));
  rough = tmix(rough, 0.95, dry);
  rough = tmix(rough, float(0.2).add(n0.sub(0.5).mul(0.26)).add(high.mul(0.1)).add(grit.mul(-0.04)), wet);
  rough = tmix(rough, float(0.42).add(n0.sub(0.5).mul(0.2)), fired);
  if (s.hard) rough = tmix(rough, s.hard.x.add(n0.sub(0.5).mul(0.15)), thing);
  rough = tmix(rough, 0.05, pud);
  rough = tmix(rough, 0.09, glz);
  if (fr) rough = tmix(tmix(rough, float(0.22), film), float(0.07), ice);
  m.roughnessNode = clamp(rough, 0.05, 1);
  m.metalnessNode = s.hard ? s.hard.y.mul(thing).mul(glz.oneMinus()).mul(ice.oneMinus()) : float(0);
}
