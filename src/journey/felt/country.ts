/** What every place of the felt country has besides its land: loose wool, the coat of it on him, nets and knitted roads, wind, dew, the ball that winds up the ravel, and somebody far off. All of it from the rules (rules.ts). */
// @ts-nocheck
import { Group, MeshPhysicalNodeMaterial, SphereGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { measuresOf } from '../../rules/hero/body';
import { fluffOf } from '../../rules/hero/fluff';
import { isGone } from '../../rules/level/space';
import { rgb } from '../materials/living';
import { ballOfYarn, leaf, netting, roads, sling } from './knit';
import { lonely } from './lonely';
import { dewOf, DEW_WIDE, endOf, frontOf, startOf, type Dew, type Gust, type Ravel } from './rules';
import { wind } from './wind';
import { fleece, line, many, once, put, rnd, thread, tuft, WOOL, yarn } from './wool';
const { clamp, dot, float, normalView, normalize, positionView, pow, smoothstep, vec3 } = TSL as any;

/** Water that hangs together: dark where one looks into it, light where the light comes out again below, one spark. */
const water = () =>
  once('dew', () => {
    const m = new MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true }), // prettier-ignore
      f = clamp(dot(normalView, positionView.negate().normalize()), 0, 1),
      n = normalView,
      out = smoothstep(-0.2, 1, dot(n, normalize(vec3(0.45, -0.75, 0.35)))),
      spark = smoothstep(0.955, 0.975, dot(n, normalize(vec3(-0.4, 0.5, 0.77))));
    m.colorNode = rgb('#5f8ba4').mul(0.5);
    m.emissiveNode = rgb('#cfe6ee')
      .mul(out.mul(0.75).add(pow(float(1).sub(f), 3).mul(0.5)))
      .add(vec3(1, 1, 1).mul(spark).mul(0.9));
    m.opacityNode = clamp(pow(float(1).sub(f), 1.4).add(out.mul(0.5)).add(spark).add(0.4), 0, 1);
    return m;
  });
const drop = () =>
  once('drop', () => {
    const g = new SphereGeometry(1, 26, 20),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i),
        k = y > 0 ? 1 - 0.55 * y * y : 1;
      P.setXYZ(i, P.getX(i) * k, y > 0 ? y * 1.35 : y, P.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  });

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
    const { shell, things } = level;
    // ---- loose wool: a heap of tufts, big ones in the middle, a few that have rolled away
    const heaps = things
      .filter((t) => t.kind === 'wool')
      .map((t, k) => {
        const n = Math.round(t.w * 3.6) + 3,
          m = many(root, tuft('big'), fleece(WOOL), n, { still: true });
        m.begin();
        for (let i = 0; i < n; i++) {
          const a = (i + rnd(i + k * 31)) / n - 0.5,
            stray = i % 6 === 5,
            r = stray ? 0.15 + 0.05 * rnd(i) : (0.34 + 0.18 * rnd(i * 3 + k)) * (1.15 - 1.1 * Math.abs(a)),
            z = stray ? 0.95 : 0.55 - 1.5 * rnd(i * 5 + k),
            high = 0.42 * (1 - (2 * a) ** 2) * rnd(i * 7 + k) * (z < 0.2 ? 1 : 0.2);
          m.add(t.u + a * t.w * (stray ? 1.12 : 0.96), t.y + r * 0.62 + (stray ? -0.02 : high), z, r * 1.35, r * 1.02, r * 1.2, rnd(i * 11 + k) * 1.4 - 0.7, rnd(i * 13 + k) * 6.28); // prettier-ignore
        }
        m.end();
        return { t, m };
      });
    // ---- nets, slings, knitted roads. They are there whether they bear him or not
    netting(
      root,
      shell.ledges.filter((l) => l.look === 'net'),
    );
    const undone = roads(root, shell.ledges, (l) => !l.id.startsWith('ne_floor')),
      moved = shell.ledges
        .filter((l) => l.look === 'thread' || (l.look === 'knit' && l.group))
        .map((l) => {
          const g = new Group();
          if (l.look === 'knit') leaf(g, l.path);
          else sling(g, l.path, { deep: l.depth, hung: !l.group });
          root.add(g);
          return { g, id: l.group };
        });
    const gone = (id) => isGone(now, id);
    let now = w;
    // ---- on him: a collar of tufts and a bustle, his face and eyes free. And what flies off when he shakes it
    const coat = many(root, tuft('mid'), fleece(WOOL), 30),
      loose = many(root, tuft('small'), fleece(WOOL), 60, { shade: false }),
      bits = Array.from({ length: 60 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, t: 9, r: 0 }));
    let next = 0;
    const blow = seen.gusts?.length ? wind(root, shell, seen.gusts) : null;
    // ---- dew: it gathers at the frayed end of a thread
    const dews = seen.dews ?? [],
      drops = dews.length ? many(root, drop(), water(), dews.length, { shade: false }) : null,
      splash = dews.length ? many(root, drop(), water(), 24, { shade: false }) : null,
      falls = dews.map(() => 9);
    for (const d of dews) {
      put(root, thread([[d.u - 0.35, d.y + 9, -0.8], [d.u - 0.1, d.y + 3, -0.4], [d.u + 0.04, d.y + 1, -0.05], [d.u, d.y + 0.16, 0]], (t) => 0.085 - 0.03 * t, { step: 0.3 }), yarn('#b88f6a', 3)); // prettier-ignore
      for (let i = 0; i < 4; i++) put(root, thread([[d.u, d.y + 0.35, 0], [d.u + 0.09 * (i - 1.5), d.y + 0.2, 0.05 * (i % 2)], [d.u + 0.13 * (i - 1.5), d.y + 0.02, 0.08 * (i % 2)]], (t) => 0.026 * (1.1 - t), { step: 0.08, sides: 4 }), yarn('#d8b88c', 3)); // prettier-ignore
    }
    // ---- the ball at his heels, and the end it pulls at
    const balls = (seen.ravels ?? []).map(() => ({
      g: ballOfYarn(root),
      end: line(root, undefined, { n: 30 }),
      away: 0,
    }));
    const far = (seen.eye ?? []).map((e) => lonely(root, e)),
      also = seen.also?.(K, root, w);
    let beat = -1;
    return (w: World, f: Frame) => {
      now = w;
      const h = w.hero,
        fluff = fluffOf(w),
        onBeat = f.beat !== beat;
      beat = f.beat;
      undone(gone);
      for (const { g, id } of moved)
        if (id) {
          const G = w.groups[id];
          g.position.set(G?.du ?? 0, G?.dy ?? 0, 0);
          g.visible = (G?.dy ?? 0) > -50;
        }
      const { half, tall } = measuresOf(h.size);
      for (const e of f.events) {
        if (e.type !== 'shed' && e.type !== 'fluff') continue;
        const n = e.type === 'shed' ? 26 : 5;
        for (let i = 0; i < n; i++) {
          const a = rnd(i + f.t) * 6.28,
            v = (e.type === 'shed' ? 2.4 : 1.2) + 3 * rnd(i * 3 + f.t),
            b = bits[next++ % bits.length];
          b.x = h.u + Math.cos(a) * half * 0.7;
          b.y = h.y + 0.5 * tall + Math.sin(a) * tall * 0.4;
          b.z = 0.6 * (rnd(i * 5 + f.t) - 0.3);
          b.vx = Math.cos(a) * v;
          b.vy = Math.abs(Math.sin(a)) * v;
          b.t = 0;
          b.r = 0.1 + 0.14 * rnd(i);
        }
      }
      loose.begin();
      for (const [i, b] of bits.entries()) {
        if (b.t > 2) continue;
        b.t += f.dt;
        b.vx = b.vx * (1 - 3 * f.dt) + (w.flags.windx ?? 0) * f.dt * 1.5;
        b.vy = b.vy * (1 - 3 * f.dt) - 1.1 * f.dt;
        b.x += b.vx * f.dt;
        b.y += b.vy * f.dt;
        // it rocks as it comes down, like anything that weighs nothing
        const s = b.r * Math.min(1, (2 - b.t) * 1.6);
        loose.add(b.x + 0.12 * Math.sin(b.t * 5 + i), b.y, b.z, s * 1.2, s * 0.9, s, 0.5 * Math.sin(b.t * 5 + i) + i);
      }
      loose.end();
      coat.begin();
      if (fluff > 0.05 && h.mode !== 'lost') {
        const high = tall * (1 - 0.6 * h.squash),
          big = (0.5 + 0.5 * tall) * (0.45 + 0.55 * Math.min(1, fluff * 1.3)),
          jig = Math.floor(f.beat / 2),
          // it trails after him
          lagX = Math.max(-0.12, Math.min(0.12, -0.02 * h.vx)),
          lagY = Math.max(-0.14, Math.min(0.14, -0.02 * h.vy));
        for (let i = 0; i < 27; i++) {
          if (rnd(i + 2) > fluff * 1.5) continue;
          // three rows: round his feet, the collar, and a crest behind his eyes
          const row = i < 12 ? 0 : i < 22 ? 1 : 2,
            [from, n, up, wide, r] = [[0, 12, 0.17, 1.2, 0.27], [12, 10, 0.46, 1.32, 0.255], [22, 5, 0.76, 0.86, 0.23]][row], // prettier-ignore
            // (open toward us: that is where his face is)
            open = [0.5, 1.15, 1.9][row],
            a = 1.5708 + open + ((i - from + 0.5) / n) * (6.2832 - 2 * open),
            c = Math.cos(a),
            s = Math.sin(a),
            // (nor beside his mouth, when he looks that way)
            k =
              (row < 2 && c * h.face > 0.5 && s > -0.35 ? 0 : 1) *
              r *
              big *
              (0.86 + 0.28 * rnd(i * 3) + 0.05 * Math.sin(jig * 2.3 + i * 1.9));
          if (k) coat.add(h.u + c * half * wide + lagX * (1 + up), h.y + up * high + lagY * (0.4 + up), s * half * 1.05, k * 1.12, k, k, i * 1.3 + 0.12 * Math.sin(jig + i), i * 2.1); // prettier-ignore
        }
      }
      coat.end();
      // he goes through it: it gives way
      if (onBeat)
        for (const q of heaps) {
          const inIt = Math.abs(h.u - q.t.u) < q.t.w / 2 + 0.4 && Math.abs(h.y - q.t.y) < 0.8,
            to = inIt ? 0.86 + 0.05 * Math.sin(f.beat * 2.2) * Math.min(1, Math.abs(h.vx)) : 1;
          q.m.m.scale.y = to;
          q.m.m.position.y = q.t.y * (1 - to);
        }
      blow?.(w, f.beat);
      if (drops) {
        drops.begin();
        splash.begin();
        for (const [i, d] of dews.entries()) {
          const { swell, y } = dewOf(d, w.t),
            hangs = y === null,
            r = hangs ? 0.06 + DEW_WIDE * 0.92 * swell : DEW_WIDE,
            shake = swell > 0.6 ? 0.05 * Math.sin(f.beat * 2.6) : 0;
          if (!hangs) falls[i] = 0;
          else falls[i] += f.dt;
          if (!hangs || swell > 0.03)
            drops.add(d.u + shake, y ?? d.y + 0.12 - r * 0.95, 0.05, r * (hangs ? 1 : 0.84), r * (hangs ? 1 : 1.22), r, shake * 2); // prettier-ignore
          // it bursts into eight little ones
          const t = falls[i];
          if (t < 0.5)
            for (let k = 0; k < 8; k++) {
              const a = (k - 3.5) * 0.36,
                s = 0.085 * (1 - t * 1.6) * (0.7 + 0.6 * rnd(k));
              if (s > 0) splash.add(d.u + Math.sin(a) * 2.2 * t * (1 + rnd(k)), d.to + 0.1 + Math.cos(a) * 3 * t - 7 * t * t, 0.3 * rnd(k + 3), s); // prettier-ignore
            }
        }
        drops.end();
        splash.end();
      }
      balls.forEach((q, k) => {
        const r = seen.ravels[k],
          front = frontOf(w, r),
          done = front !== null && front >= endOf(r);
        // all wound up: it rolls away into the depth, unless the place has something better to do with it
        q.away = done ? q.away + f.dt : 0;
        const away = q.away,
          { g } = q;
        g.visible = front !== null && (!done || (!r.keeps && away < 1.6));
        if (!g.visible) return q.end();
        let next = r.parts[r.parts.length - 1];
        for (const p of r.parts)
          if (p.path[1][0] > front + 0.35 && !isGone(w, p.id)) {
            next = p;
            break;
          }
        const part = (front - startOf(r)) / (endOf(r) - startOf(r)),
          size = 0.55 + 1.15 * Math.sqrt(part),
          x = front - 0.1,
          y = next.path[0][1] + size + 2.5 * away - 7 * away * away;
        // it hops over the stitches it eats
        const hop = away || !part ? 0 : 0.07 * Math.abs(Math.sin(f.beat * 1.6));
        g.scale.setScalar(size);
        g.position.set(x, y + hop, -0.35 - 5 * away);
        g.rotation.z = -(front - startOf(r)) / size;
        g.rotation.x = -4 * away;
        // the end it pulls out of the road, in the crimps it had there
        if (away) q.end();
        else
          q.end(next.path[0][0], next.path[0][1] - 0.12, x + size * 0.3, y - size * 0.9, 0.05, 0.12, 0.07, 0.75, 0.35);
      });
      if (onBeat) for (const l of far) l(w, f);
      also?.(w, f);
    };
  };
