/** What breaks under him. A plate of salt crust or a skin of shell is laid out in pieces from the beginning, with a dark groove between them: under his weight the grooves open and it trembles; then the pieces drop, one after the other, turning over; and when it has mended they are back.
 *  One mesh a plate and one clay for all of them: each piece knows its middle, the card moves it. `userData.now`: seconds since it went, how worn it is, how far it has grown back. */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Mesh, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { strain } from '../../rules';
import { isGone } from '../../rules/level/space';
import { dice, join, strand } from '../sculpt';
import { bumps, heaps, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { skin } from '../worlds/skin';
import { twine } from '../worlds/world';
import { pearl } from './clays';
const { Fn, attribute, cos, cross, dot, float, max, normalize, positionGeometry, sin, uniform, vec3, vec4 } =
  TSL as any;

const [WHITE, CREAM, SAND, DARK, NACRE, ROSE, SEA, DEEP] = colours('#f6efe4', '#e8cfb4', '#c49a7a', '#6b4d42', '#f6e6da', '#e59a8c', '#a9d3cc', '#7c3f3a'); // prettier-ignore
export type Kind = 'crust' | 'shell';
/** A plate from 0 to `wide`, its top at 0, in pieces. */
export function plate(kind: Kind, wide: number, seed: number, o = {}) {
  const isShell = kind === 'shell',
    d = dice(seed * 7 + 3),
    half = o.half ?? 1.02,
    thick = o.thick ?? (isShell ? 0.13 : 0.3),
    big = o.big ?? (isShell ? 1.05 : 0.62),
    groove = o.groove ?? (isShell ? 0.008 : 0.034),
    nx = Math.max(2, Math.round(wide / big)),
    nz = o.rows ?? (isShell ? 2 : 3),
    sites = [];
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++)
      sites.push([
        ((i + 0.5 + (d() - 0.5) * 0.75 + (k % 2 ? 0.2 : -0.2)) * wide) / nx,
        ((k + 0.5 + (d() - 0.5) * 0.6) / nz - 0.5) * 2 * half,
      ]);
  const P = [],
    C = [],
    B = [],
    I = [],
    T = { r: 0, g: 0, b: 0, mix: 0 },
    // the same push for a point from whichever piece it is asked: the grooves keep their width
    push = (x, z) => {
      const e = step(0.5, 0.95, Math.abs(z) / half),
        ends = step(0, 0.3, x) * step(wide, wide - 0.3, x),
        rib = isShell ? 0.11 * Math.abs(Math.sin(((x + seed) * Math.PI) / 0.62)) : 0.13 * bumps(x * 2.2 + seed, 1, z);
      return [
        x + 0.06 * ends * bumps(x * 3 + seed, 5, z * 3),
        z + Math.sign(z) * e * (rib - (1 - ends) * 0.22) + 0.07 * (1 - e) * bumps(x * 3, 9, z * 3 + seed),
      ];
    };
  for (const [n, s] of sites.entries()) {
    let poly = [
      [0, -half],
      [wide, -half],
      [wide, half],
      [0, half],
    ];
    for (const q of sites) {
      if (q === s) continue;
      const mx = (q[0] + s[0]) / 2,
        mz = (q[1] + s[1]) / 2,
        ax = q[0] - s[0],
        az = q[1] - s[1],
        side = (p) => (p[0] - mx) * ax + (p[1] - mz) * az,
        out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length],
          u = side(a),
          v = side(b);
        if (u <= 0) out.push(a);
        if (u < 0 !== v < 0 && u !== v) out.push([a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]); // prettier-ignore
      }
      poly = out;
      if (poly.length < 3) break;
    }
    if (poly.length < 3) continue;
    const edge = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        k = Math.max(1, Math.round(long / (isShell ? 0.1 : 0.16))),
        isOut =
          (Math.abs(a[1]) > half - 1e-3 && Math.abs(b[1]) > half - 1e-3 && a[1] * b[1] > 0) ||
          (a[0] < 1e-3 && b[0] < 1e-3) ||
          (a[0] > wide - 1e-3 && b[0] > wide - 1e-3);
      for (let j = 0; j < k; j++) {
        const t = j / k,
          [x, z] = push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        edge.push([x, z, isOut && t > 0]);
      }
    });
    const cx = edge.reduce((q, p) => q + p[0], 0) / edge.length,
      cz = edge.reduce((q, p) => q + p[1], 0) / edge.length,
      luck = d(),
      base = P.length / 3,
      m = edge.length,
      deep = thick * (0.75 + 0.6 * luck),
      under = (x, z) => (isShell ? (0.17 * Math.abs(Math.sin(((x + seed) * Math.PI) / 0.62)) - 0.04) * Math.min(1, Math.max(0, (Math.abs(z) / half - 0.62) / 0.3)) : 0.1 * bumps(x * 2.6 + seed, 3, z * 2.6)), // prettier-ignore
      put = (x, y, z, dark, side) => {
        P.push(x, y, z);
        B.push(cx, -deep / 2, cz, luck);
        const g = 0.5 + 0.5 * bumps(x * 1.7 + seed, y * 9, z * 1.7);
        if (isShell) {
          // it grew line by line, out from the hinge
          const s = Math.sin(
            y * 34 + z * 5 + 3 * Math.abs(Math.sin(((x + seed) * Math.PI) / 0.62)) + 2 * bumps(x, 1, z),
          );
          lay(T, NACRE, ROSE, step(0.1, 1, s) * 0.65);
          over(T, SEA, 0.4 * step(0.2, 1, -s));
          over(T, DEEP, 0.55 * dark);
          T.mix = 0;
        } else {
          lay(T, WHITE, CREAM, 0.6 * g);
          if (side) over(T, SAND, 0.35 + 0.5 * step(-0.1, -deep, y) * g);
          over(T, DARK, dark);
          T.mix = 0;
        }
        C.push(T.r, T.g, T.b, T.mix);
      },
      ring = (inset, y, dark, side) => {
        for (const [x, z, isOut] of edge) {
          const l = Math.hypot(cx - x, cz - z) || 1,
            q = Math.min(0.45 * l, isOut ? inset * 0.4 : inset);
          put(x + ((cx - x) / l) * q, typeof y === 'function' ? y(x, z) : y, z + ((cz - z) / l) * q, isOut ? 0 : dark, side); // prettier-ignore
        }
      };
    put(cx, 0, cz, 0, false);
    ring(0.3, 0, 0, false);
    ring(groove + 0.05, -0.004, isShell ? 0 : 0.05, false);
    ring(groove, -0.045, isShell ? 0.15 : 0.55, false);
    ring(0.001, -0.42 * deep, isShell ? 0.6 : 1, true);
    ring(groove, (x, z) => -0.72 * deep - under(x, z) * 0.6, isShell ? 0.15 : 0.6, true);
    ring(0.09, (x, z) => -deep - under(x, z), 0.25, true);
    put(cx, -deep * 1.12 - (isShell ? 0 : 0.16 * luck), cz, 0.3, true);
    const R = 6;
    for (let j = 0; j < m; j++) {
      const k = (j + 1) % m,
        at = (r, i) => base + 1 + r * m + i;
      I.push(base, at(0, k), at(0, j));
      for (let r = 0; r < R - 1; r++) I.push(at(r, j), at(r, k), at(r + 1, j), at(r + 1, j), at(r, k), at(r + 1, k));
      I.push(at(R - 1, j), at(R - 1, k), base + 1 + R * m);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('skin', new BufferAttribute(new Float32Array(C), 4));
  g.setAttribute('piece', new BufferAttribute(new Float32Array(B), 4));
  g.setIndex(I);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.boundingSphere.radius += 9; // its pieces fall a long way
  return g;
}

const REST = new Vector4(0, 0, 1, 0);
/** x: seconds since it went; y: 0..1 how worn; z: 0..1 how far it is there again; w: which drawing, for the trembling. */
const NOW = uniform(REST).onObjectUpdate(({ object }, self) => {
  self.value.copy(object.userData.now ?? REST);
});
const fall = Fn(() => {
  const b = attribute('piece', 'vec4'),
    s = b.w,
    t = max(0, NOW.x.sub(s.mul(0.22))).toVar(),
    a = t.mul(s.mul(5).add(2.5)),
    k = normalize(vec3(sin(s.mul(41)), sin(s.mul(17)).mul(0.4), cos(s.mul(29)))),
    p = positionGeometry.sub(b.xyz).mul(NOW.z).toVar(),
    c = cos(a),
    q = p
      .mul(c)
      .add(cross(k, p).mul(sin(a)))
      .add(k.mul(dot(k, p)).mul(float(1).sub(c))),
    tremble = sin(NOW.w.mul(2.4).add(s.mul(50)))
      .mul(NOW.y)
      .mul(0.028);
  return q
    .add(b.xyz)
    .add(
      vec3(
        sin(s.mul(91)).mul(t).mul(1.1),
        t.mul(t).mul(-9).add(s.mul(NOW.y).mul(-0.11)).add(tremble),
        cos(s.mul(67)).mul(t).mul(0.9),
      ),
    );
});
let CLAYS = null;
export const clays = () =>
  (CLAYS ??= (() => {
    const crust = skin({ layer: 'salt', size: 1.2, rough: 0.75, bump: 0.6, own: 0.1, contrast: 0.3 }, { layer: 'salt', size: 1, rough: 0.8 }, { local: true }), // prettier-ignore
      shell = pearl({ thin: 0.34 });
    for (const m of [crust, shell]) m.positionNode = fall();
    return { crust, shell };
  })());

/** A thin leg of salt that has grown up under a plate, a little behind the way; it stays when the plate goes. */
function leg(u: number, y: number, wide: number, seed: number) {
  const d = dice(seed + 31),
    lean = (d() - 0.5) * 0.7,
    y0 = -13,
    n = 12;
  return strand(
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return [u + lean * (1 - t) + 0.12 * Math.sin(t * 7 + seed), y0 + (y - 0.3 - y0) * t, -0.95];
    }),
    // it widens where it holds, and where it stands; between, the wind has been at it
    (t) => 0.2 + 0.05 * Math.sin(t * 40 + seed) + wide * 0.2 * Math.max(0, (t - 0.82) / 0.18) ** 2 + 0.5 * (1 - t) ** 2,
    { sides: 12, step: 0.3, bark: 0.2, seed },
  );
}
/** All the plates of a place, and the ropes of those that nothing else holds (or their legs). */
export async function plates(root, w: World, level, rest, legs = false) {
  const { shell } = level,
    mine = shell.ledges.filter((l) => l.look === 'own' && (l.clay === 'dry' || l.brittle)),
    held = new Set(),
    all = [],
    ropes = new Map(),
    near = (l, u, y) =>
      shell.blocks.some((b) => b.id !== 'left' && b.id !== 'right' && u > b.u0 && u < b.u1 && y - 0.15 > b.y0 && y - 0.15 < b.y1 + 0.1) || // prettier-ignore
      shell.ledges.some((q) => {
        if (q === l || (mine.includes(q) && !held.has(q.id))) return false;
        const a = q.path[0],
          b = q.path[q.path.length - 1];
        return a[0] < u && b[0] > u && Math.min(Math.abs(a[1] - y), Math.abs(b[1] - y)) < 0.42;
      });
  // whoever touches something that holds is held, and holds the next
  for (let n = 0; n < mine.length; n++)
    for (const l of mine) {
      const [a, b] = l.path;
      if (near(l, a[0] - 0.15, a[1]) || near(l, b[0] + 0.15, b[1])) held.add(l.id);
    }
  for (const [n, l] of mine.entries()) {
    const [a, b] = l.path,
      kind = l.brittle ? 'shell' : 'crust',
      m = new Mesh(plate(kind, b[0] - a[0] - 0.02, n + 1), clays()[kind]);
    m.position.set(a[0] + 0.01, a[1], 0);
    m.castShadow = m.receiveShadow = true;
    m.userData.now = REST.clone();
    root.add(m);
    all.push({ m, id: l.id, went: -1, back: -1 });
    if (!held.has(l.id) && legs) {
      const k = Math.floor(a[0] / 22);
      (ropes.get(k) ?? ropes.set(k, []).get(k)).push(leg((a[0] + b[0]) / 2, a[1], b[0] - a[0], n));
    } else if (!held.has(l.id)) {
      const k = Math.floor(a[0] / 22),
        list = ropes.get(k) ?? ropes.set(k, []).get(k),
        top = Math.min(a[1] + 15, ...shell.blocks.filter((q) => q.u0 < a[0] && q.u1 > b[0] && q.y0 > a[1] + 1).map((q) => q.y0 + 0.3)); // prettier-ignore
      for (const u of [a[0] + 0.3, b[0] - 0.3]) list.push(twine([u, a[1] - 0.12, -0.6], [u, top, -0.6]));
    }
    await rest?.();
  }
  return {
    ropes: [...ropes.values()].map((l) => join(l)),
    /** breaks something that is no ledge */ also(m, id) {
      m.userData.now = REST.clone();
      all.push({ m, id, went: -1, back: -1 });
    },
    update(w: World, f: Frame) {
      for (const q of all) {
        const gone = isGone(w, q.id),
          now = q.m.userData.now;
        if (gone && q.went < 0) q.went = f.beat;
        if (!gone && q.went >= 0) {
          q.went = -1;
          q.back = f.beat;
        }
        const t = q.went < 0 ? 0 : (f.beat - q.went + 1) / 12,
          g = q.back < 0 ? 9 : f.beat - q.back,
          worn = gone ? 1 : strain(w, q.id);
        q.m.visible = t < 1.7;
        now.set(t, worn, g > 4 ? 1 : [0.3, 0.75, 1.08, 0.97, 1][g], f.beat % 1000);
      }
    },
  };
}
