/**
 * Grey blocks: plain shapes for places that have no painting yet (grey-place.ts) and for the scenes that painters work from (archive/pot/tools/grey-scenes.ts).
 * Light grey is where he can walk, middle grey is scenery, dark grey is far away or a wall behind.
 */
// @ts-nocheck
import {
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  Shape,
  Path,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
export const v = (x, y, z = 0) => new Vector3(x, y, z);
const tone = {};
const mat = (g, o = {}) =>
  (tone[g + JSON.stringify(o)] ??= Object.assign(
    new MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0, ...o }),
    {},
  )) &&
  (tone[g + JSON.stringify(o)].color.set(typeof g === 'number' ? new Color(g, g, g) : g), tone[g + JSON.stringify(o)]);
/** How light the grey is: ground to walk on, scenery, a wall behind, far away; and what is rope. */
export const WALK = 0.62,
  MID = 0.3,
  DARK = 0.15,
  FAR = 0.36,
  ROPE = 0.72,
  LIME = '#8fc414',
  /** Whatever he can bounce on, in every place: the one colour the grey has. */ BOUNCE = '#c98a35';
/** glow: whatever he can bounce on shines by itself, this much. */
export function kit(root, glow = 0) {
  const add = (geo, g, x = 0, y = 0, z = 0, o = {}) => {
    const m = new Mesh(
      geo,
      mat(g, glow && g === BOUNCE ? { ...o.mat, emissive: '#ff9a3c', emissiveIntensity: glow } : o.mat),
    );
    m.position.set(x, y, z);
    if (o.r) m.rotation.set(...o.r);
    if (o.s) m.scale.set(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]));
    m.castShadow = o.cast ?? true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const noise = (p, k, s) =>
    Math.sin(p.x * k + s) * Math.sin(p.y * k * 1.13 + s * 2.1) * Math.sin(p.z * k * 0.91 + s * 3.7);
  const boulder = (g, x, y, z, s, seed = 1, rough = 0.16, o = {}) => {
    const q = new SphereGeometry(1, 72, 44),
      a = q.attributes.position,
      p = v(0, 0, 0);
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i);
      const d = 1 + rough * (noise(p, 2.2, seed) + 0.5 * noise(p, 5, seed + 4));
      a.setXYZ(i, p.x * d, p.y * d, p.z * d);
    }
    q.computeVertexNormals();
    return add(q, g, x, y, z, { s, ...o });
  };
  /** A slab cut from a side view: points round its edge, from z0 back to z1. Curved unless told not to be. */
  const slab = (g, pts, z0, z1, holes = [], o = {}) => {
    const c = (q) =>
      o.sharp
        ? q.map((p) => v(...p))
        : new CatmullRomCurve3(
            q.map((p) => v(...p)),
            true,
            'centripetal',
          ).getPoints(q.length * 10);
    const s = new Shape(c(pts));
    for (const h of holes)
      s.holes.push(
        new Path(
          new CatmullRomCurve3(
            h.map((p) => v(...p)),
            true,
            'centripetal',
          ).getPoints(h.length * 10),
        ),
      );
    const b = o.bevel ?? 0.12;
    return add(
      new ExtrudeGeometry(s, {
        depth: z0 - z1 - 2 * b,
        bevelEnabled: true,
        bevelThickness: b,
        bevelSize: b,
        bevelOffset: -b,
        bevelSegments: 3,
      }),
      g,
      0,
      0,
      z1 + b,
      o,
    );
  };
  const tube = (g, pts, r, o = {}) =>
    add(new TubeGeometry(new CatmullRomCurve3(pts.map((p) => v(...p))), o.n ?? 80, r, 12), g, 0, 0, 0, o);
  const rope = (pts, r = 0.07) => {
    const c = new CatmullRomCurve3(pts.map((p) => v(...p))),
      n = Math.max(12, Math.round(c.getLength() * 22)),
      F = c.computeFrenetFrames(n),
      P = c.getSpacedPoints(n);
    for (const k of [0, 1, 2]) {
      const q = P.map((p, i) => {
        const a = i * 0.42 + (k * Math.PI * 2) / 3;
        return p
          .clone()
          .addScaledVector(F.normals[i], Math.cos(a) * r * 0.55)
          .addScaledVector(F.binormals[i], Math.sin(a) * r * 0.55);
      });
      add(new TubeGeometry(new CatmullRomCurve3(q), n * 2, r * 0.62, 6), ROPE);
    }
  };
  const wheel = (x, y, z, r) => {
    add(new TorusGeometry(r, r * 0.2, 12, 36), MID, x, y, z);
    add(new CylinderGeometry(r * 0.92, r * 0.92, r * 0.18, 32), WALK, x, y, z, { r: [Math.PI / 2, 0, 0] });
    add(new CylinderGeometry(r * 0.18, r * 0.18, r * 1.2, 16), DARK, x, y, z, { r: [Math.PI / 2, 0, 0] });
  };
  const plant = (x, y, z, h, g = MID, seed = 1) => {
    const n = 3 + (seed % 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n - 0.4) * 1.5 + 0.2 * Math.sin(seed * 7 + i),
        k = h * (0.65 + 0.35 * Math.abs(Math.sin(seed * 3 + i * 2))),
        tip = [x + Math.sin(a) * k * 0.7, y + k, z + 0.2 * Math.cos(i * 3)];
      tube(g, [[x, y - 0.1, z], [x + Math.sin(a) * k * 0.2, y + k * 0.6, z], tip], 0.045 + 0.02 * h, { n: 20 });
      boulder(g, ...tip, [0.16 * h ** 0.5, 0.22 * h ** 0.5, 0.16 * h ** 0.5], seed + i, 0.1);
    }
  };
  const spikes = (x0, x1, y, z, n, h = 0.6) => {
    for (let i = 0; i < n; i++)
      add(
        new ConeGeometry(0.17, h * (0.8 + 0.3 * Math.sin(i * 5)), 10),
        0.24,
        x0 + ((x1 - x0) * (i + 0.5)) / n,
        y + h * 0.4,
        z + 0.25 * Math.sin(i * 2.4),
        { r: [0, 0, 0.14 * Math.sin(i * 3.1)] },
      );
  };
  const eye = (x, y, z, r, look, lid = 0.4) => {
    add(new SphereGeometry(r, 48, 32), 0.85, x, y, z);
    const d = v(...look).normalize();
    add(new SphereGeometry(r * 0.42, 32, 24), 0.02, x + d.x * r * 0.68, y + d.y * r * 0.68, z + d.z * r * 0.68);
    if (lid)
      add(new SphereGeometry(r * 1.1, 48, 24, 0, Math.PI * 2, 0, Math.PI * lid), MID, x, y, z, { r: [0.35, 0, 0.12] });
  };
  return { add, boulder, slab, tube, rope, wheel, plant, spikes, eye };
}

/** One of the big ones: a mountain with short thick legs, seen as a shape. */
export function giant(K, x, y, z, s, g = FAR) {
  K.boulder(g, x, y + 6.2 * s, z, [4.2 * s, 3.3 * s, 3 * s], 5, 0.12);
  K.boulder(g, x + 3.4 * s, y + 8 * s, z + 0.6 * s, [1.9 * s, 1.6 * s, 1.7 * s], 8, 0.12);
  for (const [dx, up] of [
    [-2.3, 0],
    [1.9, 1.7],
  ]) {
    K.tube(
      g,
      [
        [x + dx * s, y + 5 * s, z + s],
        [x + (dx + 0.3) * s, y + (2.8 + up) * s, z + 1.3 * s],
        [x + (dx + 0.2) * s, y + (0.8 + up) * s, z + 1.3 * s],
      ],
      1.05 * s,
      { n: 30 },
    );
    K.boulder(g, x + (dx + 0.6) * s, y + (0.55 + up) * s, z + 1.7 * s, [1.75 * s, 0.62 * s, 1.35 * s], 3, 0.08);
  }
  K.eye(x + 4.3 * s, y + 8.7 * s, z + 1.9 * s, 0.52 * s, [0.2, -0.7, 0.8], 0.42);
}
