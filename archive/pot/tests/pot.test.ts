import { keep, restore, type Kept } from '../src/pot/level/keep';
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createWorld, step } from '../src/rules';
import { noInput } from '../src/core/input';
import type { World } from '../src/core/world';
import { delta, isOpen, walkR } from '../src/core/geometry';
import { pot } from '../src/pot/level/pot';
import { createBot, type BotOptions } from '../src/pot/level/bot';
import { Nav, here, keyOf, type Node } from '../src/pot/level/nav';
import { taleOf } from '../src/pot/level/tale';

/** Width and height of a hint, as src/cast/hints.ts draws them (it cannot be loaded without a browser). */
const SIZE: Record<string, [number, number]> = {
  door: [2, 1.5],
  press: [1.7, 1.1],
  spring: [1.7, 1.9],
  slam: [1.9, 1.75],
  throwUp: [2, 1.95],
  where: [1.8, 1.6],
  wire: [2.6, 1.5],
  coax: [2.9, 1.3],
};
const LONG = 240000;
/** Lets the bot play. Returns what it did and how long the parts took, in the game's own seconds. */
function play(o: BotOptions & { skip?: boolean; stop?: (w: World) => boolean } = {}, max = 700) {
  const w = createWorld(pot),
    log: string[] = [],
    bot = createBot(w, { ...o, log: (s) => log.push(`${w.t.toFixed(0)} ${s}`) }),
    marks: Record<string, number> = {},
    trace: [string, number, number][] = [];
  let held = 0,
    n = 0;
  while (w.t < max && w.flags.end !== 1 && !o.stop?.(w)) {
    const i = bot.read();
    if (o.skip && w.hero.mode === 'held') w.flags.skip = 1;
    step(w, i);
    if (w.hero.mode === 'held') held += 1 / 120;
    for (const e of w.events)
      if (e.type === 'cue' || e.type === 'friend' || e.type === 'print')
        marks[`${e.type === 'cue' ? '' : e.type + ' '}${e.id}`] ??= w.t;
    w.events.length = 0;
    if (n++ % 12 === 0) trace.push([w.hero.shell, w.hero.u, w.hero.y]);
  }
  return { w, log, marks, held, trace };
}
const report = (name: string, r: ReturnType<typeof play>) =>
  console.log(
    `${name}: ${r.w.t.toFixed(0)} s, of which ${r.held.toFixed(0)} s are scenes\n  ` +
      Object.entries(r.marks)
        .map(([k, t]) => `${k} ${t.toFixed(0)}`)
        .join(', '),
  );

describe('the map', () => {
  it('is put together properly', () => {
    const ids = [
      ...Object.values(pot.shells).flatMap((s) => [...s.ledges, ...s.blocks]),
      ...pot.things,
      ...pot.doors,
    ].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of Object.values(pot.shells))
      for (const l of s.ledges)
        for (let k = 1; k < l.path.length; k++) expect(l.path[k][0]).toBeGreaterThan(l.path[k - 1][0]);
    const groups = new Set(Object.values(pot.shells).flatMap((s) => [...s.ledges, ...s.blocks].map((l) => l.group)));
    for (const t of pot.things) if (t.group) expect(groups.has(t.group)).toBe(true);
    expect(pot.things.filter((t) => t.kind === 'print').length).toBe(13);
    expect(pot.things.filter((t) => t.kind === 'friend').length).toBe(3);
  });
  it('keeps every drawing beside the holes, never across one', () => {
    for (const t of pot.things)
      if (t.kind === 'hint' || t.kind === 'frieze') {
        const s = pot.shells[t.shell],
          R = walkR(s, t.y),
          half = t.kind === 'hint' ? ((SIZE[t.art!] ?? [2.6, 1.5])[0] * (t.s ?? 1)) / 2 : ((t.span ?? 1) * R) / 2,
          high = t.kind === 'hint' ? (SIZE[t.art!] ?? [2.6, 1.5])[1] : 1.6;
        for (const d of pot.doors)
          if (d.id !== 'mouth')
            for (const q of [d.a, d.b])
              if (q.shell === t.shell && t.y < q.y + 1.5 && t.y + high > q.y - 0.2)
                expect(Math.abs(delta(s, t.u, q.u)) * R - half, `${t.id} and ${d.id}`).toBeGreaterThan(0.85);
      }
  });
  it('has doors that put him down beside them, not under a slope or in the air', () => {
    for (const d of pot.doors)
      for (const [from, to] of d.id === 'mouth'
        ? [[d.a, d.b]]
        : [
            [d.a, d.b],
            [d.b, d.a],
          ])
        for (const size of [5, 1]) {
          const w = createWorld({ ...pot, script: undefined }),
            go = (n: number, i = noInput()) => {
              for (let k = 0; k < n; k++) {
                if (d.flag) w.flags[d.flag] = 1;
                step(w, i);
              }
            };
          Object.assign(w.hero, { shell: from.shell, u: from.u, y: from.y + 0.02, size });
          go(20);
          go(30, { ...noInput(), y: 1 });
          go(390);
          const s = pot.shells[to.shell],
            name = `${d.id} to ${to.shell} ${to.u.toFixed(2)}, size ${size}`;
          expect(w.hero.shell, name).toBe(to.shell);
          expect(w.hero.on, name).not.toBeNull();
          expect(Math.abs(w.hero.y - to.y), name).toBeLessThan(d.id === 'mouth' ? 1.2 : 0.5);
          expect(Math.abs(delta(s, w.hero.u, to.u)) * walkR(s, to.y), name).toBeLessThan(1);
        }
  });
  it('lets him crawl under the wooden rib from both sides, however big he is', () => {
    for (const size of [5, 4, 3, 2, 1])
      for (const [u, dir] of [
        [0.15, 1],
        [1.05, -1],
        [0.85, -1],
      ] as const) {
        const w = createWorld({ ...pot, script: undefined });
        Object.assign(w.hero, { shell: 'out', u, y: 0.12, size, face: dir });
        for (let k = 0; k < 40; k++) step(w, noInput());
        for (let k = 0; k < 360; k++) step(w, { ...noInput(), squash: true, y: -1, x: dir });
        const rib = pot.shells.out.blocks.find((b) => b.id === 'rib')!;
        if (dir > 0) expect(w.hero.u, `size ${size} going right`).toBeGreaterThan(rib.u1);
        else expect(w.hero.u, `size ${size} going left from ${u}`).toBeLessThan(rib.u0);
      }
  });
  // two strangers lost their evening here: a ridge pulled to the right from the door has to end under the gap, and any jump from it has to go through
  for (const size of [5, 3, 1])
    it(`carries him from the upper door through the gap (${size} pinches)`, () => {
      const o = pot.shells.out,
        R = walkR(o, 18.2),
        door = pot.doors.find((d) => d.id === 'window2')!.a,
        tag = pot.things.find((t) => t.id === 'check-neck2')!,
        gap = o.blocks.find((b) => b.id === 'collarB')!;
      expect((gap.u0 + Math.PI * 2 - gap.u1) * walkR(o, 21.1)).toBeGreaterThan(2.2);
      expect(delta(o, tag.u, door.u) * R).toBeLessThan(6.6);
      for (const t of pot.things)
        if (['needle', 'wire', 'slip'].includes(t.kind) && t.shell === 'out' && t.y > 18)
          expect(Math.abs(delta(o, t.u, tag.u)) * walkR(o, 21.3) - (t.span ?? 0) * 4.67, t.id).toBeGreaterThan(3);
      for (const from of [-2, 0, 1.5])
        for (const x of [0, 1]) {
          const w = createWorld({ ...pot, script: undefined }),
            go = (s: number, i = {}) => {
              for (let k = 0; k < s * 120; k++) step(w, { ...noInput(), ...i });
            };
          Object.assign(w.hero, { shell: 'out', u: door.u + from / R, y: 18.22, size, max: size });
          go(0.3);
          go(3, { squash: true, x: 1 });
          expect(w.hero.on).toMatch(/^ridge/);
          go(0.25);
          go(0.5, { jump: true, x });
          go(0.5, { x: 1 });
          go(0.5);
          expect(w.hero.on, `from ${from}, holding ${x}`).toBe('collarB');
        }
    });
  // size 1 is the hardest case: no clay left to throw a step with. (i14 is the small room: whoever is too big for its door got in smaller, and can be again.)
  for (const size of [5, 1])
    it(`has no spot that traps him (${size} pinches)`, { timeout: LONG }, () => {
      const w = createWorld({ ...pot, script: undefined });
      w.flags.mouth = 1;
      for (let k = 0; k < 90; k++) step(w, noInput());
      const nav = new Nav(w);
      // start on every ledge there is, whether or not he can get there at this size
      const from: Node[] = [here(w)];
      for (const s of Object.values(pot.shells))
        if (!s.flat)
          for (const l of s.ledges) {
            if ((l.group && l.group !== 'rim') || l.id === 'i0') continue;
            const m = l.path[l.path.length >> 1];
            from.push({ shell: s.id, on: l.id, u: m[0], y: m[1] });
          }
      const all = nav.explore(from, size),
        back = new Map<string, string[]>();
      for (const [k, { out }] of all)
        for (const e of out) {
          const q = keyOf(e.end);
          (back.get(q) ?? back.set(q, []).get(q)!).push(k);
        }
      // whoever comes up onto the shoulder from below finds a label close by: he does not lose the climb
      const checks = pot.things.filter((t) => t.kind === 'check' && t.shell === 'out' && t.y === 15.2);
      for (const { n, out } of all.values())
        if (n.shell === 'out' && n.y < 14.6)
          for (const e of out)
            if (e.end.on.startsWith('shoulder'))
              expect(
                Math.min(...checks.map((c) => Math.abs(delta(pot.shells.out, c.u, e.end.u)) * 5.3)),
                `from ${n.on} to the shoulder at u ${e.end.u.toFixed(2)}`,
              ).toBeLessThan(5); // a second's walk, and in the picture
      const reach = (goal: (n: Node) => boolean) => {
        const good = new Set<string>(),
          todo = [...all].filter(([, x]) => goal(x.n)).map(([k]) => k);
        while (todo.length) {
          const k = todo.pop()!;
          if (!good.has(k)) {
            good.add(k);
            todo.push(...(back.get(k) ?? []));
          }
        }
        return [...all]
          .filter(
            ([k, x]) =>
              !good.has(k) &&
              !/^(ridge|glaze)/.test(x.n.on) &&
              !(size > 3 && x.n.on === 'i14') &&
              !(size > 1 && x.n.on === 'h4'),
          )
          .map(([k]) => k);
      };
      expect(
        reach((n) => n.on === 'pan'),
        'cannot get down',
      ).toEqual([]);
      expect(
        reach((n) => n.on === 'rim' || n.on === 'k4'),
        'cannot get up',
      ).toEqual([]); // the shutter beside k4 needs a pinch on its plate: the bot shows that
    });
});

describe('the bot', () => {
  it('finds every friend and every print, and finishes', { timeout: LONG }, () => {
    const r = play();
    report('everything', r);
    if (process.env.TRACE) writeFileSync(process.env.TRACE, JSON.stringify(r.trace));
    expect(r.log.filter((s) => /gave up|MISSED|NOT/.test(s))).toEqual([]);
    expect(r.w.friends.length).toBe(3);
    expect(r.w.prints.length).toBe(13);
    expect(r.w.flags.end).toBe(1);
    expect(r.w.flags.shelf).toBe(3);
    expect(r.w.grow).toBe(1);
    expect(r.w.hero.size).toBe(1);
  });
  for (const who of ['crust', 'cutout', 'slice'])
    it(`can go to ${who} first, and with one friend reaches the low shelf`, { timeout: LONG }, () => {
      const r = play({ friends: [who], prints: false });
      report(`only ${who}`, r);
      expect(r.w.friends).toEqual([who]);
      expect(r.w.flags.shelf).toBe(1);
      expect(r.w.flags.end).toBe(1);
    });
  it('finishes the same way when every scene is skipped', { timeout: LONG }, () => {
    const r = play({ prints: false, skip: true });
    report('skipping', r);
    expect(r.w.flags.end).toBe(1);
    expect(r.w.friends.length).toBe(3);
    expect(r.w.flags.shelf).toBe(3);
  });
});

describe('the story', () => {
  const awake = () => {
    const w = createWorld(pot);
    for (let k = 0; k < 400; k++) {
      w.flags.skip = 1;
      step(w, noInput());
      w.events.length = 0;
    }
    expect(w.hero.mode).not.toBe('held');
    return w;
  };
  it('does nothing on the rim without a friend, and lets him go again', () => {
    const w = awake();
    Object.assign(w.hero, { u: 1.4, y: 25.1, on: null, mode: 'air' });
    let held = 0;
    for (let k = 0; k < 120 * 16; k++) {
      step(w, noInput());
      w.events.length = 0;
      if (w.hero.mode === 'held') held++;
    }
    expect(held).toBeGreaterThan(200);
    expect(w.hero.mode).not.toBe('held');
    expect(w.grow).toBe(0);
    expect(w.flags.mouth).toBe(1);
  });
  it('Finial never moves while he can see her', { timeout: LONG }, () => {
    const w = createWorld(pot),
      bot = createBot(w),
      f = w.things.find((t) => t.def.kind === 'finial')!;
    let u = f.u,
      y = f.y,
      seen = false,
      moves = 0;
    while (w.t < 130 && !w.flags.finale) {
      step(w, bot.read());
      if (f.u !== u || f.y !== y) {
        if (w.hero.mode !== 'held' && w.hero.mode !== 'lost')
          expect(seen, `moved in sight at ${w.t.toFixed(1)}`).toBe(false);
        moves++;
      }
      u = f.u;
      y = f.y;
      seen = f.data.seen as boolean;
      w.events.length = 0;
    }
    expect(moves).toBeGreaterThan(4);
  });
  const beside = (w: World) => {
    const f = taleOf(w).finial;
    Object.assign(w.hero, { u: 0.2, y: 15.3, on: null, mode: 'air' });
    for (let k = 0; k < 30; k++) step(w, noInput());
    w.check = { shell: 'out', u: 0, y: 0 };
    Object.assign(f.spot, { shell: 'out', u: 0.45, y: 15.2, on: 'shoulder2' });
  };
  it('lets the first meeting cost nothing: he stays, she is gone', () => {
    const w = awake();
    beside(w);
    const u0 = w.hero.u;
    let cracks = 0,
      lost = false;
    for (let k = 0; k < 120 * 16; k++) {
      step(w, noInput());
      for (const e of w.events) {
        if (e.type === 'crack') cracks++;
        if (e.type === 'lost') lost = true;
      }
      w.events.length = 0;
    }
    expect(lost).toBe(false);
    expect(cracks).toBeGreaterThanOrEqual(3);
    expect(Math.abs(w.hero.u - u0)).toBeLessThan(0.05);
    expect(w.hero.y).toBeGreaterThan(15);
    expect(w.hero.glaze).toBeLessThan(0.05);
    expect(w.hero.mode).not.toBe('held');
    const f = w.things.find((t) => t.def.kind === 'finial')!;
    expect(Math.abs(f.u - w.hero.u) * 5).toBeGreaterThan(3);
    expect(keep(w).met).toBe(true);
  });
  const put = (w: World, u: number, y: number, more = {}) =>
      Object.assign(w.hero, { shell: 'out', u, y: y + 0.05, on: null, mode: 'air', vx: 0, vy: 0, ...more }),
    wait = (w: World, s: number, i = {}, each = () => {}) => {
      for (let k = 0; k < s * 120; k++) {
        step(w, { ...noInput(), ...i });
        each();
        w.events.length = 0;
      }
    };
  for (const [who, place, du] of [
    ['crust', 'beside him', 1.6],
    ['cutout', 'once he trusts him', 1.5],
    ['slice', 'on the swing', -1.5],
    ['slice', 'on the ledge above', 0.8],
  ] as const)
    it(`${who} asks when he stands near: ${place}`, () => {
      const w = awake(),
        t = w.things.find((q) => q.def.who === who)!,
        f = taleOf(w).friends.find((q) => q.who === who)!,
        above = place === 'on the ledge above',
        R = walkR(pot.shells.out, t.y);
      if (who === 'cutout') {
        wait(w, 0.1);
        expect(t.data.mode).not.toBe('ask');
        f.trust = 1;
      }
      put(w, t.u + du / R, above ? 15.2 : t.y);
      let held = 0;
      const cues: string[] = [];
      wait(w, 5, {}, () => {
        if (w.hero.mode === 'held') {
          held += 1 / 120;
          expect(w.hero.act).toBe('asked');
          expect(t.data.mode).toBe('ask');
        }
        for (const e of w.events) if (e.type === 'cue') cues.push(e.id!);
      });
      expect(cues).toContain('ask');
      expect(held).toBeGreaterThan(3);
      expect(held).toBeLessThan(3.6);
      expect(t.data.mode).toBe('ask');
      expect(t.t, 'goes on where the scene left off').toBeGreaterThan(3.4);
      expect(w.hero.mode).not.toBe('held');
      put(w, t.u + 5 / R, t.y);
      wait(w, 0.5);
      expect(t.data.mode).toBe('miss');
      put(w, 0, 0);
      wait(w, 1.4);
      expect(['need', 'see']).toContain(t.data.mode);
      expect(taleOf(w).seen.has('asked')).toBe(true);
    });
  it('ends the first meeting at any key, and a throw counts', () => {
    const w = awake(),
      t = w.things.find((q) => q.def.who === 'crust')!;
    put(w, t.u + 2 / 6, t.y);
    for (let k = 0; k < 240 && w.hero.mode !== 'held'; k++) step(w, noInput());
    expect(w.hero.act).toBe('asked');
    wait(w, 0.6);
    expect(w.hero.mode).toBe('held');
    w.hero.face = -1;
    wait(w, 0.08, { throw: true });
    expect(w.hero.mode).not.toBe('held');
    let given = false;
    wait(w, 1.5, {}, () => {
      given ||= w.events.some((e) => e.type === 'friend');
    });
    expect(given).toBe(true);
  });
  it('shows with the first gift what it is for, and shorter with the second', { timeout: LONG }, () => {
    const w = createWorld(pot),
      bot = createBot(w, { prints: false }),
      p = w.things.find((t) => t.def.id === 'pedal')!,
      spans: number[] = [],
      seen: string[][] = [];
    let from = -1,
      who = '';
    while (w.t < 260 && spans.length < 3) {
      step(w, bot.read());
      for (const e of w.events) {
        if (e.type === 'friend') who = e.who!;
        if (e.type === 'cue' && e.id!.startsWith('outlines')) from = w.t;
        if (e.type === 'cue' && e.id === 'fits') {
          seen.push([...(p.data.filled as string[])]);
          expect(w.things.find((t) => t.def.who === who)!.shell).toBe('floor');
          expect(p.on).toBeGreaterThan(0.05);
        }
      }
      if (from > 0 && w.hero.mode !== 'held') {
        spans.push(w.t - from);
        from = -1;
      }
      w.events.length = 0;
    }
    expect(seen).toEqual([w.friends.slice(0, 1), w.friends.slice(0, 2), w.friends]);
    expect(spans[0]).toBeGreaterThan(2.4);
    expect(spans[0]).toBeLessThan(3.3);
    expect(spans[1]).toBeLessThan(1.8);
    expect(p.on).toBe(0);
    for (const t of w.things)
      if (t.def.kind === 'friend') expect([t.shell, t.y, t.data.mode]).toEqual(['out', 0, 'idle']);
  });
  it('never holds him for what he only happens to see, and gives the camera back when he moves', () => {
    const w = awake(),
      R = walkR(pot.shells.out, 6.1);
    put(w, -0.2, 6.1);
    wait(w, 0.2);
    expect(w.shot).toBeNull();
    let looked = false;
    wait(w, 0.8, {}, () => {
      expect(w.hero.mode).not.toBe('held');
      looked ||= !!w.shot;
    });
    expect(looked).toBe(true);
    const s = w.shot!;
    expect(Math.abs(w.hero.y - s.y)).toBeLessThan(s.view / 2);
    expect(Math.abs(delta(pot.shells.out, w.hero.u, s.u)) * R).toBeLessThan(2.5);
    wait(w, 0.05, { x: 1 });
    expect(w.shot).toBeNull();
  });
  it('lets him walk over the pedal, onto it without a jump, and takes him when he stands on it', () => {
    const w = awake();
    Object.assign(w.hero, { shell: 'floor', u: -4, y: -15.9, on: null, mode: 'air', vx: 0 });
    let on = false;
    wait(w, 1.7, { x: 1 }, () => {
      on ||= w.hero.on === 'tread';
    });
    expect(on).toBe(true);
    expect(w.hero.shell).toBe('floor');
    expect(w.hero.u).toBeGreaterThan(2.3);
    wait(w, 0.75, { x: -1 });
    wait(w, 1);
    expect(w.hero.mode).toBe('held');
    wait(w, 7);
    expect(w.hero.shell).toBe('out');
    expect(w.hero.mode).not.toBe('held');
  });
  it('gives him back when he jumps on the pedal', () => {
    const w = awake();
    Object.assign(w.hero, { shell: 'floor', u: 0, y: -14, on: null, mode: 'air' });
    for (let k = 0; k < 120 * 8; k++) {
      step(w, noInput());
      w.events.length = 0;
    }
    expect(w.hero.shell).toBe('out');
    expect(w.hero.on).not.toBeNull();
    expect(w.hero.mode).not.toBe('held');
  });
  it('keeps on every dish what he lays down on it, wherever on it he stands', () => {
    for (const id of ['plate1', 'plate2', 'plate3'])
      for (const size of [5, 4])
        for (const off of [-0.8, -0.4, 0, 0.4, 0.8])
          for (const lying of [true, false]) {
            const w = awake(),
              t = w.things.find((q) => q.def.id === id)!,
              s = pot.shells[t.shell],
              R = walkR(s, t.y),
              half = (t.def.w ?? 1.4) / 2;
            for (const q of ['saw-crust', 'saw-cutout', 'saw-slice', 'asked', 'plate2']) taleOf(w).seen.add(q);
            put(w, t.u + (off * half) / R, t.y + 0.4, { shell: t.shell, size });
            wait(w, 0.5);
            for (let k = 0; k < t.def.need!; k++) {
              if (lying) wait(w, 0.15, { squash: true });
              wait(w, 0.1, { squash: true, throw: true });
              wait(w, 0.5);
            }
            wait(w, 0.4);
            put(w, t.u + 3 / R, t.y + 1, { shell: t.shell });
            wait(w, 0.3);
            expect(
              t.data.load,
              `${id}, size ${size}, ${off}, ${lying ? 'lying first' : 'at once'}`,
            ).toBeGreaterThanOrEqual(t.def.need!);
            expect(t.data.stays).toBe(t.data.load);
          }
  });
  it('washes a pinch out from under the falling slip, once', () => {
    for (const t of pot.things.filter((q) => q.kind === 'slip'))
      for (const du of [-0.3, 0, 0.3]) {
        const w = awake(),
          s = pot.shells[t.shell],
          l = {
            id: 77,
            shell: t.shell,
            u: t.u + du / walkR(s, t.y),
            y: t.y - 0.6,
            r: 5,
            vx: 0,
            vy: 0,
            state: 'fly' as const,
            t: 0,
            on: null,
          };
        put(w, 0, 0);
        w.chunks.push(l);
        let slides = 0;
        wait(w, 3, {}, () => {
          for (const e of w.events) if (e.type === 'slide') slides++;
        });
        expect(slides, `${t.id} ${du}`).toBeLessThan(4);
      }
  });
  it('brings Cutout from wherever he hides to somebody who lies flat, once he has been seen', () => {
    const s = pot.shells.out;
    for (const [spot, x, y] of [
      [0, 0, 9.4],
      [1, 3.2, 12.4],
      [2, 1.6, 5.2],
    ] as const)
      for (const at of ['beside him', 'below', 'above', 'on a block'] as const) {
        const w = awake(),
          T = taleOf(w),
          f = T.friends.find((q) => q.who === 'cutout')!,
          base = f.u,
          top = s.blocks
            .filter((b) => !b.group && b.y1 > 6 && b.y1 < 9.5 && (b.u1 - b.u0) * walkR(s, b.y1) > 1.5)
            .sort((a, b) => Math.abs(delta(s, a.u0, base)) - Math.abs(delta(s, b.u0, base)))[0];
        f.u = base + x / walkR(s, y);
        f.y = y;
        f.spot = spot;
        T.seen.add('saw-cutout');
        T.seen.add('asked');
        if (at === 'on a block') put(w, (top.u0 + top.u1) / 2, top.y1);
        else
          put(
            w,
            at === 'beside him' ? f.u - 1.2 / walkR(s, y) : base + 0.1,
            at === 'beside him' ? y : at === 'below' ? 5.4 : 12.6,
          );
        wait(w, 0.4);
        if (!w.hero.on || Math.abs(w.hero.y - y) > 7) continue;
        wait(w, 4, { squash: true });
        expect(f.trust, `hides at ${y}, he lies ${at} at ${w.hero.y.toFixed(1)}`).toBe(1);
        expect(f.mode).toBe('ask');
        expect(Math.abs(f.y - w.hero.y)).toBeLessThan(0.3);
        expect(Math.abs(delta(s, f.u, w.hero.u)) * walkR(s, f.y)).toBeLessThan(1.8);
      }
  });
  it('starts the last act early only if he means it, and then the wheel waits for him', () => {
    const w = awake(),
      T = taleOf(w),
      f = T.friends[0],
      s = pot.shells.out,
      scene = () => {
        for (let k = 0; k < 40 && w.hero.mode === 'held'; k++) wait(w, 0.5);
        expect(w.hero.mode).not.toBe('held');
      };
    Object.assign(f, { given: true, u: f.home, y: 0, mode: 'idle', busy: false });
    w.friends.push(f.who);
    f.t.on = 1;
    put(w, 1.2, 25, { vx: 5 });
    wait(w, 0.4, { squash: true, x: 1 });
    expect(w.hero.act).toBe('wonder');
    scene();
    wait(w, 1.8, { squash: true, x: 1 });
    expect(T.scene).toBeNull();
    wait(w, 0.5);
    wait(w, 1.8, { squash: true, x: 1 });
    expect(T.scene).toBeNull();
    wait(w, 1, { squash: true, x: 1 });
    expect(T.scene).not.toBeNull();
    wait(w, 0.5);
    scene();
    expect(T.running).toBe(true);
    let far = 0;
    wait(w, 8, {}, () => {
      far = Math.max(far, Math.abs(delta(s, w.hero.u, w.front!)) * walkR(s, w.hero.y));
    });
    expect(far, 'he stands still, and stays in the picture').toBeLessThan(2.4);
    const g = w.grow;
    wait(w, 3, { squash: true, x: 1 });
    expect(w.grow).toBeGreaterThan(g + 0.02);
  });
  it('leaves the way into the neck open once he has come out of it', () => {
    const w = awake(),
      d = pot.doors.find((q) => q.id === 'window2')!;
    expect(isOpen(w, d)).toBe(false);
    const c = w.things.find((t) => t.def.id === d.stay)!;
    put(w, c.u, c.y);
    wait(w, 0.6);
    expect(isOpen(w, d)).toBe(true);
    put(w, d.a.u, d.a.y);
    wait(w, 0.4);
    wait(w, 1.2, { y: 1 });
    expect(w.hero.shell).toBe('in');
  });
  it('lets him flow down from both rings, however big he is, but not beside what is sharp', () => {
    for (const [y, on] of [
      [18.2, 'collarA'],
      [21.1, 'collarB'],
    ] as const)
      for (const size of [5, 1]) {
        const w = awake();
        put(w, 2.15, y, { size });
        wait(w, 0.3);
        expect(w.hero.on).toContain(on);
        wait(w, 1.4, { squash: true });
        wait(w, 1);
        expect(w.hero.y, `${on}, size ${size}`).toBeLessThan(y - 1.5);
        expect(w.hero.on).not.toBeNull();
      }
    const w = awake(),
      n = w.things.find((t) => t.def.id === 'needle1')!;
    put(w, n.u + 1.2 / 4.7, 21.1);
    wait(w, 0.3);
    wait(w, 2, { squash: true });
    expect(w.hero.on).toBe('collarB');
  });
  it('never cuts him while he falls or climbs into its reach, and does once he has had time to look', () => {
    const cut = (w: World, n: number) => w.events.some((e) => e.type === 'hurt') || w.hero.size < n,
      blade = (w: World) => w.things.find((q) => q.def.id === 'wire1')!,
      s = pot.shells.out,
      ledge = (id: string) => s.ledges.find((q) => q.id === id)!;
    /** Off the end of the dish's ledge, down past the knife, for every place it can be in. */
    for (let k = 0; k < 14; k++) {
      const w = awake(),
        l = ledge('s5'),
        end = l.path[l.path.length - 1];
      put(w, end[0] - 0.1, end[1] + 0.05);
      wait(w, 0.3);
      expect(w.hero.on).toBe('s5');
      w.t += k * 0.25;
      w.hero.safe = 0;
      const n = w.hero.size;
      let hurt = false,
        down = false;
      for (let q = 0; q < 60 && !down; q++) {
        wait(w, 0.02, { x: w.hero.on === 's5' ? 1 : -0.6 });
        hurt ||= cut(w, n);
        down = w.hero.on === 's4';
      }
      expect(down, `lands ${k}`).toBe(true);
      wait(w, 0.3);
      expect(hurt || cut(w, n), `falls ${k}`).toBe(false);
    }
    /** Where he jumps up to the dish it does not come at all. */
    const w = awake(),
      t = blade(w),
      far = t.def.u + t.def.span! + (0.12 + 0.55) / walkR(s, 7);
    expect((ledge('s4').path[ledge('s4').path.length - 1][0] - far) * walkR(s, 7)).toBeGreaterThan(0.5);
    put(w, t.def.u, 6.55);
    w.hero.safe = 0;
    const n = w.hero.size;
    wait(w, 3.5);
    expect(w.hero.size).toBeLessThan(n);
  });
  it('hurries a scene along for whoever is already moving', () => {
    const long = (i: object) => {
      const w = awake(),
        T = taleOf(w);
      w.friends.push('crust');
      Object.assign(T.friends[0], { given: true, busy: false, mode: 'idle', y: 0, u: T.friends[0].home });
      T.friends[0].t.on = 1;
      put(w, 1.2, 25);
      wait(w, 0.4);
      expect(w.hero.mode).toBe('held');
      wait(w, 0.5);
      let t = 0;
      for (; t < 20 && w.hero.mode === 'held'; t += 0.1) wait(w, 0.1, i);
      return t;
    };
    expect(long({ x: 1 })).toBeLessThan(long({}) * 0.6);
  });
  it('makes an ornament of him if he stays beside her, and squashing keeps it off', () => {
    const near = (press: boolean) => {
      const w = awake();
      taleOf(w).seen.add('meeting');
      beside(w);
      let done = false;
      for (let k = 0; k < 120 * 9; k++) {
        step(w, { ...noInput(), squash: press && k % 60 < 30 });
        done ||= w.events.some((e) => e.id === 'finished');
        w.events.length = 0;
      }
      return { done, w };
    };
    const a = near(false);
    expect(a.done).toBe(true);
    expect(a.w.hero.glaze).toBeLessThan(0.5);
    expect(near(true).done).toBe(false);
  });
});

describe('coming back', () => {
  it('goes on from what was kept: mended friends, open ways, his last label', { timeout: LONG }, () => {
    const a = createWorld(pot);
    for (let k = 0; k < 120; k++) step(a, noInput());
    const all = a.things,
      check = all.find((t) => t.def.id === 'check-shoulder' || t.def.id === 'check-porch')!;
    const kept: Kept = {
      v: 1,
      friends: ['crust', 'slice'],
      prints: [all.find((t) => t.def.kind === 'print')!.def.id],
      check: check.def.id,
      tags: all.filter((t) => t.def.id === 'check-pan' || t === check).map((t) => t.def.id),
    };
    const w = createWorld(pot);
    restore(w, kept);
    for (let k = 0; k < 240; k++) step(w, noInput());
    expect(w.hero.mode).not.toBe('held');
    expect(w.hero.size).toBe(3);
    expect(w.hero.max).toBe(3);
    expect(Math.abs(w.hero.y - check.y)).toBeLessThan(0.5);
    expect(keep(w)).toEqual(kept);
    expect(w.groups.shard2.dy).toBeGreaterThan(1); // the stairs Crust mended are up
    const bot = createBot(w, { friends: [], prints: false });
    let t = 0;
    for (; t < 240 && !w.flags.end; t += 1 / 120) {
      step(w, bot.read());
      w.events = [];
    }
    expect(w.flags.end).toBe(1);
    expect(w.flags.shelf).toBe(2);
  });
});
