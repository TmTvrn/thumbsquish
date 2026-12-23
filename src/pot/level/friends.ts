/**
 * The three offcuts. Each is a small situation that asks for a different power, and each has a joke to tell afterwards.
 *   CRUST   sits where nothing holds. Be small to reach him. Mended, he stands up with great dignity; the shelf gives way. THUMP: he has fixed the stairs.
 *   CUTOUT  hides whenever he is run at. Lie down flat, as he is, and he comes to you. Mended, he folds himself into a dart and brings the brush round.
 *   SLICE   sits on the light side of the scales. Leave clay on the heavy side. Mended, the clay goes home, and up they go.
 */
import type { Ledge } from '../../core/level';
import type { World } from '../../core/world';
import { clamp } from '../../core/math';
import { act, bump, cue, drop, face, far, free, hold, hop, hops, say, shot, tween, type Scene } from './play';
import { glimpse, once, play, thing, track, type Friend, type Tale } from './tale';
import { fits } from './pedal';
import { DRY, HANDLE, SLIP, kit } from './kit';
import { delta, ledgeY, walkR } from '../../core/geometry';

const mode = (f: Friend, m: string) => {
  if (f.mode !== m) {
    f.mode = m;
    f.modeT = 0;
  }
};
const hides = (w: World) => {
  const o = kit(w.level.shells.out);
  return [o.at(HANDLE, -0.7, 9.4), o.at(HANDLE, 2.5, 12.4), o.at(HANDLE, 0.9, 5.2)];
};

export function friends(w: World, tale: Tale, dt: number) {
  const h = w.hero,
    plate = thing(w, 'plate2');
  for (const f of tale.friends) {
    f.modeT += dt;
    const d = far(w, h, f);
    if (!f.given && f.t.def.group) {
      f.u = f.t.u;
      f.y = f.t.y;
    } // riding the scales
    if (
      !f.given &&
      d < 7.5 &&
      h.on &&
      h.onClay !== 'dry' &&
      h.onClay !== 'glazed' &&
      glimpse(w, tale, `saw-${f.who}`, 1.4, () => ({ ...both(w, f), look: { ...f } }))
    )
      say(w, f.who, 'oh', f); // somebody is there
    if (!f.given && f.t.on >= 1) {
      f.given = true;
      f.busy = true;
      tale.tracks = tale.tracks.filter((p) => !p.done);
      play(tale, { crust, cutout, slice }[f.who as 'crust'](w, tale, f));
    } else if (!f.given && !f.busy) {
      if (f.who === 'cutout') shy(w, tale, f, d, dt);
      if (asks(w, tale, f)) {
        /* that is all he does now */
      } else if (f.who !== 'cutout' && (f.mode !== 'glad' || f.modeT > 0.9))
        mode(f, d < 5 || (tale.load > 0 && f.who === 'slice') ? 'see' : 'need');
      if (f.who === 'crust')
        for (const e of w.events)
          if (e.type === 'crumble' && f.modeT > 0.5 && far(w, e, f) < 7) say(w, 'crust', 'sigh', f);
      if (f.who === 'slice') {
        // every pinch on the plate is news to him
        const n = Number(plate.data.load ?? plate.data.weight ?? 0);
        if (n !== tale.load) {
          const more = n > tale.load;
          tale.load = n;
          if (f.doubt <= 0) {
            f.doubt = 0.6;
            say(w, 'slice', more ? 'oh' : 'hm', f);
          }
          if (f.mode !== 'ask') mode(f, more ? 'glad' : 'need');
        }
        if (tale.load > 0 && h.on === 's5')
          glimpse(w, tale, 'plate2', 1.6, () => ({
            at: { shell: 'out', u: SLIP + 0.1, y: 10.9 },
            view: 8.6,
            look: { ...f },
          })); // what it did, over there
      }
      if (f.who === 'slice' && Math.abs(w.groups.scale.vy) > 1.2 && f.doubt <= 0) {
        f.doubt = 1.5;
        say(w, 'slice', w.groups.scale.vy > 0 ? 'whee' : 'oh', f);
      }
    }
    f.doubt = Math.max(0, f.doubt - dt);
    Object.assign(f.t, { shell: f.shell, u: f.u, y: f.y, t: f.modeT });
    f.t.data.mode = f.mode;
    f.t.data.shy = f.who === 'cutout' && !f.given ? 1 - f.trust : 0;
  }
}

/** The picture that has both of them in it, on a wide screen and on a tall one. */
const both = (w: World, f: Friend, close = 6.6) => {
  const h = w.hero,
    s = w.level.shells[f.shell],
    du = delta(s, f.u, h.u),
    dy = f.y - h.y;
  return {
    at: { shell: f.shell, u: h.u + du / 2, y: h.y + dy / 2 + 0.75 },
    view: Math.max(close, Math.abs(dy) + 2.9, Math.abs(du) * walkR(s, f.y) * 1.25 + 1.4),
  };
};

/**
 * He is near, so they ask: `ask`, from the beginning each time he comes. thing.t: 0..0.9 the hollow, ..1.9 him, ..3.4 both hands open, and then they go on holding them open.
 * He leaves without having understood: `miss`, 1.3 s. True while either lasts. Cutout asks only once he trusts him.
 */
function asks(w: World, tale: Tale, f: Friend): boolean {
  const h = w.hero,
    s = w.level.shells[f.shell],
    same = h.shell === f.shell,
    dx = same ? Math.abs(delta(s, h.u, f.u)) * walkR(s, f.y) : 99,
    dy = h.y - f.y;
  if (f.mode === 'ask') {
    if (Math.hypot(dx, dy) > AWAY) {
      mode(f, 'miss');
      say(w, f.who, 'oh', f);
      cue(w, `miss-${f.who}`, f);
    }
  } else if (
    h.on &&
    dx < 3.2 &&
    (Math.abs(dy) < 1.6 || (f.who === 'slice' && dy > 0 && dy < 2.2)) /* the ledge over the swing */ &&
    (f.who !== 'cutout' || f.trust >= 1)
  ) {
    mode(f, 'ask');
    say(w, f.who, 'ask', f);
  } else if (f.mode === 'miss' && f.modeT > 1.3) f.mode = 'see'; // and on with whatever he does when nobody helps
  if (
    f.mode === 'ask' &&
    f.modeT > 0.2 &&
    h.on &&
    h.onClay !== 'dry' &&
    !tale.scene &&
    !tale.running &&
    h.mode !== 'held' &&
    h.mode !== 'lost' &&
    h.mode !== 'door' &&
    once(tale, 'asked')
  )
    play(tale, asking(w, tale, f), true);
  return f.mode === 'ask' || f.mode === 'miss';
}
const AWAY = 4;
/** The very first time, whoever it is: he is shown what they want, and from whom. `asked` runs with thing.t: his eyes on the hollow, on the finger, on his own belly. Me? */
function* asking(w: World, tale: Tale, f: Friend): Scene {
  hold(w, 'asked');
  face(w, f);
  f.mode = 'ask';
  f.modeT = 0;
  w.hero.look = f;
  cue(w, 'ask', f);
  shot(w, both(w, f, 3.5).at, both(w, f, 3.5).view, { rate: 5 });
  const go = (dur: number) => ({
    dur,
    f: () => {
      const b = both(w, f, 3.5);
      w.shot = { ...w.shot!, ...b.at, view: b.view };
    },
  }); // the swing may still be moving
  track(tale, room(w, f));
  yield go(1.9);
  say(w, 'hero', 'ask');
  yield go(1.5);
  free(w);
}

/** What he stands or lies on, as a ledge: the top of a block is as good as one. */
function under(w: World): Ledge | undefined {
  const h = w.hero,
    s = w.level.shells[h.shell],
    b = s.blocks.find((x) => x.id === h.on);
  return b
    ? {
        id: b.id,
        path: [
          [b.u0, b.y1],
          [b.u1, b.y1],
        ],
        depth: b.depth,
        clay: b.clay,
        group: b.group,
      }
    : s.ledges.find((x) => x.id === h.on);
}
/** Beside him, on what he lies on: on the friend's own side if there is room. */
function beside(w: World, f: Friend): { u: number; y: number } {
  const h = w.hero,
    s = w.level.shells[h.shell],
    R = walkR(s, h.y),
    l = under(w),
    side = Math.sign(delta(s, f.u, h.u)) || 1;
  if (l)
    for (const gap of [1.5, 1.2, 0.9, 0.6])
      for (const k of [side, -side]) {
        const u = h.u + (k * gap) / R,
          y = ledgeY(s, l, u, -0.25 / R, h.y, l.group ? w.groups[l.group] : undefined);
        if (y !== null && Math.abs(y - h.y) < 0.8) return { u, y };
      }
  return { u: h.u + (side * (l ? 0.5 : 1.5)) / R, y: h.y };
}
/** Cutout before the gift. Upright and near: he is off round the handle. Flat and still: he comes, from wherever he hides, and shows you. */
function shy(w: World, tale: Tale, f: Friend, d: number, dt: number) {
  const h = w.hero,
    flat = h.squash > 0.8 && h.on !== null,
    chunk = w.chunks.some((l) => l.state === 'fly' && far(w, l, f) < 2.6),
    near = d < 3.6 && Math.abs(h.y - f.y) < 1.2;
  const called = d < 11 && Math.abs(h.vx) < 0.4 && tale.seen.has('saw-cutout') && (h.on === 'floor' || !!under(w)); // somebody as flat as he is: he has to see that
  if (f.trust >= 1) {
    if (f.mode !== 'ask' && f.mode !== 'miss') mode(f, 'see');
    if (d > 9) f.trust = f.calm = 0;
    return;
  }
  if (flat && (near || called)) {
    mode(f, 'see');
    f.calm += dt;
    f.near = 0;
    f.trust = clamp(f.calm / 1.3, 0, 0.99);
    if (f.calm > 1.1) {
      // he comes nearer, not sure yet... then the Potter snores, and he is with him in one jump
      const first = !f.scared;
      let to = beside(w, f);
      f.trust = 1;
      f.busy = f.scared = true;
      track(
        tale,
        (function* () {
          say(w, 'cutout', 'oh', f);
          yield 0.25;
          const again = () => {
            if (h.on && h.shell === f.shell && far(w, h, { shell: f.shell, ...to }) > 2.4) to = beside(w, f);
            return far(w, { shell: f.shell, ...to }, f);
          };
          if (first) {
            yield* hop(w, f, { u: f.u, y: f.y }, 0.22, 0.3);
            yield 0.35;
            cue(w, 'snore', f);
            w.flags.snore = 1;
            yield 0.4;
            say(w, 'cutout', 'eek', f);
          }
          const x = again();
          if (first || x > 2.4 || Math.abs(to.y - f.y) > 0.3) yield* hop(w, f, to, 0.3 + 0.035 * x, 0.9 + 0.06 * x);
          else yield* hops(w, f, to.u, 0.5, 0.22);
          bump(w, 'land', f, 0.2, 'cutout');
          w.flags.snore = 0;
          f.busy = false;
        })(),
      );
    }
    return;
  }
  f.calm = Math.max(0, f.calm - dt * 0.7);
  mode(f, d < 6 ? 'see' : 'need');
  f.near = d < 2.4 && Math.abs(h.y - f.y) < 1.6 ? f.near + dt : 0; // a moment's grace: time to lie down
  if (f.near > 0.85 || chunk) {
    flee(w, tale, f, chunk ? 0.02 : 0.18);
  }
}
/** To the hiding place furthest from him. He is never quick enough, and always looks back once. */
function flee(w: World, tale: Tale, f: Friend, wait: number) {
  const to = hides(w)
    .map((p, k) => ({ p, k, d: far(w, p, w.hero) }))
    .filter((x) => x.k !== f.spot)
    .sort((a, b) => b.d - a.d)[0];
  f.spot = to.k;
  f.busy = true;
  f.near = f.calm = f.trust = 0;
  track(
    tale,
    (function* () {
      say(w, 'cutout', 'eek', f);
      yield wait;
      yield* hop(w, f, to.p, 0.55, 1.4);
      bump(w, 'land', f, 0.2, 'cutout');
      f.busy = false;
    })(),
  );
}

/** Room between them, so that we see both faces. */
function* room(w: World, f: Friend): Scene {
  const h = w.hero,
    s = w.level.shells[f.shell],
    R = walkR(s, f.y),
    l = s.ledges.find((x) => x.id === h.on),
    d = delta(s, h.u, f.u) * R,
    du = l && l.group ? w.groups[l.group].du : 0;
  if (l && Math.abs(d) < 1.45) {
    const u0 = h.u,
      side = Math.sign(d) || 1,
      to = f.u + (side * 1.45) / R,
      a = l.path[0][0] + du + 0.3 / R,
      b = l.path[l.path.length - 1][0] + du - 0.3 / R,
      u1 = u0 + delta(s, clamp(a + delta(s, to, a), a, b), u0);
    yield {
      dur: 0.4,
      f: (k: number) => {
        h.u = u0 + (u1 - u0) * k;
      },
    };
  } else yield 0.4;
}
/** The part all three share: the pinch goes in, and it takes its time. */
function* gift(w: World, tale: Tale, f: Friend): Scene {
  hold(w, 'gift');
  once(tale, 'asked');
  face(w, f);
  mode(f, 'gift');
  const mid = { shell: f.shell, u: f.u - delta(w.level.shells[f.shell], f.u, w.hero.u) * 0.4, y: f.y + 0.9 };
  shot(w, mid, 4.2, { rate: 2.6 });
  cue(w, `gift-${f.who}`, f);
  yield* room(w, f);
  yield 2.5;
  mode(f, 'glad');
  say(w, f.who, 'glad', f);
  yield 1.1;
}
function* crust(w: World, tale: Tale, f: Friend): Scene {
  yield* gift(w, tale, f);
  act(w, 'cheer');
  yield 0.7;
  shot(w, { ...f, y: f.y + 0.6 }, 4.6);
  mode(f, 'leave');
  yield* hop(w, f, { u: f.u + 0.12, y: f.y }, 0.4, 0.12);
  yield 0.75; // one dignified step. Nothing. Then:
  bump(w, 'crumble', f, 1, 'b3');
  say(w, 'crust', 'oh', f);
  shot(w, { shell: f.shell, u: f.u, y: 1.6 }, 6.4, { rate: 3.4 });
  act(w, 'wonder');
  yield* drop(f, 0);
  bump(w, 'slam', f, 1, 'crust');
  w.flags.crust = 1;
  cue(w, 'crust-thump', f);
  yield 0.35;
  shot(w, { shell: f.shell, u: DRY + 0.55, y: 2.6 }, 7);
  yield 1.2;
  say(w, 'crust', 'hm', f);
  yield 0.6; // the stairs are up. He has not noticed
  yield* fits(w, tale, f);
}
function* cutout(w: World, tale: Tale, f: Friend): Scene {
  const o = kit(w.level.shells.out);
  yield* gift(w, tale, f);
  act(w, 'cheer');
  say(w, 'cutout', 'fold', f);
  mode(f, 'leave');
  yield 0.9;
  const brush = o.at(HANDLE, 5.4, 13.9);
  shot(w, { ...brush, u: HANDLE + 0.55, y: 12.4 }, 7.4, { rate: 1.8 });
  yield* hop(w, f, brush, 1.5, 1.5);
  w.flags.cutout = 1;
  cue(w, 'cutout-brush', f);
  const u0 = f.u;
  yield* tween(1.1, (k) => {
    f.u = u0 - 0.4 * k;
  });
  yield 0.5; // he pushes the brush round to where it is a step
  yield* hop(w, f, { u: f.u + 0.9, y: 9.5 }, 0.6, 1.2);
  yield* fits(w, tale, f); // and sails off round the pot, down
}
function* slice(w: World, tale: Tale, f: Friend): Scene {
  yield* gift(w, tale, f);
  act(w, 'cheer');
  yield 0.8;
  say(w, 'slice', 'oh', f); // the clay on the plate has had enough of waiting
  for (const l of w.chunks)
    if (l.state === 'stuck') {
      l.state = 'home';
      l.t = 0;
      l.on = null;
    }
  w.flags.free = 1;
  const riding = w.hero.on === 'scale',
    u0 = f.u;
  shot(w, { shell: 'out', u: f.u, y: 12.4 }, 9, { rate: 3 });
  f.busy = true;
  yield {
    dur: 0.5,
    f: () => {
      f.y = f.t.def.y + w.groups.scale.dy;
    },
  };
  if (riding) act(w, 'wonder');
  say(w, 'slice', 'whee', f);
  mode(f, 'leave');
  yield* hop(w, f, { u: u0 + 0.7, y: 12.6 }, 1.0, 2.6); // over the front of the pot in two halves...
  shot(w, { shell: 'out', u: HANDLE - 0.7, y: 3.4 }, 8, { rate: 2.6 });
  const u1 = f.u,
    y1 = f.y,
    end = kit(w.level.shells.out).U(HANDLE - 0.68, 0, 1);
  yield {
    dur: 1.3,
    f: (k: number) => {
      f.u = u1 + (end - u1) * k;
      f.y = y1 + (0.28 - y1) * k * k;
    },
  };
  w.flags.slice = 1;
  bump(w, 'slam', f, 0.7, 'slice');
  cue(w, 'slice-hoist', f);
  yield 1.2; // ...and down onto the ruler, which goes up and down ever after
  yield* fits(w, tale, f);
}
