/**
 * tools/greybox.ts: grey block scenes for the art prompts. Pictures of a layout, not a level: the real hero, posed, in a world made of plain shapes.
 * Light grey is where he can walk, middle grey is scenery, dark grey is far away or a wall behind. 1 unit is about his height without the eyes.
 */
// @ts-nocheck
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
  Shape,
  Path,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
const v = (x, y, z = 0) => new Vector3(x, y, z),
  tone = {};
const mat = (g, o = {}) =>
  (tone[g + JSON.stringify(o)] ??= Object.assign(
    new MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0, ...o }),
    {},
  )) &&
  (tone[g + JSON.stringify(o)].color.set(typeof g === 'number' ? new Color(g, g, g) : g), tone[g + JSON.stringify(o)]);
const WALK = 0.62,
  MID = 0.3,
  DARK = 0.15,
  FAR = 0.36,
  ROPE = 0.72,
  LIME = '#8fc414';
export function kit(root) {
  const add = (geo, g, x = 0, y = 0, z = 0, o = {}) => {
    const m = new Mesh(geo, mat(g, o.mat));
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
  const lump = (g, x, y, z, s, seed = 1, rough = 0.16, o = {}) => {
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
      lump(g, ...tip, [0.16 * h ** 0.5, 0.22 * h ** 0.5, 0.16 * h ** 0.5], seed + i, 0.1);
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
  return { add, lump, slab, tube, rope, wheel, plant, spikes, eye };
}

/** One of the big ones: a mountain with short thick legs, seen as a shape. */
export function giant(K, x, y, z, s, g = FAR) {
  K.lump(g, x, y + 6.2 * s, z, [4.2 * s, 3.3 * s, 3 * s], 5, 0.12);
  K.lump(g, x + 3.4 * s, y + 8 * s, z + 0.6 * s, [1.9 * s, 1.6 * s, 1.7 * s], 8, 0.12);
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
    K.lump(g, x + (dx + 0.6) * s, y + (0.55 + up) * s, z + 1.7 * s, [1.75 * s, 0.62 * s, 1.35 * s], 3, 0.08);
  }
  K.eye(x + 4.3 * s, y + 8.7 * s, z + 1.9 * s, 0.52 * s, [0.2, -0.7, 0.8], 0.42);
}
/** The thing to climb: a sleeping giant with his outline, a road winding up round it. */
function tower(K, x, y, z, s, g, road = WALK) {
  K.lump(g, x, y + 3.5 * s, z, [3.3 * s, 4.4 * s, 3.2 * s], 12, 0.05);
  K.lump(g, x, y + 1.0 * s, z, [4.2 * s, 2.2 * s, 3.9 * s], 14, 0.06);
  const R = (t) => (4.3 - 2.3 * t ** 1.35) * s,
    p = [];
  for (let i = 0; i <= 150; i++) {
    const t = i / 150,
      a = -1.1 + t * Math.PI * 2 * 2.6;
    p.push([x + Math.sin(a) * R(t), y + (0.5 + 6.6 * t) * s, z + Math.cos(a) * R(t)]);
  }
  K.tube(road, p, 0.36 * s, { n: 420 });
  for (const [dx, h, r] of [
    [-1.7, 9.5, 0.72],
    [0.1, 10.9, 0.95],
    [1.9, 9.8, 0.72],
  ]) {
    K.tube(
      g,
      [
        [x + dx * 0.45 * s, y + 7 * s, z],
        [x + dx * 0.8 * s, y + 8.4 * s, z],
        [x + dx * s, y + h * s, z],
      ],
      0.34 * s,
      { n: 24 },
    );
    K.lump(g, x + dx * s, y + h * s, z, r * s, 3 + dx, 0.05);
    K.tube(
      g,
      Array.from({ length: 9 }, (_, i) => {
        const a = -1.2 + i * 0.3;
        return [
          x + dx * s + Math.sin(a) * r * 0.98 * s,
          y + (h - 0.12 * Math.cos(a)) * s,
          z + Math.cos(a) * r * 0.98 * s,
        ];
      }),
      0.07 * s,
      { n: 30 },
    );
  }
  for (const k of [-1, 1])
    K.tube(
      g,
      [
        [x + k * 2.6 * s, y + 5 * s, z + 1.2 * s],
        [x + k * 3.5 * s, y + 3.4 * s, z + 2 * s],
        [x + k * 1.3 * s, y + 3.1 * s, z + 3.5 * s],
      ],
      0.62 * s,
      { n: 40 },
    );
}

export const SCENES = {
  /** 1. The first minute: run right, over the gap, into the hollow. Two big things far off. */
  open: {
    act: 'run',
    cam: [[3.2, 3.1, 19], [3.2, 2.75, 0], 27],
    fog: [22, 95, 0.62],
    build(K) {
      K.slab(
        WALK,
        [
          [-14, 0],
          [-6, 0.05],
          [1.6, 0],
          [2.5, -0.1],
          [3.0, -1.2],
          [2.6, -6],
          [-14, -6],
        ],
        1.7,
        -2.4,
      );
      K.slab(
        WALK,
        [
          [6.6, 0.5],
          [7.4, 0.75],
          [9.6, 0.75],
          [10.4, 0.85],
          [20, 0.9],
          [20, -6],
          [6.9, -6],
          [6.3, -1],
        ],
        1.7,
        -2.4,
      );
      // the rope bridge, sagging
      const sag = (t) => [2.45 + 4.35 * t, 0.0 + 0.65 * t - 0.62 * Math.sin(Math.PI * t)];
      for (const z of [0.75, -0.95]) {
        K.rope(
          [0, 0.25, 0.5, 0.75, 1].map((t) => [...sag(t), z]),
          0.06,
        );
        K.rope(
          [0, 0.25, 0.5, 0.75, 1].map((t) => [sag(t)[0], sag(t)[1] + 0.85, z]),
          0.05,
        );
        for (const x of [2.35, 6.9])
          K.add(new CylinderGeometry(0.13, 0.17, 1.7, 12), MID, x, x < 4 ? 0.6 : 1.25, z, {
            r: [0, 0, x < 4 ? 0.12 : -0.12],
          });
      }
      for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9,
          [x, y] = sag(t);
        K.add(new BoxGeometry(0.36, 0.09, 1.95), WALK, x, y + 0.03, -0.1, {
          r: [0, 0, 0.15 - 0.45 * Math.cos(Math.PI * t) * 0.8],
        });
      }
      // high steps to jump to, a dish on a rope above the gap
      K.slab(
        WALK,
        [
          [-3.9, 2.35],
          [-1.2, 2.4],
          [-1.3, 1.95],
          [-2.5, 1.6],
          [-3.8, 1.95],
        ],
        1,
        -1.2,
      );
      K.slab(
        WALK,
        [
          [0.1, 3.75],
          [2.5, 3.8],
          [2.4, 3.35],
          [1.2, 2.95],
          [0.2, 3.35],
        ],
        1,
        -1.2,
      );
      for (const [x, y] of [
        [-3.2, 2.2],
        [-1.8, 2.2],
        [0.7, 3.6],
        [1.9, 3.6],
      ])
        K.rope(
          [
            [x, y, -1],
            [x + 0.1, y + 7, -1.6],
          ],
          0.05,
        );
      K.rope(
        [
          [4.65, 8.6, 0],
          [4.65, 4.2, 0],
        ],
        0.06,
      );
      for (const a of [0, 2.1, 4.2])
        K.rope(
          [
            [4.65, 4.3, 0],
            [4.65 + 0.8 * Math.cos(a), 3.35, 0.8 * Math.sin(a)],
          ],
          0.035,
        );
      K.add(new CylinderGeometry(0.98, 0.72, 0.22, 40), WALK, 4.65, 3.3, 0);
      // a big hollow thing to go into
      K.slab(
        MID,
        [
          [7.9, 0.6],
          [7.7, 3],
          [8.6, 5.3],
          [11, 6.1],
          [14, 5.6],
          [15.5, 3],
          [15.5, 0.2],
          [11, 0.2],
        ],
        1.3,
        -3.6,
        [
          [
            [9.1, 0.95],
            [9.0, 2.1],
            [9.9, 2.95],
            [10.9, 2.6],
            [11.2, 1.7],
            [11, 0.95],
            [10, 0.86],
          ],
        ],
        { bevel: 0.35 },
      );
      K.add(new BoxGeometry(4.5, 4, 0.3), 0.04, 10.2, 2, -3.4);
      for (const [x, y, z, h, s] of [
        [-5.6, 0, -1.6, 1.9, 2],
        [-2.6, 0, -1.9, 1.2, 3],
        [7.5, 0.7, -1.5, 1.5, 4],
        [-4.4, 2.35, -0.6, 0.7, 5],
        [12.4, 5.8, -1, 1.6, 6],
        [1.9, 3.7, -0.5, 0.7, 7],
      ])
        K.plant(x, y, z, h, MID, s);
      K.plant(-3.9, -0.7, 5.6, 2.1, 0.05, 2);
      K.lump(0.05, 9.6, -1.4, 6, [2.4, 1.5, 1], 5);
      K.plant(8.9, -0.3, 6.2, 1.4, 0.05, 4);
      K.slab(
        0.33,
        [
          [-30, -1],
          [-22, 2.8],
          [-14, 1.2],
          [-6, 2.6],
          [2, 0.8],
          [10, 2.4],
          [20, 1],
          [34, 3],
          [34, -9],
          [-30, -9],
        ],
        -11,
        -14,
      );
      K.slab(
        0.4,
        [
          [-40, 0],
          [-28, 5],
          [-12, 2],
          [0, 4.6],
          [14, 2],
          [26, 5.6],
          [46, 2],
          [46, -14],
          [-40, -14],
        ],
        -26,
        -29,
      );
      tower(K, 13, -1, -56, 1.75, 0.2, 0.5);
      giant(K, -8.4, 0.2, -21, 0.86, 0.3);
      for (const [x, y] of [
        [6.7, 5.4],
        [7.3, 5.9],
        [-0.9, 5.7],
      ]) {
        K.lump(MID, x, y, -0.5, [0.16, 0.12, 0.12], 2);
        for (const k of [-1, 1])
          K.add(new SphereGeometry(0.16, 12, 8), WALK, x, y + 0.14, -0.5 + k * 0.14, {
            s: [0.7, 1, 0.12],
            r: [k * 0.7, 0, 0.2],
          });
      }
    },
  },
  /** 2. Hiding: we look into the rock as if it had been cut open. The way through, a lump of himself to push, and an eye at the crack. */
  hide: {
    act: 'peek',
    cam: [[-0.7, 1.55, 17.2], [-0.7, 1.35, 0], 28],
    fog: [30, 90, 0.55],
    light: 'in',
    build(K) {
      const way = [
          [-7.2, 0.0],
          [-4.2, 0.02],
          [-1.5, -0.04],
          [1.0, -0.02],
          [2.4, -0.05],
          [3.2, -0.7],
          [4.4, -1.05],
          [6.4, -1.0],
          [7.2, -0.4],
          [7.4, 0.8],
          [6.6, 1.2],
          [5.2, 0.75],
          [4.2, 0.55],
          [3.4, 1.0],
          [2.2, 1.15],
          [0.6, 1.2],
          [-0.9, 1.45],
          [-2.0, 1.25],
          [-3.4, 1.3],
          [-4.6, 2.1],
          [-5.4, 2.4],
          [-7.4, 1.9],
        ],
        up = [
          [0.8, 2.5],
          [2.2, 2.35],
          [4.0, 2.4],
          [5.6, 2.75],
          [6.8, 2.95],
          [8.4, 2.9],
          [9.4, 3.2],
          [9.4, 4.7],
          [7.6, 5.2],
          [5.6, 4.5],
          [3.8, 4.15],
          [2.2, 4.4],
          [0.9, 4.1],
          [0.3, 3.3],
        ],
        low = [
          [-3.9, -2.6],
          [-2, -2.7],
          [0.4, -2.5],
          [1.8, -2.6],
          [2, -1.9],
          [0.6, -1.35],
          [-1.4, -1.3],
          [-3.5, -1.5],
        ];
      K.slab(
        MID,
        [
          [-11, -6],
          [13, -6],
          [13, 9],
          [-11, 9],
        ],
        0.95,
        -2.2,
        [way, up, low],
        { sharp: true, bevel: 0.22 },
      );
      K.add(new BoxGeometry(26, 17, 0.4), DARK, 1, 1.5, -2.6);
      // steps and shelves that can be stood on, layers in the ground
      K.slab(
        WALK,
        [
          [-7.4, 0.02],
          [2.5, 0.0],
          [2.6, -0.26],
          [-7.4, -0.3],
        ],
        0.9,
        -2.1,
        [],
        { bevel: 0.05 },
      );
      K.slab(
        WALK,
        [
          [4.0, -1.0],
          [6.8, -0.98],
          [6.7, -1.25],
          [4.1, -1.25],
        ],
        0.9,
        -2.1,
        [],
        { bevel: 0.05 },
      );
      K.slab(
        WALK,
        [
          [1, 2.45],
          [8.6, 2.92],
          [8.6, 2.66],
          [1, 2.2],
        ],
        0.9,
        -2.1,
        [],
        { bevel: 0.05 },
      );
      K.slab(
        WALK,
        [
          [-3.7, -2.55],
          [1.6, -2.5],
          [1.6, -2.8],
          [-3.7, -2.8],
        ],
        0.9,
        -2.1,
        [],
        { bevel: 0.05 },
      );
      K.lump(LIME, 1.55, 0.53, -0.1, [0.62, 0.54, 0.6], 6, 0.12);
      K.lump(MID, 5.8, -0.6, -0.4, [0.5, 0.4, 0.5], 9); // his own lump, to push ahead of him
      for (const [x, y, n] of [
        [4.4, 2.45, 3],
        [7.6, 2.8, 4],
        [-2.6, -2.65, 4],
        [0.7, -2.55, 3],
      ])
        for (let i = 0; i < n; i++)
          K.add(
            new ConeGeometry(0.1 + 0.03 * (i % 2), 0.45 + 0.25 * ((i * 7) % 3), 10),
            FAR,
            x + i * 0.27,
            y + 0.25,
            -0.9 + 0.2 * (i % 2),
            { r: [0, 0, 0.1 * Math.sin(i * 4)] },
          );
      K.rope(
        [
          [2.9, 5.6, -0.2],
          [2.9, 4.3, -0.2],
          [2.95, 3.1, -0.2],
          [2.8, 2.55, -0.1],
        ],
        0.06,
      );
      // the opening on the left, daylight, and who is looking for him
      K.add(new BoxGeometry(5.5, 15, 0.2), 1, -9.6, 1.5, -2.2, {
        mat: { emissive: new Color(0.5, 0.5, 0.5) },
        cast: false,
      });
      K.slab(
        MID,
        [
          [-11, 9],
          [-6.6, 9],
          [-6.9, 5.2],
          [-6.3, 3.4],
          [-7.0, 2.3],
          [-11, 2.6],
        ],
        1.4,
        -1.2,
        [],
        { bevel: 0.25 },
      );
      K.slab(
        MID,
        [
          [-11, -6],
          [-6.2, -6],
          [-6.4, -2],
          [-6.9, 0.04],
          [-11, 0.1],
        ],
        1.4,
        -1.2,
        [],
        { bevel: 0.25 },
      );
      K.lump(0.22, -8.9, 1.15, -0.5, [2.3, 2.1, 1.1], 4, 0.06);
      K.eye(-7.25, 1.15, 0.25, 0.98, [0.9, -0.12, 0.62], 0.36);
    },
  },
  /** 3. Weight: a dish, a rope over two wheels, a step that rises. Spikes below, a pipe to plug. */
  rope: {
    act: 'effort',
    cam: [[3.9, 2.4, 20.5], [3.9, 2.0, 0], 28],
    fog: [22, 80, 0.5],
    build(K) {
      K.slab(
        WALK,
        [
          [-10, 0],
          [-3.4, 0.02],
          [-2.2, -0.02],
          [-1.75, -0.8],
          [-2.1, -6],
          [-10, -6],
        ],
        1.6,
        -2.4,
      );
      K.slab(
        WALK,
        [
          [8.1, 2.6],
          [9.0, 2.75],
          [16, 2.75],
          [16, -6],
          [8.6, -6],
          [8.2, -0.5],
        ],
        1.6,
        -2.4,
      );
      K.slab(
        0.24,
        [
          [-3, -2.6],
          [10, -2.6],
          [10, -7],
          [-3, -7],
        ],
        1.4,
        -2.4,
        [],
        { sharp: true },
      );
      K.spikes(-1.7, 8.1, -2.6, 0, 19, 1.0);
      // two leaning trunks or horns carry the wheels
      K.tube(
        MID,
        [
          [-3.6, -0.5, -1.6],
          [-3.3, 3.2, -1.5],
          [-1.9, 5.6, -1.3],
          [0.9, 6.3, -1.1],
        ],
        0.46,
        { n: 60 },
      );
      K.tube(
        MID,
        [
          [9.6, 2.2, -1.7],
          [9.9, 4.6, -1.5],
          [8.4, 6.3, -1.3],
          [5.0, 6.5, -1.1],
        ],
        0.42,
        { n: 60 },
      );
      K.lump(MID, 1.0, 6.3, -1.1, 0.55, 3);
      K.lump(MID, 4.9, 6.5, -1.1, 0.5, 4);
      K.wheel(0.6, 5.5, 0, 0.62);
      K.wheel(5.5, 5.65, 0, 0.62);
      K.rope(
        [
          [0, 1.35, 0],
          [0, 5.3, 0],
          [0.25, 5.98, 0],
          [0.7, 6.14, 0],
          [3, 6.1, 0],
          [5.4, 6.29, 0],
          [5.95, 6.1, 0],
          [6.13, 5.5, 0],
          [6.13, 3.4, 0],
        ],
        0.09,
      );
      const dish = (x, y, r) => {
        K.add(new CylinderGeometry(r, r * 0.72, 0.26, 44), WALK, x, y, 0);
        K.add(new TorusGeometry(r * 0.98, 0.07, 10, 44), MID, x, y + 0.13, 0, { r: [Math.PI / 2, 0, 0] });
      };
      dish(0, -0.14, 1.3);
      dish(6.13, 1.75, 1.15);
      for (const a of [0.5, 2.6, 4.7]) {
        K.rope(
          [
            [0, 2.55, 0],
            [1.26 * Math.cos(a), 0.0, 1.26 * Math.sin(a)],
          ],
          0.05,
        );
        K.rope(
          [
            [6.13, 3.5, 0],
            [6.13 + 1.1 * Math.cos(a), 1.88, 1.1 * Math.sin(a)],
          ],
          0.05,
        );
      }
      // a pipe that drips, and the piece of him that stops it
      K.tube(
        0.42,
        [
          [12.8, 5.6, -0.6],
          [11.6, 5.6, -0.5],
          [11.0, 5.4, -0.2],
          [10.8, 4.9, 0],
        ],
        0.52,
        { n: 40 },
      );
      K.add(new TorusGeometry(0.55, 0.13, 12, 32), MID, 10.78, 4.78, 0, { r: [Math.PI / 2, 0, 0] });
      K.lump(LIME, 10.78, 4.55, 0, [0.52, 0.42, 0.52], 8);
      K.lump(LIME, 6.13, 2.1, 0.1, [0.42, 0.28, 0.4], 3);
      K.slab(
        DARK,
        [
          [-14, 9],
          [-9, 5],
          [-6, 2],
          [-4, 5.5],
          [0, 3.6],
          [4, 5],
          [7, 3.2],
          [12, 6.6],
          [18, 5],
          [20, -9],
          [-14, -9],
        ],
        -6,
        -8,
      );
      K.slab(
        0.3,
        [
          [-20, 9],
          [-12, 7],
          [-5, 9.6],
          [2, 7.4],
          [10, 9.4],
          [24, 7],
          [24, -9],
          [-20, -9],
        ],
        -16,
        -18,
      );
      for (const [x, y, z, h, s] of [
        [-4.6, 0, -1.4, 1.6, 2],
        [9.4, 2.75, -1.4, 1.1, 4],
        [-2.6, 0, 0.9, 0.6, 6],
      ])
        K.plant(x, y, z, h, MID, s);
      K.lump(0.05, -5.0, -1.4, 6, [2, 1.5, 1], 7);
    },
  },
  /** 4. The climb: from the foot, looking up. A road winds round a sleeping giant, and somebody waits at the top. */
  climb: {
    act: 'wonder',
    cam: [[-1.3, 0.62, 6.6], [2.2, 5.25, -8], 47],
    fog: [20, 110, 0.66],
    build(K) {
      K.slab(
        WALK,
        [
          [-16, -0.0],
          [2.6, 0.02],
          [4.5, 0.1],
          [22, 0.0],
          [22, -4],
          [-16, -4],
        ],
        9,
        -22,
        [],
        { bevel: 0.2 },
      );
      tower(K, 4.6, -0.3, -13, 1.28, MID);
      const top = [4.75, 14.6, -13];
      // the road he will take, a rope ladder, planks, a hollow to go in at
      K.slab(
        WALK,
        [
          [0.9, 0.02],
          [2.0, 0.55],
          [3.2, 0.62],
          [3.4, -0.2],
          [0.8, -0.2],
        ],
        -2.4,
        -5.6,
      );
      K.rope(
        [
          [1.5, 6.3, -9.1],
          [1.35, 3.6, -8.3],
          [1.3, 0.9, -7.6],
        ],
        0.07,
      );
      K.rope(
        [
          [2.2, 6.3, -9.0],
          [2.05, 3.6, -8.2],
          [2.0, 0.9, -7.5],
        ],
        0.07,
      );
      for (let i = 0; i < 9; i++)
        K.add(new CylinderGeometry(0.05, 0.05, 0.75, 8), WALK, 1.68 + 0.02 * i, 1.2 + i * 0.55, -7.65 - i * 0.165, {
          r: [0, 0, Math.PI / 2],
        });
      K.lump(0.03, 6.5, 1.7, -8.3, [0.85, 1.05, 0.5], 3, 0.06, { cast: false });
      K.tube(
        FAR,
        Array.from({ length: 24 }, (_, i) => {
          const a = (i / 23) * Math.PI * 2;
          return [6.5 + Math.cos(a) * 0.95, 1.7 + Math.sin(a) * 1.15, -7.98 - 0.12 * Math.cos(a)];
        }),
        0.2,
        { n: 60 },
      );
      // the one at the top: thin, hunched, long arms
      K.tube(
        0.05,
        [
          [top[0] - 0.9, top[1] + 0.1, -13],
          [top[0] - 0.7, top[1] + 1.2, -12.9],
          [top[0], top[1] + 1.9, -12.8],
        ],
        0.32,
        { n: 20 },
      );
      K.lump(0.05, top[0] + 0.35, top[1] + 2.0, -12.7, [0.62, 0.5, 0.5], 2);
      K.add(new ConeGeometry(0.17, 0.9, 10), 0.05, top[0] + 1.05, top[1] + 1.8, -12.7, { r: [0, 0, -1.75] });
      for (const k of [-1, 1]) {
        K.add(new ConeGeometry(0.16, 0.9, 10), 0.05, top[0] + 0.2 + k * 0.4, top[1] + 2.6, -12.8, {
          r: [0, 0, -k * 0.9],
        });
        K.tube(
          0.05,
          [
            [top[0] - 0.3, top[1] + 1.6, -12.6],
            [top[0] + k * 1.5 - 0.2, top[1] + 1.5, -12.3],
            [top[0] + k * 1.9 - 0.1, top[1] + 0.2, -12.1],
          ],
          0.12,
          { n: 20 },
        );
      }
      for (const [x, y, z, h, s] of [
        [-4.6, 0, -3.5, 2.6, 2],
        [-6.4, 0, -7, 3.6, 5],
        [9.5, 0, -8, 3, 4],
        [3.6, 0.1, -1.6, 0.9, 3],
        [-2.8, 0, -9, 2, 7],
      ])
        K.plant(x, y, z, h, MID, s);
      K.lump(0.05, 3.6, -0.5, 4.2, [1.5, 0.95, 0.8], 5);
      K.plant(-3.9, -0.3, 4.4, 1.3, 0.05, 6);
      K.slab(
        0.36,
        [
          [-60, 0],
          [-44, 9],
          [-26, 3],
          [-8, 8],
          [10, 3],
          [30, 9],
          [60, 2],
          [60, -6],
          [-60, -6],
        ],
        -58,
        -62,
      );
      K.lump(0.45, -18, 16, -60, [7, 1.6, 2], 3);
      K.lump(0.45, 24, 24, -62, [9, 2, 2], 6);
    },
  },
  /** 5. The end of the level: out of the rock onto a shore at night. A raft for him and his mass, a slope up, and a cup of stone just its size. */
  shore: {
    act: 'run',
    cam: [[4.7, 3.0, 21], [4.7, 2.62, 0], 27],
    fog: [26, 110, 0.5],
    build(K) {
      // the shelf he comes out on, the mouth of the tunnel behind him
      K.slab(
        WALK,
        [
          [-14, 0],
          [-5, 0.03],
          [1.0, 0.0],
          [2.0, -0.12],
          [2.35, -0.6],
          [2.1, -5],
          [-14, -5],
        ],
        1.8,
        -2.6,
      );
      K.slab(
        MID,
        [
          [-14, 7.6],
          [-6.5, 6.6],
          [-3.6, 5.2],
          [-2.35, 3.2],
          [-2.5, 1.3],
          [-2.9, 0.15],
          [-3.55, 0.1],
          [-3.4, 1.4],
          [-4.0, 2.5],
          [-5.2, 2.7],
          [-14, 2.7],
        ],
        1.5,
        -3.4,
        [],
        { bevel: 0.35 },
      );
      K.add(new BoxGeometry(9, 4, 0.3), 0.04, -8.2, 1.4, -3.3);
      // his mass, in his own clay, spots and all
      const mass = (x, y, z, r) => {
        K.lump(LIME, x, y, z, [r, r * 0.9, r], 6, 0.1);
        for (const [a, b, q] of [
          [0.3, 0.5, 0.3],
          [-0.7, 0.1, 0.26],
          [0.9, -0.3, 0.24],
          [0.05, -0.5, 0.2],
          [-0.3, 0.95, 0.24],
        ])
          K.lump(
            '#7d3fa6',
            x + Math.sin(a) * Math.cos(b) * r * 0.86,
            y + Math.sin(b) * r * 0.78,
            z + Math.cos(a) * Math.cos(b) * r * 0.86,
            r * q,
            3,
            0.08,
          );
      };
      mass(1.12, 0.62, 0, 0.72);
      // water, and foam where it meets the rock
      K.add(new BoxGeometry(150, 0.1, 90), 0.2, 0, -1.05, -38, { cast: false });
      K.add(new BoxGeometry(60, 0.1, 9), 0.17, 4, -1.08, 5, { cast: false });
      for (let i = 0; i < 26; i++) {
        const x = -5 + i * 0.75,
          k = Math.sin(i * 7.7);
        if (x < 2.4 || x > 6.6) K.lump(0.7, x, -1.0, 2.05 + 0.25 * k, [0.42 + 0.15 * k, 0.1, 0.22], i);
      }
      for (const [x, z, w] of [
        [-9, -14, 8],
        [8, -18, 10],
        [-2, -26, 12],
        [16, -12, 6],
      ])
        K.lump(0.42, x, -1.0, z, [w, 0.12, 0.3], 2);
      // the raft: bound bundles, a rope over it to pull it across by
      for (let i = 0; i < 7; i++)
        K.tube(
          MID,
          [
            [2.72 + i * 0.5, -0.62, 1.35],
            [2.72 + i * 0.5, -0.56, 0],
            [2.72 + i * 0.5, -0.62, -1.5],
          ],
          0.27,
          { n: 20 },
        );
      for (const z of [0.85, -1.0])
        K.rope(
          [
            [2.4, -0.3, z],
            [3.6, -0.26, z],
            [5.0, -0.26, z],
            [6.0, -0.3, z],
          ],
          0.07,
        );
      K.add(new BoxGeometry(3.5, 0.08, 2.7), WALK, 4.22, -0.32, -0.05);
      for (const [x, y] of [
        [2.0, 0],
        [6.75, 0.05],
      ])
        K.add(new CylinderGeometry(0.14, 0.19, 2.1, 12), MID, x, y + 0.75, -1.35, { r: [0, 0, x < 4 ? -0.1 : 0.12] });
      K.rope(
        [
          [2.08, 1.6, -1.35],
          [3.2, 1.2, -1.35],
          [4.4, 1.06, -1.35],
          [5.6, 1.18, -1.35],
          [6.65, 1.65, -1.35],
        ],
        0.06,
      );
      // the far bank: a long slope for the mass, the cup at its top, and a bouncy jelly to the high way
      K.slab(
        WALK,
        [
          [6.5, -0.32],
          [7.2, -0.12],
          [8.4, 0.12],
          [9.8, 0.72],
          [10.7, 1.12],
          [12.9, 1.18],
          [22, 1.3],
          [22, -5],
          [6.8, -5],
          [6.3, -1.2],
        ],
        1.8,
        -2.6,
      );
      K.add(new CylinderGeometry(1.16, 0.62, 0.95, 48, 1, true), MID, 11.75, 1.62, 0, { mat: { side: 2 } });
      K.add(new TorusGeometry(1.16, 0.13, 14, 48), WALK, 11.75, 2.1, 0, { r: [Math.PI / 2, 0, 0] });
      K.add(new CylinderGeometry(1.08, 1.0, 0.1, 40), 0.85, 11.75, 1.96, 0, {
        mat: { emissive: new Color(0.6, 0.6, 0.6) },
      });
      K.slab(
        WALK,
        [
          [9.6, 0.6],
          [10.5, 1.96],
          [10.62, 1.96],
          [10.75, 1.0],
        ],
        0.8,
        -0.8,
        [],
        { bevel: 0.05 },
      );
      for (const [a, h] of [
        [0.6, 5.2],
        [2.35, 5.9],
        [4.4, 4.6],
      ]) {
        const x = 11.75 + 1.55 * Math.cos(a),
          z = -1.4 - Math.abs(Math.sin(a));
        K.tube(
          MID,
          [
            [x, 0.9, z],
            [x + 0.25 * Math.cos(a), h * 0.6, z],
            [11.75 + 0.8 * Math.cos(a), h, z + 0.5],
          ],
          0.2,
          { n: 40 },
        );
        K.lump(0.8, 11.75 + 0.8 * Math.cos(a), h + 0.1, z + 0.5, 0.42, 3, 0.05);
      }
      K.add(new CylinderGeometry(0.2, 0.32, 0.8, 20), MID, 8.05, 0.2, -1.1);
      K.add(new SphereGeometry(0.85, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), 0.75, 8.05, 0.52, -1.1, {
        s: [1, 0.72, 1],
      });
      K.slab(
        WALK,
        [
          [4.6, 4.1],
          [7.0, 4.15],
          [6.95, 3.75],
          [5.8, 3.35],
          [4.7, 3.7],
        ],
        0.9,
        -1.3,
      );
      for (const x of [5.1, 6.5])
        K.rope(
          [
            [x, 3.95, -0.9],
            [x + 0.1, 11, -1.5],
          ],
          0.055,
        );
      // plants, a wading giant, the moon, the long line of the land
      for (const [x, y, z, h, s] of [
        [-1.8, 0, -1.9, 1.5, 2],
        [9.9, 0.7, -2.1, 1.2, 4],
        [5.0, 4.1, -0.7, 0.7, 5],
        [13.4, 1.2, -1.2, 1.6, 6],
      ])
        K.plant(x, y, z, h, 0.72, s);
      K.plant(-2.4, -1.4, 6.2, 2.2, 0.06, 2);
      K.lump(0.05, 12.4, -1.7, 6, [2.2, 1.3, 1], 5);
      K.plant(11.4, -0.8, 6.4, 1.5, 0.06, 4);
      K.lump(0.34, -3.2, 2.6, -24, [5.0, 4.1, 3.6], 5, 0.09);
      K.lump(0.34, 1.7, 5.6, -23, [2.2, 1.9, 2], 8, 0.09);
      K.eye(3.0, 6.2, -21.4, 0.55, [0.55, -0.45, 0.8], 0.42);
      K.tube(
        0.34,
        [
          [0.4, 3.4, -21.6],
          [0.9, 1.2, -21.3],
          [0.8, -1.4, -21.3],
        ],
        0.95,
        { n: 30 },
      );
      K.add(new CylinderGeometry(3.4, 3.4, 0.1, 64), 1, 17, 17, -66, {
        r: [Math.PI / 2, 0, 0],
        cast: false,
        mat: { emissive: new Color(0.6, 0.6, 0.6), fog: false },
      });
      K.slab(
        0.3,
        [
          [-60, 1],
          [-40, 5],
          [-24, 2],
          [-6, 3.5],
          [8, 0.8],
          [22, 2.6],
          [40, 6.5],
          [64, 3],
          [64, -4],
          [-60, -4],
        ],
        -52,
        -55,
      );
    },
  },
};
/** Put a scene round him. `at`: where his feet are. Returns the camera; draw(renderer) makes the picture. */
export function stand(name, scene, hero, at) {
  const S = SCENES[name],
    root = new Group(),
    K = kit(root);
  root.position.copy(at);
  S.build(K);
  scene.traverse((o) => {
    if (o.isLight) o.visible = false;
  });
  for (const c of scene.children) if (c !== hero) c.visible = false;
  scene.add(root);
  const sky = S.fog[2];
  scene.background = new Color(sky, sky, sky);
  scene.environment = null;
  scene.fog = new Fog(scene.background, S.fog[0], S.fog[1]);
  const inn = S.light === 'in',
    sun = new DirectionalLight(0xffffff, inn ? 2.6 : 3.1);
  sun.position.copy(at).add(inn ? v(-16, 7, 13) : v(-9, 15, 13));
  sun.target.position.copy(at).add(v(2.5, 2, 0));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const q = sun.shadow.camera;
  q.left = -18;
  q.right = 18;
  q.top = 18;
  q.bottom = -14;
  q.near = 1;
  q.far = 80;
  q.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target, new HemisphereLight(0xffffff, 0x6a6a6a, inn ? 0.75 : 1.15));
  const [p, t, fov] = S.cam,
    cam = new PerspectiveCamera(fov, 16 / 9, 0.1, 400);
  cam.position.copy(at).add(v(...p));
  cam.lookAt(at.clone().add(v(...t)));
  cam.updateMatrixWorld();
  cam.layers.enableAll();
  return cam;
}
