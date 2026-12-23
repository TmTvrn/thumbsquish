/** Things done with the hands: tearing off, aiming, throwing, eating, whistling, a door that is shut, nothing left to throw. */
import type { Hero, World } from '../../core/world';
import { rulesOf } from '../../rules/tuning';
import { clamp, sstep } from '../body/skeleton.js';
import { L, M, R } from './performance.js';
import { handAt, inAndOut, OPEN, SOFT, LIMP, mix } from './words';
import type { Actor } from './state';

export function createHands(a: Actor) {
  const { G, S, ago, held, mouth, put, pin, fingers, lids, eyes, stalks, allGaze, shake } = a;

  /** A pinch in his hand, the other arm pointing where it will go. */
  function aiming(h: Hero, aim: { x: number; y: number }) {
    const f = h.face,
      t = S.clock,
      q = f > 0 ? 0 : 1,
      o = 1 - q;
    S.aimFor = (S.aimFor ?? 0) + S.dt;
    S.throwDir = [aim.x, aim.y];
    S.hand = q;
    const u = S.aimFor,
      up = aim.y > 0,
      snap = u > 0.3,
      pullOut = sstep(0.02, 0.28, u);
    const cx = -f * mix(0.7, up ? 1.7 : 2.4, pullOut),
      cy = mix(1.5, up ? 0.9 : 2.7, pullOut);
    G.yaw = f * 0.5;
    G.side = G.side * 0.4 - f * (up ? 0.12 : 0.26) * pullOut;
    G.twist = -f * 0.3 * pullOut;
    pin(q, cx, cy + 0.05 * Math.sin(t * 12), 1.5, [-f * 0.5, up ? -0.3 : 0.75, 0.3], [f * 0.3, up ? 0.9 : 0.4, 0.4]);
    fingers(q, [0.55, 0.6, 0.65], 0.2);
    pin(o, f * (up ? 1.2 : 2.3), up ? 3.7 : 2.1, 1.2, [f * (up ? 0.45 : 0.95), up ? 0.9 : 0.15, 0.1], [0, -0.7, -0.3]);
    fingers(o, OPEN, 0.1);
    held.on = true;
    held.r = mix(0.75, 1.15, pullOut);
    held.dir = [-f, up ? -0.5 : 0.5, 0];
    if (!snap) {
      held.from = [-f * 0.75, 1.15, 1.1];
      lids([-4, 60, 20], [6, 60, 20], -0.8);
      mouth(M.bite);
      G.str += 0.08;
      G.strA = f > 0 ? 2.8 : 0.34;
    } else {
      if (u < 0.46) {
        lids(-5, 5);
        mouth(M.clamp);
        G.sy *= 0.88;
      } else {
        G.eye[f > 0 ? 0 : 2].up = -5;
        G.eye[f > 0 ? 0 : 2].lo = 5;
        G.eye[1].up = 50;
        G.eye[1].lo = 50;
        mouth(M.smirk);
        Object.assign(G.tongue, { len: 1.5, up: 0.25, side: f * 0.35 });
      }
    } // the tongue helps him aim
    const a = up ? f * 0.35 : f * 0.75,
      b = up ? 0.6 : 0.08;
    allGaze(a, b);
    G.stalk.forEach((s) => {
      s.fz += f * 0.12;
    });

    if (h.wind > 0) windingUp(h, h.wind, q, up);
  }
  /** The long throw: he coils up like a spring of dough, the arm drawn out behind him, one eye still on where it is going */
  function windingUp(h: Hero, wind: number, q: number, up: boolean) {
    const f = h.face,
      t = S.clock;
    const e = sstep(0, 1, wind),
      full = wind >= 1;
    pin(
      q,
      -f * mix(2.4, 4.7, e),
      mix(2.7, up ? 0.6 : 3.3, e) + (full ? 0.12 * Math.sin(t * 40) : 0),
      mix(1.5, 0.4, e),
      [-f * 0.85, up ? -0.4 : 0.5, -0.1],
      [f * 0.3, 0.7, 0.4],
    );
    G.side = -f * mix(0.26, 0.62, e);
    G.twist = -f * mix(0.3, 0.85, e);
    G.sy *= mix(1, 0.78, e);
    G.belly += 0.12 * e;
    G.str = 0.2 * e;
    G.strA = f > 0 ? 2.8 : 0.34;
    held.r = mix(1.15, 1.35, e);
    held.dir = [-f, 0.3, 0];
    G.stalk.forEach((s) => {
      s.fz += f * 0.35 * e;
      s.len *= 1 + 0.18 * e;
    });
    lids([14, 60, 8], [20, 60, 12], -0.9);
    eyes({ pupil: -0.25 * e });
    mouth(full ? M.bite : M.clamp);
    G.curl = 1.1;
    if (full) shake(t, 1.2);
  }
  /** Torn off, wound right back, and away. Returns true while nothing else may move his hands. */
  function throwing(h: Hero): boolean {
    const f = h.face,
      tear = ago.tear,
      thr = ago.throw;
    const [dx, dy] = S.throwDir,
      j = S.hand;
    G.yaw = f * 0.45;
    if (thr > 0.6 && tear < 0.2) {
      // wound right back
      pin(j, -f * 2.6, dy > 0 ? 0.7 : 3.2, 1.2, [-f * 0.7, 0.4, 0.2], [f * 0.4, 0.3, 0.6]);
      fingers(j, SOFT, 0.1);
      G.side = -f * 0.36;
      G.twist = -f * 0.5;
      G.sy *= 0.9;
      lids(-4, 5);
      mouth(M.clamp);
      held.on = true;
      held.r = 1.1;
      held.dir = [-f, 0.4, 0];
      held.from = tear < 0.05 ? [-f * 0.75, 1.15, 1.1] : null;
      S.snap = tear < 0.09 || S.snap;
      return true;
    }
    const u = thr,
      e = 1 - sstep(0.24, 0.5, u);
    if (u < 0.09) {
      S.snap = true;
      G.str = 0.24;
      G.strA = Math.atan2(dy > 0 ? 1.6 : 0.25, dx);
    }
    const swing = sstep(0.05, 0.28, u);
    G.side = mix(G.side, f * (dy > 0 ? 0.1 : 0.46), e);
    G.twist = f * 0.6 * e;
    G.sy *= 1 + (dy > 0 ? 0.3 : 0.08) * e;
    pin(
      j,
      f * mix(dy > 0 ? 1.5 : 2.9, dy > 0 ? 2.0 : 1.2, swing),
      mix(dy > 0 ? 4.6 : 2.4, dy > 0 ? 2.6 : 0.6, swing),
      1.5,
      [f * mix(0.95, 0.3, swing), mix(dy > 0 ? 0.9 : 0.1, -0.9, swing), 0.2],
      [0, -0.7, -0.4],
      e > 0.3 ? 1 : 0,
    );
    fingers(j, OPEN, 0.5);
    if (e > 0.3) pin(1 - j, -f * 1.9, 1.9, 0.9, [-f * 0.9, 0.3, 0.2], [0, -0.8, 0.3]);
    fingers(1 - j, OPEN, 0.4);
    if (u < 0.2) {
      lids([88, 88, -4], [80, 80, 5]);
      mouth(M.oh);
    } else mouth(M.catch);
    allGaze(f * 0.6, dy > 0 ? 0.6 : 0.2);

    return false;
  }
  /** Both hands in the clay, a pull, and in with it. */
  function eating(w: World): boolean {
    const h = w.hero,
      f = h.face;
    let near = null,
      d = 1.7;
    for (const l of w.chunks)
      if (l.state === 'home' && l.shell === h.shell) {
        const q = Math.hypot(l.u - h.u, l.y - h.y - 0.4);
        if (q < d) {
          d = q;
          near = l;
        }
      }
    if (near) {
      const o = 1 - d / 1.7;
      G.yaw = f * 0.35;
      G.lean = -0.12;
      G.sy *= 1 + 0.22 * o;
      G.taper = 0.18 * o;
      if (S.bulk && h.on) {
        pin(0, -0.9 + f * 0.5, 2.6, 1.9, [0.4, 0.5, 0.3], [0, -0.3, -1]);
        pin(1, 0.9 + f * 0.5, 2.5, 1.9, [-0.4, 0.5, 0.3], [0, -0.3, -1]);
      }
      stalks({ len: 1.15, fx: -0.25, fz: [-0.4, 0, 0.4] });
      allGaze(clamp((near.u - h.u) * 0.7, -0.8, 0.8), -0.2);
      lids(92, 84);
      eyes({ pupil: 0.5 });
      mouth(M.cavern, 0.45 + 0.55 * o);
      Object.assign(G.tongue, { len: 1.35, up: 0.1 });
      return true;
    }

    return false;
  }
  /** Shut: he pushes, then looks where the rope goes: up over the wheel, and down again */
  function pushingShutDoor(h: Hero, shut: number) {
    const f = h.face;
    if (shut < 0.45) {
      const j = Math.floor(shut * 9) % 2;
      G.yaw = f * 0.9;
      G.lean = 0.12;
      pin(0, -0.9, j ? 3.0 : 2.7, -0.4, [0.1, 0.9, -0.4], [0, 0.1, -1]);
      pin(1, 1.0, j ? 2.7 : 3.0, -0.4, [-0.1, 0.9, -0.4], [0, 0.1, -1]);
      fingers(0, OPEN, 0.2);
      fingers(1, OPEN, 0.2);
      G.sy *= j ? 0.94 : 1.06;
      allGaze(f * 0.5, 0.1);
      lids([-3, 50, 30], [6, 60, 30], -0.6);
      mouth(M.clamp);
    } else {
      const up = shut < 1.05;
      G.yaw = f * 0.25;
      G.lean = up ? -0.2 : 0.18;
      G.sy *= up ? 1.12 : 0.92;
      G.arm[0].pin = G.arm[1].pin = 0;
      put(0, L.wring);
      put(1, R.wring);
      allGaze(f * 0.12, up ? 0.6 : -0.6);
      stalks({ len: up ? 1.25 : 0.95, fx: up ? -0.3 : 0.3 });
      lids(up ? 96 : 100, 92);
      mouth(up ? M.oh : M.fret);
    }
  }
  /** He throws, and there is nothing in his hand. Oh. */
  function missing(h: Hero, nil: number) {
    const f = h.face;
    const j = f > 0 ? 0 : 1;
    if (nil < 0.26) {
      const e = nil < 0.09 ? 0 : 1;
      G.yaw = f * 0.4;
      G.side = f * (e ? 0.3 : -0.2);
      pin(j, f * (e ? 2.5 : -2.0), e ? 1.9 : 2.9, 1.4, [f * (e ? 0.8 : -0.5), e ? -0.4 : 0.6, 0.2], [0, -0.7, -0.4]);
      fingers(j, OPEN, 0.3);
      lids([20, 30, 14], [26, 34, 20], -0.6);
      mouth(M.clamp);
      if (nil < 0.09 || !S.hasGrasped) S.snap = true;
      S.hasGrasped = nil >= 0.09;
      return;
    }
    if (nil < 0.55) {
      G.yaw = f * 0.2;
      pin(j, f * 1.5, 2.3, 1.9, [f * 0.3, 0.7, 0.5], [0, 0.6, -0.8]);
      fingers(j, OPEN, 0.5);
      allGaze(f * 0.45, -0.35);
      lids(92, 88);
      eyes({ pupil: -0.4 });
      mouth(M.oh, 0.7);
      stalks({ len: 1.12, fx: 0.35 });
      return;
    }
    if (h.on && Math.abs(h.vx) < 1.5) {
      const e = sstep(0.55, 0.72, nil) * (1 - sstep(1.2, 1.45, nil));
      G.yaw = f * 0.15;
      G.sy *= mix(1, 0.7, e);
      G.taper = -0.24 * e;
      G.belly += 0.14 * e;
      G.lean = 0.2 * e;
      put(0, handAt(0, -1.35, 0.5, 1.3, [-0.1, -0.95, 0.3], [0.5, 0, -0.8]));
      put(1, handAt(1, 1.5, 0.45, 1.4, [0.1, -0.95, 0.3], [-0.5, 0, -0.8]));
      fingers(0, LIMP, -0.2);
      fingers(1, LIMP, -0.2);
      stalks({ len: [0.8, 0.92, 0.8], fx: [0.75, 0.6, 0.7], fz: [-0.75, -0.28, 0.75] });
      allGaze(f * 0.1, -0.5);
      lids([34, 40, 34], [70, 74, 70], 1.0);
      eyes({ pupil: 0.2 });
      mouth(M.sag);
      G.curl = 0.6;
      G.tailUp = -0.45;
    }
  }
  /** Nothing left to throw: he pats himself down for more, and shows his empty hands */
  function pattingHimself(nil: number) {
    if (nil < 0.6) {
      const j = Math.floor(nil * 6.5) % 2;
      G.yaw = 0;
      pin(0, -0.95, j ? 1.75 : 1.05, 1.5, [0.75, j ? 0.35 : -0.35, 0.2], [0.35, 0, -1]);
      pin(1, 1.0, j ? 1.05 : 1.75, 1.45, [-0.75, j ? -0.35 : 0.35, 0.2], [-0.35, 0, -1]);
      fingers(0, SOFT, 0.1);
      fingers(1, SOFT, 0.1);
      G.sy *= j ? 0.92 : 1.05;
      G.side += (j ? 1 : -1) * 0.1;
      allGaze(j ? 0.35 : -0.35, -0.75);
      lids([70, 62, 70], [70, 74, 70]);
      mouth(M.fret);
    } else {
      const g = inAndOut(nil, 0.6, 0.72, 1.25, 1.5);
      G.yaw = 0;
      G.sy *= 1 - 0.1 * g;
      G.belly += 0.06 * g;
      put(0, handAt(0, -2.15, 2.0 + 0.5 * g, 1.2, [-0.75, 0.35, 0.55], [0.15, 0.95, 0.25]));
      put(1, handAt(1, 2.25, 2.0 + 0.5 * g, 1.2, [0.75, 0.35, 0.55], [-0.15, 0.95, 0.25]));
      fingers(0, OPEN, 0.45);
      fingers(1, OPEN, 0.45);
      stalks({ len: [0.86, 1.18, 0.86], fz: [-0.62, 0, 0.62] });
      allGaze(0, 0.12);
      lids([64, 90, 64], [80, 84, 80], -0.5);
      eyes({ pupil: 0.35 });
      mouth(M.oh, 0.5);
    }
  }
  /** Two fingers in, cheeks full, and blow */
  function whistling(h: Hero, c: number) {
    const f = h.face;
    const bl = inAndOut(c, 0, 0.08, 0.42, 0.6),
      puff = Math.sin(c * 38) * 0.03;
    G.sy = G.sy * mix(1, 1.08, bl) + puff;
    G.chest += 0.16 * bl;
    G.side += f * 0.1;
    if (h.on && S.bulk > 0) {
      // a big one calls: one hand to his mouth, the other arm flung out, everything tall
      const near = f > 0 ? 0 : 1,
        far = 1 - near,
        s = far ? 1 : -1;
      G.yaw = f * 0.35;
      put(near, handAt(near, -s * (f > 0 ? 0.2 : 0.8), 2.1, 2.3, [s * 0.6, 0.6, -0.3], [s * 0.3, 0, -1]));
      put(far, handAt(far, s * 3.3, 3.5 + 0.3 * bl, 0.8, [s * 0.75, 0.65, 0.1], [0, 0, 1], { raise: 0.5, out: 0.8 }));
      fingers(near, [0.3, 0.35, 0.4], 0.3);
      fingers(far, OPEN, 0.6);
      G.side += f * 0.12 * bl;
      stalks({ len: 1 + 0.55 * bl });
    } else if (h.on) {
      G.yaw = f * 0.2;
      put(0, handAt(0, -0.35, 2.02, 2.05, [0.55, 0.7, -0.3], [0.2, 0, -1]));
      put(1, handAt(1, 0.45, 2.0, 2.0, [-0.6, 0.65, -0.3], [-0.2, 0, -1]));
      fingers(0, [0.0, 0.9, 1.1], -0.2);
      fingers(1, [0.0, 0.9, 1.1], -0.2);
    }
    mouth(M.peep);
    lids([12, 16, 12], [20, 24, 20], -0.7);
    G.stalk.forEach((s, i) => {
      s.len *= 1 + 0.15 * bl;
      s.fz += [-0.25, 0, 0.25][i] * bl;
    });
    if (c > 0.4) lids(88, 84);
  }
  /** Things done with the hands, whatever the rest of him is doing. */
  function hands(w: World) {
    const h = w.hero;
    held.on = false;
    held.from = null;
    if (h.aim && h.mode !== 'throw' && h.size > 1 && h.mode !== 'held') return aiming(h, h.aim);
    S.aimFor = 0;
    if ((ago.tear < 0.5 || ago.throw < 0.5) && throwing(h)) return;
    if (eating(w)) return;
    const { windsUp } = rulesOf(w);
    if (ago.shut < 1.7 && h.on && Math.abs(h.vx) < 0.6) pushingShutDoor(h, ago.shut);
    if (ago.empty < 1.45 && windsUp && h.mode !== 'held') return missing(h, ago.empty);
    if (ago.empty < 1.5 && !windsUp && h.on && ago.call > 1.5) pattingHimself(ago.empty);
    if (ago.call < 0.62 && h.mode !== 'held') whistling(h, ago.call);
  }

  return { hands };
}
