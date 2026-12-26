/** Drawn in grey from its rules, until its scenery is made: the hall of perfect things, the one that made them so, and the one with the eye, which it is not done with yet. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { DARK, kit } from '../grey-blocks';
import { greySalt } from '../../salt/grey';
import { polisherView } from '../../salt/polisher-view';
import { polisherOf } from '../../salt/polisher';
import { beastView } from '../../beast/draw';
import { cased, small } from '../../salt/small';
import { GALLERY, HOPPER, level, PLINTHS, POSTS, STUCK } from './level';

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
export const hush = greySalt(
  level,
  { hour: 'dusk', camera: { back: 21.5, up: 1.9, stop: [-10, 114, 2.4, 9] } },
  [],
  (K, root, w0) => {
    for (const [i, [u, y, z]] of ROW.entries()) cased(root, u, y, z, i, 0.9 + 0.35 * ((i * 7) % 3));
    for (const [, a, b, y] of PLINTHS) K.boulder('#e9edf0', (a + b) / 2, y + 0.02, 0, [(b - a) / 2 + 0.1, 0.06, 0.9], 2, 0.02); // prettier-ignore
    const hop = small(root, HOPPER.u, HOPPER.y, -0.7, 5),
      it = polisherView(root, 'hush', (w) => POSTS[polisherOf(w, 'hush').post].half),
      held = new Group(),
      beast = beastView(held),
      crust = new Group();
    // what holds it: white, up to its neck
    for (const [x, y, z, r, s] of [
      [-1.3, 0.3, 0.2, 1.1, 1],
      [1.2, 0.5, 0, 1.5, 2],
      [0.2, 0.4, 0.9, 1.3, 3],
      [1.3, 1.7, -0.3, 1.2, 4],
    ])
      kit(crust).boulder('#ffffff', x, y, z, [r, r * 0.85, r], s, 0.12);
    const cap = kit(crust).boulder('#ffffff', -0.3, 2.9, 0.2, [0.9, 0.4, 0.8], 6, 0.15);
    held.add(crust);
    root.add(held);
    const lair = { shell: 'hush', lo: 0, hi: 120, ground: () => 0.9, rocks: [], speed: 5, run: 3, pant: 3 };
    let beat = -1;
    void w0;
    return (w, f) => {
      it.update(w, f);
      const G = w.groups.hu_stuck;
      // it is there to be seen only from the end of the slide on
      held.visible = w.hero.shell !== 'hush' || (w.hero.u > 66 && !(w.flags.hu_free && w.t - w.flags.hu_free > 9));
      if (held.visible) beast.update(w, f, lair);
      crust.position.set(STUCK + G.du, 0.9 + G.dy, -1.6);
      cap.visible = !w.flags.hu_free;
      if (f.beat === beat) return;
      beat = f.beat;
      const isStill = !!w.flags.hu_hopper;
      hop.set(isStill);
      if (!isStill) {
        hop.g.position.set(HOPPER.u + 0.5 * Math.sin(beat * 0.11), 0.6 * Math.abs(Math.sin(beat * 0.42)), -0.7);
        hop.g.rotation.y = Math.sin(beat * 0.11) * 0.8;
      }
    };
  },
);
void DARK;
