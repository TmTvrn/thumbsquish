/** Thick stalks lashed together, afloat; the two posts and the wet rope between them; the ropes of the hanging ledge; the drops on all of it. */
// @ts-nocheck
import { CatmullRomCurve3, Group, Mesh, Vector3 } from 'three/webgpu';
import { damp } from '../../../core/math';
import { biggestChunk } from '../../level/cup';
import { dice, join, boulder, rope, strand } from '../../sculpt';
import { rgb, wet } from './kit';
import { drops } from './water';
import { grounded } from '../../materials/contact';
const TOP = -0.28;
/** Twine wound round something round: a few loose turns. */
const coil = (x, y, z, r, axis, turns, r0, seed) => {
  const d = dice(seed),
    P = [];
  for (let i = 0; i <= turns * 9; i++) {
    const a = (i / 9) * Math.PI * 2,
      s = (i / (turns * 9) - 0.5) * turns * r0 * 2.1 + (d() - 0.5) * 0.012,
      q = r + r0 * 0.7 + (d() - 0.5) * 0.012;
    P.push(
      axis === 'x'
        ? [x + s, y + Math.cos(a) * q, z + Math.sin(a) * q]
        : [x + Math.cos(a) * q, y + s, z + Math.sin(a) * q],
    );
  }
  return strand(P, r0, { sides: 6, step: 0.045 });
};
export function raft() {
  const root = new Group(),
    float = new Group(),
    d = dice(12),
    wood = [],
    still = [],
    twine = [],
    ropes = [],
    wet1 = [],
    wet2 = [];
  const rows = [];
  for (let z = 1.27, i = 0; z > -1.35; i++) {
    const r = 0.1 + 0.03 * d();
    rows.push([z - r, r]);
    z -= r * 2 + 0.17 + 0.06 * d();
  }
  for (const [z, r] of rows) {
    const y = TOP - r - 0.022 * d(),
      a = 2.3 + 0.26 * d(),
      b = 5.94 + 0.26 * d(),
      bow = 0.012 * (d() - 0.5);
    wood.push(
      strand(
        [
          [a, y - 0.01, z + 0.02 * (d() - 0.5)],
          [3.4, y + bow, z],
          [5.0, y - bow, z + 0.012],
          [b, y - 0.01, z + 0.02 * (d() - 0.5)],
        ],
        (t) => r * (1 - 0.03 * Math.sin(t * 9 + z * 5)),
        { sides: 16, step: 0.07, bark: 0.11, seed: 3 + z * 7 },
      ),
    );
  }
  for (let z = 1.0; z > -1.2; z -= 0.42)
    wood.push(
      strand(
        [
          [2.5 + 0.1 * d(), -0.61, z],
          [4.2, -0.6 + 0.02 * d(), z],
          [5.9 + 0.1 * d(), -0.61, z + 0.03],
        ],
        0.115,
        { sides: 12, step: 0.12, bark: 0.1, seed: 8 + z },
      ),
    );
  // lashings: two belts that go over every stalk, near the ends; the rest are only knots round the front one, at odd places, with loose ends
  const first = rows[0],
    front = first[0] + first[1];
  for (const x0 of [2.86, 5.52])
    for (const k of [-1, 0, 1]) {
      const x = x0 + k * 0.05 + 0.02 * d(),
        P = [
          [x, -0.72, first[0] - 0.1],
          [x + 0.01, -0.62, front + 0.03],
          [x, -0.5, front + 0.03],
          [x, TOP - first[1], front + 0.022],
        ];
      for (const [z, r] of rows)
        P.push([x + 0.03 * (d() - 0.5), TOP + 0.008, z], [x + 0.03 * (d() - 0.5), TOP - r * 1.3, z - r - 0.05]);
      twine.push(strand(P, 0.02, { sides: 6, step: 0.05 }));
    }
  for (const x0 of [2.62, 2.9, 3.34, 3.62, 4.3, 4.92, 5.16, 5.5, 5.82]) {
    twine.push(
      coil(x0, TOP - first[1], first[0], first[1], 'x', 1 + Math.floor(d() * 2.6), 0.021, x0 * 9),
      coil(x0 + 0.05, TOP - first[1] + 0.02, first[0], first[1] + 0.02, 'x', 1, 0.024, x0 * 5),
    );
    const e = 0.06 + 0.16 * d(),
      s = d() > 0.5 ? 1 : -1;
    twine.push(
      strand(
        [
          [x0, TOP - 0.1, front + 0.03],
          [x0 + 0.05 * s, TOP - 0.2, front + 0.075],
          [x0 + 0.02 * s, TOP - 0.27, front + 0.06],
          [x0 + (0.03 + 0.05 * d()) * s, TOP - 0.29 - e, front + 0.03],
        ],
        0.018,
        { sides: 5, step: 0.04 },
      ),
    );
  }
  for (let i = 0; i < 40; i++) {
    const up = d() > 0.6;
    wet1.push({
      p: [2.5 + 3.5 * d(), up ? TOP - first[1] * 2 - 0.012 : -0.735, up ? first[0] + 0.02 : 1.02],
      r: 0.016 + 0.02 * d(),
    });
  }
  // posts, driven in askew, and the rope he pulls it across by
  const posts = [
    [1.93, 2.1, 1.86],
    [6.86, 6.64, 1.86],
  ];
  for (const [a, b, top] of posts) {
    const lean = (y) => a + ((b - a) * (y + 0.3)) / 2.2;
    still.push(
      strand(
        [0, 0.25, 0.5, 0.75, 1].map((q) => {
          const y = -0.5 + q * (top + 0.45);
          return [lean(y) + 0.035 * Math.sin(q * 3.14), y, -1.35];
        }),
        (t) => 0.185 - 0.03 * t + 0.012 * Math.sin(t * 13 + a),
        { sides: 20, step: 0.07, bark: 0.06, seed: a },
      ),
    );
    ropes.push(
      coil(lean(1.56), 1.56, -1.35, 0.165, 'y', 2.4, 0.034, a * 7),
      strand(
        [
          [lean(1.56) + 0.1, 1.52, -1.2],
          [lean(1.56) + 0.13, 1.4, -1.14],
          [lean(1.56) + 0.1, 1.24, -1.15],
        ],
        0.026,
        { sides: 6, step: 0.05 },
      ),
    );
  }
  const sag = [
    [2.22, 1.56, -1.24],
    [3.1, 1.2, -1.3],
    [3.8, 1.06, -1.32],
    [4.4, 1.02, -1.33],
    [5.0, 1.07, -1.32],
    [5.7, 1.22, -1.3],
    [6.55, 1.58, -1.24],
  ];
  ropes.push(rope(sag, 0.066, {}));
  {
    const c = new CatmullRomCurve3(
      sag.map((q) => new Vector3(...q)),
      false,
      'centripetal',
    );
    for (let i = 0; i < 19; i++) {
      const q = c.getPoint((i + 0.2 + 0.6 * d()) / 19);
      wet2.push({ p: [q.x, q.y - 0.072, q.z + 0.02], r: 0.018 + 0.017 * d() });
    }
  }
  for (const x of [5.1, 6.5]) {
    ropes.push(
      rope(
        [
          [x, 3.9, -0.62],
          [x + 0.015, 6, -0.8],
          [x + 0.06, 9.5, -1.1],
          [x + 0.1, 15, -1.5],
        ],
        0.066,
      ),
    );
    for (let i = 0; i < 6; i++) wet2.push({ p: [x + 0.05, 4.4 + 4 * d(), -0.62], r: 0.016 + 0.012 * d() });
  }
  for (let i = 0; i < 17; i++) {
    const a = -0.1 - 2.95 * ((i + d()) / 17),
      y = 4.1 + 0.84 * Math.sin(a);
    if (y < 3.95) wet2.push({ p: [5.8 + 1.24 * Math.cos(a), y - 0.03, 0.72 - 0.25 * d()], r: 0.02 + 0.024 * d() });
  }
  const tw = wet({ layer: 'rope', tint: '#96795f', by: 'uv', size: 0.55, wet: 0.62, bump: 0.5, warm: 1.2 }),
    wo = wet({
      layer: 'wood',
      tint: '#735640',
      logs: true,
      by: 'uv',
      size: 1.1,
      wet: 0.66,
      bump: 0.28,
      warm: 0.4,
      dull: 0.2,
    });
  grounded(wo);
  grounded(tw);
  const mk = (g, m, to) => {
    const q = new Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    to.add(q);
    return q;
  };
  mk(join(wood), wo, float).castShadow = false; // over black water: nothing shows what the logs would throw
  mk(join(twine), tw, float).castShadow = false; // thin cords: their shadows do not show
  mk(join(still), wo, root);
  mk(join(ropes), tw, root).castShadow = false;
  float.add(drops(wet1));
  root.add(drops(wet2));
  const hinge = new Group();
  hinge.position.set(4.26, TOP, 0);
  float.position.set(-4.26, -TOP, 0);
  hinge.add(float);
  root.add(hinge);
  let tilt = 0,
    dip = 0;
  return {
    root,
    update(w, f) {
      const h = w.hero,
        m = biggestChunk(w, 'shore');
      let to = 0;
      if (h.on === 'raft') to -= (h.u - 4.26) * 0.0008 * h.size;
      if (m?.on === 'raft') to -= (m.x - 4.26) * 0.0008 * m.n;
      tilt = damp(tilt, Math.max(-0.014, Math.min(0.014, to)), 2.4, f.dt);
      dip = Math.sin(f.t * 0.8) * 0.003;
      hinge.rotation.z = tilt + Math.sin(f.t * 0.63) * 0.0022;
      hinge.rotation.x = Math.sin(f.t * 0.51 + 1) * 0.006;
      hinge.position.y = TOP + (w.groups.raft?.dy ?? 0) + dip;
    },
  };
}
