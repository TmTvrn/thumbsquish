// Unpacks the full sculpt (tools/bake/sculpt.mjs wrote it): positions, inlay distances, occlusion, indices; then works out normals, skin and the
// flat shape. Slow and thorough, so it is done here once; tools/bake/lighten.mjs thins the result out for the game.
import { readFileSync } from 'node:fs';
import { DECALS, HEROES } from './decals.js';
import { flatRest, pressed } from '../../src/hero/body/pancake.js';
const bin = readFileSync(new URL('./full.bin', import.meta.url)),
  meta = JSON.parse(readFileSync(new URL('./full.json', import.meta.url)));
import {
  bodyWeights,
  chainWeights,
  TONGUE,
  ARMS,
  EYES,
  TAIL,
  clamp,
  dot,
  sub,
  add,
  unit,
  cross,
  len,
  mul,
  sstep,
} from '../../src/hero/body/skeleton.js';

/** Which occluder group a vertex belongs to: it is not darkened by its own. */
/** Where two fingers press together: 1 deep in the fold, 0 on the open skin. */
const crease = (p, group) => {
  if (group !== 1 && group !== 2) return 0;
  const a = ARMS[group - 1];
  if (dot(sub(p, a.root), a.dir) < a.len - 0.45) return 0;
  const D = a.fingers
    .map((f) => {
      const v = sub(p, sub(f.p0, mul(f.chain.dir, 0.12))),
        t = clamp(dot(v, f.chain.dir), 0, f.l + 0.12);
      return Math.max(0, len(sub(v, mul(f.chain.dir, t))) - f.r);
    })
    .sort((x, y) => x - y);
  return Math.exp(
    -((Math.max(0, D[0] + D[1] - 0.2 * clamp(dot(sub(p, a.root), a.dir) - a.len + 0.1, 0, 0.7)) / 0.036) ** 2),
  );
};
export const GROUP = { body: 0, armL: 1, armR: 2, tail: 3, eye: 4, tooth: 5 };

const run = (a, b = a) => [a.first, b.first + b.n],
  LIMB = [
    null,
    ...ARMS.map((a) => run(a.chain, a.fingers[2].chain)),
    run(TAIL.chain),
    ...EYES.map((e) => run(e.chain)),
  ];
const CARVE = [0.9, 0.7, 0.7, 0.3, 0.2, 0.8]; // by kind: body, cup, ball, lid, tooth, tongue
/** Normals of a mesh, its stair-steps taken out and its presses carved deeper than they are. */
function normals(P, index, parts) {
  const n3 = index.length,
    nv = P.length / 3,
    normal = new Float32Array(nv * 3),
    norm = (N) => {
      for (let i = 0; i < nv * 3; i += 3) {
        const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
        N[i] /= l;
        N[i + 1] /= l;
        N[i + 2] /= l;
      }
    };
  for (let t = 0; t < n3; t += 3) {
    const a = index[t] * 3,
      b = index[t + 1] * 3,
      c = index[t + 2] * 3;
    const ux = P[b] - P[a],
      uy = P[b + 1] - P[a + 1],
      uz = P[b + 2] - P[a + 2],
      vx = P[c] - P[a],
      vy = P[c + 1] - P[a + 1],
      vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx;
    for (const i of [a, b, c]) {
      normal[i] += x;
      normal[i + 1] += y;
      normal[i + 2] += z;
    }
  }
  norm(normal);
  {
    const m = normal.slice();
    for (let t = 0; t < n3; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = index[t + e] * 3,
          b = index[t + ((e + 1) % 3)] * 3;
        for (let k = 0; k < 3; k++) normal[a + k] += 0.16 * m[b + k];
      }
    norm(normal);
  }
  const sm = normal.slice(),
    acc = new Float32Array(nv * 3),
    cnt = new Uint8Array(nv);
  for (let it = 0; it < 14; it++) {
    acc.fill(0);
    cnt.fill(0);
    for (let t = 0; t < n3; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = index[t + e] * 3,
          b = index[t + ((e + 1) % 3)] * 3;
        acc[a] += sm[b];
        acc[a + 1] += sm[b + 1];
        acc[a + 2] += sm[b + 2];
        cnt[index[t + e]]++;
      }
    for (let i = 0; i < nv; i++) {
      const k = 0.7 / (cnt[i] || 1),
        a = i * 3;
      for (let e = 0; e < 3; e++) sm[a + e] = sm[a + e] * 0.3 + k * acc[a + e];
    }
    norm(sm);
  }
  for (const part of parts) {
    const G = CARVE[part.kind];
    for (let i = part.start * 3; i < (part.start + part.count) * 3; i++) normal[i] += G * (normal[i] - sm[i]);
  }
  norm(normal);
  return normal;
}
export async function loadSculpt() {
  const raw = new Uint8Array(
    await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(),
  );
  const { nv, nt, lo, sc, parts } = meta,
    n3 = nt * 3;
  let o = 0;
  const position = new Float32Array(nv * 3),
    data = new Uint8Array(nv * 4),
    index = new Uint32Array(n3);
  for (let a = 0; a < 3; a++) {
    let p = 0;
    for (let i = 0; i < nv; i++) {
      const z = raw[o + i] | (raw[o + nv + i] << 8);
      p = (p + ((z >>> 1) ^ -(z & 1))) & 0xffff;
      position[i * 3 + a] = p * sc + lo[a];
    }
    o += nv * 2;
  }
  for (let a = 0; a < 4; a++) {
    let p = 0;
    for (let i = 0; i < nv; i++) {
      p = (p + raw[o + i]) & 255;
      data[i * 4 + a] = p;
    }
    o += nv;
  }
  for (let i = 0, hi = 0; i < n3; i++) {
    const d = raw[o + i] | (raw[o + n3 + i] << 8) | (raw[o + 2 * n3 + i] << 16);
    index[i] = hi - d;
    if (d === 0) hi++;
  }

  {
    // the baked occlusion comes from few rays: even it out
    const B = parts[0],
      n = B.start + B.count,
      A = new Float32Array(n),
      C = new Uint8Array(n);
    for (let it = 0; it < 5; it++) {
      A.fill(0);
      C.fill(0);
      for (let t = 0; t < n3; t += 3)
        if (index[t] < n)
          for (let e = 0; e < 3; e++) {
            A[index[t + e]] += data[index[t + ((e + 1) % 3)] * 4 + 2];
            C[index[t + e]]++;
          }
      for (let i = B.start; i < n; i++)
        if (C[i]) data[i * 4 + 2] = Math.round(0.35 * data[i * 4 + 2] + (0.65 * A[i]) / C[i]);
    }
  }
  const normal = normals(position, index, parts);
  // his second shape: where each bit of the body goes when he is flat as a dish (see pancake.js), and how it faces there
  const body = parts[0],
    shape = position.slice(0, body.count * 3),
    fold = new Float32Array(body.count);
  for (let i = 0; i < body.count; i++) {
    const f = flatRest([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]);
    shape.set(f.p, i * 3);
    fold[i] = f.fold;
  }
  let last = n3;
  while (last && index[last - 1] >= body.count) last -= 3;
  const skin = index.subarray(0, last);
  {
    // knead it: the folds of his face leave no trace but the line of the mouth
    const A = new Float32Array(shape.length),
      C = new Uint8Array(body.count);
    for (let it = 0; it < 14; it++) {
      A.fill(0);
      C.fill(0);
      for (let t = 0; t < last; t++) {
        const a = skin[t] * 3,
          b = skin[t % 3 === 2 ? t - 2 : t + 1] * 3;
        A[a] += shape[b];
        A[a + 1] += shape[b + 1];
        A[a + 2] += shape[b + 2];
        C[skin[t]]++;
      }
      for (let i = 0; i < body.count; i++)
        if (C[i]) {
          const k = 0.6 * (1 - 0.95 * fold[i]);
          for (let a = i * 3; a < i * 3 + 3; a++) shape[a] += k * (A[a] / C[i] - shape[a]);
        }
    }
  }
  for (let i = 0; i < body.count; i++)
    shape.set(pressed([shape[i * 3], shape[i * 3 + 1], shape[i * 3 + 2]], position[i * 3 + 1], 1 - fold[i]), i * 3);
  const facing = normals(shape, skin, [body]),
    pat = new Uint16Array(nv * 4),
    patN = new Uint16Array(nv * 4);
  for (let i = 0; i < body.count; i++) {
    for (let a = 0; a < 3; a++) {
      pat[i * 4 + a] = clamp((shape[i * 3 + a] + 8) / 16, 0, 1) * 65535;
      patN[i * 4 + a] = (facing[i * 3 + a] * 0.5 + 0.5) * 65535;
    }
    pat[i * 4 + 3] = fold[i] * 65535;
  }

  const boneA = new Uint8Array(nv * 4),
    boneB = new Uint8Array(nv * 4),
    wA = new Uint16Array(nv * 4),
    wB = new Uint16Array(nv * 4),
    ids = new Uint8Array(nv * 4),
    limb = new Uint8Array(nv * 4); // limb: which stretch the skin's print must undo (see U.limb), and how much of it is that limb's
  for (const part of parts)
    for (let i = part.start; i < part.start + part.count; i++) {
      const p = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]],
        j = i * 4;
      let group = part.kind >= 4 ? GROUP.tooth : GROUP.eye,
        ramp = 1;
      if (part.eye >= 0) {
        limb[j] = 7 + part.eye;
        limb[j + 1] = 255;
      }
      if (part.bone >= 0) {
        boneA[j] = part.bone;
        wA[j] = 65535;
      } else if (part.bone === -2)
        chainWeights(TONGUE.chain, (p[2] - TONGUE.root[2]) / TONGUE.len, 1, []).forEach(([b, w], k) => {
          boneA[j + k] = b;
          wA[j + k] = w * 65535;
          limb[j] = 10;
          limb[j + 1] = 255;
        });
      else {
        const W = bodyWeights(p);
        W.forEach(([b, w], k) => {
          if (k < 4) {
            boneA[j + k] = b;
            wA[j + k] = w * 65535;
          } else {
            boneB[j + k - 4] = b;
            wB[j + k - 4] = w * 65535;
          }
        });
        group = GROUP.body;
        {
          const S = new Float32Array(7);
          for (const [b, w] of W) for (let c = 1; c < 7; c++) if (b >= LIMB[c][0] && b < LIMB[c][1]) S[c] += w;
          for (let c = 1; c < 7; c++)
            if (S[c] * 255 > limb[j + 1]) {
              limb[j] = c;
              limb[j + 1] = S[c] * 255;
            }
        }
        ARMS.forEach((a, k) => {
          const ax = dot(sub(p, a.root), a.dir);
          let w = 0;
          for (const [b, x] of W) if (b >= a.chain.first && b < a.fingers[2].chain.first + 4) w += x;
          if (w > 0.5) {
            group = GROUP.armL + k;
            ramp = sstep(0.3, 1.0, ax);
          }
        });
        {
          const v = sub(p, TAIL.root),
            ax = dot(v, TAIL.dir);
          if (ax > TAIL.base && len(sub(v, mul(TAIL.dir, ax))) < 0.5) {
            group = GROUP.tail;
            ramp = clamp((ax - TAIL.base) / (TAIL.len - TAIL.base), 0, 1);
          }
        }
        for (const e of EYES) {
          const v = sub(p, e.root),
            ax = dot(v, e.chain.dir);
          if (ax > 0.35 && len(sub(v, mul(e.chain.dir, ax))) < 0.5) group = GROUP.eye;
        }
        // how freely the lips may pull this point about: not at all where a limb is rooted
        if (group === GROUP.body) {
          ramp = 1;
          for (const [c, r] of [...ARMS.map((a) => [a.chain, 0.3]), ...EYES.map((e) => [e.chain, 0.3])]) {
            const v = sub(p, c.p0),
              ax = dot(v, c.dir),
              lat = len(sub(v, mul(c.dir, ax)));
            ramp *= 1 - sstep(-0.12, 0.26, ax) * (1 - sstep(r, r + 0.5, lat));
          }
        }
      }
      ids[j] = part.kind;
      ids[j + 1] = group;
      ids[j + 2] = Math.round(ramp * 255);
      ids[j + 3] = part.kind === 0 ? Math.round(255 * crease(p, group)) : Math.max(0, part.eye);
    }
  // thumbprints: around each one the skin carries its place in the print (u, v), which print it is, and how deep
  const mark = new Uint16Array(nv * 4).fill(65535),
    q = (v) => ((clamp(v, -4, 4) + 4) / 8) * 65535;
  for (let i = 3; i < nv * 4; i += 4) mark[i] = 0;
  DECALS.forEach(([at, n, hw, hh, turn, cell], k) => {
    const X = unit(cross(Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], n)),
      Y = cross(n, X),
      c = Math.cos(turn),
      s = Math.sin(turn),
      T = add(mul(X, c), mul(Y, s)),
      B = add(mul(Y, c), mul(X, -s)),
      P = (i) => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]],
      N = (i) => normal[i * 3] * n[0] + normal[i * 3 + 1] * n[1] + normal[i * 3 + 2] * n[2];
    let best = 1e9,
      o = at,
      who = null,
      grp = 0;
    for (const part of parts)
      if (part.kind < 2 || part.kind === 4)
        for (let i = part.start; i < part.start + part.count; i++) {
          const v = sub(P(i), at),
            a = dot(v, n),
            d = len(sub(v, mul(n, a))) * 2 + Math.abs(a);
          if (d < best && N(i) > 0.55) {
            best = d;
            o = P(i);
            who = part;
            grp = ids[i * 4 + 1];
          }
        }
    if (!who) return;
    const own = [];
    for (let i = who.start; i < who.start + who.count; i++) {
      const v = sub(P(i), o),
        u = dot(v, T) / hw,
        w = dot(v, B) / hh,
        r = Math.hypot(u, w);
      if (r > 1.6 || Math.abs(dot(v, n)) > 0.3 || N(i) < 0.1 || (who.kind === 0 && ids[i * 4 + 1] !== grp)) continue;
      if (mark[i * 4 + 3]) return;
      own.push(i, q(u), q(w)); // two prints never share skin: the later one is left out
    }
    for (let a = 0; a < own.length; a += 3) {
      const j = own[a] * 4;
      mark[j] = own[a + 1];
      mark[j + 1] = own[a + 2];
      mark[j + 2] = ((cell + (k >= HEROES ? 8 : 0)) / 16) * 65535;
      mark[j + 3] = 65535;
    }
  });
  return { nv, nt, position, normal, data, index, boneA, boneB, wA, wB, ids, limb, mark, pat, patN, parts };
}
