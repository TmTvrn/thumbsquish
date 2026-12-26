/** Mother-of-Pearl: the great pearl that lies in his way, a screen of shell, and the shut ones beside the way that open a crack to look at somebody as perfect as they are. */
// @ts-nocheck
import { Mesh } from 'three/webgpu';
import { saltPlace } from '../../salt/country';
import { clays, plate } from '../../salt/shards';
import { fan, standing } from '../../salt/shells';
import { bigPearl, peeper } from '../../salt/things';
import { level, LOW, PEARL, PEEPERS, WINDS } from './level';

/** The great ones: which form, where, how high, how they lean. The one behind the long curl is what the curl was cut from. */
const GREAT = [
  [0, 4, -8, -20, 17, -0.16, 0.1, 0.06],
  [1, 21, -6, -27, 13, 0.42, -0.2],
  [1, 37, -7, -34, 11, -0.5, 0.2],
  [0, 51, -9, -15, 9.5, 0.95, -0.15, 0.1],
  [0, 79, -16, -17, 19, 0.2, -0.14, 0.05],
  [1, 104, -15, -25, 15, -0.28, 0.2],
  [0, 118, -14, -19, 10, 0.5, -0.3],
];
/** And some that never grew: beside the way. */
const SMALL = [
  [2, -2.6, -0.35, -2, 1.9, 0.35, 0.2],
  [2, 19.4, -0.3, -2.1, 1.5, -0.5, 0.3],
  [2, 20.6, -0.3, -2.4, 2.2, 0.2, -0.2],
  [2, 57.6, 4.6, -2.2, 1.7, -0.4, 0.1],
  [2, 99.4, -7, -2.2, 2.3, 0.5, -0.1],
  [2, 90, -7, -2.3, 1.6, -0.25, 0.3],
  [2, 121, -5.3, -2.2, 1.8, -0.4, 0],
];
export const shells = saltPlace(
  level,
  {
    open: ['sh_wall'],
    camera: { back: 21.5, stop: [-10, 125, -5.6, 9] },
    // the shore he comes in on is ground, not a shelf
    extra: [
      [-12, 5, -20, -0.04],
      // under the roof there is a wall behind him, and the steps grow out of it
      [36.5, 59.4, -20, 3.6, -1.1, -3.6],
      // what the ends of the curl lean on
      [65.5, 67.3, -20, -1.3, -1.25, -3.3],
      [79, 80.8, -20, 5.1, -1.25, -3.3],
    ],
  },
  WINDS,
  async (K, root, w0, rest, breaks) => {
    const forms = [fan({ ribs: 11, seed: 1 }), fan({ ribs: 7, open: 1.0, bowl: 0.55, seed: 5, torn: 0.12 }), fan({ ribs: 9, seed: 3, fine: 0.45, torn: 0.03 })]; // prettier-ignore
    standing(root, forms, GREAT);
    standing(root, forms, SMALL, true);
    await rest();
    // the greatest of the shut ones, up where he rests
    const old = peeper(3);
    old.g.scale.set(6.4, 6, 6);
    old.g.position.set(73, 0.4, -19);
    old.g.rotation.set(0.12, -0.12, 0.07);
    old.g.traverse((q) => (q.castShadow = false)); // (its shadow would fall where nobody looks)
    root.add(old.g);
    const r = PEARL.size / 2,
      ball = bigPearl(r * 1.05);
    root.add(ball);
    // the screen stands: a plate on its edge
    const wall = level.shell.blocks.find((b) => b.id === 'sh_screen'),
      screen = new Mesh(plate('shell', wall.y1 - wall.y0, 31, { thick: 0.5, half: 1.25, big: 1.15 }).rotateZ(Math.PI / 2), clays().shell); // prettier-ignore
    // (its pieces were laid out lying: they fall the way they stand)
    const P = screen.geometry.attributes.piece;
    for (let i = 0; i < P.count; i++) P.setXY(i, -P.getY(i), P.getX(i));
    screen.position.set(wall.u0, wall.y0, 0);
    screen.castShadow = screen.receiveShadow = true;
    root.add(screen);
    breaks.also(screen, 'sh_screen');
    await rest?.();
    const all = PEEPERS.map(([u, y], k) => {
      const q = peeper(k);
      q.g.position.set(u, y - 0.1, -1.3);
      q.g.scale.setScalar(0.72 + 0.2 * (k % 3));
      root.add(q.g);
      return q;
    });
    let beat = -1,
      calm = 0;
    return (w, f) => {
      const G = w.groups.sh_pearl;
      ball.position.set(PEARL.u0 + r + G.du, LOW + r + G.dy, 0);
      ball.rotation.z = -G.du / r;
      if (f.beat === beat) return;
      beat = f.beat;
      // it only looks when he sits still up there; and shuts, rather quickly, when he stirs
      const h = w.hero,
        rests = h.on === 'sh_top' && Math.abs(h.vx) < 0.2;
      calm = rests ? calm + 1 : 0;
      old.act(beat, calm > 26 ? 1 : 0, h.u - 73, h.y - 3);
      all.forEach((q, k) => {
        const [u, y] = PEEPERS[k];
        if (Math.abs(w.hero.u - u) < 24) q.act(beat, w.flags[`sh_peep${k}`] ?? 0, w.hero.u - u, w.hero.y - y);
      });
    };
  },
);
