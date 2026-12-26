/** Mother-of-Pearl: the great pearl that lies in his way, a screen of shell, and the shut ones beside the way that open a crack to look at somebody as perfect as they are. */
// @ts-nocheck
import { Mesh } from 'three/webgpu';
import { saltPlace } from '../../salt/country';
import { clays, plate } from '../../salt/shards';
import { bigPearl, peeper } from '../../salt/things';
import { level, LOW, PEARL, PEEPERS, WINDS } from './level';

export const shells = saltPlace(
  level,
  { hour: 'late', sky: 'noon', camera: { back: 21.5, stop: [-10, 125, -5.6, 9] } },
  WINDS,
  async (K, root, w0, rest, breaks) => {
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
    let beat = -1;
    return (w, f) => {
      const G = w.groups.sh_pearl;
      ball.position.set(PEARL.u0 + r + G.du, LOW + r + G.dy, 0);
      ball.rotation.z = -G.du / r;
      if (f.beat === beat) return;
      beat = f.beat;
      all.forEach((q, k) => {
        const [u, y] = PEEPERS[k];
        if (Math.abs(w.hero.u - u) < 24) q.act(beat, w.flags[`sh_peep${k}`] ?? 0, w.hero.u - u, w.hero.y - y);
      });
    };
  },
);
