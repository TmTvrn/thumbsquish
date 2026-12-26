/**
 * His chunks as real metaballs. All that lie near each other share one field, and one skin is laid round that field: they swell towards each other, neck, and run into one, without an edge anywhere.
 * The skin is made anew on the beat, and only where something has changed; where a cluster is, moves smoothly. Each chunk brings its own purple specks with it. (Surface nets on a small grid.)
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, NodeMaterial } from 'three/webgpu';
import {
  attribute,
  cameraViewMatrix,
  clamp,
  float,
  mix,
  normalize,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  texture,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import { detail } from '../../render/clay';
import { ClayLight, PAL, lin } from '../body/clay.js';

const CELL = 0.036,
  SOFT = 0.085,
  VMAX = 6000,
  NMAX = 72 * 40 * 40,
  POOL = 10,
  field = new Float32Array(NMAX),
  index = new Int32Array(NMAX),
  hyp = Math.hypot;
/** A soft joining of distances: the nearer two are, the more they swell together. */
const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  },
  smax = (a, b, k) => -smin(-a, -b, k);
function material() {
  const m = new NodeMaterial();
  m.lights = true;
  m.side = DoubleSide;
  const A = varying(attribute('mat', 'vec4')),
    B = varying(attribute('lie', 'vec2')),
    n = normalize(varying(attribute('normal', 'vec3'))).toVar(),
    w = pow(n.abs(), vec3(4)).toVar(),
    W = w.div(w.x.add(w.y).add(w.z)),
    t = (uv) => texture(detail(), uv.mul(1.25)),
    tx = t(A.yz).mul(W.x).add(t(A.xz).mul(W.y)).add(t(A.xy).mul(W.z)).toVar();
  const slope = tx.xy.mul(2).sub(1),
    relief = tx.z.mul(2).sub(1),
    mott = tx.w.mul(2).sub(1),
    d = A.w.add(relief.mul(0.005)),
    inlay = smoothstep(-0.004, 0.004, d).oneMinus().toVar(),
    seam = d.div(0.008).pow2().negate().exp(),
    hole = B.x,
    print = sin(
      A.x
        .mul(170)
        .add(sin(A.y.mul(26)).mul(1.4))
        .add(sin(A.z.mul(31)).mul(1.2)),
    ).mul(smoothstep(0.35, 0.8, hole));
  const hollow = clamp(
    hole
      .mul(0.45)
      .add(smoothstep(-0.9, 0.1, relief).oneMinus().mul(0.5))
      .add(seam.mul(0.55)),
    0,
    1,
  );
  let alb = mix(lin(PAL.lime), lin(PAL.purple), inlay).mul(mott.mul(0.07).add(1)).mul(print.mul(0.05).add(1));
  alb = mix(alb, pow(alb.max(1e-4), vec3(1.28)).mul(0.66), hollow).mul(0.93);
  const S = {};
  S.Ng = n;
  S.N = normalize(n.sub(vec3(slope.x, slope.y, slope.x.negate()).mul(1.35))).toVar();
  S.alb = clamp(alb, 0, 1).toVar();
  S.rough = clamp(float(0.7).add(mott.mul(0.09)).add(hollow.mul(0.1)), 0.24, 0.92);
  S.thin = float(0.12);
  S.sss = mix(vec3(0.5, 0.42, 0.12), vec3(0.42, 0.18, 0.4), inlay);
  S.dyn = hole.mul(0.62).oneMinus().mul(B.y.mul(0.6).oneMinus()).toVar();
  S.ao = S.dyn.mul(relief.mul(0.1).add(0.9)).toVar();
  S.maw = float(0);
  S.gl = float(0);
  S.eye = float(0);
  m.positionNode = positionGeometry;
  m.normalNode = normalize(cameraViewMatrix.transformDirection(n));
  m.colorNode = vec4(S.alb, 1);
  m.setupLightingModel = () => new ClayLight(S);
  return m;
}
export function createBlobs(scene) {
  const mat = material(),
    pool = Array.from({ length: POOL }, () => {
      const g = new BufferGeometry(),
        put = (n, k) => {
          const a = new BufferAttribute(new Float32Array(VMAX * k), k);
          a.setUsage(DynamicDrawUsage);
          g.setAttribute(n, a);
          return a.array;
        },
        P = put('position', 3),
        N = put('normal', 3),
        M = put('mat', 4),
        L = put('lie', 2),
        I = new BufferAttribute(new Uint16Array(VMAX * 6), 1);
      I.setUsage(DynamicDrawUsage);
      g.setIndex(I);
      g.setDrawRange(0, 0);
      const mesh = new Mesh(g, mat);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, g, P, N, M, L, I: I.array, key: '' };
    });
  let balls = [];
  /** How far p is from the skin of ball b (inside: less than 0): a pat of clay, a little lumpy, flat where it lies, pressed in where the thumb was. */
  function away(b, x, y, z) {
    const X = x - b.x,
      Y = y - b.y,
      Z = z - b.z,
      i = b.inv,
      u = i[0] * X + i[1] * Y + i[2] * Z,
      v = i[3] * X + i[4] * Y + i[5] * Z,
      w = i[6] * X + i[7] * Y + i[8] * Z,
      k0 = hyp(u, v, w),
      gx = i[0] * u + i[3] * v + i[6] * w,
      gy = i[1] * u + i[4] * v + i[7] * w,
      gz = i[2] * u + i[5] * v + i[8] * w,
      k1 = hyp(gx, gy, gz) || 1e-6,
      s = b.own * 40;
    let d = k0 < 1e-4 ? -b.r : (k0 * (k0 - 1)) / k1;
    d +=
      1.35 *
      b.r *
      b.rough *
      (0.05 * Math.sin(u * 2.9 + s) +
        0.045 * Math.sin(v * 3.3 + s * 1.3) +
        0.04 * Math.sin(w * 4.1 + s * 0.7) +
        0.05 * Math.sin(2 * Math.atan2(v, u) + s));
    if (b.flat) d = smax(d, b.y - 0.03 - y, 0.03);
    if (b.dent > 0.02) {
      const e = hyp(x - b.dx, y - b.dy, (z - b.dz) * 0.85) - b.dr;
      d = smax(d, -e, b.r * 0.35);
    }
    return d;
  }
  const all = (G, x, y, z) => {
    let d = 9;
    for (const b of G) d = smin(d, away(b, x, y, z), b.he ? 0.16 : SOFT + 0.35 * Math.min(b.r, 0.3));
    return d;
  };
  function skin(G, box, o, S) {
    // surface nets
    const [x0, y0, z0, x1, y1, z1] = box;
    let c = G.length === 1 && !G[0].flat ? CELL * 1.3 : CELL;
    while (Math.ceil((x1 - x0) / c + 1) * Math.ceil((y1 - y0) / c + 1) * Math.ceil((z1 - z0) / c + 1) > NMAX) c *= 1.15;
    const nx = Math.ceil((x1 - x0) / c + 1),
      ny = Math.ceil((y1 - y0) / c + 1),
      nz = Math.ceil((z1 - z0) / c + 1),
      at = (i, j, k) => i + nx * (j + ny * k);
    let nv = 0,
      ni = 0;
    for (let k = 0; k < nz; k += 2)
      for (let j = 0; j < ny; j += 2)
        for (let i = 0; i < nx; i += 2) {
          const d = all(G, x0 + i * c, y0 + j * c, z0 + k * c),
            far = Math.abs(d) > c * 3.4;
          for (let q = 0; q < 8; q++) {
            const a = i + (q & 1),
              b = j + ((q >> 1) & 1),
              e = k + (q >> 2);
            if (a < nx && b < ny && e < nz)
              field[at(a, b, e)] = q === 0 || far ? d : all(G, x0 + a * c, y0 + b * c, z0 + e * c);
          }
        }
    const step = [1, nx, nx * ny];
    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          const a = at(i, j, k);
          let mask = 0;
          for (let q = 0; q < 8; q++)
            if (field[a + (q & 1) + ((q >> 1) & 1) * nx + (q >> 2) * nx * ny] < 0) mask |= 1 << q;
          if (mask === 0 || mask === 255 || nv >= VMAX) {
            index[a] = -1;
            continue;
          }
          let sx = 0,
            sy = 0,
            sz = 0,
            m = 0;
          for (let e = 0; e < 3; e++)
            for (let q = 0; q < 8; q++) {
              if (q & (1 << e)) continue;
              const p = q | (1 << e);
              if (((mask >> q) & 1) === ((mask >> p) & 1)) continue;
              const f = (r) => field[a + (r & 1) + ((r >> 1) & 1) * nx + (r >> 2) * nx * ny],
                t = f(q) / (f(q) - f(p));
              sx += (q & 1) + (e === 0 ? t : 0);
              sy += ((q >> 1) & 1) + (e === 1 ? t : 0);
              sz += (q >> 2) + (e === 2 ? t : 0);
              m++;
            }
          const x = x0 + (i + sx / m) * c,
            y = y0 + (j + sy / m) * c,
            z = z0 + (k + sz / m) * c,
            h = 0.012,
            d = all(G, x, y, z);
          let gx = all(G, x + h, y, z) - d,
            gy = all(G, x, y + h, z) - d,
            gz = all(G, x, y, z + h) - d;
          const l = hyp(gx, gy, gz) || 1;
          gx /= l;
          gy /= l;
          gz /= l;
          let W = 0,
            qx = 0,
            qy = 0,
            qz = 0,
            sp = 9,
            hole = 0,
            foot = 0;
          for (const b of G) {
            if (b.he) continue;
            const w = Math.exp(-Math.max(-0.1, away(b, x, y, z)) * 30);
            W += w;
            qx += w * (x - b.x + b.own);
            qy += w * (y - b.y);
            qz += w * (z - b.z);
            for (const s of b.specks) sp = Math.min(sp, hyp(x - s[0], y - s[1], z - s[2]) - s[3]);
            if (b.dent > 0.02)
              hole = Math.max(
                hole,
                b.dent * Math.max(0, 1 - Math.max(0, hyp(x - b.dx, y - b.dy, (z - b.dz) * 0.85) - b.dr) / (b.r * 0.3)),
              );
            if (b.flat) foot = Math.max(foot, Math.min(1, Math.max(0, 1 - (y - b.y) / 0.09)));
          }
          o.P[nv * 3] = x - S[0];
          o.P[nv * 3 + 1] = y - S[1];
          o.P[nv * 3 + 2] = z - S[2];
          o.N[nv * 3] = gx;
          o.N[nv * 3 + 1] = gy;
          o.N[nv * 3 + 2] = gz;
          o.M[nv * 4] = qx / W;
          o.M[nv * 4 + 1] = qy / W;
          o.M[nv * 4 + 2] = qz / W;
          o.M[nv * 4 + 3] = sp;
          o.L[nv * 2] = hole;
          o.L[nv * 2 + 1] = foot;
          index[a] = nv++;
          for (let e = 0; e < 3; e++) {
            const u = (e + 1) % 3,
              v = (e + 2) % 3,
              pos = [i, j, k];
            if (!pos[u] || !pos[v]) continue;
            const s0 = mask & 1,
              s1 = (mask >> (1 << e)) & 1;
            if (s0 === s1) continue;
            const A = index[a],
              B = index[a - step[u]],
              C = index[a - step[u] - step[v]],
              D = index[a - step[v]];
            if (A < 0 || B < 0 || C < 0 || D < 0 || ni + 6 > o.I.length) continue;
            if (s0) o.I.set([A, B, C, A, C, D], ni);
            else o.I.set([A, C, B, A, D, C], ni);
            ni += 6;
          }
        }
    o.g.setDrawRange(0, ni);
    for (const q of ['position', 'normal', 'mat', 'lie']) o.g.attributes[q].needsUpdate = true;
    o.g.index.needsUpdate = true;
  }
  return {
    begin() {
      balls = [];
    },
    /** One chunk: its middle, its three axes; dent 0..1 and where up its front the thumb was; flat: it lies on something at its middle's height; id: whose place the cluster follows. */
    add(p, X, Y, Z, own, { dent = 0, dentAt = null, flat = false, rough = 1, id = 0 } = {}) {
      const det =
          X[0] * (Y[1] * Z[2] - Y[2] * Z[1]) -
            Y[0] * (X[1] * Z[2] - X[2] * Z[1]) +
            Z[0] * (X[1] * Y[2] - X[2] * Y[1]) || 1e-9,
        inv = [
          Y[1] * Z[2] - Y[2] * Z[1],
          Z[0] * Y[2] - Y[0] * Z[2],
          Y[0] * Z[1] - Z[0] * Y[1],
          X[2] * Z[1] - X[1] * Z[2],
          X[0] * Z[2] - Z[0] * X[2],
          Z[0] * X[1] - X[0] * Z[1],
          X[1] * Y[2] - X[2] * Y[1],
          X[2] * Y[0] - X[0] * Y[2],
          X[0] * Y[1] - X[1] * Y[0],
        ].map((v) => v / det),
        R = [0, 1, 2].map((i) => hyp(X[i], Y[i], Z[i])),
        r = Math.cbrt(Math.abs(det));
      const specks = [0.13, 0.2, 0.14, 0.18, 0.11, 0.2, 0.15, 0.12, 0.17].map((q, i) => {
          const a = own * 68 + i * 2.399 + 0.5 * Math.sin(own * 90 + i * 5.3),
            c = 0.93 - i * 0.23 + 0.09 * Math.sin(own * 40 + i * 3.1),
            s = Math.sqrt(Math.max(0.05, 1 - c * c)),
            d = [Math.cos(a) * s, Math.sin(a) * s, c];
          return [
            p[0] + X[0] * d[0] + Y[0] * d[1] + Z[0] * d[2],
            p[1] + X[1] * d[0] + Y[1] * d[1] + Z[1] * d[2],
            p[2] + X[2] * d[0] + Y[2] * d[1] + Z[2] * d[2],
            q * 1.15 * r,
          ];
        }),
        D = dentAt ?? [0, 0.1, 1.1],
        dz = [0, 1, 2].map((i) => p[i] + X[i] * D[0] + Y[i] * D[1] + Z[i] * D[2]);
      balls.push({
        x: p[0],
        y: p[1],
        z: p[2],
        inv,
        R,
        r,
        own,
        dent,
        dx: dz[0],
        dy: dz[1],
        dz: dz[2],
        dr: r * 0.6 * dent,
        flat,
        rough,
        id,
        specks,
      });
    },
    /** Him, when he is near: not drawn, but what lies beside him swells towards him, and he covers the seam. */
    him(x, y, z, r) {
      balls.push({
        x,
        y,
        z,
        inv: [1 / r, 0, 0, 0, 1 / r, 0, 0, 0, 1 / r],
        R: [r, r, r],
        r,
        own: 0,
        dent: 0,
        flat: false,
        rough: 0,
        he: true,
        id: -1,
        specks: [],
      });
    },
    end(fresh) {
      const him = balls.find((b) => b.he),
        B = balls.filter((b) => !b.he),
        seen = new Set(),
        used = new Set();
      let slot = 0;
      for (const b of B) {
        if (seen.has(b)) continue;
        const G = [b];
        seen.add(b);
        for (let i = 0; i < G.length; i++)
          for (const o of B)
            if (
              !seen.has(o) &&
              hyp(G[i].x - o.x, G[i].y - o.y, G[i].z - o.z) <
                Math.max(G[i].R[0], G[i].R[1]) + Math.max(o.R[0], o.R[1]) + 0.16
            ) {
              seen.add(o);
              G.push(o);
            }
        const near = him && G.some((q) => hyp(q.x - him.x, q.y - him.y, q.z - him.z) < him.r + Math.max(...q.R) + 0.16),
          lead = G.reduce((a, q) => (q.r > a.r + 1e-4 || (Math.abs(q.r - a.r) < 1e-4 && q.id < a.id) ? q : a)),
          key = [
            near ? `${him.x.toFixed(2)},${him.y.toFixed(2)}` : '',
            ...G.map(
              (q) =>
                `${q.own.toFixed(3)}:${(q.x - lead.x).toFixed(2)},${(q.y - lead.y).toFixed(2)},${q.inv.map((v) => v.toFixed(1)).join()},${q.dent.toFixed(1)}`,
            ),
          ].join('|');
        let o =
          pool.find((q) => !used.has(q) && q.id === lead.id) ??
          pool.find((q) => !used.has(q) && !B.some((e) => e.id === q.id)) ??
          pool.find((q) => !used.has(q));
        if (!o) break;
        used.add(o);
        const who =
            G.map((q) => q.id)
              .sort()
              .join() + (near ? 'h' : ''),
          other = o.who !== who;
        o.who = who;
        o.id = lead.id;
        o.mesh.visible = true;
        o.mesh.position.set(lead.x, lead.y, lead.z);
        if (other || (fresh && o.key !== key)) {
          o.key = key;
          const pad = CELL * 2.2 + 0.05,
            box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
          for (const q of G)
            [q.x, q.y, q.z].forEach((v, i) => {
              box[i] = Math.min(box[i], v - q.R[i] * 1.12 - pad);
              box[i + 3] = Math.max(box[i + 3], v + q.R[i] * 1.12 + pad);
            });
          for (const q of G) if (q.flat && G.length === 1) box[1] = Math.max(box[1], q.y - 0.1);
          skin(near ? [...G, him] : G, box, o, [lead.x, lead.y, lead.z]);
        }
      }
      for (const o of pool)
        if (!used.has(o)) {
          o.mesh.visible = false;
          o.key = o.who = '';
          o.id = undefined;
        }
    },
  };
}
