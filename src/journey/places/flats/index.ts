/** The Salt Flats: towers the wind has cut, and far out between them, the first time one sees it, something that glides. It never stops and it never hurries. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { saltPlace } from '../../salt/country';
import { shapes } from '../../salt/polisher-view';
import { clays, plate } from '../../salt/shards';
import { towers } from '../../salt/things';
import { level } from './level';

export const flats = saltPlace(
  level,
  { hour: 'late', sky: 'noon', camera: { back: 20, stop: [-10, 113.6, 0.6, 10] } },
  [],
  async (K, root, w, rest, breaks) => {
    await towers(
      root,
      Array.from({ length: 9 }, (_, i) => [-6 + i * 17, -5, -34 - ((i * 13) % 9), 2.6 + 0.8 * (i % 3), 9 + ((i * 5) % 7)]), // prettier-ignore
      rest,
    );
    const it = new Group(),
      S = shapes();
    // the heap of old crust: plates that slid over each other, and it breaks like them
    for (const [i, [u, y, wide]] of [
      [104.42, 0.3, 1.3],
      [104.62, 0.56, 1.0],
      [104.5, 0.82, 0.85],
    ].entries()) {
      const m = new Mesh(plate('crust', wide, 71 + i, { half: 0.8 - 0.12 * i, thick: 0.26, big: 0.5 }), clays().crust);
      m.position.set(u, y, 0);
      m.rotation.y = 0.12 * (i - 1);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      breaks.also(m, 'fl_heap');
    }
    it.add(new Mesh(S.body, S.clay), new Mesh(S.hem, S.clay));
    it.scale.setScalar(1.15);
    it.rotation.y = -0.5;
    root.add(it);
    return (w) => {
      it.position.set(62 + ((w.t * 1.7) % 64), 1.9, -25);
    };
  },
);
