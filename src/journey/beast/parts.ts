/**
 * What the one with the eye is made of, wherever it is seen: its hide, its one great eye with two lids, and the stalk that carries it.
 * The cave shows only this much of it (../places/cave/eye.ts); draw.ts has the rest.
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Matrix3,
  Matrix4,
  Mesh,
  MeshPhysicalNodeMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp } from '../../core/math';
import { fbm } from '../sculpt';
import { LAYERS, MEAN } from '../materials/textures';
import { tri } from '../materials/matter';
import { bumpy } from '../materials/fine-relief';
const {
  acos,
  atan,
  attribute,
  clamp: clampn,
  cos,
  dot,
  exp,
  float,
  mix,
  normalLocal,
  normalView,
  normalize,
  positionLocal,
  pow,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
} = TSL as any;
const R = 1.0,
  DEG = Math.PI / 180;
const lin = (h) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};
/** A thick cap of clay over the ball: out, round its rolled edge, and back inside. */
export function cap(seed: number, thick = 0.27) {
  const nx = 72,
    rows = [],
    P = [],
    I = [],
    TH = 70 * DEG;
  for (let i = 0; i <= 40; i++) rows.push([(TH * i) / 40, 1]);
  for (let i = 1; i <= 8; i++) rows.push([TH, 1 - i / 8, i / 8]);
  for (let i = 1; i <= 5; i++) rows.push([TH * (1 - i / 6), 0]);
  for (const [th, k, roll] of rows)
    for (let j = 0; j <= nx; j++) {
      const a = (j / nx) * Math.PI * 2,
        x = Math.sin(a),
        z = Math.cos(a),
        b = roll === undefined ? 0 : Math.sin(roll * Math.PI) * 0.085,
        n = fbm(x * Math.sin(th) * 1.6 + seed, Math.cos(th) * 1.6, z * Math.sin(th) * 1.6, 3),
        fat = 1 + 0.3 * Math.exp(-(((th - TH) / 0.35) ** 2)),
        t = th + b + 0.05 * fbm(x * 1.4 + seed, 2, z * 1.4, 2) * (th / TH),
        r =
          R *
          (1.02 +
            thick *
              k *
              fat *
              (1 + 0.6 * n) *
              (1 - 0.42 * Math.exp(-(((th - 0.62 * TH - 0.16 * fbm(x * 1.2 + seed, 1, z * 1.2, 2)) / 0.07) ** 2))) +
            (k > 0.5 ? 0.012 * Math.min(1, th * 3) * fbm(x * 6 + seed, th * 5, z * 6, 2) : 0));
      P.push(Math.sin(t) * x * r, Math.cos(t) * r, Math.sin(t) * z * r);
    }
  const w = nx + 1;
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < nx; j++) {
      const a = i * w + j;
      I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < rows.length; i++) {
    const a = i * w,
      b = a + nx,
      v = new Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z);
    N.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}
/** `rest`: the clay is stuck to the shape as it was before it was stretched (the geometry's `rest`). `lit`: a place's own light, added to its glow (see eyeball). */
export function flesh(tint = '#78404c', size = 1.7, rest = false, lit = null) {
  const m = new MeshPhysicalNodeMaterial(),
    p = rest ? attribute('rest', 'vec3') : positionLocal,
    /** which way it looked then: the textures are laid on from there */ n = rest
      ? attribute('restN', 'vec3')
      : normalLocal,
    t = tri(p.div(size), n, float(LAYERS.indexOf('oxblood'))).toVar(),
    M = MEAN.oxblood.map((v) => v ** 2.2 + 0.02),
    c = lin(tint)
      .mul(mix(vec3(1), t.rgb.add(0.02).div(vec3(...M)), 0.6))
      .mul(mix(float(0.6), float(1.1), smoothstep(0.15, 0.6, t.a)))
      .toVar(),
    N = bumpy(p.div(size), n, float(LAYERS.indexOf('oxblood')), 0.03, positionLocal).toVar(),
    N2 = bumpy(p.div(0.55), n, float(LAYERS.indexOf('ochre')), 0.05, positionLocal).toVar(),
    t2 = tri(p.div(0.55), n, float(LAYERS.indexOf('ochre'))).toVar();
  m.colorNode = c.mul(mix(float(0.45), float(1), smoothstep(0.18, 0.42, t2.a)));
  m.normalNode = normalize(N.add(N2));
  m.clearcoatNormalNode = N2;
  m.roughnessNode = clampn(float(0.68).add(t.a.sub(0.5).mul(0.3)), 0.2, 1);
  m.clearcoatNode = smoothstep(0.4, 0.62, t2.a)
    .mul(smoothstep(0.25, 0.5, t.a))
    .mul(0.85);
  m.clearcoatRoughness = 0.22; // it shines in crumbs, not in a sheet
  if (lit) m.emissiveNode = lit.sunOn(c, N, 0.35);
  return m;
}
/** How much light gets to a place on the ball in under the lids: two lines, and how far it is from them. */
const under = (lids) => {
  if (!lids) return float(1);
  const d = lids.turn.mul(normalize(positionLocal)),
    x = acos(clampn(d.x.negate(), -1, 1))
      .mul(2 / Math.PI)
      .sub(1),
    up = atan(d.y, d.z),
    k = cos(x.mul(Math.PI / 2)),
    line = (r) => r.x.add(r.y.mul(x)).add(r.z.mul(x).mul(x)),
    /** the rolled edge stands a little further out than the line */ near = (a, w) => {
      const d = a.mul(k).sub(0.09);
      return smoothstep(-0.03, 0.07, d)
        .mul(0.35)
        .add(0.2)
        .add(smoothstep(0.02, w, d).mul(0.45));
    };
  return near(line(lids.hi).sub(up), 0.4).mul(near(up.sub(line(lids.lo)), 0.24));
};
/** The ball's clay, looking along z, and how wide its pupil is.
 * `lit`: light that a place makes itself (the cave: light.ts), as sunOn(colour, normal, wrap) and the colour of the sun that gets past it.
 * `lids`: where their rims are (see hooded), so that it is dark in under them. */
export function eyeball(lit = null, lids = null) {
  const pupil = uniform(1),
    m = new MeshPhysicalNodeMaterial(),
    t = tri(positionLocal.div(1.9), normalLocal, float(LAYERS.indexOf('eye'))).toVar(),
    t2 = tri(positionLocal.div(0.62), normalLocal, float(LAYERS.indexOf('eye'))).toVar(),
    M = MEAN.eye.map((v) => v ** 2.2 + 0.02);
  const ang = acos(clampn(normalize(positionLocal).z, -1, 1)),
    ragged = t2.a.sub(0.5).mul(0.075).add(t.a.sub(0.5).mul(0.1)),
    a = ang.add(ragged).sub(pupil.mul(0.36)).toVar(),
    hole = smoothstep(-0.012, 0.008, a).oneMinus(),
    ring = exp(pow(a.div(0.025), 2).negate()),
    clayC = lin('#ffdcb8')
      .mul(1.25)
      .mul(
        mix(
          vec3(1),
          t.rgb
            .add(0.02)
            .div(vec3(...M))
            .pow(vec3(1.7)),
          1,
        ),
      )
      .mul(
        mix(
          vec3(1),
          t2.rgb
            .add(0.02)
            .div(vec3(...M))
            .pow(vec3(1.6)),
          0.8,
        ),
      )
      .mul(mix(float(0.5), float(1.08), smoothstep(0.2, 0.6, t2.a)))
      .mul(float(1).sub(ring.mul(0.4)))
      .mul(float(1).sub(exp(a.max(0).div(-0.09)).mul(0.16)));
  // the pupil is clay as well: dark, dull, thumbed. One small wet spot is all that shines in it
  const blackC = lin('#3d2c22').mul(mix(float(0.45), float(1.25), smoothstep(0.25, 0.65, t2.a))),
    dim = under(lids).toVar(),
    c = mix(clayC, blackC, hole).mul(dim).toVar(),
    N = bumpy(positionLocal.div(1.1), normalLocal, float(LAYERS.indexOf('eye')), 0.05).toVar(),
    dry = float(1).sub(hole);
  m.colorNode = c;
  m.normalNode = N;
  m.roughnessNode = mix(float(0.5), float(0.82), hole).add(float(1).sub(dim).mul(0.3)).min(1);
  m.clearcoatNode = dry.mul(0.2).mul(dim);
  m.aoNode = dim;
  m.specularIntensityNode = dim.mul(hole.mul(-0.65).add(1));
  m.clearcoatNormalNode = N;
  m.clearcoatRoughness = 0.3;
  const place = lit
    ? lit.sunOn(c.mul(0.35), N, dry.mul(0.2)).add(
        c
          .mul(lit.sun)
          .mul(pow(float(1).sub(normalView.z.max(0)), 2.5))
          .mul(normalView.x.max(0))
          .mul(1.6),
      )
    : vec3(0);
  // the wet spot sits high in the pupil and goes where it goes, a little out of round
  const v = normalize(positionLocal).xy.div(sin(pupil.mul(0.36))),
    spot = v.sub(vec2(-0.3, 0.46)).mul(vec2(0.85, 1.15)).length().add(ragged.mul(0.4)),
    front = smoothstep(0, 0.1, positionLocal.z);
  m.emissiveNode = place.add(
    vec3(1, 0.93, 0.84)
      .mul(smoothstep(0.12, 0.17, spot).oneMinus())
      .mul(front)
      .mul(0.8)
      .mul(dim),
  );
  return { material: m, pupil };
}
/** The stalk: a thick wrinkled tube from outside to the back of the ball. Pushed together it is fat and full of folds, pulled out it is thin and smooth. */
export function stalk(skin) {
  const N = 110,
    M = 32,
    n = (N + 1) * (M + 1),
    pos = new Float32Array(n * 3),
    rest = new Float32Array(n * 3),
    restN = new Float32Array(n * 3),
    I = [];
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      rest.set([(i / N) * 4.2, Math.cos(a) * 0.42, Math.sin(a) * 0.42], (i * (M + 1) + j) * 3);
      restN.set([0, Math.cos(a), Math.sin(a)], (i * (M + 1) + j) * 3);
      if (i < N && j < M) {
        const q = i * (M + 1) + j;
        I.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1);
      }
    }
  const g = new BufferGeometry(),
    P = new BufferAttribute(pos, 3);
  g.setAttribute('position', P);
  g.setAttribute('rest', new BufferAttribute(rest, 3));
  g.setAttribute('restN', new BufferAttribute(restN, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const mesh = new Mesh(g, skin);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const p = new Vector3(),
    q = new Vector3(),
    dir = new Vector3(),
    side = new Vector3(),
    up = new Vector3(),
    mix3 = (o, a, b, c, d, t) => {
      const s = 1 - t;
      return o
        .copy(a)
        .multiplyScalar(s * s * s)
        .addScaledVector(b, 3 * s * s * t)
        .addScaledVector(c, 3 * s * t * t)
        .addScaledVector(d, t * t * t);
    },
    B = new Vector3(),
    C = new Vector3();
  return {
    mesh,
    /** From A to the back of the ball. bend: how it hangs through (-) or humps up (+); shiver: ripples running along it; lead: 0 leaves flat, 1/3 straight at it. */
    lay(A, end, bend, shiver, beat, lead = 0, fat = 1) {
      const long = Math.hypot(end.x - A.x, end.y - A.y),
        tight = clamp((long - 2.4) / 3, 0, 1);
      B.set(A.x + (end.x - A.x) * 0.42, A.y + (end.y - A.y) * lead + bend * 0.9, A.z + 0.4);
      C.set(end.x - (end.x - A.x) * 0.3, end.y - (end.y - A.y) * lead + bend * 0.7, end.z - 0.15);
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        mix3(p, A, B, C, end, t);
        mix3(q, A, B, C, end, Math.min(1, t + 0.01));
        mix3(dir, A, B, C, end, Math.max(0, t - 0.01));
        dir.subVectors(q, dir).normalize();
        side.set(0, 0, 1).addScaledVector(dir, -dir.z).normalize();
        up.crossVectors(side, dir);
        const fold = (1 - 0.75 * tight) * 0.075 * Math.sin(t * 58 + 0.8 * Math.sin(t * 13)),
          run = shiver * 0.05 * Math.sin(t * 24 - beat * 2.1),
          r =
            (0.52 - 0.17 * tight) * (1 - 0.22 * Math.sin(Math.PI * t) * tight) +
            fold +
            run +
            0.16 * Math.exp(-((1 - t) * 9));
        for (let j = 0; j <= M; j++) {
          const a = (j / M) * Math.PI * 2,
            k = r * fat * (1 + 0.05 * Math.sin(a * 3 + i * 0.4)),
            o = (i * (M + 1) + j) * 3;
          pos[o] = p.x + (up.x * Math.cos(a) + side.x * Math.sin(a)) * k;
          pos[o + 1] = p.y + (up.y * Math.cos(a) + side.y * Math.sin(a)) * k;
          pos[o + 2] = p.z + (up.z * Math.cos(a) + side.z * Math.sin(a)) * k;
        }
      }
      P.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}
/** How the lids stand, and how the eye looks out of them. Heights are degrees above the middle of the ball, x runs from its left corner (-1) to its right (+1), as we see it when it looks at us. */
export const LIDS = {
  /** upper rim: how high in the middle; how much higher at the right end; how much higher at both ends (a sagging lid; below 0 it is arched) */
  hi: 48,
  hiSlant: 0,
  hiBow: 0,
  /** and how far it stands out over the ball, like a brow (0..1) */ jut: 0,
  /** the same for the lower rim; pout: how far that lip is pushed out */
  lo: -48,
  loSlant: 0,
  loBow: 0,
  pout: 0,
  /** how hard it is screwed up: wrinkles that run away from the rims (0..1) */ knit: 0.2,
};
export type Lids = typeof LIDS;
const TAU = Math.PI * 2,
  bell = (x, w) => Math.exp(-((x / w) ** 2)),
  soft = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
/** The height of a rim at x. */
const rimAt = (mid, slant, bow, x) => mid + slant * x + bow * x * x;
/**
 * The eye with its hood: ball, both lids and the stalk. Lids and stalk are one skin without a seam, like a sock with a mouth cut in it: it comes up the stalk, swells round the ball,
 * and at the two rims it is rolled over and tucked in behind. It is laid anew once per beat; between two beats it costs nothing.
 *
 *   const E = hooded(flesh('#78404c', 1.7, true));  parent.add(E.root)
 *   Object.assign(E.lids, { hi: 20, hiSlant: -25, jut: 1 });  E.pupil.value = 0.7
 *   E.lay({ from, to, size, face, gaze, neck, knees })      all in the parent's own units
 *
 * The skin's material gets three attributes that stay with the clay however it is bent: `rest` (where it was, lying straight), `restN` (which way it looked then) and `lid` (0 stalk .. 1 lid).
 */
/** The stalk's radius at the most, for a ball of 1. */
const THICKEST = 0.44;
export function hooded(skin, lit = null) {
  const M = 72,
    TUBE = 84,
    HEAD = 38,
    ROLL = 8,
    IN = 3,
    ROWS = TUBE + HEAD + ROLL + IN,
    n = ROWS * M,
    pos = new Float32Array(n * 3),
    lidA = new Float32Array(n),
    I = [],
    lids: Lids = { ...LIDS },
    /** what each column ends at: a place on the upper rim, on the lower one, or a corner */ SIDE = 5,
    cols = Array.from({ length: M }, (_, j) => {
      const h = M / 2,
        a = (j + SIDE) % M,
        lower = a < h,
        k = a % h;
      // j: 0 is the right corner, a quarter round the lower rim, half the left corner, three quarters the upper rim
      if (k < 2 * SIDE + 1)
        return { s: lower ? 1 : 0, side: ((k / (2 * SIDE)) * 2 - 1) * (lower ? 1 : -1), low: false };
      const f = (k - 2 * SIDE) / (h - 2 * SIDE),
        s = f - 0.045 * Math.sin(TAU * f);
      return { s: lower ? 1 - s : s, side: 0, low: lower };
    }),
    cosA = cols.map((_, j) => Math.cos((j / M) * TAU)),
    sinA = cols.map((_, j) => Math.sin((j / M) * TAU)),
    /** its lumps, once and for all */ lump = new Float32Array(n),
    fine = new Float32Array(n);
  for (let i = 0; i < ROWS; i++)
    for (let j = 0; j < M; j++) {
      const q = i * M + j,
        k = i < TUBE ? 1.3 : 2;
      lump[q] = fbm(cosA[j] * k + 3, sinA[j] * k, i * 0.075, 3);
      fine[q] = fbm(cosA[j] * 5 + 9, sinA[j] * 5, i * 0.11, 2);
      if (i < ROWS - 1) {
        const r = i * M + ((j + 1) % M);
        I.push(q, q + M, r, r, q + M, r + M);
      }
    }
  const g = new BufferGeometry(),
    P = new BufferAttribute(pos, 3);
  g.setAttribute('position', P);
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3));
  g.setIndex(I);
  const mesh = new Mesh(g, skin),
    head = new Group(),
    shade = {
      turn: uniform(new Matrix3()),
      hi: uniform(new Vector3()),
      lo: uniform(new Vector3()),
    },
    { material, pupil } = eyeball(lit, shade),
    ball = new Mesh(new SphereGeometry(R, 64, 44), material),
    root = new Group();
  head.add(ball);
  root.add(mesh, head);
  for (const q of [mesh, ball]) {
    q.frustumCulled = false;
    q.castShadow = q.receiveShadow = true;
  }
  const C = new Vector3(),
    K = new Vector3(),
    es = new Vector3(),
    ep = new Vector3(),
    v = new Vector3(),
    w = new Vector3(),
    T = new Vector3(),
    T0 = new Vector3(),
    A = new Vector3(),
    B = new Vector3(),
    E = new Vector3(),
    bend = new Vector3(),
    Q = new Quaternion(),
    Qi = new Quaternion(),
    line = Array.from({ length: TUBE }, () => new Vector3()),
    sides = Array.from({ length: TUBE }, () => new Vector3()),
    FINE = 160,
    path = Array.from({ length: FINE + 1 }, () => new Vector3()),
    along = new Float32Array(FINE + 1),
    squash = new Vector3(1, 1, 1);
  /** Out of the ball's own frame into the parent's. */
  const out = (p) => p.applyQuaternion(Q).multiply(squash).add(C),
    turn = (p) => p.applyQuaternion(Q).multiply(squash);
  /** from: where the stalk begins. to: the middle of the ball. size: the ball's radius. face: which way the lids open. gaze: which way the pupil looks (in the parent's frame, both).
   * neck: a direction, from the ball to where the stalk joins it: behind, below, or over the top. knees: places the stalk goes by.
   * thick: the stalk's radius at the start and in the middle, for a ball of 1. folds: how deep its rings are (0 pulled straight .. 1 pushed together). run, beat: a shiver along it. */
  const lay = ({
    from,
    to,
    size = 1,
    scale = null,
    face,
    gaze = face,
    neck,
    knees = [],
    thick = [0.46, 0.38],
    folds = 0.5,
    run = 0,
    beat = 0,
  }) => {
    C.copy(to);
    Q.copy(face);
    Qi.copy(Q).invert();
    squash.set(1, 1, 1);
    if (scale) squash.copy(scale);
    squash.multiplyScalar(size);
    const D = DEG,
      L = lids;
    // where the stalk joins it, in the ball's frame: never in its mouth, never at a corner
    K.copy(neck).normalize().applyQuaternion(Qi);
    const sk = clamp(Math.acos(clamp(-K.x, -1, 1)) / Math.PI, 0.24, 0.76),
      top = Math.max(L.hi, L.lo) * D,
      low = Math.min(L.hi, L.lo) * D;
    let pk = Math.atan2(K.y, K.z);
    if (pk < (top + low) / 2) pk += TAU;
    pk = clamp(pk, top + 0.98, TAU + low - 0.98);
    const dirOf = (o, p, s) => {
      const q = Math.sin(Math.PI * s);
      return o.set(-Math.cos(Math.PI * s), q * Math.sin(p), q * Math.cos(p));
    };
    dirOf(K, pk, sk);
    es.set(Math.sin(Math.PI * sk), Math.cos(Math.PI * sk) * Math.sin(pk), Math.cos(Math.PI * sk) * Math.cos(pk));
    ep.set(0, Math.cos(pk), -Math.sin(pk));
    // The head has to read as a ball on a stalk, in black as well: it is always much wider than what carries it, and the stalk is nipped in where it joins.
    // (With a thick straight stalk and shut lids the outline turns rude. Do not take these limits away.)
    const slim = Math.min(thick[1], THICKEST),
      girth = Math.min(slim * 0.86, 0.36),
      off = 1.12,
      hole = girth * 0.87;
    // the stalk's line, evenly spaced
    E.copy(K).multiplyScalar(off);
    out(E);
    v.copy(K).multiplyScalar(off + 0.4);
    out(v);
    const pts = [from, from, from, ...knees, v, E, E, E],
      parts = pts.length - 3;
    // drawn towards its knees, not through them: that is always one soft line
    const spline = (t, o) => {
      const i = Math.min(parts - 1, Math.floor(t * parts)),
        u = t * parts - i,
        a = 1 - u;
      return o
        .copy(pts[i])
        .multiplyScalar((a * a * a) / 6)
        .addScaledVector(pts[i + 1], (3 * u * u * u - 6 * u * u + 4) / 6)
        .addScaledVector(pts[i + 2], (-3 * u * u * u + 3 * u * u + 3 * u + 1) / 6)
        .addScaledVector(pts[i + 3], (u * u * u) / 6);
    };
    let long = 0;
    for (let i = 0; i <= FINE; i++) {
      spline(i / FINE, path[i]);
      if (i) long += path[i].distanceTo(path[i - 1]);
      along[i] = long;
    }
    for (let i = 0, k = 0; i < TUBE; i++) {
      const at = (long * i) / (TUBE - 1);
      while (k < FINE - 1 && along[k + 1] < at) k++;
      line[i].lerpVectors(path[k], path[k + 1], clamp((at - along[k]) / (along[k + 1] - along[k] || 1), 0, 1));
    }
    // clay does not kink: the bends spread
    for (let pass = 0; pass < 24; pass++)
      for (let i = 1; i < TUBE - 3; i++)
        line[i]
          .multiplyScalar(0.5)
          .addScaledVector(line[i - 1], 0.25)
          .addScaledVector(line[i + 1], 0.25);
    // which way is `side` all along it: carried back from the ball without a twist, and what is left over is spread
    T0.copy(K);
    turn(T0).negate().normalize();
    A.copy(es);
    turn(A).addScaledVector(T0, -A.dot(T0)).normalize();
    sides[TUBE - 1].copy(A);
    for (let i = TUBE - 2; i >= 0; i--) {
      T.subVectors(line[i + 1], line[Math.max(0, i - 1)]).normalize();
      sides[i]
        .copy(sides[i + 1])
        .addScaledVector(T, -sides[i + 1].dot(T))
        .normalize();
    }
    T.subVectors(line[1], line[0]).normalize();
    A.set(0, 0, 1).addScaledVector(T, -T.z).normalize();
    B.crossVectors(T, A);
    const twist = Math.atan2(sides[0].dot(B), sides[0].dot(A));
    // (is the way round the same at the ball and along the stalk?)
    v.copy(ep);
    turn(v);
    B.crossVectors(T0, sides[TUBE - 1]);
    const hand = v.dot(B) > 0 ? 1 : -1;
    for (let i = 0; i < TUBE; i++) {
      const t = i / (TUBE - 1);
      T.subVectors(line[Math.min(TUBE - 1, i + 1)], line[Math.max(0, i - 1)]).normalize();
      if (i === TUBE - 1) T.copy(T0);
      const a = -twist * (1 - t) ** 1.5,
        c = Math.cos(a),
        s = Math.sin(a);
      A.copy(sides[i]);
      B.crossVectors(T, A);
      v.copy(A).multiplyScalar(c).addScaledVector(B, s);
      B.crossVectors(T, v).multiplyScalar(hand);
      // inside a tight bend there is room for only so much of it
      bend
        .copy(line[Math.min(TUBE - 1, i + 2)])
        .add(line[Math.max(0, i - 2)])
        .addScaledVector(line[i], -2);
      const step = line[Math.min(TUBE - 1, i + 2)].distanceTo(line[Math.max(0, i - 2)]) / 2 || 1,
        full = i > 1 && i < TUBE - 2 ? 1 : 0;
      bend.addScaledVector(T, -bend.dot(T)).multiplyScalar(full / (step * step));
      const mid = thick[0] + (slim - thick[0]) * soft(0, 0.5, t),
        r0 = mid + (girth - mid) * soft(0.75, 0.1, (long * (1 - t)) / size);
      for (let j = 0; j < M; j++) {
        const q = i * M + j,
          l = lump[q],
          x = t * 11 + 0.3 * Math.sin(t * 19) + 0.7 * l + 0.34 * sinA[j] - 0.3 * cosA[j],
          x2 = t * 27 + 0.8 * l + 0.5 * cosA[j],
          /** rings: fat rolls with sharp lines between them, and finer ones on top */ line1 = x - Math.floor(x),
          line2 = x2 - Math.floor(x2),
          ring =
            bell(Math.min(line1, 1 - line1), 0.13) * (0.7 + 0.6 * clamp(0.5 + fine[q] * 2, 0, 1)) +
            0.5 * bell(Math.min(line2, 1 - line2), 0.22) * (0.4 + 0.6 * clamp(0.5 - fine[q] * 2.4, 0, 1)),
          r =
            size *
            r0 *
            (1 +
              0.05 * l +
              (0.05 + 0.13 * folds) * Math.sin(line1 * Math.PI) -
              (0.045 + 0.09 * folds) * ring +
              0.02 * fine[q] +
              run * 0.07 * Math.sin(t * 24 - beat * 2.1)),
          o = q * 3;
        w.copy(v)
          .multiplyScalar(cosA[j] * r)
          .addScaledVector(B, sinA[j] * r);
        const inner = w.dot(bend);
        if (inner > 0.6) w.multiplyScalar((0.6 + 0.35 * (1 - Math.exp((0.6 - inner) / 0.35))) / inner);
        w.add(line[i]);
        // where it goes close by the ball it is pushed aside, never into it
        const near = Math.hypot((w.x - C.x) / squash.x, (w.y - C.y) / squash.y, (w.z - C.z) / squash.z);
        if (near < 1.1)
          w.sub(C)
            .multiplyScalar(1.1 / Math.max(near, 0.2))
            .add(C);
        pos[o] = w.x;
        pos[o + 1] = w.y;
        pos[o + 2] = w.z;
      }
    }
    // the hood
    /** how hard it is squeezed shut: the closer the rims, the more its face screws up */ const crush =
        1 - soft(4, 34, L.hi - L.lo),
      jut = Math.max(L.jut, 0.85 * crush),
      pout = Math.max(L.pout, 0.9 * crush),
      knit = Math.max(L.knit, crush),
      openHi = (72 - L.hi) * D,
      openLo = (L.lo + 74) * D;
    for (let j = 0; j < M; j++) {
      const c = cols[j],
        x = c.s * 2 - 1,
        q1 = Math.sin(Math.PI * c.s),
        thin = 0.72 + 0.28 * q1;
      let hi = rimAt(L.hi, L.hiSlant, L.hiBow, x) * D,
        lo = rimAt(L.lo, L.loSlant, L.loBow, x) * D;
      const wave = crush * q1 * (7 * Math.sin(x * 5.2 + 0.7) + 3.5 * Math.sin(x * 12.5)) * D,
        tu = (0.17 + 0.08 * jut * q1) * thin,
        tl = (0.15 + 0.07 * pout * q1) * thin,
        gap = (tu + tl) * 0.46;
      if (hi - lo < gap) {
        const m = hi * 0.35 + lo * 0.65;
        hi = m + gap * 0.55;
        lo = m - gap * 0.45;
      } // they meet, and press on each other
      hi += wave;
      lo += wave;
      hi = Math.min(hi, 84 * D);
      lo = Math.max(lo, -84 * D);
      const end = c.low
          ? TAU + lo
          : c.side
            ? hi + (TAU + lo - hi) * (c.side * 0.5 + 0.5)
            : c.s === 0 || c.s === 1
              ? hi + (TAU + lo - hi) * 0.5
              : hi,
        upper = !c.low && c.s > 0 && c.s < 1,
        s0 = sk + (cosA[j] * hole) / Math.PI,
        p0 = pk + (sinA[j] * hole) / Math.sin(Math.PI * sk),
        t0 = upper ? tu : c.low ? tl : (tu + tl) * 0.5,
        far = q1 ** 0.6;
      let p = 0,
        s = 0,
        t = 0;
      for (let i = 0; i < HEAD; i++) {
        const f = (i + 1) / HEAD,
          k = 1 - (1 - f) ** 1.25,
          q = (TUBE + i) * M + j,
          o = q * 3;
        p = p0 + (end - p0) * k;
        s = s0 + (c.s - s0) * k;
        const d = Math.hypot((end - p) * Math.sin(Math.PI * s), (c.s - s) * Math.PI),
          /** the fold the lid goes in under: it stays where it is, and the lid slides out of it */ dc = upper
            ? Math.max(0.3, openHi)
            : Math.max(0.34, openLo),
          fold = (upper ? 1 : c.low ? 0.7 : 0) * far,
          bunch = upper ? soft(20, 65, L.hi) : c.low ? soft(-20, -65, L.lo) : 0;
        t =
          t0 * (1 + 0.24 * bell(d, 0.17)) +
          0.05 * soft(0.2, 1.4, d) +
          fold * (0.13 * soft(dc - 0.05, dc + 0.12, d) * bell(Math.max(0, d - dc), 0.6) - 0.15 * bell(d - dc, 0.06)) +
          // the skin bunches where it is pushed back
          fold * bunch * 0.02 * Math.sin((d - dc) * 21 + 1.5 * lump[q]) * soft(dc, dc + 0.15, d) * bell(d - dc, 0.55) +
          (upper ? 0.3 * jut * bell(d, 0.6) : c.low ? 0.26 * pout * bell(d, 0.5) : 0) * q1 ** 0.8 +
          // squeezed: the lower lip crumples, and thick folds lie round the line, one behind the other
          crush *
            far *
            ((c.low ? 0.07 * bell(d - 0.1, 0.16) * Math.sin(c.s * 31 + 3 * fine[q]) : 0) -
              0.17 * bell(d - 0.36 - 0.05 * Math.sin(c.s * 11), 0.06) -
              0.21 * bell(d - 0.66 - 0.08 * Math.sin(c.s * 8 + 1), 0.075) -
              0.16 * bell(d - 1 + 0.08 * Math.sin(c.s * 7), 0.08) +
              0.09 * soft(0.1, 0.3, d) * soft(1.3, 0.9, d)) +
          0.075 * lump[q] * soft(0.05, 0.4, d) +
          0.02 * fine[q] +
          // and wrinkles run away from the rim
          (0.012 + 0.07 * knit + 0.04 * crush) *
            far *
            bell(d - 0.42, 0.42) *
            Math.sin(c.s * 58 + 5 * lump[q] + d * 2) *
            (0.5 + fine[q]);
        dirOf(v, p, s).multiplyScalar(1 + Math.max(0.06, t));
        // out of the stalk, swelling
        const b = soft(-0.12, 0.62, f);
        if (b < 1) {
          w.copy(K)
            .multiplyScalar(off - 0.8 * f)
            .addScaledVector(es, cosA[j] * girth * (1 + 0.12 * lump[q] + 0.12 * f))
            .addScaledVector(ep, sinA[j] * girth * (1 + 0.12 * lump[q] + 0.12 * f));
          v.lerp(w, 1 - b);
          const l = v.length();
          if (l < 1.07) v.multiplyScalar(1.07 / l);
        }
        out(v);
        pos[o] = v.x;
        pos[o + 1] = v.y;
        pos[o + 2] = v.z;
      }
      // over the edge and back in
      const push = (upper ? -1 : c.low ? 1 : 0) * soft(0, 0.3, q1),
        tt = Math.max(0.06, t);
      for (let i = 0; i < ROLL + IN; i++) {
        const a = Math.min(1, (i + 1) / ROLL) * Math.PI,
          back = Math.max(0, i + 1 - ROLL) / IN,
          r = 1 + (tt / 2) * (1 + Math.cos(a)) - 0.004 - 0.05 * back,
          // however far it stands out, its edge is only so thick
          e = Math.min(tt, 0.3) * 0.5 * Math.sin(a) - 0.2 * back,
          o = ((TUBE + HEAD + i) * M + j) * 3;
        dirOf(v, end + (push * e) / Math.max(0.3, q1) / r, c.s).multiplyScalar(r);
        out(v);
        pos[o] = v.x;
        pos[o + 1] = v.y;
        pos[o + 2] = v.z;
      }
    }
    P.needsUpdate = true;
    g.computeVertexNormals();
    g.attributes.normal.needsUpdate = true;
    head.position.copy(C);
    head.scale.copy(squash);
    ball.quaternion.copy(gaze);
    // (seen from the front, an edge that stands out hides a little more than it covers)
    shade.turn.value.setFromMatrix4(M4.makeRotationFromQuaternion(Qi.multiply(gaze)));
    shade.hi.value.set(L.hi * D - 0.06 - 0.16 * L.jut, L.hiSlant * D, L.hiBow * D);
    shade.lo.value.set(L.lo * D + 0.04 + 0.1 * L.pout, L.loSlant * D, L.loBow * D);
  };
  // its clay remembers how it lay when it was straight
  for (let i = 0; i < ROWS; i++) lidA.fill(soft(TUBE + HEAD * 0.42, TUBE + HEAD * 0.72, i), i * M, (i + 1) * M);
  g.setAttribute('lid', new BufferAttribute(lidA, 1));
  lay({
    from: new Vector3(0, 0, 0),
    to: new Vector3(5.6, 0, 0),
    face: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2),
    neck: new Vector3(-1, 0, 0),
    folds: 0.2,
  });
  g.setAttribute('rest', new BufferAttribute(pos.slice(), 3));
  g.setAttribute('restN', new BufferAttribute(g.attributes.normal.array.slice(), 3));
  /** A place on the edge of a lid as it lies now, in the parent's units: x from its left corner (-1) to its right (1), r from the middle of the ball. For a tear. */
  const rim = (x, isUpper, o = new Vector3(), r = 1.12) => {
    const L = lids,
      p = (isUpper ? rimAt(L.hi, L.hiSlant, L.hiBow, x) : rimAt(L.lo, L.loSlant, L.loBow, x)) * DEG,
      q = Math.cos((x * Math.PI) / 2);
    return out(o.set(Math.sin((x * Math.PI) / 2), q * Math.sin(p), q * Math.cos(p)).multiplyScalar(r));
  };
  /** Its outline: how many times wider than the stalk close behind it the head is, across the stalk, as laid. */
  const headed = () => {
    const wide = (a, b) => {
      let least = 1e9,
        most = -1e9;
      for (let i = a * M; i < b * M; i++) {
        const y = w.fromArray(pos, i * 3).dot(v);
        least = Math.min(least, y);
        most = Math.max(most, y);
      }
      return most - least;
    };
    // square to the stalk, in the plane of the picture
    v.subVectors(C, line[TUBE - 9]);
    v.set(-v.y, v.x, 0).normalize();
    const head = wide(TUBE + HEAD / 2, TUBE + HEAD);
    // the thickest ring of the last stretch: a bend cannot flatter it
    let neck = 0;
    for (let i = TUBE - 14; i < TUBE; i++)
      for (let j = 0; j < M / 2; j++)
        neck = Math.max(neck, w.fromArray(pos, (i * M + j) * 3).distanceTo(T.fromArray(pos, (i * M + j + M / 2) * 3)));
    return head / neck;
  };
  /** How far apart the two edges really are in the middle, as laid. */
  const gape = () => {
    const row = (TUBE + HEAD + ROLL / 2 - 1) * M;
    v.fromArray(pos, (row + M / 4) * 3);
    return v.distanceTo(w.fromArray(pos, (row + (3 * M) / 4) * 3)) / squash.y;
  };
  return {
    root,
    mesh,
    ball,
    lids,
    pupil,
    lay,
    rim,
    gape,
    headed,
    /** columns, and how many points lie outside */ around: M,
    outside: (TUBE + HEAD) * M,
  };
}
const M4 = new Matrix4();
