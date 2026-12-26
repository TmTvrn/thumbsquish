/**
 * The pedal under the wheel, and what it is for. Three outlines are drawn on the board behind it, for three who weigh something.
 *   thing.data.filled   who is standing in his outline, in the order they came   thing.data.missing   the others, in the order of their places
 */
import type { Spot } from '../../core/level';
import type { World } from '../../core/world';
import { smooth } from '../../core/math';
import { act, bump, cue, free, hold, hop, say, shot, type Scene } from './play';
import { once, thing, type Friend, type Tale } from './tale';

/** The k-th place on it. */
export const foot = (k: number): Spot => ({ shell: 'floor', u: -1.1 + k * 1.1, y: -15.6 });
/** Who is drawn as standing there, and who is not. */
export function outlines(w: World, tale: Tale, filled = w.friends) {
  const p = thing(w, 'pedal');
  p.data.filled = [...filled];
  p.data.missing = [
    ...w.friends.filter((x) => !filled.includes(x)),
    ...tale.friends.filter((f) => !w.friends.includes(f.who)).map((f) => f.who),
  ];
  return p;
}

/** What it is all for. He who has just been mended goes down there, and fits. It gives a little; the wheel grinds round a few degrees; there are still places empty. */
export function* fits(w: World, tale: Tale, f: Friend): Scene {
  const h = w.hero,
    k = w.friends.indexOf(f.who),
    first = k === 0,
    q = first ? 1 : 0.5,
    p = outlines(w, tale, w.friends.slice(0, k)),
    who = w.friends.map((x) => tale.friends.find((y) => y.who === x)!);
  who.forEach((g, n) => {
    if (g !== f) Object.assign(g, foot(n), { mode: 'idle', modeT: 0 });
  });
  Object.assign(f, { shell: 'floor', u: foot(k).u - 1.5, y: -16, mode: 'leave', modeT: 0 });
  shot(w, { shell: 'floor', u: -0.1, y: -14.4 }, 5.4, { cut: true });
  cue(w, first ? 'outlines' : 'outlines-2');
  yield first ? 0.4 : 0.12;
  yield* hop(w, f, foot(k), first ? 0.42 : 0.3, 1.1);
  outlines(w, tale);
  f.mode = 'glad';
  f.modeT = 0;
  p.on = 0.12 + 0.1 * k;
  bump(w, 'thump', f, 0.5, f.who);
  cue(w, 'fits', f);
  yield 0.3 * q;
  w.spin = 0.5;
  cue(w, 'grind');
  yield 0.45 * q; // it fits exactly
  f.t.data.look = -1;
  if (first) say(w, f.who, 'hm', f);
  yield 0.32 * q;
  f.t.data.look = 1;
  yield 0.32 * q;
  f.t.data.look = 0;
  p.on = 0;
  for (const g of who) Object.assign(g, { shell: 'out', u: g.home, y: 0, mode: 'idle', modeT: 0, busy: false });
  w.spin = 0.35;
  act(w, 'wonder');
  h.look = { shell: 'out', u: h.u, y: 25 };
  yield {
    dur: 0.8 * q + 0.1,
    f: (t) => {
      const e = smooth(0, 1, t);
      w.shot = { shell: h.shell, u: h.u - 0.16 * (1 - e), y: h.y + 1.3 + 1.1 * e, view: 6, cut: t === 0, rate: 12 };
    },
  };
  w.spin = 0.15;
  free(w); // the pot has turned a little, and he with it. He looks up: so that is what
}

/** Down here long before it is time. Each outline is somebody else's. Then he is too light for the whole thing, and it gives him back. */
export function* flung(w: World, tale: Tale, plate: number): Scene {
  const h = w.hero,
    p = outlines(w, tale);
  hold(w, 'peek');
  shot(w, { shell: 'floor', u: 0, y: -14.2 }, 6, { rate: 4 });
  const free3 = [0, 1, 2].filter((k) => k >= w.friends.length),
    tries = once(tale, 'flung') ? (h.u > 0 ? free3.reverse() : free3) : free3.slice(0, 1);
  for (const k of tries) {
    yield* hop(w, h, { u: foot(k).u, y: plate }, 0.32, 0.5);
    h.face = k === 2 ? -1 : 1;
    p.on = 0.1;
    bump(w, 'thump', h, 0.35, 'hero');
    act(w, 'peek');
    yield 0.24;
    act(w, 'wonder');
    say(w, 'hero', 'hmm');
    yield 0.34;
    p.on = 0;
  }
  act(w, 'wonder');
  yield {
    dur: 0.4,
    f: (k) => {
      p.on = 0.42 * smooth(0, 1, k);
      h.y = plate - 0.1 * k;
    },
  };
  yield 0.45;
  w.spin = 0.6;
  p.on = 0;
  act(w, 'cheer');
  bump(w, 'toss', h, 1);
  cue(w, 'flung'); // it thinks about that
  const up = (cut = false) => {
      w.shot = { shell: h.shell, u: h.u, y: h.y + 0.9, view: 7, rate: 14, cut };
    },
    y = h.y;
  yield {
    dur: 0.42,
    f: (k) => {
      h.y = y + 9.5 * k;
      up();
    },
  }; // and we go up with him
  Object.assign(h, { shell: 'out', u: w.level.start.u - 0.55, y: 0.1, on: null, onClay: null });
  const u = h.u;
  up(true);
  yield {
    dur: 0.8,
    f: (k) => {
      h.u = u + 0.3 * k;
      h.y = 0.1 + 6.2 * Math.sin(k * Math.PI * 0.56);
      up(k === 0);
    },
  };
  free(w);
  h.vy = -1;
  w.spin = 0.15;
}
