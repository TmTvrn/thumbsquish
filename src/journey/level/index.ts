/** The places joined into one level: the holes between them, and what sinks under weight. No drawing in here, so it can be tested. */
import { createWorld, weightAt } from '../../rules';
import { mindOf, newMind } from '../../rules/mind';
import { damp } from '../../core/math';
import type { Door, Level } from '../../core/level';
import type { World } from '../../core/world';
import { JOURNEY_RULES } from '../../rules/tuning';
import { opening } from './opening';
import { LEVELS, levelOf } from './levels';
import type { Stretch } from './stretch';

export { LEVELS, levelOf, nextAfter, PLACES, type LevelId, type PlaceId } from './levels';

/** The first level: the order he comes through its places. */
export const ORDER = LEVELS[0].places;

/** What the places note down while something has hold of him. */
const HELD_BY = ['sole', 'stamped', 'flung', 'knock', 'again', 'opening'];

/** A hole out of one stretch into the next. */
const doorway = (a: Stretch, b: Stretch): Door[] =>
  a.out && b.from
    ? [{ id: `${a.id}-${b.id}`, a: { shell: a.id, ...a.out }, b: { shell: b.id, ...b.from }, r: 0.55, auto: true }]
    : [];

/** What hangs or floats goes down as far as he and his chunks on it are heavy. */
function sink({ shell, sinks }: Stretch, w: World, dt: number) {
  for (const group in sinks) {
    const G = w.groups[group],
      path = shell.ledges.find((l) => l.group === group)?.path;
    if (!G || !path) continue;
    const a = path[0],
      b = path[path.length - 1],
      n = weightAt(w, { shell: shell.id, u: (a[0] + b[0]) / 2, y: a[1] + G.dy }, b[0] - a[0]),
      y = damp(G.dy, -sinks[group] * Math.min(1.6, n / 8), 3.2, dt);
    G.vy = (y - G.dy) / dt;
    G.dy = y;
  }
}

/** A new round in the same world: him whole, nothing thrown, every knot, stone and light as at first. The world keeps its own objects, for whoever draws them holds on to them. */
export function newRound(w: World) {
  const fresh = createWorld(w.level);
  Object.assign(w.hero, fresh.hero);
  w.things.forEach((t, i) => Object.assign(t, fresh.things[i]));
  for (const k in w.groups) Object.assign(w.groups[k], fresh.groups[k]);
  for (const k in w.flags) delete w.flags[k];
  Object.assign(w, {
    chunks: [],
    ridges: [],
    clay: {},
    prints: [],
    friends: [],
    check: fresh.check,
    shot: null,
    company: null,
  });
  newMind(w);
}

/** goesOn: another level comes after this one. He walks out of its end, and `flags.gone` says so; whoever runs the page brings the next (main.ts). Otherwise it is a new round of the same. */
export const journey = (stretches: Stretch[], goesOn = false): Level => ({
  id: levelOf(stretches[0].id).id,
  name: levelOf(stretches[0].id).name,
  start: { shell: stretches[0].id, ...stretches[0].start },
  shells: Object.fromEntries(stretches.map((s) => [s.id, s.shell])),
  things: stretches.flatMap((s) => s.things),
  zones: [],
  doors: stretches.slice(1).flatMap((b, i) => doorway(stretches[i], b)),
  rules: JOURNEY_RULES,
  script(w, dt) {
    // called back to the stamp: nothing that had hold of him has him any more
    if (w.events.some((e) => e.type === 'back')) {
      for (const k of HELD_BY) w.flags[k] = 0;
      w.shot = null;
    }
    opening(w, dt);
    for (const s of stretches) {
      sink(s, w, dt);
      s.rules?.(w, dt);
    }
    if (w.flags.again && !mindOf(w).door) {
      // he has come out at the other end
      if (!goesOn) newRound(w);
      else {
        w.flags.gone = 1;
        w.hero.mode = 'held';
        w.hero.vx = w.hero.vy = 0;
      }
    }
  },
});
