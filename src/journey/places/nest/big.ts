/** How the big one shows what is the matter with it. Asleep with a bubble of fluff at its lips, woken, greedy, out of breath, dizzy, wound up a turn more each time; and at last a soft round ball that is glad. And its nest of rolled wool, the loop it is pulled up by, and the hollow it sat in. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { burrView, swirl } from '../../felt/burr-view';
import { BURR, burrOf } from '../../felt/burrs';
import { burl } from '../../felt/knit';
import { blend, fleece, line, many, put, rnd, tuft, WOOL } from '../../felt/wool';
import { homeOf } from '../../level/cup';
import { join, strand } from '../../sculpt';
import { bumps, net, skinned, step } from '../../worlds/field';
import { colours, lay, over } from '../../worlds/shapes';
import { skin } from '../../worlds/skin';
import { AWAY, BIG, C, isAwake, isBound, isReeling, isWon, LOOP, pulledOf, REELS, roundOf, ROUNDS } from './boss';
import { GUARD } from './level';

const [COCOA, CLAY, DUST, DARK] = colours('#a86a62', '#c4877a', '#d8bca4', '#6d4444');
/** Rolls of wool laid round and round, as whoever lives here has wound them. */
function walls(root: Group) {
  const A = 14.6,
    B = 11.4,
    at = (x, y) => {
      const X = (x - C.u) / A,
        Y = (y + 0.5) / B;
      return [(Math.hypot(X, Y) - 1) * B, Math.atan2(Y, X)];
    },
    roll = (r, a, z) => {
      const s = r * 0.72 + z * 0.3 + a * 1.6 + 0.5 * bumps(a * 3, r * 0.4, z * 0.4),
        k = Math.abs((((s % 1) + 1) % 1) - 0.5) * 2;
      return 1 - k * k;
    },
    f = (x, y, z) => {
      const [r, a] = at(x, y),
        // a bowl: the further back, the closer in
        wall = Math.hypot(Math.max(0, 1.4 - r) * 1, (z + 7.4) / 1.4) - 1.7 - 0.5 * bumps(x * 0.3, y * 0.3, z * 0.3);
      return wall * 0.8 - 0.5 * (roll(r, a, z) - 0.4) - 0.1 * bumps(x * 1.7, y * 1.7, z * 1.7);
    },
    paint = (x, y, z, nx, ny, nz, o) => {
      const [r, a] = at(x, y),
        k = roll(r, a, z);
      lay(o, COCOA, CLAY, step(-0.4, 0.5, bumps(a * 2.2, r * 0.5, 3)));
      over(o, DUST, 0.8 * step(0.1, 0.5, bumps(a * 1.4 + 5, r * 0.7, 9)));
      over(o, DARK, 0.75 * (1 - step(0.05, 0.6, k)));
      o.mix = 0;
    },
    g = skinned(net(f, [C.u - 18.5, -2, -10], [C.u + 18.5, 15, -4], 0.36, (x, y) => (at(x, y)[0] < -3.5 ? 9 : 0)), f, paint, 0.7); // prettier-ignore
  put(root, g, skin({ layer: 'felt', size: 2.6, rough: 1, bump: 0.9, own: 0.1, contrast: 0.9 }, { layer: 'felt', size: 3, rough: 1 }, { fuzz: { color: '#ffe0d0', power: 0.6 } }), false); // prettier-ignore
}

export function big(K, root: Group, w: World) {
  walls(root);
  // the hollow, and its soft rim: a wreath of three rolls
  const cup = new Group(),
    lit = TSL.uniform(0),
    wreath = [0, 1, 2].map((q) =>
      blend(
        strand(
          Array.from({ length: 40 }, (_, i) => {
            const a = (i / 40) * 6.2832,
              t = a * 7 + (q * 6.2832) / 3,
              r = 0.98 + 0.1 * Math.cos(t);
            return [Math.cos(a) * r, 0.02 + 0.1 * Math.sin(t), Math.sin(a) * r];
          }),
          0.12,
          { sides: 8, step: 0.12, closed: true, bark: 0.4, seed: q },
        ),
        ['#e8c7a8', '#d89a86', '#f1e4cf'][q],
      ),
    );
  put(cup, join(wreath), fleece('#ffffff', 0.6, lit));
  const down = many(cup, tuft('small'), fleece('#ffffff', 0.6, lit), 18, { still: true });
  down.begin();
  for (let i = 0; i < 18; i++) {
    const a = i * 0.349 + 0.2 * rnd(i);
    down.add(Math.cos(a) * 1.02, 0.06 + 0.06 * rnd(i + 4), Math.sin(a) * 1.02, 0.17 + 0.08 * rnd(i + 9), 0.13, 0.17, a);
  }
  down.end();
  cup.position.set(C.u, 0.04, 0);
  root.add(cup);

  const ropes = [line(root), line(root), line(root)],
    knot = burl(root, LOOP.u, 11.5, 0.6),
    hint = swirl(root, BIG),
    // at its lips while it sleeps
    bubble = put(root, tuft('mid'), fleece(WOOL), false);
  let shreds = null,
    wasPulled = 0;
  const draw = burrView(root, w, 'nest', [GUARD, BIG], {
    little: true,
    more(b, { it }, m, w: World, f: Frame, q) {
      if (b !== BIG) return;
      if (!shreds) {
        // wool that got caught in its thorns, long ago
        shreds = many(it.face, tuft('small'), fleece('#c39a8c', 0.4), 16, { still: true });
        shreds.begin();
        for (let i = 0; i < 26; i++) {
          const y = 1 - (2 * (i + 0.5)) / 26,
            a = i * 2.4 + 0.4,
            r = Math.sqrt(1 - y * y),
            x = Math.cos(a) * r,
            z = Math.sin(a) * r;
          if (z < -0.6 || (z > 0.45 && Math.abs(x) < 0.8)) continue;
          shreds.add(x * 1.02, y * 1.02, z * 1.02, 0.17 + 0.09 * rnd(i), 0.1 + 0.06 * rnd(i + 3), 0.16, a);
        }
        shreds.end();
      }
      const round = roundOf(w),
        jig = f.beat % 2 ? 1 : -1,
        slow = Math.sin(w.t * 1.3);
      bubble.visible = false;
      // every turn stays on it
      q.wound = isBound(w) ? 5 : (round / ROUNDS) * 5 + (m.phase === 'snag' ? (Math.abs(m.turn) / BURR.lap) * (5 / ROUNDS) : 0); // prettier-ignore
      if (isReeling(w)) {
        const left = (w.flags.ne_reels ?? 0) / REELS;
        q.spin = Math.min(1, left * 3);
        q.turn = -40 * left * left;
        q.dx = 0.12 * jig * left;
        [q.lid, q.brow, q.mood] = [left > 0.3 ? -0.2 : 0.7, -1, left > 0.35 ? 'oh' : 'sulk'];
      } else if (isWon(w)) {
        // soft at last. It hangs there and hums
        const breath = 0.035 * slow;
        [q.lid, q.brow, q.mood, q.wide, q.y, q.tilt] = [f.beat % 90 < 24 ? 0.55 : 1, -0.9, 'glad', 0.52, -0.5, 0.1];
        [q.sx, q.sy, q.turn, q.spin] = [1.05 + breath, 1 - breath, 0.1 * Math.sin(w.t * 0.9), 0];
        it.wears(3);
      } else if (isBound(w)) {
        // it cannot move, and wonders who is pulling
        const up = pulledOf(w);
        [q.lid, q.brow, q.mood, q.wide] = [0.55 - 0.45 * up, -1, up > 0.6 ? 'glad' : up > wasPulled ? 'oh' : 'gag', 0.4 + 0.15 * up]; // prettier-ignore
        [q.x, q.y] = up > 0.05 ? [0.55, 0.35] : [0.4, -0.55];
        [q.turn, q.sx, q.sy, q.dx, q.dy, q.spin] = [0.05 * slow, 1, 1, 0, 0, 0];
        wasPulled = up;
      } else if (!isAwake(w)) {
        const t = w.flags.ne_awake ?? 0;
        q.y = -0.1;
        if (!t) {
          [q.lid, q.brow, q.mood, q.sx, q.sy] = [1, -0.5, slow > -0.2 ? 'oh' : 'gag', 1 - 0.03 * slow, 1 + 0.04 * slow];
          const k = 0.25 + 0.75 * Math.max(0, 0.5 + 0.5 * Math.sin(w.t * 1.3 - 0.6));
          bubble.visible = true;
          bubble.position.set(b.u + 0.5 + 0.3 * k, b.y - 0.75 - 0.1 * k, 1.35);
          bubble.scale.setScalar(0.52 * k);
          bubble.rotation.z = Math.floor(f.beat / 3) * 0.3;
        } else if (t < 0.55) [q.lid, q.brow, q.mood, q.sy] = [0.7, 0.5, 'sulk', 0.96]; // hm?
        else if (t < 1.2) [q.lid, q.brow, q.mood, q.wide, q.sy, q.sx] = [-0.3, -0.7, 'oh', 0.2, 1.1, 0.94]; // somebody!
        else [q.lid, q.brow, q.mood, q.wide] = [0.1, 0.9, 'grin', 0.5]; // somebody in a soft coat
      } else if (w.flags.ne_wind && ['rest', 'look', 'chew'].includes(m.phase)) {
        // full of cushions, and out of breath
        const k = Math.sin(w.t * 6);
        [q.sx, q.sy, q.mood, q.lid] = [1.1 + 0.03 * k, 1 - 0.04 * k, k > 0 ? 'oh' : 'chew', 0.5];
      }
    },
  });
  return (w: World, f: Frame) => {
    draw(w, f);
    hint(w, f);
    if (Math.abs(w.hero.u - C.u) > 26) bubble.visible = false;
    cup.visible = isWon(w);
    lit.value = isWon(w) ? 0.12 + 0.6 * homeOf(w) + 0.06 * Math.sin(w.t * 3) : 0;
    const dy = w.groups.ne_loop?.dy ?? AWAY,
      y = LOOP.y + dy;
    knot.g.visible = dy !== AWAY;
    if (dy === AWAY) for (const r of ropes) r();
    else {
      knot.turn(pulledOf(w) * 9);
      ropes[0](LOOP.u - LOOP.w / 2 + 0.05, y, LOOP.u - 0.3, 11.4, 0.055);
      ropes[1](LOOP.u + LOOP.w / 2 - 0.05, y, LOOP.u + 0.3, 11.4, 0.055);
      ropes[2](LOOP.u - 0.2, 11.9, BIG.u, BIG.y + BIG.r * 0.95, 0.06, 0.25, 0, -0.1, -0.7);
    }
  };
}
