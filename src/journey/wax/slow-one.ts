/**
 * The slow one, as seen (what it does: slow.ts). A loaf with a jaw: three rolls and a tail, bark and moss grown on its back where he can stand, and a lower jaw far too big for the rest of it.
 * Sculpted parts, no bones: body, head, jaw, tongue, two eyes that do not agree, feet that hardly reach the ground, a sprout on its rump that always comes last, and the wax that is laid on it.
 * All of it on twos. What it is about to do is seen in its mouth and its lids:
 *   asleep, sniffing, plodding, biting wood (dust on its lips), chewing with its eyes turned up, gaping before it shuts on him, astonished by the taste, ashamed afterwards,
 *   annoyed for a moment when somebody lands on it, stuck under wax, and tucked in for good.
 */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { clamp } from '../../core/math';
import { mossMesh, sit as sits } from '../life/moss';
import { dice, spots } from '../sculpt';
import { bumps, heaps, heightOn, melt, step, type Field } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { ball, egg, lid, made, MINE, pale, put, rod } from './clay';
import { ridesIt, slowOf, TURNS } from './slow';

const [BELLY, SKIN, MAUVE, FOLD, BARK, SILVER, MOSS, DUST, MOUTH, GUM, TONGUE, TOOTH, ROOT] = colours(
  '#d8ab8a', '#b07862', '#7d5751', '#5f362d', '#5d4640', '#a99a87', '#7a7340', '#e8c893', '#3a0f10', '#8f4138', '#c06a5c', '#efe2c0', '#a98a58'); // prettier-ignore
/** Where he stands, looking right: the same line as the rules' (slow.ts). */
const TOP: [number, number][] = [
    [-2.75, 0.2],
    [-2.5, 0.42],
    [-1.7, 0.95],
    [-0.6, 1.28],
    [1.5, 1.24],
  ],
  /** where head and jaw are hinged */ HEAD = [0.3, 0.6, 0],
  JAW = [0.35, 0.45, 0],
  /** its eyes: place, how big, which way they face */ EYES = [
    [1.13, 1.03, 0.98, 0.31, 0.32],
    [1.42, 1.2, -0.62, 0.25, 0.75],
  ];
/** Blotches and freckles, and darker above: nobody has washed it for a while. */
const blotches = (o, x, y, z, high) => {
  over(o, MAUVE, 0.75 * step(-0.15, 0.45, heaps(x * 1.3 + 2, y * 1.3, z * 1.3) + high));
  over(o, FOLD, 0.5 * step(0.28, 0.5, heaps(x * 6, y * 6, z * 6 + 7)));
};
const cut = (a: number, b: number, k: number) => -melt(-a, -b, k);

const wrinkles = (x, y, z) =>
  0.034 * bumps(x * 7 + 2 * bumps(x, y * 2, z), y * 1.6, z * 1.6) + 0.035 * bumps(x * 2, y * 2.4, z * 2);
const body: Field = (x, y, z) => {
  let d = egg(x + 2.0, y - 0.3, z, 0.72, 0.4, 0.68);
  d = melt(d, egg(x + 1.28, y - 0.5, z, 0.68, 0.6, 1), 0.1);
  d = melt(d, egg(x + 0.45, y - 0.58, z, 0.72, 0.71, 1.16), 0.1);
  d = melt(d, egg(x - 0.38, y - 0.58, z, 0.66, 0.68, 1.14), 0.1);
  // what holds the rolls together, under the bark
  d = melt(d, egg(x + 0.6, y - 0.5, z, 1.95, 0.7, 0.72), 0.16);
  if (d > 0.5 || d < -0.4) return d;
  const t = heightOn(TOP, x),
    back = step(0.74, 0.9, y / t + 0.05 * bumps(x * 2, 3, z * 2));
  // plates of bark: each laid over the next one
  const q = (x + 0.16 * bumps(3, y * 2, z * 1.9)) / 0.52,
    p = q - Math.floor(q),
    plate = 0.085 * (1 - p) * step(0, 0.12, p) + 0.03 * bumps(x * 1.4, y * 6, z * 7);
  return d - back * plate - (1 - back) * wrinkles(x, y, z);
};
const bodyPaint = (x, y, z, nx, ny, nz, o) => {
  const t = heightOn(TOP, x),
    back = step(0.74, 0.88, y / t + 0.05 * bumps(x * 2, 3, z * 2) + 0.06 * bumps(x * 5, 1, z * 5));
  lay(o, SKIN, BELLY, step(0.5, 0.1, y + 0.14 * bumps(x * 2, 0, z * 2)));
  blotches(o, x, y, z, step(0.4, 1, y) - 0.45);
  if (back > 0) {
    over(o, BARK, back);
    over(o, SILVER, back * step(0.45, 0.95, ny) * step(-0.5, 0.4, bumps(x * 1.6, 2, z * 6)));
    over(o, MOSS, 0.55 * back * step(0.15, 0.5, heaps(x * 1.1 + 3, y, z * 1.1)));
  }
  o.mix = back;
};
/** A lip: a thick roll round a mouth. e: 1 on the lip. */
const lip = (x, y, z, x0, a, c, high, r) => {
  const e = Math.hypot((x - x0) / a, z / c);
  return Math.hypot((e - 1) * Math.min(a, c), y - high) - r;
};
const skull: Field = (x, y, z) => {
  let d = egg(x - 0.95, y - 0.84, z, 0.86, 0.4, 1.06);
  d = melt(d, egg(x - 1.5, y - 0.85, z, 0.42, 0.3, 0.72), 0.2); // the nose
  // brows, heavy ones
  for (const [ex, ey, ez, r] of EYES) d = melt(d, egg(x - ex + 0.05, y - ey, z - ez, r * 1.35, r * 1.2, r * 1.2), 0.12);
  // (and the holes the eyes sit in)
  for (const [ex, ey, ez, r, turn] of EYES)
    d = cut(
      d,
      r * 1.27 - Math.hypot(x - ex - 0.1 * Math.sin(turn), y - ey + 0.02, z - ez - 0.1 * Math.cos(turn)),
      0.05,
    );
  d = melt(d, lip(x, y, z, 0.98, 0.78, 1.06, 0.66 - 0.1 * step(1.2, 0.3, x), 0.15) + 0.4 * step(0.35, 0, x), 0.1);
  // the roll behind the head
  d = melt(d, egg(x - 0.34, y - 0.7, z, 0.3, 0.5, 1.02), 0.1);
  for (const s of [-1, 1]) d = cut(d, -egg(x - 1.83, y - 0.93, z - 0.33 * s, 0.13, 0.075, 0.1), 0.06); // nostrils
  d = cut(d, -egg(x - 1.02, y - 0.45, z, 0.72, 0.25, 0.95), 0.08);
  return d > 0.3 || d < -0.3 ? d : d - wrinkles(x + 5, y, z) - 0.025 * bumps(x * 3, y * 11, z * 2) * step(1.3, 1.7, x);
};
const headPaint = (x, y, z, nx, ny, nz, o) => {
  lay(o, FOLD, SKIN, step(-0.6, 0.1, heaps(x * 1.8, y * 1.8, z * 1.8)));
  blotches(o, x, y, z, 0.7 * step(0.7, 1.1, y) - 0.45 - 0.5 * step(1.5, 1.8, x));
  over(o, BELLY, 0.65 * step(0.75, 0.6, y) + 0.4 * step(1.3, 1.8, x));
  const inside = step(0.95, 0.8, Math.hypot((x - 1.02) / 0.76, z / 1)) * step(0.76, 0.68, y);
  over(o, MOUTH, inside);
  for (const s of [-1, 1]) over(o, MOUTH, step(0.15, 0.09, Math.hypot(x - 1.83, (y - 0.93) * 1.3, z - 0.33 * s)));
  // the crown is grown over as well
  const top = step(0.72, 0.95, ny) * step(1.35, 0.9, x) * step(1.02, 1.12, y);
  over(o, BARK, top);
  over(o, SILVER, top * step(-0.3, 0.4, bumps(x * 1.6, 2, z * 6)));
  o.mix = top;
};
const jawEdge = (x) => 0.43 + 0.16 * step(0.35, 1.5, x) + 0.05 * step(1.5, 2, x);
const jaw: Field = (x, y, z) => {
  let d = egg(x - 1.0, y - 0.32, z, 1.02, 0.3, 1.2);
  d = melt(d, egg(x - 1.7, y - 0.33, z, 0.46, 0.32, 0.86), 0.22); // the chin
  d = melt(d, lip(x, y, z, 1.0, 1.0, 1.17, jawEdge(x), 0.155) + 0.4 * step(0.2, -0.1, x), 0.12);
  // a fold under the chin
  const fold = Math.abs(y - 0.24 - 0.05 * Math.sin(x * 3));
  d += 0.05 * step(0.07, 0, fold) * step(0.6, 0.9, Math.hypot((x - 1) / 1.05, z / 1.2));
  d = cut(d, -egg(x - 1.05, y - 0.66, z, 0.84, 0.45, 1.0), 0.08);
  return d > 0.3 || d < -0.3 ? d : d - wrinkles(x, y + 9, z);
};
const jawPaint = (x, y, z, nx, ny, nz, o) => {
  const e = Math.hypot((x - 1.0) / 1.0, z / 1.17),
    edge = jawEdge(x);
  lay(o, SKIN, BELLY, step(-0.35, 0.3, heaps(x * 1.8, y * 1.8, z * 1.8) + 0.3 * step(0.1, 0.45, y)));
  blotches(o, x, y, z, -0.55);
  over(o, FOLD, 0.55 * step(0.09, 0, Math.abs(y - 0.24 - 0.05 * Math.sin(x * 3))));
  over(o, GUM, step(0.99, 0.93, e) * step(0.2, 0.4, y));
  over(o, MOUTH, step(0.88, 0.78, e) * step(0.12, 0.2, y));
  // the dust of all it has eaten: on the lip, and what has run down the chin with the spit
  over(o, DUST, 0.95 * step(-0.12, 0.3, heaps(x * 3.4, y * 1.8, z * 3.4) + 0.5 * step(edge - 0.12, edge + 0.12, y) - 0.25 - step(0.4, 0.2, y)) * step(0.93, 1, e)); // prettier-ignore
  o.mix = 0;
};
/** [angle round the jaw, how high, how thick] */
const TEETH = [
  [0.16, 0.3, 0.12],
  [0.72, 0.19, 0.1],
  [1.12, 0.36, 0.135],
  [1.5, 0.2, 0.11],
  [1.86, 0.15, 0.09],
  [-0.42, 0.22, 0.11],
  [-1.05, 0.31, 0.12],
  [-1.5, 0.18, 0.1],
];
const teeth = () => {
  const at = TEETH.map(([a, h, r]) => {
      const x = 1.0 + 0.9 * Math.cos(a),
        z = 1.07 * Math.sin(a);
      return [[x, jawEdge(x) - 0.02, z], [x + 0.03 * Math.cos(a), jawEdge(x) + h, z + 0.05 * Math.sin(a)], r, h]; // prettier-ignore
    }),
    f: Field = (x, y, z) => {
      let d = 9;
      for (const [a, b, r] of at) d = Math.min(d, rod(x, y, z, a, b, r * 1.05, r * 0.82));
      return d - 0.012 * bumps(x * 9, y * 5, z * 9);
    };
  return made(
    f,
    [
      [-0.2, 0, -1.5],
      [2.3, 1.2, 1.5],
    ],
    0.045,
    (x, y, z, nx, ny, nz, o) => {
      // prettier-ignore
      lay(o, ROOT, TOOTH, step(0.55, 0.78, y + 0.06 * bumps(x * 6, y * 4, z * 6)));
      over(o, ROOT, 0.45 * step(0.2, 0.6, bumps(x * 5, 2, z * 5)));
      o.mix = 0;
    },
  );
};
const tongue = () => {
  const f: Field = (x, y, z) =>
    egg(x - 1.1, y - 0.42 - 0.1 * step(1.3, 1.9, x), z, 0.74, 0.14, 0.6) + 0.05 * Math.exp(-((z / 0.09) ** 2)) - 0.02 * heaps(x * 6, y, z * 6); // prettier-ignore
  return made(
    f,
    [
      [0.2, 0.1, -0.8],
      [2, 0.8, 0.8],
    ],
    0.07,
    (x, y, z, nx, ny, nz, o) => {
      // prettier-ignore
      lay(o, GUM, TONGUE, step(-0.2, 0.6, ny));
      over(o, DUST, 0.5 * step(0.25, 0.6, heaps(x * 4, 2, z * 4)));
      o.mix = 0;
    },
  );
};
const foot = () => {
  const f: Field = (x, y, z) => {
    let d = rod(x, y, z, [0, 0.3, -0.25], [0.03, 0.12, 0.02], 0.2, 0.17);
    for (const t of [-1, 0, 1]) d = melt(d, egg(x - 0.05 - 0.14 * t, y - 0.075, z - 0.17 + 0.04 * t * t, 0.095, 0.085, 0.13), 0.05); // prettier-ignore
    return Math.max(d, -y);
  };
  return made(
    f,
    [
      [-0.4, -0.06, -0.55],
      [0.45, 0.6, 0.45],
    ],
    0.055,
    (x, y, z, nx, ny, nz, o) => {
      // prettier-ignore
      lay(o, FOLD, BELLY, step(0.05, 0.3, y + 0.3 * z));
      o.mix = 0;
    },
  );
};
/** Wax over a shape: `at`: where it lies (below 0), its rim hanging down in runs. */
const over_ = (f: Field, at: Field, thick: number): Field => {
  const g: Field = (x, y, z) => cut(f(x, y, z) - thick * (0.85 + 0.35 * bumps(x * 2, y, z * 2)), at(x, y, z), 0.12);
  return g;
};
/** How far down the runs hang at x, 0..1. */
const run = (x: number, s: number) => {
  const a = Math.sin(x * 5.3 + s) * 0.5 + 0.5,
    b = 0.5 + 0.5 * bumps(x * 1.9 + s, s, 2);
  return a * a * b * 1.5;
};
const LOW = (high: number, s: number) => (x, y, z) => high - 0.5 * run(x + 0.3 * z, s) - y;
const eyeHoles = (d, x, y, z, k) => {
  for (const [ex, ey, ez, r] of EYES) d = cut(d, k - Math.hypot(x - ex, y - ey, z - ez - 0.12), 0.08);
  return d;
};
const coat1 = over_(body, (x, y, z) => Math.max(LOW(0.86, 1)(x, y, z), -0.75 - x + 0.16 * bumps(2, y, z * 2)), 0.085);
const coat2 = over_(body, (x, y, z) => Math.max(LOW(0.7, 4)(x, y, z), x + 0.55 + 0.16 * bumps(7, y, z * 2), -2.35 - x), 0.11); // prettier-ignore
/** The third lies on its head, and has a tip like a drop that thought better of it. */
const coat3: Field = (x, y, z) => {
  let d = over_(skull, (a, b, c) => Math.max(LOW(1.02, 8)(a, b, c), a - 1.5), 0.1)(x, y, z);
  d = melt(d, rod(x, y, z, [0.62, 1.2, 0], [0.42, 1.62, 0.05], 0.4, 0.17), 0.3);
  d = melt(d, rod(x, y, z, [0.42, 1.62, 0.05], [0.02, 1.66, 0.25], 0.17, 0.08), 0.12);
  d = melt(d, rod(x, y, z, [0.02, 1.66, 0.25], [-0.1, 1.4, 0.36], 0.07, 0.06), 0.06);
  d = melt(d, Math.hypot(x + 0.11, y - 1.28, z - 0.37) - 0.14, 0.05);
  return eyeHoles(d, x, y, z, 0.36);
};
const shroud: Field = (x, y, z) => {
  let d =
    melt(melt(body(x, y, z), skull(x, y, z), 0.5), jaw(x, y, z), 0.5) - 0.13 - 0.06 * bumps(x * 1.4, y * 0.5, z * 1.4);
  d = melt(d, Math.hypot(Math.max(0, Math.hypot(x / 2.5, z / 1.4) - 1), y - 0.02) - 0.13, 0.25); // it has run out on the floor
  // runs down its side
  d -= 0.07 * step(0.2, 0.9, Math.sin(x * 5 + 1.5 * bumps(x, 2, 2))) * step(1.2, 0.5, y);
  // two holes it has blinked free
  for (const [ex, ey, ez, r, turn] of EYES) d = cut(d, -rod(x, y, z, [ex, ey, ez], [ex + Math.sin(turn), ey + 0.1, ez + Math.cos(turn)], r * 1.12, r * 1.3), 0.08); // prettier-ignore
  return d;
};

interface Face {
  /** upper lids, near and far, and lower ones: 0 half, + shut, - open */ a: number;
  b: number;
  low: number;
  /** where the pupils look: along, up */ px: number;
  py: number;
  /** the head's tilt, how high it is lifted, the jaw, the jaw's grind to and fro */ head: number;
  lift: number;
  jaw: number;
  grind: number;
  /** cheeks, and how much of the tongue */ cheek: number;
  lick: number;
  /** the body: high, long */ high: number;
  long: number;
}
const REST: Face = { a: 0.02, b: 0.14, low: 0.45, px: 0.25, py: -0.05, head: 0, lift: 0, jaw: 0, grind: 0, cheek: 0, lick: 0, high: 0, long: 0 }; // prettier-ignore
const KEYS = Object.keys(REST) as (keyof Face)[],
  /** what snaps, and what drags behind */ QUICK = {
    a: 0.7,
    b: 0.5,
    low: 0.6,
    px: 0.9,
    py: 0.9,
    jaw: 0.75,
    grind: 0.9,
    cheek: 0.7,
  };

/** `coats`: how much wax lies on it, 0 to 3. */
export function drawSlow(root: Group, id: string, coats: (w: World) => number = () => 0) {
  const all = new Group(),
    trunk = new Group(),
    head = new Group(),
    chin = new Group(),
    from = (g, [x, y, z]) => g.translate(-x, -y, -z);
  root.add(all);
  all.add(trunk, head);
  head.add(chin);
  head.position.set(...HEAD);
  chin.position.set(JAW[0] - HEAD[0], JAW[1] - HEAD[1], 0);
  const C = 0.075,
    B = made(body, [[-2.95, -0.2, -1.4], [1.2, 1.6, 1.4]], C, bodyPaint); // prettier-ignore
  put(B, MINE.hide(), trunk);
  put(from(made(skull, [[-0.4, 0.1, -1.5], [2.2, 1.65, 1.5]], C, headPaint), HEAD), MINE.hide(), head); // prettier-ignore
  put(from(made(jaw, [[-0.2, -0.1, -1.5], [2.35, 0.95, 1.5]], C, jawPaint), JAW), MINE.hide(), chin); // prettier-ignore
  put(from(teeth(), JAW), MINE.wet(), chin);
  const lick = put(from(tongue(), JAW), MINE.wet(), chin),
    paw = foot(),
    feet = [
      [-1.55, 0.86],
      [-0.72, 1.06],
      [0.2, 1.1],
      [-1.2, -0.9],
      [0.0, -1.0],
    ].map(([x, z]) => {
      const q = put(paw, MINE.hide(), all, [x, 0, z]);
      if (z < 0) q.rotation.y = Math.PI;
      return q;
    });
  // eyes
  const eyes = EYES.map(([x, y, z, r, turn]) => {
    const g = new Group(),
      e = put(ball(), MINE.eye('#7a4a1c', 0.4), g),
      up = put(lid('slow', 1), MINE.hide(), g),
      low = put(lid('slow'), MINE.hide(), g);
    g.position.set(x - HEAD[0], y - HEAD[1], z);
    g.scale.setScalar(r);
    g.rotation.set(-0.08, turn, 0);
    low.rotation.z = Math.PI;
    up.scale.setScalar(1.05);
    head.add(g);
    return { g, e, up, low };
  });
  // moss on its back, thick between the plates
  const d = dice(5),
    tufts = spots(B, 78, (s) => s.n.y > 0.35 && s.p.y > 0.72 * heightOn(TOP, s.p.x) && heaps(s.p.x * 1.1 + 3, s.p.y, s.p.z * 1.1) > 0.02, 3), // prettier-ignore
    fur = mossMesh(
      tufts.map((s) => [sits(s.p, s.n, 0.13 + 0.12 * s.r, d), 0.5 + 0.4 * s.r, 0.35 + 0.4 * d()]),
      { deep: '#362c1e', mid: '#6a5936', tip: '#9c8656', seed: 4 },
    );
  fur.frustumCulled = true;
  trunk.add(fur);
  // a sprout on its rump: it nods last
  const sprout = new Group();
  sprout.position.set(-1.95, 0.6, -0.42);
  trunk.add(sprout);
  const stem: Field = (x, y, z) =>
    Math.min(
      rod(x, y, z, [0, -0.1, 0], [-0.08, 0.42, 0], 0.055, 0.035),
      rod(x, y, z, [-0.08, 0.42, 0], [-0.28, 0.66, 0], 0.035, 0.028),
      egg(x + 0.33, y - 0.72, z, 0.15, 0.13, 0.14),
      rod(x, y, z, [-0.03, 0.2, 0], [0.13, 0.36, 0.05], 0.03, 0.024),
      egg(x - 0.16, y - 0.42, z - 0.05, 0.09, 0.08, 0.09),
    );
  const [STEM, BERRY] = colours('#5d4037', '#dba38a');
  put(
    made(
      stem,
      [
        [-0.6, -0.2, -0.25],
        [0.35, 1, 0.3],
      ],
      0.04,
      (x, y, z, nx, ny, nz, o) => {
        // prettier-ignore
        lay(o, STEM, BERRY, step(0.17, 0.13, Math.min(Math.hypot(x + 0.33, y - 0.72, z), Math.hypot(x - 0.16, y - 0.42, z - 0.05) + 0.06))); // prettier-ignore
        o.mix = 0;
      },
    ),
    MINE.wet(),
    sprout,
  );
  // the wax
  const BOX = [[-2.9, 0.1, -1.6], [1.4, 1.75, 1.6]], // prettier-ignore
    layers =
      id === 'combslow'
        ? [
            put(made(coat1, BOX, 0.085, pale), MINE.pale(), trunk),
            put(made(coat2, BOX, 0.085, pale), MINE.pale(), trunk),
            put(from(made(coat3, [[-0.6, 0.4, -1.5], [1.8, 2, 1.6]], 0.07, pale), HEAD), MINE.pale(), head), // prettier-ignore
          ]
        : [],
    under =
      id === 'combslow'
        ? put(made(shroud, [[-3.2, -0.15, -1.9], [2.9, 1.9, 1.9]], 0.1, pale), MINE.pale(), all) // prettier-ignore
        : null,
    blown = put(ball(), MINE.bubble(), head, [1.72, 0.42, 0.5], false);
  blown.renderOrder = 3;

  const S = { ...REST },
    V = Object.fromEntries(KEYS.map((k) => [k, 0])),
    T = { ...REST };
  let beat = -1,
    dirWas = 1,
    /** beats since: it smelt something, he landed on it, it spat him out, it swallowed */ sniffs = 99,
    landed = 99,
    spat = 99,
    burped = 99,
    rode = false,
    nod = 0,
    vnod = 0,
    uWas = 0;
  return (w: World, f: Frame) => {
    const b = slowOf(w, id);
    // where it is, is smooth; what it does goes by drawings
    all.position.set(b.u, b.y, 0);
    for (const e of f.events) {
      if (e.type !== 'slow') continue;
      if (e.id === 'sniff') sniffs = 0;
      else if (e.id === 'spit') spat = 0;
      else if (e.id === 'burp') burped = 0;
    }
    if (f.beat === beat) return;
    beat = f.beat;
    const n = Math.floor(b.t * 12),
      odd = beat % 2,
      rides = ridesIt(w, id),
      deep = b.s === 'sleep' && b.long === Infinity,
      h = w.hero,
      dx = (h.u - b.u) * b.dir,
      near = Math.abs(h.u - b.u) < 9 && Math.abs(h.y - b.y) < 6;
    if (rides && !rode) landed = 0;
    rode = rides;
    sniffs++;
    landed++;
    spat++;
    burped++;
    Object.assign(T, REST);
    // breath: in, hold, out, hold
    const breath = beat % 30,
      full = breath < 9 ? breath / 9 : breath < 13 ? 1 : breath < 23 ? 1 - (breath - 13) / 10 : 0;
    T.high = 0.028 * full;
    // idle: it looks at him if he is about, slowly; the far eye a little later
    if (near) {
      T.px = clamp(dx * 0.16 - 0.1, -0.75, 0.7);
      T.py = clamp((h.y - b.y - 0.6) * 0.2, -0.3, 0.6);
      T.a = -0.06;
    }
    if (b.s === 'go') {
      // a waddle: head down, all of it goes into the belly
      const p = beat % 8;
      T.head = p < 4 ? 0.03 : -0.05;
      T.long = p < 4 ? 0.045 : -0.035;
      T.jaw = p < 2 ? 0.07 : 0.02;
      T.a += 0.06;
    }
    if (b.s === 'stay' && beat % 90 > 82) T.jaw = 0.12; // it swallows, for no reason
    if (landed < 9) {
      // somebody has landed on it: squashed, then a look up from under one lid
      T.high = landed < 3 ? -0.12 : 0.02;
      T.a = landed < 3 ? 0.5 : -0.25;
      T.b = 0.3;
      T.px = -0.6;
      T.py = 0.65;
      T.jaw = landed < 3 ? 0.14 : 0;
    } else if (landed < 40 && rides) {
      // annoyed, as far as it can be bothered
      T.a = 0.16;
      T.b = 0.05;
      T.py = 0.5;
      T.px = -0.45;
      T.low = 0.2;
    }
    if (sniffs < 16) {
      // it has smelt something: up goes the nose, three times
      T.head = 0.16 + (sniffs % 5 < 2 ? 0.09 : 0);
      T.lift = 0.05;
      T.a = sniffs < 3 ? 0.4 : -0.35;
      T.b = -0.2;
      T.px = 0.5;
      T.py = 0.35;
    }
    if (b.s === 'bite') {
      T.jaw = n < 2 ? 0.5 : n < 3 ? 0 : 0.1 * odd;
      T.head = n < 2 ? 0.2 : -0.09;
      T.long = n < 2 ? -0.05 : 0.07;
      T.a = n < 2 ? 0 : 0.5;
      T.b = n < 2 ? 0.1 : 0.5;
    } else if (b.s === 'chew') {
      // round and round, eyes turned up: it is so good
      const p = beat % 6;
      T.jaw = [0.05, 0.2, 0.26, 0.17, 0.04, 0][p];
      T.grind = [0.02, 0.08, 0.02, -0.06, -0.08, -0.03][p];
      T.head = p < 3 ? 0.05 : 0.01;
      T.cheek = 0.7 + 0.3 * odd;
      const bliss = beat % 40 < 26;
      T.a = bliss ? 0.3 : 0.05;
      T.b = bliss ? 0.36 : 0.12;
      T.low = bliss ? 0.3 : 0.4;
      T.py = 0.6;
      T.px = 0.1;
    } else if (b.s === 'gape') {
      // first it shrinks back, then it is all mouth, and holds that
      const wide = n >= 2;
      T.head = wide ? 0.42 : -0.12;
      T.jaw = wide ? 0.74 + 0.05 * odd : 0;
      T.lift = wide ? 0.1 : -0.03;
      T.lick = wide ? 1 : 0;
      T.a = wide ? -0.75 : 0.45;
      T.b = wide ? -0.7 : 0.45;
      T.low = 0.8;
      T.py = -0.35;
      T.px = 0.5;
      T.long = wide ? -0.06 : -0.03;
      T.high = wide ? 0.05 : -0.05;
    } else if (b.s === 'taste') {
      // it chews twice, and stops: what is THIS?
      const wonder = n > 6;
      T.cheek = 1.5 + 0.3 * odd;
      T.jaw = wonder ? 0.03 : 0.16 * (beat % 4 < 2 ? 1 : 0);
      T.grind = wonder ? 0 : 0.07 * (beat % 4 < 2 ? 1 : -1);
      T.a = wonder ? -0.7 : 0.2;
      T.b = wonder ? -0.45 : 0.25;
      T.low = wonder ? 0.7 : 0.4;
      T.px = wonder ? -0.05 : 0.3;
      T.py = wonder ? 0 : 0.2;
      T.high = 0.05;
    } else if (b.s === 'sleep') {
      T.a = T.b = 0.42;
      T.low = 0.42;
      T.head = -0.1;
      T.jaw = 0.05 + 0.09 * full;
      T.high = 0.055 * full;
      if (deep) {
        // tucked in: it smiles a little, and dreams of wood
        T.a = T.b = T.low = 0.3;
        if (beat % 97 < 16) T.jaw = 0.03 + 0.09 * (Math.floor(beat / 2) % 2);
      }
    } else if (b.s === 'wax') {
      // under it: two eyes, and what will not come off
      const heave = n % 14;
      T.a = T.b = heave < 4 ? 0.3 : -0.45;
      T.low = 0.6;
      T.py = 0.55;
      T.px = heave < 9 ? 0.25 : -0.3;
      T.jaw = 0;
    }
    if (spat < 30 && b.s !== 'sleep' && b.s !== 'wax') {
      // ashamed: it did not know it was somebody
      T.head = spat < 4 ? 0.3 : -0.13;
      T.jaw = spat < 4 ? 0.6 : 0.03;
      T.lift = spat < 4 ? 0.04 : -0.05;
      T.a = spat < 4 ? -0.4 : 0.1;
      T.b = spat < 4 ? -0.4 : 0.2;
      T.px = spat < 16 ? 0.7 : spat < 22 ? -0.5 : 0.7; // a look, and quickly away again
      T.py = spat >= 16 && spat < 22 ? 0.4 : -0.55;
      T.low = 0.25;
      T.high = -0.05;
    } else if (burped < 8 && b.s !== 'wax' && b.s !== 'sleep') {
      T.jaw = burped < 4 ? 0.5 : 0.05;
      T.head = burped < 4 ? 0.24 : 0;
      T.a = burped < 4 ? 0.45 : -0.2;
      T.high = burped < 4 ? -0.06 : 0.03;
    }
    // blinks: one eye, then the other
    if (b.s !== 'sleep' && b.s !== 'gape') {
      const p = beat % 47;
      if (p < 2) T.a = 0.45;
      if (p > 0 && p < 4) T.b = 0.45;
    }
    for (const k of KEYS) {
      const q = QUICK[k] ?? 0.42;
      V[k] = V[k] * 0.42 + (T[k] - S[k]) * q;
      S[k] += V[k] * 0.85;
    }
    // it turns round by way of us
    const p = b.turning / TURNS,
      half = p > 0.5,
      side = half ? -b.dir : b.dir,
      q = half ? 2 - 2 * p : 2 * p,
      a = p > 0 ? (Math.PI / 2) * q * q * (3 - 2 * q) : 0,
      sq = Math.sin(a);
    all.rotation.y = -side * a;
    all.scale.set(side * (1 + S.long) * (1 - 0.28 * sq), 1 + 0.06 * sq, 1 + 0.03 * sq);
    // --- the parts
    const walks = b.s === 'go';
    trunk.scale.set(1 - S.high * 0.5, 1 + S.high, 1 + S.high * 0.4);
    trunk.position.y = 0;
    feet.forEach((m, k) => {
      const s = (Math.floor(beat / 2) + k * 2) % 4;
      m.position.y = walks && s === 0 ? 0.13 : 0;
      m.rotation.z = walks ? (s === 0 ? 0.3 : s === 1 ? 0.12 : -0.14) : 0;
    });
    head.position.y = HEAD[1] * (1 + S.high) + S.lift;
    head.rotation.z = S.head;
    head.scale.set(1 + 0.03 * S.cheek, 1 + 0.05 * S.cheek, 1 + 0.08 * S.cheek);
    chin.rotation.z = -Math.max(-0.02, S.jaw);
    chin.position.x = JAW[0] - HEAD[0] + S.grind * 0.6;
    chin.position.z = S.grind;
    lick.position.set(0.32 * S.lick, 0.03 + 0.1 * S.lick, 0);
    lick.rotation.z = 0.2 * S.lick + (S.lick > 0.5 ? 0.06 * (odd ? 1 : -1) : 0);
    eyes.forEach(({ e, up, low }, k) => {
      const u = k ? S.b : S.a;
      up.rotation.x = u;
      low.rotation.x = Math.max(S.low, u - 0.03);
      up.rotation.z = (k ? -1 : 1) * 0.1 * (S.cheek > 0.4 ? -1 : 1); // the brows: worried, or pleased
      e.rotation.y = S.px;
      e.rotation.x = -S.py;
    });
    // the sprout comes last
    const pull = (b.u - uWas) * side;
    uWas = b.u;
    vnod = vnod * 0.72 + (-nod * 0.45 + pull * 0.6 + V.high * 2.2 + (side !== dirWas ? 0.5 : 0));
    nod = clamp(nod + vnod, -0.8, 0.8);
    dirWas = side;
    sprout.rotation.z = nod + 0.03 * Math.sin(beat * 0.4);
    // --- the wax
    const has = coats(w),
      stuck = b.s === 'wax';
    layers.forEach((m, k) => (m.visible = has > k && !stuck));
    if (under) {
      under.visible = stuck;
      const push = (n % 14 < 4 ? 0.06 : 0) * (odd ? 1 : -1),
        new_ = n < 3 ? [0.86, 1.08, 1.03][n] : 1;
      under.scale.set(1 + push * 0.4 + (1 - new_) * 0.4, new_ + push, 1 + push * 0.5);
    }
    blown.visible = b.s === 'sleep' && full > 0.08;
    const r = breath === 13 && beat % 90 > 60 ? 0.02 : 0.3 * full + 0.02;
    blown.scale.setScalar(r);
    blown.position.y = 0.36 + r * 0.4;
    blown.position.x = 1.62 + r * 0.6;
  };
}
