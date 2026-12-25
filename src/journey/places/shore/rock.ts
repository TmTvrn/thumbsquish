/** Everything of stone: the shelf, the way out of the rock, the far bank with its slope, the ramp, the cup, the hanging ledge, the cliff that ends it. All solids, all one wet stone. */
// @ts-nocheck
import { BufferAttribute, Group, LatheGeometry, Mesh, Vector2 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { fbm, join, noise } from '../../sculpt';
import { shell, cup } from './level';
import { both, either, heights, hyp, lerp, nets, rgb, sat, step3, LAMPS } from './kit';
import { wetStone } from './stone';
const { attribute, exp, float, smoothstep, uniform, varying, vec2, vec3, positionWorld: P2 } = TSL as any;
const line = (id) => shell.ledges.find((l) => l.id === id).path;
export const SEA = -1.05,
  shelfTop = heights([...line('shelf').slice(0, -1), [2.42, -0.27], [2.6, -0.42]], 0.08),
  bankTop = heights(line('bank'), 0.12);
/** Dents: none where he walks, big slow ones down the sides. */
const press = (x, y, z, down, s) => {
  const side = step3(0.05, 0.6, down);
  return (
    side * (0.13 * noise(x * 0.55 + s, y * 0.7, z * 0.55) + 0.05 * noise(x * 1.7, y * 1.5 + s, z * 1.7)) +
    (0.012 + 0.012 * step3(0.85, 1.4, Math.abs(z))) * noise(x * 1.3 + s, 3, z * 1.6)
  );
};
const growth = (top) => (x, y, z, ny) => {
  const d = top(x) - y;
  return sat(1.15 - Math.abs(d - 0.2) / 0.24) * (z > -1 ? 1 : 0.6) * step3(0.96, 0.6, ny) + 0.25 * step3(0.9, 0.3, d);
};
const shelf = (x, y, z) => {
  const a = (y - shelfTop(x)) * 0.98,
    w = 0.1 * noise(y * 0.9, 1, x * 0.4);
  let d = both(a, z - 1.78 - w - 0.1 * step3(0, 1, -y), 0.26);
  d = both(d, x - 2.44 - 0.12 * noise(z * 0.8, y, 5) + 0.16 * step3(0.4, 1.4, Math.abs(z)), 0.36);
  d = both(d, -2.7 - z - 0.2 * noise(x * 0.6, 2, 7), 0.4);
  return Math.abs(d) > 0.5 ? d : d + press(x, y, z, -a, 3);
};
const bank = (x, y, z) => {
  const a = (y - bankTop(x)) * 0.93;
  let d = both(a, z - 1.78 - 0.1 * noise(x * 0.5, y * 0.8, 9) - 0.08 * step3(0, 1, bankTop(x) - y), 0.26);
  d = both(d, 6.04 - x - 0.12 * noise(z * 0.8, y, 8) + 0.18 * step3(0.4, 1.5, Math.abs(z)), 0.4);
  d = both(d, -2.8 - z - 0.2 * noise(x * 0.5, 4, 3), 0.4);
  return Math.abs(d) > 0.5 ? d : d + press(x, y, z, -a, 11);
};
/** The wedge he pushes it up, with its clean flat back. */
const rampTop = heights([[8.8, 0.0], ...line('ramp')], 0.04),
  ramp = (x, y, z) => {
    const a = (y - rampTop(x)) * 0.66;
    let d = both(a, Math.abs(z + 0.02) - 0.8 - 0.1 * step3(0, 1, rampTop(x) - y), 0.13);
    d = both(d, (x - 10.68 - 0.16 * (2 - y)) * 0.98, 0.12);
    return Math.abs(d) > 0.4 ? d : d + 0.035 * noise(x * 1.6, y * 1.6, z * 1.6) * step3(0.03, 0.3, -a);
  };
/** A half moon on two ropes. */
const hang = (x, y, z) => {
  const u = (x - 5.8) / 1.24,
    top = y - 4.115 - 0.02 * (x - 5.8),
    v = Math.min(0, y - 4.1) / 0.84,
    belly = (hyp(u, v) - 1) * 0.8;
  let d = both(top, belly, 0.07);
  d = both(d, z - 0.86 - 0.12 * v, 0.1);
  d = both(d, -1.25 - z, 0.12);
  return d + 0.028 * noise(x * 2.1, y * 2.1, z * 2.1) * step3(0.02, 0.25, -top);
};
/** The way out of the rock: a huge bent hood, cut open toward us. Its front stands just behind his path; deep in it something is warm. */
const outer = (x, y) => {
    const u = (x + 8.6) / 5.35,
      v = (y - 1.2) / 5.55;
    return (hyp(u, v > 0 ? v : v * 0.42) - 1) * 4.6;
  },
  inner = (x, y) => {
    const u = (x + 6.9) / 2.95,
      v = (y - 0.1) / 2.9;
    return (hyp(u, v > 0 ? v : v * 0.5) ** 1.0 - 1) * 2.2;
  };
const hood = (x, y, z) => {
  const back = step3(-0.75, -2.1, z),
    o = outer(x - 1.05 * back + 0.35 * step3(0.9, 0, y), y - 0.25 * back),
    front = z + 0.82 + 0.05 * noise(x * 0.8, y * 0.8, 1),
    i = inner(x, y);
  let d = both(o, front, 0.24); // the shell of it
  const lip = Math.abs(o + 0.62);
  d += 0.11 * Math.exp(-((lip / 0.12) ** 2)) * step3(-1.25, -0.9, z); // a groove runs round its face, as if it had been turned
  d = both(d, -4.6 - z, 0.8);
  d = both(d, -Math.max(i, -3.9 - z - 0.35 * noise(x, y, 2)), 0.2); // hollow
  const lip2 = hyp((i - 0.2) * 1.15, z + 1.02) - 0.25;
  d = either(d, lip2, 0.1); // a thick round lip, turned smooth, all the way round the mouth
  const plug = both(hyp((x + 8.7 - 0.25 * noise(y * 0.7, z, 4)) / 1, (z + 0.6) * 0.62) - 1.62, y - 9, 0.4);
  d = either(d, plug, 0.7); // where the hollow turns away into the dark
  return Math.abs(d) > 0.5
    ? d
    : d + 0.09 * noise(x * 0.6, y * 0.6, z * 0.6 + 4) + 0.03 * noise(x * 1.9, y * 1.9, z * 1.9);
};
const hoodGrow = (x, y, z) => {
  const o = outer(x, y);
  return (
    sat(1.1 - Math.abs(o + 0.2) / 0.3) * step3(-2.0, -1.1, z) * step3(0.3, 1.6, y) +
    0.5 * step3(1.2, 0.1, y) * step3(-0.6, -1.6, z)
  );
};
/** What closes the shore at its far end: the same kind of stone, leaning in. */
const cliff = (x, y, z) => {
  const lean = 0.12 * (y - 2) + 0.35 * noise(y * 0.45, z * 0.4, 6);
  let d = (hyp((x - 20.2 + lean) / 4.4, (y + 0.5) / 9.5, (z + 1.6) / 3.6) - 1) * 3.3;
  if (Math.abs(d) <= 0.6) d += 0.16 * noise(x * 0.55, y * 0.45, z * 0.55) + 0.05 * noise(x * 1.6, y * 1.2, z * 1.6);
  // a hole goes into it at the height of his path, open to us as the first one is, with a thick lip
  const h = hole(x, y, z);
  return either(both(d, -h, 0.2), hyp(h - 0.16, d + 0.05) - 0.2, 0.1);
};
/** (negative: inside) */
const hole = (x, y, z) => (hyp((x - 17) / 1.3, (y - 1.85) / 1.45, (z - 0.3) / 2.4) - 1) * 1.3;
/** Stones close to us, out of focus, at the picture's lower edge; and a few low ones in the water. */
const stones = [
  [-3.3, -1.55, 6.4, 1.9, 0.95, 0.9],
  [-5.8, -1.5, 5.6, 1.3, 1.0, 0.9],
  [11.2, -1.75, 6.5, 2.0, 0.95, 0.9],
  [13.6, -1.4, 6.0, 1.3, 1.1, 0.9],
  [3.0, -1.25, -4.6, 0.8, 0.42, 0.6],
  [6.0, -1.3, -6.6, 1.5, 0.6, 0.8],
  [15.5, -1.5, 5.4, 1.6, 1.1, 1],
];
const stone =
  ([a, b, c, r, s, t]) =>
  (x, y, z) => {
    const d = (hyp((x - a) / r, (y - b) / s, (z - c) / t) - 1) * Math.min(r, s, t);
    return Math.abs(d) > 0.5 ? d : d + 0.12 * noise(x * 1.1, y * 1.1, z * 1.1 + a);
  };

/** The cup, turned like a bowl, pressed by hand. in: 1 on its inside. */
function cupShape() {
  const y0 = 1.12,
    P = [
      [0.0, 0.0],
      [0.5, 0.0],
      [0.64, 0.02],
      [0.68, 0.1],
      [0.82, 0.42],
      [0.99, 0.74],
      [1.1, 0.86],
      [1.18, 0.92],
      [1.2, 0.98],
      [1.14, 1.03],
      [1.05, 1.035],
      [0.99, 1.0],
      [0.95, 0.93],
      [0.83, 0.65],
      [0.7, 0.42],
      [0.55, 0.33],
      [0.3, 0.3],
      [0.0, 0.3],
    ],
    g = new LatheGeometry(smoothLine(P), 56),
    p = g.attributes.position,
    n = p.count,
    A = new Float32Array(n * 3),
    rows = p.count / 57;
  for (let i = 0; i < n; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      r = hyp(x, z),
      k = (i % rows) / (rows - 1),
      inn = step3(0.53, 0.62, k),
      a = Math.atan2(z, x),
      w =
        1 +
        0.022 * noise(Math.cos(a) * 1.4, Math.sin(a) * 1.4, y) +
        0.014 * noise(Math.cos(a) * 4, Math.sin(a) * 4, y * 4);
    p.setXYZ(
      i,
      x * w + cup.u,
      y + y0 + 0.018 * noise(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 7) * step3(0.5, 1, y),
      z * w,
    );
    A.set(
      [
        0.35 * step3(0.6, 0.0, y) * (1 - inn),
        inn ? 0.75 + 0.25 * step3(0.3, 1, y) : 0.45 + 0.55 * step3(0, 0.5, y),
        step3(0.94, 1.02, y) * 0.9 + inn * 10,
      ],
      i * 3,
    );
  }
  g.setAttribute('aux', new BufferAttribute(A, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
const smoothLine = (P) => {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[i],
      c = P[i + 1],
      d = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < 3; k++) {
      const t = k / 3,
        f = (q) =>
          0.5 *
          (2 * b[q] +
            (c[q] - a[q]) * t +
            (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
            (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
      out.push(new Vector2(Math.max(0, f(0)), f(1)));
    }
  }
  out.push(new Vector2(...P[P.length - 1]));
  return out;
};
export const solids = { shelf, bank };
export const cupGlow = uniform(1),
  /** 0: a dark hole. 1: the cup is lit, and it is warm in there. */ holeGlow = uniform(0);

export async function rocks(rest) {
  const root = new Group(),
    none = () => 0,
    add = (g, m) => {
      const q = new Mesh(g, m);
      q.castShadow = q.receiveShadow = true;
      root.add(q);
      return q;
    };
  const piece = async (...solid) => {
    await rest();
    return nets(...solid);
  };
  const G = {
    shelf: await piece(shelf, [-10.5, -1.7, -3.3, 2.9, 0.4, 2.4], 0.14, growth(shelfTop)),
    bank: await piece(bank, [5.6, -1.7, -3.3, 19.5, 1.7, 2.4], 0.14, growth(bankTop)),
    hood: await piece(hood, [-11, -0.3, -5.1, -1.6, 7.6, 1.4], 0.17, hoodGrow),
    ramp: await piece(ramp, [9.2, 0.2, -1.1, 11.0, 2.2, 1.1], 0.085, (x, y) => 0.4 * step3(0.5, 0, y - 0.6)),
    hang: await piece(hang, [4.4, 3.1, -1.5, 7.2, 4.35, 1.1], 0.08, (x, y) => 0.55 * step3(3.9, 3.4, y)),
    cliff: await piece(
      cliff,
      [14.6, 0.6, -5.5, 19.6, 10, 2.6],
      0.22,
      (x, y, z, ny) => 0.4 * step3(0.1, 0.8, ny) + 0.3 * step3(3, 1, y),
    ),
  };
  {
    const p = G.hood.attributes.position,
      A = G.hood.attributes.aux;
    for (let i = 0; i < p.count; i++) {
      const k = step3(0.25, -0.35, inner(p.getX(i), p.getY(i)));
      A.setY(i, A.getY(i) * (1 - k * (1 - Math.exp(Math.min(0, p.getZ(i) + 1.0) * 0.95))));
      if (k > 0.5) A.setX(i, 0);
    }
  } // it gets dark in there
  const loose = [];
  for (const s of stones)
    loose.push(
      await piece(
        stone(s),
        [s[0] - s[3] - 0.3, -1.6, s[2] - s[5] - 0.3, s[0] + s[3] + 0.3, s[1] + s[4] + 0.3, s[2] + s[5] + 0.3],
        0.18,
        (x, y) => 0.3 * step3(0.2, -0.8, y),
      ),
    );
  await rest();
  const stoneSkin = wetStone({
      more: ({ P, c: col }) => {
        const u = P.x.add(6.9).div(2.95),
          v = P.y.sub(0.1).div(2.9),
          i = vec2(u, v.greaterThan(0).select(v, v.mul(0.5)))
            .length()
            .sub(1)
            .mul(2.2);
        return rgb('#ff8a2a')
          .mul(
            smoothstep(-0.02, 0.12, i)
              .oneMinus()
              .mul(smoothstep(-0.5, -0.05, i)),
          )
          .mul(smoothstep(-3.8, -3.6, P.x).oneMinus())
          .mul(smoothstep(0.02, 0.2, P.y))
          .mul(smoothstep(-2.0, -1.0, P.z))
          .mul(smoothstep(0, 3.4, P.y).oneMinus().mul(0.8).add(0.2))
          .mul(
            col
              .dot(vec3(1, 1, 1))
              .mul(5)
              .add(0.12),
          )
          .add(
            rgb('#ff8a2a')
              .mul(
                smoothstep(
                  0.06,
                  -0.1,
                  P.sub(vec3(17, 1.85, 0.3))
                    .div(vec3(1.3, 1.45, 2.4))
                    .length()
                    .sub(1)
                    .mul(1.3),
                ),
              )
              .mul(smoothstep(15.6, 17.6, P.x).mul(0.9).add(0.1))
              .mul(
                col
                  .dot(vec3(1, 1, 1))
                  .mul(6)
                  .add(0.14),
              )
              .mul(holeGlow),
          );
      },
    }),
    all = add(join([G.hood, G.ramp, G.cliff]), stoneSkin),
    hung = add(G.hang, stoneSkin); // it moves: gear.ts takes it
  // the flat ground and the low stones are left out of the shadows: theirs fall where nobody sees, and they are half the triangles
  add(join([G.shelf, G.bank, ...loose]), stoneSkin).castShadow = false;
  // the cup glows inside, most where its floor meets its wall
  const c = cupShape(),
    a = varying(attribute('aux', 'vec3'));
  const more = ({ P, c: col }) =>
    rgb('#ff8a2a')
      .mul(smoothstep(5, 9.5, a.z))
      .mul(smoothstep(1.35, 2.35, P.y).oneMinus().mul(1.6).add(0.35))
      .mul(col.dot(float(1).toVec3()).mul(5).add(0.25))
      .mul(cupGlow);
  const bowl = wetStone({
    tint: '#454441',
    size: 1.3,
    bump: 1.5,
    lone: true,
    more: (q) =>
      more(q).add(
        rgb('#ff8a2a')
          .mul(smoothstep(1.1, 1.85, P2.y).oneMinus().pow(1.5))
          .mul(smoothstep(2, 5, a.z).oneMinus())
          .mul(exp(P2.x.sub(11.8).div(0.62).pow(2).negate()))
          .mul(
            q.c
              .dot(vec3(1, 1, 1))
              .mul(3)
              .add(0.01),
          )
          .mul(cupGlow)
          .mul(0.75),
      ),
  });
  const bw = add(c, bowl);
  bw.position.set(0, 1.12, 0);
  c.translate(0, -1.12, 0);
  bw.rotation.x = 0.09; // tipped a little toward us, so that we see its light
  return { root, all, hang: hung, shapes: G, cup: c };
}
