/** Everything that hangs and turns at the rope lift: wheels, dishes, the stone, the bridge. move() puts it where the rules have it. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import type { World } from '../../../core/world';
import { boulder, join, noise, slab, strand } from '../../sculpt';
import { AT } from '../canyon/clay';
import { longRope } from '../canyon/bridge';
import { hanging, plate, settle, skin, tone } from '../canyon/shapes';
import { bone, pan as copper, pebble, string, wood } from './clay';
import { horn } from './land';
import * as level from './level';
const { sin, cos, PI, hypot, abs, max, min } = Math;
const J = level.BANK,
  { UP, DECK, CREST } = level;
/** the wheels of the first machine hang at this height */ const WHEELS = 8;

/** A wheel cut from one slice of a trunk: a fat rim, a sunk face with cracks running out from the middle, a knob. It turns about z. */
function wheel(r: number, seed: number) {
  const N = 72,
    line = [
      // [how far out, how far forward], over the front, round the rim, and in at the back
      [0.001, 0.24],
      [0.12, 0.24],
      [0.19, 0.2],
      [0.2, 0.09],
      [0.5, 0.07],
      [0.76, 0.09],
      [0.8, 0.16],
      [0.86, 0.21],
      [0.95, 0.2],
      [1, 0.13],
      [0.95, 0.03],
      [0.95, -0.03],
      [1, -0.13],
      [0.93, -0.2],
      [0.78, -0.18],
      [0.001, -0.1],
    ],
    g = skin(
      N,
      line.length * 3,
      (u, t) => {
        const k = t * (line.length - 1),
          i = min(line.length - 2, Math.floor(k)),
          f = k - i,
          a = u * 2 * PI,
          q = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * r * (1 + 0.025 * noise(cos(a) * 2, sin(a) * 2, seed));
        return [cos(a) * q, sin(a) * q, (line[i][1] + (line[i + 1][1] - line[i][1]) * f) * r * 1.3, 0];
      },
      { shut: true, flip: true, push: (x, y, z) => 0.012 * noise(x * 7, y * 7, z * 7 + seed) },
    );
  return tone(g, (x, y, z) => {
    const q = hypot(x, y) / r,
      a = Math.atan2(y, x),
      crack =
        q > 0.22 && q < 0.78
          ? max(0, 1 - abs((((a * 7) / (2 * PI) + 0.3 * noise(q * 3, seed) + 9) % 1) - 0.5) * 14)
          : 0,
      hole = q > 0.74 && q < 0.84 ? 0.45 : q > 0.17 && q < 0.25 ? 0.4 : 0;
    return (1 - 0.6 * crack) * (1 - hole) * (q > 0.84 ? 1.12 : 0.95);
  });
}
/** A rope's end tied round itself. */
const knot = (x, y, z, r = 0.1, turns = 6, h = 0.34) =>
  strand(
    Array.from({ length: turns * 7 + 1 }, (_, i) => {
      const a = (i / 7) * 2 * PI;
      return [x + cos(a) * r, y + (i / (turns * 7)) * h, z + sin(a) * r];
    }),
    0.036,
    { sides: 5, step: 0.07 },
  );

export function gear(root) {
  const B = bone(),
    W = wood(),
    R = string(),
    first = string(WHEELS),
    C = copper(),
    put = (g, m, to = root, cast = true) => {
      const q = new Mesh(g, m);
      q.castShadow = cast;
      q.receiveShadow = true;
      q.frustumCulled = false;
      to.add(q);
      return q;
    },
    group = (to = root) => {
      const g = new Group();
      to.add(g);
      return g;
    };
  // ---- two horns of something very big carry the wheels
  const px = (level.PAN[0] + level.PAN[1]) / 2,
    high = UP + 5,
    bx = (DECK[0] + DECK[1]) / 2 + 1.2,
    mx = (level.SEAT[0] + level.SEAT[1]) / 2,
    cx2 = (level.COUNTER[0] + level.COUNTER[1]) / 2,
    top = CREST + 1.5,
    horns = [
      horn(
        [
          [-6.3, -0.8, -2.5],
          [-6.05, 2.6, -2.4],
          [-5.1, 5.6, -2.2],
          [-3.2, 7.9, -1.9],
          [-0.9, 8.75, -1.6],
          [-0.35, 8.7, -1.5],
        ],
        0.66,
        1,
      ),
      horn(
        [
          [9.75, 2.6, -2.5],
          [9.7, 5.2, -2.3],
          [8.4, 7.7, -2.0],
          [5.8, 8.9, -1.7],
          [3.1, 8.95, -1.4],
          [2.5, 8.8, -1.3],
        ],
        0.62,
        2,
      ),
    ];
  for (const [x, y, lean, s] of [
    [px, high, 1.5, 3],
    [bx, high, 1.7, 4],
    [mx, top, -2.2, 5],
    [cx2, top, 2.2, 6],
  ])
    horns.push(
      horn(
        [
          [x + lean * 1.25, y - 14, -3.1],
          [x + lean * 1.45, y - 6, -2.9],
          [x + lean * 1.05, y - 1.9, -2.4],
          [x + lean * 0.35, y - 0.1, -1.9],
          [x - lean * 0.05, y + 0.35, -1.5],
        ],
        0.42,
        s,
        2.8,
      ),
    );
  for (const some of [horns.slice(0, 2), horns.slice(2, 4), horns.slice(4)]) put(join(some), B).frustumCulled = true;
  // ---- wheels, each on its own knob
  const wheels = [
      [-0.75, WHEELS, -1.0, 0.68],
      [2.85, WHEELS, -0.35, 0.68],
      [px, high, -0.75, 0.6],
      [bx, high, -0.95, 0.75],
      [mx, top, -0.75, 0.6],
      [cx2, top, -0.75, 0.6],
    ].map(([x, y, z, r], i) => {
      const q = put(wheel(r, i + 1), W);
      q.position.set(x, y, z);
      q.rotation.z = i * 1.3;
      return q;
    }),
    turn = (i, way, r) => {
      wheels[i].rotation.z = i * 1.3 + way / r;
    };
  // ---- ropes that stay where they are: over the wheels, and what holds the lump up on the left
  const still = [
    longRope(
      [
        [-1.42, 7.95, -1],
        [-1.25, 8.45, -1],
        [-0.75, 8.7, -1],
        [1.05, 8.6, -0.7],
        [2.85, 8.7, -0.35],
        [3.34, 8.45, -0.35],
        [3.51, 7.95, -0.35],
      ],
      0.09,
    ),
    longRope(
      [
        [px - 0.55, high, -0.6],
        [px, high + 0.62, -0.6],
        [(px + bx) / 2, high + 0.55, -0.75],
        [bx, high + 0.8, -0.9],
        [bx + 0.7, high, -0.9],
      ],
      0.09,
    ),
    longRope(
      [
        [mx - 0.5, top - 0.1, -0.5],
        [mx, top + 0.62, -0.6],
        [(mx + cx2) / 2, top + 0.52, -0.65],
        [cx2, top + 0.62, -0.6],
        [cx2 + 0.5, top - 0.1, -0.5],
      ],
      0.09,
    ),
    ...[-6.5, -4.75].map((x) =>
      longRope(
        [
          [x, 4.2, -1.1],
          [x + 0.05, 8, -1.3],
          [x + 0.1, 15, -1.5],
        ],
        0.075,
      ),
    ),
  ];
  put(join(still), R);
  // ---- the dish and the stone: one goes up, the other comes down. The ropes above them are as long as they ever get; over the wheel nobody sees them
  const lift = group(),
    rock = group(),
    [a, b] = level.LIFT,
    cx = (a + b) / 2,
    r = (b - a) / 2;
  const dish = (to, x, y, rx, rz) => {
    const g = plate(rx, rz).scale(1, 1.9, 1); // thick enough to be seen from the side
    g.translate(x, y, 0);
    return put(g, C, to);
  };
  /** the three ropes a dish hangs by; the third one is behind him */
  const bridle = (x, y, z, rx, rz, apex, at, t = 0.055) =>
    at.map((q) =>
      longRope(
        [
          [x, y + apex, z],
          [x + rx * 0.5 * cos(q), y + apex * 0.52, z * 0.5 + rz * 0.5 * sin(q)],
          [x + rx * 0.95 * cos(q), y - 0.02, rz * 0.93 * sin(q)],
        ],
        t,
      ),
    );
  dish(lift, cx, 0, r, r * 0.9);
  put(
    join([
      ...bridle(cx, 0, -0.33, r, r * 0.9, 3.0, [0.2, 2.94, 4.75], 0.06),
      longRope(
        [
          [cx, 2.95, -0.33],
          [cx, 6, -0.33],
          [cx, 8.6, -0.33],
        ],
        0.09,
      ),
    ]),
    first,
    lift,
  );
  put(knot(cx, 2.92, -0.33), R, lift);
  const sx = -1.42;
  const under = plate(1.05, 0.95).scale(1, 1.8, 1);
  under.translate(sx, 0.02, -1);
  put(under, C, rock);
  const big = boulder([0.9, 0.78, 0.8], { seed: 9, rough: 0.2, scale: 1.3, detail: 46 });
  big.translate(sx, 0.74, -1);
  put(
    tone(big, (x, y, z, ny) => {
      const s = (0.62 + 0.38 * min(1, max(0, y / 0.9))) * (0.9 + 0.25 * noise(x * 4, y * 4, z * 4));
      return [1.12 * s, 0.96 * s, 0.86 * s];
    }),
    pebble(),
    rock,
  );
  put(
    join([
      ...[0.1, 2.0, 4.1].map((q) =>
        longRope(
          [
            [sx, 2.2, -1],
            [sx + 0.72 * cos(q), 1.25, -1 + 0.72 * sin(q)],
            [sx + 1.0 * cos(q), 0.02, -1 + 0.9 * sin(q)],
          ],
          0.05,
        ),
      ),
      longRope(
        [
          [sx, 2.15, -1],
          [sx, 5, -1],
          [sx, 7.6, -1],
        ],
        0.09,
      ),
    ]),
    first,
    rock,
  );
  put(knot(sx, 2.12, -1), R, rock);
  // ---- further right: the bridge, the little dish that lifts it, and the two that weigh against each other
  const deck = group(),
    pan = group(),
    seat = group(),
    counter = group();
  /** a rope from a fixed point to one that moves */ const line = (ax, ay, z, len) => {
    const q = put(
      longRope(
        [
          [0, 0, 0],
          [0, -len / 2, 0],
          [0, -len, 0],
        ],
        0.085,
      ),
      R,
    );
    q.position.set(ax, ay, z);
    return (x, y) => {
      q.rotation.z = Math.atan2(x - ax, ay - y);
      q.scale.y = hypot(x - ax, ay - y) / len;
    };
  };
  const tongue = settle(
      slab({
        edge: [
          [DECK[0] + 0.02, UP - 0.2],
          [DECK[0] + 0.12, UP - 0.03],
          [DECK[0] + 0.6, UP],
          [bx, UP],
          [DECK[1] - 0.6, UP],
          [DECK[1] - 0.12, UP - 0.03],
          [DECK[1] - 0.02, UP - 0.2],
          [DECK[1] - 0.5, UP - 0.5],
          [bx, UP - 0.72],
          [DECK[0] + 0.5, UP - 0.5],
        ],
        front: 1.0,
        back: -1.0,
        round: 0.3,
        cell: 0.085,
        dents: 0.035,
        dent: 0.5,
        heave: 0.05,
        seed: 12,
        band: (x, y) => AT.ledge + max(0, UP - y) * (1 + 0.4 * noise(x * 0.9, 3)),
      }),
      [
        [DECK[0], UP],
        [DECK[1], UP],
      ],
    ),
    lump = hanging(-5.6, 4.32, 1.42, 0.95, 0.92, 3);
  lump.translate(0, 0, -1.1);
  const leftTie = level.PAN[1] + 0.55; // clears the terracotta dish (PAN) cleanly at every height
  put(join([leftTie, DECK[1] - 0.7].map((x) => knot(x, UP - 0.12, -0.85, 0.16, 5, 0.3))), R, deck);
  for (const [to, [l, h], y, apex] of [
    [pan, level.PAN, level.PAN_Y, 2.2],
    [seat, level.SEAT, J, 1.3],
    [counter, level.COUNTER, level.COUNTER_Y, 1.3],
  ]) {
    const x = (l + h) / 2,
      rx = (h - l) / 2;
    dish(to, x, y, rx, rx * 0.8);
    put(
      join([
        ...bridle(x, y, -0.45, rx, rx * 0.8, apex, [0.25, 2.9, 4.7], 0.05),
        knot(x, y + apex - 0.06, -0.45, 0.085, 4, 0.22),
      ]),
      R,
      to,
    );
  }
  const toPan = line(px - 0.55, high, -0.6, 2.4),
    toLeft = line(bx - 0.65, high, -0.9, 6),
    toRight = line(bx + 0.7, high, -0.9, 6),
    toSeat = line(mx - 0.5, top - 0.1, -0.45, 3),
    toCounter = line(cx2 + 0.5, top - 0.1, -0.45, 4);
  return {
    /** clay that needs the ground's material, and belongs to the bridge */ tongue: tone(tongue, () => 1),
    deck,
    lump,
    put,
    move(w: World) {
      const d = w.groups.lift?.dy ?? 0,
        low = w.flags.deck ?? -level.HANGS,
        p = w.groups.pan?.dy ?? 0,
        s = w.groups.seat?.dy ?? 0,
        c = w.groups.counter?.dy ?? 0;
      lift.position.y = d;
      rock.position.y = 4.55 - d;
      deck.position.y = low;
      pan.position.y = p;
      seat.position.y = s;
      counter.position.y = c;
      toPan(px, level.PAN_Y + p + 2.2);
      toLeft(leftTie, UP + low);
      toRight(DECK[1] - 0.7, UP + low);
      toSeat(mx, J + s + 1.3);
      toCounter(cx2, level.COUNTER_Y + c + 1.3);
      turn(0, d, 0.68);
      turn(1, d, 0.68);
      turn(2, low, 0.6);
      turn(3, low, 0.75);
      turn(4, s, 0.6);
      turn(5, s, 0.6);
    },
  };
}
