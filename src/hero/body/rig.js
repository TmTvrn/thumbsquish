// Turns a pose (a flat set of numbers) into bone matrices, lip curves and occluder spheres. From the acting test, with what a game needs
// on top: eyes that keep their size while he shrinks (eyeK), hands that hold on to a place in the room (arm.pin), and a last shear of
// everything together (roll, str) that leaves his eyes round.
import * as D from './skeleton.js';
import { flatness, flatRest, rim } from './pancake.js';
const {
  v3,
  v4,
  new3,
  new4,
  add,
  sub,
  mul,
  dot,
  len,
  unit,
  cross,
  clamp,
  sstep,
  DEG,
  EYES,
  ARMS,
  TAIL,
  TEETH,
  TONGUE,
  SPINE,
  NB,
} = D;

// ---------------------------------------------------------------- small rotations (row-major 3x3) and quaternions [x, y, z, w]
export const qId = [0, 0, 0, 1];
const RIGHT = [1, 0, 0],
  UP = [0, 1, 0],
  FRONT = [0, 0, 1],
  AXES = [RIGHT, UP, FRONT];
export const qMul = (a, b) => {
  const o = new4();
  o[0] = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1];
  o[1] = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0];
  o[2] = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3];
  o[3] = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2];
  return o;
};
export const qAxis = (ax, a) => {
  const s = Math.sin(a / 2);
  const o = new4();
  o[0] = ax[0] * s;
  o[1] = ax[1] * s;
  o[2] = ax[2] * s;
  o[3] = Math.cos(a / 2);
  return o;
};
export const qInv = (q) => {
  const o = new4();
  o[0] = -q[0];
  o[1] = -q[1];
  o[2] = -q[2];
  o[3] = q[3];
  return o;
};
export const qRot = (q, v) => {
  const x = q[0],
    y = q[1],
    z = q[2],
    w = q[3],
    tx = 2 * (y * v[2] - z * v[1]),
    ty = 2 * (z * v[0] - x * v[2]),
    tz = 2 * (x * v[1] - y * v[0]);
  const o = new3();
  o[0] = v[0] + w * tx + y * tz - z * ty;
  o[1] = v[1] + w * ty + z * tx - x * tz;
  o[2] = v[2] + w * tz + x * ty - y * tx;
  return o;
};
export const qNorm = (q) => {
  const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
  const o = new4();
  o[0] = q[0] / l;
  o[1] = q[1] / l;
  o[2] = q[2] / l;
  o[3] = q[3] / l;
  return o;
};
export const qSlerp = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  d = Math.min(1, d * s);
  if (d > 0.9995)
    return qNorm(
      v4(
        a[0] + (b[0] * s - a[0]) * t,
        a[1] + (b[1] * s - a[1]) * t,
        a[2] + (b[2] * s - a[2]) * t,
        a[3] + (b[3] * s - a[3]) * t,
      ),
    );
  const o = Math.acos(d),
    so = Math.sin(o),
    x = Math.sin((1 - t) * o) / so,
    y = (s * Math.sin(t * o)) / so;
  return v4(a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y, a[3] * x + b[3] * y);
};
/** The rotation taking unit vector a to unit vector b the short way. */
export const qFromTo = (a, b) => {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (d < -0.9999) return qAxis(unit(cross(a, Math.abs(a[0]) < 0.9 ? RIGHT : UP)), Math.PI);
  const o = new4(),
    x = a[1] * b[2] - a[2] * b[1],
    y = a[2] * b[0] - a[0] * b[2],
    z = a[0] * b[1] - a[1] * b[0],
    l = Math.sqrt(x * x + y * y + z * z + (1 + d) * (1 + d)) || 1;
  o[0] = x / l;
  o[1] = y / l;
  o[2] = z / l;
  o[3] = (1 + d) / l;
  return o;
};
/** From a rotation given by its columns. */
export const qCols = (x, y, z) => {
  const t = x[0] + y[1] + z[2];
  let q;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    q = v4((y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4);
  } else if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    q = v4(s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s);
  } else if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    q = v4((y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s);
  } else {
    const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
    q = v4((z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s);
  }
  return qNorm(q);
};
/** The rotation taking the orthonormal frame (a, b) to (a2, b2). */
export const qFrame = (a, b, a2, b2) => qMul(qCols(a2, b2, cross(a2, b2)), qInv(qCols(a, b, cross(a, b))));

const M = new Float32Array(NB * 12); // rows of 3x4 matrices
export const bones = M;
/** bone i := T(pos) R(q) S(scale along axis `ax`, `rad` across it) T(-rest) */
const SCALE = new Float64Array(2),
  setBone = (i, rest, pos, q, axis, along, rad) => {
    SCALE[0] = along;
    SCALE[1] = rad;
    writeBone(i, rest, pos, q, axis);
  };
function writeBone(i, rest, pos, q, axis) {
  const along = SCALE[0],
    rad = SCALE[1];
  // written out: this runs for every bone of every drawing
  const o = i * 12,
    x = q[0],
    y = q[1],
    z = q[2],
    w = q[3],
    k = along - rad;
  let p0 = pos[0],
    p1 = pos[1],
    p2 = pos[2];
  for (let e = 0; e < 3; e++) {
    const f = k * axis[e],
      v0 = axis[0] * f + (e === 0 ? rad : 0),
      v1 = axis[1] * f + (e === 1 ? rad : 0),
      v2 = axis[2] * f + (e === 2 ? rad : 0),
      tx = 2 * (y * v2 - z * v1),
      ty = 2 * (z * v0 - x * v2),
      tz = 2 * (x * v1 - y * v0);
    const c0 = v0 + w * tx + y * tz - z * ty,
      c1 = v1 + w * ty + z * tx - x * tz,
      c2 = v2 + w * tz + x * ty - y * tx,
      u = rest[e];
    M[o + e] = c0;
    M[o + 4 + e] = c1;
    M[o + 8 + e] = c2;
    p0 -= c0 * u;
    p1 -= c1 * u;
    p2 -= c2 * u;
  }
  M[o + 3] = p0;
  M[o + 7] = p1;
  M[o + 11] = p2;
}
const applyR = (o, r, p) => M[o + r * 4] * p[0] + M[o + r * 4 + 1] * p[1] + M[o + r * 4 + 2] * p[2] + M[o + r * 4 + 3];
const applyM = (b, p) => {
  const o = new3();
  for (let r = 0; r < 3; r++) {
    const k = b + r * 4;
    o[r] = M[k] * p[0] + M[k + 1] * p[1] + M[k + 2] * p[2] + M[k + 3];
  }
  return o;
};
/** Where the dome carries a rest point, and how it turns the things stuck there. */
const FLAT = new Map();
let FL = 0; // FL: how flat he is in this pose
const BODIES = Array.from({ length: 16 }, () => ({ p: null, q: null, X: [0, 0, 0], Y: [0, 0, 0], Z: [0, 0, 0] }));
let bodyAt = 0; // used round and round: nobody holds more than a few at once
const WB = new Int32Array(3),
  WK = new Float64Array(3);
let WN = 0;
/** The three bones of the spine that carry a height t, as D.chainWeights has them, without a list. */
function spineAt(t) {
  const x = clamp(t, 0, 1) * (SPINE.n - 1),
    i = Math.round(x),
    f = x - i;
  WN = 0;
  for (let j = -1; j <= 1; j++) {
    const w = j < 0 ? 0.5 * (0.5 - f) ** 2 : j ? 0.5 * (0.5 + f) ** 2 : 0.75 - f * f;
    if (w > 1e-4) {
      WB[WN] = SPINE.first + clamp(i + j, 0, SPINE.n - 1);
      WK[WN++] = w;
    }
  }
}
export function onBody(p, key = p) {
  const b = BODIES[bodyAt++ & 15],
    q = v3(0, 0, 0),
    X = b.X,
    Y = b.Y,
    Z = b.Z;
  let s = 0;
  for (let r = 0; r < 3; r++) X[r] = Y[r] = Z[r] = 0;
  spineAt(p[1] / SPINE.len);
  if (FL > 0) {
    let f = FLAT.get(key);
    if (!f) {
      const g = sub(flatRest(key).p, key);
      FLAT.set(key, (f = [g[0], g[1], g[2]]));
    }
    p = add(p, mul(f, FL));
  }
  for (let k = 0; k < WN; k++) {
    const o = WB[k] * 12,
      w = WK[k];
    s += w;
    for (let r = 0; r < 3; r++) {
      const k_ = o + r * 4;
      q[r] += w * (M[k_] * p[0] + M[k_ + 1] * p[1] + M[k_ + 2] * p[2] + M[k_ + 3]);
      X[r] += w * M[o + r * 4];
      Y[r] += w * M[o + r * 4 + 1];
      Z[r] += w * M[o + r * 4 + 2];
    }
  }
  const y = unit(Y),
    x = unit(sub(X, mul(y, dot(X, y))));
  b.p = mul(q, 1 / s);
  b.q = qCols(x, y, cross(x, y));
  return b;
}

/** A place on the rim of the pancake, carried along by the spine. */
function onRim(az, a, out) {
  const f = rim(az, a, out),
    p = v3(0, 0, 0);
  let s = 0;
  spineAt(0.2);
  for (let k = 0; k < WN; k++) {
    const w = WK[k];
    s += w;
    for (let r = 0; r < 3; r++) p[r] += w * applyR(WB[k] * 12, r, f.p);
  }
  const qb = onBody(LOW).q;
  return { p: mul(p, 1 / s), n: qRot(qb, f.n), t: qRot(qb, f.t) };
}

// ---------------------------------------------------------------- the tail's coil: curvature traced from the reference
const COILTH = (() => {
  // tangent angle at each bone of the tail, in the plane (tail direction, up)
  const P = D.COIL.map(([x, y]) => [(x - 320) / 100, (320 - y) / 100]),
    S = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[i],
      c = P[i + 1],
      d = P[Math.min(P.length - 1, i + 2)];
    for (let j = 0; j < 20; j++) {
      const t = j / 20;
      S.push(
        [0, 1].map(
          (e) =>
            0.5 *
            (2 * b[e] +
              (c[e] - a[e]) * t +
              (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t +
              (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3),
        ),
      );
    }
  }
  S.push(P.at(-1));
  const L = [0];
  for (let i = 1; i < S.length; i++) L.push(L[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]));
  const total = L.at(-1),
    th = [];
  let prev = 0;
  for (let i = 1; i < S.length; i++) {
    let a = Math.atan2(S[i][1] - S[i - 1][1], S[i][0] - S[i - 1][0]);
    while (a - prev > Math.PI) a -= 2 * Math.PI;
    while (a - prev < -Math.PI) a += 2 * Math.PI;
    th.push([(L[i] + L[i - 1]) / 2, a]);
    prev = a;
  }
  const at = (s) => D.table(th, s),
    N = 200,
    sm = (s) => {
      let v = 0,
        w = 0;
      for (let k = -6; k <= 6; k++) {
        const g = Math.exp(-((k / 3) ** 2));
        v += g * at(clamp(s + k * 0.026, 0, total));
        w += g;
      }
      return v / w;
    };
  return {
    total,
    th: Array.from({ length: N + 1 }, (_, i) => sm((i / N) * total)),
    at(s) {
      const x = clamp(s / this.total, 0, 1) * N,
        i = Math.min(N - 1, Math.floor(x));
      return this.th[i] + (this.th[i + 1] - this.th[i]) * (x - i);
    },
  };
})();
const SNUG = 0.9,
  PLUG = 0.95; // how tight a bend the tail takes before it thins (bend x radius), and how fat its tip stays in the coil
const TUP = unit(sub([0, 1, 0], mul(TAIL.dir, TAIL.dir[1]))),
  TZ = cross(TAIL.dir, TUP);

// ---------------------------------------------------------------- a sausage of bones along a curve
/** Bones i0..i1 of a chain along a cubic Bezier, frames carried along it without twist, then turned to meet qEnd. */
const CURVE = Array.from({ length: 25 }, () => [0.5, 0.5, 0.5]),
  RUN = new Float64Array(25),
  FRAMES = Array.from({ length: 12 }, () => ({ p: null, q: null, t: null })),
  TUBE = { st: 0.5, rad: 0.5, tw: 0.5, long: 0.5, fat: 0.5, F: FRAMES }; // one at a time
/** p + v times the number in REG. */
const REG = new Float64Array(1),
  far = (p, v) => {
    const o = new3(),
      s = REG[0];
    o[0] = p[0] + v[0] * s;
    o[1] = p[1] + v[1] * s;
    o[2] = p[2] + v[2] * s;
    return o;
  };
const QA = [0.5, 0.5, 0.5, 0.5],
  leg = (P, i, j) => {
    const a = P[i],
      b = P[j],
      o = new3(),
      x = a[0] - b[0],
      y = a[1] - b[1],
      z = a[2] - b[2],
      l = Math.sqrt(x * x + y * y + z * z) || 1;
    o[0] = x / l;
    o[1] = y / l;
    o[2] = z / l;
    return o;
  };
function sausage(c, i0, i1, A, TA, TB, B, qStart, qEnd) {
  const restLen = TUBE.long,
    fat = TUBE.fat,
    mid = 0;
  const N = 24,
    P = CURVE,
    L = RUN;
  L[0] = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      u = 1 - t,
      a = u * u * u,
      b = 3 * u * u * t,
      d = 3 * u * t * t,
      e = t * t * t,
      q = P[i];
    for (let k = 0; k < 3; k++) q[k] = a * A[k] + b * TA[k] + d * TB[k] + e * B[k];
    if (i) {
      const v = P[i - 1],
        x = q[0] - v[0],
        y = q[1] - v[1],
        z = q[2] - v[2];
      L[i] = L[i - 1] + Math.sqrt(x * x + y * y + z * z);
    }
  }
  const total = L[N],
    st = total / restLen,
    rad = fat * clamp(st, 0.3, 3) ** -0.5,
    n = i1 - i0 + 1,
    F = FRAMES;
  let q = qStart,
    t = qRot(qStart, c.dir),
    g = 0;
  for (let k = 0; k < n; k++) {
    // walk along it, a bone at a time
    const s = ((k * c.len) / (c.n - 1)) * st,
      f = F[k];
    let way;
    if (s >= total) {
      f.p = P[N];
      way = leg(P, N, N - 1);
    } else {
      while (L[g + 1] < s) g++;
      const h = (s - L[g]) / (L[g + 1] - L[g] || 1),
        t0 = leg(P, Math.min(N, g + 1), g),
        t1 = leg(P, Math.min(N, g + 2), Math.min(N - 1, g + 1)),
        tm = g ? leg(P, g, g - 1) : t0,
        o = new3(),
        m = new3(),
        u = 0.5 + h / 2;
      for (let k = 0; k < 3; k++) {
        o[k] = P[g][k] + (P[g + 1][k] - P[g][k]) * h;
        const x = tm[k] + (t0[k] - tm[k]) * u;
        m[k] = x + (t1[k] - x) * (h / 2);
      }
      f.p = o;
      way = unit(m);
    }
    q = qMul(qFromTo(t, way), q);
    t = way;
    f.q = q;
    f.t = t;
  }
  // the twist left over at the end, shared out along the length
  const e = F[n - 1],
    side = unit(cross(c.dir, Math.abs(c.dir[1]) < 0.8 ? UP : RIGHT)),
    want = qRot(qEnd, side),
    have = qRot(e.q, side),
    w = unit(sub(want, mul(e.t, dot(want, e.t))));
  let tw = Math.atan2(dot(cross(have, w), e.t), dot(have, w));
  tw -= Math.round((tw - mid) / 6.283185) * 6.283185; // stay on one side of the half turn, so it never flips
  for (let k = 0; k < n; k++) {
    const f = F[k],
      i = i0 + k;
    const e = k / (n - 1),
      z = (tw * (e * e * (3 - 2 * e))) / 2,
      a = Math.sin(z);
    for (let r = 0; r < 3; r++) QA[r] = f.t[r] * a;
    QA[3] = Math.cos(z);
    SCALE[0] = st;
    SCALE[1] = rad;
    REG[0] = (i * c.len) / (c.n - 1);
    writeBone(c.first + i, far(c.p0, c.dir), f.p, qMul(QA, f.q), c.dir);
  }
  TUBE.st = st;
  TUBE.rad = rad;
  TUBE.tw = tw;
  return TUBE;
}

// ---------------------------------------------------------------- the pose
/** Lip shapes: heights of the upper and lower lip at 7 stations from his right (image left) to his left, corner widths, how far each lip is pushed out. */
export const LU = [-1, -0.72, -0.42, -0.08, 0.3, 0.66, 1];
const NU = 15,
  U0 = -1.45,
  U1 = 1.45; // the lip curve as the shader reads it
export const LIPN = NU,
  LIP0 = U0,
  LIP1 = U1;
const lean = (V, k) => {
  const a = Math.max(0, k - 1),
    b = Math.min(6, k + 1);
  return (V[b] - V[a]) / (LU[b] - LU[a]);
};
const cubicAt = (V, u) => {
  if (u <= -1) return V[0];
  if (u >= 1) return V[6];
  let i = 0;
  while (u > LU[i + 1]) i++;
  const h = LU[i + 1] - LU[i],
    t = (u - LU[i]) / h,
    t2 = t * t,
    t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * V[i] +
    (t3 - 2 * t2 + t) * h * lean(V, i) +
    (3 * t2 - 2 * t3) * V[i + 1] +
    (t3 - t2) * h * lean(V, i + 1)
  );
};
export const lips = new Float32Array(NU * 8); // per station: [top0, bot0, dyTop, dyBot], [dx, dzTop, dzBot, 0]
for (let i = 0; i < NU; i++) {
  const u = U0 + ((U1 - U0) * i) / (NU - 1);
  lips[i * 8] = D.lipTop(u) - 0.035 * 0;
  lips[i * 8 + 1] = D.lipBot(u);
}

const KNUCKLE = [0.5, 0.95, 0.95, 0.72],
  THIN = new Float64Array(TAIL.chain.n),
  SLIM = new Float64Array(TAIL.chain.n),
  ANG = new Float64Array(TAIL.chain.n * 2 + 3),
  BELLY = [
    [0.75, 1.32],
    [1.25, 1.3],
    [1.9, 1.12],
    [2.5, 0.8],
  ],
  PTS = [];
const ball = (i, p, r) => {
  i *= 4;
  spheres[i] = p[0];
  spheres[i + 1] = p[1];
  spheres[i + 2] = p[2];
  spheres[i + 3] = r;
};
export const SPHERES = 19,
  spheres = new Float32Array(SPHERES * 4); // body 0-3, arm 4-9, arm 10-15, coil 16-18
/** Where each eye is after solve(): its cup's centre, which way it looks, its up, the side the light comes from, and the end of its stalk. */
export const eyeInfo = [0, 1, 2].map(() => ({
  c: [0, 0, 0],
  f: [0, 0, 1],
  u: [0, 1, 0],
  l: [0, -1, 0],
  tip: [0, 0, 0],
}));

/**
 * pose: { yaw, x, z, y, lean, side, twist, sy, belly, chest,
 *   stalk: [{ fx, fz, len, fat }], eye: [{ yaw, pitch, cy, cp, cr, up, lo, tilt, s }],
 *   arm: [{ p, q, raise, out, h0, h1, wr, fat }], fingers: [[a, b, c], ...], spread: [l, r],
 *   bow, taper, gulp, gulpAt, stiff, tailLen, tongue: { up, curl, side, len, fat, ws, wc },
 *   curl, wag, tailUp, tailWave, mouth: { top[7], bot[7], xl, xr, zt, zb }, tooth: [{ z, rx, rz }] }
 */
function spine(P) {
  const qr = qAxis(UP, P.yaw),
    root = v3(P.x, P.y, P.z);
  // spine: from the table up, bending and stretching as it goes
  {
    const n = SPINE.n,
      dy = SPINE.len / (n - 1),
      rad = P.sy ** -0.5;
    let p = root;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        k = t * (0.4 + 0.6 * t);
      const q = qMul(
        qr,
        qMul(
          qAxis(UP, P.twist * t),
          qMul(qAxis(RIGHT, P.lean * k), qAxis(FRONT, -P.side * k - P.bow * Math.sin(t * 3.1416))),
        ),
      );
      const along = P.sy * (1 + 0.0 * t),
        r =
          (1 + (rad - 1) * (1.15 - 0.3 * t)) *
          (1 +
            P.belly * Math.exp(-(((t - 0.22) / 0.26) ** 2)) +
            P.chest * Math.exp(-(((t - 0.72) / 0.28) ** 2)) +
            P.taper * (t - 0.42) +
            P.gulp * Math.exp(-(((t - P.gulpAt) / 0.13) ** 2)));
      setBone(SPINE.first + i, v3(0, i * dy, 0), p, q, UP, along, r);
      p = add(p, qRot(q, v3(0, dy * along, 0)));
    }
    setLimb(0, P.sy, 1 + (rad - 1) * 1.0);
  }
}
const EYE_ = new Float64Array(5),
  BENDS = [0.15, 1.75, 1, 1.25]; // this stalk's lean toward us and across; how the cup is squashed: across, and along `up`; how big the ball is
const bent = (q, i) => qMul(q, qMul(qAxis(RIGHT, EYE_[0] * BENDS[i]), qAxis(FRONT, -EYE_[1] * BENDS[i])));
const squash = (v, qe, up) => {
  const o = new3(),
    a = EYE_[2],
    b = EYE_[3] * (v[0] * up[0] + v[1] * up[1] + v[2] * up[2]);
  for (let k = 0; k < 3; k++) o[k] = v[k] * a + up[k] * b;
  return qRot(qe, o);
};
function ballBone(e, bone, q, qe, bc) {
  const o = bone * 12;
  let p0 = bc[0],
    p1 = bc[1],
    p2 = bc[2];
  for (let j = 0; j < 3; j++) {
    const v = qRot(q, AXES[j]);
    for (let k = 0; k < 3; k++) v[k] *= EYE_[4];
    const c = squash(v, qe, e.up),
      u = e.ball[j];
    M[o + j] = c[0];
    M[o + 4 + j] = c[1];
    M[o + 8 + j] = c[2];
    p0 -= c[0] * u;
    p1 -= c[1] * u;
    p2 -= c[2] * u;
  }
  M[o + 3] = p0;
  M[o + 7] = p1;
  M[o + 11] = p2;
}
function eye(P, i) {
  // stalks and eyes
  const e = EYES[i],
    s = P.stalk[i],
    b = onBody(e.root),
    L = e.chain.len,
    dir = e.chain.dir;
  EYE_[0] = s.fx;
  EYE_[1] = s.fz;
  const base = b.q;
  const qb = bent(base, 2);
  REG[0] = L * s.len;
  let tip = far(b.p, qRot(qb, dir));
  const E = P.eye[i],
    K = P.eyeK * E.size;
  REG[0] = (K - 1) * e.R * 0.45;
  tip = far(tip, qRot(qb, dir));
  if (s.hang > 1e-3) tip = D.mix3(tip, hangAt[i], s.hang); // hung in the air where he left them
  const qe = qMul(bent(base, 3), qMul(qAxis(UP, E.cy), qMul(qAxis(e.right, -E.cp), qAxis(e.face, E.cr))));
  const way = sub(tip, b.p);
  TUBE.long = L;
  TUBE.fat = s.fat * Math.min(1, E.size * 1.2) * P.eyeK ** 0.45;
  REG[0] = Math.sqrt(way[0] * way[0] + way[1] * way[1] + way[2] * way[2]) / 3;
  const TA = far(b.p, qRot(bent(base, 0), dir));
  REG[0] *= -1;
  const r = sausage(e.chain, 0, e.chain.n - 1, b.p, TA, far(tip, qRot(bent(base, 1), dir)), tip, b.q, qe),
    z = 28 + i * 4;
  limbS[(4 + i) * 4] = r.st;
  limbS[(4 + i) * 4 + 1] = r.rad;
  limbS[z] = limbS[z + 1] = E.ball * K;
  const sr = E.s ** -0.5;
  SCALE[0] = E.s * K;
  SCALE[1] = sr * K;
  writeBone(e.bCup, e.c, tip, qe, e.up);
  EYE_[2] = sr * K;
  EYE_[3] = (E.s - sr) * K;
  REG[0] = (E.ball - 1) * e.rb * 0.62 * K;
  const bc = far(add(tip, squash(sub(e.ball, e.c), qe, e.up)), qRot(qe, e.face));
  // the ball and its lids squash with the cup: the turn goes inside the stretch
  EYE_[4] = E.ball;
  ballBone(e, e.bBall, qMul(qAxis(e.up, E.yaw), qAxis(e.right, -E.pitch)), qe, bc);
  const qt = qAxis(e.face, E.tilt),
    up = 1 - 0.085 * sstep(40, 78, E.up),
    lo = 1 - 0.085 * sstep(40, 78, E.lo);
  const qu = qMul(qt, qAxis(e.right, -E.up * DEG)),
    ql = qMul(qt, qAxis(e.right, E.lo * DEG));
  EYE_[4] = up * E.ball;
  ballBone(e, e.bUp, qu, qe, bc);
  EYE_[4] = lo * 0.985 * E.ball;
  ballBone(e, e.bLo, ql, qe, bc);
  const I = eyeInfo[i];
  I.c = bc;
  I.f = qRot(qe, e.face);
  I.u = qRot(qe, qRot(qu, e.up));
  I.l = qRot(qe, qRot(ql, mul(e.up, -1)));
  I.tip = tip;
  I.qe = qe;
}
function finger(P, a, k, j, W, hq, sg, lie, g) {
  const f = a.fingers[j],
    fc = f.chain,
    cu = P.fingers[k][j] * (1 - 0.62 * lie),
    sp = P.spread[k] * f.b * 2.2,
    ax = unit(cross(fc.dir, a.palm));
  let q = qMul(hq, qMul(qAxis(a.palm, -sp * sg), qId)),
    p = add(W, qRot(hq, mul(sub(f.p0, add(a.root, mul(a.dir, a.wrist))), g)));
  const fs = fc.len / (fc.n - 1);
  for (let i = 0; i < fc.n; i++) {
    q = qMul(q, qAxis(ax, cu * KNUCKLE[i]));
    setBone(fc.first + i, add(f.p0, mul(fc.dir, i * fs)), p, q, fc.dir, g, g);
    p = add(p, mul(qRot(q, fc.dir), fs * g));
  }
}
function limbOf(P, k, chest) {
  // arms and hands
  const a = ARMS[k],
    A = P.arm[k],
    b = onBody(a.root),
    c = a.chain,
    step = c.len / (c.n - 1),
    s = a.side;
  let hq = qMul(chest.q, qNorm(A.q)); // A.q: rest hand -> posed hand, in the chest's frame
  const wide = 1 + Math.max(0, P.sy ** -0.5 - 1) * 0.85,
    low = Math.min(1, P.sy * 1.05),
    off = sub(A.p, CHEST);
  let hand = add(chest.p, qRot(chest.q, v3(off[0] * wide, off[1] * low, off[2] * wide)));
  hand[1] = Math.max(hand[1], P.y + 0.24);
  if (A.pin > 0) {
    hand = D.mix3(hand, A.w, A.pin);
    hq = qSlerp(hq, qNorm(A.wq), A.pin);
  } // the palm's middle: pushed out when he spreads, and never through the table
  const lie = FL * A.hug,
    g = 1 - 0.24 * lie,
    REACH = 2.04 - a.wrist,
    az0 = Math.atan2(a.root[0], a.root[2]);
  let R = null; // flat out, the arms lie along the rim of the pancake, pressed into it
  if (lie > 0) {
    R = onRim(A.az, -0.36, 0.06);
    hq = qSlerp(hq, qFrame(a.dir, a.palm, mul(R.t, -s), mul(R.n, -1)), lie);
    hand = D.mix3(hand, R.p, lie);
  }
  const d = qRot(hq, a.dir),
    W = sub(hand, mul(d, REACH * g));
  const t0 = qRot(b.q, unit(v3(s * (0.75 + A.out), A.raise, 0.35)));
  const dist = len(sub(W, b.p)),
    h0 = A.h0 * (0.6 + 0.25 * dist),
    h1 = A.h1 * (0.55 + 0.25 * dist);
  let TA = add(b.p, mul(t0, h0)),
    TB = sub(W, mul(unit(add(d, v3(0, A.wr, 0))), h1)),
    fat = A.fat;
  if (lie > 0) {
    const az1 = A.az + (s * REACH * g) / 2.4,
      D1 = az1 - az0,
      r = onRim(az0 + D1 * 0.3, -0.25, 0.16),
      q = onRim(az0 + D1 * 0.7, -0.36, 0.14);
    TA = D.mix3(TA, r.p, lie);
    TB = D.mix3(TB, q.p, lie);
    fat *= 1 + (Math.min(1, 1.18 * Math.sqrt(dist / a.wrist)) - 1) * lie;
  }
  const q0 = qMul(qFromTo(qRot(b.q, a.dir), unit(D.mix3(t0, unit(sub(TA, b.p)), lie))), b.q);
  const { st, rad, F } = ((TUBE.long = a.wrist), (TUBE.fat = fat), sausage(c, 0, 8, b.p, TA, TB, W, q0, hq));
  setLimb(1 + k, st, rad);
  for (let i = 9; i < c.n; i++)
    setBone(c.first + i, add(a.root, mul(a.dir, i * step)), add(W, mul(d, (i * step - a.wrist) * g)), hq, a.dir, g, g);
  const upA = unit(cross(a.dir, a.palm)),
    sg = dot(upA, a.up) > 0 ? 1 : -1; // turning about it curls toward the palm
  for (let j = 0; j < 3; j++) finger(P, a, k, j, W, hq, sg, lie, g);

  const o = 4 + k * 6;
  ball(o, F[3].p, 0.27 * rad);
  ball(o + 1, F[4].p, 0.29 * rad);
  ball(o + 2, F[6].p, 0.27 * rad);
  ball(o + 3, F[8].p, 0.22 * rad);
  const I = handInfo[k];
  I.p = hand;
  I.d = d;
  I.n = qRot(hq, a.palm);
  I.root = b.p;
  ball(o + 4, hand, 0.27 * g);
  ball(o + 5, add(hand, mul(add(mul(d, 0.3), mul(qRot(hq, a.palm), 0.08)), g)), 0.24 * g);
}
const SWAY = new Float64Array(1),
  QB = [0.5, 0.5, 0.5, 0.5],
  COIL_ = Float64Array.from(ANG, (_, k) => COILTH.at(((k - 2) / 2 / (TAIL.chain.n - 1)) * COILTH.total) - COILTH.at(0)),
  REST_ = [],
  THICK = new Float64Array(TAIL.chain.n);
for (let i = 0; i < TAIL.chain.n; i++) {
  const s = (i * TAIL.chain.len) / (TAIL.chain.n - 1);
  REST_.push(add(TAIL.root, mul(TAIL.dir, s)));
  THICK[i] = D.tailR(s - TAIL.base);
}
/** How the tail is turned at half bone h: the wag so far, then its place in the coil. */
function tailTurn(q0, h) {
  const a = (SWAY[0] * h) / 4,
    b = ANG[h + 2] / 2,
    s = Math.sin(a),
    u = Math.sin(b);
  for (let k = 0; k < 3; k++) {
    QA[k] = TUP[k] * s;
    QB[k] = TZ[k] * u;
  }
  QA[3] = Math.cos(a);
  QB[3] = Math.cos(b);
  return qMul(q0, qMul(QA, QB));
}
function tail(P) {
  // the tail: its traced curvature, wound tighter or looser, with a wag that runs down it
  {
    const c = TAIL.chain,
      b = onBody(TAIL.root),
      step = c.len / (c.n - 1),
      pts = PTS,
      tr = P.tailLen ** -0.5;
    let p = b.p;
    setLimb(3, P.tailLen, tr);
    const q0 = qMul(b.q, qMul(qAxis(TUP, P.wag), qAxis(TZ, P.tailUp)));
    const fold = sstep(0.7, 0.25, P.curl),
      sway = (P.wag * 0.9) / (c.n - 1);
    SWAY[0] = sway;
    for (let k = 0; k < ANG.length; k++) {
      const f = (k - 2) / 2 / (c.n - 1);
      ANG[k] =
        COILTH.th[0] +
        COIL_[k] * (1 - P.stiff) * (1 + (P.curl - 1) * (0.35 + 0.65 * f + 0.65 * (1 - f) * fold)) +
        P.tailWave * Math.sin(f * 5) * f;
    } // every half bone, from one before the first
    // wound tight, the inner turns press thinner instead of folding through themselves; the tip stays fat and plugs the middle
    const thin = THIN;
    for (let i = 0; i < c.n; i++) {
      const bend = Math.abs(ANG[2 * Math.min(c.n - 1, i + 1) + 2] - ANG[2 * i]) / (2 * step * P.tailLen);
      thin[i] = clamp(SNUG / Math.max(1e-3, bend * tr * THICK[i]), 0.7, 1);
    }
    const n = c.n - 1;
    for (let i = 0; i <= n; i++) {
      const v = 0.25 * thin[Math.max(0, i - 1)] + 0.5 * thin[i] + 0.25 * thin[Math.min(n, i + 1)];
      SLIM[i] = v + (PLUG - v) * sstep(n - 3.5, n - 0.5, i) * sstep(0.6, 0.95, P.curl) * (1 - P.stiff);
    }
    for (let i = 0; i < c.n; i++) {
      SCALE[0] = P.tailLen;
      SCALE[1] = tr * SLIM[i];
      writeBone(c.first + i, REST_[i], p, tailTurn(q0, 2 * i), c.dir);
      pts[i] = p;
      const d = qRot(tailTurn(q0, 2 * i + 1), c.dir),
        q = new3(),
        g = step * P.tailLen;
      for (let k = 0; k < 3; k++) q[k] = p[k] + d[k] * g;
      p = q;
    }
    ball(16, pts[5], 0.32);
    ball(17, pts[9], 0.28);
    ball(18, D.mix3(pts[14], pts[24], 0.5), 0.5);
    const v = qRot(q0, TZ);
    for (let r = 0; r < 3; r++) tailAxis[r] = v[r];
  }
}
// the curve through the seven stations is linear in them: what each of them counts for at each place on the lip, once and for all
const STATION = Array.from({ length: NU }, (_, i) => clamp(U0 + ((U1 - U0) * i) / (NU - 1), -1, 1)),
  LIPW = Float64Array.from({ length: NU * 7 }, (_, j) =>
    cubicAt(
      LU.map((_, k) => (k === j % 7 ? 1 : 0)),
      STATION[Math.floor(j / 7)],
    ),
  ),
  LIP_T = Float64Array.from(STATION, (u) => D.lipTop(u)),
  LIP_B = Float64Array.from(STATION, (u) => D.lipBot(u));
function mouthOf(P) {
  // lips
  const m = P.mouth;
  for (let i = 0; i < NU; i++) {
    const u = U0 + ((U1 - U0) * i) / (NU - 1),
      o = i * 8,
      uc = clamp(u, -1, 1);
    let a = 0,
      b_ = 0;
    for (let k = 0; k < 7; k++) {
      a += LIPW[i * 7 + k] * m.top[k];
      b_ += LIPW[i * 7 + k] * m.bot[k];
    }
    lips[o + 2] = a - LIP_T[i];
    lips[o + 3] = b_ - LIP_B[i];
    lips[o + 4] = uc < 0 ? uc * m.xl : uc * m.xr;
    const b = Math.cos((uc * Math.PI) / 2) ** 0.7;
    lips[o + 5] = m.zt * b;
    lips[o + 6] = m.zb * b;
  }
}
function tooth(P, i) {
  // teeth ride their lip
  const t = TEETH[i],
    T = P.tooth[i],
    x = ((t.u - U0) / (U1 - U0)) * (NU - 1),
    j = Math.floor(x),
    f = x - j,
    L = (k) => lips[j * 8 + k] * (1 - f) + lips[j * 8 + 8 + k] * f;
  const gap = Math.max(0, L(0) + L(2) - L(1) - L(3)),
    shy = Math.max(0, 0.34 - gap),
    gape = t.top ? 0 : sstep(0.8, 1.6, gap); // a shut mouth: the big tooth hangs over the lip, the small one sinks into it
  const off = add(
      v3(0, L(t.top ? 2 : 3) - (t.top ? -0.12 : 1.05) * shy + 0.13 * gape, 0),
      add(
        mul(t.x, L(4)),
        mul(
          t.z,
          L(t.top ? 5 : 6) * 0.6 + T.z + (t.top ? 0.34 + 0.7 * Math.max(0, P.sy - 1) : -0.2) * shy + 0.03 * gape,
        ),
      ),
    ),
    b = onBody(add(t.c, off), t.c);
  const q = qMul(b.q, qMul(qAxis(t.z, T.rz), qAxis(t.x, T.rx - (t.top ? 1.5 * shy : 0))));
  const gone = sstep(0.25, 0.75, FL); // pressed right into him while he is a pancake
  setBone(
    t.bone,
    t.c,
    D.mix3(b.p, onBody(LOW).p, gone * 0.6),
    q,
    t.y,
    clamp(P.sy * 1.35 - 0.12 * sstep(0.5, 0.38, P.sy), 0.35, 1) * (1 - 0.8 * gone),
    1 - 0.8 * gone,
  );
}
function tongue(P) {
  // the tongue: sunk in the floor of the mouth, riding half-way with the lower lip; it can lift, hang and carry a wave
  {
    const T = P.tongue,
      c = TONGUE.chain,
      j = (NU - 1) / 2,
      low = lips[j * 8 + 3],
      gap = clamp(lips[j * 8] + lips[j * 8 + 2] - lips[j * 8 + 1] - low, 0, 2),
      b = onBody(
        add(TONGUE.root, v3(-0.25 * sstep(0.8, 1.6, gap), low * 0.72 + 0.1 * sstep(0.35, 0.05, gap), 0)),
        TONGUE.root,
      ),
      wideOpen = sstep(0.8, 1.6, gap),
      room = clamp(gap * Math.min(1, P.sy) * 2.4, 0.3, 1),
      fat = T.fat * room;
    let p = b.p;
    const root = b.q,
      step = (c.len / (c.n - 1)) * T.len,
      at = (f) =>
        qMul(
          root,
          qMul(
            qAxis(UP, T.side * f - 0.16 * wideOpen),
            qAxis(RIGHT, -(T.up + T.curl * f + f * (T.ws * Math.cos(4.2 * f) - T.wc * Math.sin(4.2 * f)))),
          ),
        );
    for (let i = 0; i < c.n; i++) {
      const f = i / (c.n - 1),
        q = at(f);
      setBone(c.first + i, add(TONGUE.root, mul(TONGUE.dir, (i * c.len) / (c.n - 1))), p, q, c.dir, T.len, fat);
      p = add(p, mul(qRot(at(f + 0.5 / (c.n - 1)), c.dir), step));
    }
    setLimb(10, T.len, fat);
  }
}
export function solve(P) {
  // (in parts, each small enough for the engine to flatten: a number handed to a function it cannot flatten is a number on the heap)
  FL = flatness(P.sy);
  spine(P);
  for (let i = 0; i < 3; i++) eye(P, i);
  const chest = onBody(CHEST);
  CHEST_.p = chest.p;
  CHEST_.q = chest.q;
  for (let k = 0; k < 2; k++) limbOf(P, k, CHEST_);
  tail(P);
  for (let i = 0; i < 4; i++) {
    const b = onBody(MID[i]);
    ball(i, b.p, BELLY[i][1] * (len(b.X) * 0.6 + 0.4) * (1 - FL) + 0.72 * FL);
  }
  mouthOf(P);
  for (let i = 0; i < TEETH.length; i++) tooth(P, i);
  tongue(P);
  if (P.roll || P.str || P.slope) shear(P);
  return P;
}
const CHEST_ = { p: null, q: null };
/** Where his hands are: the palm's middle, the way the fingers point, the way the palm faces, and where the arm comes out of him. */
export const handInfo = [0, 1].map(() => ({ p: [0, 0, 0], d: [1, 0, 0], n: [0, 0, 1], root: [0, 0, 0] }));
/** The last thing done to a drawing: rolled in the picture's plane about a point inside him, and pulled long along one direction. His eyes only travel with it. */
const NOWHERE = [0, 0, 0],
  AT = [0.5, 0.5, 0.5],
  TURN = new Float64Array(9),
  PULL = new Float64Array(9),
  BOTH = new Float64Array(9),
  EYEBONE = new Uint8Array(NB);
for (const e of EYES) EYEBONE[e.bCup] = EYEBONE[e.bBall] = EYEBONE[e.bUp] = EYEBONE[e.bLo] = 1;
const by = (m, p) => {
  const o = new3();
  o[0] = m[0] * p[0] + m[1] * p[1] + m[2] * p[2];
  o[1] = m[3] * p[0] + m[4] * p[1] + m[5] * p[2];
  o[2] = m[6] * p[0] + m[7] * p[1] + m[8] * p[2];
  return o;
};
const turned = (o, m, q) => {
  for (let k = 0; k < 3; k++) {
    const a = M[o + k],
      b = M[o + 4 + k],
      c = M[o + 8 + k];
    M[o + k] = m[0] * a + m[1] * b + m[2] * c;
    M[o + 4 + k] = m[3] * a + m[4] * b + m[5] * c;
    M[o + 8 + k] = m[6] * a + m[7] * b + m[8] * c;
  }
  M[o + 3] = q[0];
  M[o + 7] = q[1];
  M[o + 11] = q[2];
};
function shear(P) {
  const c = Math.cos(P.slope - P.roll),
    s = Math.sin(P.slope - P.roll),
    a = Math.exp(P.str),
    b = a ** -0.5,
    u = Math.cos(P.strA),
    v = Math.sin(P.strA),
    O = v3(P.x, P.y + P.pivot, P.z),
    O2 = v3(
      O[0] * Math.cos(P.slope) - O[1] * Math.sin(P.slope),
      O[0] * Math.sin(P.slope) + O[1] * Math.cos(P.slope),
      O[2],
    ); // the slope of the ground turns him about his feet
  const R = TURN,
    T = PULL,
    A = BOTH;
  R[0] = R[4] = c;
  R[1] = -s;
  R[3] = s;
  R[8] = 1;
  T[0] = b + (a - b) * u * u;
  T[1] = T[3] = (a - b) * u * v;
  T[4] = b + (a - b) * v * v;
  T[8] = b;
  for (let i = 0; i < 9; i += 3)
    for (let k = 0; k < 3; k++) A[i + k] = T[i] * R[k] + T[i + 1] * R[3 + k] + T[i + 2] * R[6 + k];
  const C = v3(P.x, P.y + Math.min(P.pivot, P.y * 3), P.z),
    O3 = add(by(T, sub(O2, C)), C),
    go = (p) => add(by(A, sub(p, O)), O3); // he is pulled long from where he touches the ground, or from his middle in the air
  for (let i = 0; i < 3; i++) {
    const e = EYES[i],
      I = eyeInfo[i],
      tip = go(I.tip);
    for (let j = 0; j < 4; j++) {
      const o = (j === 0 ? e.bCup : j === 1 ? e.bBall : j === 2 ? e.bUp : e.bLo) * 12,
        rest = j ? e.ball : e.c,
        at = add(tip, by(R, sub(applyM(o, rest), I.tip)));
      turned(o, R, NOWHERE);
      for (let r = 0; r < 3; r++)
        M[o + r * 4 + 3] = at[r] - (M[o + r * 4] * rest[0] + M[o + r * 4 + 1] * rest[1] + M[o + r * 4 + 2] * rest[2]);
    }
    I.c = add(tip, by(R, sub(I.c, I.tip)));
    I.tip = tip;
    I.f = by(R, I.f);
    I.u = by(R, I.u);
    I.l = by(R, I.l);
  }
  for (let i = 0; i < NB; i++)
    if (!EYEBONE[i]) {
      const o = i * 12,
        x = M[o + 3] - O[0],
        y = M[o + 7] - O[1],
        z = M[o + 11] - O[2];
      for (let r = 0; r < 3; r++) AT[r] = A[r * 3] * x + A[r * 3 + 1] * y + A[r * 3 + 2] * z + O3[r];
      turned(o, A, AT);
    }
  for (let i = 0; i < SPHERES; i++) {
    const o = i * 4,
      x = spheres[o] - O[0],
      y = spheres[o + 1] - O[1],
      z = spheres[o + 2] - O[2];
    for (let r = 0; r < 3; r++) spheres[o + r] = A[r * 3] * x + A[r * 3 + 1] * y + A[r * 3 + 2] * z + O3[r];
  }
  for (let k = 0; k < 2; k++) {
    const h = handInfo[k];
    h.p = go(h.p);
    h.root = go(h.root);
    h.d = unit(by(A, h.d));
    h.n = unit(by(R, h.n));
  }
  const x = by(R, tailAxis);
  for (let r = 0; r < 3; r++) tailAxis[r] = x[r];
}
/** Stretch of each limb (along, across), for the shader to keep the clay's print at its own size: body, arms, tail, stalks, eyes, tongue. */
export const limbS = new Float32Array(11 * 4);
const setLimb = (i, along, rad) => {
  limbS[i * 4] = along;
  limbS[i * 4 + 1] = rad;
};
/** Where the eyes hang (in the picture, from his feet) when he drops from under them. */
export const hangAt = EYES.map((e) => [...e.c]);
const LOW = [0, 0.6, 0],
  MID = [0.75, 1.25, 1.9, 2.5].map((y) => [0, y, 0.05]),
  CHEST = [0, 1.75, 0.3];
// the middle of him has no skin to follow: say where it goes when he is flat (rest units: heights count for 0.4, widths for 1.6)
for (const [k, to] of [
  [CHEST, [0, 1.75, 0.3]],
  [LOW, [0, 1.4, 0.4]],
  ...[
    [-0.75, 1.35, 0],
    [0.75, 1.35, 0],
    [0, 1.35, 0.5],
    [0, 1.35, -0.5],
  ].map((q, i) => [MID[i], q]),
])
  FLAT.set(k, sub(to, k));
export const tailAxis = [0, 0, 1];
