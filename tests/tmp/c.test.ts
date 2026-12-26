import { it } from 'vitest';
import { BURRS } from '../../src/journey/places/burrs/level';
import { level, ALL } from '../../src/journey/places/burrs/level';
import * as P from '../players/burrs';
import { put } from '../players/felt-at';
import { go, to } from '../players/hands';
import { burrOf } from '../../src/journey/felt/burrs';
import { fluffOf } from '../../src/rules/hero/fluff';
it('x', () => {
  const w = put(level)(66, 5.5), b = BURRS.knot, m = burrOf(w, b); burrOf(w,BURRS.far).phase='tied'; burrOf(w,BURRS.near).phase='tied';
  const step = w.level.script!; let last = -1, ph='';
  w.level.script = (a, d) => { step(a, d); if (m.phase !== ph || Math.floor(a.t * 2) !== last) { last = Math.floor(a.t * 2); ph=m.phase; console.log(a.t.toFixed(1), a.hero.u.toFixed(1), a.hero.y.toFixed(1), a.hero.mode, 'f', fluffOf(a).toFixed(1), m.phase, m.sees, m.turn.toFixed(1), a.hero.vx.toFixed(2), a.hero.on, a.hero.wall, a.hero.squash); } };
  P.windUp(w);
});
