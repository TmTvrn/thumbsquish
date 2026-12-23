/** What happens, in order. No words anywhere: every scene is set-up, pause, pay-off. */
import type { Spot } from '../../core/level';
import type { World } from '../../core/world';
import { TAU, clamp, damp, mix, smooth } from '../../core/math';
import { delta, walkR, within } from '../../core/geometry';
import { act, bump, cue, face, far, free, hold, hop, say, shot, tween, type Scene } from './play';
import { glimpse, once, play, taleOf, thing, track, type Friend, type Tale } from './tale';
import { flung, foot, outlines } from './pedal';
import { mindOf } from '../../rules/mind';
import { friends } from './friends';
import { finial, patches, rimLap } from './finial';
import { BOARDS, FINIAL_RIM, TREAD } from './kit';

/** How far the pot can rise, by how many are pushing. */
export const CAP = [0, (BOARDS[0] - 25) / 19, (BOARDS[1] - 25) / 19, 1];

/** Runs after the physics, every step. world.flags.skip = 1 skips the scene that is playing (the player holds a button for that); a light one ends at any fresh key. */
export function script(w: World, dt: number) {
  const tale = taleOf(w),
    h = w.hero;
  if (once(tale, 'waking')) play(tale, waking(w));
  // ---- the scene that is playing. If something else took him (a tool, a test), the story lets go
  const m = mindOf(w),
    i = m.prev,
    keys =
      (i.x > 0.4 ? 1 : 0) |
      (i.x < -0.4 ? 2 : 0) |
      (i.y > 0.4 ? 4 : 0) |
      (i.y < -0.4 ? 8 : 0) |
      (i.jump ? 16 : 0) |
      (i.squash ? 32 : 0) |
      (i.throw ? 64 : 0) |
      (i.call ? 128 : 0),
    none = !i.x && !i.y && !i.jump && !i.squash && !i.throw && !i.call,
    press = (keys & ~tale.keys) !== 0;
  tale.keys = keys;
  if (tale.owed && h.mode !== 'held') {
    tale.owed = false;
    if (i.throw) {
      m.throwDone = false;
      m.throwHeld = 0;
    }
  } // the key that ended the scene counts: he throws. A step later, for the rules let go of the throw key with him
  tale.still = none && h.on && Math.abs(h.vx) < 0.3 && (h.mode === 'ground' || h.mode === 'flat') ? tale.still + dt : 0;
  view(w, tale);
  if (tale.scene) {
    if (tale.scene.hold && tale.scene.age > 0 && h.mode !== 'held' && !w.flags.ask) {
      tale.scene = null;
      w.shot = null;
      w.front = null;
      h.act = null;
    } else {
      const over = press && tale.scene.light;
      if ((over || w.flags.skip) && tale.scene.age > 0.35) {
        tale.scene.skip();
        tale.owed = i.throw;
      } else if (press && tale.scene.age > 0.35) {
        tale.scene.hurry();
        tale.rush = true;
      }
      if (!keys) tale.rush = false;
      tale.scene.step(tale.rush ? dt * 2.4 : dt);
      if (tale.scene?.done) tale.scene = null;
    }
  } else tale.rush = false;
  w.flags.skip = 0;
  for (const p of tale.tracks) p.step(dt);
  if (tale.tracks.some((p) => p.done)) tale.tracks = tale.tracks.filter((p) => !p.done);
  ride(w, tale);
  hoist(w, tale, dt);
  friends(w, tale, dt);
  finial(w, tale, dt);
  if (tale.look) h.look = tale.look;
  patches(w, tale);
  if (tale.running) running(w, tale, dt);
  w.flags.mouth = w.flags.finale || !tale.seen.has(`rim${w.friends.length}`) ? 0 : 1; // until the wheel runs, the rim is also a way back in, once he has looked round from up there
  if (!tale.scene) triggers(w, tale);
  const zone = w.level.zones.find((z) => z.shell === h.shell && h.y >= z.y0 && h.y < z.y1);
  if (zone && zone.id !== tale.zone) {
    tale.zone = zone.id;
    w.events.push({ type: 'zone', id: zone.id, shell: h.shell, u: h.u, y: h.y });
  }
}

/** While the story holds him on something that moves, he goes with it. */
function ride(w: World, tale: Tale) {
  const h = w.hero,
    l = h.on && h.mode === 'held' ? w.level.shells[h.shell].ledges.find((x) => x.id === h.on && x.group) : undefined,
    g = l && w.groups[l.group!];
  if (!l || !g) {
    tale.ride = null;
    return;
  }
  const r = tale.ride;
  if (r && r.id === l.id) h.y = r.y + g.dy;
  else tale.ride = { id: l.id, y: h.y - g.dy };
}
/** The ruler Slice set free: it goes up when somebody steps on it, and waits below when nobody is there. */
function hoist(w: World, tale: Tale, dt: number) {
  const g = w.groups.hoist,
    on = w.flags.slice && w.hero.on === 'hoist';
  tale.hoist = on ? 1.2 : Math.max(0, tale.hoist - dt);
  const to = w.flags.slice && tale.hoist > 0 ? 6.42 : 0,
    v = clamp((to - g.dy) * 4, -3.4, 3.4);
  g.vy = v;
  g.dy += v * dt;
}

/** What he gets to see for having looked: from the very back and very high, all of it. And where the weight inside has its effect. */
function view(w: World, tale: Tale) {
  const h = w.hero;
  if (w.events.some((e) => e.type === 'print' && e.id === 'print-view')) tale.wide = w.t + 6.6;
  if (w.t > tale.wide && h.on === 'vp')
    glimpse(w, tale, 'wide', 3.6, () => ({ at: { shell: 'out', u: h.u, y: 15 }, view: 40, rate: 1.2 })); // after the drawing has had its time
  const door = w.level.doors.find((x) => x.id === 'window2')!,
    off = (at: Spot) => Math.abs(delta(w.level.shells[at.shell], h.u, at.u)) * walkR(w.level.shells[at.shell], h.y);
  if (w.flags.shade && h.shell === 'in' && off(door.b) < 4 && h.y > 6)
    glimpse(w, tale, 'shade', 2.6, () => ({
      at: { ...door.b, y: (h.y + door.b.y) / 2 + 0.9 },
      view: Math.max(6.4, door.b.y - h.y + 4),
      look: door.b,
    })); // from the plate up to the lid, going up
  if (h.shell === 'out' && h.y < 18.4 && h.y > 18 && off(door.a) < 2.5) {
    const tag = thing(w, 'check-neck2');
    glimpse(w, tale, 'gap', 2.2, () => ({ at: { shell: 'out', u: (h.u + tag.u) / 2, y: 20.4 }, view: 8, look: tag }));
  } // the gap, and the label above it
}

const STRAIN = 2.4;
function triggers(w: World, tale: Tale) {
  const h = w.hero;
  if (h.mode === 'held' || h.mode === 'lost' || h.mode === 'door') return;
  if (tale.running) {
    if (w.grow >= CAP[Math.min(3, w.friends.length)] - 1e-4 && h.on) play(tale, stopping(w, tale));
    return;
  }
  if (h.shell === 'out' && h.on && h.y > 5 && h.y < 7.6 && h.onClay !== 'dry') farOff(w, tale);
  if (h.on === 'rim' && tale.friends.every((f) => !f.busy || f.mode === 'idle')) {
    const n = w.friends.length,
      was = tale.press;
    tale.press = tale.seen.has(`rim${n}`) && h.squash > 0.5 && Math.abs(h.vx) > 0.6 ? was + 1 / 120 : 0;
    if (n === 3) play(tale, pushing(w, tale));
    else if (once(tale, `rim${n}`)) play(tale, notYet(w, tale));
    else if (n && tale.press > STRAIN)
      play(tale, pushing(w, tale)); /* with fewer than three he has to mean it: it groans, and he goes on */
    else if (was < 0.3 && tale.press >= 0.3) cue(w, 'grind');
  }
  if (h.shell === 'floor') {
    h.u = clamp(h.u, -9.5, 9.5);
    const down = h.on === 'tread' && Math.abs(h.u) < 1.9 && (tale.air > 0.12 || tale.still > 0.3);
    tale.air = h.on ? 0 : tale.air + 1 / 120;
    if (down) play(tale, flung(w, tale, TREAD));
    return;
  } // he may walk over it: it takes him when he stands on it, or jumps on it
  const tag = thing(w, 'check-neck2');
  if (h.on === 'collarB' && w.check.y < 20) {
    w.check = { shell: tag.shell, u: tag.u, y: tag.y };
    bump(w, 'check', tag, 1, 'check-neck2');
  } // through is through, however far he flew past it
  if (h.shell === 'shelf' && h.on && h.u > 10.2 && once(tale, 'morning')) play(tale, morning(w));
}

// ------------------------------------------------------------------ waking
function* waking(w: World): Scene {
  const h = w.hero,
    up: Spot = { shell: 'shelf', u: 7, y: BOARDS[2] + 1.6 };
  h.y = 0;
  h.on = 'pan';
  h.onClay = 'wet';
  hold(w, 'asleep');
  shot(w, { ...up, u: 5 }, 7.5, { cut: true });
  cue(w, 'night', up);
  yield 0.1;
  shot(w, { ...up, u: 10.4 }, 7.2, { rate: 0.75 });
  yield 2.9; // the finished ones, in the moonlight: past each of them, to the black one
  outlines(w, taleOf(w));
  shot(w, { shell: 'floor', u: -0.5, y: -14.4 }, 5.8, { cut: true });
  cue(w, 'three-places');
  yield 0.1;
  shot(w, { shell: 'floor', u: 0.3, y: -14.4 }, 5.2, { rate: 0.6 });
  yield 1.5; // under it all: three places, nobody in them
  shot(w, { ...h, y: 1.4 }, 7, { cut: true });
  yield 0.9;
  shot(w, { ...h, y: 0.7 }, 3.2, { rate: 0.9 });
  yield 2.1; // and, far below, a chunk
  act(w, 'wake');
  cue(w, 'wake');
  yield 4.4;
  act(w, 'wonder');
  h.look = up;
  yield 0.9;
  shot(w, { shell: 'out', u: 0, y: 12 }, 26, { rate: 1.1 });
  cue(w, 'look-up');
  yield 2.6; // so far up
  shot(w, { ...h, y: 1.5 }, 7.2, { rate: 1.6 });
  yield 0.9;
  h.face = 1;
  h.look = thing(w, 'check-pan');
  act(w, 'peek');
  yield 0.35;
  yield* hop(w, h, { u: h.u + 0.4 / walkR(w.level.shells.out, 0), y: h.y }, 0.3, 0.3);
  yield 0.3;
  free(w);
  cue(w, 'begin'); // his first step wakes the first label
}
/** Something white, very still, a long way up. He goes on whenever he likes. */
function farOff(w: World, tale: Tale) {
  const h = w.hero,
    f = tale.finial;
  const s = w.level.shells.out,
    ring = (u: number) =>
      s.ledges.some(
        (l) => l.id.startsWith('shoulder') && within(s, l.path[0][0], l.path[l.path.length - 1][0], u) !== null,
      ),
    u = h.u + (ring(h.u + 0.5) ? 0.5 : -0.5);
  if (
    glimpse(w, tale, 'far-finial', 2.8, () => ({
      at: { shell: 'out', u: (h.u + u) / 2, y: (h.y + 16.2) / 2 + 0.2 },
      view: 16.2 - h.y + 2.4,
      look: { shell: 'out', u, y: 16 },
      rate: 2.2,
    }))
  ) {
    f.spot = { shell: 'out', u, y: 15.2, on: 'shoulder' };
    cue(w, 'finial-far', f.spot);
  }
}

// ------------------------------------------------------------------ the rim
const pushers = (w: World, tale: Tale): Friend[] => w.friends.map((id) => tale.friends.find((f) => f.who === id)!);
/** The camera goes along the pot from where it is to somewhere else, a little further back on the way: so one sees where that is. */
function* travel(w: World, to: Spot, view: number, dur: number): Scene {
  const a = { ...w.shot! },
    d = delta(w.level.shells[to.shell], to.u, a.u);
  yield {
    dur,
    cam: true,
    f: (k) => {
      const e = smooth(0, 1, k);
      w.shot = {
        shell: to.shell,
        u: a.u + d * e,
        y: mix(a.y, to.y, e),
        view: mix(a.view, view, e) + 2.4 * Math.sin(Math.PI * e),
        rate: 14,
      };
    },
  };
}
/** The pedal, with too few on it. Then down along the pot to each who is missing, where he sits and waits; then back up here, where there is nobody to tell. */
function* notYet(w: World, tale: Tale): Scene {
  hold(w, 'wonder');
  yield 0.6;
  const here = tale.friends.filter((f) => f.given),
    gone = tale.friends.filter((f) => !f.given),
    pedal = outlines(w, tale);
  const back = here.map((f) => ({ shell: f.shell, u: f.u, y: f.y }));
  here.forEach((f, k) => Object.assign(f, foot(k)));
  shot(w, { shell: 'floor', u: 0, y: -14 }, 6.4, { cut: true });
  cue(w, 'pedal-empty');
  yield 0.9;
  for (const f of here) {
    say(w, f.who, 'hm', f);
    bump(w, 'thump', f, 0.25, f.who);
    pedal.on = 0.12;
    yield 0.35;
    pedal.on = 0;
  }
  yield 1.2; // they push. It is not enough
  here.forEach((f, k) => Object.assign(f, back[k]));
  const h = w.hero,
    up = { shell: h.shell, u: h.u, y: h.y + 1.2 };
  shot(w, up, 5.4, { cut: true });
  act(w, 'peek');
  yield 0.45;
  cue(w, 'travel');
  for (const f of gone.sort((a, b) => b.y - a.y)) {
    const from = w.shot!,
      d = Math.hypot(delta(w.level.shells.out, f.u, from.u) * 5, f.y - from.y);
    yield* travel(w, { shell: f.shell, u: f.u, y: f.y + 0.8 }, 5.4, Math.min(1.4, 0.4 + d * 0.06));
    say(w, f.who, 'sigh', f);
    yield 0.7;
  }
  if (gone.length) yield* travel(w, up, 5, 1.3);
  act(w, 'sad');
  yield 0.9;
  act(w, 'wonder');
  yield 0.6;
  free(w);
}
/** One, two, three: thump. It is their weight, which is partly his, that turns the wheel. */
function* pushing(w: World, tale: Tale): Scene {
  const h = w.hero,
    who = pushers(w, tale);
  w.flags.finale = 1;
  outlines(w, tale, []);
  tale.tracks = [];
  hold(w, 'wonder'); // his clay comes home first
  for (const l of w.chunks)
    if (l.state !== 'given' && l.state !== 'taken') {
      l.state = 'given';
      l.on = 'home';
    }
  h.size = h.max;
  h.glaze = 0;
  yield 0.5;
  shot(w, { shell: 'floor', u: -0.6, y: -14 }, 6.6, { cut: true });
  cue(w, 'pedal');
  who.forEach((f, k) => {
    Object.assign(f, { shell: 'floor', u: foot(0).u - 1.95 - k * 0.95, y: -16, mode: 'leave', modeT: 0, busy: true });
  });
  yield 0.15;
  for (const [k, f] of who.entries()) {
    yield* hop(w, f, { u: foot(k).u - 1.2, y: -16 }, 0.34, 0.5);
    yield* hop(w, f, foot(k), 0.4, 1.2);
    f.mode = 'pedal';
    f.modeT = 0;
    bump(w, 'thump', f, 0.6 + 0.2 * k, f.who);
    outlines(w, tale, w.friends.slice(0, k + 1));
    thing(w, 'pedal').on = (k + 1) / 3;
    w.spin = 0.25 + (0.75 * (k + 1)) / who.length;
    yield 0.28;
  }
  cue(w, 'wheel');
  yield 0.8;
  shot(w, { ...h, y: h.y + 1.3 }, 6, { cut: true });
  act(w, 'effort');
  w.front = h.u;
  yield 0.5;
  free(w);
  w.front = h.u;
  tale.running = true;
  thing(w, 'check-rim').y = -60;
  soften(w);
  tale.finial.laps = 0;
  tale.finial.lastSide = 0;
}
/** From now on the rim itself can be pulled up. This game gets its own copy of the wall: the level belongs to every game. */
function soften(w: World) {
  const o = w.level.shells.out;
  w.level = {
    ...w.level,
    shells: {
      ...w.level.shells,
      out: { ...o, bands: [...o.bands, { id: 'lip', u0: 0, u1: TAU, y0: 24.8, y1: 45, grow: true }] },
    },
  };
}
/** The wheel turns by itself now. Stand still and it carries him to the edge of the picture, and there it waits for him: it is his weight it has to drag. */
function running(w: World, tale: Tale, dt: number) {
  const h = w.hero,
    s = w.level.shells.out,
    cap = CAP[Math.min(3, w.friends.length)];
  w.grow = Math.min(w.grow, cap);
  if (h.mode !== 'held' && h.y < 25 + w.groups.rim.dy - 2.5)
    Object.assign(h, {
      shell: 'out',
      u: w.front ?? h.u,
      y: 25.6 + w.groups.rim.dy,
      vx: 0,
      vy: 0,
      on: null,
      onClay: null,
      mode: 'air',
      modeT: 0,
    }); // the rim never leaves him behind
  if (w.front !== null && h.shell === 'out') {
    const ahead = delta(s, h.u, w.front) * walkR(s, h.y),
      v = (4.3 + 0.7 * (w.grow / cap) + clamp(ahead - 1.6, 0, 3) * 1.6) * smooth(-2.2, -0.8, ahead);
    w.front += (v * dt) / walkR(s, h.y);
    w.spin = damp(w.spin, clamp(v / 4.3, 0.15, 1), 5, dt);
  }
  thing(w, 'pedal').on = 0.75 + 0.25 * Math.sin(w.t * 6);
  rimLap(w, tale, dt);
}
/** The wheel stops. For the first time in her life she has to stand by herself. */
function* stopping(w: World, tale: Tale): Scene {
  const h = w.hero,
    f = tale.finial,
    s = w.level.shells.out,
    R = walkR(s, h.y);
  tale.running = false;
  tale.ending = true;
  f.done = true;
  w.grow = CAP[Math.min(3, w.friends.length)];
  hold(w, 'cheer');
  h.glaze = 0;
  h.on = 'rim';
  h.y = 25 + w.groups.rim.dy;
  for (const l of w.chunks)
    if (l.state !== 'given' && l.state !== 'taken') {
      l.state = 'given';
      l.on = 'home';
    }
  h.size = h.max;
  cue(w, 'wheel-stop');
  const fu = FINIAL_RIM,
    y = h.y,
    u0 = h.u,
    turn = (((fu - 2.6 / R - u0) % TAU) + TAU) % TAU,
    v0 = w.front ?? u0,
    f1 = u0 + turn + 1.3 / R,
    d = f1 - v0;
  f.spot = { shell: 'out', u: fu, y, on: 'rim' };
  yield* tween(1.6 + turn * 0.35, (k) => {
    h.u = u0 + turn * k;
    w.front = v0 + d * k;
    w.spin = 1 - k;
    h.y = 25 + w.groups.rim.dy;
  });
  w.front = null; // the last turn brings them face to face
  const t = f.t;
  h.face = 1;
  t.shell = 'out';
  t.u = fu;
  t.y = y;
  t.data.seen = true;
  t.data.near = 0;
  const both = { shell: 'out', u: fu - 1.2 / R, y: y + 1.1 };
  shot(w, both, 5, { rate: 2.4 });
  act(w, 'peek');
  yield 1.6;
  cue(w, 'wobble', t);
  say(w, 'finial', 'clink', t);
  act(w, 'wonder');
  yield {
    dur: 1.6,
    f: (k) => {
      t.data.wobble = 0.45 * k;
    },
  };
  yield 0.7;
  yield {
    dur: 0.8,
    f: (k) => {
      t.data.wobble = 0.45 + 0.55 * k;
      t.data.eyes = 0.5 * k;
    },
  };
  // his turn: one pinch, thrown to her feet. If he only stands and stares, he does it in the end all by himself
  const chunk = () =>
    w.chunks.find(
      (l) =>
        l.state !== 'given' && l.state !== 'home' && (far(w, l, t) < 1.5 || (l.state === 'stuck' && far(w, l, t) < 4)),
    );
  h.mode = 'ground';
  h.act = null;
  w.flags.ask = 1;
  yield { until: () => !!chunk(), max: 9 };
  w.flags.ask = 0;
  hold(w, 'gift');
  h.y = y;
  h.on = 'rim';
  face(w, { ...t });
  let l = chunk();
  if (!l) {
    l = { id: 9000, shell: 'out', u: h.u, y: h.y + 0.6, r: h.r, vx: 0, vy: 0, state: 'given', t: 0, on: 'finial' };
    w.chunks.push(l);
    h.size = Math.max(1, h.size - 1);
    bump(w, 'tear', h, 1);
  }
  l.state = 'given';
  l.on = 'finial';
  const g = l;
  yield* hop(w, g, { u: fu, y }, 0.45, 0.6);
  bump(w, 'stick', t, 0.6, 'finial');
  h.max = Math.max(1, h.max - 1);
  h.size = Math.min(h.size, h.max);
  cue(w, 'finial-held', t);
  yield {
    dur: 1.2,
    f: (k) => {
      t.data.wobble = (1 - k) * (1 - k);
      t.data.eyes = 0.5 + 0.5 * k;
      t.y = y - 0.02 + 0.1 * smooth(0, 1, k);
    },
  };
  yield 1.7;
  say(w, 'finial', 'oh', t);
  act(w, 'cheer');
  yield 1.5;
  // the shelf is right there
  const n = Math.min(3, w.friends.length),
    y1 = BOARDS[n - 1];
  w.flags.shelf = n;
  cue(w, 'shelf');
  act(w, 'effort');
  shot(w, { shell: 'shelf', u: 1.5, y: y1 + 2 }, 9, { rate: 1.4, cut: true });
  h.shell = 'shelf';
  h.u = -2.2;
  h.y = y1;
  h.on = null;
  h.face = 1;
  h.look = null;
  yield* hop(w, h, { u: 1.2, y: y1 }, 0.9, 1.5);
  h.on = `board${n}`;
  bump(w, 'land', h, 0.4, h.on);
  act(w, 'peek');
  yield 1.4;
  free(w);
  track(
    tale,
    (function* () {
      for (;;) {
        w.dawn = damp(w.dawn, 0.25 * smooth(1, 10, w.hero.u), 1, 1 / 120);
        yield 0;
        yield 1 / 120;
        if (w.flags.morning) return;
      }
    })(),
  );
}

// ------------------------------------------------------------------ the shelf
function* morning(w: World): Scene {
  const h = w.hero,
    y = h.y,
    t = thing(w, 'thumb'),
    n = w.flags.shelf || 3,
    mirror = thing(w, `mirror${n - 1}`),
    put = (u: number, on: number) => {
      t.shell = 'shelf';
      t.u = u;
      t.y = y;
      t.on = on;
    };
  w.flags.morning = 1;
  hold(w, 'wonder');
  face(w, { ...mirror, y: y + 0.8 });
  shot(w, { shell: 'shelf', u: 11.1, y: y + 0.95 }, 2.9, { rate: 1.8 });
  cue(w, 'mirror');
  yield 2.6; // very small, very green
  act(w, 'peek');
  shot(w, { shell: 'out', u: 0, y: 22 }, 46, { rate: 1.1 });
  cue(w, 'look-back');
  yield 3.2; // he made that
  shot(w, { shell: 'shelf', u: 9, y: y + 1.6 }, 6.4, { cut: true });
  act(w, null);
  const d0 = w.dawn;
  yield* tween(3, (k) => {
    w.dawn = mix(d0, 1, k);
  });
  cue(w, 'steps');
  act(w, 'peek');
  yield 1.2;
  h.face = -1;
  act(w, 'pretend');
  say(w, 'hero', 'gulp');
  yield 1.3; // an ornament. What else
  t.data.mode = 'pass';
  cue(w, 'thumb', { ...t, y: y + 3 });
  yield* tween(1.4, (k) => put(mix(1.5, 4.6, k), 0.46 * k));
  yield 0.8;
  yield* tween(1.0, (k) => put(mix(4.6, 7.8, k), 0.46));
  yield 0.95; // not the vase. Not the bowl
  yield* tween(1.1, (k) => put(mix(7.8, h.u, k), 0.46 - 0.05 * Math.sin(k * Math.PI)));
  t.data.mode = 'stop';
  shot(w, { shell: 'shelf', u: h.u + 0.1, y: y + 0.9 }, 3.1, { rate: 1.6 });
  yield 1.5;
  act(w, 'thumb');
  yield { dur: 0.7, f: (k) => put(h.u, 0.46 + 0.04 * k) };
  t.data.mode = 'down';
  shot(w, { shell: 'shelf', u: h.u, y: y + 0.66 }, 2.1, { rate: 1.1 });
  yield* tween(1.9, (k) => put(h.u, 0.5 + 0.5 * k));
  act(w, 'squished');
  bump(w, 'squash', h, 0.5);
  cue(w, 'squish');
  yield 0.15; // it fits
  t.data.mode = 'up';
  shot(w, { shell: 'shelf', u: h.u, y: y + 0.42 }, 1.6, { rate: 1.1 });
  yield* tween(1.5, (k) => put(h.u, 1 - k));
  yield 3.6;
  shot(w, { shell: 'shelf', u: h.u, y: y + 0.76 }, 2.85, { rate: 1.6 });
  yield 0.8;
  act(w, 'cheer');
  w.flags.end = 1;
  cue(w, 'end');
  yield { until: () => false }; // his eyes find the child and shine 4 s after the squash: nothing moves until that has been seen. He stays there, grinning
}
