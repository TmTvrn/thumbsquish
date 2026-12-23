// Thumbsquish's skeleton in his REST pose: shared by the offline sculptor (bake/) and the page (src/).
// 1 unit = 100 px of the 640 px reference. y is up, the floor is y = 0, he faces +z. The reference looks at him
// straight on from REF_YAW to his left (+x), so he reads as turned a little to image-left.
export const DEG = Math.PI / 180;
export const REF_YAW = 22 * DEG;

// Small vectors. While a pose is being drawn (between lease() and release()) they come out of two notebooks that are used in turn and written over again,
// so a drawing leaves no rubbish behind. Whatever has to outlive the next drawing must be copied out of them.
const book = () => ({ three: [], four: [], i: 0, j: 0 }),
  BOOKS = [book(), book()];
let page = 0,
  B_ = null;
export const lease = () => {
    page ^= 1;
    B_ = BOOKS[page];
    B_.i = B_.j = 0;
  },
  release = () => {
    B_ = null;
  };
export const new3 = () => {
  if (B_ === null) return [0.5, 0.5, 0.5];
  const T = B_.three;
  if (B_.i === T.length) T.push([0.5, 0.5, 0.5]);
  return T[B_.i++];
};
export const new4 = () => {
  if (B_ === null) return [0.5, 0.5, 0.5, 0.5];
  const T = B_.four;
  if (B_.j === T.length) T.push([0.5, 0.5, 0.5, 0.5]);
  return T[B_.j++];
};
// (each writes its numbers straight into the page: a number handed to a function that is not flattened goes on the heap first)
export const v3 = (x, y, z) => {
    const v = new3();
    v[0] = x;
    v[1] = y;
    v[2] = z;
    return v;
  },
  v4 = (x, y, z, w) => {
    const v = new4();
    v[0] = x;
    v[1] = y;
    v[2] = z;
    v[3] = w;
    return v;
  };
export const add = (a, b) => {
  const o = new3();
  o[0] = a[0] + b[0];
  o[1] = a[1] + b[1];
  o[2] = a[2] + b[2];
  return o;
};
export const sub = (a, b) => {
  const o = new3();
  o[0] = a[0] - b[0];
  o[1] = a[1] - b[1];
  o[2] = a[2] - b[2];
  return o;
};
export const mul = (a, s) => {
  const o = new3();
  o[0] = a[0] * s;
  o[1] = a[1] * s;
  o[2] = a[2] * s;
  return o;
};
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const unit = (a) => {
  const o = new3(),
    l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
  o[0] = a[0] / l;
  o[1] = a[1] / l;
  o[2] = a[2] / l;
  return o;
};
export const cross = (a, b) => {
  const o = new3();
  o[0] = a[1] * b[2] - a[2] * b[1];
  o[1] = a[2] * b[0] - a[0] * b[2];
  o[2] = a[0] * b[1] - a[1] * b[0];
  return o;
};
export const mix3 = (a, b, t) => {
  const o = new3();
  o[0] = a[0] + (b[0] - a[0]) * t;
  o[1] = a[1] + (b[1] - a[1]) * t;
  o[2] = a[2] + (b[2] - a[2]) * t;
  return o;
};
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// the reference camera's axes
const cy = Math.cos(REF_YAW),
  sy = Math.sin(REF_YAW);
export const VR = [cy, 0, -sy],
  VF = [sy, 0, cy],
  VU = [0, 1, 0];
/** Where the reference camera looks: the middle of the image, (320, 320). */
export const VT = add(mul(VR, 0.3), [0, 2.77, 0]);
/** A reference-image pixel, z units toward the camera from the plane through his axis, as a model point. */
export const I = (x, y, z = 0) => add(add(add(VT, mul(VR, (x - 320) / 100)), mul(VU, (320 - y) / 100)), mul(VF, z));

// ---------------------------------------------------------------- eyes
// c: cup centre, R: cup radius, rb: eyeball radius, open: opening radius, off: the ball's centre in front of the cup's
export const EYES = [
  // slip: how far the ball and its opening sit off the cup's middle, down and to the side: the clay is heaviest over the top
  {
    name: 'short',
    slip: [0, -0.045],
    c: I(185, 226, 0.75),
    R: 0.49,
    rb: 0.415,
    open: 0.348,
    off: 0.17,
    root: I(219, 312, 0.42),
    rs: 0.2,
    face: unit(add(VF, add(mul(VR, 0.02), mul(VU, -0.03)))),
    glint: [0.42, 0.42],
    pr: 0.44,
  },
  {
    name: 'tall',
    slip: [-0.045, -0.075],
    c: I(279.5, 110, 0.45),
    R: 0.668,
    rb: 0.565,
    open: 0.482,
    off: 0.23,
    root: I(290, 296, 0.12),
    rs: 0.2,
    face: unit(add(VF, add(mul(VR, -0.1), mul(VU, -0.1)))),
    glint: [0.4, 0.36],
    pr: 0.435,
  },
  {
    name: 'medium',
    slip: [-0.03, -0.065],
    c: I(399.5, 203, 0.2),
    R: 0.58,
    rb: 0.495,
    open: 0.418,
    off: 0.2,
    root: I(341, 310, 0.0),
    rs: 0.225,
    face: unit(add(VF, add(mul(VR, -0.08), mul(VU, -0.08)))),
    glint: [-0.26, 0.42],
    pr: 0.43,
  },
];
for (const e of EYES) {
  e.up = unit(sub([0, 1, 0], mul(e.face, e.face[1])));
  e.right = cross(e.up, e.face);
  e.ball = add(add(e.c, mul(e.face, e.off)), add(mul(e.right, e.slip[0]), mul(e.up, e.slip[1])));
}

// ---------------------------------------------------------------- arms: straight out in the rest pose
export const ARMS = [-1, 1].map((s) => {
  const az = (s < 0 ? 70 : 60) * DEG,
    root = [s * 1.14 * Math.sin(az), s < 0 ? 1.6 : 1.5, 1.14 * Math.cos(az)];
  const dir = unit([s * 0.94, -0.12, s < 0 ? 0.3 : 0.5]);
  const palm = unit(sub([0, -0.25, -1], mul(dir, dot([0, -0.25, -1], dir)))); // the way the palm faces: back and down
  // the hand is modelled already rolled on its arm, so that his usual poses leave the forearm untwisted
  let up = unit(cross(palm, dir));
  if (up[1] < 0) up = mul(up, -1);
  const th = s < 0 ? 1.8 : -2.2,
    roll = (v) => add(mul(v, Math.cos(th)), mul(cross(dir, v), Math.sin(th)));
  return { side: s, root, dir, palm: roll(palm), up: roll(up), len: 2.12, wrist: 1.86 };
});
/** Fingers in the hand's frame: along b, length, radius, top to bottom. */
export const FINGERS = [
  { b: 0.315, l: 0.63, r: 0.186 },
  { b: -0.005, l: 0.69, r: 0.186 },
  { b: -0.315, l: 0.58, r: 0.17 },
];
for (const a of ARMS) {
  a.fingers = FINGERS.map((f) => ({
    ...f,
    p0: add(add(a.root, mul(a.dir, a.len - 0.1)), add(mul(a.up, f.b), mul(a.palm, -0.05))),
    dir: unit(add(a.dir, mul(a.up, f.b * 1.15))),
  }));
}

// ---------------------------------------------------------------- the tail: straight in the rest pose
const troot = I(436, 508, -0.55),
  tdir = unit(add(VR, mul(VF, -0.12)));
export const TAIL = { root: troot, dir: tdir, len: 4.86, base: 0.42 }; // base: how much of it is inside the body
/** Radius along the visible tail (s = 0 where it leaves the body). */
const TR = [
  [-0.6, 0.4],
  [0, 0.375],
  [0.5, 0.33],
  [0.95, 0.27],
  [1.4, 0.222],
  [1.9, 0.212],
  [2.4, 0.208],
  [2.8, 0.225],
  [3.2, 0.232],
  [3.6, 0.235],
  [3.95, 0.236],
  [4.2, 0.23],
  [4.55, 0.205],
];
export const table = (T, x) => {
  if (x <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++)
    if (x <= T[i][0]) {
      const t = (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]);
      return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * t;
    }
  return T.at(-1)[1];
};
export const tailR = (s) => table(TR, s);
export const STRIPES = [0.05, 0.47, 0.92, 1.42, 1.88, 2.38, 2.74, 3.33, 3.72, 3.99];
/** The coil's centre line, traced on the reference (image pixels). */
export const COIL = [
  [436, 508],
  [473, 491],
  [506, 470],
  [530, 444],
  [541, 404],
  [529, 363],
  [490, 346],
  [451, 363],
  [449, 401],
  [476, 422],
  [505, 412],
  [513, 387],
  [498, 373],
  [483, 381],
  [481, 393],
  [490, 396],
];

// ---------------------------------------------------------------- the chunk of clay he is made of, before face and limbs
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * h * k) / 6;
};
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (p, c, r) => {
  const x = (p[0] - c[0]) / r[0],
    y = (p[1] - c[1]) / r[1],
    z = (p[2] - c[2]) / r[2],
    k0 = Math.hypot(x, y, z),
    k1 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  return k0 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
export const pear = (p) => {
  let d = ell(p, [0.0, 0.87, -0.04], [1.72, 1.1, 1.52]);
  d = smin(d, ell(p, [-0.02, 1.95, 0.02], [1.33, 1.2, 1.2]), 0.7);
  d = smin(d, ell(p, [0, 2.1, 0.32], [1.14, 0.7, 0.93]), 0.5); // the muzzle
  return smax(d, 0.0 - p[1], 0.34); // sat flat on the table
};

// ---------------------------------------------------------------- the mouth, on the face's cylinder: x = azimuth * MR
export const MR = 1.3,
  MW = 0.96,
  MX = -0.02;
const U = [-1, -0.72, -0.42, -0.08, 0.3, 0.66, 1];
const TOP = [2.05, 2.36, 2.53, 2.545, 2.43, 2.27, 1.95],
  BOT = [2.0, 1.93, 2.0, 2.09, 2.04, 1.88, 1.83];
const smoothTable = (V) => (u) => {
  // Catmull-Rom over U
  const n = U.length;
  if (u <= -1) return V[0];
  if (u >= 1) return V[n - 1];
  let i = 0;
  while (u > U[i + 1]) i++;
  const h = U[i + 1] - U[i],
    t = (u - U[i]) / h,
    m = (k) =>
      k <= 0
        ? (V[1] - V[0]) / (U[1] - U[0])
        : k >= n - 1
          ? (V[n - 1] - V[n - 2]) / (U[n - 1] - U[n - 2])
          : (V[k + 1] - V[k - 1]) / (U[k + 1] - U[k - 1]);
  const t2 = t * t,
    t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * V[i] +
    (t3 - 2 * t2 + t) * h * m(i) +
    (-2 * t3 + 3 * t2) * V[i + 1] +
    (t3 - t2) * h * m(i + 1)
  );
};
export const lipTop = smoothTable(TOP),
  lipBot = smoothTable(BOT);

export const TEETH = [
  { c: I(214.5, 359.5, 0.76), half: [0.218, 0.22, 0.14], roll: 5 * DEG, u: -0.35, top: true, yaw: 9 * DEG },
  { c: I(296, 390, 1.17), half: [0.135, 0.2, 0.125], roll: -27 * DEG, u: 0.45, top: false, yaw: 24 * DEG },
];
for (const t of TEETH) {
  // axes: x across, y up its length, z out of the mouth; turned with the face there
  const a = t.yaw,
    z = [Math.sin(a), 0.05, Math.cos(a)],
    x0 = unit(cross([0, 1, 0], z)),
    y0 = cross(unit(z), x0),
    c = Math.cos(t.roll),
    s = Math.sin(t.roll);
  t.z = unit(z);
  t.x = add(mul(x0, c), mul(y0, s));
  t.y = add(mul(x0, -s), mul(y0, c));
}

// ---------------------------------------------------------------- bones
// A chain is a straight run of bones; a vertex takes three of them (a quadratic B-spline), so it bends without kinks.
export const CHAINS = [],
  BONES = [];
const chain = (name, p0, dir, length, n) => {
  const c = { name, p0, dir: unit(dir), len: length, n, first: BONES.length };
  for (let i = 0; i < n; i++) BONES.push({ chain: name, i });
  CHAINS.push(c);
  return c;
};
const bone = (name) => {
  BONES.push({ chain: name, i: 0 });
  return BONES.length - 1;
};
export const SPINE = chain('spine', [0, 0, 0], [0, 1, 0], 3.1, 9);
export const STALKS = EYES.map((e) => {
  const d = sub(e.c, e.root);
  return (e.chain = chain('stalk-' + e.name, e.root, d, len(d), 7));
});
for (const e of EYES) {
  e.bCup = bone('cup');
  e.bBall = bone('ball');
  e.bUp = bone('lidU');
  e.bLo = bone('lidL');
}
for (const a of ARMS) {
  a.chain = chain('arm', a.root, a.dir, a.len, 11);
  for (const f of a.fingers) f.chain = chain('finger', f.p0, f.dir, f.l, 4);
}
TAIL.chain = chain('tail', TAIL.root, TAIL.dir, TAIL.len, 34);
for (const t of TEETH) t.bone = bone('tooth');
/** The tongue: its own piece of clay on its own bones, rooted in the floor of the mouth. */
export const TONGUE = { root: [0, 1.8, 0.28], dir: [0, 0, 1], len: 0.86 };
TONGUE.chain = chain('tongue', TONGUE.root, TONGUE.dir, TONGUE.len, 7);
export const NB = BONES.length;

/** Quadratic B-spline weights over a chain at parameter t (0..1): [bone, weight] x3, scaled by k. */
export function chainWeights(c, t, k, out) {
  const x = clamp(t, 0, 1) * (c.n - 1),
    i = Math.round(x),
    f = x - i;
  const W = [0.5 * (0.5 - f) ** 2, 0.75 - f * f, 0.5 * (0.5 + f) ** 2];
  for (let j = -1; j <= 1; j++) if (W[j + 1] * k > 1e-4) out.push([c.first + clamp(i + j, 0, c.n - 1), W[j + 1] * k]);
  return out;
}
/** How much a point belongs to a limb, and where along it: axial and lateral falloff at the limb's root. */
function limb(c, p, r, a0, a1, w0 = 1.15, w1 = 2.1, under = 0) {
  const d = sub(p, c.p0),
    ax = dot(d, c.dir),
    lat = len(sub(d, mul(c.dir, ax)));
  if (under) {
    const u = under * sstep(0.05, 0.32, -(d[1] - c.dir[1] * ax));
    a0 += u;
    a1 += u;
  } // on its underside a limb can take hold further out, or the bottom of a tight armpit is dragged along into a flap
  return { t: ax / c.len, k: sstep(a0, a1, ax) * (1 - sstep(r * w0, r * w1, lat)), ax, lat };
}
/** The skin weights of a rest-pose point of the one-piece body (dome, stalks, arms, hands, tail). */
export function bodyWeights(p) {
  const out = [];
  let left = 1;
  for (const e of EYES) {
    const l = limb(e.chain, p, 0.34, 0.1, 0.62, 1.0, 1.55);
    if (l.k > 0) {
      chainWeights(e.chain, l.t, l.k, out);
      left -= l.k;
    }
  }
  {
    const l = limb(TAIL.chain, p, 0.42, 0.25, 0.72);
    if (l.k > 0) {
      chainWeights(TAIL.chain, l.t, l.k, out);
      left -= l.k;
    }
  }
  for (const a of ARMS) {
    const l = limb(a.chain, p, 0.38, 0.22, 0.8, 1.0, 1.45, a.side < 0 ? 0.3 : 0);
    const k = Math.max(l.k, sstep(1.3, 1.5, l.ax) * (l.lat < 0.95 ? 1 : 0));
    if (k <= 0) continue;
    let fk = 0;
    if (l.ax > a.len - 0.1) {
      // fingers: the nearest two share a point, by distance
      const F = a.fingers.map((f) => {
        const d = sub(p, f.p0),
          ax = dot(d, f.chain.dir);
        return { f, ax, d: len(sub(d, mul(f.chain.dir, clamp(ax, 0, f.l)))) / f.r };
      });
      const S = F.map((q) => Math.exp(-12 * (q.d - 1))),
        sum = S.reduce((x, y) => x + y, 0);
      const best = F.map((q, i) => ({ ...q, w: S[i] / sum }))
          .sort((x, y) => y.w - x.w)
          .slice(0, 2),
        bs = best[0].w + best[1].w;
      for (const q of best) {
        const w = (q.w / bs) * sstep(-0.06, 0.12, q.ax) * k;
        if (w > 0) {
          chainWeights(q.f.chain, q.ax / q.f.l, w, out);
          fk += w;
        }
      }
    }
    if (k - fk > 1e-4) chainWeights(a.chain, l.t, k - fk, out);
    left -= k;
  }
  if (left > 1e-4) chainWeights(SPINE, p[1] / SPINE.len, left, out);
  out.sort((a, b) => b[1] - a[1]);
  out.length = Math.min(out.length, 8);
  const s = out.reduce((a, b) => a + b[1], 0);
  for (const o of out) o[1] /= s;
  return out;
}
