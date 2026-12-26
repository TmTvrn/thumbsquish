/** What stands about in the salt country, far off or half in the ground: blades the wind has left over, and somebody's eyes where one does not expect them. */
// @ts-nocheck
import { Group, Mesh, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { dyed } from '../friends/clay';
import { boulder, join } from '../sculpt';
import { bumps, net, skinned, step } from '../worlds/field';
import { flowOf, scoop } from './carved';

const heights = [
    [0, 1.25],
    [0.05, 0.86],
    [0.2, 0.4],
    [0.38, 0.46],
    [0.62, 0.8],
    [0.8, 0.82],
    [0.93, 0.56],
    [1, 0.1],
  ],
  wide = (t) => {
    for (let i = 1; i < heights.length; i++)
      if (t <= heights[i][0]) {
        const [a, p] = heights[i - 1],
          [b, q] = heights[i];
        return p + (q - p) * step(a, b, t);
      }
    return 0.1;
  };
/** A blade of salt, 1 high and r wide at its widest, its foot at 0: eaten away below, its head pulled out the way the wind goes. */
export function blade(seed: number, r: number, paint, cell = 0.045) {
  const cut = { up: 7.5, run: 0.9, deep: 0.6, bend: 1.2, seed },
    flow = flowOf(cut),
    lean = 0.18 + 0.14 * bumps(seed * 3.3, 1, 1),
    f = (x, y, z) => {
      const t = Math.min(1, Math.max(0, y)),
        w = r * wide(t) * (1 + 0.16 * bumps(t * 5, seed, 2)),
        X = x - lean * t * t * t - 0.05 * bumps(t * 4, 7, seed),
        // blunt where the wind meets it, long where it leaves
        q = X > 0 ? X / (w * (1 + 0.75 * step(0.45, 0.8, t))) : X / w,
        d = (Math.hypot(q, z / (w * 0.72)) - 1) * w * 0.62;
      return Math.max(d, y - 1) - 0.022 * (scoop(flow(x, y, z)) - 0.4) - 0.015 * bumps(x * 7, y * 7, z * 7 + seed);
    };
  return skinned(
    net(f, [-1.4 * r, -0.02, -1.1 * r], [1.4 * r + lean + r * 0.9, 1.06, 1.1 * r], cell),
    f,
    (x, y, z, nx, ny, nz, o) => {
      paint(x * 6, y * 6, z * 6, nx, ny, nz, o);
      o.mix = flow(x, y, z);
    },
    0.5,
  );
}
let EYE = null;
/** One soft eye, r = 1, with a lid like the clay it sits in. act(open 0..1, where he is). */
export function eye(lid = '#d9c0b0', iris = '#c98a3c') {
  EYE ??= {
    ball: {},
    clay: (() => {
      const m = new MeshPhysicalNodeMaterial({ roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 });
      m.colorNode = TSL.attribute('color', 'vec3');
      return m;
    })(),
    lids: {},
  };
  const ball = (EYE.ball[iris] ??= join([
      dyed(boulder(1, { rough: 0.015, detail: 18 }), '#f3e9d8', 0.12),
      dyed(boulder([0.56, 0.58, 0.2], { rough: 0.02, detail: 12 }).translate(0, 0, 0.84), iris, 0.1),
      dyed(boulder([0.33, 0.36, 0.1], { rough: 0.02, detail: 10 }).translate(0, 0, 0.98), '#17100e', 0),
      dyed(boulder(0.1, { rough: 0, detail: 6 }).translate(0.2, 0.24, 1.02), '#fffaf2', 0),
    ])),
    half = (EYE.lids[lid] ??= (() => {
      const g = dyed(boulder(1.2, { rough: 0.03, seed: 4, detail: 18 }), lid, 0.3),
        P = g.attributes.position;
      // the lower half of the ball is folded up into the upper: a thick lid
      for (let i = 0; i < P.count; i++)
        if (P.getY(i) < 0) P.setXYZ(i, P.getX(i) * 0.9, P.getY(i) * 0.06, P.getZ(i) * 0.9);
      g.computeVertexNormals();
      return g;
    })()),
    g = new Group(),
    b = new Mesh(ball, EYE.clay),
    up = new Mesh(half, EYE.clay),
    low = new Mesh(half, EYE.clay);
  low.scale.y = -1;
  g.add(b, up, low);
  let now = 0;
  return {
    g,
    act(open: number, dx = 0, dy = 0) {
      now += (open - now) * 0.6;
      up.rotation.x = 1.15 - 1.75 * now;
      low.rotation.x = -0.2 + 0.55 * now;
      b.rotation.set(Math.max(-0.5, Math.min(0.5, -dy * 0.07)), Math.max(-0.8, Math.min(0.8, dx * 0.07)), 0);
    },
  };
}
/** The same once more, hanging under a floor that mirrors (at height y). */
export function twice(g: Group, y: number) {
  const q = g.clone();
  q.scale.y *= -1;
  q.position.y = 2 * y - g.position.y;
  return q;
}
