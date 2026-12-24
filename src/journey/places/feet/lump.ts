/** The grey lumps and ropes of grey-blocks.ts again, with a fraction of the triangles: for the long places, which have many of them. */
// @ts-nocheck
import { CatmullRomCurve3, SphereGeometry, TubeGeometry, Vector3 } from 'three/webgpu';
import { ROPE } from '../grey-blocks';

const noise = (p, k, s) =>
  Math.sin(p.x * k + s) * Math.sin(p.y * k * 1.13 + s * 2.1) * Math.sin(p.z * k * 0.91 + s * 3.7);
/** Takes a kit (grey-blocks.ts) and gives it cheaper `boulder`, `plant` and `rope`. What calls K.boulder gets these too. */
export function lighter(K, fine = 30) {
  K.boulder = (g, x, y, z, s, seed = 1, rough = 0.16, o = {}) => {
    const q = new SphereGeometry(1, fine, Math.round(fine * 0.65)),
      a = q.attributes.position,
      p = new Vector3();
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i);
      const d = 1 + rough * (noise(p, 2.2, seed) + 0.5 * noise(p, 5, seed + 4));
      a.setXYZ(i, p.x * d, p.y * d, p.z * d);
    }
    q.computeVertexNormals();
    return K.add(q, g, x, y, z, { s, ...o });
  };
  K.plant = (x, y, z, h, g, seed = 1) => {
    const n = 3 + (seed % 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n - 0.4) * 1.5 + 0.2 * Math.sin(seed * 7 + i),
        k = h * (0.65 + 0.35 * Math.abs(Math.sin(seed * 3 + i * 2))),
        tip = [x + Math.sin(a) * k * 0.7, y + k, z + 0.2 * Math.cos(i * 3)];
      K.tube(g, [[x, y - 0.1, z], [x + Math.sin(a) * k * 0.2, y + k * 0.6, z], tip], 0.045 + 0.02 * h, { n: 10 });
      const s = h ** 0.5;
      K.add(new SphereGeometry(1, 12, 9), g, ...tip, { s: [0.16 * s, 0.22 * s, 0.16 * s] });
    }
  };
  K.rope = (pts, r = 0.07) => {
    const c = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))),
      n = Math.max(8, Math.round(c.getLength() * 8)),
      F = c.computeFrenetFrames(n),
      P = c.getSpacedPoints(n);
    for (const k of [0, 1]) {
      const q = P.map((p, i) => {
        const a = i * 1.1 + k * Math.PI;
        return p
          .clone()
          .addScaledVector(F.normals[i], Math.cos(a) * r * 0.5)
          .addScaledVector(F.binormals[i], Math.sin(a) * r * 0.5);
      });
      K.add(new TubeGeometry(new CatmullRomCurve3(q), n, r * 0.7, 5), ROPE);
    }
  };
  return K;
}
