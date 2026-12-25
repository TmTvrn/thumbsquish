/** What he does when the story asks (hero.act). */
import type { Hero, World } from '../../core/world';
import { delta } from '../../core/geometry';
import { sstep } from '../body/skeleton.js';
import { L, M, R } from './performance.js';
import type { Looking } from './looking';
import type { Teapot } from './teapot';
import { handAt, inAndOut, CLASP, POINT, FIST, OPEN, SOFT, LIMP, mix } from './words';
import type { Actor } from './state';

/** When each eye bends in to look, goes down to see what he has got there, and is up again (in `asked`). */
const ASK_IN = [0.06, 0.3, 0.18],
  ASK_DOWN = [1.44, 1.25, 1.62],
  ASK_UP = [2.74, 2.62, 2.84];
/** One beat of a scene: seconds into it, the clock, and which side (1 or -1) the one he plays it to is on. */
interface Scene {
  u: number;
  t: number;
  s: number;
  h: Hero;
  w: World;
  dt: number;
  k: number;
}

export function createStory(
  a: Actor,
  look: Looking['look'],
  idle: (w: World, dt: number, k: number) => void,
  teapot: Teapot,
) {
  const { G, S, mouth, put, pin, fingers, lids, eyes, stalks, gaze, allGaze, shake, pancake } = a;

  /** Somebody shows him a hollow, and then points at him. s: which side the friend is on. The whole game is in these three seconds. */
  function asked({ u, t, s, w, dt, k }: Scene) {
    const b = Math.sin(t * 3.4),
      n = s > 0 ? 1 : 0,
      o = 1 - n,
      jolt = inAndOut(u, 0.88, 0.94, 1.12, 1.35),
      down = sstep(1.2, 1.4, u) * (1 - sstep(2.62, 2.74, u)),
      pats = u >= 1.9 && u < 2.62,
      me = sstep(2.64, 2.8, u);
    S.eyesWide = u > 0.8;
    look(w, dt, k, false);
    G.yaw = s * mix(0.42, 0.16, Math.max(down, 0));
    G.sy = 1.02 + 0.02 * b;
    G.side = s * 0.2 * sstep(0.05, 0.3, u) * (1 - sstep(0.88, 0.95, u));
    put(0, L.wring);
    put(1, R.wring);
    fingers(0, CLASP, -0.5);
    fingers(1, CLASP, -0.5);
    lids(86, 84);
    eyes({ pupil: 0.3 });
    mouth(M.catch);
    for (let i = 0; i < 3; i++) {
      const q = G.stalk[i],
        on = sstep(ASK_IN[i], ASK_IN[i] + 0.1, u) * (1 - down);
      q.fz += s * 0.34 * on * (1 - jolt);
      q.len += 0.22 * on;
      if (on < 0.5 && u < 0.6) gaze(i, 0, 0);
    }
    if (u >= 0.88 && u < 0.97) S.snap = true;
    if (jolt > 0) {
      // that finger means him
      G.side = -s * 0.3 * jolt;
      G.lean = -0.25 * jolt;
      G.sy += 0.16 * jolt;
      eyes({ ball: 1 + 0.25 * jolt, pupil: mix(0.3, -0.5, jolt) });
      lids(90, 88);
      if (jolt > 0.5) mouth(M.oh);
      for (let i = 0; i < 3; i++) {
        G.stalk[i].fz -= s * 0.4 * jolt;
        G.stalk[i].len += 0.2 * jolt;
      }
      if (jolt > 0.4)
        for (let j = 0; j < 2; j++) {
          put(
            j,
            handAt(j, (j ? 1 : -1) * 2.0, 2.7, 1.3, [(j ? 1 : -1) * 0.25, 0.95, 0.1], [0, 0, 1], {
              raise: 0.3,
              out: 0.5,
            }),
          );
          fingers(j, OPEN, 0.45);
        }
    }
    for (let i = 0; i < 3; i++)
      if (u > ASK_DOWN[i] && u < ASK_UP[i]) {
        // and down they go, one after the other, to see what he has got there
        const q = G.stalk[i];
        q.fx = 0.42;
        q.fz = 0.16 * (i - 1);
        q.len = i === 1 ? 1.1 : 0.9;
        gaze(i, -0.32 * (i - 1), -0.62);
        const e = G.eye[i];
        e.up = 100;
        e.lo = 92;
        e.pupil = 0.2;
        e.ball = 1.16;
      }
    if (down > 0.5) {
      mouth(M.press);
      G.lean = -0.12;
      G.sy = 1.16;
      if (!pats) {
        put(0, handAt(0, -2.1, 1.7, 1.1, [-0.6, -0.1, 0.7], [0.2, 0.4, 0.9]));
        put(1, handAt(1, 2.2, 1.7, 1.1, [0.6, -0.1, 0.7], [-0.2, 0.4, 0.9]));
        fingers(0, SOFT, 0.3);
        fingers(1, SOFT, 0.3);
      }
    }
    if (pats) {
      // pat, pat, pat. It wobbles. It is all there is of him, and it goes all the way round
      const c = (u - 1.9) / 0.24,
        j = Math.floor(c) % 2,
        q = c % 1,
        hit = q < 0.5 ? 1 : 0;
      G.belly = hit ? 0.02 : 0.16;
      G.sy *= hit ? 0.95 : 1.05;
      G.side = (j ? 1 : -1) * (hit ? 0.1 : -0.14);
      G.twist = (j ? -1 : 1) * 0.2 * (hit ? 1 : -1);
      G.gulp = 0.26;
      G.gulpAt = mix(0.12, 0.62, sstep(0, 3, c));
      pin(0, hit && !j ? -0.85 : -2.1, hit && !j ? 1.75 : 2.3, hit && !j ? 2.9 : 3.0, [0.8, -0.25, 0.1], [0.3, 0, -1]);
      pin(1, hit && j ? 0.9 : 2.2, hit && j ? 1.75 : 2.3, hit && j ? 2.9 : 3.0, [-0.8, -0.25, 0.1], [-0.3, 0, -1]);
      fingers(0, SOFT, 0.35);
      fingers(1, SOFT, 0.35);
      mouth(j ? M.fret : M.press);
      if (hit) S.snap = true;
    }
    if (me > 0) {
      // me?
      G.sy = 1.06 + 0.1 * me + 0.02 * b;
      G.side = -s * 0.08;
      G.roll = -s * 0.12 * me;
      G.lean = -0.12 * me;
      pin(o, (o ? 1 : -1) * 0.8, 1.7, 2.95, [(o ? -1 : 1) * 0.9, 0.1, -0.35], [0, 0.3, -1]);
      fingers(o, POINT, 0.0);
      put(n, handAt(n, (n ? 1 : -1) * 2.35, 2.1, 1.3, [(n ? 1 : -1) * 0.75, 0.3, 0.55], [0, 0.95, 0.25]));
      fingers(n, OPEN, 0.4);
      eyes({ ball: 1.12, pupil: 0.35 });
      lids([66, 92, 78], [84, 90, 86], -0.35);
      mouth(M.oh, 0.75);
      stalks({ len: [0.95, 1.3, 1.05], fx: -0.05 });
      if (u > 2.95) gaze(o ? 2 : 0, 0, 0.05);
    }
  }
  /** The thumb has gone up. One eye, another, the tall one; they find each other, then they find the child. It was the child! And everything in him shines. */
  function finding(u: number, t: number) {
    const at = (a: number, b: number) => sstep(a, b, u),
      G0 = G.stalk,
      seen = at(2.5, 2.66),
      glad = at(2.75, 3.25),
      up = 0.3 + 0.12 * glad;
    if (u > 1.12) gaze(0, u < 1.3 ? -0.75 : u < 1.55 ? 0.8 : u < 2.05 ? 0.95 : 0.62, u < 1.55 ? 0 : 0.18); // the first one looks left, right: anybody?
    if (u > 1.5) gaze(2, u < 1.75 ? -0.95 : u < 2.05 ? -0.4 : -0.7, u < 1.95 ? 0.05 : 0.45); // oh, you. And where is...
    if (u > 2.04) gaze(1, u < 2.22 ? -0.5 : u < 2.36 ? 0.5 : 0, -0.55); // here. All there? All there
    if (u > 2.4) {
      // the tall one first, the others after it
      gaze(1, 0.12, up);
      if (u > 2.5) gaze(0, 0.16, up);
      if (u > 2.58) gaze(2, 0.06, up);
      const start = (a: number) => Math.exp(-Math.max(0, u - a) * 6) * (u > a ? 1 : 0);
      [2.5, 2.4, 2.58].forEach((a, i) => {
        const e = G.eye[i],
          b = start(a);
        if (u < a) return;
        e.pupil = mix(-0.55, 0.65, sstep(a + 0.22, a + 0.75, u));
        e.ball = 1.02 + 0.22 * b + 0.12 * glad;
        e.up = 90;
        e.lo = mix(88, 66, glad);
        G0[i].len += 0.3 * b + 0.1 * glad;
        G0[i].fz += 0.07 * glad * Math.sin(t * 6 + i * 1.3);
      });
      mouth(M.oh, seen * (1 - glad));
      mouth(M.smile, glad);
      G.sy = mix(0.36, 0.7, glad) + 0.03 * glad * Math.sin(t * 9);
      G.belly = 0.24 * glad;
      G.str = 0.1 * glad;
      G.mouth.xl += 0.12 * glad;
      G.mouth.xr += 0.12 * glad;
      G.wag = 0.45 * glad * Math.sin(t * 9);
      S.eyesWide = true;
    }
  }
  /** Flat in his bed: asleep, waking up, or found squished by the thumb. The eyes come up one at a time. */
  function inBed(name: 'asleep' | 'wake' | 'squished', { u, t, w, dt, k }: Scene) {
    const grin = name === 'squished',
      sleep = name === 'asleep',
      T = sleep ? [99, 99, 99] : grin ? [1.0, 1.95, 1.4] : [0.35, 0.85, 1.4],
      br = Math.sin(t * 1.5),
      upAt = grin ? 99 : 2.7;
    pancake(sleep ? 0.42 + 0.06 * br : 0.36);
    G.yaw = 0.1;
    G.belly = sleep ? 0.06 * br : 0;
    stalks({ len: [0.25, 0.25, 0.25], fx: 0.35 });
    if (sleep) {
      G.wag = 0.12 * br;
      G.tailUp = 0.05 * br;
    }
    lids(-6, 6);
    G.curl = 1.12;
    G.tailUp = -0.05;
    if (grin) {
      G.curl = 0.75;
      G.stiff = 0.2;
    }
    G.eye.forEach((e, i) => {
      const p = u - T[i];
      if (p < 0) {
        e.size = grin ? 0.06 : 0.46;
        if (sleep || !grin) {
          e.size = 0.82;
          G.stalk[i].len = 0.28 + (sleep ? 0.12 * Math.max(0, Math.sin(t * 1.5 - 0.5 - i * 0.5)) : 0);
          G.stalk[i].fz = [-0.35, 0.05, 0.5][i];
          if (sleep && i === 0 && u % 5 > 4.3) {
            e.up = 4 + 8 * Math.abs(Math.sin(u * 9));
          }
          return;
        }
        G.stalk[i].len = 0.02;
        return;
      } // bonk
      const b = Math.exp(-p * 5) * Math.cos(p * 21);
      e.size = 1;
      G.stalk[i].len = 1.05 + 0.75 * b;
      G.stalk[i].fx = 0;
      G.stalk[i].fz = [-0.3, 0, 0.32][i];
      e.s = 1 + 0.3 * b;
      e.up = p > 0.09 ? 86 : -6;
      e.lo = p > 0.09 ? 84 : 6;
      e.ball = 1 + 0.2 * Math.max(0, b);
      e.pupil = -0.2;
    });
    if (grin) {
      finding(u, t);
      return;
    }
    const l = u - T[2];
    if (!sleep && l > 0.35) {
      // they look at each other, then at us
      const q = l - 0.35;
      gaze(0, q < 0.8 ? 0.8 : 0, 0.1);
      gaze(1, q < 0.4 ? -0.6 : q < 0.8 ? 0.6 : 0, q < 0.8 ? -0.35 : 0);
      gaze(2, q < 0.8 ? -0.8 : 0, 0.1);
    }
    if (u > upAt && !sleep) {
      const q = sstep(upAt, upAt + 0.25, u);
      G.sy = mix(0.36, 1.12 - 0.12 * sstep(3.1, 3.6, u), q);
      put(0, L.puff);
      put(1, R.puff);
      if (u > 3.5) {
        put(0, L.scratch);
        put(1, R.hang);
      }
      fingers(0, OPEN, 0.4);
      fingers(1, OPEN, 0.4);
      mouth(M.oh);
      G.belly = 0;
      if (u > 3.4) lids([84, 60, 74], 70, 0.6);
      if (u > 4.4) {
        idle(w, dt, k);
      }
    }
  }
  const SCENES: Record<string, (scene: Scene) => void> = {
    asleep: (scene) => inBed('asleep', scene),
    wake: (scene) => inBed('wake', scene),
    squished: (scene) => inBed('squished', scene),
    asked,
    pretend({ u, t }) {
      S.nearKind = null;
      teapot(u, t);
    },
    peek({ u, s, h, w, dt, k }) {
      const c = u % 3.4,
        up = inAndOut(c, 0.4, 0.55, 2.2, 2.35),
        b2 = inAndOut(c, 1.1, 1.2, 2.0, 2.1);
      G.yaw = s * 0.2;
      G.sy = 0.56;
      pin(0, -1.35, 1.25, 1.95, [0.1, 0.3, -0.9], [0, -0.95, -0.2]);
      pin(1, 1.45, 1.25, 1.95, [-0.1, 0.3, -0.9], [0, -0.95, -0.2]);
      fingers(0, FIST, 0.2);
      fingers(1, FIST, 0.2);
      G.stalk[1].len = 0.5 + 1.25 * up;
      G.stalk[0].len = 0.45 + 0.35 * b2;
      G.stalk[2].len = 0.45 + 0.2 * b2;
      stalks({ fz: [-0.1, s * 0.3 * up, 0.1] });
      look(w, dt, k, true);
      gaze(1, h.look ? G.eye[1].yaw : c < 1.3 ? s * 0.9 : -s * 0.7, 0.05);
      lids([40 + 40 * b2, 86, 40 + 40 * b2], [60, 84, 60], 0.4);
      eyes({ pupil: -0.3 });
      mouth(M.clamp);
      G.curl = 1.1;
    },
    /** He fits. He has never fitted anywhere. */
    home({ t }) {
      const e = sstep(0.1, 0.8, t),
        sigh = 0.5 - 0.5 * Math.cos(t * 1.9);
      G.yaw = 0;
      G.sy = 1.02 - 0.05 * sigh;
      put(0, handAt(0, -2.3, 2.9, 0.5, [-0.8, 0.2, 0.5], [0, -0.8, 0.5]));
      put(1, handAt(1, 2.35, 2.85, 0.5, [0.8, 0.2, 0.5], [0, -0.8, 0.5]));
      fingers(0, SOFT, 0.3);
      fingers(1, SOFT, 0.3);
      const up = t > 1.7 && t < 5.5;
      stalks({ len: up ? 1.2 : 1, fx: up ? -0.25 : 0.05, fz: [-0.42, 0.06 * Math.sin(t * 1.1), 0.42] });
      allGaze(0.25 * Math.sin(t * 0.7), up ? 0.55 : -0.1);
      lids(t < 0.5 ? 92 : up ? 78 : mix(56, 40, sigh), t < 0.5 ? 86 : 64, 0.35);
      eyes({ pupil: 0.3 * e });
      mouth(t < 0.5 ? M.oh : M.smile);
    },
    wonder({ t, s, h, w, dt, k }) {
      const b = Math.sin(t * 2.2);
      G.yaw = s * 0.3;
      G.sy = 1.18 + 0.03 * b;
      G.lean = -0.22;
      G.side = -s * 0.06;
      G.chest = 0.08;
      put(0, L.hang);
      put(1, R.heart);
      fingers(0, LIMP, 0.3);
      fingers(1, SOFT, 0.1);
      stalks({ len: [1.35, 1.5, 1.4], fx: -0.25, fz: [-0.3, 0.04 * b, 0.3] });
      if (h.look) look(w, dt, k, false);
      else allGaze(s * 0.35, 0.55);
      lids(90, 86, 0.3);
      eyes({ pupil: [0.6, 0.65, 0.6], ball: 1.16 });
      mouth(M.oh);
      G.tailUp = 0.2;
      G.curl = 0.85;
    },
    gift({ u, t, s, h, w, dt, k }) {
      const g = sstep(0, 0.4, u),
        b = Math.sin(t * 5);
      G.yaw = s * 0.72;
      G.side = s * 0.3 * g;
      G.sy = 1.0 + 0.03 * b;
      pin(0, s * 2.35, 2.05 + 0.08 * b, 0.95, [s * 0.85, 0.25, 0.3], [0, 0.95, 0.2]);
      pin(1, s * 2.45, 1.9 + 0.08 * b, 1.55, [s * 0.85, 0.25, 0.1], [0, 0.95, 0.1]);
      fingers(0, SOFT, 0.1);
      fingers(1, SOFT, 0.1);
      stalks({ fz: [-0.1, 0, 0.12].map((q) => q + s * 0.12), len: 1.1 });
      if (h.look) look(w, dt, k, false);
      else allGaze(s * 0.7, 0.1);
      if (u % 2.6 > 1.6 && u % 2.6 < 2.1) gaze(0, s * 0.4, -0.5);
      lids(84, 70, 0.75);
      eyes({ pupil: 0.55 });
      mouth(M.smile, 0.75);
      G.wag = -0.2;
      G.curl = 0.9;
    },
    cheer({ t }) {
      const c = t * 2.1,
        q = c % 1,
        a = Math.floor(c) % 2,
        hop = Math.max(0, Math.sin(q * Math.PI * 1.25));
      G.yaw = (a ? 1 : -1) * 0.22;
      G.y = 1.5 * hop;
      G.sy = q < 0.12 ? 0.62 : q > 0.8 ? 0.72 : 1.28;
      G.side = (a ? 1 : -1) * 0.16 * hop;
      const wide = (G.eyeK - 1) * 1.1;
      put(0, handAt(0, -1.95 - wide, a ? 4.4 : 3.5, 0.9, [-0.35, 0.93, 0.1], [0, 0, 1], { raise: 0.5, out: 0.5 }));
      put(1, handAt(1, 2.15 + wide, a ? 3.5 : 4.4, 1.0, [0.4, 0.9, 0.1], [0, 0, 1], { raise: 0.5, out: 0.6 }));
      fingers(0, OPEN, 0.5);
      fingers(1, OPEN, 0.5);
      stalks({ len: 1.1 + 0.25 * hop, fz: [-0.35, 0, 0.35] });
      allGaze(0, 0.1);
      {
        const wink = c % 6;
        lids([90, 90, 90], [74, 78, 72], 0.4);
        if (wink > 5 && q > 0.8) lids([60, 90, 60], [30, 70, 30], 0.6);
      }
      S.eyesWide = true;
      eyes({ pupil: 0.6, ball: 1.14 });
      mouth(M.smile);
      mouth(M.scream, 0.35);
      G.curl = 0.6;
      G.tailUp = 0.4;
      G.wag = 0.5 * Math.sin(t * 13);
    },
    /** Under somebody's foot, and now on it. */
    pressed({ u }) {
      pancake(u < 0.09 ? 0.24 : 0.32);
      S.snap = u < 0.1;
      put(0, L.flop);
      put(1, R.flop);
      fingers(0, OPEN, 0.6);
      fingers(1, OPEN, 0.55);
      stalks({ len: 0.5, fz: [-0.6, 0.05, 0.65], fx: 0.6 });
      allGaze(u % 0.7 < 0.35 ? -0.6 : 0.6, 0.1);
      lids(88, 84);
      eyes({ pupil: -0.5, ball: 1.15 });
      if (S.bulk > 0) {
        // there is so much of him that only his eyes can get out: they squeeze out toward us
        // (a sole lies just over him: out to the sides and forward, not up)
        stalks({ len: [1.4, 0.9, 1.4], fz: [-0.95, 0.05, 0.95], fx: [0.7, 1.2, 0.7] });
        for (const e of G.eye) e.pitch = 0.45;
        S.eyesWide = true;
        eyes({ ball: [1.45, 1.3, 1.5] });
      }
      mouth(M.flat);
      G.curl = 0.6;
    },
    sad({ u, t, s }) {
      const b = Math.sin(t * 1.6),
        sniff = inAndOut(u % 3.2, 2.5, 2.6, 2.7, 2.95);
      G.yaw = -s * 0.15;
      G.sy = 0.78 + 0.02 * b + 0.07 * sniff;
      G.taper = -0.22;
      G.belly = 0.1;
      G.lean = 0.16;
      put(0, handAt(0, -1.35, 0.5, 1.3, [-0.1, -0.95, 0.3], [0.5, 0, -0.8]));
      put(1, handAt(1, 1.5, 0.45, 1.4, [0.1, -0.95, 0.3], [-0.5, 0, -0.8]));
      fingers(0, LIMP, -0.2);
      fingers(1, LIMP, -0.2);
      stalks({ len: [0.85, 0.95, 0.85], fx: [0.75, 0.6, 0.7], fz: [-0.75, -0.28, 0.75] });
      allGaze(-s * 0.15, -0.5);
      if (u % 4.4 > 3.3) gaze(0, 0, 0.15);
      lids([34, 40, 34], [70, 74, 70], 1.0);
      eyes({ pupil: 0.2 });
      mouth(M.sag);
      G.mouth.top[0] -= 0.2;
      G.mouth.top[6] -= 0.24;
      G.mouth.bot[0] -= 0.22;
      G.mouth.bot[6] -= 0.24;
      G.curl = 0.62;
      G.tailUp = -0.45;
    },
    effort({ t, s }) {
      const c = t * 1.5,
        q = c % 1,
        heave = inAndOut(q, 0.05, 0.4, 0.75, 0.95);
      G.yaw = s * 0.3;
      G.sy = 0.78 + 0.5 * heave;
      G.belly = 0.22 * (1 - heave);
      G.chest = 0.12 * heave;
      put(0, handAt(0, -1.45, 2.6 + 2.0 * heave, 1.0, [-0.2, 0.55, 0.5], [0, 0.95, 0.1], { raise: 0.2, out: 0.9 }));
      put(1, handAt(1, 1.6, 2.5 + 2.0 * heave, 1.1, [0.2, 0.55, 0.5], [0, 0.95, 0.1], { raise: 0.2, out: 1.0 }));
      fingers(0, OPEN, 0.3);
      fingers(1, OPEN, 0.3);
      stalks({ len: 0.8, fx: 0.25, fz: [-0.2, 0, 0.2] });
      allGaze(s * 0.2, 0.5);
      lids([20, 40, 14], [26, 40, 20], -1);
      eyes({ pupil: -0.3, ball: 1.1 });
      mouth(M.bite);
      G.curl = 1.15;
      shake(t, 1 + heave);
    },
    thumb({ u, t }) {
      // Melting with fear: puddles wide & flat, trembling, wilted stalks, huge eyes with pinprick pupils (sheet 2)
      const c = sstep(0.18, 1.5, u);
      G.yaw = 0;
      pancake(mix(0.95, 0.36, c));
      G.belly = 0.44 * c;
      G.taper = -0.64 * c;
      G.lean = -0.06;
      put(0, L.hug);
      put(1, R.hug);
      fingers(0, OPEN, 0.25);
      fingers(1, OPEN, 0.25);
      stalks({
        len: [1.0, 1.0, 1.0].map((q) => q * mix(1.05, 0.78, c)),
        fx: mix(-0.1, 0.42, c),
        fz: [-0.72 * c - 0.15, 0.04, 0.72 * c + 0.15],
      });
      for (let i = 0; i < 3; i++) {
        const on = u > [0.1, 0.45, 0.25][i];
        gaze(i, on ? [0.14, 0, -0.14][i] : 0, on ? 0.58 : 0);
      }
      lids(92, 90, 0.55);
      eyes({ pupil: mix(-0.25, -0.7, c), ball: mix(1.1, 1.38, c) });
      mouth(c > 0.45 ? M.gasp : M.press);
      G.curl = 0.65;
      G.tailUp = -0.35 * c;
      shake(t, 1.25 * c);
    },
    melt(scene) {
      SCENES.thumb(scene);
    },
    poker() {
      // Deadpan "uh oh" straight horizontal line mouth, blank wide eyes, stiff arms (K3 / sheet 1)
      G.yaw = 0;
      G.sy = 1.0;
      put(0, L.hang);
      put(1, R.hang);
      fingers(0, SOFT, -0.2);
      fingers(1, SOFT, -0.2);
      stalks({ len: [1, 1, 1], fx: 0, fz: [-0.22, 0, 0.22] });
      allGaze(0, 0);
      lids(88, 86, 0);
      eyes({ pupil: -0.22, ball: 1.06 });
      mouth(M.poker);
      G.tooth[0].z = G.tooth[1].z = -0.35;
      G.stiff = 0.45;
    },
    triumph({ t }) {
      // Mid-air celebratory freeze-frame flare: one fist high, beaming grin (sheet 2)
      G.yaw = 0.22 * Math.sin(t * 4);
      G.y = 0.65;
      G.sy = 1.14;
      G.chest = 0.18;
      put(0, handAt(0, -1.75, 4.45, 0.9, [-0.25, 0.96, 0.1], [0, 0, 1], { raise: 0.55, out: 0.5 }));
      fingers(0, FIST, 0.1);
      put(1, handAt(1, 2.35, 2.95, 0.9, [0.9, 0.45, 0.1], [0, 0, 1], { raise: 0.3, out: 0.6 }));
      fingers(1, OPEN, 0.55);
      stalks({ len: [1.08, 1.2, 1.12], fx: -0.05, fz: [-0.28, 0, 0.28] });
      allGaze(0, 0.1);
      lids(90, 74, 0.4);
      eyes({ pupil: 0.48, ball: 1.18 });
      mouth(M.smile);
      G.tailUp = 0.55;
      G.curl = 0.72;
    },
  };
  /** One beat of what the story asks of him (hero.act), `u` seconds into it. */
  function act(name: string, u: number, w: World, dt: number, k: number) {
    const h = w.hero,
      s = h.look ? Math.sign(delta(w.level.shells[h.shell], h.look.u, h.u)) || 1 : h.face,
      scene = SCENES[name];
    if (scene) scene({ u, t: S.clock, s, h, w, dt, k });
    else idle(w, dt, k);
  }

  return { act };
}
