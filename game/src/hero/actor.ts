/**
 * src/hero/actor.ts: Thumbsquish, the actor. Reads the World and draws one pose for every beat (12 a second).
 * How it works: `goal()` decides the drawing he is heading for, from what he is doing and how long ago things happened. Springs carry him there, body
 * first, then stalks, fingers and tail, so everything soft arrives late. When something happens NOW (a jump, a landing) the body is simply put in its
 * key drawing on the next beat, and only the soft parts are left to catch up. Directions here are the picture's: x right, y up, z to us.
 */
// @ts-nocheck
import { delta, walkR } from '../geom';
import { POT_PINCHES, bulkOf, drawnOf as scaleOf, rulesOf } from '../sim/tune';
import { ARMS, EYES, REF_YAW, VF, VR, VT, dot, lease, mul, release, sstep, sub, unit, v3 } from './rigdef.js';
import { L, M, R, arm, base, CH, fill, flat, keyed } from './show.js';
import { eyeInfo, handInfo, hangAt, qAxis, qFrame, qMul, solve } from './rig.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  mix = (a, b, t) => a + (b - a) * t,
  TAU = Math.PI * 2;
/** One of his units on the screen: he was sculpted five times too big. */
export const MODEL = 0.2;
/** Little things the effects should know: he has just torn himself loose from the glaze; the teapot spills a drop. */
export const SIGNS = { tug: false, pour: false };
const env = (u, a, b, c, d) => sstep(a, b, u) * (1 - sstep(c, d, u));
/** A hand in his own space, seen from the front: x right, y up from his feet, z near. Fingers along d, palm facing n. */
// (it is show.js's `arm`, written into one of two sheets of paper that are used again: hand it to put() at once)
const SHEET = [0, 1].map((k) => ({ ...L.hang, ...arm(k, 320, 320, 1, [1, 0, 0], [0, 0, 1]) })),
  WAS = SHEET.map((q) => ({ ...q })),
  facing = (d) => v3(VR[0] * d[0] + VF[0] * d[2], d[1], VR[2] * d[0] + VF[2] * d[2]);
const A = (k, x, y, z, d, n, o) => {
  const T = SHEET[k],
    from = WAS[k];
  for (const q in from) if (typeof from[q] === 'number') T[q] = from[q];
  T.wr = 0;
  T.raise = -0.4;
  T.out = 0.2;
  T.h0 = T.h1 = 0.95;
  if (o) for (const q in o) T[q] = o[q];
  const D = unit(facing(d)),
    N0 = facing(n),
    Q = qFrame(ARMS[k].dir, ARMS[k].palm, D, unit(sub(N0, mul(D, dot(N0, D))))),
    a = x - 0.3,
    b = y - 2.77;
  for (let i = 0; i < 3; i++) T.p[i] = VT[i] + VR[i] * a + VF[i] * z + (i === 1 ? b : 0);
  for (let i = 0; i < 4; i++) T.q[i] = Q[i];
  return T;
};
const ASK_IN = [0.06, 0.3, 0.18],
  ASK_DOWN = [1.44, 1.25, 1.62],
  ASK_UP = [2.74, 2.62, 2.84],
  POINT = [0.0, 1.0, 1.1],
  CLASP = [0.9, 0.95, 1],
  CALM = [
    [74, 70, 74],
    [76, 78, 76],
  ],
  FIST = [1.05, 1.1, 1.15],
  OPEN = [-0.12, -0.16, -0.1],
  SOFT = [0.35, 0.4, 0.45],
  LIMP = [0.45, 0.55, 0.4];

// ---------------------------------------------------------------- springs: [follows this fast (Hz), settles this much (1 = no bounce), late: never put straight into a key drawing]
const RULES = [
  [/^sy$/, 4.4, 0.3],
  [/^(belly|chest)$/, 3.8, 0.3],
  [/^(side|lean)$/, 4.6, 0.45],
  [/^twist$/, 4.2, 0.4],
  [/^yaw$/, 4.4, 0.62],
  [/^(y|taper|bow|str)$/, 7, 0.6],
  [/^roll$/, 5, 0.5],
  [/^(strA|pivot|lump|lumpAt|eyeK|x|z|slope)$/, 0, 1],
  [/^stalk\.0\.f[xz]/, 3.5, 0.26, 1],
  [/^stalk\.1\.f[xz]/, 2.7, 0.24, 1],
  [/^stalk\.2\.f[xz]/, 3.1, 0.26, 1],
  [/^stalk\.\d\.len/, 4.8, 0.3, 1],
  [/^stalk/, 0, 1],
  [/^eye\.\d\.(yaw|pitch)/, 10, 0.7],
  [/^eye\.\d\.pupil/, 8, 0.6],
  [/^eye\.\d\.ball/, 6.5, 0.3],
  [/^eye\.\d\.s$/, 6, 0.3],
  [/^eye\.\d\.size/, 7, 0.35],
  [/^eye\.\d\.(up|lo)/, 14, 0.8],
  [/^eye/, 6, 0.6],
  [/^arm\.\d\.(p|w)\b/, 6.5, 0.5],
  [/^arm\.\d\.(q|wq)/, 8, 0.75],
  [/^arm\.\d\.pin/, 0, 1],
  [/^arm/, 6, 0.75],
  [/^(fingers|spread)/, 6, 0.42, 1],
  [/^(curl|stiff|tailLen)$/, 2.8, 0.38, 1],
  [/^(wag|tailUp|tailWave)$/, 2.6, 0.27, 1],
  [/^mouth/, 9, 0.6],
  [/^tongue/, 5, 0.4, 1],
  [/./, 8, 0.7],
];
const N = CH.length,
  HZ = new Float64Array(N),
  LATE = new Uint8Array(N),
  IX = {};
CH.forEach((c, i) => {
  IX[c] = i;
  const r = RULES.find(([re]) => re.test(c));
  HZ[i] = r[1] * TAU;
  LATE[i] = r[3] ? 1 : 0;
});
// each spring is solved exactly for the length of one drawing: [place, place from speed, speed from place, speed], one row for every rule
const RULE = new Uint8Array(N),
  STEP = new Float64Array(RULES.length * 4);
CH.forEach((c, i) => {
  RULE[i] = RULES.findIndex(([re]) => re.test(c));
});
function solveSprings(dt, quick) {
  RULES.forEach((r, k) => {
    const w = r[1] * TAU * quick,
      z = Math.min(r[2], 0.999),
      o = k * 4;
    if (!w) return;
    const wd = w * Math.sqrt(1 - z * z),
      e = Math.exp(-z * w * dt),
      c = Math.cos(wd * dt),
      s = Math.sin(wd * dt),
      q = (z * w) / wd;
    STEP[o] = e * (c + q * s);
    STEP[o + 1] = (e * s) / wd;
    STEP[o + 2] = (-e * s * w * w) / wd;
    STEP[o + 3] = e * (c - q * s);
  });
}
const at_ = (n, f) => Array.from({ length: n }, (_, i) => IX[f(i)]),
  STIFF = ['sy', 'y', 'side', 'str', 'roll', 'belly', 'twist'].map((c) => IX[c]),
  W_ = at_(2, (q) => `arm.${q}.w.0`),
  WQ = at_(2, (q) => `arm.${q}.wq.0`),
  PIN = at_(2, (q) => `arm.${q}.pin`),
  FZ = at_(3, (i) => `stalk.${i}.fz`),
  LEN = at_(3, (i) => `stalk.${i}.len`);
const QS = CH.flatMap((c, i) => (/\.w?q\.0$/.test(c) ? [i] : []));

/** The gallop, four drawings: reach, plant, heave, fly. x is the way he is going, measured from his feet; the hands pass from ahead of him to behind. */
const GALLOP = {
  sy: [1.0, 0.72, 1.2, 1.06],
  tx: [0.5, 0.1, 0.46, 0.36],
  y: [0.42, 0, 0.05, 0.7],
  str: [0.2, 0.06, 0.02, 0.1],
  belly: [-0.02, 0.16, -0.02, -0.03],
  hx: [2.7, 1.75, -0.7, 0.5],
  hy: [0.8, 0.27, 0.3, 1.5],
  hz: [1.0, 1.25, 1.35, 1.5],
  grab: [0.1, 1, 0.9, 0.4],
  drag: [-0.45, 0.5, -0.45, -0.7],
  len: [1.05, 0.78, 1.22, 1.1],
  tail: [0.2, -0.1, 0.05, 0.42],
};
/** Hauling a wall up out of itself: arms take turns, one reaching high, one dragging back. */
const HAUL = {
  hx: [2.0, 2.3, 0.6, -1.0],
  hy: [2.3, 0.5, 0.26, 1.0],
  hz: [1.2, 1.5, 1.6, 1.4],
  sy: [1.08, 0.84, 1.08, 0.84],
  tx: [0.34, 0.52, 0.34, 0.52],
};
const cyc = (K, c) => {
  const x = (((c % 1) + 1) % 1) * 4,
    i = Math.floor(x),
    t = x - i,
    a = K[(i + 3) % 4],
    b = K[i],
    d = K[(i + 1) % 4],
    e = K[(i + 2) % 4];
  return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
};

const PICKS = [
  ['fret', 2.4, 3],
  ['double', 3.3, 2],
  ['scratch', 1.7, 2],
  ['hello', 5.6, 1],
  ['boing', 2.4, 2.5],
  ['radio', 4.2, 2.5],
  ['stare', 2.8, 2],
  ['vase', 3.4, 1.2],
  ['yawn', 3.6, 1],
];

export function createActor() {
  let seed = 77;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const REST = flat(base(), new Float64Array(N)),
    G = base(),
    P = base(),
    goalV = new Float64Array(N),
    x = REST.slice(),
    v = new Float64Array(N);
  /** Seconds since each thing last happened. */
  const ago = {},
    since = (k) => ago[k] ?? 99;
  const met = new Set(),
    S = {
      ride: 0,
      rideV: 0,
      sought: '',
      cyc: 0,
      haul: 0,
      pvx: 0,
      pvy: 0,
      pdx: 0,
      air: 0,
      top: 0,
      face: 1,
      fall: 0,
      hit: 0,
      idle: 0,
      fid: null,
      fidT: 0,
      next: 1.4,
      gulps: [],
      act: null,
      actT: 0,
      mode: '',
      modeT: 0,
      yaw: 0,
      snap: true,
      look: null,
      lookId: null,
      float: 0,
      lookT: 0,
      wander: [0, 0, 0].map(() => ({ a: 0, b: 0, t: 0 })),
      blink: [1.2, 2.3, 3.1],
      near: null,
      flatT: 0,
      ran: 0,
      throwDir: [1, 0],
      hand: 0,
      step: 0,
    };
  /** What he holds: drawn by the lumps. Places are in his own units, from his feet. */
  const held = { on: false, p: [0, 0, 0], r: 0, from: null, dir: [1, 0, 0], squash: 0 };

  // ---------------------------------------------------------------- the vocabulary
  const mouth = (m, w = 1) => {
    const T = G.mouth,
      a = T.top,
      b = T.bot,
      c = m.top,
      d = m.bot;
    for (let i = 0; i < 7; i++) {
      a[i] += (c[i] - a[i]) * w;
      b[i] += (d[i] - b[i]) * w;
    }
    T.xl += (m.xl - T.xl) * w;
    T.xr += (m.xr - T.xr) * w;
    T.zt += (m.zt - T.zt) * w;
    T.zb += (m.zb - T.zb) * w;
  };
  const mouth2 = (a, b) => {
    mouth(a);
    for (const k of ['top', 'bot'])
      for (let i = 3; i < 7; i++) G.mouth[k][i] = mix(a[k][i], b[k][i], [0.45, 0.85, 1, 1][i - 3]);
    G.mouth.xr = b.xr;
  };
  const put = (k, a) => {
    const T = G.arm[k];
    for (const q in a) {
      const v = a[q];
      if (typeof v === 'number') T[q] = v;
      else for (let i = 0; i < v.length; i++) T[q][i] = v[i];
    }
  };
  /** Hold on to a place in the picture: x the way of the picture, y up from his feet. */
  const pin = (k, px, py, pz, d, n, on = 1) => {
    const D = unit(d),
      q = unit(sub(n, mul(D, dot(n, D))));
    const T = G.arm[k];
    T.raise = -0.15;
    T.out = 0.45;
    T.h0 = 0.95;
    T.h1 = 0.9;
    T.wr = 0.15;
    T.hug = 0;
    T.pin = on;
    T.w[0] = px;
    T.w[1] = py;
    T.w[2] = pz;
    const Q = qFrame(ARMS[k].dir, ARMS[k].palm, D, q);
    for (let i = 0; i < 4; i++) T.wq[i] = Q[i];
  };
  const fingers = (k, f, s) => {
    const T = G.fingers[k];
    for (let i = 0; i < 3; i++) T[i] = f[i];
    G.spread[k] = s;
  };
  const TILT = [1, 0.4, -1],
    lids = (up, lo = up, tilt = 0) => {
      for (let i = 0; i < 3; i++) {
        const e = G.eye[i];
        e.up = typeof up === 'number' ? up : up[i];
        e.lo = typeof lo === 'number' ? lo : lo[i];
        e.tilt = tilt * TILT[i];
      }
    };
  const each = (T, o) => {
      for (const k in o) {
        const v = o[k];
        for (let i = 0; i < 3; i++) T[i][k] = typeof v === 'number' ? v : v[i];
      }
    },
    eyes = (o) => each(G.eye, o),
    stalks = (o) => each(G.stalk, o);
  const gaze = (i, a, b) => {
      G.eye[i].yaw = a;
      G.eye[i].pitch = b;
    },
    allGaze = (a, b) => {
      for (let i = 0; i < 3; i++) gaze(i, a, b);
    };
  const jit = (t, k) => Math.sin(t * 71 + k * 2.3) * 0.6 + Math.sin(t * 113 + k * 5.1) * 0.4;
  const shake = (t, a) => {
    G.x += 0.03 * a * jit(t, 1);
    G.side += 0.03 * a * jit(t, 2);
    G.stalk.forEach((s, i) => {
      s.fz += 0.07 * a * jit(t, 3 + i);
    });
    for (const k of [0, 1]) {
      G.arm[k].p[1] += 0.05 * a * jit(t, 7 + k);
      G.arm[k].w[1] += 0.05 * a * jit(t, 7 + k);
    }
  };
  const limpArms = () => {
    put(0, L.hang);
    put(1, R.hang);
    fingers(0, LIMP, -0.1);
    fingers(1, LIMP, -0.1);
  };
  // his old performance is worked out once for every drawing of it, and kept: which numbers it sets, and what they are
  let sets = null;
  const film = new Map(),
    sheet = base(),
    row = new Float64Array(N);
  const show = (t) => {
    if (!sets) {
      const a = new Float64Array(N).fill(0.123),
        b = new Float64Array(N).fill(0.456),
        c = new Float64Array(N);
      fill(sheet, a);
      flat(keyed(1, sheet), c);
      fill(sheet, b);
      flat(keyed(1, sheet), row);
      sets = new Uint8Array(N);
      for (let i = 0; i < N; i++) sets[i] = c[i] === row[i] ? 1 : 0;
      sets[IX.eyeK] = 0;
    }
    const n = Math.round(t * 24);
    let f = film.get(n);
    if (!f) film.set(n, (f = Float64Array.from(flat(keyed(n / 24, sheet), row))));
    flat(G, row);
    for (let i = 0; i < N; i++) if (sets[i]) row[i] = f[i];
    fill(G, row);
  };
  /** Going flat: remodelled into one fat pat, the arms lying along its rim. */
  const pancake = (sy = 0.4) => {
    G.sy = sy;
    G.taper = 0;
    G.bow = 0;
    put(0, L.tuck);
    put(1, R.tuck);
    fingers(0, SOFT, 0.1);
    fingers(1, SOFT, 0.1);
    mouth(M.clamp);
    G.str = 0;
  };

  // ---------------------------------------------------------------- what he looks at
  const NOTICE = {
    friend: [5, 3],
    finial: [9, 5],
    print: [3.4, 2.6],
    check: [2.5, 1],
    thumb: [9, 6],
    needle: [2.4, 2.2],
    wire: [3, 2.4],
    pedal: [4, 1],
    sponge: [2, 0.8],
  };
  const SEEN = { x: 0, y: 0, kind: '', id: '' };
  function notice(w) {
    const h = w.hero,
      s = w.level.shells[h.shell],
      Rr = walkR(s, h.y),
      to = (o, dy) => ({ x: delta(s, o.u, h.u) * Rr, y: o.y + dy - h.y - 0.7 });
    if (h.look && h.look.shell === h.shell) return { ...to(h.look, 0.4), kind: 'look', id: 'look' };
    for (const l of w.lumps)
      if (l.shell === h.shell && (l.state === 'fly' || l.state === 'home')) {
        const p = to(l, 0.1);
        return { ...p, kind: 'lump', id: 'lump' + l.id };
      }
    let best = null,
      bw = 0;
    for (let i = 0; i < w.things.length; i++) {
      const t = w.things[i];
      if (t.shell !== h.shell || Math.abs(t.y - h.y) > 9) continue;
      const q = NOTICE[t.def.kind];
      if (!q || (t.def.kind === 'print' && t.on)) continue;
      const x = delta(s, t.u, h.u) * Rr,
        y = t.y + (t.def.kind === 'friend' ? 0.6 : 0.4) - h.y - 0.7,
        d = Math.sqrt(x * x + y * y);
      if (d < q[0] && q[1] / (1 + d) > bw) {
        bw = q[1] / (1 + d);
        best = SEEN;
        best.x = x;
        best.y = y;
        best.kind = t.def.kind;
        best.id = t.def.id;
      }
    }
    return best;
  }
  /** Everyone looks at the same thing, but not at the same time, and one of them is always checking something else. */
  function look(w, dt, k, calm) {
    const h = w.hero,
      t = notice(w),
      ahead = h.face * (calm ? 0.35 : 0.62);
    if ((t ? t.id : null) !== S.lookId) {
      S.lookId = t ? t.id : null;
      S.lookT = 0;
      if (t && calm) for (const q of S.wander) q.t = Math.min(q.t, 0.1);
    }
    S.look = t;
    S.lookT += dt;
    for (let i = 0; i < 3; i++) {
      const W = S.wander[i];
      W.t -= dt;
      if (W.t <= 0) {
        W.t = 0.5 + rnd() * (i === 0 ? 1.2 : 2.4);
        W.a = (rnd() - 0.5) * (i === 0 ? 1.5 : 0.7);
        W.b = (rnd() - 0.45) * 0.5;
        W.off = rnd() < [0.4, 0.12, 0.22][i];
      }
      let a = ahead + W.a * (calm ? 0.8 : 0.25),
        b = W.b * (calm ? 0.8 : 0.3) - 0.03;
      if (t && S.lookT > [0.0, 0.34, 0.17][i] && !(W.off && S.lookT > 1 && calm)) {
        const ey = eyeInfo[i].c[1] * MODEL * k;
        a = clamp(Math.atan2(t.x - eyeInfo[i].c[0] * MODEL * k, 1.1), -0.95, 0.95);
        b = clamp(Math.atan2(t.y + 0.7 - ey, 1.2 + Math.abs(t.x) * 0.6), -0.4, 0.5);
      } else if (W.off && calm) {
        a = 0;
        b = 0;
      } // this one is looking at you
      gaze(i, a, b);
    }
    return t;
  }

  // ---------------------------------------------------------------- moving about
  /** Over himself he goes, like a beanbag chair down a hill. What turns him is the big body's (bulk.js); here he holds on to his belly, tucks in his eyes, and gets dizzy. */
  function rolling(w, dt, k, sp) {
    const h = w.hero,
      f = Math.sign(h.vx) || h.face,
      e = clamp(sp * 1.5, 0, 1),
      c = (S.cyc += dt * (0.7 + sp));
    G.yaw = f * 0.12;
    G.sy = 1 + 0.05 * Math.sin(c * TAU);
    put(0, L.hug);
    put(1, R.hug);
    fingers(0, SOFT, 0.1);
    fingers(1, SOFT, 0.1);
    stalks({
      len: [0.9, 1, 0.88],
      fz: [-0.45 * e, 0.12 * Math.sin(c * TAU), 0.5 * e].map((z) => z - f * 0.35 * e),
      fx: 0.05,
    });
    [0, 1, 2].forEach((i) =>
      gaze(i, 0.45 * e * Math.cos(c * 1.5 * TAU + i * 2.1) + f * 0.25, 0.4 * e * Math.sin(c * 1.5 * TAU + i * 2.1)),
    );
    lids([92, 80, 96], [84, 76, 88]);
    eyes({ pupil: -0.2 * e, ball: 1.08 });
    mouth(Math.sin(c * TAU) > 0 ? M.catch : M.oh, 0.9);
    G.curl = 1.3;
    G.tailLen = 0.8;
  }
  function run(w, dt, k, sp) {
    if (big > 0.25) return rolling(w, dt, k, sp);
    const h = w.hero,
      f = Math.sign(h.vx) || h.face,
      stride = Math.max(1.72 * k ** 0.55, Math.abs(h.vx) * 0.0834 * 3),
      amp = clamp(0.35 + sp * 0.75, 0, 1.1);
    S.cyc += (Math.abs(h.vx) * dt) / stride;
    const c = S.cyc,
      a = (K, d = 0) => cyc(GALLOP[K], c - d) * amp;
    G.sy = mix(1, cyc(GALLOP.sy, c), amp);
    G.side = f * a('tx');
    G.y = Math.max(0, a('y'));
    G.str = a('str');
    G.strA = f > 0 ? 0.12 : -0.12;
    G.belly = a('belly');
    if (f > 0) {
      G.yaw = 1.48;
      G.twist = -0.78;
    } else G.yaw = -0.46;
    const front = f > 0 ? 1 : 0;
    for (let j = 0; j < 2; j++) {
      const back = j !== front,
        d = back ? 0.13 : 0,
        grab = clamp(cyc(GALLOP.grab, c - d), 0, 1),
        hx = cyc(GALLOP.hx, c - d) - (back ? 0.7 : 0),
        hy = Math.max(0.26, cyc(GALLOP.hy, c - d));
      pin(
        j,
        f * hx * mix(0.7, 1, amp),
        hy,
        cyc(GALLOP.hz, c - d) + (back ? 0.15 : -0.15),
        v3(f * mix(0.9, 0.25, grab), mix(0.35, -0.75, grab), 0.35),
        v3(-f * 0.4, -0.7, -0.3),
      );
      for (let i = 0; i < 3; i++) G.fingers[j][i] = mix(OPEN[i] + 0.2, FIST[i], grab);
      G.spread[j] = mix(0.45, -0.3, grab);
    }
    for (let i = 0; i < 3; i++) {
      const s = G.stalk[i];
      s.fz = f * (cyc(GALLOP.drag, c + 0.16 - 0.05 * i) * amp - 0.3 * sp);
      s.fx = -0.12 + 0.05 * i;
      s.len = mix(1, cyc(GALLOP.len, c - 0.05 * i), amp);
    }
    {
      const up = h.slope * f;
      if (up > 0.15) {
        G.side += f * Math.min(0.3, up * 0.4);
        G.sy *= 0.96;
      } else if (up < -0.15) {
        G.side += f * Math.max(-0.34, up * 0.5);
        G.belly += 0.05;
      }
    } // up a slope he leans into it, down it he sits back
    G.curl = 0.62;
    G.stiff = f > 0 ? 0.62 : 0.34;
    G.wag = f > 0 ? 1.75 : -0.35;
    G.tailUp = 0.12 + a('tail', 0.2);
    G.tailWave = 0.3 * Math.sin((c - 0.3) * TAU);
    G.tailLen = f > 0 ? 1.2 : 1.02;
    if (f > 0) G.tailUp -= 0.15;
    look(w, dt, k, false);
    const tired = h.size <= 2 ? 1 : 0;
    lids(tired ? 86 : 80, tired ? 86 : 78, 0.22);
    for (const e of G.eye) e.pupil = tired ? -0.25 : -0.05;
    const puff = Math.sin(c * TAU) > 0;
    mouth(puff ? M.catch : M.oh, 0.9);
  }
  function shuffle(w, dt, k) {
    // flat on the ground: a flatfish on its way somewhere
    const h = w.hero,
      sp = clamp(Math.abs(h.vx) / 2.1, 0, 1),
      f = h.face;
    S.cyc += (Math.abs(h.vx) * dt) / 0.62;
    const c = S.cyc * TAU,
      s = Math.sin(c),
      t = S.flatT;
    pancake(0.4);
    G.str = 0.17 * s * sp;
    G.roll = 0.075 * Math.cos(c) * sp;
    G.y = 0.1 * Math.max(0, Math.cos(c)) * sp;
    G.side = f * 0.16 * sp;
    G.yaw = f * 0.42;
    G.bow = 0.1 * s * sp;
    stalks({
      len: [0.36, 0.5, 0.42],
      fx: [0.75, 0.62, 0.7],
      fz: [-0.5, 0.05, 0.5].map((q, i) => q - f * sp * (0.3 + 0.14 * Math.sin(c - i))),
    });
    G.curl = 1.08;
    G.wag = 0.1 + 0.5 * sp * Math.cos(c - 1);
    G.tailUp = -0.05;
    look(w, dt, k, true);
    lids([58, 52, 58], [60, 58, 60], -0.1);
    eyes({ pupil: -0.1 });
    if (!sp && t > 0.12) {
      const g = sstep(0.12, 1.1, t);
      shake(S.clock, 0.35 + g * 0.8);
      G.sy -= 0.03 * g;
      G.belly += 0.05 * g;
      if (t < 0.34 || h.look) return;
      lids([26, mix(44, 12, g), 22], [30, 30, 26], -0.5);
      eyes({ s: 0.92 });
    } // wound up like a spring
  }
  function airborne(w, dt, k) {
    if (ago.pour < 0.47) return pouring(ago.pour);
    const h = w.hero,
      up = clamp(h.vy / 11, -1, 1),
      f = h.face,
      vx = clamp(h.vx / 5.5, -1, 1),
      j = since('jump'),
      sprung = S.sprung,
      hang = Math.exp(-((h.vy / 3.4) ** 2)),
      fall = clamp((-h.vy - 2) / 9, 0, 1),
      long = sstep(0.75, 1.1, S.fall),
      t = S.clock;
    G.yaw = f * 0.5;
    G.curl = 0.72;
    mouth(M.catch);
    // rising: a carrot, point down. At the top: round, everything still going up without him. Falling: long again, all of it trailing above.
    const rise = clamp(up, 0, 1);
    G.sy = 1 + 0.42 * rise - 0.1 * hang + 0.2 * fall;
    G.taper = 0.42 * rise + 0.22 * fall - 0.05 * hang;
    G.belly = 0.08 * hang;
    G.side = vx * (0.34 * rise + 0.16 * hang - 0.2 * fall);
    G.y = 0.1;
    const ax = f > 0 ? 1 : 0;
    put(
      0,
      A(
        0,
        -1.9,
        1.5 + 1.7 * rise + 1.5 * fall + 0.5 * hang,
        0.9,
        [-0.7, 0.2 + rise * 0.6 + fall * 0.7, 0.3],
        [0, -0.7, 0.5],
        { raise: 0.2, out: 0.6 },
      ),
    );
    put(
      1,
      A(
        1,
        2.1,
        1.3 + 1.4 * rise + 1.8 * fall + 0.7 * hang,
        1.0,
        [0.75, 0.1 + rise * 0.6 + fall * 0.8, 0.3],
        [0, -0.7, 0.5],
        { raise: 0.2, out: 0.7 },
      ),
    );
    if (rise > 0.35)
      put(ax, A(ax, ax ? 1.5 : -1.3, 3.5, 1.2, [ax ? 0.35 : -0.35, 0.95, 0.2], [0, -0.1, 1], { raise: 0.5, out: 0.4 })); // the leading hand goes first
    fingers(0, OPEN, 0.45);
    fingers(1, OPEN, 0.4);
    stalks({
      len: [0, 1, 2].map((i) => 1 - 0.3 * rise + 0.28 * hang + (0.5 + 0.12 * i) * fall),
      fz: [-0.16, 0, 0.18].map((q) => q * (1 + hang + fall) - vx * (0.5 * rise + 0.25 * fall + 0.12)),
      fx: -0.1,
    });
    G.tailUp = -0.5 * rise + 0.25 * hang + 0.7 * fall;
    G.stiff = 0.45 * rise + 0.3 * fall;
    G.wag = f > 0 ? 0.6 : -0.1;
    look(w, dt, k, false);
    if (rise > 0.3)
      G.eye.forEach((e, i) => {
        e.pitch = mix(e.pitch, 0.5, 0.7);
      });
    if (fall > 0.15)
      G.eye.forEach((e, i) => {
        e.pitch = mix(e.pitch, -0.55, 0.85);
      });
    lids(86 + 4 * hang, 84, 0.15);
    eyes({ pupil: -0.2 * hang - 0.42 * fall, ball: 1 + 0.1 * hang + 0.12 * fall });
    if (hang > 0.5) mouth(M.oh);
    if (fall > 0.3) mouth(M.gasp);
    if (hang > 0.75 && S.air > 0.2) gaze(2, 0.05, 0); // at the very top one of them glances at us
    if (long > 0) {
      // this is taking a while
      mouth(M.cavern, long);
      Object.assign(G.tongue, {
        up: 0.6 * long,
        curl: 0.4 * long,
        len: 1 + 0.5 * long,
        fat: 1 + 0.4 * long,
        ws: Math.sin(t * 20) * 0.7 * long,
        wc: Math.cos(t * 20) * 0.7 * long,
      });
      G.sy += 0.22 * long;
      eyes({ ball: 1.25 + 0.2 * long, pupil: -0.7, up: 90, lo: 88 });
      for (const q of [0, 1]) {
        const c = t * 19 + q * 2.6,
          s = q ? 1 : -1;
        put(
          q,
          A(
            q,
            s * (2.0 + 0.5 * Math.cos(c)),
            3.2 + 0.9 * Math.sin(c),
            0.8,
            [s * 0.7, 0.7 + 0.4 * Math.sin(c), 0.2],
            [0, 0, 1],
            { raise: 0.4, out: 0.6 },
          ),
        );
      }
      shake(t, long);
    }
    if (j < 0.09) {
      // the leap: legs he does not have, still touching the ground
      const b = sprung ? 1.35 : 1;
      G.sy = 1 + 0.6 * b;
      G.taper = 0.62;
      G.y = 0;
      G.side = vx * 0.42;
      stalks({ len: 0.55, fz: [-0.1, 0, 0.12].map((q) => q - vx * 0.3), fx: 0.1 });
      lids([30, 44, 30], [40, 50, 40], -0.4);
      mouth(M.press);
      S.snap = true;
      if (sprung) {
        G.str = 0.12;
        G.strA = Math.PI / 2;
        lids(8, 10, -0.6);
      }
    } else if (sprung && j < 0.55) {
      mouth(M.smile, 0.9);
      eyes({ ball: 1.22, pupil: 0.1 });
      G.sy += 0.15 * (1 - j / 0.55);
    }
  }
  function slam(w) {
    // an iron coming down
    const t = S.modeT;
    G.yaw = w.hero.face * 0.15;
    put(0, L.tuck);
    put(1, R.tuck);
    for (const q of [0, 1]) {
      G.arm[q].hug = 0;
      fingers(q, FIST, -0.4);
    }
    if (t < 0.1) {
      G.sy = 0.78;
      G.belly = 0.18;
      G.y = 0.5;
      stalks({ len: 0.5, fx: 0.2 });
      lids(-4, 4);
      mouth(M.seal);
      S.snap = true;
      G.curl = 1.1;
      return;
    }
    G.sy = 1.22;
    G.taper = -0.62;
    G.belly = 0.1;
    G.str = 0.1;
    G.strA = Math.PI / 2;
    put(0, A(0, -1.5, 3.7, 0.7, [-0.3, 0.95, 0], [0, 0, 1]));
    put(1, A(1, 1.6, 3.9, 0.8, [0.3, 0.95, 0], [0, 0, 1]));
    stalks({ len: [1.7, 1.9, 1.8], fz: [-0.1, 0, 0.12], fx: -0.1 });
    lids(10, 8, -0.7);
    mouth(M.clamp);
    G.tailUp = 0.9;
    G.stiff = 0.7;
    eyes({ s: 1.12 });
  }
  function cling(w, dt, k) {
    if (ago.string < 1.3) return onString(w, ago.string);
    if (ago.haul < 0.45) return hauling(w, dt, k, ago.haul);
    const h = w.hero,
      s = h.wall || h.face,
      t = S.clock,
      slide = clamp(-h.vy / 1.6, 0, 1),
      q = s > 0 ? 1 : 0,
      o = 1 - q;
    G.yaw = s * 0.72;
    G.roll = s * 0.2;
    G.pivot = 1.2;
    G.str = 0.16;
    G.strA = Math.PI / 2 - s * 0.1;
    G.side = s * 0.24;
    G.sy = 1.05;
    G.belly = -0.04;
    G.taper = -0.12;
    G.x = s * 0.35;
    pin(q, s * 2.75, 3.5 + 0.12 * Math.sin(t * 9), 2.5, [s * 0.75, 0.65, 0], [0, 0.1, -1]);
    pin(o, s * 2.6, 1.9 - 0.12 * Math.sin(t * 9), 2.6, [s * 0.95, 0.15, 0], [0, 0.1, -1]);
    fingers(0, [0.1, 0.02, 0.08], 0.55);
    fingers(1, [0.1, 0.02, 0.08], 0.55);
    stalks({ len: [1.12, 1.2, 1.1], fz: [-0.1, 0, 0.1].map((z) => z - s * 0.42), fx: 0.05 });
    look(w, dt, k, false);
    for (const i of [0, 2]) gaze(i, s * 0.25, -0.6);
    gaze(1, S.modeT % 1.1 < 0.6 ? 0 : s * 0.6, -0.1);
    lids([84, 80, 84], [78, 80, 78], 0.5);
    eyes({ pupil: -0.4 });
    mouth(M.press);
    G.curl = 0.85;
    G.tailUp = 0.45 * slide;
    G.wag = -s * 0.3;
    shake(t, 0.5 + slide * 0.5);
  }
  function pull(w, dt, k) {
    const h = w.hero,
      f = Math.sign(h.vx) || h.face,
      t = S.clock;
    S.haul += (Math.abs(h.vx) * dt) / 2.6;
    const c = S.haul,
      C = (K, d = 0) => cyc(HAUL[K], c - d);
    G.yaw = f * 0.58;
    G.sy = C('sy') * 0.95;
    G.side = f * C('tx');
    G.belly = 0.14;
    G.chest = 0.08;
    G.str = 0.1;
    G.strA = f * 0.5;
    G.y = 0;
    for (const j of [0, 1]) {
      const d = j === (f > 0 ? 1 : 0) ? 0 : 0.5,
        g = clamp(1.4 - C('hy', d) * 0.5, 0, 1);
      pin(
        j,
        f * C('hx', d),
        Math.max(0.27, C('hy', d)),
        C('hz', d) - 0.2,
        [f * 0.6, mix(0.4, -0.7, g), 0.2],
        [-f * 0.6, -0.6, -0.3],
      );
      fingers(
        j,
        FIST.map((q) => q * (0.3 + 0.7 * g)),
        0.1,
      );
    }
    stalks({
      len: [0.92, 1.05, 0.95],
      fz: [-0.14, 0, 0.1].map((z, i) => z - f * (0.3 + 0.16 * Math.sin(c * 2 * TAU - i))),
      fx: 0.05,
    });
    allGaze(f * 0.6, 0.2);
    const e = (c * 0.5) % 1 < 0.12 ? (f > 0 ? 0 : 2) : -1;
    for (let i = 0; i < 3; i++) {
      const q = G.eye[i];
      q.up = i === e ? 10 : i === 1 ? 62 : 48;
      q.lo = i === e ? 16 : i === 1 ? 58 : 50;
      q.tilt = -0.8 * TILT[i];
    } // narrowed with the effort; one squeezes shut now and then, at the heave eyes({ pupil: -0.3, ball: 1.12 });
    mouth(M.fret);
    mouth(M.bite, 0.75);
    G.curl = 1.12;
    G.wag = f > 0 ? 0.5 : -0.2;
    G.tailUp = 0.2;
    shake(t, 0.9);
  }
  /** Over an edge that is only just too high: the eyes are up there first, then one hand, slap, and then the rest of him, like dough over a bowl. */
  function hauling(w, dt, k, u) {
    const h = w.hero,
      s = h.wall || h.face,
      near = s > 0 ? 1 : 0,
      far = 1 - near,
      top = (S.edge - h.y) / (MODEL * k),
      e = sstep(0.08, 0.26, u),
      f = sstep(0.24, 0.34, u);
    if (u < 0.17) S.snap = true;
    S.wide = true;
    G.yaw = s * 0.5;
    G.sy = mix(1.42, 0.74, e);
    G.side = s * mix(0.3, 0.62, e) * (1 - 0.6 * f);
    G.taper = mix(0.5, -0.25, e);
    G.belly = 0.3 * e;
    G.str = 0.18 * (1 - e);
    G.strA = Math.PI / 2 - s * 0.4;
    G.x = s * 0.3 * e;
    pin(near, s * 2.9, Math.max(0.27, top + 0.3), 1.9, [s * 0.9, -0.2, 0.2], [0, -1, 0.1]);
    if (u < 0.08) put(far, A(far, -s * 1.9, 0.9, 1.0, [-s * 0.5, -0.8, 0.2], [0, 0, 1]));
    else pin(far, s * 1.7, Math.max(0.27, top + 0.3), 2.2, [s * 0.8, -0.3, 0.3], [0, -1, 0.1]);
    fingers(0, OPEN, 0.5);
    fingers(1, OPEN, 0.5);
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i];
      q.len = mix(1.75, 0.95, e) - 0.15 * Math.abs(i - 1);
      q.fz = -s * mix(0.6, 0.9, e) * (1 - 0.8 * f) + 0.16 * (i - 1);
      q.fx = 0.05;
      gaze(i, s * 0.7, -0.3 * (1 - e));
    }
    lids(u < 0.17 ? 90 : [50, 72, 50], u < 0.17 ? 86 : [54, 66, 54], u < 0.17 ? 0 : -0.7);
    eyes({ ball: u < 0.17 ? 1.2 : 1.05, pupil: -0.2 });
    mouth(u < 0.08 ? M.oh : M.fret);
    if (u >= 0.08) mouth(M.bite, 0.7 * (1 - f));
    G.curl = 0.6;
    G.tailUp = -0.5 + 0.9 * e;
    G.stiff = 0.5 * (1 - e);
    G.wag = -s * 0.4;
  }
  /** Over the outer lip of the rim: out toward us like syrup over a spoon, and then he lets go. */
  function pouring(u) {
    const t = S.clock,
      a = sstep(0, 0.2, u),
      e = sstep(0.22, 0.44, u);
    G.yaw = 0;
    G.sy = mix(mix(0.5, 0.62, a), 1.5, e);
    G.lean = mix(0.75 * a, 0.1, e);
    G.belly = 0.3 * a * (1 - e);
    G.taper = mix(-0.45 * a, 0.65, e);
    G.str = 0.2 * e;
    G.strA = Math.PI / 2;
    G.y = 0;
    if (e < 0.4) {
      pin(0, -1.9, 0.3, 1.1, [-0.7, -0.2, 0.6], [0, -1, 0.1]);
      pin(1, 2.0, 0.3, 1.1, [0.7, -0.2, 0.6], [0, -1, 0.1]);
    } else {
      put(0, A(0, -1.3, 4.0, 0.9, [-0.2, 0.95, 0.1], [0, 0, 1], { raise: 0.5, out: 0.3 }));
      put(1, A(1, 1.4, 4.1, 0.9, [0.2, 0.95, 0.1], [0, 0, 1], { raise: 0.5, out: 0.3 }));
    }
    fingers(0, OPEN, 0.4);
    fingers(1, OPEN, 0.4);
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i];
      q.len = mix(1.15, 1.5, e);
      q.fx = mix(0.9 * a, -0.2, e);
      q.fz = 0.2 * (i - 1);
      gaze(i, 0, -0.55);
    }
    lids(98, 90);
    S.wide = true;
    eyes({ ball: 1.12 + 0.1 * e, pupil: -0.3 - 0.3 * e });
    mouth(e > 0.3 ? M.cavern : M.oh);
    G.curl = 0.8;
    G.tailUp = 0.5;
    G.wag = 0.06 * Math.sin(t * 9);
    if (u < 0.09) S.snap = true;
  }
  /** Up the string: both hands clamped round it, and everything below them left behind. */
  function onString(w, u) {
    const h = w.hero,
      f = h.face,
      t = S.clock,
      tug = env(u, 0, 0.05, 0.16, 0.3),
      fly = env(u, 0.12, 0.26, 0.85, 1.05),
      stop = sstep(0.92, 1.08, u),
      z = Math.sin(t * 21);
    if (u < 0.09 || (stop > 0 && stop < 0.6)) S.snap = true;
    G.yaw = f * 0.22;
    G.sy = 1 + 0.12 * tug + 0.5 * fly - 0.22 * stop;
    G.taper = 0.6 * fly;
    G.belly = 0.1 * stop;
    G.y = -0.9 * tug - 1.1 * fly + 0.5 * stop;
    G.side = 0.07 * z * fly;
    G.str = 0.16 * fly;
    G.strA = Math.PI / 2;
    const up = mix(5.5, 5.0, stop);
    S.wide = true;
    pin(0, -0.12, up, 1.75, [0.75, 0.35, -0.5], [0.3, 0, -1]);
    pin(1, 0.16, up + 1.0, 1.75, [-0.75, 0.35, -0.5], [-0.3, 0, -1]);
    fingers(0, FIST, -0.45);
    fingers(1, FIST, -0.45);
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i];
      q.len = 1 - 0.2 * fly + 0.35 * stop;
      q.fz = (i - 1) * (0.3 + 0.75 * fly) + 0.12 * Math.sin(t * 23 + i * 2) * fly;
      q.fx = 0.1;
      gaze(i, 0.15 * (i - 1) + f * 0.2, stop ? 0.6 : fly > 0.3 ? -0.6 : 0.6);
    }
    lids(90, 86);
    eyes({ ball: 1.18, pupil: -0.55 + 0.3 * stop });
    if (stop > 0.5) mouth(M.smile);
    else mouth(M.cavern, 0.35 + 0.65 * fly);
    G.tongue.up = 0.3 * fly;
    G.tongue.ws = 0.5 * z * fly;
    G.curl = 1 - 0.75 * fly;
    G.stiff = 0.7 * fly;
    G.tailUp = -1.5 * fly + 0.4 * stop;
    G.tailLen = 1 + 0.35 * fly;
    G.tailWave = 0.5 * z * fly;
  }
  /** Somebody shows him a hollow, and then points at him. s: which side the friend is on. The whole game is in these three seconds. */
  function asked(u, s, w, dt, k) {
    const t = S.clock,
      b = Math.sin(t * 3.4),
      n = s > 0 ? 1 : 0,
      o = 1 - n,
      jolt = env(u, 0.88, 0.94, 1.12, 1.35),
      down = sstep(1.2, 1.4, u) * (1 - sstep(2.62, 2.74, u)),
      pats = u >= 1.9 && u < 2.62,
      me = sstep(2.64, 2.8, u);
    S.wide = u > 0.8;
    look(w, dt, k, false);
    G.yaw = s * mix(0.42, 0.16, Math.max(down, 0));
    G.sy = 1.02 + 0.02 * b;
    G.side = s * 0.2 * sstep(0.05, 0.3, u) * (1 - sstep(0.88, 0.95, u));
    put(0, L.wring);
    put(1, R.wring);
    fingers(0, CLASP, -0.5);
    fingers(1, CLASP, -0.5);
    lids(86, 84);
    eyes({ pupil: 0.3 });
    mouth(M.catch);
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i],
        on = sstep(ASK_IN[i], ASK_IN[i] + 0.1, u) * (1 - down);
      q.fz += s * 0.34 * on * (1 - jolt);
      q.len += 0.22 * on;
      if (on < 0.5 && u < 0.6) gaze(i, 0, 0);
    }
    if (u >= 0.88 && u < 0.97) S.snap = true;
    if (jolt > 0) {
      // that finger means him
      G.side = -s * 0.3 * jolt;
      G.lean = -0.25 * jolt;
      G.sy += 0.16 * jolt;
      eyes({ ball: 1 + 0.25 * jolt, pupil: mix(0.3, -0.5, jolt) });
      lids(90, 88);
      if (jolt > 0.5) mouth(M.oh);
      for (let i = 0; i < 3; i++) {
        G.stalk[i].fz -= s * 0.4 * jolt;
        G.stalk[i].len += 0.2 * jolt;
      }
      if (jolt > 0.4)
        for (let j = 0; j < 2; j++) {
          put(
            j,
            A(j, (j ? 1 : -1) * 2.0, 2.7, 1.3, [(j ? 1 : -1) * 0.25, 0.95, 0.1], [0, 0, 1], { raise: 0.3, out: 0.5 }),
          );
          fingers(j, OPEN, 0.45);
        }
    }
    for (let i = 0; i < 3; i++)
      if (u > ASK_DOWN[i] && u < ASK_UP[i]) {
        // and down they go, one after the other, to see what he has got there
        const q = G.stalk[i];
        q.fx = 0.42;
        q.fz = 0.16 * (i - 1);
        q.len = i === 1 ? 1.1 : 0.9;
        gaze(i, -0.32 * (i - 1), -0.62);
        const e = G.eye[i];
        e.up = 100;
        e.lo = 92;
        e.pupil = 0.2;
        e.ball = 1.16;
      }
    if (down > 0.5) {
      mouth(M.press);
      G.lean = -0.12;
      G.sy = 1.16;
      if (!pats) {
        put(0, A(0, -2.1, 1.7, 1.1, [-0.6, -0.1, 0.7], [0.2, 0.4, 0.9]));
        put(1, A(1, 2.2, 1.7, 1.1, [0.6, -0.1, 0.7], [-0.2, 0.4, 0.9]));
        fingers(0, SOFT, 0.3);
        fingers(1, SOFT, 0.3);
      }
    }
    if (pats) {
      // pat, pat, pat. It wobbles. It is all there is of him, and it goes all the way round
      const c = (u - 1.9) / 0.24,
        j = Math.floor(c) % 2,
        q = c % 1,
        hit = q < 0.5 ? 1 : 0;
      G.belly = hit ? 0.02 : 0.16;
      G.sy *= hit ? 0.95 : 1.05;
      G.side = (j ? 1 : -1) * (hit ? 0.1 : -0.14);
      G.twist = (j ? -1 : 1) * 0.2 * (hit ? 1 : -1);
      G.lump = 0.26;
      G.lumpAt = mix(0.12, 0.62, sstep(0, 3, c));
      pin(0, hit && !j ? -0.85 : -2.1, hit && !j ? 1.75 : 2.3, hit && !j ? 2.9 : 3.0, [0.8, -0.25, 0.1], [0.3, 0, -1]);
      pin(1, hit && j ? 0.9 : 2.2, hit && j ? 1.75 : 2.3, hit && j ? 2.9 : 3.0, [-0.8, -0.25, 0.1], [-0.3, 0, -1]);
      fingers(0, SOFT, 0.35);
      fingers(1, SOFT, 0.35);
      mouth(j ? M.fret : M.press);
      if (hit) S.snap = true;
    }
    if (me > 0) {
      // me?
      G.sy = 1.06 + 0.1 * me + 0.02 * b;
      G.side = -s * 0.08;
      G.roll = -s * 0.12 * me;
      G.lean = -0.12 * me;
      pin(o, (o ? 1 : -1) * 0.8, 1.7, 2.95, [(o ? -1 : 1) * 0.9, 0.1, -0.35], [0, 0.3, -1]);
      fingers(o, POINT, 0.0);
      put(n, A(n, (n ? 1 : -1) * 2.35, 2.1, 1.3, [(n ? 1 : -1) * 0.75, 0.3, 0.55], [0, 0.95, 0.25]));
      fingers(n, OPEN, 0.4);
      eyes({ ball: 1.12, pupil: 0.35 });
      lids([66, 92, 78], [84, 90, 86], -0.35);
      mouth(M.oh, 0.75);
      stalks({ len: [0.95, 1.3, 1.05], fx: -0.05 });
      if (u > 2.95) gaze(o ? 2 : 0, 0, 0.05);
    }
  }
  /** A wire that cuts: he leans away from it, and one eye does not let go of it, whatever the rest of him is doing. */
  function wary(w, k) {
    const h = w.hero,
      s = w.level.shells[h.shell];
    let x = 0,
      y = 0,
      d = 2.5;
    for (let i = 0; i < w.things.length; i++) {
      const q = w.things[i];
      if (q.def.kind !== 'wire' || q.shell !== h.shell || Math.abs(q.y - h.y) > 2) continue;
      const a = delta(s, q.u, h.u) * walkR(s, h.y),
        r = Math.sqrt(a * a + (q.y - h.y) ** 2);
      if (r < d) {
        d = r;
        x = a;
        y = q.y - h.y;
      }
    }
    if (d >= 2.5) return;
    const f = Math.sign(x) || h.face,
      n = f > 0 ? 2 : 0,
      o = 2 - n,
      e = sstep(2.5, 1.7, d),
      calm = h.on && Math.abs(h.vx) < 0.6 && h.squash < 0.5;
    gaze(n, clamp(Math.atan2(x, 0.9), -0.95, 0.95), clamp((y - 0.4) * 0.6, -0.7, 0.4));
    const E = G.eye[n];
    E.up = 92;
    E.lo = 88;
    E.ball = 1 + 0.28 * e;
    E.pupil = -0.5 * e;
    S.blink[n] = Math.max(S.blink[n], 0.5);
    G.stalk[n].len += 0.3 * e;
    G.stalk[n].fz += f * 0.12 * e;
    if (!calm) {
      G.side -= f * 0.14 * e;
      return;
    }
    S.fid = null;
    S.next = 1;
    const c = S.clock % 2.6;
    G.side = -f * 0.34 * e;
    G.sy *= 1 + 0.05 * e;
    for (let i = 0; i < 3; i++) if (i !== n) G.stalk[i].fz -= f * 0.3 * e;
    if (c < 1.5) {
      gaze(1, -f * 0.85, -0.25);
      gaze(o, f * 0.85, 0.25);
    } else {
      gaze(1, 0, 0);
      gaze(o, 0, 0.05);
    } // the other two look at each other, and then at us
    const j = f > 0 ? 1 : 0;
    put(0, L.hug);
    put(1, R.hug);
    put(j, A(j, f * 1.9, 2.4, 1.5, [f * 0.35, 0.9, 0.1], [f * 0.9, 0, 0.3]));
    fingers(j, OPEN, 0.2);
    mouth(M.press);
    if (e > 0.6) mouth(M.fret, 0.6);
  }
  function hurting(w) {
    const h = w.hero,
      u = since('hurt'),
      t = S.clock,
      s = Math.sign(h.vx) || -h.face;
    G.yaw = -s * 0.3;
    G.sy = 1.28;
    G.taper = 0.3;
    G.side = s * 0.3;
    G.roll = s * 0.5 * Math.sin(Math.min(u * 7, 2.6));
    G.pivot = 2;
    G.y = 0.2;
    put(0, L.fling);
    put(1, R.fling);
    fingers(0, OPEN, 0.6);
    fingers(1, OPEN, 0.6);
    stalks({ len: [1.6, 1.4, 1.7], fz: [-0.8, -0.05, 0.7].map((q) => q - s * 0.3), fx: 0 });
    eyes({ ball: [1.7, 1.55, 1.75], pupil: -0.82, up: 90, lo: 88, yaw: [-0.25, 0.05, 0.3], pitch: [0.2, 0.3, -0.1] });
    mouth(M.cavern);
    G.stiff = 1;
    G.tailUp = 0.4;
    G.tongue.len = 1.4;
    G.tongue.up = 0.5;
    shake(t, 1.2);
    if (u < 0.09) {
      G.sy = 0.66;
      G.belly = 0.2;
      lids(-6, 6);
      mouth(M.clamp);
      G.stiff = 0;
      G.roll = 0;
    }
  }

  // ---------------------------------------------------------------- standing about
  function idle(w, dt, k) {
    const h = w.hero,
      t = S.clock,
      b = Math.sin((t * 3.4) / k ** 0.4),
      nervous = (POT_PINCHES - h.size) / 4;
    S.idle += dt;
    if (S.fid && (S.fidT += dt) > S.fid[1]) {
      S.fid = null;
      S.next = 1.2 + rnd() * (S.idle > 9 ? 1 : 2.4);
    }
    if (!S.fid && (S.next -= dt) < 0 && !h.look) {
      let r = rnd() * 17.2;
      S.fid = PICKS.find((p) => (r -= p[2]) < 0) ?? PICKS[0];
      if (S.idle < 5 && ['hello', 'vase', 'yawn', 'radio'].includes(S.fid[0])) S.fid = PICKS[S.near ? 0 : 2];
      if (S.last === S.fid) S.fid = PICKS[4];
      S.last = S.fid;
      S.fidT = 0;
    }
    // at rest: weight to one side, one hand holding the other
    G.yaw = h.face * 0.26;
    G.sy = 1 + 0.02 * b;
    G.chest = 0.03 * b;
    G.side = 0.05 * h.face;
    put(0, L.wring);
    put(1, R.wring);
    const wr = 0.5 + 0.5 * Math.sin(t * 0.9),
      c = Math.sin(t * 9);
    for (let q = 0; q < 2; q++) {
      G.arm[q].p[1] += 0.07 * wr * (q ? -c : c);
      fingers(q, CLASP, -0.5);
    }
    G.stalk[0].fz = 0.03 * Math.sin(t * 1.3);
    G.stalk[1].fz = 0.04 * Math.sin(t * 1.1 + 1);
    G.stalk[2].fz = 0.03 * Math.sin(t * 1.5 + 2);
    G.curl = 1 + 0.05 * Math.sin(t * 1.7);
    const it = look(w, dt, k, true);
    lids(CALM[0], CALM[1], 0.3);
    S.near = it?.kind ?? null;
    if (it && S.lookT < 6 && !S.fid) {
      // he has seen something
      const u = S.lookT,
        s = Math.sign(it.x) || 1,
        near = it.kind;
      G.stalk.forEach((q, i) => {
        const on = sstep([0, 0.34, 0.17][i], [0.1, 0.44, 0.27][i], u);
        q.fz += s * 0.3 * on;
        q.len += 0.16 * on;
        G.eye[i].ball += 0.1 * on;
      });
      if (near === 'finial') {
        G.sy *= 0.9;
        G.side = -s * 0.14;
        eyes({ pupil: -0.5, up: 90, lo: 86 });
        mouth(M.press);
        put(0, L.hug);
        put(1, R.hug);
        shake(t, 0.8);
      } else if (near === 'print' || near === 'friend' || near === 'look') {
        G.side = s * 0.16;
        G.sy *= 1.05;
        eyes({ pupil: near === 'print' ? 0.45 : 0.28 });
        mouth(near === 'print' ? M.oh : M.catch);
        if (near === 'print') {
          put(1, A(1, 0.35, 2.0, 1.7, [-0.7, 0.6, 0.2], [0, 0, -1]));
          fingers(1, SOFT, 0);
        }
      } else if (near === 'needle' || near === 'wire') {
        G.side = -s * 0.16;
        eyes({ pupil: -0.35 });
        mouth(M.press);
      }
    }
    if (it?.kind === 'friend' && !met.has(it.id) && Math.abs(it.x) < 4) {
      met.add(it.id);
      S.wow = 0;
      S.fid = null;
    }
    if (S.wow !== undefined && S.wow < 1.7) {
      // somebody! He shoots up, stares, and then remembers how to say hello
      const u = (S.wow += dt),
        s = Math.sign(it?.x) || h.face,
        up = env(u, 0, 0.09, 0.45, 0.7),
        wv = env(u, 0.6, 0.75, 1.5, 1.7),
        j = s > 0 ? 1 : 0;
      if (u < 0.1) S.snap = true;
      S.wide = true;
      G.sy *= 1 + 0.32 * up;
      G.stalk.forEach((q) => {
        q.len += 0.45 * up;
      });
      lids(90, 86);
      eyes({ ball: 1 + 0.35 * up, pupil: mix(0.35, -0.5, up) });
      mouth(up > 0.5 ? M.oh : M.smile);
      G.side = s * 0.16 * wv;
      if (wv > 0.1) {
        const c = Math.sin(u * 19);
        put(
          j,
          A(j, (j ? 1 : -1) * (2.7 + 0.5 * c), 3.7, 1.0, [(j ? 1 : -1) * (0.15 + 0.45 * c), 0.95, 0.1], [0, 0, 1], {
            raise: 0.4,
            out: 0.6,
          }),
        );
        fingers(j, OPEN, 0.5);
      }
    }
    if ((!it || it.kind === 'hint' || it.kind === 'check') && !S.fid && S.idle > 1.1) {
      const o = overhead(w);
      if (o && S.sought !== o.id + h.on) {
        S.sought = o.id + h.on;
        S.fid = ['seek', 3.4, 0];
        S.fidT = 0;
        S.seekX = o.x;
      }
    }
    if (nervous > 0.4) {
      G.sy *= 1 + 0.03 * Math.sin(t * 11);
      shake(t, 0.35 * nervous);
      eyes({ pupil: G.eye[0].pupil - 0.12 * nervous });
    }
    if (S.fid) fidget(S.fid[0], S.fidT, h, t);
  }
  /** A ledge above him that is out of reach: [how far along, which one]. */
  function overhead(w) {
    const h = w.hero,
      s = w.level.shells[h.shell],
      Rr = walkR(s, h.y);
    let best = null,
      bd = 1e9;
    for (const l of s.ledges) {
      if (l.id === h.on || l.group) continue;
      const n = l.path.length - 1,
        a = delta(s, l.path[0][0], h.u) * Rr,
        b = delta(s, l.path[n][0], h.u) * Rr,
        dy = l.path[0][1] - h.y;
      if (dy < 2 || dy > 5.5 || a > b || a > 1.2 || b < -1.2 || dy > bd) continue;
      bd = dy;
      best = { x: clamp(0, a, b), id: l.id };
    }
    return best;
  }
  function fidget(name, u, h, t) {
    if (name === 'seek') {
      // up there. On tiptoe, one arm, all three eyes: no. He looks about for something to stand on, and at us
      const r = env(u, 0.1, 0.3, 1.45, 1.6),
        no = env(u, 1.6, 1.75, 2.9, 3.3),
        s = Math.sign(S.seekX) || h.face,
        hop = Math.max(0, Math.sin((u - 0.4) * 11)) * env(u, 0.4, 0.45, 1.3, 1.4),
        j = s > 0 ? 1 : 0;
      G.sy *= 1 + (0.3 + 0.12 * hop) * r - 0.14 * no;
      G.y += 0.35 * hop;
      G.side += s * 0.1 * r;
      G.stalk.forEach((q, i) => {
        q.len += [0.2, 0.6, 0.25][i] * r;
        q.fx -= 0.2 * r;
        q.fz += no * [-0.3, 0, 0.3][i];
      });
      S.wide = r > 0.5;
      if (r > 0.3) {
        put(j, A(j, j ? 0.7 : -0.6, 4.9 + 0.7 * hop, 0.7, [s * 0.1, 0.99, 0], [0, 0, 1], { raise: 0.6, out: 0.4 }));
        fingers(j, hop > 0.4 ? FIST : OPEN, 0.4);
        put(1 - j, 1 - j ? R.hang : L.hang);
        lids(90, 86);
        allGaze(s * 0.1, 0.62);
        mouth(M.press);
      } else if (no > 0.3) {
        put(0, L.puff);
        put(1, R.puff);
        fingers(0, OPEN, 0.4);
        fingers(1, OPEN, 0.4);
        mouth(M.sag);
        lids(66, 74, 0.6);
        const c = u < 2.0 ? -1 : u < 2.35 ? 1 : 0;
        gaze(0, c * 0.8, -0.35);
        gaze(2, c * 0.8, -0.35);
        gaze(1, u < 2.35 ? -c * 0.5 : 0, u < 2.35 ? -0.3 : 0.05);
      }
    } else if (name === 'fret') show(u);
    else if (name === 'double') show(2.4 + u);
    else if (name === 'scratch') show(11.4 + u);
    else if (name === 'hello') show(12.7 + Math.min(u, 5.5));
    else if (name === 'boing') {
      // he presses his own tall eye down like a button. It comes back up
      const dn = env(u, 0.35, 0.75, 1.25, 1.3),
        reach = env(u, 0.05, 0.35, 1.28, 1.5),
        back = u > 1.28 ? Math.exp(-(u - 1.28) * 2.6) * Math.cos((u - 1.28) * 17) : 0;
      put(0, { ...A(0, -0.9, 5.3 - 1.75 * dn, 1.0, [0.8, 0.35, 0.1], [0.2, -0.95, 0], { raise: 0.3, out: 0.9 }) });
      if (u > 1.4) put(0, L.wring);
      fingers(0, reach > 0.5 ? OPEN : SOFT, 0.1);
      G.stalk[1].len = 1 - 0.62 * dn + 0.5 * back;
      G.sy *= 1 - 0.14 * dn + 0.05 * back;
      G.eye[1].s = 1 - 0.2 * dn + 0.22 * back;
      gaze(1, 0, u < 1.25 ? -0.1 : 0);
      G.eye[1].up = mix(72, 24, dn);
      G.eye[1].lo = mix(76, 34, dn);
      gaze(0, 0.55, 0.45 - 0.6 * dn + 0.4 * back);
      gaze(2, -0.55, 0.45 - 0.6 * dn + 0.4 * back);
      if (u > 1.3) {
        G.eye[1].ball = 1.3;
        G.eye[1].pupil = -0.4;
        mouth(M.smile, 0.9);
      } else mouth(M.press);
    } else if (name === 'radio') {
      // the tune from the studio's radio gets into him
      const on = env(u, 0.1, 0.5, 3.6, 4.1),
        c = t * TAU * 1.05,
        s = Math.sin(c),
        hit = Math.abs(Math.cos(c));
      G.side += 0.24 * s * on;
      G.bow = -0.1 * s * on;
      G.sy *= 1 - 0.12 * hit * on;
      put(0, A(0, -1.75, 1.5 + 0.55 * s, 1.0, [-0.6, 0.7, 0.3], [0, -0.8, 0.5]));
      put(1, A(1, 1.9, 1.5 - 0.55 * s, 1.1, [0.65, 0.65, 0.3], [0, -0.8, 0.5]));
      fingers(0, SOFT, 0.2);
      fingers(1, SOFT, 0.2);
      G.stalk.forEach((q, i) => {
        q.fz += -0.34 * Math.sin(c - 0.7 - i * 0.4) * on;
      });
      lids([20, 14, 20], [44, 40, 44], 0.4);
      const p = u > 2.1 && u < 2.8;
      if (p) {
        G.eye[0].up = 84;
        gaze(0, 0, 0);
      }
      mouth(M.smile, 0.7);
      G.wag = 0.35 * s;
      G.curl = 0.9 + 0.1 * hit;
    } else if (name === 'stare') {
      // two of them play who blinks first; the tall one is the referee
      const go = env(u, 0.1, 0.3, 2.3, 2.5);
      G.stalk[0].fz += 0.34 * go;
      G.stalk[2].fz -= 0.36 * go;
      G.stalk[1].len += 0.2 * go;
      gaze(0, 1.0 * go, 0.12);
      gaze(2, -1.0 * go, -0.08);
      gaze(1, u < 0.9 ? -0.45 : u < 1.6 ? 0.45 : u < 2.0 ? -0.3 : 0, -0.5 * go);
      G.eye[0].ball = G.eye[2].ball = 1 + 0.25 * go;
      G.eye[0].up = G.eye[2].up = G.eye[0].lo = G.eye[2].lo = 88;
      if (u > 1.9 && u < 2.1) {
        G.eye[2].up = -6;
        G.eye[2].lo = 6;
      }
      if (u > 2.05) {
        G.eye[0].lo = 40;
        mouth(M.smirk);
      }
      shakeEye(0, t, go);
      shakeEye(2, t, go);
    } else if (name === 'vase') {
      if (u < 2.7) ornament(u, t);
      else {
        G.sy *= 0.9;
        mouth(M.sag);
        lids(50, 60, 0.5);
      }
    } else if (name === 'yawn') {
      const o = env(u, 0.3, 1.0, 1.7, 2.1),
        d = env(u, 2.0, 2.6, 3.2, 3.25);
      G.sy *= 1 + 0.2 * o - 0.18 * d;
      G.side += 0.1 * d;
      mouth(M.scream, o);
      mouth(M.sag, d);
      lids(
        [70 - 72 * Math.max(o, d), 72 - 74 * Math.max(o * 0.8, d), 72 - 76 * Math.max(o, sstep(2.3, 2.9, u))],
        [60 - 50 * o, 60 - 50 * o, 60 - 50 * o],
        0.5,
      );
      G.stalk.forEach((q, i) => {
        q.fz += 0.4 * d * (i - 0.6);
        q.fx += 0.4 * d;
        q.len += 0.2 * o - 0.15 * d;
      });
      put(0, o > 0.3 ? A(0, -0.55, 2.0, 1.9, [0.6, 0.75, 0.1], [0, 0, -1]) : L.hang);
      put(1, R.hang);
      if (u > 3.25) {
        G.sy *= 1.12;
        lids(90, 88);
        eyes({ pupil: -0.5, ball: 1.15 });
        mouth(M.oh);
      }
    }
  }
  const shakeEye = (i, t, a) => {
    G.stalk[i].fz += 0.03 * a * jit(t, i);
  };
  /** The best ornament he can think of: a teapot. */
  function ornament(u, t) {
    const hush = sstep(0, 0.12, u);
    G.yaw = 0.05;
    G.sy = 1.12;
    G.taper = -0.1;
    G.belly = 0.14;
    G.side = -0.05;
    G.x = 0;
    G.bow = 0;
    G.lean = 0;
    put(0, A(0, -2.75, 3.15, 0.5, [-0.75, 0.55, 0.1], [0, -0.7, 0.6], { raise: -0.2, out: 1.1, h0: 1.5, h1: 1.2 }));
    fingers(0, [0.5, 0.5, 0.5], -0.5); // the spout
    pin(1, 1.42, 1.35, 0.95, [-0.75, -0.55, 0.1], [-0.7, 0.2, -0.6]);
    Object.assign(G.arm[1], { raise: 1.15, out: 1.5, h0: 2.7, h1: 2.3, wr: 1.0 });
    fingers(1, [0.9, 0.9, 0.9], -0.5); // the handle
    stalks({ fz: [0.42, 0.0, -0.3], fx: [0.1, 0, 0], len: [0.62, 0.86, 0.62] });
    allGaze(0, 0);
    lids([88, 90, 88], [86, 88, 86], 0);
    eyes({ pupil: -0.3, ball: 1.04 });
    mouth(M.clamp);
    G.curl = 1.2;
    G.wag = 1.5;
    G.tailUp = -0.3;
    // very nearly a teapot. But one eye must know what is going on, and a teapot with nothing to do begins to pour
    S.wide = true;
    const c = u < 2.4 ? u : 2.4 + ((u - 2.4) % 5.2),
      on = (a, b) => c >= a && c < b,
      freeze = on(1.28, 1.95) || on(5.0, 5.7),
      pour = env(c, 2.7, 3.1, 3.9, 4.15),
      hic = c > 6.2 ? Math.exp(-(c - 6.2) * 7) * Math.cos((c - 6.2) * 24) : 0,
      tall = G.stalk[1];
    if (on(0.3, 0.75)) {
      gaze(1, -0.95, 0.02);
      tall.fz = -0.3;
      tall.len = 1.15;
    } else if (on(0.75, 1.2)) {
      gaze(1, 0.95, 0.02);
      tall.fz = 0.3;
      tall.len = 1.15;
    } else if (on(1.2, 1.28)) {
      gaze(1, 0, 0);
      eyes({ ball: [1, 1.35, 1] });
      tall.len = 1.3;
    }
    if (freeze) {
      gaze(1, 0, 0);
      tall.len = 0.8;
      G.eye[1].pupil = -0.6;
      G.sy *= 1.03;
    } // it has seen us looking. Teapots do not look back
    if (pour > 0) {
      G.side = -0.42 * pour;
      G.x = -0.05 * pour;
      G.sy *= 1 + 0.05 * pour;
      G.arm[0].p[1] -= 0.55 * pour;
      G.stalk.forEach((q, i) => {
        q.fz -= 0.2 * pour;
      });
      gaze(1, -0.8, -0.5 * pour);
      gaze(0, -0.5, -0.6 * pour);
    }
    SIGNS.pour = pour > 0.95 && !S.poured;
    S.poured = pour > 0.95;
    if (on(4.2, 5.0)) {
      gaze(1, c < 4.6 ? 0.9 : -0.9, 0.1);
      tall.fz = c < 4.6 ? 0.32 : -0.32;
    }
    if (hic) {
      G.sy *= 1 + 0.16 * hic;
      tall.len += 0.6 * hic;
      eyes({ ball: 1.2 });
      mouth(M.puff);
      if (c < 6.3) S.snap = true;
    } else if (on(5.85, 6.2)) {
      mouth(M.puff);
      G.belly += 0.14 * sstep(5.85, 6.2, c);
    }
    G.sy *= 1 + 0.01 * jit(t, 3);
    if (!hush) S.snap = true;
  }

  /** The thumb has gone up. One eye, another, the tall one; they find each other, then they find the child. It was the child! And everything in him shines. */
  function finding(u, t) {
    const at = (a, b) => sstep(a, b, u),
      G0 = G.stalk,
      seen = at(2.5, 2.66),
      glad = at(2.75, 3.25),
      up = 0.3 + 0.12 * glad;
    if (u > 1.12) gaze(0, u < 1.3 ? -0.75 : u < 1.55 ? 0.8 : u < 2.05 ? 0.95 : 0.62, u < 1.55 ? 0 : 0.18); // the first one looks left, right: anybody?
    if (u > 1.5) gaze(2, u < 1.75 ? -0.95 : u < 2.05 ? -0.4 : -0.7, u < 1.95 ? 0.05 : 0.45); // oh, you. And where is...
    if (u > 2.04) gaze(1, u < 2.22 ? -0.5 : u < 2.36 ? 0.5 : 0, -0.55); // here. All there? All there
    if (u > 2.4) {
      // the tall one first, the others after it
      gaze(1, 0.12, up);
      if (u > 2.5) gaze(0, 0.16, up);
      if (u > 2.58) gaze(2, 0.06, up);
      const start = (a) => Math.exp(-Math.max(0, u - a) * 6) * (u > a ? 1 : 0);
      [2.5, 2.4, 2.58].forEach((a, i) => {
        const e = G.eye[i],
          b = start(a);
        if (u < a) return;
        e.pupil = mix(-0.55, 0.65, sstep(a + 0.22, a + 0.75, u));
        e.ball = 1.02 + 0.22 * b + 0.12 * glad;
        e.up = 90;
        e.lo = mix(88, 66, glad);
        G0[i].len += 0.3 * b + 0.1 * glad;
        G0[i].fz += 0.07 * glad * Math.sin(t * 6 + i * 1.3);
      });
      mouth(M.oh, seen * (1 - glad));
      mouth(M.smile, glad);
      G.sy = mix(0.36, 0.7, glad) + 0.03 * glad * Math.sin(t * 9);
      G.belly = 0.24 * glad;
      G.str = 0.1 * glad;
      G.mouth.xl += 0.12 * glad;
      G.mouth.xr += 0.12 * glad;
      G.wag = 0.45 * glad * Math.sin(t * 9);
      S.wide = true;
    }
  }

  // ---------------------------------------------------------------- when the story asks
  function act(name, u, w, dt, k) {
    const h = w.hero,
      t = S.clock,
      s = h.look ? Math.sign(delta(w.level.shells[h.shell], h.look.u, h.u)) || 1 : h.face;
    if (name === 'asleep' || name === 'wake' || name === 'squished') {
      const grin = name === 'squished',
        sleep = name === 'asleep',
        T = sleep ? [99, 99, 99] : grin ? [1.0, 1.95, 1.4] : [0.35, 0.85, 1.4],
        br = Math.sin(t * 1.5),
        upAt = grin ? 99 : 2.7;
      pancake(sleep ? 0.42 + 0.06 * br : 0.36);
      G.yaw = 0.1;
      G.belly = sleep ? 0.06 * br : 0;
      stalks({ len: [0.25, 0.25, 0.25], fx: 0.35 });
      if (sleep) {
        G.wag = 0.12 * br;
        G.tailUp = 0.05 * br;
      }
      lids(-6, 6);
      G.curl = 1.12;
      G.tailUp = -0.05;
      if (grin) {
        G.curl = 0.75;
        G.stiff = 0.2;
      }
      G.eye.forEach((e, i) => {
        const p = u - T[i];
        if (p < 0) {
          e.size = grin ? 0.06 : 0.46;
          if (sleep || !grin) {
            e.size = 0.82;
            G.stalk[i].len = 0.28 + (sleep ? 0.12 * Math.max(0, Math.sin(t * 1.5 - 0.5 - i * 0.5)) : 0);
            G.stalk[i].fz = [-0.35, 0.05, 0.5][i];
            if (sleep && i === 0 && u % 5 > 4.3) {
              e.up = 4 + 8 * Math.abs(Math.sin(u * 9));
            }
            return;
          }
          G.stalk[i].len = 0.02;
          return;
        } // bonk
        const b = Math.exp(-p * 5) * Math.cos(p * 21);
        e.size = 1;
        G.stalk[i].len = 1.05 + 0.75 * b;
        G.stalk[i].fx = 0;
        G.stalk[i].fz = [-0.3, 0, 0.32][i];
        e.s = 1 + 0.3 * b;
        e.up = p > 0.09 ? 86 : -6;
        e.lo = p > 0.09 ? 84 : 6;
        e.ball = 1 + 0.2 * Math.max(0, b);
        e.pupil = -0.2;
        if (p < 0.09) S.pop = i;
      });
      if (grin) {
        finding(u, t);
        return;
      }
      const l = u - T[2];
      if (!sleep && l > 0.35) {
        // they look at each other, then at us
        const q = l - 0.35;
        gaze(0, q < 0.8 ? 0.8 : 0, 0.1);
        gaze(1, q < 0.4 ? -0.6 : q < 0.8 ? 0.6 : 0, q < 0.8 ? -0.35 : 0);
        gaze(2, q < 0.8 ? -0.8 : 0, 0.1);
      }
      if (u > upAt && !sleep) {
        const q = sstep(upAt, upAt + 0.25, u);
        G.sy = mix(0.36, 1.12 - 0.12 * sstep(3.1, 3.6, u), q);
        put(0, L.puff);
        put(1, R.puff);
        if (u > 3.5) {
          put(0, L.scratch);
          put(1, R.hang);
        }
        fingers(0, OPEN, 0.4);
        fingers(1, OPEN, 0.4);
        mouth(M.oh);
        G.belly = 0;
        if (u > 3.4) lids([84, 60, 74], 70, 0.6);
        if (u > 4.4) {
          idle(w, dt, k);
        }
      }
      return;
    }
    if (name === 'peek') {
      const c = u % 3.4,
        up = env(c, 0.4, 0.55, 2.2, 2.35),
        b2 = env(c, 1.1, 1.2, 2.0, 2.1);
      G.yaw = s * 0.2;
      G.sy = 0.56;
      pin(0, -1.35, 1.25, 1.95, [0.1, 0.3, -0.9], [0, -0.95, -0.2]);
      pin(1, 1.45, 1.25, 1.95, [-0.1, 0.3, -0.9], [0, -0.95, -0.2]);
      fingers(0, FIST, 0.2);
      fingers(1, FIST, 0.2);
      G.stalk[1].len = 0.5 + 1.25 * up;
      G.stalk[0].len = 0.45 + 0.35 * b2;
      G.stalk[2].len = 0.45 + 0.2 * b2;
      stalks({ fz: [-0.1, s * 0.3 * up, 0.1] });
      look(w, dt, k, true);
      gaze(1, h.look ? G.eye[1].yaw : c < 1.3 ? s * 0.9 : -s * 0.7, 0.05);
      lids([40 + 40 * b2, 86, 40 + 40 * b2], [60, 84, 60], 0.4);
      eyes({ pupil: -0.3 });
      mouth(M.clamp);
      G.curl = 1.1;
      return;
    }
    if (name === 'home') {
      // he fits. He has never fitted anywhere
      const e = sstep(0.1, 0.8, t),
        sigh = 0.5 - 0.5 * Math.cos(t * 1.9);
      G.yaw = 0;
      G.sy = 1.02 - 0.05 * sigh;
      put(0, A(0, -2.3, 2.9, 0.5, [-0.8, 0.2, 0.5], [0, -0.8, 0.5]));
      put(1, A(1, 2.35, 2.85, 0.5, [0.8, 0.2, 0.5], [0, -0.8, 0.5]));
      fingers(0, SOFT, 0.3);
      fingers(1, SOFT, 0.3);
      const up = t > 1.7 && t < 5.5;
      stalks({ len: up ? 1.2 : 1, fx: up ? -0.25 : 0.05, fz: [-0.42, 0.06 * Math.sin(t * 1.1), 0.42] });
      allGaze(0.25 * Math.sin(t * 0.7), up ? 0.55 : -0.1);
      lids(t < 0.5 ? 92 : up ? 78 : mix(56, 40, sigh), t < 0.5 ? 86 : 64, 0.35);
      eyes({ pupil: 0.3 * e });
      mouth(t < 0.5 ? M.oh : M.smile);
      return;
    }
    if (name === 'wonder') {
      const b = Math.sin(t * 2.2);
      G.yaw = s * 0.3;
      G.sy = 1.18 + 0.03 * b;
      G.lean = -0.22;
      G.side = -s * 0.06;
      G.chest = 0.08;
      put(0, L.hang);
      put(1, R.heart);
      fingers(0, LIMP, 0.3);
      fingers(1, SOFT, 0.1);
      stalks({ len: [1.35, 1.5, 1.4], fx: -0.25, fz: [-0.3, 0.04 * b, 0.3] });
      if (h.look) look(w, dt, k, false);
      else allGaze(s * 0.35, 0.55);
      lids(90, 86, 0.3);
      eyes({ pupil: [0.6, 0.65, 0.6], ball: 1.16 });
      mouth(M.oh);
      G.tailUp = 0.2;
      G.curl = 0.85;
      return;
    }
    if (name === 'gift') {
      const g = sstep(0, 0.4, u),
        b = Math.sin(t * 5);
      G.yaw = s * 0.72;
      G.side = s * 0.3 * g;
      G.sy = 1.0 + 0.03 * b;
      pin(0, s * 2.35, 2.05 + 0.08 * b, 0.95, [s * 0.85, 0.25, 0.3], [0, 0.95, 0.2]);
      pin(1, s * 2.45, 1.9 + 0.08 * b, 1.55, [s * 0.85, 0.25, 0.1], [0, 0.95, 0.1]);
      fingers(0, SOFT, 0.1);
      fingers(1, SOFT, 0.1);
      stalks({ fz: [-0.1, 0, 0.12].map((q) => q + s * 0.12), len: 1.1 });
      if (h.look) look(w, dt, k, false);
      else allGaze(s * 0.7, 0.1);
      if (u % 2.6 > 1.6 && u % 2.6 < 2.1) gaze(0, s * 0.4, -0.5);
      lids(84, 70, 0.75);
      eyes({ pupil: 0.55 });
      mouth(M.smile, 0.75);
      G.wag = -0.2;
      G.curl = 0.9;
      return;
    }
    if (name === 'cheer') {
      const c = t * 2.1,
        q = c % 1,
        a = Math.floor(c) % 2,
        hop = Math.max(0, Math.sin(q * Math.PI * 1.25));
      G.yaw = (a ? 1 : -1) * 0.22;
      G.y = 1.5 * hop;
      G.sy = q < 0.12 ? 0.62 : q > 0.8 ? 0.72 : 1.28;
      G.side = (a ? 1 : -1) * 0.16 * hop;
      const wide = (G.eyeK - 1) * 1.1;
      put(0, A(0, -1.95 - wide, a ? 4.4 : 3.5, 0.9, [-0.35, 0.93, 0.1], [0, 0, 1], { raise: 0.5, out: 0.5 }));
      put(1, A(1, 2.15 + wide, a ? 3.5 : 4.4, 1.0, [0.4, 0.9, 0.1], [0, 0, 1], { raise: 0.5, out: 0.6 }));
      fingers(0, OPEN, 0.5);
      fingers(1, OPEN, 0.5);
      stalks({ len: 1.1 + 0.25 * hop, fz: [-0.35, 0, 0.35] });
      allGaze(0, 0.1);
      {
        const wink = c % 6;
        lids([90, 90, 90], [74, 78, 72], 0.4);
        if (wink > 5 && q > 0.8) lids([60, 90, 60], [30, 70, 30], 0.6);
      }
      S.wide = true;
      eyes({ pupil: 0.6, ball: 1.14 });
      mouth(M.smile);
      mouth(M.scream, 0.35);
      G.curl = 0.6;
      G.tailUp = 0.4;
      G.wag = 0.5 * Math.sin(t * 13);
      return;
    }
    if (name === 'pressed') {
      pancake(u < 0.09 ? 0.24 : 0.32);
      S.snap = u < 0.1;
      put(0, L.flop);
      put(1, R.flop);
      fingers(0, OPEN, 0.6);
      fingers(1, OPEN, 0.55);
      stalks({ len: 0.5, fz: [-0.6, 0.05, 0.65], fx: 0.6 });
      allGaze(u % 0.7 < 0.35 ? -0.6 : 0.6, 0.1);
      lids(88, 84);
      eyes({ pupil: -0.5, ball: 1.15 });
      mouth(M.flat);
      G.curl = 0.6;
      return;
    } // under somebody's foot, and now on it
    if (name === 'sad') {
      const b = Math.sin(t * 1.6),
        sniff = env(u % 3.2, 2.5, 2.6, 2.7, 2.95);
      G.yaw = -s * 0.15;
      G.sy = 0.78 + 0.02 * b + 0.07 * sniff;
      G.taper = -0.22;
      G.belly = 0.1;
      G.lean = 0.16;
      put(0, A(0, -1.35, 0.5, 1.3, [-0.1, -0.95, 0.3], [0.5, 0, -0.8]));
      put(1, A(1, 1.5, 0.45, 1.4, [0.1, -0.95, 0.3], [-0.5, 0, -0.8]));
      fingers(0, LIMP, -0.2);
      fingers(1, LIMP, -0.2);
      stalks({ len: [0.85, 0.95, 0.85], fx: [0.75, 0.6, 0.7], fz: [-0.75, -0.28, 0.75] });
      allGaze(-s * 0.15, -0.5);
      if (u % 4.4 > 3.3) gaze(0, 0, 0.15);
      lids([34, 40, 34], [70, 74, 70], 1.0);
      eyes({ pupil: 0.2 });
      mouth(M.sag);
      G.mouth.top[0] -= 0.2;
      G.mouth.top[6] -= 0.24;
      G.mouth.bot[0] -= 0.22;
      G.mouth.bot[6] -= 0.24;
      G.curl = 0.62;
      G.tailUp = -0.45;
      return;
    }
    if (name === 'effort') {
      const c = t * 1.5,
        q = c % 1,
        heave = env(q, 0.05, 0.4, 0.75, 0.95);
      G.yaw = s * 0.3;
      G.sy = 0.78 + 0.5 * heave;
      G.belly = 0.22 * (1 - heave);
      G.chest = 0.12 * heave;
      put(0, A(0, -1.45, 2.6 + 2.0 * heave, 1.0, [-0.2, 0.55, 0.5], [0, 0.95, 0.1], { raise: 0.2, out: 0.9 }));
      put(1, A(1, 1.6, 2.5 + 2.0 * heave, 1.1, [0.2, 0.55, 0.5], [0, 0.95, 0.1], { raise: 0.2, out: 1.0 }));
      fingers(0, OPEN, 0.3);
      fingers(1, OPEN, 0.3);
      stalks({ len: 0.8, fx: 0.25, fz: [-0.2, 0, 0.2] });
      allGaze(s * 0.2, 0.5);
      lids([20, 40, 14], [26, 40, 20], -1);
      eyes({ pupil: -0.3, ball: 1.1 });
      mouth(M.bite);
      G.curl = 1.15;
      shake(t, 1 + heave);
      return;
    }
    if (name === 'pretend') {
      S.near = null;
      return ornament(u, t);
    }
    if (name === 'asked') return asked(u, s, w, dt, k);
    if (name === 'thumb') {
      const c = sstep(0.4, 2.6, u);
      G.yaw = 0;
      G.sy = mix(1.04, 0.72, c);
      G.lean = -0.1;
      put(0, L.hug);
      put(1, R.hug);
      fingers(0, FIST, -0.5);
      fingers(1, FIST, -0.5);
      stalks({ len: [1.0, 1.0, 1.0].map((q) => q * mix(1.1, 0.72, c)), fx: -0.3, fz: [-0.34, 0, 0.34] });
      G.eye.forEach((e, i) => {
        const on = u > [0.15, 0.6, 0.35][i];
        gaze(i, on ? [0.12, 0, -0.12][i] : 0, on ? 0.62 : 0);
      });
      lids(90, 90, 0.6);
      eyes({ pupil: mix(-0.3, 0.4, c), ball: 1.15 });
      mouth(M.press);
      if (u > 2.2) mouth(M.oh, 0.6);
      G.curl = 1.1;
      shake(t, 0.7 * c);
      return;
    }
    idle(w, dt, k);
  }

  // ---------------------------------------------------------------- things done with the hands, whatever the rest of him is doing
  function hands(w, k) {
    const h = w.hero,
      t = S.clock;
    held.on = false;
    held.from = null;
    const f = h.face,
      tear = since('tear'),
      thr = since('throw'),
      aiming = h.aim && h.mode !== 'throw' && h.size > 1 && h.mode !== 'held',
      q = f > 0 ? 0 : 1,
      o = 1 - q;
    if (aiming) {
      S.aimT = (S.aimT ?? 0) + S.dt;
      S.throwDir = [h.aim.x, h.aim.y];
      S.hand = q;
      const u = S.aimT,
        up = h.aim.y > 0,
        snap = u > 0.3,
        pullOut = sstep(0.02, 0.28, u);
      const cx = -f * mix(0.7, up ? 1.7 : 2.4, pullOut),
        cy = mix(1.5, up ? 0.9 : 2.7, pullOut);
      G.yaw = f * 0.5;
      G.side = G.side * 0.4 - f * (up ? 0.12 : 0.26) * pullOut;
      G.twist = -f * 0.3 * pullOut;
      pin(q, cx, cy + 0.05 * Math.sin(t * 12), 1.5, [-f * 0.5, up ? -0.3 : 0.75, 0.3], [f * 0.3, up ? 0.9 : 0.4, 0.4]);
      fingers(q, [0.55, 0.6, 0.65], 0.2);
      pin(
        o,
        f * (up ? 1.2 : 2.3),
        up ? 3.7 : 2.1,
        1.2,
        [f * (up ? 0.45 : 0.95), up ? 0.9 : 0.15, 0.1],
        [0, -0.7, -0.3],
      );
      fingers(o, OPEN, 0.1);
      held.on = true;
      held.r = mix(0.75, 1.15, pullOut);
      held.dir = [-f, up ? -0.5 : 0.5, 0];
      if (!snap) {
        held.from = [-f * 0.75, 1.15, 1.1];
        lids([-4, 60, 20], [6, 60, 20], -0.8);
        mouth(M.bite);
        G.str += 0.08;
        G.strA = f > 0 ? 2.8 : 0.34;
      } else {
        if (u < 0.46) {
          lids(-5, 5);
          mouth(M.clamp);
          G.sy *= 0.88;
        } else {
          G.eye[f > 0 ? 0 : 2].up = -5;
          G.eye[f > 0 ? 0 : 2].lo = 5;
          G.eye[1].up = 50;
          G.eye[1].lo = 50;
          mouth(M.smirk);
          Object.assign(G.tongue, { len: 1.5, up: 0.25, side: f * 0.35 });
        }
      } // the tongue helps him aim
      const a = up ? f * 0.35 : f * 0.75,
        b = up ? 0.6 : 0.08;
      allGaze(a, b);
      G.stalk.forEach((s) => {
        s.fz += f * 0.12;
      });
      const wi = h.wind ?? 0;
      if (wi > 0) {
        // the long throw: he coils up like a spring of dough, the arm drawn out behind him, one eye still on where it is going
        const e = sstep(0, 1, wi),
          full = wi >= 1;
        pin(
          q,
          -f * mix(2.4, 4.7, e),
          mix(2.7, up ? 0.6 : 3.3, e) + (full ? 0.12 * Math.sin(t * 40) : 0),
          mix(1.5, 0.4, e),
          [-f * 0.85, up ? -0.4 : 0.5, -0.1],
          [f * 0.3, 0.7, 0.4],
        );
        G.side = -f * mix(0.26, 0.62, e);
        G.twist = -f * mix(0.3, 0.85, e);
        G.sy *= mix(1, 0.78, e);
        G.belly += 0.12 * e;
        G.str = 0.2 * e;
        G.strA = f > 0 ? 2.8 : 0.34;
        held.r = mix(1.15, 1.35, e);
        held.dir = [-f, 0.3, 0];
        G.stalk.forEach((s, i) => {
          s.fz += f * 0.35 * e;
          s.len *= 1 + 0.18 * e;
        });
        lids([14, 60, 8], [20, 60, 12], -0.9);
        eyes({ pupil: -0.25 * e });
        mouth(full ? M.bite : M.clamp);
        G.curl = 1.1;
        if (full) shake(t, 1.2);
      }
      return;
    }
    S.aimT = 0;
    if (tear < 0.5 || thr < 0.5) {
      const [dx, dy] = S.throwDir,
        j = S.hand;
      G.yaw = f * 0.45;
      if (thr > 0.6 && tear < 0.2) {
        // wound right back
        pin(j, -f * 2.6, dy > 0 ? 0.7 : 3.2, 1.2, [-f * 0.7, 0.4, 0.2], [f * 0.4, 0.3, 0.6]);
        fingers(j, SOFT, 0.1);
        G.side = -f * 0.36;
        G.twist = -f * 0.5;
        G.sy *= 0.9;
        lids(-4, 5);
        mouth(M.clamp);
        held.on = true;
        held.r = 1.1;
        held.dir = [-f, 0.4, 0];
        held.from = tear < 0.05 ? [-f * 0.75, 1.15, 1.1] : null;
        S.snap = tear < 0.09 || S.snap;
        return;
      }
      const u = thr,
        e = 1 - sstep(0.24, 0.5, u);
      if (u < 0.09) {
        S.snap = true;
        G.str = 0.24;
        G.strA = Math.atan2(dy > 0 ? 1.6 : 0.25, dx);
      }
      const swing = sstep(0.05, 0.28, u);
      G.side = mix(G.side, f * (dy > 0 ? 0.1 : 0.46), e);
      G.twist = f * 0.6 * e;
      G.sy *= 1 + (dy > 0 ? 0.3 : 0.08) * e;
      pin(
        j,
        f * mix(dy > 0 ? 1.5 : 2.9, dy > 0 ? 2.0 : 1.2, swing),
        mix(dy > 0 ? 4.6 : 2.4, dy > 0 ? 2.6 : 0.6, swing),
        1.5,
        [f * mix(0.95, 0.3, swing), mix(dy > 0 ? 0.9 : 0.1, -0.9, swing), 0.2],
        [0, -0.7, -0.4],
        e > 0.3 ? 1 : 0,
      );
      fingers(j, OPEN, 0.5);
      if (e > 0.3) pin(1 - j, -f * 1.9, 1.9, 0.9, [-f * 0.9, 0.3, 0.2], [0, -0.8, 0.3]);
      fingers(1 - j, OPEN, 0.4);
      if (u < 0.2) {
        lids([88, 88, -4], [80, 80, 5]);
        mouth(M.oh);
      } else mouth(M.catch);
      allGaze(f * 0.6, dy > 0 ? 0.6 : 0.2);
    }
    // eating: both hands in the clay, a pull, and in with it
    {
      let near = null,
        d = 1.7;
      for (const l of w.lumps)
        if (l.state === 'home' && l.shell === h.shell) {
          const q = Math.hypot(l.u - h.u, l.y - h.y - 0.4);
          if (q < d) {
            d = q;
            near = l;
          }
        }
      if (near) {
        const o = 1 - d / 1.7;
        G.yaw = f * 0.35;
        G.lean = -0.12;
        G.sy *= 1 + 0.22 * o;
        G.taper = 0.18 * o;
        if (big && h.on) {
          pin(0, -0.9 + f * 0.5, 2.6, 1.9, [0.4, 0.5, 0.3], [0, -0.3, -1]);
          pin(1, 0.9 + f * 0.5, 2.5, 1.9, [-0.4, 0.5, 0.3], [0, -0.3, -1]);
        }
        stalks({ len: 1.15, fx: -0.25, fz: [-0.4, 0, 0.4] });
        allGaze(clamp((near.u - h.u) * 0.7, -0.8, 0.8), -0.2);
        lids(92, 84);
        eyes({ pupil: 0.5 });
        mouth(M.cavern, 0.45 + 0.55 * o);
        Object.assign(G.tongue, { len: 1.35, up: 0.1 });
        return;
      }
    }
    const shut = since('shut');
    if (shut < 1.7 && h.on && Math.abs(h.vx) < 0.6) {
      // shut: he pushes, then looks where the rope goes: up over the wheel, and down again
      if (shut < 0.45) {
        const j = Math.floor(shut * 9) % 2;
        G.yaw = f * 0.9;
        G.lean = 0.12;
        pin(0, -0.9, j ? 3.0 : 2.7, -0.4, [0.1, 0.9, -0.4], [0, 0.1, -1]);
        pin(1, 1.0, j ? 2.7 : 3.0, -0.4, [-0.1, 0.9, -0.4], [0, 0.1, -1]);
        fingers(0, OPEN, 0.2);
        fingers(1, OPEN, 0.2);
        G.sy *= j ? 0.94 : 1.06;
        allGaze(f * 0.5, 0.1);
        lids([-3, 50, 30], [6, 60, 30], -0.6);
        mouth(M.clamp);
      } else {
        const up = shut < 1.05;
        G.yaw = f * 0.25;
        G.lean = up ? -0.2 : 0.18;
        G.sy *= up ? 1.12 : 0.92;
        G.arm[0].pin = G.arm[1].pin = 0;
        put(0, L.wring);
        put(1, R.wring);
        allGaze(f * 0.12, up ? 0.6 : -0.6);
        stalks({ len: up ? 1.25 : 0.95, fx: up ? -0.3 : 0.3 });
        lids(up ? 96 : 100, 92);
        mouth(up ? M.oh : M.fret);
      }
    }
    const nil = since('empty');
    if (nil < 1.45 && rulesOf(w).windsUp && h.mode !== 'held') {
      // he throws, and there is nothing in his hand. Oh.
      const j = f > 0 ? 0 : 1;
      if (nil < 0.26) {
        const e = nil < 0.09 ? 0 : 1;
        G.yaw = f * 0.4;
        G.side = f * (e ? 0.3 : -0.2);
        pin(j, f * (e ? 2.5 : -2.0), e ? 1.9 : 2.9, 1.4, [f * (e ? 0.8 : -0.5), e ? -0.4 : 0.6, 0.2], [0, -0.7, -0.4]);
        fingers(j, OPEN, 0.3);
        lids([20, 30, 14], [26, 34, 20], -0.6);
        mouth(M.clamp);
        if (nil < 0.09 || !S.nilDone) S.snap = true;
        S.nilDone = nil >= 0.09;
        return;
      }
      if (nil < 0.55) {
        G.yaw = f * 0.2;
        pin(j, f * 1.5, 2.3, 1.9, [f * 0.3, 0.7, 0.5], [0, 0.6, -0.8]);
        fingers(j, OPEN, 0.5);
        allGaze(f * 0.45, -0.35);
        lids(92, 88);
        eyes({ pupil: -0.4 });
        mouth(M.oh, 0.7);
        stalks({ len: 1.12, fx: 0.35 });
        return;
      }
      if (h.on && Math.abs(h.vx) < 1.5) {
        const e = sstep(0.55, 0.72, nil) * (1 - sstep(1.2, 1.45, nil));
        G.yaw = f * 0.15;
        G.sy *= mix(1, 0.7, e);
        G.taper = -0.24 * e;
        G.belly += 0.14 * e;
        G.lean = 0.2 * e;
        put(0, A(0, -1.35, 0.5, 1.3, [-0.1, -0.95, 0.3], [0.5, 0, -0.8]));
        put(1, A(1, 1.5, 0.45, 1.4, [0.1, -0.95, 0.3], [-0.5, 0, -0.8]));
        fingers(0, LIMP, -0.2);
        fingers(1, LIMP, -0.2);
        stalks({ len: [0.8, 0.92, 0.8], fx: [0.75, 0.6, 0.7], fz: [-0.75, -0.28, 0.75] });
        allGaze(f * 0.1, -0.5);
        lids([34, 40, 34], [70, 74, 70], 1.0);
        eyes({ pupil: 0.2 });
        mouth(M.sag);
        G.curl = 0.6;
        G.tailUp = -0.45;
      }
      return;
    }
    if (nil < 1.5 && !rulesOf(w).windsUp && h.on && since('call') > 1.5) {
      // nothing left to throw: he pats himself down for more, and shows his empty hands
      if (nil < 0.6) {
        const j = Math.floor(nil * 6.5) % 2;
        G.yaw = 0;
        pin(0, -0.95, j ? 1.75 : 1.05, 1.5, [0.75, j ? 0.35 : -0.35, 0.2], [0.35, 0, -1]);
        pin(1, 1.0, j ? 1.05 : 1.75, 1.45, [-0.75, j ? -0.35 : 0.35, 0.2], [-0.35, 0, -1]);
        fingers(0, SOFT, 0.1);
        fingers(1, SOFT, 0.1);
        G.sy *= j ? 0.92 : 1.05;
        G.side += (j ? 1 : -1) * 0.1;
        allGaze(j ? 0.35 : -0.35, -0.75);
        lids([70, 62, 70], [70, 74, 70]);
        mouth(M.fret);
      } else {
        const g = env(nil, 0.6, 0.72, 1.25, 1.5);
        G.yaw = 0;
        G.sy *= 1 - 0.1 * g;
        G.belly += 0.06 * g;
        put(0, A(0, -2.15, 2.0 + 0.5 * g, 1.2, [-0.75, 0.35, 0.55], [0.15, 0.95, 0.25]));
        put(1, A(1, 2.25, 2.0 + 0.5 * g, 1.2, [0.75, 0.35, 0.55], [-0.15, 0.95, 0.25]));
        fingers(0, OPEN, 0.45);
        fingers(1, OPEN, 0.45);
        stalks({ len: [0.86, 1.18, 0.86], fz: [-0.62, 0, 0.62] });
        allGaze(0, 0.12);
        lids([64, 90, 64], [80, 84, 80], -0.5);
        eyes({ pupil: 0.35 });
        mouth(M.oh, 0.5);
      }
    }
    const c = since('call');
    if (c < 0.62 && h.mode !== 'held') {
      // two fingers in, cheeks full, and blow
      const bl = env(c, 0, 0.08, 0.42, 0.6),
        puff = Math.sin(c * 38) * 0.03;
      G.sy = G.sy * mix(1, 1.08, bl) + puff;
      G.chest += 0.16 * bl;
      G.side += f * 0.1;
      if (h.on) {
        G.yaw = f * 0.2;
        put(0, A(0, -0.35, 2.02, 2.05, [0.55, 0.7, -0.3], [0.2, 0, -1]));
        put(1, A(1, 0.45, 2.0, 2.0, [-0.6, 0.65, -0.3], [-0.2, 0, -1]));
        fingers(0, [0.0, 0.9, 1.1], -0.2);
        fingers(1, [0.0, 0.9, 1.1], -0.2);
      }
      mouth(M.peep);
      lids([12, 16, 12], [20, 24, 20], -0.7);
      G.stalk.forEach((s, i) => {
        s.len *= 1 + 0.15 * bl;
        s.fz += [-0.25, 0, 0.25][i] * bl;
      });
      if (c > 0.4) lids(88, 84);
    }
  }
  const rides = new Map();
  /** The moving thing he stands on, if it moves. */
  function rideOf(w) {
    const h = w.hero;
    let g = rides.get(h.on);
    if (g === undefined) {
      const s = w.level.shells[h.shell];
      g = s.ledges.find((l) => l.id === h.on)?.group ?? s.blocks.find((b) => b.id === h.on)?.group ?? null;
      rides.set(h.on, g);
    }
    return g ? w.groups[g] : null;
  }
  /** The white climbs up him. He looks down: his feet! He drags himself loose, one side and then the other, and each time it cracks and has him again. */
  function glazing(w, dt) {
    const h = w.hero,
      g = h.glaze;
    if (g < 0.05 || h.mode === 'held' || !h.on) {
      S.tugT = 0;
      return;
    }
    S.tugT += dt;
    if (h.mode === 'flat') return;
    const t = S.tugT,
      per = 0.62 + 0.5 * g,
      c = (t % per) / per,
      s = Math.floor(t / per) % 2 ? 1 : -1,
      first = t < 0.75,
      strain = env(c, 0.05, 0.45, 0.5, 0.55),
      free = env(c, 0.5, 0.56, 0.72, 0.95),
      stiff = sstep(0.55, 0.9, g),
      a = 1 - stiff;
    S.fid = null;
    S.wide = true;
    SIGNS.tug = !first && c >= 0.5 && c < 0.5 + dt / per && g < 0.9;
    if (first) {
      G.sy *= 1.12;
      G.lean = 0.1;
      stalks({ len: [1.15, 1.35, 1.15], fx: [0.42, 0.3, 0.42], fz: [-0.45, 0, 0.45] });
      allGaze(0, -0.42);
      gaze(0, 0.25, -0.42);
      gaze(2, -0.25, -0.42);
      lids(88, 88);
      eyes({ pupil: -0.35, ball: 1.12 });
      mouth(M.oh);
      put(0, L.puff);
      put(1, R.puff);
      fingers(0, OPEN, 0.5);
      fingers(1, OPEN, 0.5);
      return;
    }
    G.str = 0.24 * strain * a;
    G.strA = Math.PI / 2 - s * 0.45;
    G.side = s * (0.34 * strain + 0.2 * free) * a;
    G.sy *= 1 + (0.2 * strain - 0.2 * free) * a;
    G.y += 0.55 * Math.max(0, Math.sin(free * 3.14)) * a;
    if (SIGNS.tug) S.snap = true;
    const j = s > 0 ? 1 : 0;
    put(
      j,
      A(j, s * (2.0 + 0.4 * strain), 3.4 + 0.6 * strain, 1.0, [s * 0.5, 0.85, 0.1], [0, 0, 1], {
        raise: 0.4,
        out: 0.7,
      }),
    );
    fingers(j, strain > 0.3 ? FIST : OPEN, 0.3);
    pin(1 - j, -s * 1.5, 0.75, 1.5, [s * 0.4, -0.8, 0.2], [0, -0.3, -1]);
    fingers(1 - j, SOFT, 0.2);
    G.stalk.forEach((q, i) => {
      q.fz += s * 0.24 * strain;
    });
    gaze(0, 0, -0.6);
    gaze(2, -0.1, -0.6);
    gaze(1, S.look ? clamp(S.look.x * 0.5, -0.9, 0.9) : 0, 0.05);
    lids(
      [80, 90, 80].map((v) => mix(v, 40, strain * 0.6)),
      [84, 88, 84].map((v) => mix(v, 50, strain * 0.6)),
      -0.5 * strain,
    );
    G.eye[1].up = 90;
    G.eye[1].lo = 88;
    eyes({ pupil: -0.35 });
    mouth(strain > 0.3 ? M.bite : M.gasp);
  }
  function gulping(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    // a lump swallowed: it goes down him like an egg down a snake, and he is a size bigger behind it
    let g = null;
    for (const q of S.gulps) q.u += dt;
    while (S.gulps.length && S.gulps[0].u >= 0.62) S.gulps.shift();
    for (const q of S.gulps) if (q.u >= 0 && (!g || q.u < g.u)) g = q;
    if (g && g.u >= 0) {
      const u = g.u;
      G.lump = 0.44 * (1 - sstep(0.42, 0.62, u));
      G.lumpAt = mix(1.0, 0.12, sstep(0.05, 0.5, u));
      if (u < 0.12) {
        mouth(M.cavern, 0.8);
        G.sy *= 1.1;
        S.snap = true;
      } else {
        mouth(M.seal, 1);
        if (u < 0.34) lids(6, 10);
        else {
          eyes({ pupil: 0.3 });
          mouth(M.smile, 0.8);
        }
      }
      G.belly += 0.12 * sstep(0.35, 0.6, u);
    }
  }
  function landing(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    // landing: how far he fell decides how flat
    const l = since('land');
    if (l < 0.5 && h.on && h.mode !== 'flat' && h.mode !== 'held' && S.hit < 1) {
      const moving = Math.abs(h.vx) > 2.5,
        a = S.hit * (moving ? 0.75 : 1),
        e = Math.exp(-l * (moving ? 16 : 9.5));
      G.sy *= 1 - 0.62 * a * e;
      G.y *= 1 - e;
      G.belly += 0.2 * a * e;
      if (l < 0.09) {
        S.snap = true;
        stalks({ len: 0.62, fx: 0.5 });
        lids([20, 30, 18], [34, 44, 30], -0.3);
        mouth(M.press);
        if (!moving) {
          pin(0, -2.1, 0.27, 1.1, [-0.6, -0.4, 0.5], [0, -1, 0]);
          pin(1, 2.2, 0.27, 1.2, [0.65, -0.4, 0.5], [0, -1, 0]);
          fingers(0, OPEN, 0.6);
          fingers(1, OPEN, 0.6);
        }
      } else if (l < 0.25) stalks({ len: 1.3 });
    }
  }
  function dished(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    if (h.mode !== 'held' && S.splat !== null) {
      // from high up: a dish. His eyes are still up there, and come down one at a time
      const u = (S.splat += dt),
        moving = Math.abs(h.vx) > 1.5 || !h.on,
        D = [0.3, 0.52, 0.76];
      if (moving && u > 0.1 && u < 1.0) S.splat = 1.0;
      if (u > 1.75) S.splat = null;
      else if (h.on) {
        if (u < 1.0) {
          pancake(u < 0.09 ? 0.27 : 0.36);
          S.snap = u < 0.1;
          G.yaw = P.yaw + REF_YAW;
          put(0, L.flop);
          put(1, R.flop);
          fingers(0, OPEN, 0.6);
          fingers(1, OPEN, 0.55);
          stalks({ fz: [-0.5, 0.05, 0.55], fx: 0.1 });
          mouth(M.flat);
          G.curl = 0.6;
          G.tailUp = u < 0.3 ? 0.6 : 0;
          G.eye.forEach((e, i) => {
            const d = u - D[i],
              q = G.stalk[i];
            if (d < 0 && S.under) {
              q.len = 0.02;
              e.size = 0.06;
              e.up = -6;
              e.lo = 6;
            } else if (d < 0) {
              q.hang = 1;
              q.len = 1;
              e.pupil = -0.7;
              e.ball = 1.25;
              e.up = e.lo = 90;
              e.pupil = -0.45;
              gaze(i, [0.2, 0, -0.2][i], -0.32);
            } else {
              const b = Math.exp(-d * 7) * Math.cos(d * 26);
              q.len = 0.72 - 0.42 * b;
              e.s = 1 - 0.36 * b;
              e.up = d < 0.12 ? -6 : 60;
              e.lo = d < 0.12 ? 6 : 66;
              gaze(i, 0, 0);
              if (d < 0.09 && !S.done[i]) {
                S.done[i] = true;
                S.pop = i;
              }
            }
          });
          if (u > 0.92) gaze(0, 0.7, 0.1);
        } else {
          const e = sstep(1.0, 1.4, u),
            b = Math.exp(-(u - 1.0) * 5) * Math.sin((u - 1.0) * 16);
          if (!moving) {
            G.sy = mix(0.4, 1.0, e) + 0.12 * b;
            G.taper = -0.5 * (1 - e);
            lids([mix(30, 74, e), mix(50, 74, e), mix(20, 74, e)], 60, 0.5);
            if (u < 1.4) {
              mouth(M.flat);
              pin(0, -1.9, 0.27, 1.2, [-0.7, -0.4, 0.4], [0, -1, 0]);
              pin(1, 2.0, 0.27, 1.3, [0.7, -0.4, 0.4], [0, -1, 0]);
            }
          } else G.sy *= mix(0.62, 1, sstep(1.0, 1.3, u));
        }
      }
    }
  }
  function swimming(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    // water: he is only eyes
    // he hangs just under the skin of the water, and his eyes stand out of it on their stalks
    const wet = S.wet;
    {
      const crown = 2.1 + (G.sy - 1) * 2,
        over = wet / (MODEL * k) - crown;
      S.float = clamp(over - 0.75, 0, 3) * sstep(0.15, 0.45, wet);
      const need = over - S.float,
        sw = Math.sin(t * 5);
      for (let i = 0; i < 3; i++) {
        const s = G.stalk[i],
          L0 = EYES[i].chain.len;
        s.len = clamp((need + 0.9) / L0 + (i === 1 ? 0.15 : 0), 0.7, 3) + 0.05 * Math.sin(t * 4 + i);
        s.fx = 0.05;
        s.fz = [-0.3, 0, 0.32][i] / Math.max(1, s.len) - clamp(h.vx * 0.05, -0.3, 0.3);
      }
      lids([70, 60, 74], [50, 46, 52], 0.2);
      mouth(M.seal);
      for (const q of [0, 1])
        put(q, A(q, (q ? 1 : -1) * 2.0, 1.9 + 0.5 * (q ? sw : -sw), 1.0, [q ? 0.8 : -0.8, 0.1, 0.3], [0, -1, 0]));
      G.sy *= 0.94;
    }
  }
  function blinking(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    // blinking: never all three together, and rarely: seen from afar a shut eye is only a purple ball
    if (S.wide) {
      S.wide = false;
      for (let i = 0; i < 3; i++) S.blink[i] = Math.max(S.blink[i], 0.5 + i * 0.9);
    } else
      for (let i = 0; i < 3; i++) {
        S.blink[i] -= dt;
        if (S.blink[i] < 0) {
          if (S.blink[i] < -0.12) S.blink[i] = 2.6 + rnd() * 5;
          else if (G.eye[i].up > 30) {
            G.eye[i].up = -8;
            G.eye[i].lo = 8;
            G.eye[i].s *= 0.92;
          }
        }
      }
  }
  function turning(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    // turning round, setting off and pulling up: each is one or two drawings over the top of the rest
    const tn = since('turn');
    if (tn < 0.26 && h.on && h.mode === 'ground') {
      const f = h.face,
        e = 1 - sstep(0.1, 0.26, tn);
      G.sy *= 1 - 0.24 * e;
      G.side = -f * 0.5 * e + G.side * (1 - e);
      G.str = 0.18 * e;
      G.strA = -f * 0.3;
      if (tn < 0.1) {
        S.snap = true;
        G.yaw = -f * 0.25;
        pin(f > 0 ? 0 : 1, -f * 2.5, 0.27, 1.2, [-f * 0.8, -0.5, 0.2], [f * 0.6, -0.6, 0]);
        pin(f > 0 ? 1 : 0, -f * 1.7, 0.27, 1.6, [-f * 0.8, -0.5, 0.2], [f * 0.6, -0.6, 0]);
      }
      G.stalk.forEach((s) => {
        s.fz = -f * 0.7 * e + s.fz * (1 - e);
      });
      gaze(1, f * 0.9, 0);
      gaze(0, tn < 0.17 ? -f * 0.8 : f * 0.8, 0);
      lids(88, 86);
      mouth(M.gasp);
    }
  }
  function setting(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    const go = since('go');
    if (go < 0.17 && h.mode === 'ground') {
      const f = h.face,
        e = 1 - sstep(0.05, 0.17, go);
      G.sy *= 1 - 0.2 * e;
      G.side = f * 0.62;
      G.str = 0.22 * e;
      G.strA = f * 0.1;
      G.stalk.forEach((s, i) => {
        s.fz = -f * (0.75 + 0.1 * i);
        s.len = 1.3;
      });
      if (go < 0.06) S.snap = true;
    }
  }
  function stopping(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    const st = since('stop');
    if (st < 0.42 && h.on && h.mode === 'ground' && Math.abs(h.vx) < 1.2) {
      const f = S.ran,
        e = 1 - sstep(0.12, 0.42, st),
        b = Math.cos(st * 15);
      G.side = f * 0.36 * e * b;
      G.sy *= 1 - 0.12 * e;
      if (st < 0.09) S.snap = true;
      for (const q of [0, 1])
        pin(
          q,
          (q ? 2.1 : -2.0) + f * 0.5,
          0.95 + 0.5 * e,
          1.0,
          [q ? 0.8 : -0.8, 0.3, 0.3],
          [0, -0.9, 0.2],
          st < 0.3 ? 1 : 0,
        );
      fingers(0, OPEN, 0.4);
      fingers(1, OPEN, 0.4);
      G.stalk.forEach((s) => {
        s.fz += f * 0.5 * e * b;
      });
    }
  }
  function riding(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    // the ground moves: up, and he sinks into it with his eyes on the drop; down, and he is left hanging; aslant, and his arms go out like a rope-walker's
    if (h.on && h.mode === 'ground') {
      const g = rideOf(w),
        vy = g ? clamp(g.vy, -4, 4) : 0,
        vx = g ? clamp(g.vu * 4.5, -4, 4) : 0;
      S.rideV += (vy - S.ride - S.rideV) * 0.6;
      S.ride += (vy - S.ride) * 0.35;
      const jolt = clamp(S.rideV, -2, 2),
        on = clamp(Math.abs(S.ride) * 0.7, 0, 1),
        calm = Math.abs(h.vx) < 0.6,
        sl = h.slope;
      if (Math.abs(jolt) > 0.05 || on > 0.1) {
        G.sy *= 1 - 0.13 * jolt;
        G.belly += 0.05 * jolt;
        G.stalk.forEach((q, i) => {
          q.len *= 1 - 0.16 * jolt;
        });
        if (calm && !S.fid) {
          S.near = null;
          pin(0, -1.95, 0.5 + 0.12 * jit(S.clock, 1) * on, 1.1, [-0.7, -0.5, 0.4], [0, -1, 0], on > 0.25 ? 1 : 0);
          pin(1, 2.05, 0.5, 1.2, [0.7, -0.5, 0.4], [0, -1, 0], on > 0.25 ? 1 : 0);
          if (on > 0.25) {
            fingers(0, OPEN, 0.5);
            fingers(1, OPEN, 0.5);
            gaze(0, -0.7, -0.6);
            gaze(2, 0.7, -0.6);
            gaze(1, 0, vy > 0 ? 0.6 : -0.4);
            lids(88, 84);
            mouth(M.press);
            shake(S.clock, 0.4);
          }
        }
      }
      if (Math.abs(vx) > 0.4 && calm) G.side -= Math.sign(vx) * 0.12;
      if (calm && Math.abs(sl) > 0.09) {
        const a = clamp(sl * 1.6, -0.5, 0.5),
          c = Math.sin(S.clock * 7);
        G.side -= a * 0.55 - 0.05 * c;
        S.fid = null;
        put(0, A(0, -2.35, 2.0 + 1.5 * a + 0.35 * c, 0.9, [-0.95, 0.2 + a, 0.1], [0, -1, 0]));
        put(1, A(1, 2.5, 2.0 - 1.5 * a - 0.35 * c, 1.0, [0.95, 0.2 - a, 0.1], [0, -1, 0]));
        fingers(0, OPEN, 0.4);
        fingers(1, OPEN, 0.4);
        mouth(M.press);
        G.stalk.forEach((q) => {
          q.fz += a * 0.5;
        });
        gaze(0, a > 0 ? -0.8 : 0.3, -0.5);
      }
    }
  }
  function slipping(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    // shaking off a bump against a wall, a bump of the head, clay turned to glass under him
    if (h.on && h.onClay === 'glazed' && h.mode === 'ground' && h.glaze < 0.05) {
      const s = Math.sin(t * 13);
      G.side += 0.2 * s;
      G.arm[0].pin = G.arm[1].pin = 0;
      put(0, A(0, -2.2, 2.1 + 0.8 * s, 0.9, [-0.9, 0.3, 0.2], [0, -1, 0]));
      put(1, A(1, 2.4, 2.1 - 0.8 * s, 1.0, [0.9, 0.3, 0.2], [0, -1, 0]));
      fingers(0, OPEN, 0.5);
      fingers(1, OPEN, 0.5);
      eyes({ pupil: -0.4, ball: 1.15 });
      lids(90, 88);
    }
  }
  function doorway(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    // going through a hole: his body first, the eyes after, one two three; and out the other side the other way about
    if (h.mode === 'door') {
      const u = S.modeT,
        i0 = u < 0.42;
      if (i0) {
        const e = sstep(0, 0.36, u);
        G.yaw = 0;
        G.sy = 1 + 0.35 * e;
        G.taper = -0.7 * e;
        G.lean = -0.4 * e;
        put(0, L.puff);
        put(1, R.puff);
        stalks({ len: 1 + 0.9 * e, fx: 0.5 * e });
        lids(90, 88);
        eyes({ pupil: -0.5, ball: 1.15 });
        mouth(M.oh);
        allGaze(0, 0);
      } else {
        const e = sstep(0.42, 0.8, u);
        G.sy = mix(0.8, 1.1, e);
        G.taper = 0.4 * (1 - e);
        stalks({ len: mix(1.7, 1.0, e), fx: 0.45 * (1 - e) });
        G.eye.forEach((q, i) => gaze(i, [-0.8, 0, 0.8][i] * (1 - e), 0.1));
        lids(90, 86);
        mouth(M.press);
        put(0, L.puff);
        put(1, R.puff);
      }
    }
  }
  function returning(w, dt, k) {
    const h = w.hero,
      t = S.clock;
    const bk = since('back');
    if (bk < 0.8) {
      const e = sstep(0.1, 0.4, bk);
      if (h.on || bk < 0.2) {
        G.sy *= mix(0.42, 1, e);
        if (bk < 0.3) {
          put(0, L.tuck);
          put(1, R.tuck);
          mouth(M.flat);
        }
        G.eye.forEach((q, i) => {
          const on = bk > [0.12, 0.3, 0.46][i];
          q.size = on ? 1 : 0.1;
          if (!on) G.stalk[i].len = 0.05;
        });
      }
    }
  }
  function overlays(w, dt, k) {
    // each thing in its own room, entered only when it is going on
    const h = w.hero;
    if (S.gulps.length) gulping(w, dt, k);
    if (ago.land < 0.5 && h.on) landing(w, dt, k);
    if (S.splat !== null && h.mode !== 'held') dished(w, dt, k);
    S.wet = under(w);
    S.float = 0;
    if (S.wet > 0.15 && h.mode !== 'held') swimming(w, dt, k);
    blinking(w, dt, k);
    if (h.mode === 'ground' || h.mode === 'air' || h.mode === 'pull' || h.mode === 'flat') wary(w, k);
    if (ago.bump < 0.26 && !h.on) {
      // his head against something: it goes down into him, not into what it hit
      const e = 1 - sstep(0.1, 0.26, ago.bump);
      if (ago.bump < 0.09) S.snap = true;
      G.sy = mix(G.sy, 0.66, e);
      G.belly += 0.2 * e;
      G.taper = mix(G.taper, -0.2, e);
      G.y -= 0.3 * e;
      for (let i = 0; i < 3; i++) {
        const q = G.stalk[i];
        q.len = mix(q.len, 0.4, e);
        q.fz = mix(q.fz, 0.75 * (i - 1), e);
        if (e > 0.5) x[LEN[i]] = 0.4;
      }
      if (e > 0.4) {
        lids([6, 14, -3], [16, 20, 5], -0.6);
        mouth(M.press);
      }
    }
    if (big <= 0.25) {
      if (ago.turn < 0.26) turning(w, dt, k);
      if (ago.go < 0.17) setting(w, dt, k);
      if (ago.stop < 0.42) stopping(w, dt, k);
    }
    if (h.on && h.mode === 'ground') riding(w, dt, k);
    if (h.glaze >= 0.05) glazing(w, dt);
    else {
      S.tugT = 0;
      SIGNS.tug = false;
    }
    if (h.onClay === 'glazed') slipping(w, dt, k);
    if (h.mode === 'door') doorway(w, dt, k);
    if (ago.back < 0.8) returning(w, dt, k);
  }
  /** How deep his feet are under water, in units. */
  function under(w) {
    const h = w.hero;
    for (const t of w.things) if (t.def.kind === 'water' && t.shell === h.shell && h.y < t.y) return t.y - h.y;
    return 0;
  }

  // ---------------------------------------------------------------- one drawing
  const eventAge = {
    jump: 'jump',
    spring: 'jump',
    land: 'land',
    tear: 'tear',
    throw: 'throw',
    call: 'call',
    hurt: 'hurt',
    back: 'back',
    empty: 'empty',
    shut: 'shut',
    haul: 'haul',
    pour: 'pour',
    string: 'string',
    stringOut: 'out',
    bump: 'bump',
  };
  /** Everything that happens is heard at once and drawn on the next beat. */
  function hear(w, evs, dt) {
    const h = w.hero;
    if (h.on === null) {
      S.top = Math.max(S.top, h.y);
    } else S.top = Math.max(h.y, S.air > 0 ? S.top : h.y);
    for (const e of evs) {
      if (eventAge[e.type]) ago[eventAge[e.type]] = 0;
      if (e.type === 'jump') S.sprung = false;
      if (e.type === 'spring' || e.type === 'bounce') {
        S.sprung = true;
        ago.jump = 0;
      }
      if (e.type === 'land') {
        const d = S.top - h.y;
        S.hit = d < 0.5 ? 0.25 : d < 5 ? clamp(0.3 + d * 0.13, 0, 0.78) : 1;
        if (d >= 5 || S.fall > 1.15) {
          S.hit = 1;
          S.splat = 0;
          S.under = false;
          S.done = [false, false, false];
          eyeInfo.forEach((q, i) => {
            hangAt[i][0] = q.tip[0] * 0.8;
            hangAt[i][1] = Math.max(4.2, q.tip[1] * 0.92);
            hangAt[i][2] = q.tip[2];
          });
        }
        S.cyc = Math.floor(S.cyc) + 1.25;
        S.top = h.y;
      }
      if (e.type === 'haul') S.edge = h.y + 0.6 * (e.power ?? 0.5);
      if (e.type === 'string') S.top = -1e9;
      if (e.type === 'flattened') {
        S.splat = 0;
        S.under = true;
        S.hit = 1;
        S.done = [false, false, false];
        S.top = h.y;
      }
      if (e.type === 'peel' && S.splat !== null) S.splat = Math.max(S.splat, 1.0);
      if (e.type === 'absorb') {
        const last = S.gulps.at(-1);
        S.gulps.push({ u: last ? Math.min(0, last.u - 0.26) : 0 });
      }
      if (e.type === 'door' || e.type === 'back') S.top = -1e9;
    }
  }
  let big = 0;
  S.splat = null;
  S.done = [true, true, true];
  S.sprung = false;
  S.clock = 0;
  S.dt = 1 / 12;
  S.wet = 0;
  S.pop = -1;

  function beat(w, dt, turn, slope) {
    lease();
    const h = w.hero,
      k = scaleOf(h.size);
    big = bulkOf(h.size);
    const sp = Math.abs(h.vx) / 5.1;
    S.clock += dt;
    S.dt = dt;
    S.snap = false;
    SIGNS.tug = SIGNS.pour = false;
    S.pop = -1;
    if (h.mode !== S.mode) {
      S.mode = h.mode;
      S.modeT = 0;
    } else S.modeT += dt;
    if (h.act !== S.act) {
      S.act = h.act;
      S.actT = 0;
    } else S.actT += dt;
    if (h.on === null) {
      S.air += dt;
      S.fall = h.vy < -1 ? S.fall + dt : 0;
    } else {
      S.air = 0;
      S.fall = 0;
    }
    if (h.on && h.mode === 'ground') {
      if (h.face !== S.face && Math.abs(S.pvx) > 2.4) ago.turn = 0;
      else if (Math.abs(S.pvx) < 0.6 && Math.abs(h.vx) > 1.4) ago.go = 0;
      else if (Math.abs(S.pdx) > 3 && Math.abs(h.vx) < 1) {
        ago.stop = 0;
        S.ran = Math.sign(S.pdx);
      }
    }
    S.face = h.face;
    S.flatT = h.mode === 'flat' || h.squash > 0.9 ? S.flatT + dt : 0;

    fill(G, REST);
    G.eyeK = k ** -0.86;
    G.yaw = 0;
    G.lean = 0;
    G.side = 0;
    mouth(M.fret);
    eyes({ up: 82, lo: 82 });
    const still = h.mode === 'ground' && Math.abs(h.vx) < 0.6;
    if (!still || h.aim || since('land') < 0.5) {
      S.idle = 0;
      S.fid = null;
      S.next = 1.5;
    }
    if (h.mode === 'held') h.act ? act(h.act, S.actT, w, dt, k) : idle(w, dt, k);
    else if (h.mode === 'hurt') hurting(w);
    else if (h.mode === 'slam') slam(w);
    else if (h.mode === 'cling') cling(w, dt, k);
    else if (h.mode === 'pull') pull(w, dt, k);
    else if (h.mode === 'flat' || (h.on && h.squash > 0.5)) shuffle(w, dt, k);
    else if (h.on === null || h.mode === 'lost') airborne(w, dt, k);
    else if (!still) run(w, dt, k, sp);
    else idle(w, dt, k);
    if (h.mode !== 'held' && h.mode !== 'hurt' && h.mode !== 'lost' && h.mode !== 'door') hands(w, k);
    overlays(w, dt, k);
    G.stalk[0].fz -= (G.eyeK - 1) * 0.55;
    G.stalk[2].fz += (G.eyeK - 1) * 0.42;
    G.stalk[1].len += (G.eyeK - 1) * 0.4; // bigger eyes on a smaller him need elbow room
    G.yaw += -REF_YAW;

    // ---- the springs, on this beat
    flat(G, goalV);
    const g = clamp(h.glaze, 0, 1),
      quick = k ** -0.55 * (1 - 0.5 * g),
      dvx = (h.vx - S.pvx) / (MODEL * k),
      dvy = clamp((h.vy - S.pvy) / (MODEL * k), -70, 70);
    if (g > 0.02 && h.mode !== 'held')
      for (const c of STIFF) goalV[c] = mix(goalV[c], REST[c] * (c === IX.sy ? 1.04 : 1), sstep(0.45, 1, g) * 0.9); // turning to china: he cannot bend
    for (const i of QS) {
      let q = 0;
      for (let j = 0; j < 4; j++) q += x[i + j] * goalV[i + j];
      if (q < 0) for (let j = 0; j < 4; j++) goalV[i + j] *= -1;
    }
    for (let q = 0; q < 2; q++) {
      const i = W_[q],
        p = PIN[q],
        e = WQ[q];
      if (goalV[p] && !x[p]) {
        for (let j = 0; j < 3; j++) {
          x[i + j] = mix(handInfo[q].p[j], goalV[i + j], 0.5);
          v[i + j] = 0;
        }
        for (let j = 0; j < 4; j++) x[e + j] = goalV[e + j];
      }
    }
    // what the body does shakes what stands on it
    for (let i = 0; i < 3; i++) {
      v[FZ[i]] -= dvx * 0.075 * (1 + 0.12 * i);
      v[LEN[i]] -= dvy * 0.045;
    }
    v[IX.wag] += dvx * 0.03;
    v[IX.tailUp] -= dvy * 0.05;
    v[IX.curl] += dvy * 0.012;
    solveSprings(dt, quick);
    for (let i = 0; i < N; i++) {
      if (!HZ[i] || S.first) {
        x[i] = goalV[i];
        v[i] = 0;
        continue;
      }
      if (S.snap && !LATE[i]) {
        x[i] = goalV[i];
        v[i] = 0;
        continue;
      }
      const o = RULE[i] * 4,
        a = x[i] - goalV[i],
        b = v[i];
      x[i] = goalV[i] + STEP[o] * a + STEP[o + 1] * b;
      v[i] = STEP[o + 2] * a + STEP[o + 3] * b;
    }
    S.first = false;
    S.pdx = Math.abs(h.vx) > 3 ? h.vx : Math.abs(S.pvx) > 3 ? S.pvx : 0;
    S.pvx = h.vx;
    S.pvy = h.vy;
    for (const q in ago) ago[q] += dt;

    // ---- from the picture's directions to his own body's
    fill(P, x);
    P.sy = clamp(P.sy, 0.24, 2.1);
    P.y = Math.max(0, P.y);
    P.yaw += turn;
    P.belly = clamp(P.belly, -0.2, 0.5);
    const c = Math.cos(P.yaw),
      s = Math.sin(P.yaw),
      tx = P.side,
      tz = P.lean;
    P.lean = tx * s + tz * c;
    P.side = tx * c - tz * s;
    P.slope = slope;
    const face = P.yaw + REF_YAW + P.twist * 0.8;
    for (let i = 0; i < 3; i++) {
      const q = P.stalk[i],
        a = clamp(q.fz, -1.35, 1.35),
        b = clamp(q.fx, -1.2, 1.2);
      q.fx = a * s + b * c;
      q.fz = a * c - b * s;
      q.len = clamp(q.len, 0.02, 4.6);
      const e = P.eye[i],
        al = clamp(e.yaw, -1.1, 1.1),
        cup = al * 0.5 + 0.1 - 0.1 * i;
      e.cy = clamp(cup - face * 0.92, -1.35, 1.35);
      e.yaw = clamp(al - face - e.cy, -0.95, 0.95);
      e.cp = 0.45 * e.pitch + 0.55 * b + 0.3 * tz;
      e.pitch = clamp(e.pitch * 0.62, -0.62, 0.62);
      e.cr = 0.5 * a + 0.4 * tx;
      e.ball = clamp(e.ball, 0.9, 2.1);
      e.s = clamp(e.s, 0.55, 1.6);
      e.size = clamp(e.size, 0.05, 1.25);
    }
    if (g > 0.55) P.eye[1].pupil = mix(P.eye[1].pupil, -0.45, g); // the last of him
    // a big soft body does its own squashing, leaning and hopping: what the pose asks for goes to it (S.press), and only a trace of it stays in the drawing
    S.press = P.sy;
    if (big) {
      const e = 1 - 0.88 * clamp(big * 5, 0, 1);
      P.sy = 1 + (P.sy - 1) * e;
      for (const q of ['str', 'y', 'side', 'lean', 'belly', 'taper', 'roll', 'bow', 'slope'])
        if (typeof P[q] === 'number') P[q] *= q === 'side' || q === 'lean' ? 0.3 + 0.7 * e : e;
    }
    solve(P);
    if (held.on) {
      const H = handInfo[S.hand];
      for (let i = 0; i < 3; i++) held.p[i] = H.p[i] + H.n[i] * 0.34 + H.d[i] * 0.1;
      held.root = H.root;
    }
    release();
    return P;
  }
  S.first = true;
  /** Nobody can see him: only the clocks run. */
  function unseen(w, dt) {
    const h = w.hero;
    S.clock += dt;
    if (h.mode !== S.mode) {
      S.mode = h.mode;
      S.modeT = 0;
    } else S.modeT += dt;
    if (h.act !== S.act) {
      S.act = h.act;
      S.actT = 0;
    } else S.actT += dt;
    for (const q in ago) ago[q] += dt;
    S.pvx = h.vx;
    S.pvy = h.vy;
    S.face = h.face;
    if (S.splat !== null) S.splat = null;
    S.gulps.length = 0;
    S.first = true;
  }
  return { unseen, beat, hear, P, S, held, since };
}
