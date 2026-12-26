/** Things that happen to him on top of what he is doing: a swallowed chunk, a landing, water, a turn, moving ground, glaze, a hole in the wall. */
import type { World } from '../../core/world';
import { STALKS, REF_YAW, clamp, sstep } from '../body/skeleton.js';
import { L, M, R } from './performance.js';
import type { Looking } from './looking';
import { STALK_LEN, type Springs } from './springs';
import { MODEL, handAt, inAndOut, jitter, FIST, OPEN, SOFT, SIGNS, mix, type Pose } from './words';
import type { Actor } from './state';

export function createOverlays(a: Actor, { waryOfWire, blinking }: Looking, springs: Springs, P: Pose) {
  const { G, S, ago, mouth, put, pin, fingers, lids, eyes, stalks, gaze, allGaze, shake, pancake } = a;

  /** A chunk swallowed: it goes down him like an egg down a snake, and he is a size bigger behind it */
  function gulping(dt: number) {
    let g: { u: number } | null = null;
    for (const q of S.gulps) q.u += dt;
    while (S.gulps.length && S.gulps[0].u >= 0.62) S.gulps.shift();
    for (const q of S.gulps) if (q.u >= 0 && (!g || q.u < g.u)) g = q;
    if (!g) return;
    const { u } = g;
    G.gulp = 0.44 * (1 - sstep(0.42, 0.62, u));
    G.gulpAt = mix(1.0, 0.12, sstep(0.05, 0.5, u));
    if (u < 0.12) {
      mouth(M.cavern, 0.8);
      G.sy *= 1.1;
      S.snap = true;
    } else {
      mouth(M.seal, 1);
      if (u < 0.34) lids(6, 10);
      else {
        eyes({ pupil: 0.3 });
        mouth(M.smile, 0.8);
      }
    }
    G.belly += 0.12 * sstep(0.35, 0.6, u);
  }
  /** How far he fell decides how flat */
  function landing(w: World) {
    const h = w.hero;
    const l = ago.land;
    const moving = Math.abs(h.vx) > 2.5,
      a = S.impact * (moving ? 0.75 : 1),
      e = Math.exp(-l * (moving ? 16 : 9.5));
    G.sy *= 1 - 0.62 * a * e;
    G.y *= 1 - e;
    G.belly += 0.2 * a * e;
    if (l < 0.09) {
      S.snap = true;
      stalks({ len: 0.62, fx: 0.5 });
      lids([38, 46, 36], [40, 48, 38], -0.3);
      mouth(M.press);
      if (!moving) {
        pin(0, -2.1, 0.27, 1.1, [-0.6, -0.4, 0.5], [0, -1, 0]);
        pin(1, 2.2, 0.27, 1.2, [0.65, -0.4, 0.5], [0, -1, 0]);
        fingers(0, OPEN, 0.6);
        fingers(1, OPEN, 0.6);
      }
    } else if (l < 0.25) stalks({ len: 1.3 });
  }
  /** From high up: a dish. His eyes are still up there, and come down one at a time. */
  function splatted(w: World, dt: number) {
    const h = w.hero;
    const u = (S.splat! += dt),
      moving = Math.abs(h.vx) > 1.5 || !h.on,
      D = [0.3, 0.52, 0.76];
    if (moving && u > 0.1 && u < 1.0) S.splat = 1.0;
    if (u > 1.75) S.splat = null;
    if (u > 1.75 || !h.on) return;
    {
      if (u < 1.0) {
        pancake(u < 0.09 ? 0.27 : 0.36);
        S.snap = u < 0.1;
        G.yaw = P.yaw + REF_YAW;
        put(0, L.flop);
        put(1, R.flop);
        fingers(0, OPEN, 0.6);
        fingers(1, OPEN, 0.55);
        stalks({ fz: [-0.5, 0.05, 0.55], fx: 0.1 });
        mouth(M.flat);
        G.curl = 0.6;
        G.tailUp = u < 0.3 ? 0.6 : 0;
        G.eye.forEach((e, i) => {
          const d = u - D[i],
            q = G.stalk[i];
          if (d < 0 && S.underLedge) {
            q.len = 0.02;
            e.size = 0.06;
            e.up = -6;
            e.lo = 6;
          } else if (d < 0) {
            q.hang = 1;
            q.len = 1;
            e.ball = 1.25;
            e.up = e.lo = 90;
            e.pupil = -0.45;
            gaze(i, [0.2, 0, -0.2][i], -0.32);
          } else {
            const b = Math.exp(-d * 7) * Math.cos(d * 26);
            q.len = 0.72 - 0.42 * b;
            e.s = 1 - 0.36 * b;
            e.up = d < 0.12 ? -6 : 60;
            e.lo = d < 0.12 ? 6 : 66;
            gaze(i, 0, 0);
          }
        });
        if (u > 0.92) gaze(0, 0.7, 0.1);
      } else {
        const e = sstep(1.0, 1.4, u),
          b = Math.exp(-(u - 1.0) * 5) * Math.sin((u - 1.0) * 16);
        if (!moving) {
          G.sy = mix(0.4, 1.0, e) + 0.12 * b;
          G.taper = -0.5 * (1 - e);
          lids([mix(30, 74, e), mix(50, 74, e), mix(20, 74, e)], 60, 0.5);
          if (u < 1.4) {
            mouth(M.flat);
            pin(0, -1.9, 0.27, 1.2, [-0.7, -0.4, 0.4], [0, -1, 0]);
            pin(1, 2.0, 0.27, 1.3, [0.7, -0.4, 0.4], [0, -1, 0]);
          }
        } else G.sy *= mix(0.62, 1, sstep(1.0, 1.3, u));
      }
    }
  }
  /** In water he is only eyes: he hangs just under its skin, and they stand out of it on their stalks. */
  function swimming(w: World, k: number) {
    const h = w.hero,
      t = S.clock;
    const crown = 2.1 + (G.sy - 1) * 2,
      over = S.wet / (MODEL * k) - crown;
    S.float = clamp(over - 0.75, 0, 3) * sstep(0.15, 0.45, S.wet) + 0.35 * sstep(0.4, 0.8, S.wet);
    const need = over - S.float,
      sw = Math.sin(t * 5);
    for (let i = 0; i < 3; i++) {
      const s = G.stalk[i],
        length = STALKS[i].len;
      s.len = clamp((need + 0.9) / length + (i === 1 ? 0.15 : 0), 0.7, 3) + 0.05 * Math.sin(t * 4 + i);
      s.fx = 0.05;
      s.fz = [-0.3, 0, 0.32][i] / Math.max(1, s.len) - clamp(h.vx * 0.05, -0.3, 0.3);
    }
    lids([70, 60, 74], [50, 46, 52], 0.2);
    mouth(M.seal);
    for (const q of [0, 1])
      put(q, handAt(q, (q ? 1 : -1) * 2.0, 1.9 + 0.5 * (q ? sw : -sw), 1.0, [q ? 0.8 : -0.8, 0.1, 0.3], [0, -1, 0]));
    G.sy *= 0.94;
  }
  /** How deep his feet are under water, in units. */
  function depthUnderWater(w: World) {
    const h = w.hero;
    for (const t of w.things) if (t.def.kind === 'water' && t.shell === h.shell && h.y < t.y) return t.y - h.y;
    return 0;
  }
  /** His head against something: it goes down into him, not into what it hit. */
  function bumped(since: number) {
    const e = 1 - sstep(0.1, 0.26, since);
    if (since < 0.09) S.snap = true;
    G.sy = mix(G.sy, 0.66, e);
    G.belly += 0.2 * e;
    G.taper = mix(G.taper, -0.2, e);
    G.y -= 0.3 * e;
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i];
      q.len = mix(q.len, 0.4, e);
      q.fz = mix(q.fz, 0.75 * (i - 1), e);
      if (e > 0.5) springs.place[STALK_LEN[i]] = 0.4;
    }
    if (e > 0.4) {
      lids([6, 14, -3], [16, 20, 5], -0.6);
      mouth(M.press);
    }
  }
  // Turning round, setting off and pulling up: each is one or two drawings over the top of the rest.
  function turning(w: World) {
    const tn = ago.turn,
      f = w.hero.face,
      e = 1 - sstep(0.1, 0.26, tn);
    G.sy *= 1 - 0.24 * e;
    G.side = -f * 0.5 * e + G.side * (1 - e);
    G.str = 0.18 * e;
    G.strA = -f * 0.3;
    if (tn < 0.1) {
      S.snap = true;
      G.yaw = -f * 0.25;
      pin(f > 0 ? 0 : 1, -f * 2.5, 0.27, 1.2, [-f * 0.8, -0.5, 0.2], [f * 0.6, -0.6, 0]);
      pin(f > 0 ? 1 : 0, -f * 1.7, 0.27, 1.6, [-f * 0.8, -0.5, 0.2], [f * 0.6, -0.6, 0]);
    }
    G.stalk.forEach((s) => {
      s.fz = -f * 0.7 * e + s.fz * (1 - e);
    });
    gaze(1, f * 0.9, 0);
    gaze(0, tn < 0.17 ? -f * 0.8 : f * 0.8, 0);
    lids(88, 86);
    mouth(M.gasp);
  }
  function settingOff(w: World) {
    const go = ago.go,
      f = w.hero.face,
      e = 1 - sstep(0.05, 0.17, go);
    G.sy *= 1 - 0.2 * e;
    G.side = f * 0.62;
    G.str = 0.22 * e;
    G.strA = f * 0.1;
    G.stalk.forEach((s, i) => {
      s.fz = -f * (0.75 + 0.1 * i);
      s.len = 1.3;
    });
    if (go < 0.06) S.snap = true;
  }
  function stopping() {
    const st = ago.stop,
      f = S.ranTo,
      e = 1 - sstep(0.12, 0.42, st),
      b = Math.cos(st * 15);
    G.side = f * 0.36 * e * b;
    G.sy *= 1 - 0.12 * e;
    if (st < 0.09) S.snap = true;
    for (const q of [0, 1])
      pin(
        q,
        (q ? 2.1 : -2.0) + f * 0.5,
        0.95 + 0.5 * e,
        1.0,
        [q ? 0.8 : -0.8, 0.3, 0.3],
        [0, -0.9, 0.2],
        st < 0.3 ? 1 : 0,
      );
    fingers(0, OPEN, 0.4);
    fingers(1, OPEN, 0.4);
    G.stalk.forEach((s) => {
      s.fz += f * 0.5 * e * b;
    });
  }
  /** A big one cannot turn on the spot: he squashes and skids, both hands dug in ahead of the slide, his top still going the old way; then it swings over. */
  function bigTurn(w: World) {
    const tn = ago.turn,
      f = w.hero.face,
      brake = tn < 0.17;
    G.yaw = brake ? -f * 0.35 : f * 0.45;
    G.sy = brake ? 0.74 : 1.12;
    S.shear = brake ? -f * 0.42 : f * 0.26;
    if (tn < 0.09) S.snap = true;
    if (brake) {
      pin(f > 0 ? 0 : 1, -f * 3.1, 0.27, 1.0, [-f * 0.9, -0.4, 0.2], [0, -1, 0]);
      pin(f > 0 ? 1 : 0, -f * 1.9, 0.27, 2.0, [-f * 0.9, -0.4, 0.3], [0, -1, 0]);
      fingers(0, OPEN, 0.6);
      fingers(1, OPEN, 0.6);
    }
    stalks({ len: brake ? 1.3 : 1.15, fz: [-0.1, 0, 0.1].map((z) => z + (brake ? -f * 0.8 : f * 0.5)) });
    allGaze(f * 0.85, 0);
    gaze(f > 0 ? 0 : 2, -f * 0.8, -0.2);
    lids(90, 86);
    mouth(M.gasp);
  }
  /** Pulling up: he flattens, his top goes on without him and sloshes back, his arms flung out ahead. */
  function bigStop() {
    const st = ago.stop,
      f = S.ranTo,
      e = 1 - sstep(0.15, 0.5, st),
      b = Math.cos(st * 14);
    if (!e) return;
    S.shear = f * 0.45 * e * b;
    G.sy *= 1 - 0.24 * e * Math.max(0, b);
    if (st < 0.09) S.snap = true;
    G.yaw = f * 0.2;
    G.arm[0].pin = G.arm[1].pin = 0;
    for (const q of [0, 1])
      put(q, handAt(q, (q ? 1 : -1) * 2.0 + f * 0.35, 0.9 + 0.5 * e * b, 1.0, [q ? 0.8 : -0.8, -0.2, 0.3], [0, -1, 0])); // low and to the sides: never across his face
    fingers(0, OPEN, 0.55);
    fingers(1, OPEN, 0.55);
    stalks({ len: 1 + 0.3 * e, fz: [-0.2, 0, 0.2].map((z) => z + f * 0.9 * e * b) });
    allGaze(f * 0.6 * e, -0.1);
    lids(92, 88);
    eyes({ pupil: -0.35 * e });
    mouth(M.oh);
  }
  /** Setting off, a big one first sits down behind himself; then all of it goes. */
  function bigGo(w: World) {
    const go = ago.go,
      f = w.hero.face,
      sits = go < 0.09;
    S.snap ||= sits;
    S.shear = f * (sits ? -0.34 : 0.24);
    G.sy *= sits ? 0.76 : 1.1;
    stalks({ len: 1.25, fz: [-0.1, 0, 0.1].map((z) => z - f * (sits ? 0.7 : 0.3)) });
    allGaze(f * 0.8, 0);
    lids(88, 84);
    mouth(M.press);
  }
  /** Which moving group each ledge and block rides on. */
  const rides = new Map<string | null, string | null>();
  /** The moving thing he stands on, if it moves. */
  function rideOf(w: World) {
    const h = w.hero;
    let g = rides.get(h.on);
    if (g === undefined) {
      const s = w.level.shells[h.shell];
      g = s.ledges.find((l) => l.id === h.on)?.group ?? s.blocks.find((b) => b.id === h.on)?.group ?? null;
      rides.set(h.on, g);
    }
    return g ? w.groups[g] : null;
  }
  /** The ground moves: up, and he sinks into it with his eyes on the drop; down, and he is left hanging; aslant, and his arms go out like a rope-walker's. */
  function riding(w: World) {
    const h = w.hero;
    const g = rideOf(w),
      vy = g ? clamp(g.vy, -4, 4) : 0,
      vx = g ? clamp(g.vu * 4.5, -4, 4) : 0;
    S.rideJolt += (vy - S.rideSpeed - S.rideJolt) * 0.6;
    S.rideSpeed += (vy - S.rideSpeed) * 0.35;
    const jolt = clamp(S.rideJolt, -2, 2),
      on = clamp(Math.abs(S.rideSpeed) * 0.7, 0, 1),
      calm = Math.abs(h.vx) < 0.6,
      sl = h.slope;
    if (Math.abs(jolt) > 0.05 || on > 0.1) {
      G.sy *= 1 - 0.13 * jolt;
      G.belly += 0.05 * jolt;
      G.stalk.forEach((q) => {
        q.len *= 1 - 0.16 * jolt;
      });
      if (calm && !S.fid) {
        S.nearKind = null;
        pin(0, -1.95, 0.5 + 0.12 * jitter(S.clock, 1) * on, 1.1, [-0.7, -0.5, 0.4], [0, -1, 0], on > 0.25 ? 1 : 0);
        pin(1, 2.05, 0.5, 1.2, [0.7, -0.5, 0.4], [0, -1, 0], on > 0.25 ? 1 : 0);
        if (on > 0.25) {
          fingers(0, OPEN, 0.5);
          fingers(1, OPEN, 0.5);
          gaze(0, -0.7, -0.6);
          gaze(2, 0.7, -0.6);
          gaze(1, 0, vy > 0 ? 0.6 : -0.4);
          lids(88, 84);
          mouth(M.press);
          shake(S.clock, 0.4);
        }
      }
    }
    if (Math.abs(vx) > 0.4 && calm) G.side -= Math.sign(vx) * 0.12;
    if (calm && Math.abs(sl) > 0.09) {
      const a = clamp(sl * 1.6, -0.5, 0.5),
        c = Math.sin(S.clock * 7);
      G.side -= a * 0.55 - 0.05 * c;
      S.fid = null;
      put(0, handAt(0, -2.35, 2.0 + 1.5 * a + 0.35 * c, 0.9, [-0.95, 0.2 + a, 0.1], [0, -1, 0]));
      put(1, handAt(1, 2.5, 2.0 - 1.5 * a - 0.35 * c, 1.0, [0.95, 0.2 - a, 0.1], [0, -1, 0]));
      fingers(0, OPEN, 0.4);
      fingers(1, OPEN, 0.4);
      mouth(M.press);
      G.stalk.forEach((q) => {
        q.fz += a * 0.5;
      });
      gaze(0, a > 0 ? -0.8 : 0.3, -0.5);
    }
  }
  /** The white climbs up him. He looks down: his feet! He drags himself loose, one side and then the other, and each time it cracks and has him again. */
  function tuggingLoose(w: World, dt: number) {
    const h = w.hero,
      g = h.glaze;
    if (h.mode === 'held' || !h.on) {
      S.tugFor = 0;
      return;
    }
    S.tugFor += dt;
    if (h.mode === 'flat') return;
    const t = S.tugFor,
      per = 0.62 + 0.5 * g,
      c = (t % per) / per,
      s = Math.floor(t / per) % 2 ? 1 : -1,
      first = t < 0.75,
      strain = inAndOut(c, 0.05, 0.45, 0.5, 0.55),
      free = inAndOut(c, 0.5, 0.56, 0.72, 0.95),
      stiff = sstep(0.55, 0.9, g),
      a = 1 - stiff;
    S.fid = null;
    S.eyesWide = true;
    SIGNS.tug = !first && c >= 0.5 && c < 0.5 + dt / per && g < 0.9;
    if (first) {
      G.sy *= 1.12;
      G.lean = 0.1;
      stalks({ len: [1.15, 1.35, 1.15], fx: [0.42, 0.3, 0.42], fz: [-0.45, 0, 0.45] });
      allGaze(0, -0.42);
      gaze(0, 0.25, -0.42);
      gaze(2, -0.25, -0.42);
      lids(88, 88);
      eyes({ pupil: -0.35, ball: 1.12 });
      mouth(M.oh);
      put(0, L.puff);
      put(1, R.puff);
      fingers(0, OPEN, 0.5);
      fingers(1, OPEN, 0.5);
      return;
    }
    G.str = 0.24 * strain * a;
    G.strA = Math.PI / 2 - s * 0.45;
    G.side = s * (0.34 * strain + 0.2 * free) * a;
    G.sy *= 1 + (0.2 * strain - 0.2 * free) * a;
    G.y += 0.55 * Math.max(0, Math.sin(free * 3.14)) * a;
    if (SIGNS.tug) S.snap = true;
    const j = s > 0 ? 1 : 0;
    put(
      j,
      handAt(j, s * (2.0 + 0.4 * strain), 3.4 + 0.6 * strain, 1.0, [s * 0.5, 0.85, 0.1], [0, 0, 1], {
        raise: 0.4,
        out: 0.7,
      }),
    );
    fingers(j, strain > 0.3 ? FIST : OPEN, 0.3);
    pin(1 - j, -s * 1.5, 0.75, 1.5, [s * 0.4, -0.8, 0.2], [0, -0.3, -1]);
    fingers(1 - j, SOFT, 0.2);
    G.stalk.forEach((q) => {
      q.fz += s * 0.24 * strain;
    });
    gaze(0, 0, -0.6);
    gaze(2, -0.1, -0.6);
    gaze(1, S.target ? clamp(S.target.x * 0.5, -0.9, 0.9) : 0, 0.05);
    lids(
      [80, 90, 80].map((v) => mix(v, 40, strain * 0.6)),
      [84, 88, 84].map((v) => mix(v, 50, strain * 0.6)),
      -0.5 * strain,
    );
    G.eye[1].up = 90;
    G.eye[1].lo = 88;
    eyes({ pupil: -0.35 });
    mouth(strain > 0.3 ? M.bite : M.gasp);
  }
  /** Clay turned to glass under him. */
  function slipping() {
    const s = Math.sin(S.clock * 13);
    G.side += 0.2 * s;
    G.arm[0].pin = G.arm[1].pin = 0;
    put(0, handAt(0, -2.2, 2.1 + 0.8 * s, 0.9, [-0.9, 0.3, 0.2], [0, -1, 0]));
    put(1, handAt(1, 2.4, 2.1 - 0.8 * s, 1.0, [0.9, 0.3, 0.2], [0, -1, 0]));
    fingers(0, OPEN, 0.5);
    fingers(1, OPEN, 0.5);
    eyes({ pupil: -0.4, ball: 1.15 });
    lids(90, 88);
  }
  /** Going through a hole: his body first, the eyes after, one two three; and out the other side the other way about. */
  function doorway() {
    const u = S.modeFor;
    if (u < 0.42) {
      const e = sstep(0, 0.36, u);
      G.yaw = 0;
      G.sy = 1 + 0.35 * e;
      G.taper = -0.7 * e;
      G.lean = -0.4 * e;
      put(0, L.puff);
      put(1, R.puff);
      stalks({ len: 1 + 0.9 * e, fx: 0.5 * e });
      lids(90, 88);
      eyes({ pupil: -0.5, ball: 1.15 });
      mouth(M.oh);
      allGaze(0, 0);
    } else {
      const e = sstep(0.42, 0.8, u);
      G.sy = mix(0.8, 1.1, e);
      G.taper = 0.4 * (1 - e);
      stalks({ len: mix(1.7, 1.0, e), fx: 0.45 * (1 - e) });
      for (let i = 0; i < 3; i++) gaze(i, [-0.8, 0, 0.8][i] * (1 - e), 0.1);
      lids(90, 86);
      mouth(M.press);
      put(0, L.puff);
      put(1, R.puff);
    }
  }
  /** Back after being lost: a pat that comes up into him again, eye by eye. */
  function returning(w: World) {
    const bk = ago.back,
      e = sstep(0.1, 0.4, bk);
    if (!w.hero.on && bk >= 0.2) return;
    {
      G.sy *= mix(0.42, 1, e);
      if (bk < 0.3) {
        put(0, L.tuck);
        put(1, R.tuck);
        mouth(M.flat);
      }
      G.eye.forEach((q, i) => {
        const on = bk > [0.12, 0.3, 0.46][i];
        q.size = on ? 1 : 0.1;
        if (!on) G.stalk[i].len = 0.05;
      });
    }
  }
  /** Bitten or hit: one shock pose in a flash (T2a + kinked stalks), held long enough to laugh at, then he pulls himself together. */
  function ow(w: World) {
    const u = ago.hurt,
      h = w.hero;
    if (h.mode === 'hurt' || h.mode === 'held') return;
    const hold = inAndOut(u, 0.08, 0.14, 0.48, 0.72);
    S.eyesWide = true;
    if (u < 0.09) {
      S.snap = true;
      G.sy *= 0.74;
      G.belly += 0.18;
      lids(-6, 6);
      mouth(M.clamp);
      return;
    }
    G.sy *= 1 + 0.16 * hold;
    G.taper += 0.22 * hold;
    for (let i = 0; i < 3; i++) {
      const on = inAndOut(u, [0.08, 0.16, 0.12][i], [0.14, 0.22, 0.18][i], 0.48, 0.72),
        e = G.eye[i],
        q = G.stalk[i];
      e.ball = mix(e.ball, [1.52, 1.4, 1.58][i], on);
      e.pupil = mix(e.pupil, -0.76, on);
      e.up = mix(e.up, 92, on);
      e.lo = mix(e.lo, 88, on);
      q.len = mix(q.len, [1.35, 1.18, 1.44][i], on);
      q.fz = mix(q.fz, [-0.72, 0.22, 0.68][i], on);
      q.fx = mix(q.fx, [-0.14, 0.2, -0.1][i], on);
    }
    mouth(M.ow, hold);
    if (Math.abs(h.vx) < 0.8 && h.on) {
      put(0, L.hug);
      put(1, R.hug);
    }
    shake(S.clock, 0.9 * hold);
  }
  /** After something clever: half-closed angled purple eyelids and a cheeky grin (T2b). Eyes arrive one after another. */
  function sly(w: World) {
    const u = ago.sly,
      h = w.hero;
    if (h.mode === 'hurt' || h.mode === 'held' || S.splat !== null) return;
    const on = inAndOut(u, 0.06, 0.22, 0.78, 1.12);
    if (on <= 0.01) return;
    S.eyesWide = true;
    const s = h.face;
    for (let i = 0; i < 3; i++) {
      const k = inAndOut(u, [0.06, 0.14, 0.22][i], [0.18, 0.26, 0.34][i], 0.78, 1.12),
        e = G.eye[i],
        q = G.stalk[i];
      e.up = mix(e.up, [34, 40, 32][i], k);
      e.lo = mix(e.lo, [54, 56, 50][i], k);
      e.tilt = mix(e.tilt, -0.58 * (i === 1 ? 0.5 : i === 0 ? 1 : -1), k);
      e.pupil = mix(e.pupil, 0.12, k);
      if (i === 1) q.fx = mix(q.fx, 0.26, k);
      gaze(i, s * 0.35 * k, -0.05);
    }
    mouth(M.sly, on);
    if (Math.abs(h.vx) < 0.8 && h.on && !h.aim) {
      G.sy *= 1 - 0.05 * on;
      put(0, L.wring);
      put(1, R.wring);
    }
  }
  /** Each thing in its own room, entered only when it is going on. */
  function overlays(w: World, dt: number, k: number) {
    const h = w.hero,
      isGrounded = h.on !== null && h.mode === 'ground',
      isHeld = h.mode === 'held';
    if (S.gulps.length) gulping(dt);
    if (ago.land < 0.5 && h.on && h.mode !== 'flat' && !isHeld && S.impact < 1) landing(w);
    if (S.splat !== null && !isHeld) splatted(w, dt);
    S.wet = depthUnderWater(w);
    S.float = 0;
    if (S.wet > 0.15 && !isHeld) swimming(w, k);
    blinking(dt);
    if (['ground', 'air', 'pull', 'flat'].includes(h.mode)) waryOfWire(w);
    if (ago.bump < 0.26 && !h.on) bumped(ago.bump);
    S.shear = 0;
    if (S.bulk > 0.25 && h.mode === 'ground' && h.on) {
      if (ago.turn < 0.3) bigTurn(w);
      else if (ago.stop < 0.5 && Math.abs(h.vx) < 2.8) bigStop();
      else if (ago.go < 0.17) bigGo(w);
    }
    if (S.bulk <= 0.25 && h.mode === 'ground') {
      if (ago.turn < 0.26 && h.on) turning(w);
      if (ago.go < 0.17) settingOff(w);
      if (ago.stop < 0.42 && h.on && Math.abs(h.vx) < 1.2) stopping();
    }
    if (isGrounded) riding(w);
    if (h.set > 0) {
      // hard all through: he keeps whatever face he had
      S.tugFor = 0;
      SIGNS.tug = false;
    } else if (h.glaze >= 0.05) tuggingLoose(w, dt);
    else {
      S.tugFor = 0;
      SIGNS.tug = false;
      if (isGrounded && h.onClay === 'glazed') slipping();
    }
    if (h.mode === 'door') doorway();
    if (ago.back < 0.8) returning(w);
    if (ago.sly < 1.15) sly(w);
    if (ago.hurt < 0.72) ow(w);
  }

  return { overlays };
}
