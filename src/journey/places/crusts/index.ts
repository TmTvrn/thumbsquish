/** Drawn in grey from its rules, until its scenery is made: and the domes behind, and the small ones the white has caught. Free again they hop, and look after him. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { DARK, FAR, kit } from '../grey-blocks';
import { greySalt } from '../../salt/grey';
import { CAUGHT, level, NEED, ROOF, WINDS } from './level';

const BRICK = '#b5644e';
export const crusts = greySalt(
  level,
  { hour: 'late', sky: 'low', camera: { back: 20.5, stop: [-10, 120, -3.4, 14] } },
  WINDS,
  (K, root) => {
    for (const [x, r] of [
      [9, 18],
      [48, 15],
      [105, 16],
    ])
      K.boulder(BRICK, x, 0, -13 - r * 0.5, [r, ROOF + 3, r * 0.5], x, 0.03);
    K.boulder(FAR, 75, -2, -30, [12, 9, 6], 3, 0.05);
    const small = CAUGHT.map(([u, y], k) => {
      const g = new Group(),
        cased = new Group();
      kit(g).boulder('#54666b', 0, 0.3, 0, [0.34, 0.32, 0.3], k, 0.08);
      kit(g).eye(0.06, 0.5, 0.2, 0.15, [0.2, 0, 1], 0);
      for (const s of [-1, 1]) kit(g).boulder(DARK, 0.16 * s, 0.04, 0.08, [0.12, 0.07, 0.14], k + s, 0.05);
      kit(cased).boulder('#ffffff', 0, 0.34, 0, [0.46, 0.46, 0.42], k + 9, 0.12);
      g.add(cased);
      g.position.set(u, y, -0.95);
      root.add(g);
      return { g, cased };
    });
    // the dish that wants a weight: a dark rim, and a bead before it for every pinch. They stand up as it fills
    const dish = level.things.find((t) => t.id === 'cr_dish');
    K.boulder('#54666b', dish.u, 0, -0.2, [dish.w / 2 + 0.25, 0.13, 1], 4, 0.03);
    const beads = Array.from({ length: NEED }, (_, k) => {
      const g = new Group();
      kit(g).boulder('#f0dcae', 0, 0, 0, [0.15, 0.15, 0.15], k, 0.06);
      g.position.set(dish.u + (k - (NEED - 1) / 2) * 0.42, 0, 1);
      root.add(g);
      return g;
    });
    let beat = -1;
    return (w, f) => {
      if (f.beat === beat) return;
      beat = f.beat;
      const load = w.things.find((t) => t.def.id === 'cr_dish')?.data.load ?? 0;
      beads.forEach((g, k) => {
        g.position.y = k < load ? 0.42 : 0.12;
        g.scale.setScalar(k < load ? 1.35 : 0.8);
      });
      small.forEach(({ g, cased }, k) => {
        const since = w.flags[`cr_free${k}`] ? w.t - w.flags[`cr_free${k}`] : -1,
          [u, y] = CAUGHT[k];
        cased.visible = since < 0;
        // caught it only trembles; free, it hops for joy and then keeps an eye on him
        g.position.x = u + (since < 0 && beat % 24 < 4 ? 0.02 * (beat % 2 ? 1 : -1) : 0);
        const hops = since >= 0 && (since < 3 || beat % 40 < 8);
        g.position.y = y + (hops ? 0.55 * Math.abs(Math.sin(beat * 0.39)) : 0);
        g.rotation.y = since < 0 ? 0 : Math.max(-0.9, Math.min(0.9, (w.hero.u - u) * 0.4));
      });
    };
  },
);
