/** The great perfect ones: whatever once was big here, glazed. All alike, all the same way round, the same way from one to the next, and one behind the other until the white has them. */
// @ts-nocheck
import { InstancedMesh, Matrix4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { softNoise } from '../materials/noise';
import { bumps, melt, net, skinned, step } from '../worlds/field';
import { rgb } from '../materials/living';
import { porcelain } from './clays';
const { float, mix, positionGeometry, smoothstep, vec3 } = TSL as any;

const ball = (x, y, z, r, ry = r, rz = r) => (Math.hypot(x / r, y / ry, z / rz) - 1) * Math.min(r, ry, rz),
  post = (x, y, z, y0, y1, r) => {
    const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    return Math.hypot(x, y - (y0 + (y1 - y0) * t), z) - r(t);
  };
/** Their forms, 1 unit as in the world, feet at 0. */
const FORMS = {
  /** the enormous one with the little hill on its head, stopped in the middle of a step */
  walker: [
    (x, y, z) => {
      // under a back of folded shell, six feet; the head a ball by itself, and three stones on it
      const fold = 0.16 * Math.cos((x * 0.75 + y * 0.5) * 2.3 + 0.5 * bumps(x * 0.4, y * 0.4, 2)) * step(4.6, 6.4, y);
      let d = ball(x + 0.9, y - 6, z, 4.7, 3.3, 3.1) - fold;
      d = melt(d, ball(x - 4.7, y - 7.6, z - 0.3, 2.05, 2.05, 1.95), 0.55);
      for (const [a, c, up] of [[-3.9, 1.3, 0], [-2.6, -1.5, 0.7], [-0.9, 1.6, 0.6], [0.4, -1.5, 0], [2.1, 1.4, 0], [3, -1.3, 0.8]]) d = melt(d, post(x - a, y, z - c, 0.8 + up, 5, (t) => 1.02 - 0.3 * Math.sin(t * 3.1)), 0.4); // prettier-ignore
      d = melt(d, ball(x - 4.8, y - 10, z - 0.3, 1.05, 0.62, 1.05), 0.16);
      d = melt(d, ball(x - 4.7, y - 10.95, z - 0.3, 0.72, 0.5, 0.72), 0.12);
      d = melt(d, ball(x - 4.85, y - 11.75, z - 0.3, 0.46), 0.1);
      return Math.max(d, -y);
    },
    [-6.5, -0.2, -4],
    [7.6, 12.7, 4.2],
  ],
  /** a plant with its three balls, every one at the same height now */
  plant: [
    (x, y, z) => {
      let d = post(x, y, z, 0, 3, (t) => 1.5 - 1 * Math.sqrt(t));
      for (const a of [-1, 0, 1]) {
        const t = Math.min(1, Math.max(0, (y - 2) / 5.4));
        d = melt(d, Math.max(Math.hypot(x - a * 2.3 * step(0, 1, t), z) - 0.36, 1.6 - y, y - 7.8), 0.5);
        d = melt(d, ball(x - a * 2.3, y - 8.5, z, 1.12), 0.3);
      }
      return Math.max(d, -y);
    },
    [-4, -0.2, -2],
    [4, 10.2, 2],
  ],
  /** a lump on many short feet, that was just going to bow: what grew on its head hangs over before its shut eye */
  bower: [
    (x, y, z) => {
      const k = 1 - 0.2 * step(2.5, 6.5, y) + 0.05 * Math.sin(y * 2.3);
      let d = ball(x + 0.1 * y * y * 0.1, y - 4, z, 2.6 * k, 3.5, 2.3 * k);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257 + 0.5;
        d = melt(
          d,
          post(x - 1.75 * Math.cos(a), y, z - 1.35 * Math.sin(a), 0.35, 2.4, () => 0.62),
          0.4,
        );
      }
      // the shut lid, one heavy half ball over the other
      d = melt(d, ball(x - 0.9, y - 5, z - 1.75, 1.05, 0.9, 0.85), 0.15);
      d = Math.max(
        d,
        0.1 - Math.hypot(Math.max(0, Math.abs(x - 0.9) - 0.95), y - 4.75 - 0.16 * (x - 0.9) ** 2, z - 2.62),
      );
      // the thing on its head: up, over, down, and a drop at its end
      for (let i = 0; i <= 9; i++) {
        const t = i / 9,
          a = 2.9 - 3.3 * t;
        d = melt(d, Math.hypot(x - 0.75 - 1.25 * Math.cos(a), y - 7.7 - 1.35 * Math.sin(a), z - 0.5 * t) - (0.62 - 0.3 * t + 0.28 * step(0.85, 1, t)), 0.35); // prettier-ignore
      }
      return Math.max(d, -y);
    },
    [-3.4, -0.2, -2.9],
    [3.4, 10, 3.2],
  ],
};
let CLAY = null;
/** kind, and where each of them stands: [x, y, z, how big, turn]. warm: from this height on (its own measure) the white has not come yet. */
export function rank(kind: keyof typeof FORMS, at: number[][], cell = 0.34, warm = 0) {
  const [f, from, to] = FORMS[kind],
    g = skinned(net(f, from, to, cell), f, (x, y, z, nx, ny, nz, o) => ((o.r = o.g = o.b = 1), (o.mix = 0)), 0.8);
  if (!CLAY) {
    CLAY = porcelain({ veins: 0.35, mirror: 0, lit: 0.12, shade: true });
    // they stand in the shade of the evening: the one that glides is whiter than any of them
    CLAY.colorNode = CLAY.colorNode.mul(rgb('#9dbfc6'));
  }
  let clay = CLAY;
  if (warm) {
    clay = porcelain({ veins: 0.35, mirror: 0, lit: 0.12, shade: true });
    // brick red, dry and folded; where the glaze ends it hangs in tongues
    const p = positionGeometry,
      up = p.y
        .sub(warm)
        .sub(softNoise(vec3(p.x.mul(0.9), 0, p.z.mul(0.9))).mul(0.9))
        .sub(p.x.mul(0.16)),
      free = smoothstep(-0.06, 0.06, up),
      fold = softNoise(vec3(p.x.mul(0.6), p.y.mul(2.6).add(p.x), p.z.mul(0.6)));
    clay.colorNode = mix(
      clay.colorNode.mul(rgb('#b4cfd2')),
      mix(rgb('#6f4439'), rgb('#a8705a'), fold.mul(0.5).add(0.5)),
      free,
    );
    clay.roughnessNode = mix(float(0.13), float(0.85), free);
    clay.clearcoatNode = free.oneMinus();
    clay.emissiveNode = clay.emissiveNode.mul(free.oneMinus());
  }
  const m = new InstancedMesh(g, clay, at.length),
    M = new Matrix4();
  at.forEach(([x, y, z, s, turn = 0], i) => {
    M.makeRotationY(turn).scale({ x: s, y: s, z: s });
    m.setMatrixAt(i, M.setPosition(x, y, z));
  });
  m.computeBoundingSphere();
  return m;
}
/**
 * The splash: something fell in here once, and what flew up was made to stay. A ring of thick glaze, its tongues bent outward, a drop on every tip. u: its middle, y: its floor.
 * Only the half behind the way is there.
 */
export function splash(root, u: number, y: number, r: number, m) {
  const n = 15,
    arms = Array.from({ length: n }, (_, i) => {
      const a = 0.16 + ((Math.PI - 0.32) * i) / (n - 1) + 0.09 * bumps(i * 1.9, 3, 1),
        h = 5.4 + 3 * bumps(i * 2.7 + 0.5, 1, 8) + 1.6 * Math.sin(a),
        out = 1.6 + 1.1 * Math.abs(bumps(i * 1.3, 7, 2));
      return { a, h, out, c: Math.cos(a), s: Math.sin(a), ball: 0.72 + 0.25 * bumps(i * 3.1, 2, 2), off: i % 5 === 2 };
    }),
    f = (x, yy, z) => {
      const X = x - u,
        Z = -(z + 3.4) * 1.6, // squashed: the ring is wider than deep
        a = Math.atan2(Z, X),
        R = Math.hypot(X, Z),
        Y = yy - y,
        // the wall, thin on top and thick at its foot, leaning out
        top = 2.5 + 0.7 * Math.sin(a * 9 + 1) + 0.5 * bumps(a * 3, 1, 4),
        lean = r + 0.16 * Y * Y * 0.32,
        wall = Math.max(
          Math.abs(R - lean - 0.22 * Math.sin(a * 23 + bumps(a * 4, Y * 0.5, 2)) * step(0, 2, Y)) -
            0.4 -
            0.9 * Math.max(0, 1 - Y / 1.4) ** 2,
          -Y - 0.6,
        );
      // its lip is a thick bead: what was flung up has drawn together there
      const lip = Math.hypot(R - r - 0.052 * top * top, (Y - top) * 0.8) - 0.62;
      let d = melt(Math.max(wall, Y - top) * 0.72, lip * 0.72, 0.4);
      for (const q of arms) {
        const along = X * q.c + Z * q.s,
          across = -X * q.s + Z * q.c;
        if (Math.abs(across) > 3 || along < 0) continue;
        const t = Math.min(1, Math.max(0, (Y - 1) / (q.h - 1))),
          at = r + 0.3 + q.out * t * t;
        d = melt(
          d,
          Math.max(Math.hypot(along - at, across) - (0.95 - (q.off ? 0.6 : 0.42) * t), Y - q.h, 0.8 - Y) * 0.72,
          1.2,
        );
        // where the drop has gone the tip is round
        if (q.off) d = melt(d, Math.hypot(along - at, across, Y - q.h) - 0.42, 0.25);
        // the drop: some have left the tip, and hang there
        d = melt(d, Math.hypot(along - at - (q.off ? 0.5 : 0), across, Y - q.h - (q.off ? 1.7 : 0)) - q.ball * 1.15, q.off ? 0.05 : 0.5); // prettier-ignore
      }
      return d;
    },
    g = skinned(net(f, [u - r - 4, y - 0.7, -3.4 - (r + 3.6) / 1.6], [u + r + 4, y + 11.5, -3.3], 0.3), f, (x, Y, z, nx, ny, nz, o) => ((o.r = o.g = o.b = 1), (o.mix = 0)), 0.8), // prettier-ignore
    q = new InstancedMesh(g, m, 1);
  q.setMatrixAt(0, new Matrix4());
  q.computeBoundingSphere();
  root.add(q);
  return q;
}
