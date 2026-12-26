/** What greyAny (places/grey-any.ts) cannot know of the felt country: the fluff on him, wool, nets, wind, dew, the ball that winds up the ravel, and somebody far off. All in grey, all from the rules. */
// @ts-nocheck
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { measuresOf } from '../../rules/hero/body';
import { fluffOf } from '../../rules/hero/fluff';
import { isGone } from '../../rules/level/space';
import { DARK } from '../places/grey-blocks';
import { breathOf, dewOf, DEW_WIDE, endOf, frontOf, startOf, type Dew, type Gust, type Ravel } from './rules';

const WOOL = '#f3e6d2',
  AIR = '#ffffff',
  DEW = '#7fb4c4',
  ORDER = new Quaternion(),
  at = new Matrix4(),
  p = new Vector3(),
  s = new Vector3(),
  LONG = new Vector3(0, 0, 1);
/** The same small thing many times over, put anew each time it moves. */
function many(root, geo, color, n, o = {}) {
  const m = new InstancedMesh(geo, new MeshStandardNodeMaterial({ roughness: 1, metalness: 0, color, ...o }), n);
  m.frustumCulled = false;
  m.userData.moves = true;
  m.count = 0;
  root.add(m);
  return {
    m,
    put(all: [x: number, y: number, z: number, sx: number, sy: number, sz: number, turn?: number][]) {
      m.count = Math.min(n, all.length);
      for (let i = 0; i < m.count; i++) {
        const a = all[i];
        ORDER.setFromAxisAngle(LONG, a[6] ?? 0);
        m.setMatrixAt(i, at.compose(p.set(a[0], a[1], a[2]), ORDER, s.set(a[3], a[4], a[5])));
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}
const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const ball = () => new SphereGeometry(1, 14, 10),
  stick = () => new BoxGeometry(1, 1, 1);

/** A ball of thread, one unit from its middle to its outside, in a group of its own. */
export function threadBall(K, root: Group) {
  const g = new Group(),
    before = new Set(root.children),
    round = (a: number) =>
      Array.from({ length: 13 }, (_, k) => {
        const b = (k / 12) * Math.PI * 2;
        return [Math.cos(b) * Math.cos(a) * 1.03, Math.sin(b) * 1.03, Math.cos(b) * Math.sin(a) * 1.03];
      });
  K.boulder('#5b3038', 0, 0, 0, [1, 1, 1], 3, 0.07);
  for (let i = 0; i < 7; i++) K.tube('#c4574a', round((i / 7) * Math.PI), 0.05, { n: 40 });
  for (const c of [...root.children]) if (!before.has(c)) g.add(c);
  root.add(g);
  g.visible = false;
  return g;
}
export interface Seen {
  gusts?: Gust[];
  dews?: Dew[];
  ravels?: Ravel[];
  /** Where the lonely one looks over a hill, far away. */ eye?: { u: number; y: number }[];
  also?(K, root: Group, w: World): ((w: World, f: Frame) => void) | void;
}
export const feltMore =
  (level, seen: Seen = {}) =>
  (K, root: Group, w: World) => {
    const { shell, things } = level,
      wools = things.filter((t) => t.kind === 'wool'),
      nets = shell.ledges.filter((l) => l.look === 'net');
    // ---- loose wool: heaps of it
    const heaps = [];
    wools.forEach((t, k) => {
      const n = Math.round(t.w * 9);
      for (let i = 0; i < n; i++) {
        const a = (i + rnd(i + k * 31)) / n - 0.5,
          high = 0.55 * (1 - (2 * a) ** 2);
        const r = 0.16 + 0.16 * rnd(i * 3 + k);
        heaps.push([t.u + a * t.w, t.y + high * rnd(i * 7 + k) + 0.05, 0.75 - 1.7 * rnd(i * 5 + k), r * 1.2, r, r]);
      }
    });
    if (heaps.length) many(root, ball(), WOOL, heaps.length).put(heaps);
    // ---- nets: threads with holes one can see through. They are there whether they bear him or not
    const strings = [];
    for (const l of nets) {
      const [a, b] = [l.path[0], l.path[l.path.length - 1]],
        long = b[0] - a[0],
        lean = Math.atan2(b[1] - a[1], long),
        y = (u) => a[1] + ((b[1] - a[1]) * (u - a[0])) / long;
      for (const z of [-0.8, -0.4, 0, 0.4, 0.8])
        strings.push([(a[0] + b[0]) / 2, y((a[0] + b[0]) / 2) - 0.04, z, long, 0.07, 0.07, lean]);
      for (let u = a[0] + 0.2; u < b[0]; u += 0.45) strings.push([u, y(u) - 0.05, 0, 0.07, 0.07, 1.8]);
      for (let u = a[0] + 0.4; u < b[0]; u += 0.9)
        strings.push([u, y(u) - 0.3, 0.8, 0.045, 0.3 + 0.35 * rnd(u), 0.045]);
    }
    if (strings.length) many(root, stick(), '#e9c9a4', strings.length).put(strings);
    // ---- on him: tufts all round, his face free. And what flies off when he shakes it
    const coat = many(root, ball(), WOOL, 46),
      loose = many(root, ball(), WOOL, 60),
      bits = [];
    // ---- the wind: threads of light that lean before it comes, and run when it blows
    const streaks = seen.gusts?.length
        ? many(root, stick(), AIR, 260, {
            transparent: true,
            opacity: 0.9,
            emissive: '#ffffff',
            emissiveIntensity: 0.35,
          })
        : null,
      // over a breath from below: little tufts dance high, big ones low. So does he
      dance = seen.gusts?.some((g) => g.y > 0) ? many(root, ball(), WOOL, 40) : null,
      flags = seen.gusts?.length ? many(root, stick(), '#e6a99a', 400) : null;
    const drops = seen.dews?.length ? many(root, ball(), DEW, seen.dews.length * 2, { roughness: 0.2 }) : null;
    for (const d of seen.dews ?? []) K.tube(DARK, [[d.u - 0.5, d.y + 3, -0.4], [d.u, d.y + 0.6, 0], [d.u, d.y + 0.25, 0]], 0.06, { n: 16 }); // prettier-ignore
    const balls = (seen.ravels ?? []).map(() => threadBall(K, root));
    const eyes = (seen.eye ?? []).map((e) => {
      const g = new Group();
      root.add(g);
      const before = new Set(root.children);
      K.boulder(0.3, 0, -3, 0, [3.4, 2.6, 2], 5, 0.1);
      K.tube(0.3, [[-0.6, -1.5, 0], [-0.4, 0, 0.2], [0, 1.2, 0.3]], 0.5, { n: 24 }); // prettier-ignore
      K.eye(0, 1.6, 0.5, 0.85, [-0.3, -0.25, 0.9], 0.36);
      for (const c of [...root.children]) if (!before.has(c)) g.add(c);
      g.position.set(e.u, e.y, -34);
      return { g, e, up: 1 };
    });
    const also = seen.also?.(K, root, w);
    let beat = -1;
    return (w: World, f: Frame) => {
      const h = w.hero,
        fluff = fluffOf(w);
      for (const e of f.events)
        if (e.type === 'shed' || e.type === 'fluff')
          for (let i = 0; i < (e.type === 'shed' ? 22 : 4); i++) {
            const a = rnd(i + f.t) * 6.28,
              v = 1.5 + 3 * rnd(i * 3 + f.t);
            bits.push({ x: h.u, y: h.y + 0.6, z: 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, r: 0.08 + 0.12 * rnd(i) }); // prettier-ignore
          }
      for (const b of bits) {
        b.t += f.dt;
        b.vx *= 1 - 3 * f.dt;
        b.vy = b.vy * (1 - 3 * f.dt) - 0.8 * f.dt;
        b.x += b.vx * f.dt;
        b.y += b.vy * f.dt;
      }
      while (bits.length && (bits[0].t > 1.6 || bits.length > 60)) bits.shift();
      loose.put(bits.map((b) => [b.x, b.y, b.z, ...[1, 1, 1].map(() => b.r * Math.max(0, 1 - b.t / 1.6))]));
      if (fluff > 0.05) {
        const { half, tall } = measuresOf(h.size),
          high = tall * (1 - 0.6 * h.squash),
          jig = f.beat % 4;
        coat.put(
          Array.from({ length: 46 }, (_, i) => {
            const a = i * 2.399,
              up = (i + 0.5) / 46, // round and round from his feet to his crown
              wide = Math.sqrt(1 - (2 * up - 1) ** 2) * half * 1.35,
              front = Math.sin(a) > 0.1 && up > 0.3,
              r = (0.13 + 0.1 * rnd(i + jig * 0.01)) * (0.5 + 0.5 * tall) * Math.min(1, fluff * 1.6 - 0.6 * rnd(i));
            return front || r <= 0
              ? [0, -99, 0, 0.01, 0.01, 0.01]
              : [h.u + Math.cos(a) * wide, h.y + up * high * 1.04, Math.sin(a) * half * 1.2, r, r, r];
          }),
        );
      } else coat.put([]);
      if (streaks) {
        const lines = [],
          tufts = [],
          fibres = [];
        for (const g of seen.gusts) {
          if ((g.flag && !w.flags[g.flag]) || h.u < g.u0 - 14 || h.u > g.u1 + 14) continue;
          const now = breathOf(g, w.t),
            wide = g.u1 - g.u0,
            high = g.y1 - g.y0,
            turn = Math.atan2(g.y, g.x),
            run = Math.hypot(g.x, g.y),
            k = Math.min(1, now.power + 0.35 * now.warn);
          if (k > 0.03)
            for (let i = 0; i < Math.min(70, wide * high * 0.55); i++) {
              const along = (rnd(i) + (now.power > 0 ? w.t * run * 0.16 : 0)) % 1,
                x = g.u0 + (g.x > 0 ? along : g.x < 0 ? 1 - along : rnd(i * 3)) * wide,
                y = g.y0 + (g.y > 0 ? along : rnd(i * 3)) * high;
              lines.push([x, y, -0.9 + 2 * rnd(i * 9), (0.3 + 1.3 * now.power) * (0.6 + 0.6 * rnd(i)), 0.045 + 0.02 * k, 0.045, turn]); // prettier-ignore
            }
          if (g.y > 0)
            for (const [i, r] of [0.13, 0.17, 0.32, 0.5].entries()) {
              const top = [0.95, 0.8, 0.42, 0.13][i] * high,
                on = Math.min(1, now.power * 1.2) * top,
                y = g.y0 + 0.35 + r + on + (now.power > 0 ? 0.2 * Math.sin(w.t * (5 - i) + i) : 0);
              tufts.push([g.u0 + wide * (0.15 + 0.23 * i), y, -1.3, r * 1.15, r, r]);
            }
          // fibres that stand in it: up when it is still, trembling before it, flat while it blows
          for (let i = 0; i < Math.min(60, wide * 3); i++) {
            const x = g.u0 + (wide * (i + 0.5)) / Math.min(60, wide * 3),
              lean = -Math.sign(g.x) * (1.15 * now.power + now.warn * (0.25 + 0.12 * Math.sin(f.beat * 2.1 + i))),
              y = groundUnder(shell, x, g.y0),
              long = 0.5 + 0.35 * rnd(i) + (g.y > 0 ? 0.5 * now.power : 0);
            if (y === null) continue;
            fibres.push([x - Math.sin(lean) * long * 0.5, y + Math.cos(lean) * long * 0.5, -0.75, 0.05, long, 0.05, lean]); // prettier-ignore
          }
        }
        streaks.put(lines);
        flags.put(fibres);
        dance?.put(tufts);
      }
      if (drops)
        drops.put(
          seen.dews.map((d) => {
            const { swell, y } = dewOf(d, w.t),
              r = y === null ? 0.08 + DEW_WIDE * 0.95 * swell : DEW_WIDE,
              shake = swell > 0.6 ? 0.05 * Math.sin(f.beat * 2.6) : 0;
            return [d.u + shake, y ?? d.y + 0.2 - r, 0, r * (y === null ? 1 : 0.85), r * 1.25, r];
          }),
        );
      balls.forEach((g, k) => {
        const r = seen.ravels[k],
          front = frontOf(w, r),
          done = front !== null && front >= endOf(r);
        // all wound up: it rolls away into the depth, unless the place has something better to do with it
        g.userData.gone = done ? (g.userData.gone ?? 0) + f.dt : 0;
        const away = g.userData.gone;
        g.visible = front !== null && (!done || (!r.keeps && away < 1.6));
        if (!g.visible) return;
        const part = (front - startOf(r)) / (endOf(r) - startOf(r)),
          size = 0.55 + 1.15 * Math.sqrt(part),
          next = r.parts.find((q) => q.path[1][0] > front + 0.35 && !isGone(w, q.id)) ?? r.parts[r.parts.length - 1];
        g.scale.setScalar(size);
        g.position.set(front - 0.1, next.path[0][1] + size + 2.5 * away - 7 * away * away, -0.35 - 5 * away);
        g.rotation.z = -(front - startOf(r)) / size;
        g.rotation.x = -4 * away;
      });
      if (f.beat !== beat) {
        beat = f.beat;
        // it looks over its hill while he looks away, and ducks when he turns to it
        for (const q of eyes) {
          const sees = Math.sign(q.e.u - h.u) === h.face && Math.abs(q.e.u - h.u) < 9 && Math.abs(h.vx) < 0.5;
          q.up += ((sees ? 0 : 1) - q.up) * 0.25;
          q.g.position.y = q.e.y - 4 * (1 - q.up);
        }
      }
      also?.(w, f);
    };
  };
const groundUnder = (shell, u: number, y: number): number | null => {
  let best: number | null = null;
  for (const l of shell.ledges) {
    const a = l.path[0],
      b = l.path[l.path.length - 1];
    if (l.look === 'net' || u < a[0] || u > b[0]) continue;
    let i = 1;
    while (l.path[i][0] < u) i++;
    const [q, r] = [l.path[i - 1], l.path[i]],
      top = q[1] + ((r[1] - q[1]) * (u - q[0])) / (r[0] - q[0]);
    if (top < y + 1.5 && top > y - 3 && (best === null || top > best)) best = top;
  }
  return best;
};
