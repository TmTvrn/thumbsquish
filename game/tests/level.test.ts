import { keep, restore, type Kept } from '../src/level/keep';
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createWorld, step } from '../src/sim';
import { noInput, type World } from '../src/types';
import { delta, walkR } from '../src/geom';
import { pot } from '../src/level/pot';
import { createBot, type BotOptions } from '../src/level/bot';
import { Nav, here, keyOf, type Node } from '../src/level/nav';
import { taleOf } from '../src/level/tale';

/** Width and height of a hint, as src/cast/hints.ts draws them (it cannot be loaded without a browser). */
const SIZE: Record<string, [number, number]> = { door: [2, 1.5], press: [1.7, 1.1], spring: [1.7, 1.9], slam: [1.9, 1.75], throwUp: [2, 1.95] };
const LONG = 240000;
/** Lets the bot play. Returns what it did and how long the parts took, in the game's own seconds. */
function play(o: BotOptions & { skip?: boolean; stop?: (w: World) => boolean } = {}, max = 700) {
  const w = createWorld(pot), log: string[] = [], bot = createBot(w, { ...o, log: (s) => log.push(`${w.t.toFixed(0)} ${s}`) }), marks: Record<string, number> = {}, trace: [string, number, number][] = []; let held = 0, n = 0;
  while (w.t < max && w.flags.end !== 1 && !o.stop?.(w)) { const i = bot.read(); if (o.skip && w.hero.mode === 'held') w.flags.skip = 1; step(w, i); if (w.hero.mode === 'held') held += 1 / 120; for (const e of w.events) if (e.type === 'cue' || e.type === 'friend' || e.type === 'print') marks[`${e.type === 'cue' ? '' : e.type + ' '}${e.id}`] ??= w.t; w.events.length = 0; if (n++ % 12 === 0) trace.push([w.hero.shell, w.hero.u, w.hero.y]); }
  return { w, log, marks, held, trace };
}
const report = (name: string, r: ReturnType<typeof play>) => console.log(`${name}: ${r.w.t.toFixed(0)} s, of which ${r.held.toFixed(0)} s are scenes\n  ` + Object.entries(r.marks).map(([k, t]) => `${k} ${t.toFixed(0)}`).join(', '));

describe('the map', () => {
  it('is put together properly', () => {
    const ids = [...Object.values(pot.shells).flatMap((s) => [...s.ledges, ...s.blocks]), ...pot.things, ...pot.doors].map((x) => x.id); expect(new Set(ids).size).toBe(ids.length);
    for (const s of Object.values(pot.shells)) for (const l of s.ledges) for (let k = 1; k < l.path.length; k++) expect(l.path[k][0]).toBeGreaterThan(l.path[k - 1][0]);
    const groups = new Set(Object.values(pot.shells).flatMap((s) => [...s.ledges, ...s.blocks].map((l) => l.group))); for (const t of pot.things) if (t.group) expect(groups.has(t.group)).toBe(true);
    expect(pot.things.filter((t) => t.kind === 'print').length).toBe(13); expect(pot.things.filter((t) => t.kind === 'friend').length).toBe(3);
  });
  it('keeps every drawing beside the holes, never across one', () => {
    for (const t of pot.things) if (t.kind === 'hint' || t.kind === 'frieze') { const s = pot.shells[t.shell], R = walkR(s, t.y), half = t.kind === 'hint' ? ((SIZE[t.art!] ?? [2.6, 1.5])[0] * (t.s ?? 1)) / 2 : ((t.span ?? 1) * R) / 2, high = t.kind === 'hint' ? (SIZE[t.art!] ?? [2.6, 1.5])[1] : 1.6;
      for (const d of pot.doors) if (d.id !== 'mouth') for (const q of [d.a, d.b]) if (q.shell === t.shell && t.y < q.y + 1.5 && t.y + high > q.y - 0.2) expect(Math.abs(delta(s, t.u, q.u)) * R - half, `${t.id} and ${d.id}`).toBeGreaterThan(0.85); }
  });
  it('has doors that put him down beside them, not under a slope or in the air', () => {
    for (const d of pot.doors) for (const [from, to] of d.id === 'mouth' ? [[d.a, d.b]] : [[d.a, d.b], [d.b, d.a]]) for (const size of [5, 1]) {
      const w = createWorld({ ...pot, script: undefined }), go = (n: number, i = noInput()) => { for (let k = 0; k < n; k++) { if (d.flag) w.flags[d.flag] = 1; step(w, i); } }; Object.assign(w.hero, { shell: from.shell, u: from.u, y: from.y + 0.02, size }); go(20); go(30, { ...noInput(), y: 1 }); go(390);
      const s = pot.shells[to.shell], name = `${d.id} to ${to.shell} ${to.u.toFixed(2)}, size ${size}`; expect(w.hero.shell, name).toBe(to.shell); expect(w.hero.on, name).not.toBeNull(); expect(Math.abs(w.hero.y - to.y), name).toBeLessThan(d.id === 'mouth' ? 1.2 : 0.5); expect(Math.abs(delta(s, w.hero.u, to.u)) * walkR(s, to.y), name).toBeLessThan(1);
    }
  });
  it('lets him crawl under the wooden rib from both sides, however big he is', () => {
    for (const size of [5, 4, 3, 2, 1]) for (const [u, dir] of [[0.15, 1], [1.05, -1], [0.85, -1]] as const) {
      const w = createWorld({ ...pot, script: undefined }); Object.assign(w.hero, { shell: 'out', u, y: 0.12, size, face: dir }); for (let k = 0; k < 40; k++) step(w, noInput()); for (let k = 0; k < 360; k++) step(w, { ...noInput(), squash: true, y: -1, x: dir });
      const rib = pot.shells.out.blocks.find((b) => b.id === 'rib')!; if (dir > 0) expect(w.hero.u, `size ${size} going right`).toBeGreaterThan(rib.u1); else expect(w.hero.u, `size ${size} going left from ${u}`).toBeLessThan(rib.u0);
    }
  });
  // size 1 is the hardest case: no clay left to throw a step with. (i14 is the small room: whoever is too big for its door got in smaller, and can be again.)
  for (const size of [5, 1]) it(`has no spot that traps him (${size} pinches)`, { timeout: LONG }, () => {
    const w = createWorld({ ...pot, script: undefined }); w.flags.mouth = 1; for (let k = 0; k < 90; k++) step(w, noInput()); const nav = new Nav(w);
    // start on every ledge there is, whether or not he can get there at this size
    const from: Node[] = [here(w)]; for (const s of Object.values(pot.shells)) if (!s.flat) for (const l of s.ledges) { if ((l.group && l.group !== 'rim') || l.id === 'i0') continue; const m = l.path[l.path.length >> 1]; from.push({ shell: s.id, on: l.id, u: m[0], y: m[1] }); }
    const all = nav.explore(from, size), back = new Map<string, string[]>(); for (const [k, { out }] of all) for (const e of out) { const q = keyOf(e.end); (back.get(q) ?? back.set(q, []).get(q)!).push(k); }
    // whoever comes up onto the shoulder from below finds a label close by: he does not lose the climb
    const checks = pot.things.filter((t) => t.kind === 'check' && t.shell === 'out' && t.y === 15.2); for (const { n, out } of all.values()) if (n.shell === 'out' && n.y < 14.6) for (const e of out) if (e.end.on.startsWith('shoulder')) expect(Math.min(...checks.map((c) => Math.abs(delta(pot.shells.out, c.u, e.end.u)) * 5.3)), `from ${n.on} to the shoulder at u ${e.end.u.toFixed(2)}`).toBeLessThan(5); // a second's walk, and in the picture
    const reach = (goal: (n: Node) => boolean) => { const good = new Set<string>(), todo = [...all].filter(([, x]) => goal(x.n)).map(([k]) => k); while (todo.length) { const k = todo.pop()!; if (!good.has(k)) { good.add(k); todo.push(...(back.get(k) ?? [])); } } return [...all].filter(([k, x]) => !good.has(k) && !/^(ridge|glaze)/.test(x.n.on) && !(size > 3 && x.n.on === 'i14') && !(size > 1 && x.n.on === 'h4')).map(([k]) => k); };
    expect(reach((n) => n.on === 'pan'), 'cannot get down').toEqual([]); expect(reach((n) => n.on === 'rim' || (n.on === 'k4')), 'cannot get up').toEqual([]); // the shutter beside k4 needs a pinch on its plate: the bot shows that
  });
});

describe('the bot', () => {
  it('finds every friend and every print, and finishes', { timeout: LONG }, () => { const r = play(); report('everything', r); if (process.env.TRACE) writeFileSync(process.env.TRACE, JSON.stringify(r.trace)); expect(r.log.filter((s) => /gave up|MISSED|NOT/.test(s))).toEqual([]); expect(r.w.friends.length).toBe(3); expect(r.w.prints.length).toBe(13); expect(r.w.flags.end).toBe(1); expect(r.w.flags.shelf).toBe(3); expect(r.w.grow).toBe(1); expect(r.w.hero.size).toBe(1); });
  for (const who of ['crust', 'cutout', 'slice']) it(`can go to ${who} first, and with one friend reaches the low shelf`, { timeout: LONG }, () => { const r = play({ friends: [who], prints: false }); report(`only ${who}`, r); expect(r.w.friends).toEqual([who]); expect(r.w.flags.shelf).toBe(1); expect(r.w.flags.end).toBe(1); });
  it('finishes the same way when every scene is skipped', { timeout: LONG }, () => { const r = play({ prints: false, skip: true }); report('skipping', r); expect(r.w.flags.end).toBe(1); expect(r.w.friends.length).toBe(3); expect(r.w.flags.shelf).toBe(3); });
});

describe('the story', () => {
  const awake = () => { const w = createWorld(pot); for (let k = 0; k < 400; k++) { w.flags.skip = 1; step(w, noInput()); w.events.length = 0; } expect(w.hero.mode).not.toBe('held'); return w; };
  it('does nothing on the rim without a friend, and lets him go again', () => {
    const w = awake(); Object.assign(w.hero, { u: 1.4, y: 25.1, on: null, mode: 'air' }); let held = 0; for (let k = 0; k < 120 * 16; k++) { step(w, noInput()); w.events.length = 0; if (w.hero.mode === 'held') held++; } expect(held).toBeGreaterThan(200); expect(w.hero.mode).not.toBe('held'); expect(w.grow).toBe(0); expect(w.flags.mouth).toBe(1);
  });
  it('Finial never moves while he can see her', { timeout: LONG }, () => {
    const w = createWorld(pot), bot = createBot(w), f = w.things.find((t) => t.def.kind === 'finial')!; let u = f.u, y = f.y, seen = false, moves = 0;
    while (w.t < 130 && !w.flags.finale) { step(w, bot.read()); if (f.u !== u || f.y !== y) { if (w.hero.mode !== 'held' && w.hero.mode !== 'lost') expect(seen, `moved in sight at ${w.t.toFixed(1)}`).toBe(false); moves++; } u = f.u; y = f.y; seen = f.data.seen as boolean; w.events.length = 0; } expect(moves).toBeGreaterThan(4);
  });
  const beside = (w: World) => { const f = taleOf(w).finial; Object.assign(w.hero, { u: 0.2, y: 15.3, on: null, mode: 'air' }); for (let k = 0; k < 30; k++) step(w, noInput()); w.check = { shell: 'out', u: 0, y: 0 }; Object.assign(f.spot, { shell: 'out', u: 0.45, y: 15.2, on: 'shoulder2' }); };
  it('lets the first meeting cost nothing: he stays, she is gone', () => {
    const w = awake(); beside(w); const u0 = w.hero.u; let cracks = 0, lost = false; for (let k = 0; k < 120 * 16; k++) { step(w, noInput()); for (const e of w.events) { if (e.type === 'crack') cracks++; if (e.type === 'lost') lost = true; } w.events.length = 0; }
    expect(lost).toBe(false); expect(cracks).toBeGreaterThanOrEqual(3); expect(Math.abs(w.hero.u - u0)).toBeLessThan(0.05); expect(w.hero.y).toBeGreaterThan(15); expect(w.hero.glaze).toBeLessThan(0.05); expect(w.hero.mode).not.toBe('held'); const f = w.things.find((t) => t.def.kind === 'finial')!; expect(Math.abs(f.u - w.hero.u) * 5).toBeGreaterThan(3); expect(keep(w).met).toBe(true);
  });
  it('gives him back when he jumps on the pedal', () => {
    const w = awake(); Object.assign(w.hero, { shell: 'floor', u: 0, y: -14, on: null, mode: 'air' }); for (let k = 0; k < 120 * 8; k++) { step(w, noInput()); w.events.length = 0; } expect(w.hero.shell).toBe('out'); expect(w.hero.on).not.toBeNull(); expect(w.hero.mode).not.toBe('held');
  });
  it('makes an ornament of him if he stays beside her, and squashing keeps it off', () => {
    const near = (press: boolean) => { const w = awake(); taleOf(w).seen.add('meeting'); beside(w); let done = false; for (let k = 0; k < 120 * 9; k++) { step(w, { ...noInput(), squash: press && k % 60 < 30 }); done ||= w.events.some((e) => e.id === 'finished'); w.events.length = 0; } return { done, w }; };
    const a = near(false); expect(a.done).toBe(true); expect(a.w.hero.glaze).toBeLessThan(0.5); expect(near(true).done).toBe(false);
  });
});

describe('coming back', () => {
  it('goes on from what was kept: mended friends, open ways, his last label', { timeout: LONG }, () => {
    const a = createWorld(pot); for (let k = 0; k < 120; k++) step(a, noInput()); const all = a.things, check = all.find((t) => t.def.id === 'check-shoulder' || t.def.id === 'check-porch')!;
    const kept: Kept = { v: 1, friends: ['crust', 'slice'], prints: [all.find((t) => t.def.kind === 'print')!.def.id], check: check.def.id };
    const w = createWorld(pot); restore(w, kept); for (let k = 0; k < 240; k++) step(w, noInput());
    expect(w.hero.mode).not.toBe('held'); expect(w.hero.size).toBe(3); expect(w.hero.max).toBe(3); expect(Math.abs(w.hero.y - check.y)).toBeLessThan(0.5); expect(keep(w)).toEqual(kept);
    expect(w.groups.shard2.dy).toBeGreaterThan(1); // the stairs Crust mended are up
    const bot = createBot(w, { friends: [], prints: false }); let t = 0; for (; t < 240 && !w.flags.end; t += 1 / 120) { step(w, bot.read()); w.events = []; } expect(w.flags.end).toBe(1); expect(w.flags.shelf).toBe(2);
  });
});
