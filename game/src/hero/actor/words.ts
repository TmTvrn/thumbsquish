/** src/hero/actor/words.ts: the vocabulary all his acting is written in. Directions here are the picture's: x right, y up, z to us. Arm 0 and eye 0 are on the picture's left. */
import { ARMS, VF, VR, VT, dot, mul, sstep, sub, unit, v3 } from '../rigdef.js';
import { L, M, R, arm, type base } from '../show.js';
import { qFrame } from '../rig.js';

export type Pose = ReturnType<typeof base>;
type Arm = Pose['arm'][number];
type Vec = number[];

export const TAU = Math.PI * 2;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** One of his units on the screen: he was sculpted five times too big. */
export const MODEL = 0.2;
/** Little things the effects should know: he has just torn himself loose from the glaze; the teapot spills a drop. */
export const SIGNS = { tug: false, pour: false };
/** 0 before a, 1 from b to c, 0 again after d. */
export const inAndOut = (u: number, a: number, b: number, c: number, d: number) =>
  sstep(a, b, u) * (1 - sstep(c, d, u));
export const jitter = (t: number, k: number) => Math.sin(t * 71 + k * 2.3) * 0.6 + Math.sin(t * 113 + k * 5.1) * 0.4;

// ---- how far each of three fingers is bent
export const POINT = [0.0, 1.0, 1.1],
  CLASP = [0.9, 0.95, 1],
  FIST = [1.05, 1.1, 1.15],
  OPEN = [-0.12, -0.16, -0.1],
  SOFT = [0.35, 0.4, 0.45],
  LIMP = [0.45, 0.55, 0.4];
/** Lids are tilted by this much of the tilt asked for: the outer two against each other. */
export const TILT = [1, 0.4, -1];

// one of two sheets of paper that are used again: hand it to put() at once
const SHEET = [0, 1].map((k) => ({ ...L.hang, ...arm(k, 320, 320, 1, [1, 0, 0], [0, 0, 1]) })) as Arm[],
  BLANK = SHEET.map((sheet) => ({ ...sheet })),
  facing = (d: Vec) => v3(VR[0] * d[0] + VF[0] * d[2], d[1], VR[2] * d[0] + VF[2] * d[2]);
/** Arm k with the hand in the air, in his own space, seen from the front: x right, y up from his feet, z near. Fingers along d, palm facing n; o: the rest of it. */
export function handAt(k: number, x: number, y: number, z: number, d: Vec, n: Vec, o?: Partial<Arm>): Arm {
  const sheet = SHEET[k],
    blank = BLANK[k];
  for (const key in blank) {
    const q = key as 'raise';
    if (typeof blank[q] === 'number') sheet[q] = blank[q];
  }
  sheet.wr = 0;
  sheet.raise = -0.4;
  sheet.out = 0.2;
  sheet.h0 = sheet.h1 = 0.95;
  if (o) Object.assign(sheet, o);
  const along = unit(facing(d)),
    palm = facing(n),
    turn = qFrame(ARMS[k].dir, ARMS[k].palm, along, unit(sub(palm, mul(along, dot(palm, along)))));
  for (let i = 0; i < 3; i++) sheet.p[i] = VT[i] + VR[i] * (x - 0.3) + VF[i] * z + (i === 1 ? y - 2.77 : 0);
  for (let i = 0; i < 4; i++) sheet.q[i] = turn[i];
  return sheet;
}

type ThreeOf<Part> = { [Name in keyof Part]?: number | number[] };

/** The words themselves: each sets some of the pose G he is heading for. */
export function createWords(G: Pose) {
  const mouth = (m: Pose['mouth'], weight = 1) => {
    const T = G.mouth;
    for (let i = 0; i < 7; i++) {
      T.top[i] += (m.top[i] - T.top[i]) * weight;
      T.bot[i] += (m.bot[i] - T.bot[i]) * weight;
    }
    T.xl += (m.xl - T.xl) * weight;
    T.xr += (m.xr - T.xr) * weight;
    T.zt += (m.zt - T.zt) * weight;
    T.zb += (m.zb - T.zb) * weight;
  };
  /** Arm k as in `a`. */
  const put = (k: number, a: Partial<Arm>) => {
    const T = G.arm[k] as unknown as Record<string, number | number[]>;
    for (const name in a) {
      const v = (a as typeof T)[name];
      if (typeof v === 'number') T[name] = v;
      else for (let i = 0; i < v.length; i++) (T[name] as number[])[i] = v[i];
    }
  };
  /** Arm k holds on to a place in the picture: x the way of the picture, y up from his feet. */
  const pin = (k: number, x: number, y: number, z: number, d: Vec, n: Vec, on = 1) => {
    const T = G.arm[k],
      along = unit(d),
      turn = qFrame(ARMS[k].dir, ARMS[k].palm, along, unit(sub(n, mul(along, dot(n, along)))));
    T.raise = -0.15;
    T.out = 0.45;
    T.h0 = 0.95;
    T.h1 = 0.9;
    T.wr = 0.15;
    T.hug = 0;
    T.pin = on;
    T.w[0] = x;
    T.w[1] = y;
    T.w[2] = z;
    for (let i = 0; i < 4; i++) T.wq[i] = turn[i];
  };
  const fingers = (k: number, bent: Vec, spread: number) => {
    for (let i = 0; i < 3; i++) G.fingers[k][i] = bent[i];
    G.spread[k] = spread;
  };
  /** How far the upper and lower lids are open, in degrees: one number for all three, or one each. */
  const lids = (up: number | Vec, lo = up, tilt = 0) => {
    for (let i = 0; i < 3; i++) {
      const e = G.eye[i];
      e.up = typeof up === 'number' ? up : up[i];
      e.lo = typeof lo === 'number' ? lo : lo[i];
      e.tilt = tilt * TILT[i];
    }
  };
  const setThree = <Part>(parts: Part[], o: ThreeOf<Part>) => {
    for (const name in o) {
      const v = o[name] as number | number[];
      for (let i = 0; i < 3; i++) parts[i][name] = (typeof v === 'number' ? v : v[i]) as Part[typeof name];
    }
  };
  const eyes = (o: ThreeOf<Pose['eye'][number]>) => setThree(G.eye, o),
    stalks = (o: ThreeOf<Pose['stalk'][number]>) => setThree(G.stalk, o);
  const gaze = (i: number, yaw: number, pitch: number) => {
      G.eye[i].yaw = yaw;
      G.eye[i].pitch = pitch;
    },
    allGaze = (yaw: number, pitch: number) => {
      for (let i = 0; i < 3; i++) gaze(i, yaw, pitch);
    };
  /** He trembles. */
  const shake = (t: number, much: number) => {
    G.x += 0.03 * much * jitter(t, 1);
    G.side += 0.03 * much * jitter(t, 2);
    G.stalk.forEach((s, i) => {
      s.fz += 0.07 * much * jitter(t, 3 + i);
    });
    for (const k of [0, 1]) {
      G.arm[k].p[1] += 0.05 * much * jitter(t, 7 + k);
      G.arm[k].w[1] += 0.05 * much * jitter(t, 7 + k);
    }
  };
  /** Going flat: remodelled into one fat pat, the arms lying along its rim. */
  const pancake = (sy = 0.4) => {
    G.sy = sy;
    G.taper = 0;
    G.bow = 0;
    put(0, L.tuck);
    put(1, R.tuck);
    fingers(0, SOFT, 0.1);
    fingers(1, SOFT, 0.1);
    mouth(M.clamp);
    G.str = 0;
  };
  return { mouth, put, pin, fingers, lids, eyes, stalks, gaze, allGaze, shake, pancake };
}
