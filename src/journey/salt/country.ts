/** What every place of the salt country has besides its ground: the white that creeps, crust and shell that break, and salt on the wind. Its clays: clays.ts; what breaks: shards.ts; the white and the wind: crystals.ts. */
// @ts-nocheck
import { Mesh } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { greyAny } from '../places/grey-any';
import { salt as LAND } from '../worlds/salt';
import { BEAT, HIM } from './clays';
import { bed, wind } from './crystals';
import { plates } from './shards';
import { sharpAt, type Sharp } from './white';

/** The hours of the salt: a hard sky that is no sky's colour, so that what is white is seen; and after it the white night. */
const SKIES = {
  noon: { back: '#2f7d86', up: '#cfeef0', down: '#7a4f42', key: ['#fff6e6', 3.7], dir: [-0.5, 0.72, 0.5], rim: ['#ffd9b0', 2.2] }, // prettier-ignore
  low: { back: '#5b8f94', up: '#d6ebe6', down: '#8a5346', key: ['#ffe7c8', 3.7], dir: [-0.74, 0.5, 0.5], rim: ['#ffb893', 2.6] }, // prettier-ignore
};
const skyOf = (look, s) =>
  s && {
    ...look,
    key: { dir: s.dir, color: s.key[0], power: s.key[1] },
    rim: { ...look.rim, color: s.rim[0], power: s.rim[1] },
    sky: { ...look.sky, up: s.up, down: s.down },
    env: { ...look.env, up: s.up, mid: s.back, down: s.down },
    fog: { ...look.fog, color: s.back },
    back: s.back,
  };
/** `sky`: one of SKIES, instead of the hour's own. more(K, root, w, rest, plates): what only one place has. */
export const saltPlace = (level, { sky, ...o }, sharps: Sharp[] = [], more?) => {
  const place = greyAny(level, {
    ...o,
    giants: false,
    async more(K, root, w: World, rest) {
      const breaks = await plates(root, w, level, rest);
      for (const g of breaks.ropes) {
        const m = new Mesh(g, LAND.rope());
        m.castShadow = true;
        root.add(m);
      }
      const beds = level.things.filter((t) => t.kind === 'white').map((t) => ({ t, lay: bed(root, w, t), far: (t.w ?? 2) / 2 + 22 })), // prettier-ignore
        winds = sharps.map((q) => ({ q, blow: wind(root, q) }));
      await rest?.();
      const each = await more?.(K, root, w, rest, breaks);
      let beat = -1;
      return (now: World, f: Frame) => {
        const h = now.hero,
          isHere = h.shell === level.id;
        if (isHere) HIM.value.set(h.u, h.y, 0);
        if (f.beat !== beat) {
          beat = f.beat;
          BEAT.value = beat % 5040;
          breaks.update(now, f);
          for (const q of beds) if (!isHere || Math.abs(h.u - q.t.u) < q.far) q.lay(f);
          for (const q of winds) if (!isHere || Math.abs(h.u - q.q.u0) < 26) q.blow(sharpAt(q.q, now.t), f);
        }
        each?.(now, f);
      };
    },
  });
  return sky ? { ...place, look: skyOf(place.look, SKIES[sky]) } : place;
};
