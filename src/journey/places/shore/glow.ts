/**
 * The soft living things that are ours: three tall stalks that lean over the cup, the bouncy cap, blurred bulbs close to us; the glow round every lamp; and what happens when his mass comes home.
 * Not see-through: each point looks along its bent ray into the ball and finds the ember down where the stalk goes in. All one mesh, bent in the shader.
 */
// @ts-nocheck
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Vector4,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp as lim, damp } from '../../../core/math';
import { homeOf } from '../../level/cup';
import { stalksFor } from './level';
import { dice, join, boulder, noise, spots, strand } from '../../sculpt';
import { look, tri, relief } from '../../materials/matter';
import { LAMPS, NAMES, NOW, at, balls, hump, hyp, lift, lampAt, lampIs, lampPower, rgb, step3 } from './kit';
import { WAVE } from './water';
import { cupGlow, holeGlow } from './rock';
const {
  Fn,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  cameraWorldMatrix,
  clamp,
  cross,
  dot,
  exp,
  float,
  fract,
  length,
  max,
  min,
  mix,
  normalLocal,
  normalView,
  normalViewGeometry,
  normalWorld,
  normalize,
  positionGeometry,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  refract,
  sin,
  smoothstep,
  uniform,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;
/** How a stalk glows before anything is done for it. */
export const EMBER = 0.12;
/** When the chimes ring, seconds after he is home, and how far apart (../../sound.ts: FIRST_CHIME, APART). */
const FIRST_CHIME = 0.9,
  APART = 0.45;
const STALK = 0,
  BALL = 1,
  BEAD = 2,
  DOME = 3,
  STEM = 4,
  CAP = 3,
  CY = 0.12;
/** foot, middle, tip; ball */
const TALL = [
  [[10.66, 0.7, -2.1], [10.5, 3.2, -2.1], [11.13, 5.72, -1.62], 0.44, 0.215],
  [[11.27, 0.7, -2.3], [11.2, 3.2, -2.3], [11.5, 5.02, -1.86], 0.39, 0.2], // (tips high enough that the raised lid does not cut their heads)
  [[13.12, 0.8, -1.96], [13.02, 3.3, -1.9], [12.42, 5.22, -1.48], 0.42, 0.205],
];
const NEAR = [
  [-1.35, -0.02, 6.6, 0.34, -1.8],
  [0.32, -0.56, 6.6, 0.27, -2],
  [10.26, 0.04, 6.6, 0.55, -1.9],
  [-5.9, -0.3, 5.8, 0.4, -2],
  [13.2, -0.35, 6.2, 0.36, -2],
  [16.4, -0.1, 5.8, 0.42, -2],
];
export function glow() {
  const root = new Group(),
    G = [],
    d = dice(21),
    B = Array.from({ length: 5 }, () => new Vector4()),
    bend = uniformArray(B, 'vec4'),
    W = Array.from({ length: 5 }, () => new Vector4(1, 0, 0, 0)),
    pow4 = uniformArray(W, 'vec4');
  /** tag: what it is, whose it is, how far up it stands (0..1, how much it bends); mid: the ball it belongs to */
  const tag = (g, part, who, up, mid) => {
    const n = g.attributes.position.count,
      p = g.attributes.position,
      T = new Float32Array(n * 3),
      M = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const m = typeof mid === 'function' ? mid(i) : mid;
      T.set([part, who, typeof up === 'function' ? up(p.getY(i)) : up], i * 3);
      M.set(m, i * 4);
    }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('tag', new BufferAttribute(T, 3));
    g.setAttribute('mid', new BufferAttribute(M, 4));
    G.push(g);
    return g;
  };
  const dew = (g, who, up, n, r0, seed, keep = () => true) => {
    const S = spots(g, n, keep, seed),
      b = balls(
        S.map((s) => ({
          p: [s.p.x + s.n.x * r0 * 0.2, s.p.y + s.n.y * r0 * 0.2, s.p.z + s.n.z * r0 * 0.2],
          r: r0 * (0.45 + 0.9 * s.r * s.r),
          s: [1, 1.15, 1],
        })),
        1,
      ),
      m = b.attributes.mid,
      y = Array.from({ length: m.count }, (_, i) => m.getY(i));
    let i = 0;
    const M = new Float32Array(m.array);
    tag(
      b,
      BEAD,
      who,
      (q) => up(y[i++]),
      (k) => M.slice(k * 4, k * 4 + 4),
    );
  };
  TALL.forEach(([a, b, c, r, w], i) => {
    const up = (y) => Math.max(0, (y - 1) / (c[1] - 1)) ** 1.7,
      s = strand(
        [a, [(a[0] + b[0]) / 2 - 0.02, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b, c],
        (t) => w * (1.12 - 0.3 * t + 0.35 * Math.exp(-t * 14) + 0.12 * step3(0.93, 1, t)),
        { sides: 22, step: 0.09, bark: 0.05, seed: i + 2 },
      );
    const T = a[1],
      len = c[1] - T;
    const uvs = s.attributes.uv;
    dew(s, i, up, 50, 0.014, i + 3, (q) => q.p.y > 1.4 && q.n.z > -0.4);
    tag(s, STALK, i, up, () => [T, len, 0, 0]);
    const m = [c[0] + (c[0] - b[0]) * 0.06, c[1] + r * 0.82, c[2] + 0.02],
      l = boulder(r, { seed: i + 4, rough: 0.035, scale: 1.1, detail: 44 });
    l.translate(...m);
    dew(l, i, () => 1.06, 60, 0.015, i + 9);
    tag(l, BALL, i, 1.06, [...m, r]);
  });
  // the cap: a soft dome on a thick foot. The middle of its rim is at CY + 0.42
  {
    const D = [],
      I = [],
      R = 0.86,
      rows = 34,
      cols = 64;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        q = t < 0.72 ? t / 0.72 : 1,
        a = q * Math.PI * 0.5,
        under = t < 0.72 ? 0 : (t - 0.72) / 0.28;
      for (let i = 0; i <= cols; i++) {
        const w = (i / cols) * Math.PI * 2,
          k = 1 + 0.03 * noise(Math.cos(w) * 1.3, Math.sin(w) * 1.3, 3);
        let r = R * Math.sin(a) ** 0.92 * k,
          y = 0.64 * Math.cos(a) ** 0.9;
        if (under) {
          r = R * k * (1 - 0.78 * under) + 0.03 * Math.sin(under * 3.14) * 1;
          y = -0.055 * Math.sin(Math.min(1, under * 4) * 1.57) + 0.1 * under;
        }
        D.push(8.05 + Math.cos(w) * r, CY + 0.42 + y, -1.1 + Math.sin(w) * r);
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = j * (cols + 1) + i,
          b = a + cols + 1;
        I.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(D), 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const N = g.attributes.normal;
    for (let j = 0; j <= rows; j++) {
      const a = j * (cols + 1),
        b = a + cols;
      for (const k of [0, 1, 2]) {
        const v = (N.array[a * 3 + k] + N.array[b * 3 + k]) / 2;
        N.array[a * 3 + k] = N.array[b * 3 + k] = v;
      }
    }
    dew(
      g,
      CAP,
      () => 1,
      110,
      0.019,
      5,
      (q) => q.n.y > -0.1,
    );
    tag(g, DOME, CAP, 1, [8.05, CY + 0.42, -1.1, 0.86]);
    const s = strand(
      [
        [8.05, -0.15, -1.1],
        [8.06, 0.25, -1.1],
        [8.05, CY + 0.5, -1.1],
      ],
      (t) => 0.33 - 0.15 * t + 0.05 * Math.exp(-t * 6),
      { sides: 26, step: 0.05, bark: 0.1, seed: 5 },
    );
    tag(s, STEM, CAP, 1, [8.05, CY, -1.1, 0.5]);
    const hang = [];
    for (let i = 0; i < 9; i++) {
      const a = 0.4 + (2.4 * i) / 8 + 0.2 * d();
      hang.push({
        p: [8.05 + Math.cos(a) * 0.84, CY + 0.345, -1.1 + Math.sin(a) * 0.84],
        r: 0.022 + 0.014 * d(),
        s: [0.9, 1.4, 0.9],
      });
    }
    const b = balls(hang, 1),
      M = b.attributes.mid.array.slice();
    tag(b, BEAD, CAP, 1, (k) => M.slice(k * 4, k * 4 + 4));
  }
  const SOFT = [];
  for (const [x, y, z, r] of NEAR) {
    const l = boulder(r * 1.28, { seed: x, rough: 0.03, detail: 30 });
    l.translate(x, y, z);
    SOFT.push(tag(l, BALL, 4, 1, [x, y, z, r]));
    G.pop();
  }
  const g = join(G),
    tg = attribute('tag', 'vec3'),
    mid = attribute('mid', 'vec4'),
    who = tg.y.add(0.5).toInt(),
    b = bend.element(who),
    isCap = tg.y.sub(CAP).abs().lessThan(0.5),
    m = new MeshStandardNodeMaterial();
  m.positionNode = Fn(() => {
    const p = positionLocal.toVar(),
      up = tg.z,
      sq = b.w,
      base = vec3(8.05, CY - 0.06, -1.1),
      h = p.y.sub(base.y).max(0),
      f = p
        .sub(base)
        .mul(vec3(sq.mul(0.55).add(1), sq.oneMinus(), sq.mul(0.55).add(1)))
        .add(base)
        .add(vec3(b.x.mul(h).mul(h), 0, b.z.mul(h).mul(h)));
    const tall = p.add(vec3(b.x, b.y, b.z).mul(up));
    return isCap.select(f, tall);
  })();
  const part = varying(tg.x),
    q = varying(positionGeometry.sub(mid.xyz).div(mid.w.max(0.01))),
    along = varying(positionGeometry.y.sub(mid.x).div(mid.y)),
    pw = varying(pow4.element(who)),
    is = (k) => part.sub(k).abs().lessThan(0.5),
    V = normalize(positionWorld.sub(cameraPosition)),
    N = normalWorld,
    f = clamp(dot(N, V.negate()), 0, 1),
    veins = tri(positionGeometry.div(1.15), normalLocal, at('jelly')).toVar(),
    va = lift(veins.a, 'jelly').clamp(0, 1.2).toVar();
  // geometry's own place, before bending: q is where we are in the ball
  m.normalNode = relief(veins.a.mul(is(STEM).select(float(0.03), float(0.007))), normalViewGeometry);
  m.colorNode = Fn(() => {
    const c = rgb('#5c4a47').toVar();
    c.assign(is(STEM).select(rgb('#54301e').mul(va.mul(1.2).add(0.4)), c));
    return is(BEAD).select(rgb('#a08a86'), c);
  })();
  m.roughnessNode = is(STEM).select(float(0.35), is(STALK).select(float(0.24), float(0.13)));
  m.metalness = 0;
  m.emissiveNode = Fn(() => {
    const power = pw.x.toVar(),
      amber = rgb('#ff7418'),
      hot = rgb('#ffb85c'),
      skin = rgb('#ae7d6a'),
      pale = rgb('#ffd2b4'),
      rim = pow(f.oneMinus(), 2.3).toVar(),
      rd = refract(V, N, float(1 / 1.18)).toVar(),
      dome = is(DOME),
      H = dome.select(vec3(0, -0.04, 0.1), vec3(0, -0.58, 0.08)),
      to = H.sub(q),
      off = length(cross(to, rd)).toVar(),
      o2 = off.mul(off);
    const out = q.add(rd.mul(dot(q, rd).mul(-2))),
      speck = hump('jelly', out.xy.mul(0.42).add(out.z.mul(0.2)).add(tg.y.mul(0.31))),
      motes = smoothstep(0.62, 1.05, speck).toVar(),
      lowly = smoothstep(-0.8, 0.9, q.y).oneMinus();
    const ball = skin
      .mul(0.32)
      .mul(va.mul(0.5).add(0.7))
      .add(pale.mul(rim.mul(0.32)))
      .add(
        amber.mul(
          exp(o2.mul(-2.1))
            .mul(dome.select(float(0.52), float(0.85)))
            .add(motes.mul(0.52).mul(lowly))
            .mul(power.sqrt()),
        ),
      )
      .add(
        hot.mul(
          exp(o2.mul(dome.select(float(-9.5), float(-5.2))))
            .mul(dome.select(float(1.45), float(2.2)))
            .mul(power.pow(0.72)),
        ),
      );
    const st = smoothstep(0.25, 1, along),
      body = pow(f, 1.3).mul(0.85).add(0.15),
      blot = hump('moss', vec2(q.x.mul(0.05).add(tg.y.mul(0.37)), positionGeometry.y.mul(0.11).add(tg.y.mul(0.21))), 1),
      stalk = skin
        .mul(0.28)
        .mul(va.mul(0.7).add(0.45))
        .mul(blot.mul(0.9).add(0.45))
        .mul(body)
        .mul(exp(along.sub(0.5).div(0.28).pow(2).negate()).mul(-0.38).add(1))
        .add(pale.mul(pow(f.oneMinus(), 6).mul(0.18)))
        .add(
          rgb('#ff944d').mul(st.mul(st).mul(blot.mul(0.6).add(0.5)).mul(0.26).add(0.025).mul(power.sqrt()).mul(body)),
        )
        .add(
          hot.mul(
            pow(smoothstep(0.68, 1.02, along), 2.2)
              .mul(0.85)
              .mul(body)
              .mul(power.pow(0.75)),
          ),
        );
    const stem = amber
        .mul(smoothstep(0.0, 1.0, q.y).mul(0.55).mul(va.add(0.3)).mul(power))
        .add(hot.mul(smoothstep(0.5, 0.95, q.y).mul(power).mul(0.72))),
      bead = pale
        .mul(
          pow(f.oneMinus(), 1.6)
            .mul(0.4)
            .add(smoothstep(-1, 0.3, N.y).oneMinus().mul(0.5))
            .add(0.1),
        )
        .add(vec3(0.85, 0.92, 1).mul(smoothstep(0.9, 0.97, dot(N, normalize(vec3(-0.4, 0.66, 0.62)))).mul(1.1)));
    return is(BEAD).select(bead, is(STEM).select(stem, is(STALK).select(stalk, ball)));
  })();
  const jelly = new Mesh(g, m);
  jelly.receiveShadow = true; // it glows: it casts no shadow
  jelly.frustumCulled = false;
  root.add(jelly);

  // close to the camera nothing has an edge: these fade out toward their rims
  {
    const m2 = new MeshBasicNodeMaterial(),
      e = smoothstep(0.0, 1.0, f),
      up = q.y;
    m2.fog = false;
    m2.transparent = true;
    m2.depthWrite = false;
    m2.colorNode = rgb('#74595a')
      .mul(smoothstep(-0.6, 0.9, up).mul(0.3).add(0.7))
      .add(
        rgb('#ff8a3c').mul(
          exp(vec2(q.x.mul(1.5), up.add(0.42).mul(1.5)).length().pow(2).mul(-2))
            .mul(1.5)
            .mul(pw.x),
        ),
      )
      .add(
        rgb('#b9c4e6').mul(exp(vec2(q.x.add(0.18).mul(2.6), up.sub(0.52).mul(3.4)).length().pow(2).negate()).mul(0.3)),
      );
    m2.opacityNode = e;
    const s = new Mesh(join(SOFT), m2);
    s.renderOrder = 6;
    s.frustumCulled = false;
    root.add(s);
  }

  // a soft glow round every lamp: cards that face us, brightest where the lamp is
  const C = [],
    U = [],
    J = [];
  NAMES.forEach((n, i) => {
    const l = LAMPS[n];
    if (!l.halo) return;
    const o = C.length / 3;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      C.push(i, 0, 0);
      U.push(x, y);
    }
    J.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const hg = new BufferGeometry();
  hg.setAttribute('position', new BufferAttribute(new Float32Array(C), 3));
  hg.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  hg.setIndex(J);
  const hm = new MeshBasicNodeMaterial(),
    li = positionLocal.x.add(0.5).toInt(),
    LA = lampAt.element(li),
    LC = lampIs.element(li),
    cr = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz,
    cu = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz,
    idx = attribute('position', 'vec3').x.add(0.5).toInt(),
    LP = lampAt.element(idx),
    LQ = lampIs.element(idx);
  hm.fog = false;
  hm.transparent = true;
  hm.depthWrite = false;
  hm.blending = AdditiveBlending;
  hm.positionNode = LP.xyz.add(cr.mul(uv().x).add(cu.mul(uv().y)).mul(LP.w.mul(1.5))).add(vec3(0, 0, 0.5));
  const rr = dot(uv(), uv());
  hm.colorNode = varying(vec3(LQ.x, LQ.x.mul(0.42), LQ.x.mul(0.22))).mul(pow(clamp(rr.oneMinus(), 0, 1), 3).mul(0.02));
  const halos = new Mesh(hg, hm);
  halos.frustumCulled = false;
  halos.renderOrder = 4;
  root.add(halos);

  // embers that rise out of the cup when he is home
  const rise = uniform(-1),
    share = uniform(1),
    E = Array.from({ length: 70 }, () => {
      const a = d() * 6.283,
        r = 0.95 * Math.sqrt(d());
      return { p: [LAMPS.cup.x + Math.cos(a) * r, 1.9, Math.sin(a) * r], r: 0.016 + 0.03 * d() * d(), k: d() };
    }),
    eg = balls(E, 0),
    em = new MeshBasicNodeMaterial(),
    own = attribute('own', 'vec2'),
    em4 = attribute('mid', 'vec4'),
    et = rise.sub(own.y.mul(4.5)).toVar(),
    life = et.div(own.x.mul(3).add(3.2)),
    alive = life
      .greaterThan(0)
      .and(life.lessThan(1))
      .and(own.x.lessThan(share))
      .select(sin(life.mul(3.1416)), float(0));
  em.fog = false;
  em.positionNode = positionLocal
    .sub(em4.xyz)
    .mul(alive)
    .add(em4.xyz)
    .add(
      vec3(
        sin(et.mul(1.3).add(own.x.mul(30)))
          .mul(0.3)
          .add(et.mul(own.x.sub(0.5)).mul(0.5)),
        et.mul(own.x.mul(0.5).add(0.55)),
        sin(et.mul(0.9).add(own.y.mul(20))).mul(0.3),
      ),
    );
  em.colorNode = rgb('#ffab52').mul(varying(alive).mul(2.2));
  const embers = new Mesh(eg, em);
  embers.frustumCulled = false;
  embers.visible = false;
  root.add(embers);

  // ---- how it all behaves
  const S = {
      near: 0,
      since: -1,
      welcome: [0, 0, 0],
      sq: 0,
      sv: 0,
      side: 0,
      sideV: 0,
      pose: -1,
      lean: [0, 0, 0],
      lit: [EMBER, EMBER, EMBER],
      calm: 0,
    },
    far = NAMES.map((n) => hyp(LAMPS[n].x - LAMPS.cup.x, (LAMPS[n].z - LAMPS.cup.z) * 0.6));
  let last = 0;
  return {
    root,
    S,
    update(w, f) {
      const h = w.hero,
        dt = f.dt,
        home = homeOf(w) > 0,
        close = home ? 1 : h.shell === 'shore' ? step3(4.2, 0.9, hyp(h.u - LAMPS.cup.x, (h.y - 1.5) * 0.8)) : 0;
      S.near = damp(S.near, close, 2.5, dt);
      for (const e of f.events) {
        if (
          e.id === 'jelly' &&
          (e.type === 'bounce' || e.type === 'land' || e.type === 'jump' || e.type === 'spring')
        ) {
          S.sv += e.type === 'jump' ? -3 : 5 + 5 * (e.power ?? 0.5);
          S.sideV += (h.u - 8.05) * 1.6;
        }
        if (e.type === 'home') S.since = 0;
      }
      if (home && S.since < 0) S.since = 0;
      if (!home) S.since = -1;
      if (S.since >= 0) S.since += dt;
      const T = S.since;
      // the cap: a spring. It moves all the time, we see it twelve times a second
      const on = w.things.find((t) => t.def.id === 'jelly')?.on ?? 0;
      S.sv += (-150 * (S.sq - on * 0.32) - 6.5 * S.sv) * dt;
      S.sq = lim(S.sq + S.sv * dt, -0.32, 0.5);
      S.sideV += (-120 * S.side - 5 * S.sideV) * dt;
      S.side = lim(S.side + S.sideV * dt, -0.4, 0.4);
      // one after another they bend down to look, and light up; then they settle, brighter than before
      // as many as he has brought of himself; the others still bend a little toward him
      const stalks = stalksFor(w.flags.brought ?? 0);
      share.value = [0.2, 0.45, 1][stalks - 1];
      for (let o = 0; o < 3; o++) {
        const i = o;
        S.welcome[i] = T < 0 ? 0 : damp(S.welcome[i], i < stalks ? 1 : 0, 5, dt);
        const rise = T < 0 ? 0 : step3(0.35 + o * APART, 1.0 + o * APART, T),
          flash = T < 0 || o >= stalks ? 0 : Math.exp(-(((T - FIRST_CHIME - 0.2 - o * APART) / 0.4) ** 2));
        S.lean[i] = damp(S.lean[i], S.near * 0.35 + rise * (0.25 + 0.65 * S.welcome[i]) - flash * 0.12, 6, dt);
        // they stand there as faint embers, a little warmer as he nears; each one he has earned blooms, one after the other with the chimes, and none ever sinks below how he found it
        const bloom = T < 0 || i >= stalks ? 0 : step3(0, 0.35, T - FIRST_CHIME - i * APART);
        S.lit[i] = EMBER * (1 + S.near * 0.6) + bloom * (2.1 + flash * 1.6);
      }
      if (f.beat !== S.pose) {
        S.pose = f.beat;
        const t = f.beat / 12;
        TALL.forEach(([, , c], i) => {
          const dx = LAMPS.cup.x - c[0],
            sway = 0.055 * Math.sin(t * 0.9 + i * 2.1) + 0.02 * Math.sin(t * 2.3 + i),
            l = S.lean[i];
          B[i].set(dx * 0.42 * l + sway, -0.42 * l, 0.62 * l + 0.03 * Math.sin(t * 0.7 + i), 0);
        });
        B[CAP].set(S.side + 0.012 * Math.sin(t * 1.1), 0, 0, S.sq + 0.012 * Math.sin(t * 1.7));
      }
      // light runs out from the cup, through every plant, over the water
      const R = T < 0 ? -9 : (T - 1.3) * 5.2,
        pulse = (dist) => (T < 0 ? 0 : 1.7 * Math.exp(-(((R - dist) / 2.2) ** 2)) + 0.45 * step3(-1, 2, R - dist));
      WAVE.r.value = R;
      WAVE.k.value = T < 1 ? 0 : (0.4 + 0.15 * stalks) * Math.exp(-Math.max(0, T - 2) * 0.34);
      const breath = (i) => 1 + 0.06 * Math.sin(f.t * 0.9 + i * 1.9);
      NAMES.forEach((n, i) => {
        const k = { one: 0, two: 1, three: 2 }[n];
        lampPower(
          n,
          k !== undefined
            ? S.lit[k] * breath(i) + 0.3 * pulse(far[i]) * S.welcome[k]
            : n === 'cup' || n === 'foot'
              ? (1.42 + 0.65 * S.near + (T < 0 ? 0 : 1.0 * Math.exp(-(((T - 0.35) / 0.4) ** 2)) + 0.35)) * breath(i)
              : n === 'cap'
                ? 1.38 * (breath(i) + pulse(far[i]))
                : n === 'tunnel' || n === 'mouth'
                  ? 1
                  : breath(i) + pulse(far[i]),
        );
      });
      TALL.forEach(([, , c, r], i) => {
        lampAt.array[NAMES.indexOf(['one', 'two', 'three'][i])].set(
          c[0] + B[i].x,
          c[1] + 0.12 + B[i].y,
          c[2] + B[i].z,
          LAMPS.one.reach,
        );
        W[i].x = S.lit[i] * breath(i) + 0.25 * pulse(2) * S.welcome[i];
      });
      W[CAP].x = 1 + pulse(far[NAMES.indexOf('cap')]) + Math.max(0, S.sq) * 1.6 + 0.06 * Math.sin(f.t * 1.2);
      W[4].x = 1 + pulse(8) * 0.6;
      cupGlow.value =
        1.55 +
        0.65 * S.near +
        (T < 0 ? 0 : 1.6 * Math.exp(-(((T - 0.35) / 0.45) ** 2)) + 0.4) +
        0.05 * Math.sin(f.t * 1.4);
      // the way on shows itself when the cup has done
      holeGlow.value = damp(holeGlow.value, T > 1.6 ? 1 : 0, 2.2, dt);
      lampPower('hole', holeGlow.value * breath(3));
      embers.visible = T > 0 && T < 14;
      rise.value = T;
    },
  };
}
