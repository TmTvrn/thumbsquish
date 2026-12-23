/** What he works: the half moon on its ropes (a dish), the knot that holds it, the rope that goes over two wooden wheels, and the stone lid on the cup at the other end of it. What moves, moves with the rules' groups 'hang' and 'lid'. */
// @ts-nocheck
import { BufferAttribute, Group, LatheGeometry, Mesh, TorusGeometry, Vector2 } from 'three/webgpu';
import { boulder, dice, join, rope, strand } from '../../sculpt';
import { grounded } from '../../materials/contact';
import { wet, lampAt, NAMES, LAMPS } from './kit';
import { wetStone } from './stone';
import { drops } from './water';
import { cup } from './level';

/** The wheels' height, the lid's top where it rests, and where the rope is tied to it. */
const H = 7.1,
  LID = 2.26,
  TIE = [cup.u, LID + 0.2, -0.75],
  WHEELS = [
    [6.9, H, -0.9, 0.36],
    [11.3, H, -0.9, 0.45],
  ];

/** A lump of the same stuff as the ropes and the wood: with the uv, in units, that their materials go by (a boulder has none). */
function lump(r, o) {
  const g = boulder(r, o).deleteAttribute('band'),
    p = g.attributes.position,
    U = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) U.set([p.getX(i) + p.getZ(i), p.getY(i)], i * 2);
  return g.setAttribute('uv', new BufferAttribute(U, 2));
}
/** A wooden ring, its grain along it. */
function ring(r, thick) {
  const g = new TorusGeometry(r, thick, 10, 26),
    q = g.attributes.uv;
  for (let i = 0; i < q.count; i++) q.setXY(i, q.getY(i) * 2 * Math.PI * thick, q.getX(i) * 2 * Math.PI * r);
  return g;
}
/** A round slab, pressed by hand, as wide as the cup: its top is where he walks. */
function lidShape() {
  const g = new LatheGeometry(
      [
        [0, -0.2],
        [0.8, -0.2],
        [1.08, -0.18],
        [1.18, -0.11],
        [1.17, -0.05],
        [1.09, -0.01],
        [0.8, 0],
        [0.4, 0],
        [0, 0],
      ].map((p) => new Vector2(...p)),
      56,
    ),
    p = g.attributes.position,
    A = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      r = Math.hypot(x, z),
      a = Math.atan2(z, x),
      k = 1 + 0.03 * Math.sin(a * 3 + 1) * Math.min(1, r) + 0.015 * Math.sin(a * 7);
    p.setXYZ(i, x * k, y + (y > -0.06 ? 0.008 * Math.sin(x * 9) * Math.sin(z * 7) : 0), z * k * 0.94);
    A.set([y < -0.05 ? 0.25 : 0, 1, r > 0.95 && y > -0.08 ? 0.8 : 0], i * 3);
  }
  g.setAttribute('aux', new BufferAttribute(A, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

export function gear(stone, plant) {
  const root = new Group(),
    hung = new Group(),
    lid = new Group(),
    d = dice(31),
    tw = wet({ layer: 'rope', tint: '#96795f', by: 'uv', size: 0.55, wet: 0.62, bump: 0.5, warm: 1.2 }),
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
    }),
    mk = (g, m, to) => {
      const q = new Mesh(g, m);
      q.receiveShadow = true;
      to.add(q);
      return q;
    };
  grounded(tw);
  grounded(wo);
  root.add(hung, lid);
  stone.castShadow = true;
  hung.add(stone, plant);

  // ---- the half moon: one rope up out of sight, one over the wheels
  mk(
    rope(
      [
        [5.1, 3.9, -0.62],
        [5.115, 6, -0.8],
        [5.16, 9.5, -1.1],
        [5.2, 15, -1.5],
      ],
      0.066,
    ),
    tw,
    hung,
  );
  /** A rope that is paid out: it comes down from its wheel and is as long as it has to be. `end`: how high its lower end is at rest. */
  const paid = (pts, end) => {
    const g = new Group(),
      q = mk(
        rope(
          pts.map(([x, y, z]) => [x, y - H, z]),
          0.066,
        ),
        tw,
        g,
      );
    q.castShadow = false;
    g.position.y = H;
    root.add(g);
    return (dy) => (g.scale.y = (H - end - dy) / (H - end));
  };
  const toHang = paid(
      [
        [6.5, 3.9, -0.62],
        [6.515, 5.5, -0.75],
        [6.54, H, -0.9],
      ],
      3.9,
    ),
    toLid = paid([TIE, [cup.u + 0.01, 4.5, -0.82], [cup.u, H, -0.9]], TIE[1]);
  mk(
    rope(
      [
        [6.54, H, -0.9],
        [6.62, H + 0.27, -0.9],
        [6.9, H + 0.41, -0.9],
        [9.1, H + 0.34, -0.9],
        [11.3, H + 0.5, -0.9],
        [11.62, H + 0.34, -0.9],
        [cup.u, H, -0.9],
      ],
      0.066,
    ),
    tw,
    root,
  );
  // the knot in the long stretch: it travels, so that one sees which way the rope went
  const knot = mk(lump([0.17, 0.14, 0.14], { seed: 4, rough: 0.12, detail: 10 }), tw, root);
  // two wheels of wood, hung from the dark above
  const wheels = WHEELS.map(([x, y, z, r], i) => {
    const hold = mk(
      rope(
        [
          [x, y, z - 0.16],
          [x + 0.04, 10, z - 0.4],
          [x + 0.1, 15, z - 0.7],
        ],
        0.05,
      ),
      tw,
      root,
    );
    hold.castShadow = false;
    const t = ring(r, 0.09),
      spokes = [0, 1, 2].map((k) => {
        const a = (k * Math.PI) / 3 + 0.2;
        return strand(
          [
            [-Math.cos(a) * r, -Math.sin(a) * r, 0],
            [Math.cos(a) * r, Math.sin(a) * r, 0],
          ],
          0.055,
          { sides: 8, step: 0.1, bark: 0.1, seed: k + i },
        );
      }),
      w = mk(join([t, lump(0.13, { seed: i + 2, detail: 8 }), ...spokes]), wo, root);
    w.position.set(x, y, z);
    return w;
  });
  // the peg through the knot, under the first wheel: while it is in, the half moon can only nod
  const peg = new Group();
  mk(
    strand(
      [
        [-0.36, -0.05, -0.05],
        [0, 0, 0.05],
        [0.34, 0.07, 0.16],
      ],
      (t) => 0.075 - 0.025 * t,
      { sides: 10, step: 0.06, bark: 0.14, seed: 6 },
    ),
    wo,
    peg,
  );
  mk(lump([0.15, 0.17, 0.15], { seed: 8, rough: 0.14, detail: 10 }), tw, peg);
  const PEG = [6.53, 5.45, -0.72];
  root.add(peg);
  // water stands on it all
  const beads = [],
    onRope = [];
  for (let i = 0; i < 17; i++) {
    const a = -0.1 - 2.95 * ((i + d()) / 17),
      y = 4.1 + 0.84 * Math.sin(a);
    if (y < 3.95) beads.push({ p: [5.8 + 1.24 * Math.cos(a), y - 0.03, 0.72 - 0.25 * d()], r: 0.02 + 0.024 * d() });
  }
  for (let i = 0; i < 6; i++) beads.push({ p: [5.15, 4.4 + 4 * d(), -0.62], r: 0.016 + 0.012 * d() });
  for (let i = 0; i < 9; i++) onRope.push({ p: [6.9 + 4.4 * d(), H + 0.3, -0.88], r: 0.016 + 0.012 * d() });
  hung.add(drops(beads));
  root.add(drops(onRope));

  // ---- the lid
  const slab = mk(lidShape(), wetStone({ tint: '#4a4a4a', size: 1.2, bump: 1.3, lone: true }), lid);
  slab.castShadow = true;
  slab.position.set(cup.u, LID, 0);
  mk(lump([0.2, 0.13, 0.16], { seed: 12, rough: 0.12, detail: 10 }), tw, lid).position.set(TIE[0], LID + 0.08, TIE[2]);

  const lamp = NAMES.indexOf('plantC');
  let fall = 0,
    drop = 0;
  return {
    root,
    update(w, f) {
      const dy = w.groups.hang?.dy ?? 0,
        up = w.groups.lid?.dy ?? 0;
      hung.position.y = dy;
      lid.position.y = up;
      lampAt.array[lamp].y = LAMPS.plantC.y + dy;
      toHang(dy);
      toLid(up);
      knot.position.set(8.5 + up, H + 0.355, -0.9);
      wheels[0].rotation.z = -dy / WHEELS[0][3];
      wheels[1].rotation.z = up / WHEELS[1][3];
      // the peg jumps out when he comes down on the dish out of a big bounce, and drops into the sea
      if (w.flags.peg) {
        fall += f.dt;
        drop = Math.min(9, 6 * fall * fall);
      } else fall = drop = 0;
      peg.visible = drop < 7.5;
      peg.position.set(PEG[0] + 0.5 * Math.min(1, fall), PEG[1] + (w.flags.peg ? 0 : dy * 0.4) - drop, PEG[2]);
      peg.rotation.z = -fall * 4;
    },
  };
}
