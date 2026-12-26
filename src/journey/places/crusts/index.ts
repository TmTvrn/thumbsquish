/** The Domes: old and red, one behind the other; the dish that wants a weight; and the small ones the white has caught. Free again they hop, and look after him. */
// @ts-nocheck
import { saltPlace } from '../../salt/country';
import { chips, small } from '../../salt/small';
import { domes, scale } from '../../salt/things';
import { CAUGHT, level, NEED, ROOF, WINDS } from './level';

export const crusts = saltPlace(
  level,
  { hour: 'late', sky: 'low', camera: { back: 20.5, stop: [-10, 120, -3.4, 14] } },
  WINDS,
  async (K, root, w0, rest) => {
    await domes(
      root,
      [
        [9, -3, -21, 18, ROOF + 5, 8],
        [48, -3, -20, 15, ROOF + 5, 7],
        [76, -3, -34, 12, 10, 6],
        [105, -3, -20, 16, ROOF + 5, 7],
      ],
      rest,
    );
    const all = CAUGHT.map(([u, y], k) => {
        const q = small(root, u, y, -0.95, [5, 4, 2, 7][k], 1.25);
        q.set(true);
        return q;
      }),
      dish = level.things.find((t) => t.id === 'cr_dish'),
      wants = scale(dish.u, 0, dish.w, NEED),
      bits = chips(root);
    root.add(wants.g);
    let beat = -1;
    return (w, f) => {
      if (f.beat === beat) return;
      beat = f.beat;
      wants.act(beat, w.things.find((t) => t.def.id === 'cr_dish')?.data.load ?? 0);
      bits.update();
      all.forEach((q, k) => {
        const since = w.flags[`cr_free${k}`] ? w.t - w.flags[`cr_free${k}`] : -1,
          [u, y] = CAUGHT[k];
        if (since >= 0 && q.shell.visible) {
          if (since < 1) bits.pop(u, y + 0.4, -0.7, y, 16);
          q.set(false);
          q.jump(beat + 2);
        }
        // free, it hops for joy and then keeps an eye on him
        q.act(beat, { x: w.hero.u - u, y: w.hero.y - y, hop: since >= 0 && (since < 3.2 || (beat + k * 9) % 52 === 0), glad: since < 5 }); // prettier-ignore
      });
    };
  },
);
