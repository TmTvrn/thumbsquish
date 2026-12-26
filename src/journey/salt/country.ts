/** What every place of the salt country has besides its ground: the white that creeps, crust and shell that break, and salt on the wind. Its clays: clays.ts; what breaks: shards.ts; the white and the wind: crystals.ts. */
// @ts-nocheck
import { Mesh } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { greyAny } from '../places/grey-any';
import { rope, salts, saltOf } from '../worlds/salt';
import { dressed } from '../worlds/world';
import { dressCut } from './carved';
import { BEAT, HIM } from './clays';
import { bed, wind } from './crystals';
import { plates } from './shards';
import { sharpAt, type Sharp } from './white';

const BARE = typeof location !== 'undefined' && /[?&]bare\b/.test(location.search);
/** A place of this country, in its own hour (worlds/salt.ts, MOODS). legs: what nothing holds stands on thin legs of salt instead of hanging. more(K, root, w, rest, plates): what only one place has. */
export const saltPlace = (level, { legs, ...o }, sharps: Sharp[] = [], more?) => {
  const land = saltOf(level.id),
    make = BARE ? (q) => greyAny(level, q) : (q) => dressed(level, land, q);
  return make({
    hour: 'late',
    ...o,
    giants: false,
    async more(K, root, w: World, rest) {
      const breaks = await plates(root, w, level, rest, legs);
      for (const g of breaks.ropes) {
        const m = new Mesh(legs ? dressCut(g, land.paint) : g, legs ? salts('bright') : rope());
        m.castShadow = m.receiveShadow = true;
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
};
