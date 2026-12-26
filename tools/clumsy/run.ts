/** Simulation runner and summary reporter for tools/clumsy.mjs. */
import { createWorld } from '../../src/rules';
import { journey, LEVELS } from '../../src/journey/level';
import type { World } from '../../src/core/world';
import { JOURNEY_PINCHES } from '../../src/rules/tuning';
import { ClumsyHands, type PlaceStats, type Skills } from './hands';
import { makeProfile, mulberry32 } from './rng';
import { traced } from './trace';

export interface PlaceSummary {
  place: string;
  runs: number;
  cleared: number;
  clearPct: number;
  quickSec: number;
  midSec: number;
  slowSec: number;
  avgBites: number;
  avgFalls: number;
  avgPinchesLost: number;
  topStuck: Array<{ u: number; count: number }>;
}

export interface RunReport {
  seed: number;
  players: number;
  elapsedMs: number;
  places: PlaceSummary[];
  wholeClearPct: number;
  wholeSecs: { quick: number; mid: number; slow: number };
}

const pct = (arr: number[], q: number) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.floor((s.length - 1) * q)));
  return s[idx];
};

/** The clumsy players of a level: places.ts for the first, <level>.ts for every other. */
type Players = Record<string, (w: World, h: ClumsyHands) => boolean>;
const playersOf = async (level: string): Promise<Players> =>
  (await import(`./${level === LEVELS[0].id ? 'places' : level}.ts`)).PLAYERS;

export async function runClumsy(
  players = 80,
  seed = 42,
  maxSecs = 150,
  level: string = LEVELS[0].id,
  only = '',
): Promise<RunReport> {
  const t0 = Date.now();
  const ORDER: readonly string[] = LEVELS.find((l) => l.id === level)!.places;
  const PLAYERS = await playersOf(level);
  const levelMods = await Promise.all(ORDER.map((id) => import(`../../src/journey/places/${id}/level.ts`)));
  const stretches = levelMods.map((m) => m.level);
  const fullLevel = journey(stretches, level !== LEVELS[0].id);

  const byPlace = new Map<string, PlaceStats[]>();
  for (const id of ORDER) byPlace.set(id, []);

  let wholeCleared = 0;
  const wholeTimes: number[] = [];

  for (let i = 0; i < players; i++) {
    const rng = mulberry32((seed * 2654435761 + i * 1013904223) >>> 0);
    const profile = makeProfile(i, rng);
    const skills: Skills = {
      throw: profile.knowsThrow,
      call: profile.knowsCall,
      spring: profile.knowsSpring,
      slam: profile.knowsSlam,
    };

    let allOk = true;
    let totalSecs = 0;

    // Run each place with a clean world starting at that place (carrying discovered skills forward),
    // so every place is measured across all N players even if an earlier place stalled them.
    for (let idx = 0; idx < ORDER.length; idx++) {
      const id = ORDER[idx];
      if (only && id !== only) continue;
      const w = createWorld(fullLevel);
      if (idx > 0) {
        const st = stretches[idx];
        const nearDoor = st.from && Math.abs(st.start.u - st.from.u) < 0.7;
        w.hero.shell = id;
        w.hero.u = st.start.u + (nearDoor ? 0.75 : 0);
        w.hero.y = st.start.y;
        w.hero.vx = 0;
        w.hero.vy = 0;
        w.hero.face = 1;
        w.hero.size = JOURNEY_PINCHES;
        w.chunks = [];
        w.flags = {};
      }
      const hands = new ClumsyHands(profile, skills, rng, maxSecs);
      hands.begin(w);
      // Brief settle on arrival (same as tests/whole.test.ts).
      hands.go(w, 1.2);
      const startSize = w.hero.size;
      const ok = process.env.TRACE ? traced(w, hands, PLAYERS[id]) : PLAYERS[id](w, hands);
      const cleared = idx < ORDER.length - 1 ? ok && w.hero.shell === ORDER[idx + 1] : ok;
      const secs = hands.elapsed(w);
      const pinchesLost = Math.max(0, startSize - w.hero.size);
      const stuckAt = hands.topStuckU(w, cleared);

      byPlace.get(id)!.push({
        place: id,
        cleared,
        secs,
        bites: hands.bites,
        falls: hands.falls,
        bumps: hands.bumps,
        stamps: hands.stamps,
        pinchesLost,
        stuckAt,
        stallBins: new Map(hands.stallBins),
      });

      totalSecs += secs;
      if (!cleared) allOk = false;
    }

    if (allOk) {
      wholeCleared++;
      wholeTimes.push(totalSecs);
    }
  }

  const places: PlaceSummary[] = ORDER.filter((id) => !only || id === only).map((id) => {
    const rows = byPlace.get(id)!;
    const okRows = rows.filter((r) => r.cleared);
    const times = (okRows.length ? okRows : rows).map((r) => r.secs);
    const stuckCounts = new Map<number, number>();
    for (const r of rows) {
      if (r.stuckAt !== null) stuckCounts.set(r.stuckAt, (stuckCounts.get(r.stuckAt) ?? 0) + 1);
    }
    const topStuck = [...stuckCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([u, count]) => ({ u, count }));

    return {
      place: id,
      runs: rows.length,
      cleared: okRows.length,
      clearPct: (okRows.length / rows.length) * 100,
      quickSec: pct(times, 0.1),
      midSec: pct(times, 0.5),
      slowSec: pct(times, 0.9),
      avgBites: rows.reduce((s, r) => s + r.bites, 0) / rows.length,
      avgFalls: rows.reduce((s, r) => s + r.falls, 0) / rows.length,
      avgPinchesLost: rows.reduce((s, r) => s + r.pinchesLost, 0) / rows.length,
      topStuck,
    };
  });

  const sumMid = places.reduce((s, p) => s + p.midSec, 0);
  const sumQuick = places.reduce((s, p) => s + p.quickSec, 0);
  const sumSlow = places.reduce((s, p) => s + p.slowSec, 0);

  return {
    seed,
    players,
    elapsedMs: Date.now() - t0,
    places,
    wholeClearPct: (wholeCleared / players) * 100,
    wholeSecs: {
      quick: wholeTimes.length ? pct(wholeTimes, 0.1) : sumQuick,
      mid: wholeTimes.length ? pct(wholeTimes, 0.5) : sumMid,
      slow: wholeTimes.length ? pct(wholeTimes, 0.9) : sumSlow,
    },
  };
}
