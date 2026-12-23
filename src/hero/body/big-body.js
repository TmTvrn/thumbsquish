// The big body. With more clay in him than he used to have he isn't a bigger drawing, he is a beanbag chair: the skin of his belly, face and
// all, is laid on the soft ring of beanbag.ts, which sags, leans, slops and rolls. Arms, stalks and tail are carried by it and keep their size.
// It is one last bend of the finished pose, for every corner of him alike, so there is no edge anywhere between "him" and "the rest".
import { bag } from './beanbag.ts';
import { onBody } from './rig.js';
import { ARMS, EYES, TAIL } from './skeleton.js';
export const RN = 40,
  MID = [0, 1.55],
  LIMBN = 6,
  LOBES = 5;
export const ring = new Float32Array(RN * 4),
  limbs = new Float32Array(LIMBN * 8),
  lobeS = new Float32Array(LOBES * 8),
  frame = new Float32Array(12); // frame: the ring's best even stretch and turn; its middle, depth, how much; the ground
const cl = (x, a, b) => Math.min(b, Math.max(a, x)),
  st = (a, b, x) => {
    const t = cl((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  TAU = Math.PI * 2,
  near = (a) => a - TAU * Math.round(a / TAU);
const ROOTS = [ARMS[0].root, ARMS[1].root, TAIL.root, ...EYES.map((e) => e.root)];
/** How far his old body reaches from its middle in each direction, seen from any side. */
export function outline(geo) {
  const P = geo.attributes.position.array,
    L = geo.attributes.limb.array,
    I = geo.attributes.ids.array,
    r = new Float32Array(RN),
    pts = [];
  for (let i = 0; i < P.length / 3; i++)
    if (I[i * 4] === 0 && I[i * 4 + 1] === 0 && L[i * 4] === 0)
      pts.push([Math.hypot(P[i * 3], P[i * 3 + 2]), P[i * 3 + 1] - MID[1]]);
  for (const [x, y] of pts)
    for (const s of [-1, 1]) {
      const f = ((Math.atan2(y, s * x) / TAU + 1) % 1) * RN,
        d = Math.hypot(x, y);
      for (const k of [Math.floor(f), Math.ceil(f)]) r[k % RN] = Math.max(r[k % RN], d);
    }
  for (let n = 0; n < 2; n++) {
    const q = r.slice();
    for (let i = 0; i < RN; i++) r[i] = q[i] * 0.5 + (q[(i + 1) % RN] + q[(i + RN - 1) % RN]) * 0.25;
  }
  for (let i = 0; i < RN; i++) ring[i * 4 + 2] = r[i];
  return r;
}
/** How big the ring is in the world, for a body of this many pinches past the old full size (0..1). */
export const girth = (k) => 0.35 + 0.25 * k ** 0.8;
export function createBulk(geo) {
  const rest = outline(geo),
    b = bag(girth(1)),
    lobes = [],
    q3 = [0, 0, 0];
  let R = girth(1),
    was = null,
    goal = 0,
    amount = 0,
    thick = 1,
    low = 1; // low: how flat he is pressed
  const mean = rest.reduce((a, c) => a + c, 0) / RN;
  /** Clay reaching for clay: towards `at()` till that is further than `far` from the skin, or for `hold` seconds; then it springs back. */
  const reach = (at, fat, far, hold) => {
    if (lobes.length >= LOBES) lobes.shift();
    lobes.push({ at, fat, far, hold, t: 0, go: 0, l: 0, x: 0, y: 1, z: 0, tip: 0 });
  };
  return {
    reach,
    bag: b,
    get angle() {
      return b.angle;
    },
    get amount() {
      return amount;
    },
    get R() {
      return R;
    },
    /** Moves the soft part on, every frame. how: { k 0..1, x, y, vx, vy, on, calm (he should be the right way up now), around (ground, walls, top) } */
    run(dt, how) {
      const r = girth(how.k),
        q = cl(how.press ?? 1, 0.3, 1);
      R += (r - R) * (1 - Math.exp(-9 * dt));
      low += (q - low) * (1 - Math.exp(-26 * dt));
      b.size(R, low);
      amount = st(0, 0.2, how.k);
      const now = { x: how.x, y: how.y, vx: how.vx, vy: how.vy, on: how.on },
        cut = !was || Math.hypot(was.x - now.x, was.y - now.y) > 1.2;
      if (!amount) {
        was = null;
        lobes.length = 0;
        return;
      }
      if (cut) {
        b.put(now.x, now.y);
        was = now;
        goal = b.angle;
      }
      const speed = Math.abs(how.vx),
        roll = !how.calm && speed > 0.5,
        A = b.angle; // over himself he goes, in heaves: slow while he is heaped up, quick when he tips. Stopping, he settles the right way up: back if he has only leaned, on over if he is past the top
      if (roll) goal = null;
      else if (goal === null) goal = TAU * Math.round((A - cl(how.vx, -1, 1) * 0.35) / TAU);
      const turn = roll
        ? (-how.vx / (R * 1.12)) * (0.86 + 0.3 * Math.sin(A * 2 + 0.6))
        : cl((goal - A) * 6.5, -7.5, 7.5);
      b.run(cut ? 0.12 : dt, was, now, {
        ...how.around,
        top: low < 0.97 ? how.y + 2 * R * low : undefined,
        worn: true,
        turn,
      });
      if (cut) for (let i = 0; i < 8; i++) b.run(0.1, now, now, { ...how.around, worn: true, turn: 0 });
      was = now;
    },
    /** Writes it all down for the shader. x, y: where the drawing stands; M: one of his units; ground: height of the floor below his feet, in his units, or -99. */
    draw(dt, x, y, M, ground, slope) {
      if (!amount) {
        frame[7] = 0;
        return;
      }
      let a = 0,
        bb = 0,
        c = 0,
        d = 0,
        xx = 0,
        yy = 0;
      const cx = (b.cx - x) / M,
        cy = (b.cy - y) / M;
      for (let i = 0; i < RN; i++) {
        const p = (i / RN) * TAU,
          u = Math.cos(p) * rest[i],
          v = Math.sin(p) * rest[i],
          X = (b.X[i] - x) / M - cx,
          Y = (b.Y[i] - y) / M - cy;
        ring[i * 4] = X;
        ring[i * 4 + 1] = Y;
        a += X * u;
        bb += X * v;
        c += Y * u;
        d += Y * v;
        xx += u * u;
        yy += v * v;
      }
      thick = ((R / M / mean) * 1.02) / Math.sqrt(low);
      frame.set([a / xx, bb / yy, c / xx, d / yy, cx, cy, thick, amount, ground, slope, 0, 0]);
      for (let k = 0; k < LIMBN; k++) {
        // where each of them comes out of him now, how it is turned, how much of it is out
        const p = onBody(ROOTS[k]).p,
          u = p[0] - MID[0],
          v = p[1] - MID[1],
          w = body(p, q3),
          out = Math.atan2(w[1] - cy, w[0] - cx),
          stalk = k > 2,
          lean = near(out - Math.atan2(v, u)),
          up = Math.sin(out);
        const free = stalk ? st(-0.8, -0.15, up) : st(-1.0, -0.3, up),
          size = stalk ? 0.25 + 0.75 * free : 1.22 * (0.4 + 0.6 * free),
          turned = stalk ? lean - cl(lean, -1.15, 1.15) * 0.78 : lean * (1 - 0.25 * (1 - free)),
          inn = 1 - 0.3 * (1 - free),
          o = k * 8; // his eyes always try to look up; whatever goes under him is swallowed, and pops out again on the other side
        limbs[o] = p[0];
        limbs[o + 1] = p[1];
        limbs[o + 2] = p[2];
        limbs[o + 3] = size * Math.cos(turned);
        limbs[o + 4] = cx + (w[0] - cx) * inn;
        limbs[o + 5] = cy + (w[1] - cy) * inn;
        limbs[o + 6] = w[2] * (0.75 + 0.25 * free);
        limbs[o + 7] = size * Math.sin(turned);
      }
      lobeS.fill(0);
      for (let i = lobes.length - 1; i >= 0; i--) {
        const o = lobes[i],
          p = o.go ? null : o.at();
        o.t += dt;
        if (p) {
          const X = p[0] - b.cx,
            Y = p[1] - b.cy,
            Z = p[2] ?? 0,
            D = Math.hypot(X, Y, Z) || 1e-3;
          if (D - R > o.far || o.t > o.hold) o.go = 1e-3;
          else {
            o.x = X / D;
            o.y = Y / D;
            o.z = Z / D;
            o.l = Math.max(0, D - R * 0.86);
          }
        } else if (!o.go) o.go = 1e-3;
        if (o.go) {
          o.go += dt;
          if (o.go > 0.62) {
            lobes.splice(i, 1);
            continue;
          }
        }
        o.tip = o.l * (o.go ? Math.exp(-o.go * 7) * Math.cos(o.go * 19) : 1);
      }
      lobes.forEach((o, i) => {
        lobeS.set([o.x, o.y, o.z, o.tip / M, 0.05 + 0.11 * o.fat, 0, 0, 0], i * 8);
      });
    },
    body: (p) => {
      if (!amount) return p;
      const q = body(p, [0, 0, 0]);
      return q.map((v, i) => p[i] + (v - p[i]) * amount);
    },
    /** The same bend for a point of ours that an arm carries (0 left, 1 right). */
    carried(k, p) {
      if (!amount) return p;
      const o = k * 8,
        x = p[0] - limbs[o],
        y = p[1] - limbs[o + 1],
        z = p[2] - limbs[o + 2],
        c = limbs[o + 3],
        s = limbs[o + 7],
        q = [c * x - s * y + limbs[o + 4], s * x + c * y + limbs[o + 5], Math.hypot(c, s) * z + limbs[o + 6]];
      return q.map((v, i) => p[i] + (v - p[i]) * amount);
    },
  };
  function body(p, out) {
    // (the shader's sum, once more, for the roots of the limbs)
    const x = p[0] - MID[0],
      y = p[1] - MID[1],
      d = Math.hypot(x, y) || 1e-4,
      f = ((Math.atan2(y, x) / TAU + 1) % 1) * RN,
      i = Math.floor(f) % RN,
      j = (i + 1) % RN,
      t = f - Math.floor(f),
      mixd = (c) => ring[i * 4 + c] * (1 - t) + ring[j * 4 + c] * t,
      s = d / mixd(2),
      g = Math.min(1, s),
      k = g * (0.7 + 0.3 * g * g),
      e = st(0.2, 0.85, s);
    const X = mixd(0) * k,
      Y = mixd(1) * k;
    out[0] = frame[4] + (frame[0] * x + frame[1] * y) * 0.7 * (1 - e) + X * e;
    out[1] = frame[5] + (frame[2] * x + frame[3] * y) * 0.7 * (1 - e) + Y * e;
    out[2] = p[2] * thick;
    return out;
  }
}
