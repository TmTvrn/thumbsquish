/** The journey standing still, for pictures and films: nothing moves until somebody calls run() (tools/look.mjs, cost.mjs). */
import { noInput, type Input } from '../core/input';
import type { Game } from './game';
import { options } from './options';

const NONE = noInput();
/** Film frames, 24 a second: this many seconds with these keys held. */
export const filmed =
  (game: Game) =>
  (seconds: number, held: Partial<Input> = {}) => {
    const n = Math.max(1, Math.round(seconds * 24)),
      input = { ...NONE, ...held };
    for (let k = 0; k < n; k++) {
      game.advance(seconds / n, () => input);
      game.show(seconds / n);
    }
  };

/** He stands where the address says, or where he stands in the painting. */
export function putHim({ w, built }: Game) {
  const { painting } = built[0].place,
    [u, y] = options.at ?? painting.at ?? [0, 0];
  Object.assign(w.hero, { u, y: y + 0.05, vx: 0, vy: 0, on: null, mode: 'air' });
  if (!options.at) painting.pose?.(w);
}

/** He does what he is doing in the painting. */
export function strikePose(game: Game) {
  const run = filmed(game),
    { hero } = game.w,
    { act } = game.built[0].place.painting;
  if (!options.hold) return run(0.4);
  if (act !== 'run') {
    hero.act = act;
    return run(1.4);
  }
  const to = hero.u;
  hero.u -= options.runUp;
  run(0.5);
  for (let i = 0; i < 40 && hero.u < to; i++) run(1 / 24, { x: 1 });
  hero.u = to;
  game.show(0, true);
}
