/**
 * Plays the level by itself, to prove it can be finished. It looks at the world, picks the nearest thing worth having,
 * finds a way there by trying moves in its head (nav.ts), and watches what really happens. Nothing here is a recording.
 *   createBot(w).read() -> Input, once a step.   options: friends, prints (which to go for; default all), log
 */
import { DT } from '../../rules';
import { delta, walkR } from '../../core/geometry';
import { FINIAL_RIM } from './kit';
import { noInput, type Input } from '../../core/input';
import type { Spot } from '../../core/level';
import type { Thing, World } from '../../core/world';
import { Doing, Nav, failKey, here, type Node } from './nav';
import { far } from './play';
import { taleOf } from './tale';

export interface BotOptions {
  friends?: string[];
  prints?: boolean | string[];
  log?: (s: string) => void;
  /** Calls on the white lady once, after the first friend (for films). */ greet?: boolean;
}
type Think = Generator<Input, void, void>;

/** Rooms with a low way in: how small he has to be. */
const SMALL: Record<string, { on: string; size: number }> = {
  'print-small': { on: 'i14', size: 3 },
  'print-low': { on: 'h4', size: 1 },
};

export function createBot(w: World, opt: BotOptions = {}) {
  const nav = new Nav(w),
    bar = new Set(['rim', 'tread']),
    log = opt.log ?? (() => {});
  nav.bar = bar;
  const g = brain();
  let done = false;
  const sh = () => w.level.shells[w.hero.shell],
    units = (u: number) => delta(sh(), u, w.hero.u) * walkR(sh(), w.hero.y),
    busy = () => ['held', 'lost', 'door', 'hurt'].includes(w.hero.mode);
  const i = (o: Partial<Input> = {}): Input => ({ ...noInput(), ...o });
  const things = (kind: string) => w.things.filter((t) => t.def.kind === kind),
    wantsFriend = (t: Thing) => !t.on && (opt.friends ?? ['crust', 'cutout', 'slice']).includes(t.def.who!),
    wantsPrint = (t: Thing) =>
      !t.on && (Array.isArray(opt.prints) ? opt.prints.includes(t.def.id) : opt.prints !== false);

  function* idle(s: number, o: Partial<Input> = {}): Think {
    for (let t = 0; t < s; t += DT) yield i(o);
  }
  function* free(): Think {
    while (busy()) yield i();
    for (let t = 0; !w.hero.on && !busy(); t += DT) yield i({ x: t > 2.5 ? (t % 4 > 2 ? 1 : -1) : 0 });
    if (busy()) yield* free();
  }
  /** The wire is coming: lie down until it has gone by. */
  const danger = () =>
    things('wire').some(
      (t) => t.shell === w.hero.shell && w.hero.y > t.y - 0.6 && w.hero.y < t.y + 0.9 && Math.abs(units(t.u)) < 1.5,
    );
  function* duck(): Think {
    for (let t = 0; t < 1.2 && danger() && w.hero.on && !busy(); t += DT) yield i({ squash: true });
  }
  /** Glaze: a squash cracks it. */
  function* shake(): Think {
    while (w.hero.glaze > 0.45 && !busy() && w.hero.on) {
      yield* idle(0.16, { squash: true });
      yield* idle(0.12);
    }
  }
  function* call(): Think {
    if (w.chunks.some((l) => l.state === 'stuck')) {
      yield* idle(0.05, { call: true });
      for (let t = 0; t < 2.5 && w.hero.size < w.hero.max; t += DT) yield i();
    }
  }

  /** Goes until the goal is true of where he stands. */
  function* go(
    what: string,
    goal: (n: Node) => boolean,
    o: { keep?: boolean; guess?: (n: Node) => number; until?: () => boolean } = {},
  ): Generator<Input, boolean, void> {
    for (let round = 0; round < 60; round++) {
      yield* free();
      if (o.until?.()) return true;
      if (!o.keep) yield* call();
      if (goal(here(w))) return true;
      const path = nav.path(here(w), w.hero.size, goal, 4000, o.guess);
      if (!path) {
        log(
          `no way to ${what} from ${w.hero.on} u ${w.hero.u.toFixed(2)} y ${w.hero.y.toFixed(1)} size ${w.hero.size}`,
        );
        if (round > 6) return false;
        yield* idle(0.8, { x: round % 2 ? 1 : -1 });
        continue;
      }
      for (let k = 0; k < path.length; k++) {
        let e = path[k];
        if (busy()) break;
        yield* shake();
        yield* duck();
        while (
          e.move.kind === 'walk' &&
          path[k + 1]?.move.kind === 'walk' &&
          path[k + 1].end.on === e.end.on &&
          Math.sign(path[k + 1].move.to.u - e.move.to.u) === Math.sign(e.move.to.u - w.hero.u)
        )
          e = path[++k]; // one long run
        if (path[k - 1]?.move.kind === 'crawl') yield* idle(0.16);
        const from = here(w);
        if (e.move.kind !== 'walk' && e.move.kind !== 'door') {
          const c = nav.check(from, w.hero.size, e.move);
          if (!c || c.end.on !== e.end.on) {
            const f = failKey(e, from);
            nav.fails.set(f, (nav.fails.get(f) ?? 0) + 0.25);
            break;
          }
        }
        const d = new Doing(e.move);
        while (!d.over && !(busy() && e.move.kind !== 'door')) {
          const q = d.read(w);
          if (e.move.kind === 'walk' && danger()) {
            yield { ...q, squash: true };
            continue;
          }
          yield q;
          if (o.until?.()) return true;
        }
        if (e.move.kind === 'step' && !o.keep) yield* call();
        if (w.hero.on !== e.end.on) {
          const f = failKey(e, from);
          nav.fails.set(f, (nav.fails.get(f) ?? 0) + 1);
          break;
        }
      }
    }
    log(`gave up on ${what}`);
    return false;
  }
  const at =
    (p: Spot, dx: number, dy = 0.6) =>
    (n: Node) =>
      n.shell === p.shell &&
      Math.abs(n.y - p.y) < dy &&
      Math.abs(delta(w.level.shells[p.shell], n.u, p.u)) * walkR(w.level.shells[p.shell], p.y) < dx;
  const gap = (a: Spot, b: Spot): number => Math.hypot(delta(w.level.shells[a.shell], a.u, b.u) * 5, a.y - b.y),
    dist = (a: Spot, b: Spot): number =>
      a.shell === b.shell
        ? gap(a, b)
        : Math.min(
            99,
            ...w.level.doors
              .filter((d) => !d.flag)
              .flatMap((d) => [
                [d.a, d.b],
                [d.b, d.a],
              ])
              .filter(([p, q]) => p.shell === a.shell && q.shell === b.shell)
              .map(([p, q]) => gap(a, p) + gap(q, b) + 5),
          );
  const guess = (ps: Spot[]) => (n: Node) => Math.min(...ps.map((p) => dist(n, p))) / 5;
  function* turn(p: Spot): Think {
    for (let t = 0; t < 0.4 && w.hero.face !== Math.sign(units(p.u) || 1); t += DT)
      yield i({ x: Math.sign(units(p.u)) });
    yield* idle(0.12);
  }
  /** Leaves clay here until he is this small. */
  function* shed(size: number): Think {
    for (let n = 0; n < 8 && w.hero.size > size; n++) {
      yield* idle(0.08, { throw: true, y: -1 });
      yield* idle(0.4);
    }
  }
  function* offer(t: Thing): Think {
    for (let n = 0; n < 6 && !t.on; n++) {
      yield* turn(t);
      yield* idle(0.06, { throw: true });
      for (let s = 0; s < 0.9 && !t.on; s += DT) yield i();
      if (!t.on && w.hero.size < 2) yield* call();
    }
  }

  function* print(t: Thing): Think {
    for (let n = 0; n < 3 && !t.on; n++) {
      for (let s = 0; s < 4 && !t.on && !busy(); s += DT) {
        const d = units(t.u);
        yield i({ squash: true, x: Math.abs(d) < 0.12 ? 0 : Math.sign(d) });
      }
      yield* idle(0.1);
    }
    log(`${t.def.id} ${t.on ? 'found' : 'MISSED'}`);
  }
  function* friend(t: Thing): Think {
    if (t.def.who === 'crust') {
      yield* go('a place to leave clay', (n) => n.on === 'b0' || n.on === 'b3', { guess: guess([t]) });
      if (w.hero.on === 'b0') yield* shed(3);
      yield* go('crust', (n) => n.on === 'b3', { keep: true });
    } else if (t.def.who === 'slice') {
      const plate = w.things.find((x) => x.def.id === 'plate2')!;
      if (!w.flags.scale) {
        yield* go('the scales', at(plate, 0.5));
        yield* shed(2);
        for (let s = 0; s < 3 && w.groups.scale.dy > -4.5; s += DT) yield i();
      }
      yield* go('slice', (n) => n.on === 'scale', { keep: true });
    } else
      for (let n = 0; n < 9 && (t.data.shy as number) > 0 && !t.on; n++) {
        for (let y = NaN; y !== t.y;) {
          y = t.y;
          yield* idle(0.1);
        }
        const near = () => far(w, w.hero, t) < 3.3 && Math.abs(w.hero.y - t.y) < 1 && !!w.hero.on;
        yield* go('cutout', (n) => at(t, 3.3)(n), { until: near, guess: guess([t]) });
        for (let s = 0; s < 3 && near() && !busy(); s += DT) yield i({ squash: true });
      }
    yield* offer(t);
    yield* free();
    log(`${t.def.who} ${t.on ? 'mended' : 'NOT mended'}`);
  }
  /** Through the shutter: some clay on the plate, up the inside, out, and whistle. */
  function* neck(): Think {
    if (w.hero.y < 18) {
      const k = w.level.shells.in.ledges.find((l) => l.id === 'k4')!.path[3];
      const p = things('plate').find((t) => t.def.id === 'plate3')!;
      yield* go('the shutter', at(p, 0.5), { guess: guess([p]) });
      yield* shed(w.hero.size - 1);
      log('the shutter is up');
      yield* go('the way out above', (n) => n.on === 'k4', {
        keep: true,
        guess: guess([{ shell: 'in', u: k[0], y: k[1] }]),
      });
      yield* go('outside', (n) => n.shell === 'out', { keep: true });
    }
  }
  function* rim(): Think {
    bar.clear();
    yield* go('the rim', (n) => n.on === 'rim', { guess: (n) => Math.max(0, 25 - n.y) / 5 });
    log('on the rim');
    yield* free();
    for (let t = 0; t < 200 && w.hero.shell === 'out'; t += DT) {
      const h = w.hero;
      if (busy()) {
        yield i();
        continue;
      }
      if (w.flags.ask) {
        const f = things('finial')[0];
        yield* turn(f);
        yield* idle(0.06, { throw: true });
        yield* idle(1);
        continue;
      } // she needs something soft
      const d = delta(sh(), FINIAL_RIM, h.u) * walkR(sh(), h.y),
        leap = w.flags.finale && d > 0.6 && d < 1.9 + 0.1 * h.vx;
      if (leap && h.on) {
        yield i({ x: 1 });
        for (let s = 0; s < 0.36; s += DT) yield i({ x: 1, jump: true });
        continue;
      }
      yield i({ x: 1, squash: !!h.on });
    }
  }
  function* greet(): Think {
    const f = things('finial')[0],
      met = () => taleOf(w).seen.has('meeting');
    for (let n = 0; n < 6 && !met(); n++) {
      yield* go('the white lady', (q) => at(f, 1.3)(q), { until: met, guess: guess([f]) });
      for (let s = 0; s < 6 && !met() && at(f, 2)(here(w)); s += DT) yield i();
    }
    yield* free();
  }
  function* brain(): Think {
    yield* free();
    log('awake');
    let calls = !!opt.greet;
    for (let high = false; ;) {
      if (calls && w.friends.length) {
        calls = false;
        yield* greet();
      }
      const f = things('friend').filter(wantsFriend),
        p = things('print')
          .filter(wantsPrint)
          .filter((t) => !missed.has(t.def.id) && (high || t.shell === 'in' || t.y < 18)),
        all = [...f, ...p];
      if (!all.length) {
        if (high) break;
        high = true;
        yield* neck();
        continue;
      }
      const ok = (t: Thing) =>
        t.def.who === 'crust'
          ? (n: Node) => n.on === 'b0' || n.on === 'b3'
          : t.def.who === 'slice'
            ? (n: Node) => n.on === 's5' || n.on === 'scale'
            : t.def.who === 'cutout'
              ? at(t, 3.3)
              : at(t, SMALL[t.def.id] ? 3.4 : 1.2);
      if (
        !(yield* go('anything', (n) => all.some((t) => ok(t)(n)), {
          guess: guess(all.map((t) => (t.def.who === 'slice' ? w.things.find((x) => x.def.id === 'plate2')! : t))),
        }))
      )
        break;
      const t = all.find((t) => ok(t)(here(w)));
      if (!t) continue;
      if (SMALL[t.def.id]?.on === w.hero.on && Math.abs(units(t.u)) > 1.2) {
        yield* shed(SMALL[t.def.id].size);
        yield* go('the small room', at(t, 0.8), { keep: true });
        yield* print(t);
        yield* go('out again', (n) => n.on !== SMALL[t.def.id].on && !at(t, 2.2, 1.4)(n), {
          keep: true,
        }); /* not onto a chunk of his own in there: whistled home it would make him too fat for the door */
      } else if (t.def.kind === 'print') {
        yield* print(t);
        if (!t.on) missed.add(t.def.id);
      } else yield* friend(t);
      yield* free();
      yield* call();
    }
    yield* rim();
    log('on the shelf');
    while (!w.flags.end) yield i({ x: w.hero.mode === 'held' ? 0 : 1 });
    log('the end');
  }
  const missed = new Set<string>();
  return {
    nav,
    get done() {
      return done;
    },
    read(): Input {
      const r = g.next();
      if (r.done) {
        done = true;
        return noInput();
      }
      return r.value;
    },
  };
}
