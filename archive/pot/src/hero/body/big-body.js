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
  near = (a) => a - TAU * Math.round(a / TAU),
  mix = (a, b, t) => a + (b - a) * t;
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
    low = 1, // low: how flat he is pressed
    over = 0, // how much he is going over himself on the ground, and which way
    way = 1,
    pan = 0; // pressed so flat that he is one wide cake, face and all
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
      const rolls = !how.calm && how.on && how.k > 0.25 && Math.abs(how.vx) > 0.5;
      over += ((rolls ? 1 : 0) - over) * (1 - Math.exp(-14 * dt));
      if (rolls) way = Math.sign(how.vx);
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
        roll = !how.calm && how.on && speed > 0.5,
        A = b.angle; // over himself he goes, in heaves: slow while he is heaped up, quick when he tips. Stopping, he settles the right way up: back if he has only leaned, on over if he is past the top
      if (roll) goal = null;
      else if (goal === null) goal = TAU * Math.round((A - cl(how.vx, -1, 1) * 0.35) / TAU);
      const turn = roll
        ? (-how.vx / (R * 1.12)) * (0.86 + 0.3 * Math.sin(A * 2 + 0.6))
        : how.skid
          ? cl((goal - A) * 18, -20, 20) // braking, he throws himself the right way up at once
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
    /** Writes it all down for the shader. x, y: where the drawing stands; M: one of his units; ground: height of the floor below his feet, in his units, or -99.
     *  as: what the pose asks of the whole of him: { stretch: this much taller and as much thinner; tip: > 0 the top is the wide end; shear: the top goes this far to the right }. */
    draw(dt, x, y, M, ground, slope, as) {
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
        cy = (b.cy - y) / M,
        sy = as?.stretch ?? 1,
        tip = as?.tip ?? 0,
        shear = as?.shear ?? 0,
        half = R / M,
        thin = 1 / Math.sqrt(sy);
      for (let i = 0; i < RN; i++) {
        const p = (i / RN) * TAU,
          u = Math.cos(p) * rest[i],
          v = Math.sin(p) * rest[i],
          Y0 = (b.Y[i] - y) / M - cy,
          Y = Y0 * sy,
          X = ((b.X[i] - x) / M - cx) * thin * (1 + tip * cl(Y0 / half, -1, 1)) + shear * (Y0 + half);
        ring[i * 4] = X;
        ring[i * 4 + 1] = Y;
        a += X * u;
        bb += X * v;
        c += Y * u;
        d += Y * v;
        xx += u * u;
        yy += v * v;
      }
      const s = (half / mean) * 1.02,
        tall = s * Math.max(low, 0.34) * 1.3,
        wide = s * Math.sqrt(s / tall); // as much clay as ever
      pan = st(0.75, 0.45, low);
      thick = mix((s / Math.sqrt(low)) * thin, wide, pan);
      const floor = ground > -90 ? ground : cy - half;
      frame[0] = mix(a / xx, wide / 0.7, pan);
      frame[1] = mix(bb / yy, 0, pan);
      frame[2] = mix(c / xx, 0, pan);
      frame[3] = mix(d / yy, tall / 0.7, pan);
      frame[4] = cx;
      frame[5] = mix(cy, floor + MID[1] * tall, pan);
      frame[6] = thick;
      frame[7] = amount;
      frame[8] = ground;
      frame[9] = slope;
      frame[10] = pan;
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
        let free = stalk ? st(-0.8, -0.15, up) : st(-1.0, -0.3, up);
        free = mix(free, 1, pan); // flat out, nothing is under him
        let size = stalk ? 0.25 + 0.75 * free : 1.22 * (0.4 + 0.6 * free),
          turned = (stalk ? lean - cl(lean, -1.15, 1.15) * 0.78 : lean * (1 - 0.25 * (1 - free))) * (1 - pan);
        const inn = 1 - 0.3 * (1 - free),
          o = k * 8; // his eyes always try to look up; whatever goes under him is swallowed, and pops out again on the other side
        let X = cx + (w[0] - cx) * inn,
          Y = cy + (w[1] - cy) * inn,
          Z = w[2] * (0.75 + 0.25 * free);
        if (over > 0.01 && k !== 2) {
          // going over: two eyes stay on top, leaning the way he goes, the third comes round and pops out from under him; one hand grabs the ground ahead, the other hangs behind
          const eye = k - 3,
            leading = stalk ? (way > 0 ? 2 : 0) : way > 0 ? 1 : 0,
            front = stalk ? eye === leading : k === leading;
          if (stalk && eye !== leading && eye !== 1) {
            const under = st(0.2, -0.6, up);
            size = mix(size, 1.05, over);
            Z += over * (0.5 + 1.1 * under);
            X += (w[0] - X) * over * under;
            Y += (w[1] - Y) * over * under;
          } else {
            const at = stalk ? Math.PI / 2 - way * (front ? 1.05 : 0.25) : Math.PI / 2 - way * (front ? 2.05 : -1.85),
              aim = stalk ? Math.PI / 2 - way * (front ? 0.8 : 0.2) : Math.atan2(v, u),
              f = ((((at - b.angle) / TAU) % 1) + 1) % 1,
              n = Math.floor(f * RN) % RN,
              m = (n + 1) % RN,
              t = f * RN - Math.floor(f * RN),
              far = stalk ? 0.93 : 0.88;
            size = mix(size, stalk ? 1 : 1.22, over);
            turned += near(near(aim - Math.atan2(v, u)) - turned) * over;
            X += (cx + mix(ring[n * 4], ring[m * 4], t) * far - X) * over;
            Y += (cy + mix(ring[n * 4 + 1], ring[m * 4 + 1], t) * far - Y) * over;
          }
        }
        limbs[o] = p[0];
        limbs[o + 1] = p[1];
        limbs[o + 2] = p[2];
        limbs[o + 3] = size * Math.cos(turned);
        limbs[o + 4] = X;
        limbs[o + 5] = Y;
        limbs[o + 6] = Z;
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
      e = st(0.2, 0.85, s) * (1 - pan);
    const X = mixd(0) * k,
      Y = mixd(1) * k;
    out[0] = frame[4] + (frame[0] * x + frame[1] * y) * 0.7 * (1 - e) + X * e;
    out[1] = frame[5] + (frame[2] * x + frame[3] * y) * 0.7 * (1 - e) + Y * e;
    out[2] = p[2] * thick;
    return out;
  }
}
