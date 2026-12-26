/** The Drips: everything that falls says so first, and whoever is hit loses height, never clay. */
import { expect, it } from 'vitest';
import * as drips from '../src/journey/places/drips/level';
import { dropAt, runs, SET } from '../src/journey/wax/run';
import { go, to } from './players/hands';
import { springTo } from './players/pulling';
import { solve } from './players/drips';
import { alone, clay, everBy, hear, SIZES } from './waxbox';

it.each(SIZES)('can be done with %i pinches', (size) => {
  const w = alone(drips.level, undefined, undefined, size);
  expect(solve(w)).toBe(true);
  expect(clay(w)).toBe(size);
});
it('a drop trembles, and a fall trickles, for more than half a second first, and both are heard', () => {
  for (const d of drips.DROPS) {
    let since = 0;
    for (let t = 0; t < d.period * 2; t += 0.02) {
      const now = dropAt(d, t);
      if (now.trembles) since += 0.02;
      if (now.falls && since) {
        expect(since).toBeGreaterThan(0.6);
        since = 0;
      }
    }
  }
  for (const f of drips.FALLS) {
    let warned = 0;
    for (let t = 0; t < f.on + f.off; t += 0.02) if (runs(f, t) === 0.3) warned += 0.02;
    expect(warned).toBeGreaterThan(0.6);
  }
  const said = hear(alone(drips.level), 6).filter((e) => e.type === 'wax' && e.u < -4 && e.u > -5);
  const k = said.findIndex((e) => e.id === 'let go');
  expect(k).toBeGreaterThan(0);
  expect(said[k - 1].id).toBe('swell');
  expect(said[k].t - said[k - 1].t).toBeGreaterThan(0.6);
});
it('under a drop he is flat for a moment, and whole', () => {
  const w = alone(drips.level, -4.6, 0),
    said = hear(w, 6);
  expect(said.map((e) => e.type)).toContain('flattened');
  expect(w.hero.size).toBe(13);
  expect(go(w, 3, { x: 1 }, (q) => q.hero.u > -3)).toBe(true);
});
it('a drop that lands where it is cold is a step, and gone again before the next', () => {
  const d = drips.DROPS.find((q) => q.id === 'dripsc1')!,
    w = alone(drips.level, -4, drips.SHELF.third.y);
  go(w, 9, {}, (q) => q.groups.dripsset1.dy === 0);
  expect(w.groups.dripsset1.dy).toBe(0);
  springTo(w, d.u);
  expect(w.hero.on).toBe('dripsset1');
  const said = hear(w, SET.stands, {}, (q) => q.hero.on === 'dripsthird');
  expect(w.hero.on).toBe('dripsthird');
  expect(said.filter((e) => e.type === 'wax').map((e) => e.id)).toContain('soften');
});
it('the cold side cannot be climbed without the drops: not even out of a full press', () => {
  const still = (w: ReturnType<typeof alone>) => {
    for (const t of w.things) if (t.def.kind === 'drop') t.def = { ...t.def, id: `${t.def.id}-off` };
    for (const id of ['dripsset1', 'dripsset2', 'dripsset3']) w.groups[id].dy = -60;
    return w;
  };
  expect(everBy(() => still(alone(drips.level, -2, drips.SHELF.third.y)), (w) => w.hero.on === 'dripsfifth', { tries: 40 })).toBe(false); // prettier-ignore
}, 30000);
it('the big drop bears him, trembles, and takes him down; from what is left of it he reaches the hollow', () => {
  const w = alone(drips.level, drips.BIG.u, drips.BIG.y),
    said = hear(w, 8, {}, (q) => drips.bigNow(q) === 3);
  const at = (id: string) => said.find((e) => e.type === 'wax' && e.id === id && e.u === drips.BIG.u)!;
  expect(at('let go').t - (at('swell')?.t ?? 0)).toBeGreaterThan(0.5);
  expect(said.map((e) => e.type)).not.toContain('splat');
  // he rides it all the way: never far off its top
  let high = 0;
  go(w, 3, { jump: true }, (q) => {
    high = Math.max(high, q.hero.y);
    return false;
  });
  expect(high).toBeGreaterThan(5);
  for (let n = 0; n < 8 && w.hero.on !== 'dripshigh'; n++) {
    go(w, 1.5, { jump: true }, (q) => q.hero.vy > 5);
    go(w, 1.4, { jump: true, x: Math.sign(19.6 - w.hero.u) }, (q) => !!q.hero.on || (q.hero.vy < 0 && q.hero.y < 1.7));
    if (w.hero.on === 'dripsyard') {
      to(w, 18);
      go(w, 1, { x: -1, jump: true });
    }
  }
  expect(w.hero.on).toBe('dripshigh');
  to(w, 20.6);
  go(w, 1, { squash: true });
  expect(w.prints).toEqual(['print-drips2']);
});
it('the other hollow is at the far end of the third shelf', () => {
  const w = alone(drips.level, -3, drips.SHELF.third.y);
  to(w, -8.6);
  go(w, 1, { squash: true });
  expect(w.prints).toEqual(['print-drips1']);
});
it('nobody is lost in here, whatever he does', () => {
  for (const [u, y] of [[-3, 5], [4, 10.3], [3, 17.9], [0, 22.7]]) // prettier-ignore
    expect(everBy(() => alone(drips.level, u, y, 7), (w) => w.hero.mode === 'lost', { tries: 12, secs: 14, throws: 0.1 })).toBe(false); // prettier-ignore
}, 60000);
