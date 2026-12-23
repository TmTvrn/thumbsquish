import { describe, expect, it } from 'vitest';
import {
  aimPath,
  blockAt,
  createWorld,
  DT,
  frosted,
  groundAt,
  heightOf,
  hurt,
  isGone,
  splatOf,
  step,
  strain,
  swimming,
} from '../src/rules';
import { block, gym, ledge } from '../src/pot/level/gym';
import { T, jumpOf, scaleOf, speedOf } from '../src/rules/tuning';
import { noInput, type Input } from '../src/core/input';
import { TAU } from '../src/core/math';
import type { Level, Shell, ThingDef } from '../src/core/level';
import type { World } from '../src/core/world';
import { delta, walkR, WALK } from '../src/core/geometry';
import { clearance } from '../src/rules/level/space';

type In = Partial<Input>;
/** A plain round pot, 4 wide, with a floor, and whatever the test needs. 1 unit = 1 / 4.62 radians. */
const R = 4 + WALK,
  a = (units: number) => units / R;
const world = (shell: Partial<Shell> = {}, things: ThingDef[] = [], more: Partial<Level> = {}): World => {
  const w = createWorld({
    id: 't',
    name: 't',
    start: { shell: 'out', u: 0, y: 0 },
    shells: {
      out: {
        id: 'out',
        side: 1,
        clay: 'firm',
        floor: -5,
        profile: [
          [-5, 4],
          [60, 4],
        ],
        blocks: [],
        bands: [],
        ...shell,
        ledges: [ledge('floor', 0, TAU, 0, 0, { depth: 2.5 }), ...(shell.ledges ?? [])],
      },
    },
    doors: [],
    things,
    zones: [],
    ...more,
  });
  run(w, 0.4);
  return w;
};
const run = (w: World, s: number, i: In = {}, each?: (w: World) => void) => {
  const ev: string[] = [];
  for (let n = 0; n < Math.round(s / DT); n++) {
    step(w, { ...noInput(), ...i });
    ev.push(...w.events.map((e) => e.type));
    w.events.length = 0;
    each?.(w);
  }
  return ev;
};
const until = (w: World, f: (w: World) => boolean, i: In = {}, max = 10) => {
  let t = 0;
  while (!f(w) && t < max) {
    run(w, DT, i);
    t += DT;
  }
  return t;
};
const X = (w: World) => w.hero.u * R;
const clay = (w: World) => w.hero.size + w.chunks.length;
const put = (w: World, x: number, y: number, size?: number) => {
  Object.assign(w.hero, { u: x / R, y, vx: 0, vy: 0, on: null, mode: 'air' });
  if (size) w.hero.size = w.hero.max = size;
  run(w, 0.1);
};
const apex = (w: World, i: In = { jump: true }, s = 1.2) => {
  let top = -99;
  run(w, s, i, () => {
    top = Math.max(top, w.hero.y);
  });
  return top;
};

describe('the numbers the map is built on', () => {
  for (const size of [1, 2, 3, 4, 5])
    it(`${size}: jump, spring and run`, () => {
      const w = world();
      put(w, 0, 0, size);
      expect(Math.abs(apex(w) - jumpOf(size))).toBeLessThan(0.05);
      run(w, 1);
      run(w, 0.4, { squash: true });
      expect(Math.abs(apex(w, { squash: true, jump: true }, 1) / jumpOf(size) - T.springJump)).toBeLessThan(0.03);
      run(w, 1);
      run(w, 0.5, { x: 1 });
      const x0 = X(w);
      run(w, 1, { x: 1 });
      expect(Math.abs(X(w) - x0 - speedOf(size))).toBeLessThan(0.05);
    });
  it('a throw up holds 1.15 ahead and 2.05 up, a throw forward lands about 4 away', () => {
    for (const size of [2, 3, 4, 5])
      for (const face of [1, -1] as const) {
        const w = world();
        put(w, 0, 0, size);
        w.hero.face = face;
        run(w, 0.05, { throw: true, y: 1 });
        run(w, 0.6);
        let l = w.chunks[0];
        expect(l.on).toBe('wall');
        expect(l.u * R * face).toBeCloseTo(1.15, 1);
        expect(l.y).toBeCloseTo(2.05, 1);
        expect(Math.abs(l.r - 4)).toBeLessThan(0.4);
        const v = world();
        put(v, 0, 0, size);
        v.hero.face = face;
        run(v, 0.05, { throw: true });
        run(v, 1);
        l = v.chunks[0];
        expect(l.state).toBe('stuck');
        expect(l.u * R * face).toBeGreaterThan(3.6);
        expect(l.u * R * face).toBeLessThan(4.3);
        const d = world();
        put(d, 0, 0, size);
        d.hero.face = face;
        run(d, 0.05, { throw: true, squash: true });
        run(d, 0.5);
        l = d.chunks[0];
        expect(l.state).toBe('stuck');
        expect(Math.abs(l.u * R)).toBeLessThan(0.9);
      }
  });
});

describe('running and jumping', () => {
  it('answers at once and turns with a skid', () => {
    const w = world();
    run(w, DT, { x: 1 });
    expect(w.hero.vx).toBeGreaterThan(0.3);
    run(w, 0.14, { x: 1 });
    expect(w.hero.vx).toBeGreaterThan(4.9);
    const ev = run(w, 0.2, { x: -1 });
    expect(ev.filter((e) => e === 'skid').length).toBe(1);
    expect(w.hero.vx).toBeLessThan(-4.5);
    run(w, 0.12);
    expect(w.hero.vx).toBe(0);
  });
  it('a short press is a small jump', () => {
    const w = world();
    run(w, 0.04, { jump: true });
    const t = apex(w, {}, 0.8);
    expect(t).toBeGreaterThan(0.6);
    expect(t).toBeLessThan(1.25);
  });
  it('coyote time and jump buffering', () => {
    const w = world({ ledges: [ledge('l', a(-2), 0, 3)] });
    put(w, -1, 3);
    until(w, () => w.hero.on === null, { x: 1 });
    run(w, 0.07, { x: 1 });
    const y = w.hero.y;
    run(w, 0.3, { x: 1, jump: true });
    expect(w.hero.y).toBeGreaterThan(y + 1.5);
    const v = world();
    run(v, 0.1, { jump: true });
    until(v, () => v.hero.vy < 0 && v.hero.y < 0.5);
    expect(run(v, 0.05, { jump: true })).not.toContain('jump');
    expect(run(v, 0.15, { jump: true })).toContain('jump');
  });
  it('slides round a corner it clips from below, and bumps when it is square under', () => {
    const w = world({ blocks: [block('b', a(0.15), a(3), 1.5, 2.5)] });
    const e = run(w, 0.6, { jump: true });
    expect(e).not.toContain('bump');
    expect(w.hero.y).toBeGreaterThan(1.8);
    const v = world({ blocks: [block('b', a(-0.6), a(3), 1.5, 2.5)] });
    expect(run(v, 0.6, { jump: true })).toContain('bump');
    expect(v.hero.y).toBeLessThan(0.7);
  });
  it('a lip just out of reach helps him up; further is further', () => {
    const w = world({ ledges: [ledge('l', a(-2), a(2), 2.5)] });
    run(w, 1.2, { jump: true });
    expect(w.hero.on).toBe('l');
    const v = world({ ledges: [ledge('l', a(-2), a(2), 2.65)] });
    run(v, 1.2, { jump: true });
    expect(v.hero.on).toBe('floor');
  });
  it('drifts onto a ledge it comes down just beside, unless he steers away', () => {
    for (const [x, on] of [
      [0, 'l'],
      [-1, 'floor'],
    ] as const) {
      const w = world({ ledges: [ledge('l', a(0.35), a(2), 1.8)] });
      run(w, 0.4, { jump: true });
      run(w, 0.6, { x });
      expect(w.hero.on).toBe(on);
    }
  });
  it('climbs small steps without stopping, up and down', () => {
    const w = world({ blocks: [block('b1', a(2), a(3), 0, 0.3), block('b2', a(3), a(4), 0, 0.6)] });
    let slow = 9,
      last = 0;
    run(w, 0.3, { x: 1 });
    run(w, 1, { x: 1 }, () => {
      slow = Math.min(slow, w.hero.vx);
      last = Math.max(last, w.hero.y);
    });
    expect(slow).toBeGreaterThan(5);
    expect(last).toBeGreaterThan(0.55);
    expect(X(w)).toBeGreaterThan(5);
  });
  it('runs up a spiral over the seam without a bump, many times round', () => {
    const w = world({ ledges: [ledge('sp', 0.2, 0.2 + 3 * TAU, 0, 24)] });
    let dy = 0,
      y = 0,
      off = 0;
    run(w, 16, { x: 1 }, () => {
      dy = Math.max(dy, Math.abs(w.hero.y - y));
      y = w.hero.y;
      if (w.hero.u > 0.4 && w.hero.u < 0.2 + 3 * TAU && w.hero.on !== 'sp') off++;
    });
    expect(w.hero.u).toBeGreaterThan(15);
    expect(off).toBe(0);
    expect(dy).toBeLessThan(0.05);
  });
  it('a moving ledge carries him, and gives him its speed when he jumps', () => {
    const w = world({ ledges: [ledge('m', a(-1), a(1), 2, 2, { group: 'g' })] }, [
      { id: 'g', kind: 'mover', shell: 'out', u: 0, y: 2, group: 'g', du: a(6), dy: 1, period: 6 },
    ]);
    put(w, 0, 2 + w.groups.g.dy);
    run(w, 1);
    const rel = X(w) - w.groups.g.du * R;
    run(w, 0.4);
    expect(X(w) - w.groups.g.du * R).toBeCloseTo(rel, 2);
    expect(w.hero.on).toBe('m');
    const vg = w.groups.g.vu * R;
    expect(vg).toBeGreaterThan(2);
    run(w, 0.05, { jump: true });
    expect(w.hero.vx).toBeGreaterThan(vg * 0.9);
    run(w, 0.95, { jump: true });
    expect(w.hero.on).toBe('m');
  });
  it('small feet and big feet land on ledges near the seam', () => {
    const w = world({ ledges: [ledge('l', Math.PI - 0.3, Math.PI + 0.3, 2)] });
    for (const u of [Math.PI - 0.1, Math.PI + 0.1, -Math.PI + 0.1, -Math.PI - 0.1, 3 * Math.PI]) {
      w.hero.u = u;
      w.hero.y = 0;
      w.hero.on = null;
      run(w, 0.2);
      run(w, 1, { jump: true });
      expect(w.hero.on).toBe('l');
    }
  });
});

describe('never through clay in the picture', () => {
  const inside = (w: World) => {
    const h = w.hero,
      k = scaleOf(h.size),
      o = h.r - 4;
    return clearance(w, 'out', h.u, h.y, heightOf(w), T.bodyR * k, h.on ? T.stepHeight + 0.03 : 0.13) - o;
  };
  it('swings out round a shelf on the way up and comes back in above it, smoothly', () => {
    for (const size of [1, 3, 5])
      for (const y of [1.6, 2, 2.3]) {
        const w = world({ ledges: [ledge('l', a(-3), a(3), y)] });
        put(w, 0, 0, size);
        run(w, 0.6);
        let worst = -9,
          fast = 0,
          jerk = 0,
          far = 0,
          r = w.hero.r,
          v = 0;
        run(w, 1.4, { jump: true }, () => {
          worst = Math.max(worst, inside(w));
          const nv = (w.hero.r - r) / DT;
          fast = Math.max(fast, Math.abs(nv));
          jerk = Math.max(jerk, Math.abs(nv - v));
          v = nv;
          r = w.hero.r;
          far = Math.max(far, r);
        });
        expect(w.hero.on).toBe('l');
        expect(worst).toBeLessThan(0.02);
        expect(far).toBeGreaterThan(4 + 1.2 + 0.4 * scaleOf(size));
        expect(fast).toBeLessThan(20);
        expect(jerk).toBeLessThan(20);
        expect(w.hero.r).toBeCloseTo(4 + WALK, 1);
      }
  });
  it('chunks swing round shelves too', () => {
    const w = world({ ledges: [ledge('l', a(-1), a(3), 1.2)] });
    run(w, 0.05, { throw: true, y: 1 });
    let far = 0;
    run(w, 0.6, {}, () => {
      for (const l of w.chunks) if (l.state === 'fly') far = Math.max(far, l.r);
    });
    expect(far).toBeGreaterThan(5.3);
    expect(w.chunks[0].on).toBe('wall');
  });
});

describe('pressing', () => {
  it('crawls under a gap, and stays flat until there is room', () => {
    const w = world({ blocks: [block('b', a(1), a(4), 0.4, 3)] });
    run(w, 1, { x: 1 });
    expect(X(w)).toBeLessThan(0.65);
    run(w, 0.8, { x: 1, squash: true });
    expect(X(w)).toBeGreaterThan(1.5);
    run(w, 0.5);
    expect(w.hero.squash).toBe(1);
    run(w, 0.3, { jump: true });
    expect(w.hero.y).toBe(0);
    expect(w.hero.squash).toBe(1);
    run(w, 3, { x: 1 });
    expect(X(w)).toBeGreaterThan(5);
    expect(w.hero.squash).toBe(0);
  });
  it('holds on where he would slide', () => {
    const l = [ledge('l', a(-10), a(10), 5, 2, { clay: 'glazed' as const })];
    const w = world({ ledges: l });
    put(w, 0, 3.6);
    run(w, 1);
    expect(X(w)).toBeGreaterThan(0.5);
    const v = world({ ledges: l });
    put(v, 0, 3.6);
    run(v, 0.2, { squash: true });
    const x = X(v);
    run(v, 1, { squash: true });
    expect(Math.abs(X(v) - x)).toBeLessThan(0.1);
  });
  it('slams from the air, and springs straight out of it', () => {
    const w = world();
    run(w, 0.4, { jump: true });
    const ev = run(w, 0.3, { squash: true });
    expect(ev.filter((e) => e === 'slam').length).toBe(2);
    expect(run(w, 0.1, { squash: true, jump: true })).toContain('spring');
  });
  it('clings to a side and jumps off it', () => {
    const w = world({ blocks: [block('b', a(1), a(2), 0, 6)] });
    run(w, 0.6, { x: 1, jump: true });
    until(w, () => w.hero.mode === 'cling', { x: 1 });
    const y = w.hero.y;
    run(w, 0.3, { x: 1 });
    expect(w.hero.y).toBeGreaterThan(y - 0.6);
    run(w, 0.2, { x: 1, jump: true });
    expect(w.hero.y).toBeGreaterThan(y);
    expect(w.hero.vx).toBeLessThan(0);
  });
});

describe('his clay', () => {
  it('flies where the drawn path says', () => {
    for (const y of [0, 1]) {
      const w = world({ ledges: [ledge('l', a(3), a(5), 0.8)] });
      run(w, 0.1, { throw: true, y });
      const p = aimPath(w),
        end = p.path[p.path.length - 1];
      expect(p.holds).toBe(true);
      run(w, 1.2);
      expect(w.chunks[0].u * R).toBeCloseTo(end.u * R, 1);
      expect(w.chunks[0].y).toBeCloseTo(end.y, 1);
      expect(end.y).toBeGreaterThan(0.7);
    }
  });
  it('holding the throw button whistles them home; so does the call button', () => {
    const w = world();
    for (let n = 0; n < 3; n++) {
      run(w, 0.05, { throw: true, y: n % 2 });
      run(w, 0.5);
    }
    expect(w.hero.size).toBe(2);
    const ev = run(w, 0.4, { throw: true });
    expect(ev).toContain('call');
    run(w, 1.2);
    expect(w.hero.size).toBe(5);
    expect(w.chunks.length).toBe(0);
    run(w, 0.05, { throw: true });
    run(w, 0.4);
    run(w, 0.05, { call: true });
    run(w, 1.2);
    expect(w.hero.size).toBe(5);
  });
  it('the last pinch is himself', () => {
    const w = world();
    for (let n = 0; n < 7; n++) {
      run(w, 0.05, { throw: true });
      run(w, 0.4);
    }
    expect(w.hero.size).toBe(1);
    expect(w.chunks.length).toBe(4);
  });
  it('a step on the wall sags and peels under him, sooner when he is big; standing on it reaches a ledge 4 up', () => {
    const time = (size: number) => {
      const w = world();
      put(w, 0, 0, size);
      run(w, 0.05, { throw: true, y: 1 });
      run(w, 0.5);
      const l = w.chunks[0],
        y = l.y;
      w.hero.size = size - 1 || 1;
      Object.assign(w.hero, { u: l.u, y: l.y + 0.4, on: null, vy: 0 });
      until(w, () => w.hero.on === `chunk${l.id}`);
      const t = until(w, () => l.state === 'fly');
      expect(l.y).toBeLessThan(y - 0.2);
      return t;
    };
    const small = time(2),
      big = time(5);
    expect(big).toBeGreaterThan(2.3);
    expect(big).toBeLessThan(2.9);
    expect(small).toBeGreaterThan(4);
    const w = world({ ledges: [ledge('l', a(-2), a(3), 4.4)] });
    run(w, 0.05, { throw: true, y: 1 });
    run(w, 0.5);
    for (let n = 0; n < 200 && w.hero.on !== 'chunk1'; n++) run(w, DT, { x: X(w) < 0.8 ? 1 : 0, jump: true });
    expect(w.hero.on).toBe('chunk1');
    run(w, 0.05);
    run(w, 1, { jump: true });
    expect(w.hero.on).toBe('l');
  });
  it('slides off glaze, sinks slowly in wet, falls when dry clay goes', () => {
    const w = world({ ledges: [ledge('l', a(2.5), a(5), 1, 1, { clay: 'glazed' })] });
    run(w, 0.05, { throw: true });
    const ev = run(w, 2);
    expect(ev).toContain('slide');
    expect(w.chunks[0].on).toBe('floor');
    const v = world({});
    v.clay.floor = 'wet';
    run(v, 0.05, { throw: true });
    run(v, 1);
    const y = v.chunks[0].y;
    run(v, 5);
    expect(v.chunks[0].y).toBeLessThan(y - 0.08);
    expect(v.chunks[0].y).toBeGreaterThan(-0.2);
    const d = world({ ledges: [ledge('l', a(-1), a(1), 3, 3, { clay: 'dry' })] });
    put(d, 0, 3);
    run(d, 0.05, { throw: true, squash: true });
    until(d, () => isGone(d, 'l'));
    run(d, 1);
    expect(d.chunks[0].on).toBe('floor');
  });
  it('rides a moving ledge and holds down a plate', () => {
    const w = world({ ledges: [ledge('m', a(3), a(5), 0.5, 0.5, { group: 'g' })] }, [
      { id: 'g', kind: 'mover', shell: 'out', u: 0, y: 0, group: 'g', du: a(2), dy: 1, flag: 'go' },
      { id: 'p', kind: 'plate', shell: 'out', u: a(-3), y: 0, need: 5, flag: 'go', w: 2 },
    ]);
    run(w, 0.05, { throw: true });
    run(w, 0.8);
    expect(w.chunks[0].on).toBe('m');
    const x = w.chunks[0].u * R;
    expect(w.flags.go).toBe(0);
    w.hero.face = -1;
    run(w, 0.05, { throw: true });
    run(w, 0.8);
    w.things[1].def.need = 1;
    run(w, 3);
    void x;
  });
  it('is taken back in by pressing down on it', () => {
    const w = world();
    run(w, 0.05, { throw: true, squash: true });
    run(w, 0.5, { squash: true });
    expect(w.hero.size).toBe(4);
    run(w, 0.3);
    w.hero.u = w.chunks[0].u;
    run(w, 0.5, { squash: true });
    expect(w.hero.size).toBe(5);
  });
  it('growing back in a tight place never pushes him into anything', () => {
    const w = world({ blocks: [block('b', a(1), a(4), 0.24, 3), block('c', a(3.4), a(6), 0, 0.24)] });
    w.hero.face = -1;
    for (let n = 0; n < 4; n++) {
      run(w, 0.05, { throw: true });
      run(w, 0.4);
    }
    expect(w.hero.size).toBe(1);
    run(w, 1.5, { x: 1, squash: true });
    expect(X(w)).toBeGreaterThan(2);
    run(w, 0.05, { call: true, squash: true });
    run(w, 3, {}, () => {
      expect(blockAt(w, 'out', w.hero.u, w.hero.y, T.half * scaleOf(w.hero.size) - 0.02, heightOf(w))).toBeNull();
      expect(clay(w)).toBe(5);
    });
    expect(w.hero.size).toBeLessThan(5);
    run(w, 4, { x: -1 });
    expect(w.hero.size).toBe(5);
  });
});

describe('gadgets', () => {
  it('a long fall is a splat, and any press cuts it short', () => {
    const w = world();
    put(w, 0, 8);
    const ev = run(w, 1.2);
    expect(ev).toContain('splat');
    expect(splatOf(w)).toBeGreaterThan(0);
    expect(run(w, 1.2)).toContain('peel');
    expect(w.hero.squash).toBe(0);
    const v = world();
    put(v, 0, 8);
    until(v, () => splatOf(v) > 0);
    run(v, 0.1);
    run(v, 0.05, { x: 1 });
    expect(splatOf(v)).toBe(0);
    const s = world();
    put(s, 0, 5);
    expect(run(s, 1.5)).not.toContain('splat');
  });
  it('dry clay gives way: small feet last longer; and it comes back', () => {
    const t = (size: number) => {
      const w = world({ ledges: [ledge('l', a(-1), a(1), 3, 3, { clay: 'dry' })] });
      Object.assign(w.hero, { y: 3.05, on: null, size, max: size });
      until(w, () => w.hero.on === 'l');
      const t = until(w, () => isGone(w, 'l'));
      expect(strain(w, 'l')).toBe(0);
      expect(until(w, () => !isGone(w, 'l'))).toBeCloseTo(3.5, 1);
      return t;
    };
    expect(t(5)).toBeCloseTo(0.6, 1);
    expect(t(3)).toBeCloseTo(0.94, 1);
    expect(t(1)).toBeCloseTo(3, 1);
  });
  it('plates need enough clay, and move what they move', () => {
    const w = world({ ledges: [ledge('m', a(3), a(5), 1, 1, { group: 'g' })] }, [
      { id: 'p', kind: 'plate', shell: 'out', u: 0, y: 0, need: 3, flag: 'go', w: 1.5 },
      { id: 'g', kind: 'mover', shell: 'out', u: 0, y: 0, group: 'g', dy: 3, flag: 'go' },
    ]);
    let v = 0;
    run(w, 3, {}, () => {
      v = Math.max(v, Math.abs(w.groups.g.vy));
    });
    expect(w.flags.go).toBe(1);
    expect(w.groups.g.dy).toBeCloseTo(3, 2);
    expect(v).toBeLessThan(4.5);
    w.hero.size = 2;
    run(w, 3);
    expect(w.flags.go).toBe(0);
    expect(w.groups.g.dy).toBeCloseTo(3 * (2 / 3) ** 1.5, 2);
  });
  it('the sponge throws him 4 up, more with jump held', () => {
    for (const size of [1, 5]) {
      const w = world({}, [{ id: 's', kind: 'sponge', shell: 'out', u: 0, y: 0 }]);
      w.hero.size = w.hero.max = size;
      put(w, 0, 2);
      until(w, () => w.hero.vy > 5);
      expect(apex(w, {}, 0.7)).toBeCloseTo(4 + T.spongeTop, 0);
      const v = world({}, [{ id: 's', kind: 'sponge', shell: 'out', u: 0, y: 0 }]);
      put(v, 0, 2, size);
      until(v, () => v.hero.vy > 5, { jump: true });
      expect(apex(v, { jump: true }, 0.8)).toBeGreaterThan(5.3);
    }
  });
  it('needle and wire knock a pinch off; lying flat passes the wire', () => {
    const w = world({}, [{ id: 'n', kind: 'needle', shell: 'out', u: a(3), y: 0 }]);
    expect(run(w, 1, { x: 1 })).toContain('hurt');
    expect(w.hero.size).toBe(4);
    expect(clay(w)).toBe(5);
    const v = world({}, [{ id: 'w', kind: 'wire', shell: 'out', u: 0, y: 0, span: 0.5, period: 2 }]);
    v.hero.safe = 0;
    const x = world({}, [{ id: 'w', kind: 'wire', shell: 'out', u: 0.5, y: 0, span: 0.5, period: 2 }]);
    expect(run(x, 2)).toContain('hurt');
    x.hero.safe = 0;
    expect(run(x, 4, { squash: true })).not.toContain('hurt');
    void v;
  });
  it('the last pinch lost: back at the checkpoint, whole', () => {
    const w = world({}, [{ id: 'c', kind: 'check', shell: 'out', u: a(5), y: 0 }]);
    until(w, () => w.check.u > 0, { x: 1 });
    put(w, 12, 0);
    for (let n = 0; n < 5; n++) {
      w.hero.safe = 0;
      hurt(w, 0);
      run(w, 0.7);
    }
    expect(w.hero.mode === 'lost' || w.hero.size === 5).toBe(true);
    run(w, 1.5);
    expect(w.hero.size).toBe(5);
    expect(Math.abs(X(w) - 5)).toBeLessThan(0.1);
    expect(clay(w)).toBe(5);
  });
  it('slip drags him down', () => {
    const t = (slip: boolean) => {
      const w = world({}, slip ? [{ id: 's', kind: 'slip', shell: 'out', u: 0, y: 9, y1: 0.5, w: 2 }] : []);
      return apex(w);
    };
    expect(t(true)).toBeLessThan(t(false) * 0.6);
  });
  it('prints, friends, holes', () => {
    const w = world({}, [
      { id: 'p', kind: 'print', shell: 'out', u: 0, y: 0 },
      { id: 'f', kind: 'friend', who: 'slice', shell: 'out', u: a(3.4), y: 0 },
    ]);
    run(w, 0.6, { squash: true });
    expect(w.prints).toEqual(['p']);
    run(w, 0.3);
    run(w, 0.05, { throw: true });
    run(w, 1);
    expect(w.friends).toEqual(['slice']);
    expect(w.hero.max).toBe(4);
    expect(clay(w)).toBe(5);
    run(w, 0.05, { call: true });
    run(w, 1);
    expect(w.hero.size).toBe(4);
    const d = world({}, [], {
      doors: [{ id: 'd', a: { shell: 'out', u: 0, y: 0 }, b: { shell: 'out', u: 2, y: 0 }, r: 0.7 }],
    });
    run(d, 0.3);
    expect(d.hero.u).toBeCloseTo(0, 2);
    run(d, 2, { y: 1 });
    expect(d.hero.u).toBeCloseTo(2, 1);
    run(d, 0.2);
    run(d, 1.2, { y: 1 });
    expect(d.hero.u).toBeCloseTo(0, 1);
  });
  it('a moving block pushes him, and squeezes him out rather than swallowing him', () => {
    const w = world(
      { blocks: [block('b', a(-3), a(-2), 0, 2, 'fired', { group: 'g' }), block('wall', a(3), a(4), 0, 6)] },
      [{ id: 'g', kind: 'mover', shell: 'out', u: 0, y: 0, group: 'g', du: a(5.6), period: 6 }],
    );
    run(w, 12, {}, () => expect(blockAt(w, 'out', w.hero.u, w.hero.y, T.half - 0.02, T.low)).toBeNull());
    const v = world({ blocks: [block('b', a(-1), a(1), 3, 5, 'fired', { group: 'g' })] }, [
      { id: 'g', kind: 'mover', shell: 'out', u: 0, y: 0, group: 'g', dy: -3, period: 4 },
    ]);
    run(v, 4, {}, () => expect(blockAt(v, 'out', v.hero.u, v.hero.y, T.half - 0.02, T.low - 0.02)).toBeNull());
  });
  it('water: he bobs with his eyes out, swims slowly and hops out', () => {
    const w = createWorld(gym);
    Object.assign(w.hero, { shell: 'in', u: 1.3, y: 8 });
    run(w, 0.05);
    w.hero.y = 4.2;
    w.hero.u = 0;
    const ev = run(w, 2);
    expect(swimming(w)).toBe(true);
    expect(ev).not.toContain('splat');
    const y = w.hero.y;
    expect(3.6 - y).toBeGreaterThan(0.55);
    expect(3.6 - y).toBeLessThan(0.85);
    const x0 = w.hero.u;
    run(w, 1, { x: 1 });
    expect((w.hero.u - x0) * 3.2).toBeGreaterThan(1);
    expect((w.hero.u - x0) * 3.2).toBeLessThan(2.6);
    expect(apex(w, { jump: true }, 0.6)).toBeGreaterThan(y + 1.8);
  });
  it("Finial's glaze stiffens him to a standstill", () => {
    const v = [0, 0.5, 1].map((g) => {
      const w = world();
      w.hero.glaze = g;
      run(w, 1, { x: 1 });
      run(w, 0.1, { x: 1, jump: true });
      return [w.hero.vx, w.hero.on];
    });
    expect(v[1][0]).toBeLessThan(3.6);
    expect(v[1][0]).toBeGreaterThan(1);
    expect(v[2]).toEqual([0, 'floor']);
  });
});

describe('the pull', () => {
  const soft = (more: Partial<Shell> = {}) => world({ bands: [{ id: 'b', u0: 0, u1: TAU, y0: 0, y1: 12 }], ...more });
  it('winds him up the pot, building speed, in one unbroken climb', () => {
    const w = soft();
    let worst = 0;
    run(w, 0.3, { x: 1, squash: true });
    let y = w.hero.y;
    const v = w.hero.vx;
    const ev = run(w, 3.5, { x: 1, squash: true }, () => {
      worst = Math.max(worst, Math.abs(w.hero.y - y));
      y = w.hero.y;
      expect(w.hero.mode).toBe('pull');
    });
    expect(ev).not.toContain('pullEnd');
    expect(v).toBeLessThan(5.5);
    expect(w.hero.vx).toBeGreaterThan(7.2);
    expect(w.hero.y).toBeGreaterThan(5);
    expect(worst).toBeLessThan(0.05);
    expect(w.ridges.length).toBe(1);
  });
  it('goes more than once round, either way, and levels off at the top of the wet wall', () => {
    for (const x of [1, -1]) {
      const w = soft();
      let worst = 0;
      run(w, 0.2, { x, squash: true });
      let y = w.hero.y;
      run(w, 8.5, { x, squash: true }, () => {
        worst = Math.max(worst, Math.abs(w.hero.y - y));
        y = w.hero.y;
      });
      expect(Math.abs(X(w))).toBeGreaterThan(50);
      expect(w.hero.y).toBeGreaterThan(11.4);
      expect(w.hero.y).toBeLessThan(12.06);
      expect(worst).toBeLessThan(0.05);
      expect(w.ridges.length).toBe(1);
    }
  });
  it('turns round, and jumps off', () => {
    const w = soft();
    run(w, 1.5, { x: 1, squash: true });
    const y = w.hero.y;
    run(w, 1.5, { x: -1, squash: true });
    expect(w.hero.y).toBeGreaterThan(y + 1);
    expect(w.ridges.length).toBe(2);
    const z = w.hero.y;
    const ev = run(w, 0.4, { x: -1, squash: true, jump: true });
    expect(ev).toContain('pullEnd');
    expect(w.hero.y).toBeGreaterThan(z + 1.5);
    expect(w.hero.vx).toBeLessThan(-5.9);
  });
  it('takes up an old ridge where it stopped', () => {
    const w = soft();
    run(w, 1.5, { x: 1, squash: true });
    run(w, 0.5);
    run(w, 1.5, { x: 1, squash: true });
    expect(w.ridges.length).toBe(1);
    run(w, 1, { x: -1 });
    run(w, 0.3);
    let gap = 0,
      y = w.hero.y;
    run(w, 3, { x: 1, squash: true }, () => {
      gap = Math.max(gap, Math.abs(w.hero.y - y));
      y = w.hero.y;
    });
    expect(gap).toBeLessThan(0.06);
    expect(w.ridges.length).toBe(1);
  });
  it('only so many stand at once', () => {
    const w = soft();
    const ev: string[] = [];
    for (let n = 0; n < 8; n++) {
      ev.push(...run(w, 0.8, { x: n % 2 ? -1 : 1, squash: true }));
    }
    expect(ev).toContain('slump');
    expect(w.ridges.length).toBeLessThan(T.ridges + 2);
    expect(w.hero.y).toBeGreaterThan(4);
  });
  it('never lifts him into something solid', () => {
    const w = soft({ blocks: [block('b', a(8), a(12), 2.5, 4), block('c', a(16), a(18), 0, 8)] });
    run(w, 5, { x: 1, squash: true }, () =>
      expect(blockAt(w, 'out', w.hero.u, w.hero.y, T.half - 0.02, heightOf(w) - 0.02)).toBeNull(),
    );
    expect(X(w)).toBeGreaterThan(12);
  });
  it('a shelf in the way: the ridge tosses him up round it', () => {
    const w = soft({ ledges: [ledge('l', a(8), a(20), 2.6)] });
    const ev = run(w, 3, { x: 1, squash: true });
    expect(ev).toContain('toss');
    expect(w.hero.y).toBeGreaterThan(2.55);
  });
  it('the finale: the whole pot rises under him', () => {
    const w = createWorld(gym);
    Object.assign(w.hero, { u: 0, y: 25 });
    run(w, 0.3);
    expect(w.hero.on).toBe('rim');
    w.front = 0;
    const t = until(w, () => w.grow >= 1, { x: 1, squash: true }, 60);
    expect(t).toBeGreaterThan(10);
    expect(t).toBeLessThan(25);
    expect(w.hero.on).toBe('rim');
    expect(w.hero.y).toBeCloseTo(44, 0);
    expect(w.hero.r).toBeCloseTo(walkR(gym.shells.out, 44), 0);
  });
  it('while the wheel turns by itself he can catch up', () => {
    const w = world();
    w.front = 0;
    run(w, 0.3);
    const x = X(w);
    w.front = w.hero.u + 2;
    run(w, 1, { x: 1 });
    expect(X(w) - x).toBeGreaterThan(5.8);
  });
});

/** Seeded random numbers (mulberry32). */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const mash = (r: () => number): Input => ({
  x: r() < 0.25 ? 0 : r() < 0.55 ? 1 : -1,
  y: r() < 0.25 ? 1 : 0,
  jump: r() < 0.4,
  squash: r() < 0.3,
  throw: r() < 0.25,
  call: r() < 0.06,
});
const shot = (w: World) => JSON.stringify([w.t, w.hero, w.chunks, w.ridges, w.groups, w.flags]);

describe('anything can happen', () => {
  it('the same inputs replay the same', () => {
    const go = () => {
      const w = createWorld(gym),
        r = dice(7);
      for (let n = 0; n < 400; n++) run(w, 0.15, mash(r));
      return shot(w);
    };
    expect(go()).toBe(go());
  });
  const spots: [string, number, number][] = [
    ['out', 0, 0],
    ['out', 2.3, 0],
    ['out', -2.2, 0],
    ['out', 0.5, 8],
    ['out', -0.9, 8],
    ['out', 2.3, 8],
    ['out', 3.4, 8],
    ['out', 0, 16],
    ['out', 1.5, 16],
    ['out', 0, 25],
    ['in', 0, 8],
    ['in', -1.9, 6],
    ['shelf', 0, 44],
  ];
  for (const seed of process.env.SEEDS
    ? Array.from({ length: Number(process.env.SEEDS) }, (_, n) => n + 10)
    : [1, 2, 3, 4, 5, 6])
    it(`mashing buttons, seed ${seed}`, () => {
      const w = createWorld(gym),
        r = dice(seed * 977);
      let stuck = 0,
        from = { shell: '', u: 0, y: 0 },
        since = 0,
        wall = '';
      const check = () => {
        const h = w.hero,
          half = T.half * scaleOf(h.size),
          n = [h.u, h.y, h.r, h.vx, h.vy, h.squash];
        if (n.some((v) => !Number.isFinite(v))) throw new Error('not a number: ' + n);
        const b = h.mode === 'door' ? null : blockAt(w, h.shell, h.u, h.y, half - 0.03, heightOf(w) - 0.03);
        if (b)
          throw new Error(
            `inside ${b.b.id} at ${w.t.toFixed(2)} ${h.mode} u ${h.u.toFixed(3)} y ${h.y.toFixed(3)} on ${h.on}`,
          );
        if (h.mode !== 'door' && h.mode !== 'lost') {
          const need = clearance(
              w,
              h.shell,
              h.u,
              h.y,
              heightOf(w),
              T.bodyR * scaleOf(h.size) * (1 + 0.15 * h.squash),
              h.on ? T.stepHeight + 0.04 : 0.14,
            ),
            out = Math.abs(h.r - walkR(w.level.shells[h.shell], h.y) + WALK * w.level.shells[h.shell].side);
          if (need > out + 0.03)
            throw new Error(
              `in the picture he is ${(need - out).toFixed(2)} inside a shelf at ${w.t.toFixed(2)} ${h.mode} on ${h.on}`,
            );
        }
        if (h.size + w.chunks.length !== 5 || h.size < 1) throw new Error(`clay ${h.size} + ${w.chunks.length}`);
        for (const l of w.chunks) {
          if (![l.u, l.y, l.r].every(Number.isFinite)) throw new Error('chunk not a number');
          const c = l.state === 'stuck' && blockAt(w, l.shell, l.u, l.y + 0.04, 0.1, 0.15);
          if (c) throw new Error(`chunk ${l.id} on ${l.on} inside ${c.b.id} at ${w.t.toFixed(2)}`);
        }
        // never stuck: whoever leans on the stick for a while gets somewhere
      };
      for (let round = 0; round < 26; round++) {
        const [shell, u, y] = spots[Math.floor(r() * spots.length)];
        Object.assign(w.hero, { shell, u, y: y + 0.05, on: null, vx: 0, vy: 0, mode: 'air' });
        for (let t = 0; t < 6;) {
          const d = 0.03 + r() * r() * 0.7;
          run(w, d, mash(r), check);
          t += d;
        }
        from = { ...w.hero };
        since = 0;
        wall = '';
        for (const x of [1, -1])
          for (const i of [{ x }, { x, jump: true }, { x, squash: true }]) {
            run(w, 0.7, i, check);
            since = Math.max(
              since,
              from.shell !== w.hero.shell
                ? 9
                : Math.hypot(delta(gym.shells[from.shell], w.hero.u, from.u) * 4, w.hero.y - from.y),
            );
            wall += ` ${w.hero.mode}`;
          }
        if (since < 0.4) {
          stuck++;
          console.log('stuck?', from, wall);
        }
      }
      expect(stuck).toBe(0);
    }, 60000);
  it('the ground is where it says', () => {
    const w = createWorld(gym);
    expect(groundAt(w, 'out', 5, 0.3, -1, 1)?.id).toBe('pan');
    expect(groundAt(w, 'out', 5 - TAU, 0.3, -1, 1)?.id).toBe('pan');
  });
});

describe('clay goes where he means it to', () => {
  const plate = (x: number, y = 0, need = 3): ThingDef => ({
    id: 'p',
    kind: 'plate',
    shell: 'out',
    u: a(x),
    y,
    need,
    flag: 'go',
    w: 1.6,
  });
  const toss = (w: World, face: 1 | -1 = 1) => {
    w.hero.face = face;
    run(w, 0.05, { throw: true });
    run(w, 1.4);
    return w.chunks[w.chunks.length - 1];
  };
  it('lands on a plate that still needs clay, near or far, up or down, and the drawn path says so', () => {
    for (const size of [2, 5])
      for (const face of [1, -1] as const)
        for (const x of [1.6, 2.5, 3.5, 4.5, 5.5])
          for (const y of [0, 1.4, -2]) {
            const w = world(
              { ledges: [ledge('hi', a(face * x - 1), a(face * x + 1), 5 + y), ledge('from', a(-1), a(1), 5)] },
              [plate(face * x, 5 + y)],
            );
            if (y === 0 && x < 2.1) continue;
            put(w, 0, 5, size);
            w.hero.face = face;
            run(w, 0.05, { throw: true });
            const p = aimPath(w),
              end = p.path[p.path.length - 1];
            expect(p.holds).toBe(true);
            run(w, 1.4);
            const l = w.chunks[0];
            expect(w.things[0].data.load, `${size} ${face * x} ${y}`).toBe(1);
            expect(Math.hypot((end.u - l.u) * R, end.y - l.y)).toBeLessThan(0.15);
          }
  });
  it('three throws from one place fill a plate of three', () => {
    const w = world({}, [plate(4.2)]);
    for (let n = 0; n < 3; n++) toss(w);
    expect(w.flags.go).toBe(1);
    expect(w.things[0].data.load).toBe(3);
  });
  it('stays an honest throw when the plate is behind him, far away, full, or behind a wall', () => {
    const plain = (() => {
      const w = world();
      return toss(w).u * R;
    })();
    for (const x of [-3, 8]) expect(toss(world({}, [plate(x)])).u * R).toBeCloseTo(plain, 2);
    const full = world({}, [plate(5.4, 0, 1)]);
    toss(full);
    const l = toss(full);
    expect(full.things[0].data.load).toBe(1);
    expect(l.u * R).toBeCloseTo(plain, 1);
    const shut = world({ blocks: [block('b', a(1.5), a(1.8), 0, 9)] }, [plate(4)]);
    expect(Math.abs(toss(shut).u * R)).toBeLessThan(1.6);
  });
  it('a friend who needs a piece gets it; a shy one is left alone; Finial only when she asks', () => {
    for (const x of [1.5, 3, 5.4]) {
      const w = world({}, [{ id: 'f', kind: 'friend', who: 'crust', shell: 'out', u: a(x), y: 0 }]);
      toss(w);
      expect(w.friends, String(x)).toEqual(['crust']);
    }
    const shy = world({}, [{ id: 'f', kind: 'friend', who: 'cutout', shell: 'out', u: a(5.4), y: 0 }]);
    shy.things[0].data.shy = 1;
    toss(shy);
    expect(shy.friends).toEqual([]);
    for (const ask of [0, 1]) {
      const w = world({}, [{ id: 'fin', kind: 'finial', shell: 'out', u: a(5.4), y: 0 }]);
      w.flags.ask = ask;
      expect(Math.abs(toss(w).u * R - 5.4) < 0.5).toBe(!!ask);
    }
  });
});

describe('plates answer every pinch', () => {
  it('part of the way for part of the clay, and back again', () => {
    const w = world({ ledges: [ledge('m', a(9), a(11), 1, 1, { group: 'g' })] }, [
        { id: 'p', kind: 'plate', shell: 'out', u: a(4), y: 0, need: 3, flag: 'go', w: 1.6 },
        { id: 'g', kind: 'mover', shell: 'out', u: 0, y: 0, group: 'g', dy: 3, flag: 'go' },
      ]),
      got: [number, number][] = [],
      went: number[] = [];
    const pass = (s: number, i: In = {}) => {
      for (let t = 0; t < s; t += DT) {
        step(w, { ...noInput(), ...i });
        for (const e of w.events) if (e.type === 'load') got.push([e.n!, e.power!]);
        w.events.length = 0;
      }
    };
    for (let n = 0; n < 3; n++) {
      pass(0.05, { throw: true });
      pass(2.5);
      went.push(w.groups.g.dy / 3);
    }
    pass(0.05, { call: true });
    pass(3);
    went.push(w.groups.g.dy / 3);
    expect(went[0]).toBeGreaterThan(0.15);
    expect(went[0]).toBeLessThan(0.25);
    expect(went[1]).toBeGreaterThan(0.45);
    expect(went[1]).toBeLessThan(0.6);
    expect(went[2]).toBeCloseTo(1, 2);
    expect(went[3]).toBeCloseTo(0, 2);
    expect(got.slice(0, 3).map((g) => g[0])).toEqual([1, 2, 3]);
    expect(got[1][1]).toBeCloseTo(2 / 3, 5);
    expect(got[got.length - 1][0]).toBe(0);
    expect(w.things[0].data.need).toBe(3);
  });
});

describe('frost', () => {
  const cold = (r: number | undefined, x = 2) => {
    const w = world({ ledges: [ledge('up', a(-6), a(6), 3)] }, [
      { id: 'fin', kind: 'finial', shell: 'out', u: a(x), y: 0 },
    ]);
    if (r !== undefined) w.things[0].data.frost = r;
    return w;
  };
  it('is where the white is, on her own level', () => {
    const w = cold(1.5),
      at = (x: number, y = 0) => frosted(w, { shell: 'out', u: a(x), y });
    expect([at(2), at(0.6), at(0.4), at(3.4), at(3.6), at(2, 3)]).toEqual([true, true, false, true, false, false]);
  });
  it('climbs him only while he stands in it, goes at least twice as fast, and leaves alone what has no frost', () => {
    const w = cold(3);
    run(w, 1);
    const g = w.hero.glaze;
    expect(g).toBeGreaterThan(0.2);
    expect(g).toBeLessThan(0.4);
    w.things[0].data.frost = 1;
    run(w, DT);
    expect(w.hero.glaze).toBeLessThan(g);
    run(w, 0.25);
    expect(g - w.hero.glaze).toBeGreaterThan(g * 0.5);
    w.things[0].data.frost = 3;
    run(w, 1);
    const j = w.hero.glaze;
    run(w, 0.3, { jump: true });
    expect(w.hero.glaze).toBeLessThan(j);
    const v = cold(undefined);
    v.hero.glaze = 0.4;
    run(v, 1);
    expect(v.hero.glaze).toBe(0.4);
  });
  it('lets him walk out of it from anywhere below 0.8, and never whitens him on the way', () => {
    for (const g of [0.2, 0.5, 0.79]) {
      const w = cold(4.4, 0.5);
      w.hero.glaze = g;
      let most = 0;
      const t = until(w, () => !frosted(w, w.hero), { x: -1 }, 9);
      expect(t).toBeLessThan(2.6);
      run(w, 0.2, { x: -1 }, () => {
        most = Math.max(most, w.hero.glaze);
      });
      expect(most).toBeLessThanOrEqual(g);
    }
  });
  it('cracks when he squashes', () => {
    const w = cold(3);
    w.hero.glaze = 0.6;
    const ev = run(w, 0.3, { squash: true });
    expect(ev.filter((e) => e === 'crack').length).toBe(1);
    expect(w.hero.glaze).toBeLessThan(0.42);
  });
  it('keeps its hands off while the story holds him', () => {
    const w = cold(3);
    w.hero.mode = 'held';
    w.hero.glaze = 1;
    run(w, 1);
    expect(w.hero.glaze).toBe(1);
  });
});

describe('from above', () => {
  it('a ledge that comes down on him presses him flat, and up he pops on top of it, unhurt', () => {
    for (const size of [1, 3, 5])
      for (const period of [1.5, 2.5, 6]) {
        const w = world({ ledges: [ledge('m', a(-2), a(2), 6, 6, { group: 'g' })] }, [
          { id: 'g', kind: 'mover', shell: 'out', u: 0, y: 0, group: 'g', dy: -5.6, flag: 'go', period },
        ]);
        put(w, 0, 0, size);
        w.flags.go = 1;
        let flat = 0;
        const ev = run(w, period + 2, {}, () => {
          flat = Math.max(flat, w.hero.squash);
        });
        const f = ev.indexOf('flattened');
        expect(f, `${size} ${period}`).toBeGreaterThan(-1);
        expect(ev.indexOf('peel')).toBeGreaterThan(f);
        expect(ev.filter((e) => e === 'flattened').length).toBe(1);
        expect(flat).toBe(1);
        expect(w.hero.on, `${size} ${period}`).toBe('m');
        expect(w.hero.squash).toBeLessThan(0.05);
        expect(ev).not.toContain('hurt');
        expect(w.hero.size).toBe(size);
      }
  });
  it('with a ceiling over him, or when it stops half way, he is never stuck', () => {
    for (const [dy, roof] of [
      [-5.6, 1.1],
      [-5.6, 9],
      [-4.7, 9],
      [-4.95, 9],
      [-4.4, 9],
    ] as const) {
      const w = world(
        {
          blocks: [block('b', a(-0.6), a(0.6), roof, roof + 0.5)],
          ledges: [ledge('m', a(-2), a(2), 6, 6, { group: 'g' })],
        },
        [{ id: 'g', kind: 'mover', shell: 'out', u: 0, y: 0, group: 'g', dy, flag: 'go', period: 2 }],
      );
      put(w, 0, 0, 5);
      w.flags.go = 1;
      run(w, 4);
      const x = X(w);
      run(w, 1.5, { x: 1 });
      expect(X(w) - x, `${dy} ${roof}`).toBeGreaterThan(4);
      const y = w.hero.y;
      expect(apex(w) - y).toBeGreaterThan(2);
    }
  });
});

describe('nothing eats a jump', () => {
  it('pressed while he is knocked away, it comes when he can', () => {
    for (const at of [0.02, 0.2, 0.35, 0.5]) {
      const w = world();
      hurt(w, a(1));
      run(w, at);
      const ev = [...run(w, 0.05, { jump: true }), ...run(w, 0.6)];
      expect(ev, String(at)).toContain('jump');
    }
  });
  it('held from the first moment, it still comes', () => {
    const w = world();
    hurt(w, a(1));
    expect(run(w, 0.8, { jump: true })).toContain('jump');
  });
  it('pressed in the very moment he lands on his face, or flattened, or lying down', () => {
    for (const late of [0, 0.02, 0.2, 0.6]) {
      const w = world();
      put(w, 0, 12);
      const t = until(w, () => splatOf(w) > 0);
      expect(t).toBeLessThan(3);
      run(w, late);
      expect([...run(w, 0.05, { jump: true }), ...run(w, 0.1)], String(late)).toContain('jump');
    }
    const v = world();
    run(v, 0.5, { squash: true });
    expect(run(v, 0.05, { jump: true })).toContain('spring');
  });
  it('pressed inside a hole, it comes as he steps out', () => {
    for (const at of [0.2, 0.45, 0.6, 0.78]) {
      const w = world({}, [], {
        doors: [{ id: 'd', a: { shell: 'out', u: 0, y: 0 }, b: { shell: 'out', u: a(8), y: 0 }, r: 0.8 }],
      });
      const t = until(w, () => w.hero.mode === 'door', { y: 1 });
      expect(t).toBeLessThan(1);
      run(w, at);
      const ev = [...run(w, 0.06, { jump: true }), ...run(w, 0.5)];
      expect(ev, String(at)).toContain('jump');
      expect(X(w)).toBeCloseTo(8, 0);
    }
  });
});

describe('hauling himself over an edge', () => {
  /** Beside a block whose top is this far above his feet, falling, or on the way up without the strength to get there. */
  const beside = (
    size: number,
    side: 1 | -1,
    above: number,
    i: In,
    more: Partial<Shell> = {},
    clay2: 'fired' | 'glazed' = 'fired',
  ) => {
    const w = world({
      blocks: [block('b', side > 0 ? a(1) : a(-9), side > 0 ? a(9) : a(-1), 0, 4, clay2), ...(more.blocks ?? [])],
    });
    put(w, 0, 0, size);
    Object.assign(w.hero, {
      u: a(side * (1 - T.half * scaleOf(size) - 0.02)),
      y: 4 - above,
      vy: 0,
      on: null,
      mode: 'air',
    });
    const ev = run(w, 0.7, i);
    return { w, ev };
  };
  it('at every size, on both sides, up to 0.6 below the edge', () => {
    for (const size of [1, 2, 3, 4, 5])
      for (const side of [1, -1] as const)
        for (const above of [0.1, 0.3, 0.55]) {
          const { w, ev } = beside(size, side, above, { x: side });
          expect(ev.includes('haul') || above < 0.2, `${size} ${side} ${above}`).toBe(true);
          expect(w.hero.on, `${size} ${side} ${above}`).toBe('b');
        }
  });
  it('not when the edge is higher, glazed, roofed over, or he does not want to', () => {
    expect(beside(5, 1, 0.75, { x: 1 }).ev).not.toContain('haul');
    expect(beside(5, 1, 0.4, { x: 1 }, {}, 'glazed').ev).not.toContain('haul');
    expect(beside(5, 1, 0.4, {}).ev).not.toContain('haul');
    expect(beside(5, 1, 0.4, { x: -1 }).ev).not.toContain('haul');
    expect(beside(5, 1, 0.4, { x: 1 }, { blocks: [block('roof', a(0.9), a(3), 4.1, 6)] }).ev).not.toContain('haul');
  });
  it('steering a moment too late, or letting go a moment too soon, is no reason to fall', () => {
    for (const late of [true, false]) {
      const w = world({ blocks: [block('b', a(1), a(3), 0, 4)] });
      put(w, 0, 0);
      Object.assign(w.hero, { u: a(0.58), y: 3.9, vy: 0, on: null, mode: 'air' });
      const ev = late ? [...run(w, 0.1), ...run(w, 0.6, { x: 1 })] : [...run(w, 0.02, { x: 1 }), ...run(w, 0.6)];
      expect(ev, String(late)).toContain('haul');
      expect(w.hero.on).toBe('b');
    }
  });
  it('lies down where there is only room to lie, and can let go again', () => {
    const { w } = beside(5, 1, 0.4, { x: 1 }, { blocks: [block('roof', a(1), a(3), 4.5, 6)] });
    expect(w.hero.on).toBe('b');
    expect(w.hero.squash).toBeGreaterThan(0.9);
    expect(blockAt(w, 'out', w.hero.u, w.hero.y, 0.35, heightOf(w) - 0.02)).toBe(null);
    const v = world({ blocks: [block('b', a(1), a(3), 0, 4)] });
    put(v, 0, 0);
    Object.assign(v.hero, { u: a(0.58), y: 3.5, vy: 0, on: null, mode: 'air' });
    run(v, 0.05, { x: 1 });
    const ev = run(v, 1.2, { x: -1 });
    expect(ev).not.toContain('haul');
    expect(v.hero.on).toBe('floor');
  });
  it('a jump that gets there by itself is left alone, and one pressed on the way over still comes', () => {
    const w = world({ blocks: [block('b', a(1), a(9), 0, 1.5)] });
    expect(run(w, 0.8, { x: 1, jump: true })).not.toContain('haul');
    expect(w.hero.on).toBe('b');
    const v = world({ blocks: [block('b', a(1), a(3), 0, 4)] });
    put(v, 0, 0);
    Object.assign(v.hero, { u: a(0.58), y: 3.5, vy: 0, on: null, mode: 'air' });
    run(v, 0.1, { x: 1 });
    expect([...run(v, 0.05, { x: 1, jump: true }), ...run(v, 0.4, { x: 1 })]).toContain('jump');
  });
  it("stays out of the picture's clay on the way", () => {
    for (const size of [1, 5]) {
      const w = world({ blocks: [block('b', a(1), a(3), 3.6, 4)] });
      put(w, 0, 0, size);
      Object.assign(w.hero, { u: a(0.98 - T.half * scaleOf(size)), y: 3.5, vy: 0, on: null, mode: 'air' });
      run(w, 0.5, { x: 1 }, () => {
        expect(blockAt(w, 'out', w.hero.u, w.hero.y, T.half * scaleOf(w.hero.size) - 0.03, heightOf(w) - 0.03)).toBe(
          null,
        );
      });
      expect(w.hero.on).toBe('b');
    }
  });
});

describe('ways in, out, down and up', () => {
  const hole = (flag?: string) =>
    world({}, [], {
      doors: [{ id: 'd', a: { shell: 'out', u: a(5), y: 0 }, b: { shell: 'out', u: a(-8), y: 0 }, r: 0.8, flag }],
    });
  it('a hole takes him from 1.1 away, not from further', () => {
    for (const [x, yes] of [
      [1.0, true],
      [-1.0, true],
      [1.25, false],
    ] as const) {
      const w = hole();
      put(w, 5 + x, 0);
      expect(run(w, 0.3, { y: 1 }).includes('door'), String(x)).toBe(yes);
    }
  });
  it('up a quarter of a second too early counts, running in or landing; earlier does not; and it is one trip only', () => {
    for (const [early, yes] of [
      [0.1, true],
      [0.2, true],
      [0.45, false],
    ] as const) {
      const w = hole();
      put(w, 0, 0);
      until(w, () => X(w) > 3.9 - 5.1 * early, { x: 1 });
      const ev = [...run(w, 0.04, { x: 1, y: 1 }), ...run(w, early + 0.02, { x: 1 }), ...run(w, 3)];
      expect(ev.filter((e) => e === 'door').length, String(early)).toBe(yes ? 1 : 0);
      if (yes) expect(X(w)).toBeCloseTo(-8, 0);
    }
    const v = hole();
    put(v, 5, 0);
    const ev = [...run(v, 1.2, { y: 1 }), ...run(v, 2)];
    expect(ev.filter((e) => e === 'door').length).toBe(1);
    expect([...run(v, 0.06, { y: 1 }), ...run(v, 0.5)]).toContain('door');
  });
  it('letting go of up inside, and brushing it once more on the way out, does not send him back', () => {
    const w = hole();
    put(w, 5, 0);
    const ev = [...run(w, 0.1, { y: 1 })];
    until(w, () => w.hero.mode === 'air');
    ev.push(...run(w, 0.04, { y: 1 }), ...run(w, 1.5));
    expect(ev.filter((e) => e === 'door').length).toBe(1);
  });
  it('a throw upwards beside a hole is a throw', () => {
    const w = hole();
    put(w, 5, 0);
    const ev = [...run(w, 0.03, { y: 1 }), ...run(w, 0.05, { y: 1, throw: true }), ...run(w, 0.5)];
    expect(ev).toContain('throw');
    expect(ev).not.toContain('door');
  });
  it('a shut one says so once', () => {
    const w = hole('key');
    put(w, 5, 0);
    expect(run(w, 0.6, { y: 1 }).filter((e) => e === 'shut').length).toBe(1);
    expect([...run(w, 0.2), ...run(w, 0.03, { y: 1 }), ...run(w, 0.4)].filter((e) => e === 'shut').length).toBe(0);
    run(w, 0.5);
    expect(run(w, 0.1, { y: 1 })).toContain('shut');
  });

  const rim = (flags: Record<string, number> = {}) => {
    const inn: Shell = {
        id: 'in',
        side: -1,
        clay: 'firm',
        floor: -5,
        profile: [
          [-5, 3.5],
          [60, 3.5],
        ],
        blocks: [],
        bands: [],
        ledges: [ledge('deep', 0, TAU, 7, 7)],
      },
      base = world({ ledges: [ledge('rim', 0, TAU, 25, 25, { depth: 0.8 })] });
    const w = createWorld({
      ...base.level,
      shells: { ...base.level.shells, in: inn },
      doors: [
        { id: 'mouth', a: { shell: 'out', u: 0.9, y: 25 }, b: { shell: 'in', u: 1.1, y: 8 }, r: 0.8, flag: 'mouth' },
      ],
    });
    Object.assign(w.flags, { mouth: 1, ...flags });
    return w;
  };
  it('from anywhere on the rim he leaps into the pot; never while the wheel turns, and never back up that way', () => {
    for (const u of [0.9, 3, -2]) {
      const w = rim();
      put(w, u * R, 25);
      expect(run(w, 0.2, { y: 1 })).toContain('door');
      expect(Math.abs(delta(w.level.shells.out, w.hero.u, u))).toBeLessThan(0.01);
      run(w, 1.5);
      expect(w.hero.shell).toBe('in');
      expect(w.hero.on).toBe('deep');
      expect(run(w, 0.5, { y: 1 })).not.toContain('door');
    }
    const f = rim({ finale: 1, mouth: 0 });
    put(f, 3 * R, 25);
    expect(run(f, 0.5, { y: 1 })).not.toContain('door');
  });
  it('lying still on the rim for half a second he pours over it, down the outside', () => {
    for (const size of [1, 5]) {
      const w = rim();
      put(w, 9, 25, size);
      expect(run(w, 0.4, { squash: true })).not.toContain('pour');
      let deep = 0;
      const ev = run(w, 0.8, { squash: true }, () => {
        const h = w.hero;
        deep = Math.max(
          deep,
          clearance(w, 'out', h.u, h.y, heightOf(w), T.bodyR * scaleOf(h.size), h.on ? T.stepHeight + 0.04 : 0.14) -
            Math.abs(h.r - 4),
        );
      });
      expect(ev).toContain('pour');
      expect(deep).toBeLessThan(0.04);
      expect(w.hero.y).toBeLessThan(24);
      until(w, () => !!w.hero.on, {}, 6);
      expect(w.hero.on).toBe('floor');
      expect(w.hero.size).toBe(size);
    }
  });
  it('not while he moves, not in the finale, not anywhere else', () => {
    const w = rim();
    put(w, 9, 25);
    expect(run(w, 2, { squash: true, x: 1 })).not.toContain('pour');
    const f = rim({ finale: 1 });
    put(f, 9, 25);
    expect(run(f, 2, { squash: true })).not.toContain('pour');
    const g = rim();
    put(g, 9, 0);
    expect(run(g, 2, { squash: true })).not.toContain('pour');
  });

  const tags = () => {
    const w = world(
      { ledges: [ledge('lo', a(4), a(8), 4), ledge('hi', a(-9), a(-5), 14), ledge('top', a(3), a(7), 20)] },
      [
        ['check-pan', 0, 0],
        ['c-lo', 6, 4],
        ['c-hi', -7, 14],
        ['c-top', 5, 20],
      ].map(([id, x, y]) => ({ id: id as string, kind: 'check', shell: 'out', u: a(x as number), y: y as number })),
    );
    return w;
  };
  it('the string takes him from the lowest tag to the highest he has stamped', () => {
    const w = tags();
    run(w, 0.3);
    expect(w.things[0].data.stamped).toBe(true);
    expect(run(w, 0.4, { y: 1 })).not.toContain('string');
    run(w, 0.2);
    put(w, 6, 4);
    expect(w.things[1].data.stamped).toBe(true);
    put(w, 0, 0);
    run(w, 0.3);
    expect(run(w, 0.4, { y: 1 })).not.toContain('string');
    run(w, 0.4); // only 4 above
    put(w, -7, 14);
    put(w, 0, 0);
    run(w, 0.3);
    let taut = 0,
      both = true,
      last = w.hero.y,
      jump = 0;
    const ev = run(w, 1.6, { y: 1 }, () => {
      const p = w.things[0].data.pull as number,
        q = w.things[2].data.pull as number;
      taut = Math.max(taut, p);
      both &&= p === q;
      jump = Math.max(jump, Math.abs(w.hero.y - last));
      last = w.hero.y;
    });
    expect(ev.indexOf('string')).toBeGreaterThan(-1);
    expect(ev.indexOf('stringOut')).toBeGreaterThan(ev.indexOf('string'));
    expect(taut).toBe(1);
    expect(both).toBe(true);
    expect(jump).toBeLessThan(0.4);
    expect(w.hero.on).toBe('hi');
    expect(X(w)).toBeCloseTo(-7, 0);
    expect(w.things[0].data.pull).toBe(0);
    expect(ev).not.toContain('splat');
  });
  it('a tap is enough; a throw upwards, a scene and the finale are not', () => {
    const at = () => {
      const w = tags();
      put(w, 5, 20);
      put(w, 0, 0);
      run(w, 0.3);
      return w;
    };
    let w = at();
    expect([...run(w, 0.05, { y: 1 }), ...run(w, 0.2)]).toContain('string');
    w = at();
    expect([...run(w, 0.06, { y: 1 }), ...run(w, 0.05, { y: 1, throw: true }), ...run(w, 0.5)]).not.toContain('string');
    w = at();
    w.flags.finale = 1;
    expect(run(w, 0.5, { y: 1 })).not.toContain('string');
    w = at();
    w.hero.mode = 'held';
    expect(run(w, 0.5, { y: 1 })).not.toContain('string');
    w = at();
    run(w, 0.5, { y: 1 });
    w.hero.mode = 'held';
    run(w, 0.1);
    expect(w.things[0].data.pull).toBe(0);
  });
});

describe('a scene gives him back alive', () => {
  const scene = (i: (t: number) => In) => {
    const base = world();
    let left = 0.8;
    const w = createWorld({
      ...base.level,
      script: (q, dt) => {
        if (left > 0) {
          q.hero.mode = 'held';
          q.hero.vx = 0;
          if ((left -= dt) <= 0) q.hero.mode = 'ground';
        }
      },
    });
    const ev: string[] = [];
    let vx = -1;
    for (let t = 0; t < 1.2; t += DT) {
      step(w, { ...noInput(), ...i(t) });
      if (vx < 0 && t > 0.1 && w.hero.mode !== 'held') vx = Math.abs(w.hero.vx);
      ev.push(...w.events.map((e) => e.type));
      w.events.length = 0;
    }
    return { ev, vx, w };
  };
  it('running goes on at speed, and stands still when nothing is held', () => {
    expect(scene(() => ({ x: 1 })).vx).toBeCloseTo(speedOf(5), 1);
    expect(scene(() => ({ x: -1 })).w.hero.face).toBe(-1);
    expect(scene(() => ({})).vx).toBe(0);
  });
  it('a jump of the last 0.3 seconds happens, an older one does not', () => {
    for (const [at, yes] of [
      [0.55, true],
      [0.75, true],
      [0.2, false],
    ] as const)
      expect(scene((t) => ({ jump: t > at && t < at + 0.05 })).ev.includes('jump'), String(at)).toBe(yes);
  });
});

describe('tink', () => {
  const by = (x = 3, more: ThingDef[] = []) =>
    world({}, [{ id: 'fin', kind: 'finial', shell: 'out', u: a(x), y: 0 }, ...more]);
  it('a chunk that hits her is china: it bounces off, lies near by, bears nobody, and is clay again once it is home', () => {
    for (const face of [1, -1] as const)
      for (const i of [{}, { y: 1 }] as In[]) {
        const x = i.y ? 0.9 : 3,
          w = by(face * x);
        if (i.y) w.things[0].y = 1;
        w.hero.face = face;
        run(w, 0.05, { throw: true, ...i });
        const ev = run(w, 2),
          l = w.chunks[0];
        expect(ev.filter((e) => e === 'tink').length).toBe(1);
        expect(l.china).toBe(true);
        expect(l.state).toBe('stuck');
        expect(l.y).toBeCloseTo(0, 1);
        expect(Math.abs(l.u * R - face * x)).toBeLessThan(2.5);
        put(w, l.u * R, 0.6);
        run(w, 0.3);
        expect(w.hero.on).toBe('floor');
        expect(clay(w)).toBe(5);
        run(w, 0.05, { call: true });
        run(w, 1.5);
        expect(w.hero.size).toBe(5);
        expect(l.china).toBe(false);
      }
  });
  it('still weighs something, and is no gift for a friend', () => {
    const w = by(3, [
      { id: 'p', kind: 'plate', shell: 'out', u: a(6), y: 0, need: 3, flag: 'go', w: 2 },
      { id: 'f', kind: 'friend', who: 'crust', shell: 'out', u: a(-3), y: 0 },
    ]);
    w.chunks.push(
      { id: 90, shell: 'out', u: a(6), y: 0.3, r: 4.6, vx: 0, vy: 0, state: 'fly', t: 0, on: null, china: true },
      { id: 91, shell: 'out', u: a(-3), y: 0.3, r: 4.6, vx: 0, vy: 0, state: 'fly', t: 0, on: null, china: true },
    );
    w.hero.size = 3;
    run(w, 1);
    expect(w.things[1].data.load).toBe(1);
    expect(w.friends).toEqual([]);
  });
  it('is a gift while she asks', () => {
    const w = by();
    w.flags.ask = 1;
    run(w, 0.05, { throw: true });
    expect(run(w, 1.5)).not.toContain('tink');
    expect(w.chunks[0].china).toBeFalsy();
  });
});

it('his head stays out of what it bumps into', () => {
  for (const size of [1, 3, 5]) {
    const w = world({ blocks: [block('b', a(-2), a(2), 1.6, 2)] });
    put(w, 0, 0, size);
    let gap = 9,
      dent = 0;
    expect(
      run(w, 0.6, { jump: true }, () => {
        gap = Math.min(gap, 1.6 - w.hero.y - heightOf(w));
        if (!w.hero.on) dent = Math.max(dent, w.hero.squash);
      }),
    ).toContain('bump');
    expect(gap).toBeGreaterThan(-0.001);
    expect(dent).toBeGreaterThan(0.2);
  }
});
