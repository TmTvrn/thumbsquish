/** What is kept between visits: the place he last came into, the clay that was stamped off him, and what the player has chosen. Storage may be missing or throw: then nothing is kept. */
import type { Settings } from '../core/settings';
import type { World } from '../core/world';
import { mindOf } from '../rules/mind';
import { JOURNEY_PINCHES, POT_PINCHES } from '../rules/tuning';
import { ORDER } from './level';
import type { Stretch } from './level/stretch';
import { FEET, STUCK } from './places/feet/level';

export const KEY = 'thumbsquish';
const VERSION = 1;
export type Store = Pick<Storage, 'getItem' | 'setItem'>;
export interface Save {
  /** null: from the beginning. */ place: string | null;
  /** pinches that lie in the big ones' footprints */ stamped: number;
  settings: Partial<Settings>;
}

const storage = (): Store | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

/** Whatever is broken, old or out of range is left out. */
export function readSave(store: Store | null = storage()): Save {
  const out: Save = { place: null, stamped: 0, settings: {} };
  try {
    const d = JSON.parse(store?.getItem(KEY) ?? 'null');
    if (d?.v !== VERSION) return out;
    const s = d.settings ?? {},
      n = d.stamped;
    if ((ORDER as readonly unknown[]).includes(d.place)) out.place = d.place;
    if (Number.isInteger(n) && n >= 0 && n <= JOURNEY_PINCHES - POT_PINCHES) out.stamped = n;
    if (s.volume >= 0 && s.volume <= 1 && typeof s.volume === 'number') out.settings.volume = s.volume;
    if (s.shake >= 0 && s.shake <= 1 && typeof s.shake === 'number') out.settings.shake = s.shake;
    if (typeof s.muted === 'boolean') out.settings.muted = s.muted;
    if (typeof s.rumble === 'boolean') out.settings.rumble = s.rumble;
  } catch {
    /* broken: as if there were none */
  }
  return out;
}
export function writeSave(more: Partial<Save>, store: Store | null = storage()) {
  try {
    store?.setItem(KEY, JSON.stringify({ v: VERSION, ...readSave(store), ...more }));
  } catch {
    /* full, or not allowed */
  }
}

/** The pinches that were stamped off him and that he has not gone back for. All the others are his, wherever they lie. */
export const stampedOff = (w: World) => w.chunks.reduce((n, l) => n + (l.state === 'taken' ? (l.n ?? 1) : 0), 0);

/** Puts a new world's hero where the save says: at the way into that place. As when he comes back after a fall, he has everything but what was stamped off him. */
export function resume(w: World, places: Stretch[], { place, stamped }: Save) {
  const k = places.findIndex((p) => p.id === place);
  if (k < 0) return;
  const p = places[k],
    { u, y } = p.from ?? p.start,
    h = w.hero;
  Object.assign(h, { shell: p.id, u, y: y + 0.05, on: null });
  w.check = { shell: p.id, u, y: y + 0.05 };
  if (k > 0) mindOf(w).doorLock = `${places[k - 1].id}-${p.id}`; // or the hole he stands in would take him back
  if (!stamped) return;
  h.size = h.max - stamped;
  // under the feet it sticks in the first print again, as it was left; a level without them has it lying by the way in
  const under = places.find((q) => q.id === 'feet'),
    at = under ?? p;
  w.chunks.push({
    id: -1,
    shell: at.id,
    u: under ? FEET[0].u : (at.from ?? at.start).u + 3,
    y: 0,
    r: 0.3,
    vx: 0,
    vy: 0,
    state: 'taken',
    t: under ? STUCK : 0,
    on: null,
    n: stamped,
  });
}
