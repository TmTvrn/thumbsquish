/**
 * Thumbsquish, the actor. Reads the World and draws one pose for every beat (12 a second).
 * How it works: `aimFor()` decides the drawing he is heading for, from what he is doing and how long ago things happened. Springs carry him there, body
 * first, then stalks, fingers and tail, so everything soft arrives late. When something happens NOW (a jump, a landing) the body is simply put in its
 * key drawing on the next beat, and only the soft parts are left to catch up.
 * words: the vocabulary.  state: what he remembers.  looking, moving, carried, idle, teapot, story, hands, overlays: his parts.  springs: in between.
 */
import type { Ev, World } from '../../core/world';
import { isRound } from '../../rules/hero/fluff';
import { bulkOf, drawnOf } from '../../rules/tuning';
import { REF_YAW, clamp, lease, release, sstep } from '../body/skeleton.js';
import { M, base, fill, flat } from './performance.js';
import { eyeInfo, handInfo, hangAt, solve } from '../body/rig.js';
import { createFilm } from './film';
import { createHands } from './hands';
import { createIdle } from './idle';
import { createLooking } from './looking';
import { createMoving } from './moving';
import { createOverlays } from './overlays';
import { COUNT, createSprings } from './springs';
import { newAges, newHeld, newState, type Actor, type Ages } from './state';
import { createStory } from './story';
import { createTeapot } from './teapot';
import { MODEL, SIGNS, createWords, mix } from './words';

export { MODEL, SIGNS };

/** He can run no faster than this in units a second, or so: the full gallop. */
const FULL_GALLOP = 5.1;
/** What a big soft body leaves out of the drawing, because it does it itself. */
const BY_BULK = ['str', 'y', 'side', 'lean', 'belly', 'taper', 'roll', 'bow', 'slope'] as const;

/** Which event starts which clock. */
const CLOCKS: Partial<Record<string, keyof Ages>> = {
  jump: 'jump',
  spring: 'jump',
  bounce: 'jump',
  land: 'land',
  tear: 'tear',
  throw: 'throw',
  call: 'call',
  hurt: 'hurt',
  back: 'back',
  empty: 'empty',
  shut: 'shut',
  haul: 'haul',
  pour: 'pour',
  string: 'string',
  bump: 'bump',
};

function createDice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createActor() {
  const REST = flat(base(), new Float64Array(COUNT)) as Float64Array,
    /** The pose he is heading for, and the one that is drawn. */
    G = base(),
    P = base(),
    S = newState(),
    ago = newAges(),
    held = newHeld(),
    springs = createSprings(REST);
  const a: Actor = { G, S, ago, held, random: createDice(77), ...createWords(G), show: createFilm(G) };
  const looking = createLooking(a),
    teapot = createTeapot(a),
    { idle } = createIdle(a, looking, teapot),
    { act } = createStory(a, looking.look, idle, teapot),
    { run, shuffle, airborne, slam, cling, pull, hurting } = createMoving(a, looking.look),
    { hands } = createHands(a),
    { overlays } = createOverlays(a, looking, springs, P);

  /** Everything that happens is heard at once and drawn on the next beat. */
  function hear(w: World, events: Ev[]) {
    const h = w.hero;
    if (h.on === null || S.airFor > 0) S.highest = Math.max(S.highest, h.y);
    else S.highest = h.y;
    for (const e of events) {
      const clock = CLOCKS[e.type];
      if (clock) ago[clock] = 0;
      switch (e.type) {
        case 'jump':
          S.isSprung = false;
          break;
        case 'spring':
        case 'bounce':
          S.isSprung = true;
          break;
        case 'land':
          landed(w, S.highest - h.y);
          S.highest = h.y;
          break;
        case 'haul':
          S.edgeY = h.y + 0.6 * (e.power ?? 0.5);
          break;
        case 'flattened':
          splat(true);
          S.highest = h.y;
          break;
        case 'peel':
          if (S.splat !== null) S.splat = Math.max(S.splat, 1.0);
          break;
        case 'absorb': {
          const last = S.gulps.at(-1);
          S.gulps.push({ u: last ? Math.min(0, last.u - 0.26) : 0 });
          break;
        }
        case 'string':
        case 'door':
        case 'back':
          S.highest = -1e9;
          break;
        case 'gear':
          // only what he brought about himself: at the feet the bladder snaps at every step of the march, and in the cave it is the eye that snaps
          if ((e.id === 'snap' && e.shell !== 'cave' && (e.shell !== 'feet' || w.flags.toss)) || e.id === 'knock')
            ago.sly = 0;
          break;
        case 'beast':
          if (e.id === 'slam' || e.id === 'hit' || e.id === 'down') ago.sly = 0;
          break;
      }
    }
  }
  function landed(w: World, fell: number) {
    S.impact = fell < 0.5 ? 0.25 : fell < 5 ? clamp(0.3 + fell * 0.13, 0, 0.78) : 1;
    if ((fell >= 5 && !isRound(w)) || S.fallFor > 1.15) {
      splat(false);
      eyeInfo.forEach((eye, i) => {
        // his eyes are still up there
        hangAt[i][0] = eye.tip[0] * 0.8;
        hangAt[i][1] = Math.max(4.2, eye.tip[1] * 0.92);
        hangAt[i][2] = eye.tip[2];
      });
    }
    S.stride = Math.floor(S.stride) + 1.25;
  }
  function splat(underLedge: boolean) {
    S.impact = 1;
    S.splat = 0;
    S.underLedge = underLedge;
  }

  /** How long he has been in this mode and in this act. */
  function countModes({ hero: h }: World, dt: number) {
    S.modeFor = h.mode === S.mode ? S.modeFor + dt : 0;
    S.mode = h.mode;
    S.actFor = h.act === S.act ? S.actFor + dt : 0;
    S.act = h.act;
  }
  /** How long he has been in the air, falling, flat; and whether he has just turned, set off or stopped. */
  function countMoves(w: World, dt: number) {
    const h = w.hero;
    if (h.on === null) {
      S.airFor += dt;
      S.fallFor = h.vy < -1 && !isRound(w) ? S.fallFor + dt : 0; // (in a coat of wool he floats: nothing to scream about)
    } else S.airFor = S.fallFor = 0;
    if (h.on && h.mode === 'ground') {
      if (h.face !== S.face && Math.abs(S.lastVx) > 2.4) ago.turn = 0;
      else if (Math.abs(S.lastVx) < 0.6 && Math.abs(h.vx) > 1.4) ago.go = 0;
      else if (Math.abs(S.fastVx) > 3 && Math.abs(h.vx) < (S.bulk > 0.25 && ago.turn > 0.4 ? 2.8 : 1)) {
        // (a big one starts to brake at once: he has further to get himself the right way up)
        ago.stop = 0;
        S.ranTo = Math.sign(S.fastVx);
      }
    }
    S.face = h.face;
    S.flatFor = h.mode === 'flat' || h.squash > 0.9 ? S.flatFor + dt : 0;
  }

  /** The drawing he is heading for, into G. `k`: his scale. */
  function aimFor(w: World, dt: number, k: number) {
    const h = w.hero,
      isStill = h.mode === 'ground' && Math.abs(h.vx) < 0.6;
    fill(G, REST);
    G.eyeK = k ** -0.86;
    G.yaw = 0;
    G.lean = 0;
    G.side = 0;
    a.mouth(M.fret);
    a.eyes({ up: 82, lo: 82 });
    if (!isStill || h.aim || ago.land < 0.5) {
      S.idleFor = 0;
      S.fid = null;
      S.nextFid = 1.5;
    }
    if (h.mode === 'held') {
      if (h.act === 'caught')
        hurting(w); // somebody has him, and he does not like it
      else if (h.act) act(h.act, S.actFor, w, dt, k);
      else idle(w, dt, k);
    } else if (h.mode === 'hurt') hurting(w);
    else if (h.mode === 'slam') slam(w);
    else if (h.mode === 'cling') cling(w, dt, k);
    else if (h.mode === 'pull') pull(w, dt);
    else if (h.mode === 'flat' || (h.on && h.squash > 0.5)) shuffle(w, dt, k);
    else if (h.on === null || h.mode === 'lost') airborne(w, dt, k);
    else if (!isStill) run(w, dt, k, Math.abs(h.vx) / FULL_GALLOP);
    else idle(w, dt, k);
    if (h.size <= 3 && isStill && h.on && h.mode === 'ground' && !h.aim) nearlyGone(h.size);
    if (!['held', 'hurt', 'lost', 'door'].includes(h.mode)) hands(w);
    overlays(w, dt, k);
    // bigger eyes on a smaller him need elbow room
    G.stalk[0].fz -= (G.eyeK - 1) * 0.55;
    G.stalk[2].fz += (G.eyeK - 1) * 0.42;
    G.stalk[1].len += (G.eyeK - 1) * 0.4;
    G.yaw += -REF_YAW;
  }

  /** Three pinches or fewer: big, sad, quivering puppy eyes (T2e). Eyes droop in staggered beats. */
  function nearlyGone(size: number) {
    const t = S.clock,
      u = S.idleFor,
      how = (4 - clamp(size, 1, 3)) / 3, // 1/3 at 3 pinches, 2/3 at 2, 1 at 1
      quiver = Math.sin(t * 17);
    S.eyesWide = true;
    G.sy = mix(G.sy, 0.78, 0.55 * how);
    G.lean += 0.14 * how;
    G.taper = mix(G.taper, -0.2, 0.5 * how);
    for (let i = 0; i < 3; i++) {
      const on = sstep([0, 0.16, 0.08][i], [0.16, 0.34, 0.24][i], u) * how,
        e = G.eye[i],
        q = G.stalk[i];
      e.ball = mix(e.ball, i === 1 ? 1.24 : 1.44, on);
      e.pupil = mix(e.pupil, 0.74 + 0.05 * quiver, on);
      e.up = mix(e.up, i === 1 ? 54 : 42, on);
      e.lo = mix(e.lo, 84, on);
      e.tilt = mix(e.tilt, 1.15 * (i === 1 ? 0.5 : i === 0 ? 1 : -1), on);
      q.fx = mix(q.fx, 0.32, on);
      q.fz = mix(q.fz, [-0.42, 0, 0.42][i], on);
      q.len = mix(q.len, i === 1 ? 0.92 : 0.86, on);
    }
    a.gaze(0, 0.14, 0.22);
    a.gaze(1, 0, 0.28);
    a.gaze(2, -0.14, 0.22);
    a.mouth(M.puppy, 0.45 + 0.55 * how);
    G.tailUp = mix(G.tailUp, -0.45, how);
    G.curl = mix(G.curl, 0.65, how);
    a.shake(t, 0.32 + 0.35 * how);
  }

  function moveSprings(w: World, dt: number, k: number) {
    const h = w.hero,
      glaze = clamp(h.glaze, 0, 1);
    flat(G, springs.goal);
    if (glaze > 0.02 && h.mode !== 'held') springs.stiffen(sstep(0.45, 1, glaze) * 0.9); // turning to china: he cannot bend
    springs.turnShortWay();
    springs.takeHold(handInfo);
    springs.shakeSoftParts((h.vx - S.lastVx) / (MODEL * k), clamp((h.vy - S.lastVy) / (MODEL * k), -70, 70));
    springs.move(dt, k ** -0.55 * (1 - 0.5 * glaze), S.snap, S.isNew);
    S.isNew = false;
    S.fastVx = Math.abs(h.vx) > 3 ? h.vx : Math.abs(S.lastVx) > 3 ? S.lastVx : 0;
  }

  /** From the picture's directions to his own body's, into P. */
  function turnToBody(turn: number, slope: number, glaze: number) {
    fill(P, springs.place);
    P.sy = clamp(P.sy, 0.24, 2.1);
    P.y = Math.max(0, P.y);
    P.yaw += turn;
    P.belly = clamp(P.belly, -0.2, 0.5);
    const c = Math.cos(P.yaw),
      s = Math.sin(P.yaw),
      { side, lean } = P;
    P.lean = side * s + lean * c;
    P.side = side * c - lean * s;
    P.slope = slope;
    const face = P.yaw + REF_YAW + P.twist * 0.8;
    for (let i = 0; i < 3; i++) {
      const stalk = P.stalk[i],
        e = P.eye[i],
        sideways = clamp(stalk.fz, -1.35, 1.35),
        forwards = clamp(stalk.fx, -1.2, 1.2),
        yaw = clamp(e.yaw, -1.1, 1.1),
        cup = yaw * 0.5 + 0.1 - 0.1 * i;
      stalk.fx = sideways * s + forwards * c;
      stalk.fz = sideways * c - forwards * s;
      stalk.len = clamp(stalk.len, 0.02, 4.6);
      e.cy = clamp(cup - face * 0.92, -1.35, 1.35);
      e.yaw = clamp(yaw - face - e.cy, -0.95, 0.95);
      e.cp = 0.45 * e.pitch + 0.55 * forwards + 0.3 * lean;
      e.pitch = clamp(e.pitch * 0.62, -0.62, 0.62);
      e.cr = 0.5 * sideways + 0.4 * side;
      e.ball = clamp(e.ball, 0.9, 2.1);
      e.s = clamp(e.s, 0.55, 1.6);
      e.size = clamp(e.size, 0.05, 1.25);
    }
    if (glaze > 0.55) P.eye[1].pupil = mix(P.eye[1].pupil, -0.45, glaze); // the last of him
  }
  /** A big soft body does its own squashing, leaning and hopping: what the pose asks for goes to it (S.press), and only a trace of it stays in the drawing. */
  function leaveToBulk(w: World) {
    const h = w.hero;
    S.press = P.sy;
    S.stretch = 1;
    S.tip = 0;
    if (!S.bulk) return;
    if (h.on === null && h.mode === 'air') {
      // in the air the beanbag has nothing to squash against: long on the way up (point down), round at the top, long again falling (point up)
      S.press = Math.max(P.sy, 1);
      S.stretch = clamp(1 + Math.max(0, P.sy - 1) * (h.vy < 0 ? 1.9 : 1.15), 1, 1.55);
      S.tip = h.vy > 0 ? 0.34 * clamp(h.vy / 8, 0, 1) : -0.34 * clamp(-h.vy / 8, 0, 1);
    }
    // off the ground in one long drawing; and down again he gives, and comes back up once, too far
    if (h.on === null && ago.jump < 0.17) S.stretch = Math.max(S.stretch, S.isSprung ? 1.6 : 1.38);
    if (h.on && h.mode === 'ground' && ago.land > 0.12 && ago.land < 0.4)
      S.stretch = 1 + 0.34 * S.impact * Math.sin(((ago.land - 0.12) / 0.28) * Math.PI);
    if (h.mode === 'slam') S.stretch = 1.3;
    const left = 1 - 0.88 * clamp(S.bulk * 5, 0, 1);
    P.sy = 1 + (P.sy - 1) * left;
    for (const name of BY_BULK) P[name] *= name === 'side' || name === 'lean' ? 0.3 + 0.7 * left : left;
  }

  /** One drawing. `turn`: how far he is turned with the wall; `slope`: of the ground under him, as it is drawn. */
  function beat(w: World, dt: number, turn: number, slope: number) {
    const h = w.hero,
      k = drawnOf(h.size);
    lease();
    S.bulk = bulkOf(h.size);
    S.clock += dt;
    S.dt = dt;
    S.snap = false;
    SIGNS.tug = SIGNS.pour = false;
    countModes(w, dt);
    countMoves(w, dt);
    aimFor(w, dt, k);
    moveSprings(w, dt, k);
    S.lastVx = h.vx;
    S.lastVy = h.vy;
    for (const name in ago) ago[name as keyof Ages] += dt;
    turnToBody(turn, slope, clamp(h.glaze, 0, 1));
    leaveToBulk(w);
    solve(P);
    if (held.on) {
      const hand = handInfo[S.hand];
      for (let i = 0; i < 3; i++) held.p[i] = hand.p[i] + hand.n[i] * 0.34 + hand.d[i] * 0.1;
      held.root = hand.root;
    }
    release();
    return P;
  }
  /** Nobody can see him: only the clocks run. */
  function unseen(w: World, dt: number) {
    const h = w.hero;
    S.clock += dt;
    countModes(w, dt);
    for (const name in ago) ago[name as keyof Ages] += dt;
    S.lastVx = h.vx;
    S.lastVy = h.vy;
    S.face = h.face;
    S.splat = null;
    S.shear = 0;
    S.stretch = 1;
    S.tip = 0;
    S.gulps.length = 0;
    S.isNew = true;
  }
  return { unseen, beat, hear, P, S, held };
}
