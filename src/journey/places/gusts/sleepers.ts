/**
 * The ones that breathe the wind. Woolly and enormous, each with one heavy lid, a bare soft nose, and a bubble of fluff that swells at it between two breaths.
 *   two that lie behind the road and blow along it      one that lies in the chasm on its back, both nostrils up      pores of others that lie under the hill
 *   and the biggest: he stands on its nose. Fluff tickles. It wrinkles up, holds its breath three times, and sneezes; then it looks after him for a moment, puzzled, and is asleep again
 * They stir when somebody comes down hard near them: the lid goes up a finger wide, and down.
 */
// @ts-nocheck
import { CircleGeometry, Group, MeshBasicNodeMaterial } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { eye } from '../../felt/eye';
import { breathOf } from '../../felt/rules';
import { blend, fleece, once, put, rnd, strips, tuft, WOOL } from '../../felt/wool';
import { boulder, join, strand, v3 } from '../../sculpt';
import { lock } from '../../felt/combed';
import { bumps, melt, net, skinned, step } from '../../worlds/field';
import { colours, lay, over } from '../../worlds/shapes';
import { skin } from '../../worlds/skin';
import { GUSTS, NOSE, SNEEZE, sneezeOf } from './level';

const [CREAM, BLUE, SLATE, ROSE, BLUSH, DARK, SAND, PLUM, LEATHER] = colours('#e6d6bd', '#93a0ad', '#66707f', '#c58478', '#dba593', '#2b1418', '#bda68b', '#6b4650', '#95686a'); // prettier-ignore
/** The dark at the back of a nostril: no light gets that far. */
const dark = (root, x, y, z, r) => {
  const m = put(root, once('disc', () => new CircleGeometry(1, 24)), once('dark', () => new MeshBasicNodeMaterial({ color: '#1a0a0e' })), false); // prettier-ignore
  m.position.set(x, y, z);
  m.scale.setScalar(r);
  return m;
};
const LID = '#c9b7a6',
  HEM = '#d8958a';
/** Wool; and where it is bare, soft skin like the inside of a hand. */
const cover = () =>
  once('sleeper', () =>
    skin(
      { layer: 'felt', size: 4.4, rough: 1, bump: 0, own: 0.1, contrast: 0.95 },
      { layer: 'skin', size: 1.6, rough: 0.72, bump: 1, own: 0.15, contrast: 0.8 },
      { local: true, fuzz: { color: '#ffe8d4', power: 0.3 } },
    ),
  );
/** A blanket of its own: dusty blue and cream, so that one tells it from the hills. */
const wool = (x, y, z, ny, o, s = 1) => {
  const b = Math.sin((x * 0.21 - y * 0.12 + z * 0.1 + 0.5 * bumps(x * 0.3, y * 0.3, z * 0.3)) * 6.28 * s),
    l = lock(x * 1.1, y * 1.1, z * 1.1);
  lay(o, BLUE, CREAM, step(-0.25, 0.15, b + 0.4 * bumps(x * 1.4, y * 0.6, z * 1.4)));
  over(o, SLATE, 0.5 * (1 - step(0.05, 0.6, l)) * (1 - step(-0.25, 0.15, b)));
  over(o, SAND, 0.6 * (1 - step(0.05, 0.6, l)) * step(-0.25, 0.15, b));
  over(o, CREAM, 0.5 * step(0.5, 0.95, ny));
  o.mix = 0;
};
const comb = (x, y, z) => 0.24 * (lock(x * 1.1, y * 1.1, z * 1.1) - 0.5) + 0.14 * bumps(x * 0.9, y * 0.9, z * 0.9);
const ball = (x, y, z, a, b, c) => (Math.hypot(x / a, y / b, z / c) - 1) * Math.min(a, b, c);
/** Long fine lashes on the hem of a lid of radius 1. */
const lashes = () =>
  once('lashes', () =>
    strips(
      Array.from({ length: 34 }, (_, i) => {
        const a = 0.35 + (2.44 * (Math.floor(i / 2) + 0.4 * rnd(i))) / 17,
          l = 0.34 + 0.2 * rnd(i + 5),
          c = Math.cos(a),
          s = Math.sin(a);
        return {
          p: [0, 0.4, 0.75, 1].map((t) => v3(c * (1.16 + l * t), -0.05 - l * 0.75 * Math.sin(t * 1.9), s * (1.16 + l * t))), // prettier-ignore
          n: [0, 1, 2, 3].map(() => v3(c * 0.5, 0.5, s)),
          w: (t) => 0.034 * (1.1 - t),
          dark: 0.5,
        };
      }),
    ),
  );
function lidded(root, x, y, z, r) {
  const its = eye(root, r, { ring: '#8f9fae', lid: LID, hem: HEM, cover: cover() });
  its.g.position.set(x, y, z);
  put(its.upper, lashes(), fleece('#a98a78', 0.4), false);
  return its;
}
/** A ring round a pore, lying flat (its opening up): thick lips of bare skin, a fringe of wool round them, and the dark. */
const pore = () =>
  once('pore', () => {
    const ring = strand(Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 6.283) * 0.86, 0.05 + 0.03 * Math.sin(i * 2), Math.sin((i / 16) * 6.283) * 0.72]), 0.2, { sides: 10, step: 0.14, closed: true, bark: 0.35 }), // prettier-ignore
      hole = boulder([0.8, 0.05, 0.68], { detail: 18, rough: 0.02 }).translate(0, 0.05, 0);
    return join([
      blend(ring, '#a9645c', '#e2ab9c', (x, y) => Math.min(1, Math.max(0, 0.3 + y * 5)), () => 1), // prettier-ignore
      blend(hole, '#2b1418', '#2b1418', undefined, () => 1),
    ]);
  });
const fringe = () =>
  once('fringe', () =>
    strips(
      Array.from({ length: 220 }, (_, i) => {
        const a = ((i + rnd(i + 9)) / 220) * 6.283,
          l = 0.12 + 0.34 * rnd(i),
          c = Math.cos(a),
          s = Math.sin(a);
        return {
          p: [0, 0.5, 1].map((t) =>
            v3(c * (1 + l * t), 0.02 + (0.03 + 0.14 * rnd(i + 3)) * Math.sin(t * 2.2), s * (0.86 + l * t)),
          ),
          n: [0, 1, 2].map((k) => v3(c * 0.3 * k, 1, s * 0.4).normalize()),
          w: (t) => 0.017 * (1.05 - t),
          dark: 0.8,
        };
      }),
    ),
  );

/** One that lies behind the road and blows along it, to the right. */
const loaf = () =>
  once('loaf', () => {
    const f = (x, y, z) =>
        melt(
          melt(
            ball(x + 1.9, y - 0.2, z + 0.3, 2.7, 2.35, 1.8),
            ball(x - 0.55, y + 0.15, z - 0.25, 1.95, 1.75, 1.6),
            0.7,
          ),
          // a paw under its chin
          ball(x - 1.3, y + 1.45, z - 1.2, 1.25, 0.5, 0.65),
          0.3,
        ) -
        // (smooth where its nose sits on it)
        comb(x, y, z) * step(1.0, 1.9, Math.hypot(x - 1.9, y, z - 0.8)),
      g = net(f, [-5, -2.6, -2.6], [3, 3, 2.6], 0.2);
    return skinned(g, f, (x, y, z, nx, ny, nz, o) => wool(x, y, z, ny, o), 0.7);
  });
/** A button of dark leather, short and wide, with two holes one can look into. */
const snout = () =>
  once('snout', () => {
    // one hole toward us, one at its other end; each with a rim
    const at = (x, y, z) => [Math.hypot(x - 0.42, (y + 0.05) * 1.15), Math.hypot(z + 0.1, (y + 0.05) * 1.15)],
      hole = (x, y, z) => {
        const [a, b] = at(x, y, z);
        return Math.min(Math.max(a - 0.3, 0.45 - z), Math.max(b - 0.24, 0.6 - x));
      },
      f = (x, y, z) => {
        let d = ball(x, y, z, 1.0, 0.86, 1.0) - 0.035 * bumps(x * 4, y * 4, z * 4);
        const [a, b] = at(x, y, z);
        d = melt(d, Math.hypot(a - 0.4, z - 0.88) - 0.13, 0.16);
        d = melt(d, Math.hypot(b - 0.32, x - 0.92) - 0.11, 0.14);
        return Math.max(d, -hole(x, y, z));
      },
      g = net(f, [-1.3, -1.2, -1.4], [1.6, 1.2, 1.4], 0.1);
    return skinned(g, f, (x, y, z, nx, ny, nz, o) => {
      lay(o, PLUM, LEATHER, step(-0.3, 0.8, ny + 0.4 * bumps(x * 2, y * 2, z * 2)));
      over(o, DARK, step(0.09, 0.0, hole(x, y, z)));
      o.mix = 1;
    }, 0.6); // prettier-ignore
  });
function blower(root, x, y, side, z) {
  const g = new Group(),
    body = put(g, loaf(), cover()),
    nose = put(g, snout(), cover());
  g.position.set(x, y, z);
  g.scale.x = side;
  root.add(g);
  dark(nose, 0.42, -0.05, 0.72, 0.31);
  dark(nose, 0.76, -0.05, -0.1, 0.24).rotation.y = Math.PI / 2;
  const its = lidded(g, 0.75, 0.62, 1.42, 0.68),
    // lips under its nose, asleep
    lips = put(g, blend(strand([[0.8, -0.78, 1.95], [1.4, -0.95, 1.78], [2.0, -0.88, 1.3], [2.35, -0.76, 0.7]], (t) => 0.11 * Math.sin(0.5 + 2.2 * t), { sides: 8, step: 0.12, bark: 0.3 }), '#c58478', '#c58478', undefined, () => 1), cover()), // prettier-ignore
    bubble = put(g, tuft('mid'), fleece(WOOL), false);
  return { g, body, nose, its, lips, bubble, x, y };
}

/** The biggest, seen from the side: its nose is a road. Its middle: the end of the nose, on top. */
const FACE = {
  head: () => {
    const f = (x, y, z) => {
      let d = ball(x + 8.2, y + 1.2, z + 3.6, 4.6, 4.4, 2.5); // the skull, behind the road
      d = melt(d, ball(x + 8.3, y - 2.2, z + 2.7, 2.7, 1.25, 1.75), 0.6); // its forehead
      d = melt(d, ball(x + 5.2, y + 5.6, z + 1.9, 4.2, 3.2, 2.9), 0.9); // a cheek that hangs
      // its chest, all the way down
      d = melt(d, Math.max(Math.abs(x + 4.4) - 3.4, Math.abs(z + 1.2) - 2.1, y + 7) + 0.25 * Math.sin(y * 0.7), 1.2);
      d -= 0.75 * comb(x * 0.7, y * 0.7, z * 0.7);
      // free where he goes
      return z > -2 ? Math.max(d, y + 0.35 + 0.35 * step(-7.5, -5, x)) : d;
    };
    return skinned(net(f, [-13.2, -22, -6.6], [0.6, 4, 2.4], 0.34), f, (x, y, z, nx, ny, nz, o) => {
      wool(x, y, z, ny, o, 0.6);
      // it is thinner round its eye, and pink
      over(o, BLUSH, 0.6 * step(1.9, 1.2, Math.hypot(x + 8.4, y - 1.4, z + 1.7)));
    }, 0.8); // prettier-ignore
  },
  /** A woolly bridge, and at its end a pad of dark leather, turned up, with a hole one could sleep in. */
  nose: () => {
    // a comma, as deep as an arm: from where one sees it, it is dark all through
    const ringAt = (x, y) => Math.hypot((x + 1.05) * 0.85, (y + 1.85) * 1.15 + (x + 1.05) * 0.3),
      hole = (x, y, z) => Math.max(ringAt(x, y) - 0.6, 0.9 - z),
      pad = (x, y, z) => ball(x + 1.55, y + 1.65, z, 2.25, 1.85, 2.3) - 0.05 * bumps(x * 2.4, y * 2.4, z * 2.4),
      bridge = (x, y, z) => {
        const q = [Math.abs(x + 4.6) - 1.6, Math.abs(y + 1.5 + 0.25 * (x + 6)) - 0.8, Math.abs(z) - 0.9];
        return Math.hypot(...q.map((v) => Math.max(0, v))) + Math.min(0, Math.max(...q)) - 0.95 - 0.9 * comb(x * 0.9, y * 0.9, z * 0.9); // prettier-ignore
      },
      f = (x, y, z) => {
        let d = melt(bridge(x, y, z), pad(x, y, z), 0.22);
        d = Math.max(melt(d, Math.hypot(ringAt(x, y) - 0.8, (z - 2.12) * 0.8) - 0.24, 0.3), -hole(x, y, z));
        return Math.max(d, y + 0.02 * bumps(x * 2, 0, z * 2)); // flat on top: he walks there
      };
    return skinned(net(f, [-7.6, -4.4, -2.8], [1, 0.3, 2.9], 0.17), f, (x, y, z, nx, ny, nz, o) => {
      const leather = step(0.12, -0.08, pad(x, y, z) - bridge(x, y, z)),
        down = step(0.6, 0.9, ny) * step(-0.5, 0, y);
      wool(x, y, z, ny, o, 0.6);
      over(o, PLUM, leather);
      over(o, LEATHER, leather * step(-0.2, 0.9, ny + 0.4 * bumps(x, y, z)));
      over(o, DARK, step(0.14, 0.0, hole(x, y, z)));
      over(o, CREAM, 0.92 * down); // where one can stand it is pale, like everywhere here
      o.mix = leather * (1 - 0.85 * down);
    }, 0.6); // prettier-ignore
  },
  jaw: () => {
    const f = (x, y, z) =>
      Math.max(melt(ball(x + 2.3, y, z, 2.7, 1.0, 1.75), ball(x + 0.6, y + 0.1, z - 0.2, 1.0, 0.72, 1.2), 0.3) - 0.06 * bumps(x * 1.8, y * 1.8, z * 1.8), y - 0.42 - 0.2 * Math.cos(x)); // prettier-ignore
    return skinned(net(f, [-5.4, -1.4, -2.1], [0.9, 1, 2.1], 0.19), f, (x, y, z, nx, ny, nz, o) => {
      wool(x, y, z, 0, o, 0.6);
      const lip = step(0.0, 0.4, y) * step(-3, -1.4, x);
      over(o, ROSE, lip);
      o.mix = lip;
    }, 0.6); // prettier-ignore
  },
};
function giant(root) {
  const g = new Group();
  g.position.set(NOSE.u1, NOSE.y, 0);
  root.add(g);
  const head = put(g, FACE.head(), cover()),
    // both turn on where they grow out of its face
    nose = new Group(),
    jaw = new Group();
  nose.position.x = -7;
  g.add(nose);
  put(nose, FACE.nose(), cover()).position.x = 7;
  dark(nose, 5.95, -1.6, 1.75, 0.74);
  jaw.position.set(-4.4, -3.9, 0);
  g.add(jaw);
  put(jaw, FACE.jaw(), cover()).position.set(4, -0.15, 0.1);
  const gape = put(g, blend(boulder([2.1, 0.95, 1.2], { detail: 20, rough: 0.05 }), '#2b1418', '#6d3338', (x) => Math.max(0, -x * 0.4)), cover(), false); // prettier-ignore
  gape.position.set(-2.6, -3.75, 0.1);
  // hairs in its nose, that is where it itches
  const itch = put(nose, strips(Array.from({ length: 16 }, (_, i) => {
    const a = i * 0.9, l = 0.5 + 0.35 * rnd(i);
    return { p: [0, 0.5, 1].map((t) => v3(5.95 + 0.4 * Math.cos(a) + 0.7 * l * t, -1.85 + 0.3 * Math.sin(a) - 0.35 * t * t, 1.75 + 0.9 * l * t)), n: [0, 1, 2].map(() => v3(0.3, 0.6, 0.7)), w: (t) => 0.026 * (1.1 - t), dark: 0.8 }; // prettier-ignore
  })), fleece(WOOL), false), // prettier-ignore
    its = lidded(g, -8.4, 1.5, -1.75, 1.35),
    brow = put(g, blend(join([0, 1, 2, 3].map((i) => strand([[-1.5 + 0.2 * i, -0.1 + 0.1 * i, 0.1], [-0.3, 0.32 + 0.1 * i, 0.4 - 0.1 * i], [1.35 - 0.1 * i, -0.05 + 0.12 * i, 0]], (t) => 0.24 * Math.sin(0.45 + 2.3 * t), { sides: 8, step: 0.2, bark: 0.4, seed: i }))), '#a8957e', '#f1e6d2', (x, y) => Math.min(1, Math.max(0, 0.4 + y)), () => 0), cover()), // prettier-ignore
    bubble = put(g, tuft('mid'), fleece(WOOL), false);
  return { g, head, nose, jaw, gape, itch, its, brow, bubble };
}

/** In the chasm: on its back, both nostrils up, its eye between them. */
const upturned = () => {
  const [a, b] = [GUSTS.one, GUSTS.two].map((g) => (g.u0 + g.u1) / 2 - 53),
    f = (x, y, z) => {
      let d = ball(x, y + 5.9, z + 0.9, 7.4, 4.2, 3.4);
      // one broad snout with two swellings, so that they are nostrils and not two holes
      d = melt(d, ball(x, y + 2.6, z, 4.6, 2.0, 1.7), 0.8);
      for (const u of [a, b]) d = melt(d, ball(x - u, y + 2.2, z, 2.15, 2.3, 1.9), 0.9);
      return Math.max(d - 0.9 * comb(x, y, z) * step(-0.25, -0.9, y), y + 0.08);
    };
  return skinned(net(f, [-7.6, -7, -4.4], [7.6, 0.4, 2.7], 0.3), f, (x, y, z, nx, ny, nz, o) => {
    wool(x, y, z, 0, o, 0.8);
    const bare = 0.8 * step(-0.75, -0.2, y + 0.4 * bumps(x * 1.5, y * 1.5, z * 1.5));
    over(o, BLUSH, bare);
    o.mix = bare;
  }, 0.7); // prettier-ignore
};

/** Where its nostrils are. Behind his way, so that one sees whose breath that is, and falls past it. */
const CHASM = { y: 2.7, z: -4.4 };
export function sleepers(K, root: Group) {
  put(root, upturned(), cover()).position.set(53, CHASM.y, CHASM.z);
  const lowEye = lidded(root, 53, CHASM.y - 2.3, CHASM.z + 2.3, 1.15),
    pores = [
      [GUSTS.up, 0.02],
      [GUSTS.chimney, 6.42],
      [GUSTS.one, CHASM.y, CHASM.z],
      [GUSTS.two, CHASM.y, CHASM.z],
    ].map(([g, y, z = 0]) => {
      const m = new Group();
      put(m, pore(), cover());
      put(m, fringe(), fleece('#e6c3a4', 0.3), false);
      m.position.set((g.u0 + g.u1) / 2, y, z);
      root.add(m);
      return { g, m };
    }),
    blowers = [
      [GUSTS.behind, blower(root, -1.6, 1.95, 1, -3.6)],
      [GUSTS.front, blower(root, 31.8, 1.95, -1, -3.7)],
    ],
    big = giant(root),
    /** how far each lid is up just now, for how long still */ stirs = [0, 0, 0];
  let was = -1;
  const swell = (b, breath, f, x, y, z, r) => {
    // between two breaths a bubble grows at its nose; the next one blows it away
    const k = breath.power > 0 ? 0 : 0.35 + 0.65 * breath.warn + 0.06 * Math.sin(f.beat * 0.7);
    b.visible = k > 0;
    b.position.set(x + r * k * 0.7, y, z);
    b.scale.setScalar(Math.max(0.01, r * k));
    b.rotation.z = Math.floor(f.beat / 3) * 0.4;
  };
  return (w: World, f: Frame) => {
    const h = w.hero;
    for (const e of f.events)
      if ((e.type === 'slam' || (e.type === 'land' && (e.power ?? 0) > 0.55)) && e.u !== undefined) {
        if (Math.abs(e.u + 1.6) < 6) stirs[0] = 20;
        if (Math.abs(e.u - 31.8) < 6) stirs[1] = 20;
        if (Math.abs(e.u - 53) < 9) stirs[2] = 20;
      }
    if (f.beat === was) return;
    was = f.beat;
    const peek = (i, its, dx, dy) => {
      stirs[i] = Math.max(0, stirs[i] - 1);
      const s = stirs[i];
      its.set(dx, dy, s ? (s > 17 ? 0.75 : s > 4 ? 0.42 : 0.8) : 1, 0.4);
    };
    for (const { g, m } of pores) {
      if (Math.abs(h.u - m.position.x) > 26) continue;
      const b = breathOf(g, w.t),
        jig = f.beat % 2 ? 1 : -1;
      // it purses its lips, and then: hoo
      m.scale.set(
        1 - 0.16 * b.warn + 0.2 * b.power + 0.02 * jig * b.power,
        1 + 0.9 * b.warn + 0.7 * b.power + 0.12 * jig * b.power,
        1 - 0.2 * b.warn + 0.16 * b.power,
      );
    }
    blowers.forEach(([g, q], i) => {
      if (Math.abs(h.u - q.x) > 28) return;
      const b = breathOf(g, w.t),
        s = Math.sign(q.g.scale.x),
        jig = f.beat % 2 ? 1 : -1,
        slow = 0.012 * Math.sin(w.t * 1.4 + i);
      // it draws breath: up and back; then lets go: long and flat
      q.g.scale.set(s * (1 + slow + 0.03 * b.power - 0.02 * b.warn), 1 - slow + 0.12 * b.warn - 0.07 * b.power, 1 + 0.05 * b.warn); // prettier-ignore
      q.nose.position.set(1.85 + 0.22 * b.power - 0.2 * b.warn, -0.12 + 0.1 * b.warn, 0.75);
      q.nose.scale.set(1 + 0.2 * b.power - 0.12 * b.warn, 1 - 0.08 * b.power + 0.14 * b.warn + 0.02 * jig * b.power, 1);
      q.nose.rotation.z = 0.12 * b.warn - 0.06 * b.power;
      q.lips.position.y = -0.06 * b.warn;
      swell(q.bubble, b, f, 2.7, -0.1, 1.5, 0.55);
      peek(i, q.its, Math.max(-0.8, Math.min(0.8, (s * (h.u - q.x)) / 4)), -0.3);
    });
    if (Math.abs(h.u - 53) < 24) peek(2, lowEye, Math.max(-0.7, Math.min(0.7, (h.u - 53) / 6)), 0.7);
    if (Math.abs(h.u - NOSE.u1) < 40) face(big, w, f, swell);
  };
}
/** Ah. Ah. AH: and out with it. */
function face(q, w: World, f: Frame, swell) {
  const t = sneezeOf(w),
    jig = f.beat % 2 ? 1 : -1,
    slow = Math.sin(w.t * 1.1);
  let nx = 1 - 0.012 * slow,
    ny = 1 + 0.03 * slow,
    jaw = 0.02 + 0.02 * slow,
    lift = 0,
    lid = 1,
    brow = 0,
    wide = 0.4,
    x = 0,
    y = -0.4;
  q.bubble.visible = false;
  if (t <= 0) {
    const p = (w.t % 5) / 5;
    swell(q.bubble, { power: p > 0.62 ? 1 : 0, warn: p / 0.62 }, f, -1.3, -1.95, 2.8, 0.85);
  } else if (t < SNEEZE.at) {
    // each time further back, and held there
    const n = SNEEZE.ahs.filter((a) => t > a).length,
      last = SNEEZE.ahs[n - 1] ?? 0,
      k = Math.min(1, (t - last) / 0.18);
    nx = 1 - (0.035 * n + 0.01 * jig * k);
    ny = 1 + 0.07 * n * k;
    jaw = 0.12 * n * k;
    lift = 0.14 * n * k;
    lid = n === 3 ? 0.2 : 0.72 - 0.1 * n;
    brow = 0.35 * n;
    wide = 0.24;
    y = -0.7;
    x = 0.7;
  } else {
    const s = t - SNEEZE.at;
    if (s < 0.5) [nx, ny, jaw, lift, lid, brow] = [1.16 + 0.03 * jig, 0.8, 0.5, -0.35, 1.15, -0.5];
    else {
      // who was that? It looks after him, and forgets
      const k = Math.min(1, (s - 0.5) / 0.5),
        tired = Math.max(0, (s - 2) / 1.4);
      [nx, ny, jaw, lid, brow, wide] = [1 + 0.05 * (1 - k), 0.95 + 0.05 * k, 0.12 * (1 - tired), -0.1 + 1.1 * Math.min(1, tired), 0.8 * (1 - tired), 0.26 + 0.12 * tired]; // prettier-ignore
      [x, y] = [0.85, 0.25];
    }
  }
  q.nose.scale.set(nx, ny, 1);
  q.jaw.rotation.z = -jaw;
  q.gape.scale.setScalar(0.72 + 0.5 * jaw);
  q.itch.rotation.z = t > 0 && t < SNEEZE.at ? 0.05 * jig : 0;
  q.head.rotation.z = lift * 0.06;
  q.its.set(x, y, lid, wide);
  q.its.g.position.y = 1.5 + 0.35 * lift;
  q.brow.position.set(-8.4, 2.72 + 0.4 * lift + 0.2 * brow, -0.85);
  q.brow.rotation.z = 0.12 * brow;
}
