// The pancake. Squashing a face only turns its folds into sheets, so as he goes flat the body is remodelled instead: every
// point of his skin has a second home on one fat, round-rimmed pat of clay, with the mouth pressed shut to a line.
import {
  v3,
  add,
  sub,
  dot,
  len,
  unit,
  clamp,
  sstep,
  table,
  pear,
  lipTop,
  lipBot,
  MR,
  MW,
  MX,
  SPINE,
} from './skeleton.js';

/** How flat he is: 0 himself, 1 all pancake. */
export const flatness = (sy) => sstep(0.74, 0.47, sy);
const SY = 0.4; // the squash the pat is modelled at; a little more or less scales it from there
export const RIM = 0.56,
  CROWN = 0.8; // height of the rim's middle, and from there to the top
// up his meridian: from under him (-90) to the crown (90), and where that goes on the pat. The face lands on the rim.
const TURN = [
  [-90, -90],
  [-45, -62],
  [-20, -38],
  [0, -20],
  [20, 0],
  [38, 15],
  [52, 36],
  [66, 60],
  [90, 90],
];
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
export const rimR = (az) => {
  const c = Math.cos(az),
    s = Math.sin(az);
  return (
    (1 + 0.022 * Math.sin(3 * az + 0.7) + 0.016 * Math.sin(5 * az + 2.1)) / Math.sqrt((s / 2.42) ** 2 + (c / 2.08) ** 2)
  );
};
/** A point on the pat: azimuth, angle up the rim, how far out of the skin. Set-sized units, before the skeleton squashes it. */
export function pat(az, a, out) {
  const c = Math.max(0, Math.cos(a)),
    s = Math.sin(a),
    up = s > 0,
    e = up ? 0.74 : 0.62,
    hh = up ? CROWN : RIM,
    R = rimR(az);
  const r = R * c ** e,
    y = RIM + hh * spow(s, e);
  let nr = c ** (2 - e) / R,
    ny = spow(s, 2 - e) / hh;
  const l = Math.hypot(nr, ny) || 1;
  nr /= l;
  ny /= l;
  const q = r + nr * out;
  return { p: v3(Math.sin(az) * q, y + ny * out, Math.cos(az) * q), n: v3(Math.sin(az) * nr, ny, Math.cos(az) * nr) };
}
/** Where a rest-pose point of the body goes on the pat, and how deep in the mouth's crease it lies (1 at the bottom of it). */
export function flatten(p) {
  const az = Math.atan2(p[0], p[2]),
    u = (az * MR - MX) / MW,
    b = pear(p),
    h = Math.hypot(p[0], p[2]);
  const near = p[2] > 0 ? sstep(1.25, 0.95, Math.abs(u)) : 0,
    pad = 0.07 * near;
  let y = p[1],
    out = b > 0 ? 0.16 * Math.tanh(b * 2.5) : b,
    fold = 0;
  if (near > 0) {
    // shut the mouth: both lips come to one line, and what was inside folds in behind it
    const T = lipTop(clamp(u, -1, 1)) + pad,
      B = lipBot(clamp(u, -1, 1)) - pad,
      m = (T + B) / 2 + 0.05 * Math.sin(u * 7 + 0.6);
    const v =
      y >= T
        ? m + ((Math.min(y, 3) - T) * (3 - m)) / (3 - T) + Math.max(0, y - 3)
        : y <= B
          ? m - ((B - Math.max(y, 1)) * (m - 1)) / (B - 1) - Math.max(0, 1 - y)
          : m + (y - m) * 0.04;
    const d = Math.max(0, y - T, B - y);
    y += (v - y) * near;
    fold = near * Math.exp(-((d / 0.06) ** 2));
    out -= 0.13 * fold;
  }
  const a = Math.atan2(y - 1, Math.max(0.02, h - b * sstep(3.2, 2.2, p[1]))) * 57.2958,
    q = pat(az, table(TURN, a) / 57.2958, Math.max(out, -0.9));
  return { p: q.p, fold };
}
/** The same, in rest-pose units: what the spine's bones must be given to put it there. */
const wide = (t) => 1 + (SY ** -0.5 - 1) * (1.15 - 0.3 * t);
export const flatRest = (p) => {
  const f = flatten(p),
    r = wide(clamp(p[1] / SPINE.len, 0, 1));
  return { p: [f.p[0] / r, f.p[1] / SY, f.p[2] / r], fold: f.fold };
};
/** A place on the rim of the pat, for an arm to lie along. */
export const rim = (az, a, out) => {
  const f = pat(az, a, out),
    r = wide(0.2);
  return { p: v3(f.p[0] / r, f.p[1] / SY, f.p[2] / r), n: f.n, t: v3(Math.cos(az), 0, -Math.sin(az)) };
};

// the thumb's planes, laid out on the pat itself: [where, facing, reach, how deep]
const PLANES = (() => {
  let seed = 5;
  const rnd = () => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return (seed >>> 8) / 16777216;
    },
    S = [];
  for (let k = 0; k < 5000; k++) {
    const q = pat(rnd() * 6.2832, Math.asin(rnd() * 1.8 - 0.8), 0),
      r = 0.24 + 0.4 * rnd() ** 1.4;
    if (S.every((s) => len(sub(s.p, q.p)) > Math.min(r, s.r) * 1.05))
      S.push({
        p: q.p,
        r,
        n: unit(add(q.n, [(rnd() - 0.5) * 0.16, (rnd() - 0.5) * 0.16, (rnd() - 0.5) * 0.16])),
        o: (rnd() - 0.7) * 0.03,
      });
  }
  return S;
})();
/** A point of the flat shape (rest units, its rest height y0) with the planes pressed in: the lowest one round about wins, as on the rest of him. */
export function pressed(p, y0, amount) {
  const w = wide(clamp(y0 / SPINE.len, 0, 1)),
    x = [p[0] * w, p[1] * SY, p[2] * w],
    az = Math.atan2(x[0], x[2]),
    r = Math.hypot(x[0], x[2]),
    up = x[1] > RIM,
    e = up ? 0.74 : 0.62;
  const a = Math.atan2(
      Math.sign(x[1] - RIM) * (Math.abs(x[1] - RIM) / (up ? CROWN : RIM)) ** (1 / e),
      (r / rimR(az)) ** (1 / e),
    ),
    q = pat(az, a, 0),
    H = [];
  let m = 1e9,
    lo = 0,
    s = 0;
  for (const S of PLANES) {
    const v = sub(S.p, q.p);
    if (Math.abs(v[0]) > 1 || Math.abs(v[2]) > 1) continue;
    const d = len(v) / S.r;
    if (d > 1.7) continue;
    const c = dot(S.n, q.n);
    if (c < 0.5) continue;
    const h = dot(v, S.n) / c + S.o + 0.1 * Math.max(0, d - 1) ** 2;
    H.push(h);
    m = Math.min(m, h);
  }
  for (const h of H) {
    const k = Math.exp((m - h) / 0.004);
    lo += k * h;
    s += k;
  }
  const h = s ? 0.1 * Math.tanh(lo / s / 0.1) * amount : 0;
  return [(x[0] + q.n[0] * h) / w, (x[1] + q.n[1] * h) / SY, (x[2] + q.n[2] * h) / w];
}
