/**
 * Whatever is made of one thread: knitted roads that ravel away, nets only a ball of fluff can walk on, slings of red yarn, the curtain across the road, balls of yarn, and the burls the threads run over.
 *   roads(root, parts)      every ledge that says it is `knit`: one mesh, of which what is gone is left out      sling(...)  a ledge of `thread`      netting(...)  a ledge that says `net`
 *   curtain(...)   the `veil`      yarnBall()  a ball of yarn, one unit from its middle to its outside      burl(...)  a knob of felt with thread round it
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Group, MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { relief } from '../materials/matter';
import { rgb } from '../materials/living';
import { boulder, dice, join, v3 } from '../sculpt';
import { hideOf } from './burr-shape';
import { blend, fleece, many, once, put, RED, rnd, thread, yarn } from './wool';
const { attribute, clamp, dot, float, mix, normalView, positionView, pow, smoothstep, uv, varying } = TSL as any;

/** Knitting: rows of little plaits along the road. `skin.w`: 1 on what one walks on, 0 below. */
const stitches = () =>
  once('stitches', () => {
    const m = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.97 }),
      q = uv(),
      top = varying(attribute('skin', 'vec4')).w,
      x = q.y.div(0.21).fract().sub(0.5).abs().toVar(), // across a plait
      r = q.x.div(0.17).add(x.mul(1.5)).toVar(), // along it, its two legs slanting together
      leg = float(1).sub(pow(x.sub(0.25).abs().mul(4), 2)),
      loop = float(1).sub(pow(r.fract().sub(0.5).abs().mul(2), 2)),
      h = clamp(leg, 0, 1).mul(0.65).add(loop.mul(0.45)).toVar(),
      row = r.floor(),
      // the road is cream with a coral row now and then, its edge is coral
      band = row
        .mul(1 / 6)
        .add(0.01)
        .fract()
        .step(0.17)
        .oneMinus(),
      c = mix(mix(rgb('#b8484a'), rgb('#d98c78'), band), mix(rgb('#ead9bd'), rgb('#cf7467'), band), smoothstep(0.35, 0.65, top)), // prettier-ignore
      f = clamp(dot(normalView, positionView.negate().normalize()), 0, 1),
      k = c.mul(mix(float(0.38), float(1.1), smoothstep(0.1, 0.85, h)));
    m.colorNode = k;
    m.normalNode = relief(h.mul(0.034), normalView);
    m.emissiveNode = k.mul(pow(float(1).sub(f), 2).mul(0.45));
    return m;
  });
/** A closed line of points [across, up] carried from a to b, both ends shut. uv: along it, and round it, in units. top(normal's y): what one walks on. */
function loft(round: number[][], spots: number[][], place: (s: number[], q: number[]) => number[], topOf) {
  const P = [],
    U = [],
    S = [],
    I = [],
    m = round.length,
    way = [0];
  for (let i = 1; i <= m; i++)
    way.push(way[i - 1] + Math.hypot(round[i % m][0] - round[i - 1][0], round[i % m][1] - round[i - 1][1]));
  for (const s of spots)
    for (let i = 0; i <= m; i++) {
      P.push(...place(s, round[i % m]));
      U.push(s[s.length - 1], way[i]);
      S.push(1, 1, 1, topOf(round[i % m]));
    }
  for (let j = 0; j < spots.length - 1; j++)
    for (let i = 0; i < m; i++) {
      const a = j * (m + 1) + i,
        b = a + m + 1;
      I.push(a, a + 1, b, b, a + 1, b + 1);
    }
  for (const [j, flip] of [
    [0, true],
    [spots.length - 1, false],
  ]) {
    const from = P.length / 3;
    for (let i = 0; i < m; i++) {
      P.push(...place(spots[j], round[i]));
      U.push(spots[j][spots[j].length - 1] + round[i][1], round[i][0]);
      S.push(1, 1, 1, 0);
    }
    for (let i = 1; i < m - 1; i++) I.push(...(flip ? [from, from + i + 1, from + i] : [from, from + i, from + i + 1]));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setAttribute('skin', new BufferAttribute(new Float32Array(S), 4));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** Across a road: flat on top, a thick rolled edge toward us and away. [z, y] */
const EDGE = [[-0.9, 0], [-0.45, 0], [0, 0], [0.45, 0], [0.78, 0], [0.93, -0.05], [1.0, -0.17], [0.95, -0.3], [0.8, -0.36], [0.4, -0.27], [-0.4, -0.27], [-0.85, -0.34], [-1.0, -0.17]]; // prettier-ignore
export function road(path: number[][]) {
  const [a, b] = [path[0], path[path.length - 1]],
    n = Math.max(2, Math.ceil((b[0] - a[0]) / 0.25)),
    spots = [];
  for (let i = 0; i <= n; i++) {
    const u = a[0] + ((b[0] - a[0]) * i) / n;
    let k = 1;
    while (path[k][0] < u - 1e-6 && k < path.length - 1) k++;
    const [p, q] = [path[k - 1], path[k]];
    spots.push([u, p[1] + ((q[1] - p[1]) * (u - p[0])) / (q[0] - p[0]), u]);
  }
  return loft(EDGE, spots, ([u, y], [z, dy]) => {
    // (its edge is not cut with a knife)
    const out = z > 0.7 ? 0.05 * Math.sin(u * 5.1) + 0.03 * Math.sin(u * 13) : 0;
    return [u, y + dy + (dy < -0.1 ? 0.05 * Math.sin(u * 3.7 + z) : 0), z + out];
  }, ([, y]) => (y > -0.03 ? 1 : 0)); // prettier-ignore
}
/** One mesh of many pieces; what `isGone` is left out of it, and only when that changes. */
export function pieces(root, list: { ids: string[]; g: BufferGeometry }[], m) {
  if (!list.length) return () => {};
  const g = join(list.map((q) => q.g)),
    all = Uint32Array.from(g.index.array),
    from = [];
  let sum = 0;
  for (const q of list) from.push([sum, (sum += q.g.index.count)]);
  g.setIndex(new BufferAttribute(Uint32Array.from(all), 1));
  const mesh = put(root, g, m),
    was = list.map(() => false);
  return (isGone: (id: string) => boolean) => {
    let changed = false;
    for (let i = 0; i < list.length; i++) {
      const gone = isGone(list[i].ids[0]);
      if (gone !== was[i]) ((was[i] = gone), (changed = true));
    }
    if (!changed) return;
    let n = 0;
    for (let i = 0; i < list.length; i++)
      if (!was[i]) for (let k = from[i][0]; k < from[i][1]; k++) g.index.array[n++] = all[k];
    g.setDrawRange(0, n);
    g.index.needsUpdate = true;
    mesh.visible = n > 0;
  };
}
/** Every knitted ledge of a place that hangs on nothing: roads, on threads from above that go with them. */
export function roads(root, ledges, hangs: (l) => boolean) {
  const knit = ledges.filter((l) => l.look === 'knit' && !l.group),
    lines = [];
  // the pieces of one road come one behind the other
  knit.forEach((l, i) => {
    const near = (o) => o && Math.abs(o.path[0][0] - l.path[1][0]) < 0.1 && Math.abs(o.path[0][1] - l.path[1][1]) < 0.1,
      before = knit[i - 1],
      isFirst = !before || Math.abs(before.path[1][0] - l.path[0][0]) > 0.1 || Math.abs(before.path[1][1] - l.path[0][1]) > 0.1, // prettier-ignore
      isLast = !near(knit[i + 1]);
    if (!hangs(l) || !(isFirst || isLast || i % 4 === 0)) return;
    const [u, y] = isFirst ? l.path[0].map((v, k) => (k ? v : v + 0.15)) : [l.path[1][0] - 0.15, l.path[1][1]];
    for (const z of [-0.85]) lines.push({ ids: [l.id], g: thread([[u, y - 0.1, z], [u + 0.03, y + 6, z], [u, y + 14, z]], 0.05, { step: 1.2 }) }); // prettier-ignore
  });
  const a = pieces(root, knit.map((l) => ({ ids: [l.id], g: road(l.path) })), stitches()), // prettier-ignore
    b = pieces(root, lines, yarn('#c9ab82', 3.4));
  return (isGone) => {
    a(isGone);
    b(isGone);
  };
}
/** One knitted leaf, at 0, 0 of its group. */
export const leaf = (root, path) => put(root, road(path), stitches());

/** A ledge of red thread: yarns side by side along it, bound across, with ends that hang. */
export function sling(root, path: number[][], o: { deep?: number; hung?: boolean } = {}) {
  const a = path[0],
    b = path[path.length - 1],
    deep = o.deep ?? 0.78,
    long = b[0] - a[0],
    list = [],
    y = (u) => {
      let k = 1;
      while (path[k][0] < u && k < path.length - 1) k++;
      return path[k - 1][1] + ((path[k][1] - path[k - 1][1]) * (u - path[k - 1][0])) / (path[k][0] - path[k - 1][0]);
    },
    n = 7;
  for (let i = 0; i < n; i++) {
    const z = deep * (1 - (2 * i) / (n - 1)),
      edge = i === 0 || i === n - 1,
      N = Math.max(4, Math.round(long / 0.7));
    list.push(thread(Array.from({ length: N + 1 }, (_, k) => { // prettier-ignore
      const u = a[0] + (long * k) / N,
        end = Math.min(1, (4 * Math.min(k, N - k)) / N + 0.25);
      return [u, y(u) - (edge ? 0.05 : 0.09) - 0.05 * rnd(k + i * 7), z * end];
    }), edge ? 0.085 : 0.06, { step: 0.22 })); // prettier-ignore
  }
  for (let u = a[0] + 0.25, k = 0; u < b[0] - 0.1; u += 0.32, k++) {
    const v = u + 0.2 * (k % 2 ? 1 : -1),
      h = y(Math.min(b[0], u));
    list.push(thread([[u, h - 0.16, deep + 0.04], [u + 0.02, h + 0.02, deep], [(u + v) / 2, h - 0.03, 0], [v, h + 0.0, -deep]], 0.045, { step: 0.2 })); // prettier-ignore
    // loops that hang under its edge
    const w = 0.12 + 0.2 * rnd(k + a[0]);
    list.push(thread([[u - 0.14, h - 0.08, deep + 0.03], [u - 0.06, h - 0.2 - w, deep + 0.06], [u + 0.08, h - 0.2 - w, deep + 0.05], [u + 0.18, h - 0.08, deep + 0.03]], 0.036, { step: 0.12, sides: 5 })); // prettier-ignore
  }
  if (o.hung)
    for (const u of [a[0] + 0.1, b[0] - 0.1])
      list.push(thread([[u, y(u), 0], [u, y(u) + 5, -0.5], [u, y(u) + 13, -0.8]], 0.06, { step: 0.6 })); // prettier-ignore
  return put(root, join(list), yarn());
}

/** A net: a thick hem toward us, and the mesh behind and below it. Clay drops through, fluff does not. */
export function netting(root, ledges) {
  for (const l of ledges) {
    const [a, b] = [l.path[0], l.path[l.path.length - 1]],
      long = b[0] - a[0],
      y = (u) => a[1] + ((b[1] - a[1]) * (u - a[0])) / long,
      n = Math.max(3, Math.round(long / 0.62)),
      w = long / n,
      list = [],
      R = 0.034;
    for (const [z, r] of [[0.85, 0.06], [-0.85, 0.05]]) // prettier-ignore
      list.push(thread(Array.from({ length: n * 2 + 1 }, (_, i) => [a[0] + (i * w) / 2, y(a[0] + (i * w) / 2) - 0.03 - (i % 2 ? 0.045 : 0), z]), r, { step: 0.2 })); // prettier-ignore
    // two sets of threads that cross on their way back
    for (const s of [0, 1])
      for (let i = -1; i < n + 1; i++) {
        const u0 = a[0] + (i + 0.5) * w,
          p = [];
        for (let k = 0; k <= 4; k++) {
          const u = u0 + (s ? 1 : -1) * w * (k / 2 - 1);
          p.push([Math.min(b[0], Math.max(a[0], u)), y(Math.min(b[0], Math.max(a[0], u))) - 0.05 - (k % 2 ? 0.03 : 0), 0.85 - 0.425 * k]); // prettier-ignore
        }
        list.push(thread(p, R, { step: 0.26, sides: 5 }));
      }
    // it hangs down in front, two rows of meshes, knotted where they meet
    const knots = [];
    for (let i = 0; i < n; i++) {
      const u = a[0] + i * w,
        d = 0.36 + 0.05 * Math.sin(i * 2.1 + a[0]),
        h = y(u + w / 2);
      list.push(thread([[u, y(u) - 0.05, 0.87], [u + w * 0.3, h - d * 0.75, 0.93], [u + w / 2, h - d, 0.94], [u + w * 0.7, h - d * 0.75, 0.93], [u + w, y(u + w) - 0.05, 0.87]], R, { step: 0.12, sides: 5 })); // prettier-ignore
      if (i < n - 1) {
        const e = 0.66 + 0.1 * rnd(i + a[0]);
        list.push(thread([[u + w / 2, h - d, 0.94], [u + w * 0.8, h - e, 0.95], [u + w * 1.2, h - e, 0.95], [u + w * 1.5, h - d, 0.94]], R * 0.9, { step: 0.14, sides: 5 })); // prettier-ignore
      }
      knots.push([u, y(u) - 0.05, 0.89], [u + w / 2, h - d, 0.95]);
    }
    put(root, join(list), yarn('#e6cfa4', 5));
    const k = many(root, once('knot', () => blend(boulder(1, { seed: 3, rough: 0.3, detail: 10 }), '#c99a72', '#ecd9b4', (x, y) => Math.max(0, y))), fleece('#ffffff', 0.4), knots.length, { still: true }); // prettier-ignore
    k.begin();
    for (const [i, q] of knots.entries()) k.add(...q, 0.075, 0.07, 0.07, i);
    k.end();
  }
}

/** A curtain knitted across the way, from y0 up to y1. It ravels from above. */
export function curtain(root, b) {
  const u = (b.u0 + b.u1) / 2,
    h = (b.u1 - b.u0) / 2,
    n = Math.ceil((b.y1 - b.y0) / 0.25),
    round = [[h, 0.9], [h * 0.6, 1.1], [-h * 0.6, 1.1], [-h, 0.9], [-h, 0], [-h, -1.6], [h, -1.6], [h, 0]].reverse(), // prettier-ignore
    spots = Array.from({ length: n + 1 }, (_, i) => [b.y0 + ((b.y1 - b.y0) * i) / n]),
    g = loft(round, spots, ([y], [x, z]) => {
      const fold = 0.1 * Math.sin(y * 1.1 + z) + 0.05 * Math.sin(y * 3.1);
      return [u + x + (z > 0.5 ? 0.6 : 0.3) * fold, y, z + 0.06 * Math.sin(y * 2.3)];
    }, () => 0), // prettier-ignore
    m = put(root, g, stitches()),
    each = round.length * 6;
  let left = n;
  return (gone: boolean, dt: number) => {
    const to = gone ? 0 : n;
    left = gone ? Math.max(0, left - dt * n * 1.1) : to;
    m.visible = left > 0.5;
    g.setDrawRange(0, Math.floor(left) * each);
    return left / n;
  };
}

/** A ball of yarn, wound this way and that. */
export const yarnBall = () =>
  once('yarnball', () => {
    const d = dice(9),
      list = [];
    for (let k = 0; k < 9; k++) {
      const n = v3(d() - 0.5, d() - 0.5, (d() - 0.5) * 1.3).normalize(),
        a = v3(0.3, 1, 0.2).cross(n).normalize(),
        b = n.clone().cross(a);
      for (let i = 0; i < 5; i++) {
        const h = (i - 2) * 0.115,
          r = Math.sqrt(1 - h * h) * (0.95 + 0.012 * k);
        list.push(
          thread(
            Array.from({ length: 13 }, (_, j) => {
              const t = (j / 13) * 6.2832;
              return n.clone().multiplyScalar(h + 0.02 * Math.sin(t * 2 + k)).addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r); // prettier-ignore
            }),
            0.066,
            { step: 0.27, sides: 5, closed: true },
          ),
        );
      }
    }
    return join(list);
  });
export function ballOfYarn(root) {
  const g = new Group();
  put(
    g,
    once('yarncore', () => blend(boulder(0.93, { detail: 24, rough: 0.02 }), '#7a2c30')),
    fleece('#ffffff', 0.2),
  );
  put(g, yarnBall(), yarn(RED, 3.2));
  g.visible = false;
  root.add(g);
  return g;
}
/** A knob of felt that hangs up there, worn hollow by the thread that runs over it. */
export function burl(root, x: number, y: number, r = 0.5) {
  const g = new Group(),
    turned = new Group(),
    body = boulder([r * 0.9, r, r * 0.95], { seed: Math.round(x), rough: 0.14, detail: 26 }),
    P = body.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const k = 1 - 0.24 * Math.exp(-((P.getZ(i) / (r * 0.34)) ** 2));
    P.setXY(i, P.getX(i) * k, P.getY(i) * k);
  }
  body.computeVertexNormals();
  put(turned, blend(body, '#5f3335', '#a3685c', (_, yy) => Math.max(0, 0.5 + (0.6 * yy) / r), () => 0), hideOf()); // prettier-ignore
  put(
    turned,
    join([-1.5, -0.5, 0.5, 1.5].map((k) => thread(Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 6.283) * r * 0.84, Math.sin((i / 12) * 6.283) * r * 0.86, k * 0.1 * r * 2]), 0.055, { closed: true, step: 0.2 }))), // prettier-ignore
    yarn(),
  );
  g.add(turned);
  put(g, thread([[0, r * 0.7, -0.1], [0.05, r + 3, -0.3], [0, r + 9, -0.4]], (t) => 0.13 + 0.05 * (1 - t) ** 4, { sides: 8, step: 0.4 }), yarn('#b98f6c', 2)); // prettier-ignore
  g.position.set(x, y, 0);
  root.add(g);
  return { g, turn: (a: number) => (turned.rotation.z = a) };
}
