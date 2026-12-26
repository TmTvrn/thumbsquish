/** The Domes: old and red, one behind the other; the dish that wants a weight; and the small ones the white has caught. Free again they hop, and look after him. */
// @ts-nocheck
import { saltPlace } from '../../salt/country';
import { chips, small } from '../../salt/small';
import { eye } from '../../salt/still';
import { domes, scale } from '../../salt/things';
import { CAUGHT, level, NEED, ROOF, WINDS } from './level';
import { HALLS, hall, PEEP, shafts } from './view';

export const crusts = saltPlace(
  level,
  { legs: true, camera: { back: 20.5, stop: [-10, 120, -3.4, 14] } },
  WINDS,
  async (K, root, w0, rest) => {
    for (const [i, q] of HALLS.entries()) {
      root.add(hall(q, i));
      await rest();
    }
    root.add(shafts(HALLS));
    // outside, one behind the other, as far as one can see
    await domes(root, [[74, -9, -36, 13, 17, 8], [91, -9, -62, 17, 24, 9], [60, -9, -74, 15, 19, 8]], rest); // prettier-ignore
    // somebody lives behind the wall
    const eyes = PEEP.map(([x, y, z, s], i) => {
      const e = eye('#7d3a2c', i < 2 ? '#d9a24a' : '#8fb7b0');
      e.g.position.set(x, y, z);
      e.g.scale.setScalar(s);
      root.add(e.g);
      return e;
    });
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
      // they look on while he is busy, and are gone when he stands still and might look back
      eyes.forEach((e, i) => {
        const [x, y] = PEEP[i],
          h = w.hero,
          busy = Math.abs(h.vx) > 0.4 || !h.on;
        if (Math.abs(h.u - x) > 20) return;
        e.act(busy && Math.abs(h.u - x) < 13 && (beat + 7 * (i >> 1)) % 37 > 1 ? 1 : 0, h.u - x, h.y - y);
      });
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
