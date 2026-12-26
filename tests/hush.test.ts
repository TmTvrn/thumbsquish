import { describe, expect, it } from 'vitest';
import { level } from '../src/journey/places/hush/level';
import { enter } from './players/salt';
import { sneak, overCrust, upTheRungs, downAndOn, solve } from './players/hush';
import { callAll, go } from './players/hands';
describe('dbg', () => {
  it.each([13, 8, 4, 1])('%i', (n) => {
    const w = enter(level, n), h = w.hero;
    const say = (s: string, r: unknown) => console.log(n, s, r, w.t.toFixed(1), h.u.toFixed(1), h.y.toFixed(1), h.mode, h.size);
    say('hall', sneak(w, 22.3)); say('crust', overCrust(w)); say('rungs', upTheRungs(w)); callAll(w); say('call', 0); say('down', downAndOn(w));
    go(w, 6.5); say('x', 0);
  });
});
