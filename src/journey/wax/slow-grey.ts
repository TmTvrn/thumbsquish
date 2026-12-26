/** The slow one in grey: a loaf with a jaw. What it is about to do is seen in its mouth: wide open before it shuts on him, nibbling on wood, chewing long on clay. On twos. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { PALE } from './grey';
import { slowOf, SLOW } from './slow';

const HIDE = '#a4604c',
  BELLY = '#c08a6c',
  MOUTH = '#38110f',
  EYE = '#f4ead8';
/** `coats`: how much wax lies on it, 0 to 3. */
export function drawSlow(kitOf, root: Group, id: string, coats: (w: World) => number = () => 0) {
  const all = new Group(),
    body = new Group(),
    head = new Group(),
    jaw = new Group(),
    B = kitOf(body),
    H = kitOf(head),
    J = kitOf(jaw);
  root.add(all);
  all.add(body, head);
  head.add(jaw);
  // the loaf: his ground runs over it, from the tail up
  B.boulder(HIDE, -1.95, 0.32, 0, [0.85, 0.4, 0.75], 3, 0.06);
  B.boulder(HIDE, -1.1, 0.55, 0, [1.15, 0.66, 1], 5, 0.05);
  B.boulder(HIDE, 0.1, 0.62, 0, [1.35, 0.7, 1.12], 2, 0.05);
  B.boulder(BELLY, -0.4, 0.2, 0.15, [1.9, 0.3, 1.05], 7, 0.05);
  // little feet that hardly reach the ground
  const feet = [-1.5, -0.6, 0.3, 1].map((x, k) => B.boulder(BELLY, x, 0.1, 0.95, [0.24, 0.16, 0.24], k, 0.05));
  head.position.set(0.55, 0.55, 0);
  H.boulder(HIDE, 0.55, 0.3, 0, [0.88, 0.46, 1.05], 4, 0.05);
  H.boulder(MOUTH, 0.55, -0.05, 0.05, [0.72, 0.2, 0.92], 6, 0.03);
  const lids = [],
    eyes = [];
  for (const z of [0.72, -0.1]) {
    const x = 0.72 + (z > 0 ? 0 : 0.3);
    eyes.push(H.boulder(EYE, x, 0.5, z + 0.24, [0.21, 0.19, 0.16], 1, 0.02));
    eyes.push(H.boulder(0.03, x + 0.07, 0.47, z + 0.38, [0.08, 0.09, 0.05], 1, 0.02));
    lids.push(H.boulder(HIDE, x, 0.58, z + 0.25, [0.26, 0.2, 0.21], 8, 0.04));
  }
  // the jaw: wider than the rest of it, and it sticks out
  jaw.position.set(0, -0.1, 0);
  J.boulder(BELLY, 0.72, -0.18, 0, [0.98, 0.3, 1.12], 9, 0.05);
  J.boulder(MOUTH, 0.66, 0.02, 0.05, [0.72, 0.12, 0.9], 3, 0.03);
  for (const [x, z, h] of [[1.38, 0.55, 0.24], [1.5, 0.05, 0.2], [1.05, 0.95, 0.27], [0.6, 1.06, 0.2]]) J.boulder(EYE, x, 0.12, z, [0.09, h, 0.08], 2, 0.04); // prettier-ignore
  const drapes = [
      B.boulder(PALE, -0.3, 1.02, 0, [1.05, 0.28, 0.98], 11, 0.16),
      B.boulder(PALE, -1.3, 0.8, 0, [0.95, 0.35, 0.96], 12, 0.16),
      H.boulder(PALE, 0.55, 0.62, -0.1, [0.62, 0.22, 0.8], 13, 0.16),
    ],
    shroud = B.boulder(PALE, -0.2, 0.75, 0.1, [2.45, 1, 1.35], 14, 0.09),
    bubble = H.boulder('#e9d6b0', 1.5, 0.35, 0.75, [0.3, 0.3, 0.3], 1, 0.02);
  return (w: World, f: Frame) => {
    const b = slowOf(w, id),
      t = Math.floor(b.t * 12) / 12,
      odd = f.beat % 2,
      slow = Math.sin((f.beat / 12) * 1.7),
      isAsleep = b.s === 'sleep';
    // it turns through a narrow middle
    const turn = b.turning > 0 ? Math.max(0.25, Math.abs(1 - (2 * b.turning) / 0.45)) : 1,
      side = b.turning > 0.22 ? -b.dir : b.dir;
    all.position.set(b.u, b.y, 0);
    all.scale.set(side * turn, 1, 1);
    const walks = b.s === 'go';
    body.scale.set(1 + (walks ? 0.035 * (f.beat % 4 < 2 ? 1 : -1) : 0), 1 + (isAsleep ? 0.05 * slow : 0), 1);
    feet.forEach((m, k) => (m.position.y = 0.1 + (walks && (f.beat + k * 2) % 4 < 2 ? 0.12 : 0)));
    const open =
      b.s === 'gape'
        ? 0.62 + 0.06 * odd
        : b.s === 'bite'
          ? 0.4 * (t < 0.25 ? 1 : 0)
          : b.s === 'chew' || b.s === 'taste'
            ? 0.2 * (Math.floor(b.t * 5) % 2)
            : isAsleep
              ? 0.1 + 0.05 * slow
              : 0.06;
    jaw.rotation.z = -open;
    head.rotation.z = b.s === 'gape' ? 0.28 : walks ? 0.03 * (f.beat % 6 < 3 ? 1 : -1) : isAsleep ? -0.12 : 0;
    head.scale.y = b.s === 'taste' ? 1.12 + 0.05 * odd : b.s === 'chew' ? 1.04 + 0.04 * odd : 1;
    // half asleep: the lids hang. They go up for him
    const up = b.s === 'gape' || b.s === 'taste' ? 0.2 : b.s === 'chew' ? 0.05 : 0;
    for (const l of lids) l.position.y = (isAsleep ? 0.5 : 0.58) + up + (f.beat % 40 < 2 ? -0.08 : 0);
    const n = coats(w);
    drapes.forEach((m, k) => (m.visible = n > k));
    shroud.visible = b.s === 'wax';
    if (shroud.visible) shroud.scale.set(2.45 + 0.05 * odd, (1 + 0.05 * odd) * SLOW.hump * 0.8, 1.35);
    bubble.visible = isAsleep;
    const blow = 0.12 + 0.24 * Math.max(0, slow);
    bubble.scale.set(blow, blow, blow);
  };
}
