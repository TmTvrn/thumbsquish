/** src/pot/view/shapes.ts: small helpers to build studio things out of simple shapes, all in the one `stuff` material. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  LatheGeometry,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type MeshStandardNodeMaterial,
} from 'three/webgpu';
import { stuff } from '../../view/clay';
import { noise } from '../../view/pot/util';

let mat: MeshStandardNodeMaterial | null = null;
export const thingMat = () => (mat ??= stuff());
export interface Look {
  c: number | ((x: number, y: number, z: number) => Color);
  rough?: number;
  metal?: number;
  grain?: number;
  /** hand-made wobble, in units */ wob?: number;
}
const tmp = new Color(),
  v = new Vector3();
/** Collects shapes into one mesh. */
export class Kit {
  private parts: { g: BufferGeometry; look: Look }[] = [];
  add(g: BufferGeometry, look: Look, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    if (look.wob) {
      const p = g.getAttribute('position') as BufferAttribute,
        n = g.getAttribute('normal') as BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const d =
          (noise(v.x * 2.3 + v.z * 1.7 + 50, v.y * 2.1 + 50) +
            0.5 * noise(v.x * 6 - v.z * 5 + 90, v.y * 6 + 20) -
            0.75) *
          look.wob;
        p.setXYZ(i, v.x + n.getX(i) * d, v.y + n.getY(i) * d, v.z + n.getZ(i) * d);
      }
      g.computeVertexNormals();
    }
    g.applyMatrix4(
      new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
        new Vector3(sx, sy, sz),
      ),
    );
    this.parts.push({ g, look });
    return this;
  }
  box(w: number, h: number, d: number, look: Look, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(rounded(w, h, d, Math.min(w, h, d) * 0.22), look, x, y, z, rx, ry, rz);
  }
  rod(r0: number, r1: number, l: number, look: Look, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(new CylinderGeometry(r1, r0, l, 18, 6), look, x, y, z, rx, ry, rz);
  }
  ball(r: number, look: Look, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rz = 0) {
    return this.add(new SphereGeometry(r, 22, 16), look, x, y, z, 0, 0, rz, sx, sy, sz);
  }
  hoop(r: number, t: number, look: Look, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) {
    return this.add(new TorusGeometry(r, t, 9, 32, arc), look, x, y, z, rx, ry, rz);
  }
  lathe(p: [number, number][], look: Look, x = 0, y = 0, z = 0, n = 32) {
    return this.add(
      new LatheGeometry(
        p.map((q) => new Vector2(...q)),
        n,
      ),
      look,
      x,
      y,
      z,
    );
  }
  geometry(): BufferGeometry {
    const pos: number[] = [],
      nor: number[] = [],
      col: number[] = [],
      st: number[] = [],
      idx: number[] = [];
    for (const { g, look } of this.parts) {
      const p = g.getAttribute('position'),
        n = g.getAttribute('normal'),
        base = pos.length / 3,
        ix = g.getIndex();
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        nor.push(n.getX(i), n.getY(i), n.getZ(i));
        const c = typeof look.c === 'number' ? tmp.set(look.c) : look.c(p.getX(i), p.getY(i), p.getZ(i));
        col.push(c.r, c.g, c.b);
        st.push(look.rough ?? 0.6, look.metal ?? 0, look.grain ?? 0.3);
      }
      if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
      else for (let i = 0; i < p.count; i++) idx.push(base + i);
    }
    const G = new BufferGeometry();
    G.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    G.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    G.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    G.setAttribute('stuff', new BufferAttribute(new Float32Array(st), 3));
    G.setIndex(idx);
    return G;
  }
  mesh() {
    const m = new Mesh(this.geometry(), thingMat());
    m.receiveShadow = true;
    m.geometry.computeBoundingSphere();
    m.castShadow = m.geometry.boundingSphere!.radius > 0.4;
    return m;
  }
}
/** A box with worn edges. */
export function rounded(w: number, h: number, d: number, r: number): BufferGeometry {
  const n = 6,
    g = new BoxGeometry(w, h, d, n, n, n),
    p = g.getAttribute('position') as BufferAttribute,
    N = g.getAttribute('normal') as BufferAttribute,
    a = [w / 2, h / 2, d / 2],
    q = [0, 0, 0],
    snap = (x: number, m: number) => {
      const t = x / m,
        s = Math.sign(t),
        k = Math.round(Math.abs(t) * 3);
      return s * (k === 3 ? m : k === 2 ? m - r * 0.35 : k === 1 ? m - r : 0);
    };
  for (let i = 0; i < p.count; i++) {
    q[0] = snap(p.getX(i), a[0]);
    q[1] = snap(p.getY(i), a[1]);
    q[2] = snap(p.getZ(i), a[2]);
    const c = q.map((x, k) => Math.max(-(a[k] - r), Math.min(a[k] - r, x))),
      e = q.map((x, k) => x - c[k]),
      l = Math.hypot(...e);
    if (l > r) for (let k = 0; k < 3; k++) q[k] = c[k] + (e[k] / l) * r;
    p.setXYZ(i, q[0], q[1], q[2]);
    if (l > r * 0.05) N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l);
  }
  return g;
}
