/** Hush: the hall of perfect things, the one that made them so, and the one with the eye, which it is not done with yet. */
// @ts-nocheck
import { Color, Group } from 'three/webgpu';
import { saltPlace } from '../../salt/country';
import { polisherView } from '../../salt/polisher-view';
import { polisherOf } from '../../salt/polisher';
import { beastView } from '../../beast/draw';
import { casing } from '../../salt/casing';
import { rubbed } from '../../salt/floors';
import { rank } from '../../salt/giants';
import { twice } from '../../salt/still';
import { cased, chips, small } from '../../salt/small';
import { GALLERY, HOPPER, level, POSTS, STUCK } from './level';

/** Its light has to be told from an evening that is as pale as it is: more yellow than anything here. */
const LAMP = new Color('#ffd98a').multiplyScalar(1.25);
/** How deep the floor of the hall lies behind the way. */
const FLOOR = -2.6;
/** The perfect ones: small ones that hopped once, in a row. */
const ROW = [
  [-8.6, 0, -1.6],
  [-6.4, 0, -1.6],
  [-4.2, 0, -1.6],
  [6.6, 0, -1.7],
  [8.9, 0.9, -1.4],
  [16, 1.5, -1.6],
  [18.2, 1.5, -1.6],
  [47.9, GALLERY, -0.8],
  [48.5, GALLERY, -0.8],
  [50, GALLERY, -0.8],
  [89.5, 0.9, -1.7],
  [91.6, 0.9, -1.7],
];
export const hush = saltPlace(
  level,
  { camera: { back: 21.5, up: 1.9, stop: [-10, 114, 2.4, 9] } },
  [],
  async (K, root, w0, rest) => {
    for (const [i, [u, y, z]] of ROW.entries()) cased(root, u, y, z, i, 1.1 + 0.4 * ((i * 7) % 3));
    await rest?.();
    const hall = new Group(),
      row = (from, every, z, size, turn = 0) => Array.from({ length: Math.ceil(170 / every) }, (_, i) => [from + i * every, FLOOR, z, size, turn]); // prettier-ignore
    hall.add(rank('bower', row(-20, 13, -17, 0.72, 0.25), 0.4));
    await rest?.();
    hall.add(rank('walker', row(-24, 19.5, -32, 1.12), 0.56));
    await rest?.();
    hall.add(rank('plant', row(-34, 13, -50, 1.5), 0.42));
    root.add(hall, twice(hall, FLOOR), rubbed(-10, 114, FLOOR, '#c3d2d2', 0.8, 0.5));
    await rest?.();
    const hop = small(root, HOPPER.u, HOPPER.y, -0.7, 5, 1.2),
      it = polisherView(root, 'hush', (w) => POSTS[polisherOf(w, 'hush').post].half, { tint: LAMP, strong: 1.35 }),
      held = new Group(),
      beast = beastView(held),
      // what holds it: white, up to its neck
      white = casing(held),
      bits = chips(root, 70);
    root.add(held);
    const lair = { shell: 'hush', lo: 0, hi: 120, ground: () => 0.9, rocks: [], speed: 5, run: 3, pant: 3 };
    let beat = -1,
      at = HOPPER.u,
      way = 1;
    return (w, f) => {
      it.update(w, f);
      const G = w.groups.hu_stuck;
      // it is there to be seen only from the end of the slide on
      held.visible = w.hero.shell !== 'hush' || (w.hero.u > 66 && !(w.flags.hu_free && w.t - w.flags.hu_free > 9));
      if (held.visible) beast.update(w, f, lair);
      white.g.position.set(STUCK + G.du, 0.9 + G.dy, -1.9);
      if (f.beat === beat) return;
      beat = f.beat;
      bits.update();
      white.update(beat, w.flags.hu_free ? 1 : 0, ([x, y]) => bits.pop(STUCK + x, 0.9 + y, -0.6, 0.9, 26, 1.3, 1.3));
      const isStill = !!w.flags.hu_hopper;
      if (isStill) {
        hop.set(true);
        return hop.act(beat, { x: 0, x0: at });
      }
      // to and fro it hops, a hand's breadth at a time, and has not understood yet
      const n = beat % 13;
      if (n === 0) {
        if (Math.abs(at + way * 0.4 - HOPPER.u) > 0.9) way = -way;
        hop.jump(beat);
      }
      if (n > 1 && n < 7) at += way * 0.08;
      hop.act(beat, { x: way * 2, y: 0.3, glad: true, x0: at });
    };
  },
);
