/** The rope lift, in grey blocks: things that hang on ropes over wheels. A dish and a stone; a bridge and the little dish that lifts it; two dishes, one against the other. What may be stood on is in level.ts. */
// @ts-nocheck
import { BoxGeometry, CylinderGeometry, Group, TorusGeometry } from 'three/webgpu';
import type { World } from '../../../core/world';
import { DARK, MID, WALK, giant, kit } from '../grey-blocks';
import { greyLight, ground, joinStill, layChunks, ledgeLine } from '../grey-place';
import { lighter } from '../feet/lump';
import type { Place } from '../place';
import * as level from './level';

export const rope: Place = {
  ...level.level,
  look: greyLight('#bdbdbd'),
  painting: {
    file: '',
    pos: [2.3, 3.7, 20.6],
    to: [2.3, 3.25, 0],
    fov: 28,
    act: 'effort',
    at: [2.95, 0],
    pose(w) {
      w.hero.size = 9;
      w.flags.lift = 1;
      w.groups.lift.dy = level.rises(9.6);
      w.hero.y = w.groups.lift.dy + 0.03;
      layChunks(w, 'rope', [
        [6.3, level.UP + 0.05, 'top'],
        [7.6, level.UP + 0.08, 'top'],
      ]);
    },
  },
  camera: { back: 18.5, up: 2.0, high: 0.4, fov: 27, stop: [-9.4, 39.2, 2.4, 12.4] },
  async build({ root, rest }) {
    const K = lighter(kit(root));
    ground(K, [[-14, 0.1], ...ledgeLine(level, 'lead').slice(0, 2), [1.5, 0.0], [2.08, -0.1]], -7);
    ground(K, [[5.02, level.UP - 0.1], ...ledgeLine(level, 'top').slice(1)], -7);
    // the floor of the gap, under the dish
    ground(K, [[2.04, level.PIT], ...ledgeLine(level, 'pit').slice(1)], -1.15);
    await rest();
    // a lump of something on two ropes, high up: nothing to stand on
    K.boulder(MID, -5.6, 3.9, -1.0, [1.25, 0.55, 0.8], 11, 0.22);
    for (const x of [-6.4, -4.8])
      K.rope(
        [
          [x, 4.1, -1.0],
          [x + 0.1, 11, -1.5],
        ],
        0.055,
      );
    await rest();
    K.slab(
      0.24,
      [
        [1.6, -3.7],
        [5.6, -3.7],
        [5.6, -7],
        [1.6, -7],
      ],
      1.4,
      -2.4,
      [],
      { sharp: true },
    );
    K.spikes(2.1, 5.0, -3.7, 0, 9, 1.0);
    // further right: the chasm, the bank beyond it, the hollow under the two dishes and the last step up
    const J = level.BANK,
      { LIP, CREST, DECK } = level;
    ground(K, ledgeLine(level, 'overthere'), -7);
    ground(
      K,
      [
        [26.45, J - 1.3],
        [32.45, J - 1.3],
      ],
      -7,
    );
    ground(
      K,
      [
        [32.4, CREST - 0.04],
        [36, CREST],
        [44, CREST],
      ],
      -7,
    );
    K.slab(
      0.2,
      [
        [LIP - 0.2, -4.4],
        [DECK[1], -4.4],
        [DECK[1], -8],
        [LIP - 0.2, -8],
      ],
      1.4,
      -2.4,
      [],
      { sharp: true },
    );
    K.spikes(LIP + 0.2, DECK[1] - 0.2, -4.4, 0, 14, 1.2);
    await rest();
    // two horns of something very big carry the wheels
    K.tube(
      MID,
      [
        [-6.4, -0.6, -2.4],
        [-6.0, 3.6, -2.3],
        [-4.2, 7.6, -2.0],
        [-0.9, 8.85, -1.7],
      ],
      0.55,
      { n: 60 },
    );
    K.tube(
      MID,
      [
        [9.8, 2.2, -2.4],
        [9.6, 5.4, -2.2],
        [7.6, 8.35, -1.9],
        [3.6, 8.85, -1.5],
      ],
      0.5,
      { n: 60 },
    );
    K.boulder(MID, -0.8, 8.85, -1.7, 0.66, 3);
    K.boulder(MID, 3.5, 8.85, -1.5, 0.6, 4);
    K.wheel(-0.75, 8, -1.0, 0.66);
    K.wheel(2.85, 8, -0.35, 0.66);
    K.rope(
      [
        [-1.42, 7.95, -1],
        [-1.25, 8.45, -1],
        [-0.75, 8.68, -1],
        [1.05, 8.63, -0.7],
        [2.85, 8.68, -0.35],
        [3.34, 8.45, -0.35],
        [3.51, 7.95, -0.35],
      ],
      0.09,
    );
    await rest();
    // the dish and the stone: one goes up, the other comes down
    const lift = new Group(),
      stone = new Group();
    root.add(lift, stone);
    const L = kit(lift),
      S = kit(stone),
      [a, b] = level.LIFT,
      cx = (a + b) / 2,
      r = (b - a) / 2;
    L.add(new CylinderGeometry(r, r * 0.74, 0.3, 48), WALK, cx, -0.16, 0, { s: [1, 1, 0.92] });
    L.add(new TorusGeometry(r * 0.985, 0.085, 12, 52), MID, cx, -0.02, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.92, 1] });
    for (const q of [0.35, 2.8, 4.7])
      L.rope(
        [
          [cx, 3.0, -0.3],
          [cx + r * 0.96 * Math.cos(q), 0.02, r * 0.88 * Math.sin(q)],
        ],
        0.05,
      );
    /** a rope that is paid out: it hangs from its wheel, and is as long as it has to be */ const paid = (
        x,
        z,
        len,
      ) => {
        const g = new Group();
        root.add(g);
        g.position.set(x, 8, z);
        kit(g).rope(
          [
            [0, 0, 0],
            [0, -len / 2, 0],
            [0, -len, 0],
          ],
          0.09,
        );
        return (n) => {
          g.scale.y = n / len;
        };
      },
      r1 = paid(cx, -0.33, 5),
      r2 = paid(-1.42, -1, 4.5);
    const sx = -1.42;
    S.add(new CylinderGeometry(1.05, 0.76, 0.24, 44), MID, sx, 0, -1);
    S.boulder(0.42, sx, 0.72, -1, [0.86, 0.72, 0.8], 9, 0.2);
    for (const q of [0.6, 2.7, 4.8])
      S.rope(
        [
          [sx, 2.2, -1],
          [sx + Math.cos(q), 0.1, -1 + 0.95 * Math.sin(q)],
        ],
        0.045,
      );
    await rest();
    // the bridge, the dishes that move it, and the balance: in groups of their own, so that what is out of sight is not drawn
    const far = new Group(),
      deck = new Group(),
      pan = new Group(),
      seat = new Group(),
      counter = new Group();
    root.add(far);
    far.add(deck, pan, seat, counter);
    const F = lighter(kit(far));
    /** a rope from a fixed point to one that moves */ const line = (ax, ay, z, len = 1) => {
      const g = new Group();
      far.add(g);
      g.position.set(ax, ay, z);
      lighter(kit(g)).rope(
        [
          [0, 0, 0],
          [0, -len * 2, 0],
          [0, -len * 4, 0],
        ],
        0.08,
      );
      return (bx, by) => {
        g.rotation.z = Math.atan2(bx - ax, ay - by);
        g.scale.y = Math.hypot(bx - ax, ay - by) / (len * 4);
      };
    };
    /** a dish: flat on top where clay and he lie */ const dish = (group, [a, b], y, up = 2.2) => {
      const D = lighter(kit(group)),
        cx = (a + b) / 2,
        r = (b - a) / 2;
      D.add(new CylinderGeometry(r, r * 0.7, 0.22, 36), WALK, cx, y - 0.12, 0, { s: [1, 1, 0.8] });
      D.add(new TorusGeometry(r * 0.985, 0.08, 8, 40), MID, cx, y - 0.03, 0, {
        r: [Math.PI / 2, 0, 0],
        s: [1, 0.8, 1],
      });
      // its bridle: behind him only
      for (const q of [3.5, 5.9])
        D.rope(
          [
            [cx, y + up, -0.45],
            [cx + r * 0.96 * Math.cos(q), y, r * 0.75 * Math.sin(q)],
          ],
          0.05,
        );
    };
    const px = (level.PAN[0] + level.PAN[1]) / 2,
      high = level.UP + 5,
      bx = (DECK[0] + DECK[1]) / 2 + 1.2;
    // the bridge: a thick tongue of clay with a knob at each end where its ropes take hold
    const D = lighter(kit(deck));
    D.slab(
      WALK,
      [
        [DECK[0] + 0.02, level.UP],
        [DECK[1] - 0.02, level.UP],
        [DECK[1] - 0.25, level.UP - 0.42],
        [bx, level.UP - 0.6],
        [DECK[0] + 0.25, level.UP - 0.42],
      ],
      0.85,
      -0.85,
      [],
      { sharp: true },
    );
    for (const x of [DECK[0] + 0.7, DECK[1] - 0.7]) D.boulder(MID, x, level.UP - 0.05, -0.85, 0.24, 3);
    dish(pan, level.PAN, level.PAN_Y);
    // one rope: up from the little dish, over two wheels, down to the bridge
    F.wheel(px, high, -0.75, 0.6);
    F.wheel(bx, high, -0.95, 0.75);
    F.rope(
      [
        [px - 0.55, high, -0.6],
        [px, high + 0.62, -0.6],
        [(px + bx) / 2, high + 0.7, -0.75],
        [bx, high + 0.8, -0.9],
        [bx + 0.7, high, -0.9],
      ],
      0.09,
    );
    const toPan = line(px - 0.55, high, -0.6, 0.6),
      toLeft = line(bx - 0.6, high, -0.9),
      toRight = line(bx + 0.7, high, -0.9);
    for (const [x, t] of [
      [px, 0.5],
      [bx, 0.55],
    ]) {
      F.boulder(MID, x, high, -1.6, t, 3);
      F.tube(
        MID,
        [
          [x + 1.6, -5, -3],
          [x + 1.3, high - 2, -2.6],
          [x, high, -1.7],
        ],
        0.32,
        { n: 30 },
      );
    }
    await rest();
    // the balance: twins on one rope
    const [sa, sb] = level.SEAT,
      [ca, cb] = level.COUNTER,
      mx = (sa + sb) / 2,
      cx2 = (ca + cb) / 2,
      top = CREST + 1.5;
    dish(seat, level.SEAT, J, 1.3);
    dish(counter, level.COUNTER, level.COUNTER_Y, 1.3);
    F.wheel(mx, top, -0.75, 0.6);
    F.wheel(cx2, top, -0.75, 0.6);
    F.rope(
      [
        [mx - 0.5, top - 0.1, -0.5],
        [mx, top + 0.62, -0.6],
        [(mx + cx2) / 2, top + 0.6, -0.65],
        [cx2, top + 0.62, -0.6],
        [cx2 + 0.5, top - 0.1, -0.5],
      ],
      0.09,
    );
    const toSeat = line(mx - 0.5, top - 0.1, -0.45, 0.5),
      toCounter = line(cx2 + 0.5, top - 0.1, -0.45, 1);
    for (const x of [mx, cx2]) {
      F.boulder(MID, x, top, -1.6, 0.55, 5);
      F.tube(
        MID,
        [
          [x + (x - (mx + cx2) / 2) * 2.2, -5, -3.2],
          [x + (x - (mx + cx2) / 2) * 1.6, top - 3, -2.8],
          [x, top, -1.7],
        ],
        0.32,
        { n: 30 },
      );
    }
    for (const [x, y, z, h, s] of [
      [11.6, level.UP, -1.9, 0.9, 3],
      [24.6, J, -1.9, 1.3, 5],
      [34, CREST, -1.9, 1, 2],
    ])
      F.plant(x, y, z, h, MID, s);
    await rest();
    // the way on, plants, things behind
    const d = CREST - 2.75,
      e = 24.6;
    K.slab(
      MID,
      [
        [10.6 + e, 2.7 + d],
        [10.5 + e, 5.0 + d],
        [11.6 + e, 6.8 + d],
        [14.5 + e, 7.2 + d],
        [19 + e, 6 + d],
        [19 + e, 2.4 + d],
      ],
      -0.8,
      -3.4,
      [
        [
          [11.5 + e, 2.86 + d],
          [11.4 + e, 4.0 + d],
          [12.3 + e, 4.9 + d],
          [13.3 + e, 4.5 + d],
          [13.5 + e, 3.5 + d],
          [13.3 + e, 2.86 + d],
        ],
      ],
      { bevel: 0.35 },
    );
    K.add(new BoxGeometry(5, 5, 0.3), 0.04, 12.6 + e, 4 + d, -3.2);
    // where he comes in: the other end of the hole in the canyon
    K.slab(
      MID,
      [
        [-9.4, -0.3],
        [-9.2, 1.9],
        [-8.1, 3.0],
        [-6.6, 2.9],
        [-5.8, 1.7],
        [-5.7, -0.3],
      ],
      -0.95,
      -2.2,
      [
        [
          [-8.3, 0.08],
          [-8.3, 1.4],
          [-7.5, 2.2],
          [-6.7, 1.7],
          [-6.5, 0.8],
          [-6.6, 0.08],
        ],
      ],
      { bevel: 0.3 },
    );
    K.add(new BoxGeometry(2.4, 2.5, 0.2), 0.04, -7.5, 1.2, -2.25);
    for (const [x, y, z, h, s] of [
      [-9.6, 0, -1.6, 1.7, 2],
      [-3.9, 0, -1.9, 1.2, 4],
      [8.2, level.UP + 0.05, -1.7, 1.2, 5],
      [-5.2, 4.35, -1.0, 0.7, 6],
    ])
      K.plant(x, y, z, h, MID, s);
    K.boulder(0.05, -5.2, -1.3, 6, [2, 1.5, 1], 7);
    K.plant(8.6, 0.2, 6.2, 1.6, 0.05, 4);
    await rest();
    K.slab(
      DARK,
      [
        [-24, 9],
        [-14, 5],
        [-8, 2.5],
        [-3, 6],
        [1, 3.6],
        [6, 5.4],
        [10, 3.2],
        [16, 7.6],
        [26, 5],
        [34, 9],
        [46, 6],
        [48, -9],
        [-26, -9],
      ],
      -7,
      -9,
    );
    await rest();
    K.slab(
      0.3,
      [
        [-40, 9],
        [-22, 8],
        [-10, 10.6],
        [2, 8.2],
        [14, 10.8],
        [36, 8],
        [58, 11],
        [58, -9],
        [-40, -9],
      ],
      -18,
      -20,
    );
    giant(K, 19, -1, -34, 1.15, 0.32);
    // the mountain with three stalks, far off, as in the canyon
    K.boulder(0.42, 9.2, 3.6, -15, [3.6, 2.6, 1.6], 6, 0.1);
    for (const [dx, y] of [
      [-1.3, 7.6],
      [0.1, 8.5],
      [1.4, 7.4],
    ]) {
      K.tube(
        0.42,
        [
          [9.2 + dx * 0.4, 5.4, -15],
          [9.2 + dx * 0.75, 6.4, -15],
          [9.2 + dx, y, -15],
        ],
        0.24,
        { n: 20 },
      );
      K.boulder(0.42, 9.2 + dx, y, -15, 0.52, 2 + dx, 0.08);
    }
    await joinStill(root, rest);
    return {
      update(w: World) {
        const d = w.groups.lift?.dy ?? 0;
        lift.position.y = d;
        stone.position.y = 4.55 - d;
        r1(5 - d);
        r2(8 - 2.2 - 4.55 + d);
        const low = w.flags.deck ?? -level.HANGS,
          p = w.groups.pan?.dy ?? 0,
          a = w.groups.seat?.dy ?? 0,
          b = w.groups.counter?.dy ?? 0;
        deck.position.y = low;
        pan.position.y = p;
        seat.position.y = a;
        counter.position.y = b;
        toPan(px, level.PAN_Y + p + 2.2);
        toLeft(DECK[0] + 0.7, level.UP + low);
        toRight(DECK[1] - 0.7, level.UP + low);
        toSeat((level.SEAT[0] + level.SEAT[1]) / 2, J + a + 1.3);
        toCounter((level.COUNTER[0] + level.COUNTER[1]) / 2, level.COUNTER_Y + b + 1.3);
      },
    };
  },
};
