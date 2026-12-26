/** The best ornament he can think of: a teapot. But one eye must know what is going on, and a teapot with nothing to do begins to pour. */
import { sstep } from '../body/skeleton.js';
import { M } from './performance.js';
import { handAt, inAndOut, jitter, SIGNS } from './words';
import type { Actor } from './state';

export function createTeapot(a: Actor) {
  const { G, S, mouth, put, pin, fingers, lids, eyes, stalks, gaze, allGaze } = a;

  function teapot(u: number, t: number) {
    const hush = sstep(0, 0.12, u);
    G.yaw = 0.05;
    G.sy = 1.12;
    G.taper = -0.1;
    G.belly = 0.14;
    G.side = -0.05;
    G.x = 0;
    G.bow = 0;
    G.lean = 0;
    put(
      0,
      handAt(0, -2.75, 3.15, 0.5, [-0.75, 0.55, 0.1], [0, -0.7, 0.6], { raise: -0.2, out: 1.1, h0: 1.5, h1: 1.2 }),
    );
    fingers(0, [0.5, 0.5, 0.5], -0.5); // the spout
    pin(1, 1.42, 1.35, 0.95, [-0.75, -0.55, 0.1], [-0.7, 0.2, -0.6]);
    Object.assign(G.arm[1], { raise: 1.15, out: 1.5, h0: 2.7, h1: 2.3, wr: 1.0 });
    fingers(1, [0.9, 0.9, 0.9], -0.5); // the handle
    stalks({ fz: [0.42, 0.0, -0.3], fx: [0.1, 0, 0], len: [0.62, 0.86, 0.62] });
    allGaze(0, 0);
    lids([90, 92, 90], [88, 88, 88], 0);
    eyes({ pupil: -0.36, ball: 1.08 });
    mouth(M.poker);
    G.tooth[0].z = G.tooth[1].z = -0.32;
    G.curl = 1.2;
    G.wag = 1.5;
    G.tailUp = -0.3;
    // very nearly a teapot. But one eye must know what is going on, and a teapot with nothing to do begins to pour
    S.eyesWide = true;
    const c = u < 2.4 ? u : 2.4 + ((u - 2.4) % 5.2),
      on = (from: number, to: number) => c >= from && c < to,
      freeze = on(1.28, 1.95) || on(5.0, 5.7),
      pour = inAndOut(c, 2.7, 3.1, 3.9, 4.15),
      hic = c > 6.2 ? Math.exp(-(c - 6.2) * 7) * Math.cos((c - 6.2) * 24) : 0,
      tall = G.stalk[1];
    if (on(0.3, 0.75)) {
      gaze(1, -0.95, 0.02);
      tall.fz = -0.3;
      tall.len = 1.15;
    } else if (on(0.75, 1.2)) {
      gaze(1, 0.95, 0.02);
      tall.fz = 0.3;
      tall.len = 1.15;
    } else if (on(1.2, 1.28)) {
      gaze(1, 0, 0);
      eyes({ ball: [1, 1.35, 1] });
      tall.len = 1.3;
    }
    if (freeze) {
      gaze(1, 0, 0);
      tall.len = 0.8;
      G.eye[1].pupil = -0.6;
      G.sy *= 1.03;
    } // it has seen us looking. Teapots do not look back
    if (pour > 0) {
      G.side = -0.42 * pour;
      G.x = -0.05 * pour;
      G.sy *= 1 + 0.05 * pour;
      G.arm[0].p[1] -= 0.55 * pour;
      G.stalk.forEach((q) => {
        q.fz -= 0.2 * pour;
      });
      gaze(1, -0.8, -0.5 * pour);
      gaze(0, -0.5, -0.6 * pour);
    }
    SIGNS.pour = pour > 0.95 && !S.hasPoured;
    S.hasPoured = pour > 0.95;
    if (on(4.2, 5.0)) {
      gaze(1, c < 4.6 ? 0.9 : -0.9, 0.1);
      tall.fz = c < 4.6 ? 0.32 : -0.32;
    }
    if (hic) {
      G.sy *= 1 + 0.16 * hic;
      tall.len += 0.6 * hic;
      eyes({ ball: 1.2 });
      mouth(M.puff);
      if (c < 6.3) S.snap = true;
    } else if (on(5.85, 6.2)) {
      mouth(M.puff);
      G.belly += 0.14 * sstep(5.85, 6.2, c);
    }
    G.sy *= 1 + 0.01 * jitter(t, 3);
    if (!hush) S.snap = true;
  }

  return teapot;
}
export type Teapot = ReturnType<typeof createTeapot>;
