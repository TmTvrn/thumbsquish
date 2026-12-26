import { it } from 'vitest';
import { level, ALL } from '../../src/journey/places/burrs/level';
import * as P from '../players/burrs';
import { put } from '../players/felt-at';
import { go, to, callAll } from '../players/hands';
import { burrOf } from '../../src/journey/felt/burrs';
import { fluffOf } from '../../src/rules/hero/fluff';
const at = put(level);
const say = (w: any, s: string) => console.log(s, w.t.toFixed(1), w.hero.u.toFixed(2), w.hero.y.toFixed(2), w.hero.mode, w.hero.size, w.hero.on, 'fluff', fluffOf(w), ALL.map((b) => burrOf(w, b).phase[0]+burrOf(w,b).phase.slice(-1)).join(' '));
it('x', () => {
  const w = at(-7, 0);
  to(w, 0); say(w, 'at 0'); console.log(P.feed(w, ALL[0])); say(w, 'fed');
  P.slip(w, 15); say(w,'15'); P.slip(w,20.6); say(w,'roof1'); P.slip(w,27.8); say(w,'roof2'); P.slip(w,34.6); say(w,'roof3'); callAll(w); say(w,'called');
  go(w, 5, { x: 1 }, () => w.hero.y < -2.3 || w.hero.mode === 'held'); say(w,'pit');
  P.getLifted(w); say(w,'lifted'); P.slip(w,47); callAll(w); say(w,'47');
  P.knotThem(w); say(w,'knot'); to(w,66); callAll(w); say(w,'66');
  P.windUp(w); say(w,'wound'); to(w,82); say(w,'82');
  P.lastFloat(w); say(w,'far');
});
