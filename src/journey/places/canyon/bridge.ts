/** Posts, planks and everything of rope. Planks and ropes give a little where he and his mass stand; the front handrail dips out of his way. Only for the eye. */
// @ts-nocheck
import { BoxGeometry, BufferAttribute, CatmullRomCurve3, Matrix4, Vector2 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice, fbm, join, noise, rope, strand, v3 } from '../../sculpt';
import { matter } from '../../materials/matter';
import { contact, THUD } from './clay';
const { attribute, exp, float, positionLocal, smoothstep, uniform, vec3 } = TSL as any;
/** (x, how much) of whatever is heavy on it. */ export const LOAD = [
    uniform(new Vector2(0, 0)),
    uniform(new Vector2(0, 0)),
  ],
  DIP = uniform(0);
/** give = [the x it gives at, how much of it, how much of the handrail's dip]. */
const giving = (g, f) => {
  const P = g.attributes.position,
    a = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) a.set(f(P.getX(i)), i * 3);
  g.setAttribute('give', new BufferAttribute(a, 3));
  return g;
};
export const stiff = (g) => giving(g, () => [0, 0, 0]);
const sagging = (m) => {
  const a = attribute('give', 'vec3'),
    end = smoothstep(2.45, 3.1, a.x).mul(smoothstep(6.2, 6.85, a.x).oneMinus());
  let y = float(0),
    tilt = float(0);
  for (const L of LOAD) {
    const d = a.x.sub(L.x).div(0.62),
      k = exp(d.mul(d).negate()).mul(L.y);
    y = y.sub(k);
    tilt = tilt.add(k.mul(d).mul(2 / 0.62));
  }
  m.positionNode = positionLocal.add(
    vec3(
      0,
      y
        .add(tilt.mul(positionLocal.x.sub(a.x)).clamp(-0.03, 0.03))
        .mul(a.y)
        .add(DIP.negate().add(THUD.mul(1.6)).mul(a.z))
        .mul(end),
      0,
    ),
  );
  return m;
};
export const woodMat = () => {
  const m = sagging(
    matter({
      layer: 'wood',
      by: 'uv',
      size: 1.1,
      tint: '#74482f',
      bump: 1.4,
      rough: 0.72,
      cavity: 0.9,
      contrast: 1.1,
      vertexColors: true,
    }),
  );
  m.colorNode = m.colorNode.mul(contact());
  return m;
};
/** The long hanging ropes: like the kit's rope, with half the triangles, because they are long and never close to the eye. */
export const longRope = (pts, r = 0.088, turns = 2.7) => {
  const c = new CatmullRomCurve3(
      pts.map((p) => v3(...p)),
      false,
      'centripetal',
    ),
    L = c.getLength(),
    n = Math.ceil(L / r),
    F = c.computeFrenetFrames(n),
    S = Array.from({ length: n + 1 }, (_, i) => c.getPointAt(i / n)),
    k = turns * Math.PI * 2 * (L / n);
  return join(
    [0, 1, 2].map((q) =>
      strand(
        S.map((p, i) => {
          const a = i * k + (q * Math.PI * 2) / 3;
          return p
            .clone()
            .addScaledVector(F.normals[i], Math.cos(a) * r * 0.52)
            .addScaledVector(F.binormals[i], Math.sin(a) * r * 0.52);
        }),
        r * 0.6,
        { sides: 5, step: r * 1.35 },
      ),
    ),
  );
};
/** Chunks the size of a thumb print, pushed out from a post's own middle line. */
const knobbly = (g, [x0, x1, y0, y1, z0]) => {
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i),
      cx = x0 + ((x1 - x0) * (y - y0)) / (y1 - y0),
      l = Math.hypot(x - cx, z - z0) || 1,
      h = 0.013 * noise(x * 9, y * 7, z * 9) + 0.007 * noise(x * 21, y * 17, z * 21);
    P.setXYZ(i, x + ((x - cx) / l) * h, y, z + ((z - z0) / l) * h);
  }
  g.computeVertexNormals();
  return g;
};
/** Posts: rolled out of brown clay between two hands. */
export const postMat = () =>
  matter({
    layer: 'brick',
    size: 1.1,
    tint: '#7f5b40',
    bump: 3,
    rough: 0.62,
    cavity: 0.9,
    contrast: 1.5,
    vertexColors: true,
  });
export const ropeMat = (still = false) => {
  const m = matter({
    layer: 'rope',
    by: 'uv',
    size: 0.55,
    tint: '#a0805c',
    bump: 0.9,
    rough: 0.78,
    cavity: 0.8,
    contrast: 1.2,
  });
  if (!still) return sagging(m);
  m.positionNode = positionLocal.add(vec3(0, THUD, 0));
  return m;
};
const shaded = (g, f) => {
  const P = g.attributes.position,
    N = g.attributes.normal,
    c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const v = f(P.getX(i), P.getY(i), P.getZ(i), N.getY(i));
    c.set([v, v, v], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
};
/** A thick board, worn round, its grain across the bridge. */
function plank(w, h, l, seed) {
  const g = mergeVertices(new BoxGeometry(1, 1, 1, 7, 4, 20).deleteAttribute('uv').deleteAttribute('normal'), 1e-5),
    P = g.attributes.position,
    uv = new Float32Array(P.count * 2),
    q = 0.038;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i) * w,
      y = P.getY(i) * h,
      z = P.getZ(i) * l;
    const c = [
        Math.max(-w / 2 + q, Math.min(w / 2 - q, x)),
        Math.max(-h / 2 + q, Math.min(h / 2 - q, y)),
        Math.max(-l / 2 + q, Math.min(l / 2 - q, z)),
      ],
      d = v3(x - c[0], y - c[1], z - c[2]);
    if (d.length() > 1e-4) d.setLength(q);
    x = c[0] + d.x;
    y = c[1] + d.y;
    z = c[2] + d.z;
    const s = seed * 9.1;
    uv.set([x + y + seed * 0.37, z + seed * 0.61], i * 2);
    const n = 0.012 * noise(x * 5 + s, y * 5, z * 1.6),
      e = 0.014 * fbm(x * 9 + s, y * 9, z * 9);
    P.setXYZ(
      i,
      x * (1 + 0.05 * noise(s, z * 1.4)) + n,
      y * (1 + 0.07 * noise(z * 2.1, s)) + (y > 0 ? 0.35 : 1) * (n + e),
      z + (Math.abs(z) > l * 0.4 ? 3 : 1) * n,
    );
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
export function bridge(deck: (t: number) => [number, number]) {
  const posts = [],
    wood = [],
    ropes = [],
    d = dice(7),
    N = 9;
  for (const [x0, y0, x1, y1, z, s] of [
    // the two in front are stubs, below his waist: tall ones stood in front of his face
    [2.36, -0.3, 2.34, 0.34, 0.78, 1],
    [2.36, -0.3, 2.31, 1.53, -0.98, 2],
    [6.96, 0.3, 6.97, 1.02, 0.76, 3],
    [6.98, 0.3, 6.88, 2.42, -0.98, 4],
  ])
    posts.push(
      shaded(
        knobbly(
          strand(
            [
              [x0, y0, z],
              [x0 + 0.03, (y0 + y1) / 2, z],
              [x1, y1, z - 0.02],
            ],
            (t) =>
              (0.178 -
                0.015 * t +
                0.007 * Math.sin(t * 11 + s * 2) +
                0.006 * Math.sin(t * 23 + s) +
                0.016 * Math.exp(-(((t - 0.86) / 0.07) ** 2))) *
              (1 - 0.12 * Math.max(0, (t - 0.9) / 0.1) ** 2),
            { sides: 20, step: 0.045, bark: 0.42, seed: s },
          ),
          [x0, x1, y0, y1, z],
        ),
        (x, y) => 0.55 + 0.45 * Math.min(1, Math.max(0, (y - y0 - 0.3) / 0.35)),
      ),
    );
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N,
      [x, y] = deck(t),
      [xa, ya] = deck(t - 0.03),
      [xb, yb] = deck(t + 0.03),
      a = Math.atan2(yb - ya, xb - xa),
      g = plank(0.35 + 0.07 * (d() - 0.5), 0.19 + 0.05 * d(), 1.82 + 0.2 * d(), i + 1);
    g.applyMatrix4(new Matrix4().makeRotationZ(a + 0.07 * (d() - 0.5)));
    g.rotateY((d() - 0.5) * 0.07);
    g.translate(x, y - 0.105, -0.1);
    wood.push(
      giving(
        shaded(g, (px, py, pz, ny) => (ny < -0.3 ? 0.6 : 1)),
        () => [x, 1, 0],
      ),
    );
  }
  const low = (z) =>
    Array.from({ length: 11 }, (_, i) => {
      const [x, y] = deck(i / 10);
      return [x, y - 0.115, z];
    });
  for (const z of [0.68, -0.88]) ropes.push(giving(rope(low(z), 0.058), (x) => [x, 1, 0]));
  const rail = (a, b, sag, z, dip) =>
    giving(
      rope(
        Array.from({ length: 11 }, (_, i) => {
          const t = i / 10,
            x = a[0] + (b[0] - a[0]) * t;
          return [x, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), z];
        }),
        0.056,
      ),
      (x) => [x, 0.7, dip * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))))],
    );
  // (the front hand rope runs from stub to stub, low)
  ropes.push(rail([2.34, 0.23], [6.96, 0.9], 0.3, 0.78, 0), rail([2.3, 0.95], [6.9, 1.55], 0.68, -0.95, 0));
  return { posts: join(posts), wood: join(wood), ropes };
}
