/** What is kept between visits: the place he last came into, the clay that is still his, and what the player has chosen. Storage may be missing or throw: then nothing is kept. */
import type { Settings } from '../core/settings';
import type { World } from '../core/world';
import { mindOf } from '../rules/mind';
import { JOURNEY_PINCHES } from '../rules/tuning';
import { ORDER } from './level';
import type { Stretch } from './level/stretch';

export const KEY = 'thumbsquish';
const VERSION = 1;
export type Store = Pick<Storage, 'getItem' | 'setItem'>;
export interface Save {
  /** null: from the beginning. */ place: string | null;
  pinches: number | null;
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
  const out: Save = { place: null, pinches: null, settings: {} };
  try {
    const d = JSON.parse(store?.getItem(KEY) ?? 'null');
    if (d?.v !== VERSION) return out;
    const s = d.settings ?? {},
      n = d.pinches;
    if ((ORDER as readonly unknown[]).includes(d.place)) out.place = d.place;
    if (Number.isInteger(n) && n >= 1 && n <= JOURNEY_PINCHES) out.pinches = n;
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

/** The pinches that are still his: what lies about comes back to him, what was left behind on purpose does not. */
export const pinchesOf = (w: World) =>
  Math.max(1, w.hero.max - w.chunks.reduce((n, l) => n + (l.state === 'taken' ? (l.n ?? 1) : 0), 0));

/** Puts a new world's hero where the save says: at the way into that place. */
export function resume(w: World, places: Stretch[], { place, pinches }: Save) {
  const k = places.findIndex((p) => p.id === place);
  if (k < 0) return;
  const p = places[k],
    { u, y } = p.from ?? p.start,
    h = w.hero;
  Object.assign(h, { shell: p.id, u, y: y + 0.05, on: null });
  w.check = { shell: p.id, u, y: y + 0.05 };
  if (k > 0) mindOf(w).doorLock = `${places[k - 1].id}-${p.id}`; // or the hole he stands in would take him back
  h.size = pinches ?? h.max;
  for (let i = h.size; i < h.max; i++)
    w.chunks.push({ id: -i, shell: p.id, u, y, r: 0.2, vx: 0, vy: 0, state: 'taken', t: 0, on: null });
}
