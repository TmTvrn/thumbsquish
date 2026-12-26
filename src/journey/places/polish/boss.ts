/** The Polisher comes for them both. He cannot hurt it; but perfect things crack.
 *   Twice he brings the floor down under it: sets in the white while it stands over him, and comes down with all his weight.
 *   Then it needs no floor any more. It draws itself up at one end and comes over in one long stroke: soft, he is put away; set, it is the one that cracks. Twice; and the second time it draws all the white in the floor together in one place first, and he has to get there.
 *   Then it goes to finish the one with the eye, and he gives that all his clay, throw by throw, until it can move. Half warm it sneezes, and that blows the other one right back.
 * Whoever stirs in its light meanwhile is put back on the shelf, polished. That costs seconds and nothing else; what he has done to it stays. */
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { carries, drawnBy, glide, isOut, keepPolisher, light, polisherOf, says, sees, stirs, take, watchIt, type Polisher } from '../../salt/polisher'; // prettier-ignore
import { GAG, GULP, IDLE, SLEEP, beastOf, inBelly, isSet, keep, set } from '../../beast/rules';
import { mindOf } from '../../../rules/mind';
import { T } from '../../../rules/tuning';
import { lookOnce } from '../../salt/white';
import { PIT, PLATES, SHELF, STUCK } from './land';

export const ID = 'polish';
/** Rounds: the floor, twice; the stroke, twice; the clay. Then it is over (home.ts). */
export const FEED = 4,
  OVER = 5,
  FREE = 6;
export const roundOf = (w: World) => w.flags.po_round ?? 0;
/** What it is doing. */
export const HUNT = 0,
  FALL = 1,
  STAND = 2,
  GATHER = 3,
  STROKE = 4,
  REEL = 5,
  WIPE = 6;
export const phaseOf = (w: World) => w.flags.po_ph ?? HUNT;
const LO = 2,
  HI = 25,
  /** so far away it is at least when it draws itself up */ ROOM = 10,
  AWAY = { u: -2, y: SHELF },
  /** while he feeds the other one, it has no time for the shelf: not so far, and not past it again */ ASIDE = {
    u: 9.4,
    y: 0,
  };
/** By round: how fast it comes to what stirred, and how long it cares. */
export const HUNTS = [
  { speed: 2.6, dwell: 3 },
  { speed: 3.6, dwell: 2.2 },
];
/** By round: how long it draws itself up, and how fast it comes. */
export const STROKES = [
  { gather: 2, speed: 8.5 },
  // long enough to see where the white has gone, to run there, and to grow hard
  { gather: 3, speed: 10.5 },
];
export const strokeOf = (w: World) => STROKES[clamp(roundOf(w) - 2, 0, 1)];
/** Half its light, by what it is at. */
export const halfOf = (w: World) => (roundOf(w) < FEED ? 2.5 : 2.1);
const SECONDS = { fall: 3.2, reel: 2.6, bumped: 1.3, wipe: 2.4 };
/** Clay he has given: how much, and how much it wants. All of it but himself. */
export const givenOf = (w: World) => inBelly(w, ID).reduce((n, l) => n + (l.n ?? 1), 0);
export const wants = (w: World) =>
  Math.max(1, w.hero.size + w.chunks.reduce((n, l) => n + (l.shell === ID ? (l.n ?? 1) : 0), 0) - 1);

const next = (w: World, ph: number) => {
  w.flags.po_ph = ph;
  w.flags.po_t = 0;
};
/** Down on the floor, where it can get at him; not on the shelf, and not in the hollow under it. */
const isDown = (w: World) => w.hero.u > 0.2 && w.hero.u < STUCK && w.hero.y < SHELF + 0.4 && w.hero.y > PIT + 0.5;
/** One more crack in it. */
function crack(w: World, p: Polisher) {
  w.flags.po_round = roundOf(w) + 1;
  w.flags.po_hit = w.t;
  w.flags.thump = (w.flags.thump ?? 0) + 1;
  says(w, ID, p, 'crack');
}
/** The white in the three plates. Before the last stroke it sinks away, and comes up in one of them alone. */
function whites(w: World) {
  const f = w.flags,
    ph = phaseOf(w),
    isLast = roundOf(w) === FEED - 1,
    only = isLast && (ph === GATHER || ph === STROKE) ? f.po_only : -1;
  PLATES.forEach((_, k) => {
    const t = w.things.find((t) => t.def.id === `po_white${k}`);
    if (!t) return;
    const on = !isLast ? 1 : k !== only ? 0 : ph === STROKE ? 1 : clamp(f.po_t / 0.6, 0, 1);
    t.on = on;
    t.data.y1 = 1.25 * on;
    t.data.power = on > 0.04 ? (isLast ? 1.3 : 1) : 0;
  });
}
/** Where it comes up: never where he stands, and never where the other one does. */
function onlyOne(w: World, p: Polisher) {
  const far = (k: number, u: number) => Math.abs((PLATES[k][0] + PLATES[k][1]) / 2 - u),
    here = [0, 1, 2].sort((a, b) => far(a, w.hero.u) - far(b, w.hero.u))[0];
  return here === 1 ? (p.u > 13 ? 0 : 2) : 1;
}
/** After what stirs, evenly; and to and fro. */
function hunt(w: World, p: Polisher, dt: number) {
  const h = w.hero,
    q = HUNTS[Math.min(1, roundOf(w))];
  light(w, ID, p, true, dt);
  drawnBy(w, ID, p, LO, HI, 3.6);
  if (isDown(w) && stirs(w)) {
    p.fu = clamp(h.u, LO, HI);
    p.dwell = q.dwell;
  }
  p.dwell = Math.max(0, p.dwell - dt);
  if (p.dwell > 0) glide(p, p.fu, q.speed, dt);
  else if (p.lit >= 1 && glide(p, p.dir > 0 ? HI : LO, 2.2, dt)) p.dir = -p.dir;
  // the floor goes, and it with it
  for (const e of w.events) {
    const plate = e.type === 'shatter' ? PLATES[Number(/^po_plate(\d)$/.exec(e.id ?? '')?.[1] ?? -1)] : undefined;
    if (!plate || p.u < plate[0] - 0.9 || p.u > plate[1] + 0.9) continue;
    crack(w, p);
    says(w, ID, p, 'fall');
    return next(w, FALL);
  }
}
/** Before a stroke it goes to where it has room. */
function stand(w: World, p: Polisher, t: number, dt: number) {
  const h = w.hero;
  light(w, ID, p, false, dt);
  if (!isDown(w)) {
    glide(p, 14, 2.2, dt);
    w.flags.po_t = Math.min(t, 0.9);
    return;
  }
  if (t < 1) return;
  // the end that is further from him: time enough to see it coming
  if (!w.flags.po_from || Math.abs(w.flags.po_from - h.u) < ROOM)
    w.flags.po_from = Math.abs(HI - h.u) > Math.abs(LO - h.u) ? HI : LO;
  if (glide(p, w.flags.po_from, 7, dt)) {
    p.dir = h.u >= p.u ? 1 : -1;
    w.flags.po_from = 0;
    w.flags.po_only = onlyOne(w, p);
    says(w, ID, p, 'gather');
    next(w, GATHER);
  }
}
/** The last blow knocks a pinch off him. It flies over to the one with the eye, and look: that does it good. */
function spark(w: World) {
  const h = w.hero;
  if (h.size < 2) return;
  h.size--;
  const secs = 1,
    l = { id: mindOf(w).nextId++, shell: ID, u: h.u, y: h.y + 0.8, r: h.r, vx: (STUCK - 1.6 - h.u) / secs, vy: T.chunkG / 2 + 0.6, state: 'fly' as const, t: 0, on: null }; // prettier-ignore
  w.chunks.push(l);
  says(w, ID, h, 'spark', 0.7);
}
/** What is to be seen then. */
const SPARK = { u: 23, y: 4.4, view: 27, secs: 2.6 };
function stroke(w: World, p: Polisher, dt: number) {
  const h = w.hero,
    done = glide(p, p.dir > 0 ? HI : LO, strokeOf(w).speed, dt);
  // whoever is hard when it sets out stays so until it has come: he holds his breath
  if (h.set > 0 && (h.u - p.u) * p.dir > 0) h.set = Math.max(h.set, 0.3);
  if (h.shell === ID && isDown(w) && h.mode !== 'held' && h.mode !== 'lost' && Math.abs(p.u - h.u) < 1.3) {
    if (h.set > 0) {
      // hard on hard. He flies off along the floor, and it has a crack
      h.vx = p.dir * 8.5;
      h.set = Math.max(h.set, 0.9);
      says(w, ID, p, 'clang');
      crack(w, p);
      if (roundOf(w) === FEED) spark(w);
      return next(w, REEL);
    }
    take(w, ID, p, AWAY);
    return next(w, STAND);
  }
  if (done) next(w, STAND);
}
/** Over to the one with the eye, and what he has given it wiped off again. */
function tidy(w: World, p: Polisher, t: number, dt: number) {
  const f = w.flags,
    h = w.hero,
    ph = phaseOf(w);
  light(w, ID, p, true, dt);
  if (ph === WIPE) {
    if (t >= SECONDS.wipe / 2 && t - dt < SECONDS.wipe / 2)
      for (const l of inBelly(w, ID).slice(0, 2)) {
        delete f[`${ID}_b_in${l.id}`];
        Object.assign(l, { state: 'fly', u: STUCK - 2.6, y: 1.3 + 0.3 * Math.sin(l.id), vx: -2.2 - (l.id % 3), vy: 5, t: 0, on: null }); // prettier-ignore
      }
    if (t >= SECONDS.wipe) {
      f.po_back = 1;
      next(w, STAND);
    }
    return;
  }
  // a pinch that lies about is worth a stroke too
  for (const l of w.chunks)
    if (l.shell === ID && l.state === 'stuck' && l.t < 0.1 && l.u < STUCK - 3) {
      p.fu = clamp(l.u, 6, HI);
      p.dwell = 3.2;
    }
  // somebody as hard as itself is in its way
  if (h.set > 0 && isDown(w) && Math.abs(p.u - h.u) < 1.5 && Math.sign(h.u - p.u) === (f.po_back ? -1 : 1)) {
    says(w, ID, p, 'clang', 0.7);
    f.po_back = 1;
    p.dwell = 0;
    return next(w, REEL);
  }
  p.dwell = Math.max(0, p.dwell - dt);
  if (p.dwell > 0) return void glide(p, p.fu, 2.6, dt);
  if (f.po_back) {
    if (glide(p, 7, 2.8, dt)) f.po_back = 0;
  } else if (glide(p, STUCK - 2.8, 2, dt) && p.lit >= 1) {
    if (givenOf(w)) {
      says(w, ID, p, 'wipe');
      next(w, WIPE);
    } else f.po_back = 1;
  }
}
/** What flies at the one with the eye stays with it. */
function feed(w: World, p: Polisher) {
  const f = w.flags;
  for (const l of w.chunks) {
    if (l.shell !== ID || Math.abs(l.u - STUCK) > 2.7 || l.y > 5) continue;
    if (!(l.state === 'stuck' || (l.state === 'fly' && l.vx > 0))) continue;
    Object.assign(l, { state: 'taken', u: STUCK, y: -100, vx: 0, vy: 0, on: null });
    f[`${ID}_b_in${l.id}`] = 1;
    const b = beastOf(w, ID);
    keep(w, ID, { ...b, s: GULP, t: 0 });
    w.events.push({ type: 'polisher', id: 'warm', shell: ID, u: STUCK, y: 2, n: givenOf(w), power: 0.8 });
  }
  if (givenOf(w) >= wants(w)) f.po_round = OVER;
  else if (!f.po_sneeze && givenOf(w) * 2 >= wants(w) && wants(w) > 1) {
    // warm enough inside for the first thing it has done by itself in a very long time
    f.po_sneeze = w.t;
    f.po_back = 1;
    p.dwell = 0;
    p.dir = -1;
    w.flags.thump = (w.flags.thump ?? 0) + 1;
    says(w, ID, { u: STUCK - 2, y: 1 }, 'sneeze');
    keep(w, ID, { ...beastOf(w, ID), s: GAG, t: 0 });
    next(w, REEL);
  }
}
/** Half white. It follows him with its eye, and shuts it in the light. */
function stuck(w: World, p: Polisher, dt: number) {
  const b = beastOf(w, ID),
    isLit = p.lit > 0.5 && Math.abs(p.u - (STUCK - 2)) < halfOf(w) + 1.2,
    s = b.s === GAG && b.t < 1.1 ? GAG : isLit ? SLEEP : b.s === GULP && b.t < 0.9 ? GULP : IDLE;
  keep(w, ID, { ...b, u: STUCK, y: 0, dir: -1, s, t: s === b.s ? b.t + dt : 0 });
}
export function fight(w: World, dt: number) {
  const f = w.flags,
    h = w.hero,
    p = polisherOf(w, ID);
  if (!isOut(w, ID)) Object.assign(p, { u: 21, dir: -1 });
  if (!isSet(w, ID)) set(w, ID, STUCK, -1, IDLE);
  // its want is where throws are bent to
  const want = w.things.find((t) => t.def.id === 'po_want');
  if (want) want.y = roundOf(w) === FEED ? 1.2 : -90;
  stuck(w, p, dt);
  whites(w);
  w.company = p.u;
  if (carries(w, ID, p, dt)) {
    // once he is put aside it tidies the far corner first: that is when he gets past it
    if (roundOf(w) === FEED) {
      p.fu = LO;
      p.dwell = 4.4;
    }
    return keepPolisher(w, ID, p);
  }
  f.po_t = (f.po_t ?? 0) + dt;
  const ph = phaseOf(w),
    t = f.po_t;
  let ground = 0,
    leans = 0;
  switch (ph) {
    case HUNT:
      hunt(w, p, dt);
      break;
    case FALL:
      light(w, ID, p, false, dt);
      ground = t < SECONDS.fall - 0.9 ? PIT : 0;
      leans = t < SECONDS.fall - 0.9 ? 1 : 0;
      if (t >= SECONDS.fall) next(w, roundOf(w) < 2 ? HUNT : STAND);
      break;
    case STAND:
      if (roundOf(w) >= FEED) tidy(w, p, t, dt);
      else stand(w, p, t, dt);
      break;
    case GATHER:
      leans = 0.75; // back, away from him
      if (t >= strokeOf(w).gather) {
        says(w, ID, p, 'stroke');
        next(w, STROKE);
      }
      break;
    case STROKE:
      leans = -0.5;
      stroke(w, p, dt);
      break;
    case REEL: {
      const secs = roundOf(w) < FEED || t < 0 || f.po_hit + SECONDS.reel > w.t ? SECONDS.reel : SECONDS.bumped;
      light(w, ID, p, false, dt);
      leans = t < secs - 0.7 ? 1 : 0;
      if (w.t - (f.po_sneeze ?? -9) < 1.1) p.u = Math.max(LO, p.u - 13 * dt * (1.1 - w.t + f.po_sneeze));
      else if (t < 0.6) p.u = clamp(p.u - p.dir * 2.4 * dt, LO, STUCK - 2.8);
      if (t >= secs) next(w, STAND);
      break;
    }
    case WIPE:
      tidy(w, p, t, dt);
      break;
  }
  p.y += clamp(ground - p.y, -9 * dt, 1.6 * dt);
  p.tilt = damp(p.tilt, leans, ph === FALL || ph === REEL ? 5 : 4, dt);
  if (roundOf(w) === FEED) {
    feed(w, p);
    lookOnce(w, dt, 'po_spark', ID, w.t - (f.po_hit ?? -9) < 0.2, SPARK);
  }
  if ((ph === HUNT || roundOf(w) >= FEED) && !p.take && p.lit >= 1 && isDown(w))
    if (sees(w, ID, p, halfOf(w), dt)) take(w, ID, p, roundOf(w) < FEED ? AWAY : ASIDE);
  watchIt(w, ID, p);
  keepPolisher(w, ID, p);
}
