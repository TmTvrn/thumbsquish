/** Standing about: fretting, noticing things, saying hello, and what he does when nobody asks anything of him. */
import type { Hero, World } from '../../core/world';
import { POT_PINCHES } from '../../rules/tuning';
import { sstep } from '../body/skeleton.js';
import { L, M, R } from './performance.js';
import type { Looking, Seen } from './looking';
import type { Teapot } from './teapot';
import { handAt, inAndOut, jitter, CLASP, FIST, OPEN, SOFT, mix, TAU } from './words';
import type { Actor, Fidget } from './state';

/** [what, for how many seconds, how often]. */
const PICKS: Fidget[] = [
  ['fret', 2.4, 3],
  ['double', 3.3, 2],
  ['scratch', 1.7, 2],
  ['hello', 5.6, 1],
  ['boing', 2.4, 2.5],
  ['radio', 4.2, 2.5],
  ['stare', 2.8, 2],
  ['vase', 3.4, 1.2],
  ['yawn', 3.6, 1],
];
/** How open his lids are when nothing is the matter: upper, lower. */
const CALM = [
  [74, 70, 74],
  [76, 78, 76],
];

export function createIdle(a: Actor, { look, overhead }: Looking, teapot: Teapot) {
  const { G, S, random, mouth, put, fingers, lids, eyes, gaze, allGaze, shake, show } = a;

  /** Friends he has said hello to. */
  const met = new Set<string>();

  /** Now and then something of his own comes over him. */
  function chooseFidget(h: Hero, dt: number) {
    if (S.fid && (S.fidFor += dt) > S.fid[1]) {
      S.fid = null;
      S.nextFid = 1.2 + random() * (S.idleFor > 9 ? 1 : 2.4);
    }
    if (!S.fid && (S.nextFid -= dt) < 0 && !h.look) {
      let r = random() * 17.2;
      S.fid = PICKS.find((p) => (r -= p[2]) < 0) ?? PICKS[0];
      if (S.idleFor < 5 && ['hello', 'vase', 'yawn', 'radio'].includes(S.fid[0])) S.fid = PICKS[S.nearKind ? 0 : 2];
      if (S.lastFid === S.fid) S.fid = PICKS[4];
      S.lastFid = S.fid;
      S.fidFor = 0;
    }
  }
  /** Weight to one side, one hand holding the other. `b` breathes. */
  function atRest(h: Hero, b: number, t: number) {
    G.yaw = h.face * 0.26;
    G.sy = 1 + 0.02 * b;
    G.chest = 0.03 * b;
    G.side = 0.05 * h.face;
    put(0, L.wring);
    put(1, R.wring);
    const wr = 0.5 + 0.5 * Math.sin(t * 0.9),
      c = Math.sin(t * 9);
    for (let q = 0; q < 2; q++) {
      G.arm[q].p[1] += 0.07 * wr * (q ? -c : c);
      fingers(q, CLASP, -0.5);
    }
    G.stalk[0].fz = 0.03 * Math.sin(t * 1.3);
    G.stalk[1].fz = 0.04 * Math.sin(t * 1.1 + 1);
    G.stalk[2].fz = 0.03 * Math.sin(t * 1.5 + 2);
    G.curl = 1 + 0.05 * Math.sin(t * 1.7);
  }
  /** He has seen something. */
  function noticing(it: Seen, t: number) {
    const u = S.targetFor,
      s = Math.sign(it.x) || 1,
      near = it.kind;
    G.stalk.forEach((q, i) => {
      const on = sstep([0, 0.34, 0.17][i], [0.1, 0.44, 0.27][i], u);
      q.fz += s * 0.3 * on;
      q.len += 0.16 * on;
      G.eye[i].ball += 0.1 * on;
    });
    if (near === 'finial') {
      G.sy *= 0.9;
      G.side = -s * 0.14;
      eyes({ pupil: -0.5, up: 90, lo: 86 });
      mouth(M.press);
      put(0, L.hug);
      put(1, R.hug);
      shake(t, 0.8);
    } else if (near === 'print' || near === 'friend' || near === 'look') {
      G.side = s * 0.16;
      G.sy *= 1.05;
      eyes({ pupil: near === 'print' ? 0.45 : 0.28 });
      mouth(near === 'print' ? M.oh : M.catch);
      if (near === 'print') {
        put(1, handAt(1, 0.35, 2.0, 1.7, [-0.7, 0.6, 0.2], [0, 0, -1]));
        fingers(1, SOFT, 0);
      }
    } else if (near === 'needle' || near === 'wire') {
      G.side = -s * 0.16;
      eyes({ pupil: -0.35 });
      mouth(M.press);
    }
  }
  /** Somebody! He shoots up, stares, and then remembers how to say hello. */
  function greeting(h: Hero, it: Seen | null, dt: number) {
    if (it?.kind === 'friend' && !met.has(it.id) && Math.abs(it.x) < 4) {
      met.add(it.id);
      S.greetFor = 0;
      S.fid = null;
    }
    if (S.greetFor === undefined || S.greetFor >= 1.7) return;
    const u = (S.greetFor += dt),
      s = Math.sign(it?.x ?? 0) || h.face,
      up = inAndOut(u, 0, 0.09, 0.45, 0.7),
      wv = inAndOut(u, 0.6, 0.75, 1.5, 1.7),
      j = s > 0 ? 1 : 0;
    if (u < 0.1) S.snap = true;
    S.eyesWide = true;
    G.sy *= 1 + 0.32 * up;
    G.stalk.forEach((q) => {
      q.len += 0.45 * up;
    });
    lids(90, 86);
    eyes({ ball: 1 + 0.35 * up, pupil: mix(0.35, -0.5, up) });
    mouth(up > 0.5 ? M.oh : M.smile);
    G.side = s * 0.16 * wv;
    if (wv > 0.1) {
      const c = Math.sin(u * 19);
      put(
        j,
        handAt(j, (j ? 1 : -1) * (2.7 + 0.5 * c), 3.7, 1.0, [(j ? 1 : -1) * (0.15 + 0.45 * c), 0.95, 0.1], [0, 0, 1], {
          raise: 0.4,
          out: 0.6,
        }),
      );
      fingers(j, OPEN, 0.5);
    }
  }
  function idle(w: World, dt: number, k: number) {
    const h = w.hero,
      t = S.clock,
      b = Math.sin((t * 3.4) / k ** 0.4),
      nervous = (POT_PINCHES - h.size) / 4;
    S.idleFor += dt;
    chooseFidget(h, dt);
    atRest(h, b, t);
    const it = look(w, dt, k, true);
    lids(CALM[0], CALM[1], 0.3);
    S.nearKind = it?.kind ?? null;
    if (it && S.targetFor < 6 && !S.fid) noticing(it, t);
    greeting(h, it, dt);
    if ((!it || it.kind === 'hint' || it.kind === 'check') && !S.fid && S.idleFor > 1.1) {
      const o = overhead(w);
      if (o && S.sought !== o.id + h.on) {
        S.sought = o.id + h.on;
        S.fid = ['seek', 3.4, 0];
        S.fidFor = 0;
        S.seekAt = o.x;
      }
    }
    if (nervous > 0.4) {
      G.sy *= 1 + 0.03 * Math.sin(t * 11);
      shake(t, 0.35 * nervous);
      eyes({ pupil: G.eye[0].pupil - 0.12 * nervous });
    }
    if (S.fid) FIDGETS[S.fid[0]](S.fidFor, t, h);
  }
  /** Little things he does when he is left alone: seconds into it, his clock, and he. The first four are pieces of his old performance (performance.js). */
  const FIDGETS: Record<string, (u: number, t: number, h: Hero) => void> = {
    fret: (u) => show(u),
    double: (u) => show(2.4 + u),
    scratch: (u) => show(11.4 + u),
    hello: (u) => show(12.7 + Math.min(u, 5.5)),
    /** Up there. On tiptoe, one arm, all three eyes: no. He looks about for something to stand on, and at us. */
    seek(u, _t, h) {
      const r = inAndOut(u, 0.1, 0.3, 1.45, 1.6),
        no = inAndOut(u, 1.6, 1.75, 2.9, 3.3),
        s = Math.sign(S.seekAt) || h.face,
        hop = Math.max(0, Math.sin((u - 0.4) * 11)) * inAndOut(u, 0.4, 0.45, 1.3, 1.4),
        j = s > 0 ? 1 : 0;
      G.sy *= 1 + (0.3 + 0.12 * hop) * r - 0.14 * no;
      G.y += 0.35 * hop;
      G.side += s * 0.1 * r;
      G.stalk.forEach((q, i) => {
        q.len += [0.2, 0.6, 0.25][i] * r;
        q.fx -= 0.2 * r;
        q.fz += no * [-0.3, 0, 0.3][i];
      });
      S.eyesWide = r > 0.5;
      if (r > 0.3) {
        put(
          j,
          handAt(j, j ? 0.7 : -0.6, 4.9 + 0.7 * hop, 0.7, [s * 0.1, 0.99, 0], [0, 0, 1], { raise: 0.6, out: 0.4 }),
        );
        fingers(j, hop > 0.4 ? FIST : OPEN, 0.4);
        put(1 - j, 1 - j ? R.hang : L.hang);
        lids(90, 86);
        allGaze(s * 0.1, 0.62);
        mouth(M.press);
      } else if (no > 0.3) {
        put(0, L.puff);
        put(1, R.puff);
        fingers(0, OPEN, 0.4);
        fingers(1, OPEN, 0.4);
        mouth(M.sag);
        lids(66, 74, 0.6);
        const c = u < 2.0 ? -1 : u < 2.35 ? 1 : 0;
        gaze(0, c * 0.8, -0.35);
        gaze(2, c * 0.8, -0.35);
        gaze(1, u < 2.35 ? -c * 0.5 : 0, u < 2.35 ? -0.3 : 0.05);
      }
    },
    /** He presses his own tall eye down like a button. It comes back up. */
    boing(u) {
      const dn = inAndOut(u, 0.35, 0.75, 1.25, 1.3),
        reach = inAndOut(u, 0.05, 0.35, 1.28, 1.5),
        back = u > 1.28 ? Math.exp(-(u - 1.28) * 2.6) * Math.cos((u - 1.28) * 17) : 0;
      put(0, { ...handAt(0, -0.9, 5.3 - 1.75 * dn, 1.0, [0.8, 0.35, 0.1], [0.2, -0.95, 0], { raise: 0.3, out: 0.9 }) });
      if (u > 1.4) put(0, L.wring);
      fingers(0, reach > 0.5 ? OPEN : SOFT, 0.1);
      G.stalk[1].len = 1 - 0.62 * dn + 0.5 * back;
      G.sy *= 1 - 0.14 * dn + 0.05 * back;
      G.eye[1].s = 1 - 0.2 * dn + 0.22 * back;
      gaze(1, 0, u < 1.25 ? -0.1 : 0);
      G.eye[1].up = mix(72, 24, dn);
      G.eye[1].lo = mix(76, 34, dn);
      gaze(0, 0.55, 0.45 - 0.6 * dn + 0.4 * back);
      gaze(2, -0.55, 0.45 - 0.6 * dn + 0.4 * back);
      if (u > 1.3) {
        G.eye[1].ball = 1.3;
        G.eye[1].pupil = -0.4;
        mouth(M.smile, 0.9);
      } else mouth(M.press);
    },
    /** The tune from the studio's radio gets into him. */
    radio(u, t) {
      const on = inAndOut(u, 0.1, 0.5, 3.6, 4.1),
        c = t * TAU * 1.05,
        s = Math.sin(c),
        hit = Math.abs(Math.cos(c));
      G.side += 0.24 * s * on;
      G.bow = -0.1 * s * on;
      G.sy *= 1 - 0.12 * hit * on;
      put(0, handAt(0, -1.75, 1.5 + 0.55 * s, 1.0, [-0.6, 0.7, 0.3], [0, -0.8, 0.5]));
      put(1, handAt(1, 1.9, 1.5 - 0.55 * s, 1.1, [0.65, 0.65, 0.3], [0, -0.8, 0.5]));
      fingers(0, SOFT, 0.2);
      fingers(1, SOFT, 0.2);
      G.stalk.forEach((q, i) => {
        q.fz += -0.34 * Math.sin(c - 0.7 - i * 0.4) * on;
      });
      lids([20, 14, 20], [44, 40, 44], 0.4);
      const p = u > 2.1 && u < 2.8;
      if (p) {
        G.eye[0].up = 84;
        gaze(0, 0, 0);
      }
      mouth(M.smile, 0.7);
      G.wag = 0.35 * s;
      G.curl = 0.9 + 0.1 * hit;
    },
    /** Two of them play who blinks first; the tall one is the referee. */
    stare(u, t) {
      const go = inAndOut(u, 0.1, 0.3, 2.3, 2.5);
      G.stalk[0].fz += 0.34 * go;
      G.stalk[2].fz -= 0.36 * go;
      G.stalk[1].len += 0.2 * go;
      gaze(0, 1.0 * go, 0.12);
      gaze(2, -1.0 * go, -0.08);
      gaze(1, u < 0.9 ? -0.45 : u < 1.6 ? 0.45 : u < 2.0 ? -0.3 : 0, -0.5 * go);
      G.eye[0].ball = G.eye[2].ball = 1 + 0.25 * go;
      G.eye[0].up = G.eye[2].up = G.eye[0].lo = G.eye[2].lo = 88;
      if (u > 1.9 && u < 2.1) {
        G.eye[2].up = -6;
        G.eye[2].lo = 6;
      }
      if (u > 2.05) {
        G.eye[0].lo = 40;
        mouth(M.smirk);
      }
      shakeEye(0, t, go);
      shakeEye(2, t, go);
    },
    vase(u, t) {
      if (u < 2.7) teapot(u, t);
      else {
        G.sy *= 0.9;
        mouth(M.sag);
        lids(50, 60, 0.5);
      }
    },
    yawn(u) {
      const o = inAndOut(u, 0.3, 1.0, 1.7, 2.1),
        d = inAndOut(u, 2.0, 2.6, 3.2, 3.25);
      G.sy *= 1 + 0.2 * o - 0.18 * d;
      G.side += 0.1 * d;
      mouth(M.scream, o);
      mouth(M.sag, d);
      lids(
        [70 - 72 * Math.max(o, d), 72 - 74 * Math.max(o * 0.8, d), 72 - 76 * Math.max(o, sstep(2.3, 2.9, u))],
        [60 - 50 * o, 60 - 50 * o, 60 - 50 * o],
        0.5,
      );
      G.stalk.forEach((q, i) => {
        q.fz += 0.4 * d * (i - 0.6);
        q.fx += 0.4 * d;
        q.len += 0.2 * o - 0.15 * d;
      });
      put(0, o > 0.3 ? handAt(0, -0.55, 2.0, 1.9, [0.6, 0.75, 0.1], [0, 0, -1]) : L.hang);
      put(1, R.hang);
      if (u > 3.25) {
        G.sy *= 1.12;
        lids(90, 88);
        eyes({ pupil: -0.5, ball: 1.15 });
        mouth(M.oh);
      }
    },
  };
  const shakeEye = (i: number, t: number, a: number) => {
    G.stalk[i].fz += 0.03 * a * jitter(t, i);
  };
  return { idle };
}
