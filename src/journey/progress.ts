/** What he has done so far, for the page of levels, and for whoever keeps a list of it (a shop's achievements). */
import type { World } from '../core/world';
import { JOURNEY_PINCHES } from '../rules/tuning';
import { LEVELS, levelOf } from './level';
import { desktop } from './desktop';
import { readSave, type Save } from './save';
import type { LevelCard } from './menu';
import { say } from './words';

/** How many hollows of his shape there are in each place. */
export const HOLLOWS = 2;
const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
const foundIn = (prints: string[], place: string) =>
  prints.filter((p) => p.replace(/^print-|\d$/g, '') === place).length;

export function cards(save: Save, here: string, runs: Record<string, number> = {}): LevelCard[] {
  const been = new Set<string>([...(save.reached ?? []), here]);
  // who has a save from before places were counted has been to all the ones before the one it stands in
  for (const { places } of LEVELS) {
    const k = (places as readonly string[]).findLastIndex((p) => been.has(p));
    for (let i = 0; i < k; i++) been.add(places[i]);
  }
  return LEVELS.map((l) => {
    const n = save.done?.[l.id],
      best = save.best?.[l.id];
    return {
      title: l.name,
      note: !n
        ? ''
        : best
          ? say('{0} of {1} came home, in {2}', n, JOURNEY_PINCHES, clock(best))
          : say('{0} of {1} came home', n, JOURNEY_PINCHES),
      places: l.places
        .map((id, i) => ({
          id: id as string,
          n: i + 1,
          found: foundIn(save.prints ?? [], id),
          of: HOLLOWS,
          here: id === here,
          best: runs[id] ? clock(runs[id]) : '',
        }))
        .filter((p) => been.has(p.id)),
    };
  });
}

/** The achievements, by the ids the shop knows them by (docs/steam.md). */
export function achieved(save: Save): string[] {
  const out: string[] = [];
  for (const l of LEVELS) {
    const n = save.done?.[l.id];
    if (n) out.push(`home_${l.id}`);
    if (n === JOURNEY_PINCHES) out.push(`whole_${l.id}`);
    if (l.places.every((p) => foundIn(save.prints ?? [], p) >= HOLLOWS)) out.push(`hollows_${l.id}`);
  }
  if (save.prints?.length) out.push('first_hollow');
  return out;
}

const told = new Set<string>();
function tell() {
  if (desktop) for (const id of achieved(readSave())) if (!told.has(id)) (told.add(id), desktop.achieved(id));
}
let seen = '',
  hollows = -1,
  /** the round began at the level's own beginning, so its time counts */ counts = false;
/** Once a picture: what is new is kept. */
export function news(w: World, place: string, keep: (more: Partial<Save>) => void) {
  if (hollows < 0) {
    hollows = w.prints.length;
    counts = place === levelOf(place).places[0] && w.t < 1;
    tell();
  }
  if (place !== seen) {
    seen = place;
    const reached = readSave().reached ?? [];
    if (!reached.includes(place)) keep({ reached: [...reached, place] });
  }
  if (w.prints.length !== hollows) {
    hollows = w.prints.length;
    keep({ prints: [...new Set([...(readSave().prints ?? []), ...w.prints])] });
    tell();
  }
}
/** At the cup: his best time, if he came all the way in one go. */
export function timed(w: World, level: string): Partial<Save> {
  setTimeout(tell);
  if (!counts) return {};
  counts = false;
  const best = readSave().best ?? {};
  return { best: { ...best, [level]: Math.min(best[level] ?? Infinity, Math.round(w.t * 10) / 10) } };
}
