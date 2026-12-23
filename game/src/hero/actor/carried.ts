/** src/hero/actor/carried.ts: moments in which the rules carry him (sim/ways.ts): over an edge, over the rim, up the string. */
import type { World } from '../../types';
import { sstep } from '../rigdef.js';
import { M } from '../show.js';
import { MODEL, handAt, inAndOut, FIST, OPEN, mix } from './words';
import type { Actor } from './state';

export function createCarried(a: Actor) {
  const { G, S, mouth, put, pin, fingers, lids, eyes, gaze } = a;

  /** Over an edge that is only just too high: the eyes are up there first, then one hand, slap, and then the rest of him, like dough over a bowl. */
  function hauling(w: World, k: number, u: number) {
    const h = w.hero,
      s = h.wall || h.face,
      near = s > 0 ? 1 : 0,
      far = 1 - near,
      top = (S.edgeY - h.y) / (MODEL * k),
      e = sstep(0.08, 0.26, u),
      f = sstep(0.24, 0.34, u);
    if (u < 0.17) S.snap = true;
    S.eyesWide = true;
    G.yaw = s * 0.5;
    G.sy = mix(1.42, 0.74, e);
    G.side = s * mix(0.3, 0.62, e) * (1 - 0.6 * f);
    G.taper = mix(0.5, -0.25, e);
    G.belly = 0.3 * e;
    G.str = 0.18 * (1 - e);
    G.strA = Math.PI / 2 - s * 0.4;
    G.x = s * 0.3 * e;
    pin(near, s * 2.9, Math.max(0.27, top + 0.3), 1.9, [s * 0.9, -0.2, 0.2], [0, -1, 0.1]);
    if (u < 0.08) put(far, handAt(far, -s * 1.9, 0.9, 1.0, [-s * 0.5, -0.8, 0.2], [0, 0, 1]));
    else pin(far, s * 1.7, Math.max(0.27, top + 0.3), 2.2, [s * 0.8, -0.3, 0.3], [0, -1, 0.1]);
    fingers(0, OPEN, 0.5);
    fingers(1, OPEN, 0.5);
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i];
      q.len = mix(1.75, 0.95, e) - 0.15 * Math.abs(i - 1);
      q.fz = -s * mix(0.6, 0.9, e) * (1 - 0.8 * f) + 0.16 * (i - 1);
      q.fx = 0.05;
      gaze(i, s * 0.7, -0.3 * (1 - e));
    }
    lids(u < 0.17 ? 90 : [50, 72, 50], u < 0.17 ? 86 : [54, 66, 54], u < 0.17 ? 0 : -0.7);
    eyes({ ball: u < 0.17 ? 1.2 : 1.05, pupil: -0.2 });
    mouth(u < 0.08 ? M.oh : M.fret);
    if (u >= 0.08) mouth(M.bite, 0.7 * (1 - f));
    G.curl = 0.6;
    G.tailUp = -0.5 + 0.9 * e;
    G.stiff = 0.5 * (1 - e);
    G.wag = -s * 0.4;
  }
  /** Over the outer lip of the rim: out toward us like syrup over a spoon, and then he lets go. */
  function pouring(u: number) {
    const t = S.clock,
      a = sstep(0, 0.2, u),
      e = sstep(0.22, 0.44, u);
    G.yaw = 0;
    G.sy = mix(mix(0.5, 0.62, a), 1.5, e);
    G.lean = mix(0.75 * a, 0.1, e);
    G.belly = 0.3 * a * (1 - e);
    G.taper = mix(-0.45 * a, 0.65, e);
    G.str = 0.2 * e;
    G.strA = Math.PI / 2;
    G.y = 0;
    if (e < 0.4) {
      pin(0, -1.9, 0.3, 1.1, [-0.7, -0.2, 0.6], [0, -1, 0.1]);
      pin(1, 2.0, 0.3, 1.1, [0.7, -0.2, 0.6], [0, -1, 0.1]);
    } else {
      put(0, handAt(0, -1.3, 4.0, 0.9, [-0.2, 0.95, 0.1], [0, 0, 1], { raise: 0.5, out: 0.3 }));
      put(1, handAt(1, 1.4, 4.1, 0.9, [0.2, 0.95, 0.1], [0, 0, 1], { raise: 0.5, out: 0.3 }));
    }
    fingers(0, OPEN, 0.4);
    fingers(1, OPEN, 0.4);
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i];
      q.len = mix(1.15, 1.5, e);
      q.fx = mix(0.9 * a, -0.2, e);
      q.fz = 0.2 * (i - 1);
      gaze(i, 0, -0.55);
    }
    lids(98, 90);
    S.eyesWide = true;
    eyes({ ball: 1.12 + 0.1 * e, pupil: -0.3 - 0.3 * e });
    mouth(e > 0.3 ? M.cavern : M.oh);
    G.curl = 0.8;
    G.tailUp = 0.5;
    G.wag = 0.06 * Math.sin(t * 9);
    if (u < 0.09) S.snap = true;
  }
  /** Up the string: both hands clamped round it, and everything below them left behind. */
  function onString(w: World, u: number) {
    const h = w.hero,
      f = h.face,
      t = S.clock,
      tug = inAndOut(u, 0, 0.05, 0.16, 0.3),
      fly = inAndOut(u, 0.12, 0.26, 0.85, 1.05),
      stop = sstep(0.92, 1.08, u),
      z = Math.sin(t * 21);
    if (u < 0.09 || (stop > 0 && stop < 0.6)) S.snap = true;
    G.yaw = f * 0.22;
    G.sy = 1 + 0.12 * tug + 0.5 * fly - 0.22 * stop;
    G.taper = 0.6 * fly;
    G.belly = 0.1 * stop;
    G.y = -0.9 * tug - 1.1 * fly + 0.5 * stop;
    G.side = 0.07 * z * fly;
    G.str = 0.16 * fly;
    G.strA = Math.PI / 2;
    const up = mix(5.5, 5.0, stop);
    S.eyesWide = true;
    pin(0, -0.12, up, 1.75, [0.75, 0.35, -0.5], [0.3, 0, -1]);
    pin(1, 0.16, up + 1.0, 1.75, [-0.75, 0.35, -0.5], [-0.3, 0, -1]);
    fingers(0, FIST, -0.45);
    fingers(1, FIST, -0.45);
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i];
      q.len = 1 - 0.2 * fly + 0.35 * stop;
      q.fz = (i - 1) * (0.3 + 0.75 * fly) + 0.12 * Math.sin(t * 23 + i * 2) * fly;
      q.fx = 0.1;
      gaze(i, 0.15 * (i - 1) + f * 0.2, stop ? 0.6 : fly > 0.3 ? -0.6 : 0.6);
    }
    lids(90, 86);
    eyes({ ball: 1.18, pupil: -0.55 + 0.3 * stop });
    if (stop > 0.5) mouth(M.smile);
    else mouth(M.cavern, 0.35 + 0.65 * fly);
    G.tongue.up = 0.3 * fly;
    G.tongue.ws = 0.5 * z * fly;
    G.curl = 1 - 0.75 * fly;
    G.stiff = 0.7 * fly;
    G.tailUp = -1.5 * fly + 0.4 * stop;
    G.tailLen = 1 + 0.35 * fly;
    G.tailWave = 0.5 * z * fly;
  }

  return { hauling, pouring, onString };
}
