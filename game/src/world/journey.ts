/** src/world/journey.ts: the places joined into one level: the holes between them, what sinks under weight, the cup. No drawing in here, so it can be tested. (Director's.) */
import { weightAt } from '../sim';
import { damp, type Door, type Level, type Shell, type ThingDef, type World, type Zone } from '../types';
import { JOURNEY_RULES } from '../sim/tune';
import { settle } from './home';
import { hollow } from './canyon/level';
import * as cave from './cave/level';
import * as shore from './shore/level';
import * as rope from './rope/level';
import * as feet from './feet/level';
import * as climb from './climb/level';
type Way = { u: number; y: number };
/** The order of the level, and where each place is entered and left. */
export const ORDER = ['canyon', 'rope', 'feet', 'cave', 'climb', 'shore'];
const WAYS: Record<string, { from?: Way; out?: Way }> = {
  canyon: { out: hollow },
  rope,
  feet,
  cave,
  climb,
  shore: { from: shore.from },
};

export interface Stretch {
  id: string;
  shell: Shell;
  things: ThingDef[];
  zones: Zone[];
  doors: Door[];
  start: { u: number; y: number };
}
/** How far a hanging or floating thing sinks when he stands on it whole. */
const SINK: Record<string, number> = { dish: 0.62, raft: 0.05 };
export function journey(areas: Stretch[]): Level {
  const cup = { shell: 'shore', ...shore.cup };
  return {
    id: 'one',
    name: 'Canyon to Shore',
    start: { shell: areas[0].id, ...areas[0].start },
    shells: Object.fromEntries(areas.map((a) => [a.id, a.shell])),
    things: areas.flatMap((a) => a.things),
    zones: areas.flatMap((a) => a.zones),
    doors: [
      ...areas.flatMap((a) => a.doors),
      ...areas.slice(1).flatMap((b, i): Door[] => {
        const a = areas[i],
          out = WAYS[a.id]?.out,
          from = WAYS[b.id]?.from;
        return out && from
          ? [{ id: `${a.id}-${b.id}`, a: { shell: a.id, ...out }, b: { shell: b.id, ...from }, r: 0.55, auto: true }]
          : [];
      }),
    ],
    rules: JOURNEY_RULES,
    script(w: World, dt: number) {
      for (const g in SINK) {
        const G = w.groups[g];
        if (!G) continue;
        const id = Object.keys(w.level.shells).find((k) => w.level.shells[k].ledges.some((l) => l.group === g))!,
          p = w.level.shells[id].ledges.find((l) => l.group === g)!.path,
          a = p[0],
          b = p[p.length - 1];
        const n = weightAt(w, { shell: id, u: (a[0] + b[0]) / 2, y: a[1] + G.dy }, b[0] - a[0]),
          y = damp(G.dy, -SINK[g] * Math.min(1.6, n / 8), 3.2, dt);
        G.vy = (y - G.dy) / dt;
        G.dy = y;
      }
      if (w.level.shells.rope) rope.rules(w, dt);
      if (w.level.shells.feet) feet.rules(w, dt);
      settle(w, dt, cup);
    },
  };
}
