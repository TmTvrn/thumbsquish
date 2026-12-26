/** What is kept between visits: the place he last came into, the clay that was stamped off him, and what the player has chosen. Storage may be missing or throw: then nothing is kept. */
import type { Settings } from '../core/settings';
import type { World } from '../core/world';
import { mindOf } from '../rules/mind';
import { JOURNEY_PINCHES, POT_PINCHES } from '../rules/tuning';
import { LEVELS, PLACES } from './level';
import { KEYS } from '../input/keys';
import type { Stretch } from './level/stretch';
import { FEET, STUCK } from './places/feet/level';

export const KEY = 'thumbsquish';
const VERSION = 1;
export type Store = Pick<Storage, 'getItem' | 'setItem'>;
export interface Save {
  /** null: from the beginning. */ place: string | null;
  /** pinches that lie in the big ones' footprints */ stamped: number;
  settings: Partial<Settings>;
  /** the levels he has come through, by id: how many pinches he brought to the end */ done?: Record<string, number>;
  /** and the quickest time, in seconds, from the first step to the cup */ best?: Record<string, number>;
  /** the places he has been to: he may begin in any of them */ reached?: string[];
  /** the hollows he has lain in, by id */ prints?: string[];
}

export const storage = (): Store | null => {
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
    if (d.done && typeof d.done === 'object')
      for (const { id } of LEVELS) {
        const n = d.done[id];
        if (Number.isInteger(n) && n >= 1 && n <= JOURNEY_PINCHES) (out.done ??= {})[id] = n;
      }
    if (d.best && typeof d.best === 'object')
      for (const { id } of LEVELS) if (d.best[id] > 0 && d.best[id] < 1e6) (out.best ??= {})[id] = d.best[id];
    const words = (a: unknown, ok: (s: string) => boolean) =>
      Array.isArray(a) ? [...new Set(a.filter((s) => typeof s === 'string' && ok(s)))] : [];
    const reached = words(d.reached, (s) => (PLACES as readonly string[]).includes(s)),
      prints = words(d.prints, (s) => /^print-[a-z]+\d$/.test(s));
    if (reached.length) out.reached = reached;
    if (prints.length) out.prints = prints;
    const s = d.settings ?? {},
      n = d.stamped;
    if ((PLACES as readonly unknown[]).includes(d.place)) out.place = d.place;
    if (Number.isInteger(n) && n >= 0 && n <= JOURNEY_PINCHES - POT_PINCHES) out.stamped = n;
    if (s.volume >= 0 && s.volume <= 1 && typeof s.volume === 'number') out.settings.volume = s.volume;
    if (s.shake >= 0 && s.shake <= 1 && typeof s.shake === 'number') out.settings.shake = s.shake;
    for (const k of ['music', 'noises'] as const) if (s[k] >= 0 && s[k] <= 1) out.settings[k] = Number(s[k]);
    if (typeof s.lang === 'string' && /^[a-z]{2}$/.test(s.lang)) out.settings.lang = s.lang;
    if (s.speed >= 0.6 && s.speed <= 1) out.settings.speed = Number(s.speed);
    for (const k of ['muted', 'rumble', 'gentle', 'latch', 'race'] as const)
      if (typeof s[k] === 'boolean') out.settings[k] = s[k];
    if (s.keys && typeof s.keys === 'object') {
      const jobs = new Set<string>(Object.values(KEYS)),
        own = Object.entries(s.keys).filter(([k, c]) => jobs.has(k) && typeof c === 'string' && c.length < 24);
      if (own.length) out.settings.keys = Object.fromEntries(own);
    }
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
  // under the feet it sticks in the first print again, as it was left; anywhere else it lies by the way in
  const isPrint = p.id === 'feet';
  w.chunks.push({
    id: -1,
    shell: p.id,
    u: isPrint ? FEET[0].u : u + 3,
    y: isPrint ? 0 : y,
    r: 0.3,
    vx: 0,
    vy: 0,
    state: 'taken',
    t: isPrint ? STUCK : 0,
    on: null,
    n: stamped,
  });
}
