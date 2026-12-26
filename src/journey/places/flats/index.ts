/** The Salt Flats: blades the wind has left over, each standing on its own likeness, and far out between them, the first time one sees it, something that glides. It never stops and it never hurries. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { saltPlace } from '../../salt/country';
import { shapes } from '../../salt/polisher-view';
import { clays, plate } from '../../salt/shards';
import { blade, eye, twice } from '../../salt/still';
import { domes } from '../../salt/things';
import { salts, saltOf } from '../../worlds/salt';
import { BRINE, floorOf } from './view';
import { level } from './level';

/** The blades: which, where, how far, how high, how turned. In threes and alone, never in a row. */
const FAR = [
  [1, -4, -40, 12, 0.1],
  [2, 3.5, -46, 8, 0.4],
  [0, 21, -58, 17, -0.1],
  [2, 48, -16, 8.4, 0.2],
  [0, 57, -62, 13, 0.3],
  [1, 62, -70, 9, 0],
  [1, 84, -36, 14.5, -0.15],
  [2, 90, -41, 8.5, 0.5],
  [0, 109, -64, 12, 0.2],
];
export const flats = saltPlace(
  level,
  { legs: true, camera: { back: 20, stop: [-10, 113.6, 0.6, 10] } },
  [],
  async (K, root, w, rest, breaks) => {
    // ---- what stands out there, and stands on its head in the brine
    const paint = saltOf('flats').paint,
      forms = [];
    for (const [seed, r] of [
      [3, 0.3],
      [11, 0.42],
      [20, 0.24],
    ]) {
      // prettier-ignore
      forms.push(blade(seed, r, paint, 0.05));
      await rest();
    }
    const out = new Group();
    for (const [kind, x, z, h, turn] of FAR) {
      const m = new Mesh(forms[kind], salts('brightFar'));
      m.position.set(x, BRINE - 0.1, z);
      m.scale.set(h * 1.15, h, h);
      m.rotation.y = turn;
      out.add(m);
    }
    await domes(out, [[122, BRINE - 1, -52, 11, 11, 8]], rest); // the first of what comes next
    root.add(out, twice(out, BRINE), floorOf(-10, 114));
    // one of the blades is somebody
    const lids = [0, 1].map((i) => {
      const e = eye('#e9ddd0', '#7f9a9c');
      e.g.scale.setScalar(i ? 0.24 : 0.3);
      e.g.position.set(48.35 + 0.72 * i, 1.55 + 0.14 * i, -14.6);
      root.add(e.g);
      return e;
    });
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
    it.scale.setScalar(2.1);
    const under = it.clone();
    under.scale.y *= -1;
    root.add(it, under);
    let beat = -1;
    return (w, f) => {
      // it goes by out there, evenly, all the time
      const x = 34 + ((w.t * 1.9 + 28) % 96);
      it.position.set(x, BRINE, -44);
      under.position.set(x, BRINE, -44);
      if (f.beat === beat) return;
      beat = f.beat;
      // it looks after him once he has gone by, and has seen nothing when he turns round
      const h = w.hero,
        looks = h.u > 51 && h.u < 66 && h.face > 0;
      lids.forEach((e, i) => e.act(looks && (beat + i) % 41 > 1 ? (i ? 0.75 : 1) : 0, h.u - 48, h.y - 1.5));
    };
  },
);
