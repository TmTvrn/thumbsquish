/**
 * What can be asked for in the page's address:
 *   ?area=canyon|rope|feet|chase|cave|climb|crown|shore  start there, and load only that (several: area=cave,climb)
 *   ?at=x,y    put him there                 ?size=n    how many pinches he has with him (1..13)
 *   ?still     stand still, driven through window.__g (tools/look.mjs)
 *   ?hold      the painting's camera and pose           ?pose=n  how far he runs up to it
 *   With ?area, ?at, ?still or ?hold what was saved is neither used nor written over.
 *   ?dpr=n     pixels to a pixel             ?tex=512   painted pictures of this size       ?fps
 */
import { ORDER } from './level';
import type { PlaceId } from './places';

const Q = new URLSearchParams(location.search),
  number = (name: string) => Number(Q.get(name)) || undefined;
export const options = {
  places: (Q.get('area')?.split(',') ?? [...ORDER]) as PlaceId[],
  at: Q.get('at')?.split(',').map(Number),
  size: number('size'),
  still: Q.has('still'),
  hold: Q.has('hold'),
  save: !['area', 'at', 'still', 'hold'].some((k) => Q.has(k)),
  runUp: number('pose') ?? 3.35,
  dpr: number('dpr'),
  textures: number('tex'),
  fps: Q.has('fps'),
};
