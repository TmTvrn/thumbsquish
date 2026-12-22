/** src/world/journey.ts: the places joined into one level: the holes between them, what sinks under weight, his mass. No drawing in here, so it can be tested. (Director's.) */
import { weightAt } from '../sim';
import { damp, type Door, type Level, type Shell, type ThingDef, type World, type Zone } from '../types';
import { massOf, own, rollMass } from './mass';
import { hollow } from './canyon/level';
import * as cave from './cave/level';
import * as shore from './shore/level';

export interface Stretch { id: string; shell: Shell; things: ThingDef[]; zones: Zone[]; doors: Door[]; start: { u: number; y: number } }
/** How far a hanging or floating thing sinks when he stands on it whole. */
const SINK: Record<string, number> = { dish: 0.62, raft: 0.05 };
/** What his mass weighs, in pinches (he is 5). */
const HEAVY = 8;
export function journey(areas: Stretch[]): Level {
  const has = (id: string) => areas.some((a) => a.id === id), hole = (id: string, a: [string, { u: number; y: number }], b: [string, { u: number; y: number }]): Door[] => (has(a[0]) && has(b[0]) ? [{ id, a: { shell: a[0], ...a[1] }, b: { shell: b[0], ...b[1] }, r: 0.55, auto: true }] : []), cup = { shell: 'shore', ...shore.cup };
  return {
    id: 'one', name: 'Canyon to Shore', start: { shell: areas[0].id, ...areas[0].start }, shells: Object.fromEntries(areas.map((a) => [a.id, a.shell])), things: areas.flatMap((a) => a.things), zones: areas.flatMap((a) => a.zones),
    doors: [...areas.flatMap((a) => a.doors), ...hole('in', ['canyon', hollow], ['cave', cave.from]), ...hole('on', ['cave', cave.out], ['shore', shore.from])],
    own,
    script(w: World, dt: number) {
      for (const g in SINK) {
        const G = w.groups[g]; if (!G) continue; const id = Object.keys(w.level.shells).find((k) => w.level.shells[k].ledges.some((l) => l.group === g))!, p = w.level.shells[id].ledges.find((l) => l.group === g)!.path, a = p[0], b = p[p.length - 1];
        const n = weightAt(w, { shell: id, u: (a[0] + b[0]) / 2, y: a[1] + G.dy }, b[0] - a[0]) + (massOf(w)?.on === g ? HEAVY : 0), y = damp(G.dy, -SINK[g] * Math.min(1.6, n / 5), 3.2, dt); G.vy = (y - G.dy) / dt; G.dy = y;
      }
      rollMass(w, dt, cup);
    },
  };
}
