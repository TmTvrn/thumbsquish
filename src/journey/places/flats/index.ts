/** The Salt Flats: towers the wind has cut, and far out between them, the first time one sees it, something that glides. It never stops and it never hurries. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { saltPlace } from '../../salt/country';
import { shapes } from '../../salt/polisher-view';
import { towers } from '../../salt/things';
import { level } from './level';

export const flats = saltPlace(
  level,
  { hour: 'late', sky: 'noon', camera: { back: 20, stop: [-10, 113.6, 0.6, 10] } },
  [],
  async (K, root, w, rest) => {
    await towers(
      root,
      Array.from({ length: 9 }, (_, i) => [-6 + i * 17, -5, -34 - ((i * 13) % 9), 2.6 + 0.8 * (i % 3), 9 + ((i * 5) % 7)]), // prettier-ignore
      rest,
    );
    const it = new Group(),
      S = shapes(),
      heap = root.children.length;
    void heap;
    it.add(new Mesh(S.body, S.clay), new Mesh(S.hem, S.clay));
    it.scale.setScalar(1.15);
    it.rotation.y = -0.5;
    root.add(it);
    return (w) => {
      it.position.set(62 + ((w.t * 1.7) % 64), 1.9, -25);
    };
  },
);
