/** Getting about: running, crawling, jumping, falling, slamming, clinging, pulling a wall up, being knocked. */
import type { World } from '../../core/world';
import { isRound } from '../../rules/hero/fluff';
import { clamp, sstep, v3 } from '../body/skeleton.js';
import { L, M, R } from './performance.js';
import { createCarried } from './carried';
import type { Looking } from './looking';
import { handAt, FIST, OPEN, SOFT, TILT, mix, TAU } from './words';
import type { Actor } from './state';

/** The gallop, four drawings: reach, plant, heave, fly. x is the way he is going, measured from his feet; the hands pass from ahead of him to behind. */
const GALLOP = {
  sy: [1.0, 0.72, 1.2, 1.06],
  tx: [0.5, 0.1, 0.46, 0.36],
  y: [0.42, 0, 0.05, 0.7],
  str: [0.2, 0.06, 0.02, 0.1],
  belly: [-0.02, 0.16, -0.02, -0.03],
  hx: [2.7, 1.75, -0.7, 0.5],
  hy: [0.8, 0.27, 0.3, 1.5],
  hz: [1.0, 1.25, 1.35, 1.5],
  grab: [0.1, 1, 0.9, 0.4],
  drag: [-0.45, 0.5, -0.45, -0.7],
  len: [1.05, 0.78, 1.22, 1.1],
  tail: [0.2, -0.1, 0.05, 0.42],
};
/** Hauling a wall up out of itself: arms take turns, one reaching high, one dragging back. */
const HAUL = {
  hx: [2.0, 2.3, 0.6, -1.0],
  hy: [2.3, 0.5, 0.26, 1.0],
  hz: [1.2, 1.5, 1.6, 1.4],
  sy: [1.08, 0.84, 1.08, 0.84],
  tx: [0.34, 0.52, 0.34, 0.52],
};
/** Smoothly round four drawings: `turns` counts whole rounds. */
const around = (K: number[], turns: number) => {
  const x = (((turns % 1) + 1) % 1) * 4,
    i = Math.floor(x),
    t = x - i,
    a = K[(i + 3) % 4],
    b = K[i],
    d = K[(i + 1) % 4],
    e = K[(i + 2) % 4];
  // Catmull-Rom
  return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
};
export function createMoving(a: Actor, look: Looking['look']) {
  const { G, S, ago, mouth, put, pin, fingers, lids, eyes, stalks, gaze, allGaze, shake, pancake } = a,
    { hauling, pouring, onString } = createCarried(a);

  /** Over himself he goes, like a beanbag chair down a hill. What turns him is the big body's (hero/body/big-body.js); here he holds on to his belly, tucks in his eyes, and gets dizzy. */
  function rolling(w: World, dt: number, sp: number) {
    const h = w.hero,
      f = Math.sign(h.vx) || h.face,
      e = clamp(sp * 1.5, 0, 1),
      c = (S.stride += dt * (0.7 + sp));
    G.yaw = f * 0.42;
    G.sy = 1 + 0.05 * Math.sin(c * TAU);
    // hands off his face: one claws at the ground ahead, the other trails behind (hero/body/big-body.js carries them there)
    const lead = f > 0 ? 1 : 0,
      grab = Math.sin(c * 2 * TAU);
    put(
      lead,
      handAt(lead, f * 2.3, 0.55 + 0.5 * Math.max(0, grab), 1.3, [f * 0.8, -0.55, 0.2], [0, -1, 0], {
        out: 0.7,
        fat: 1.3,
      }),
    );
    put(
      1 - lead,
      handAt(1 - lead, -f * 2.2, 1.9 - 0.4 * grab, 0.8, [-f * 0.9, 0.4, 0.2], [0, -1, 0], { out: 0.7, fat: 1.3 }),
    );
    fingers(lead, grab > 0 ? OPEN : FIST, 0.4);
    fingers(1 - lead, OPEN, 0.5);
    stalks({
      len: [1.25, 1.4, 1.25],
      fz: [-0.1, 0, 0.1].map((z, i) => z + f * 0.2 + 0.07 * Math.sin(c * TAU - i)),
      fx: 0.12,
    });
    [0, 1, 2].forEach((i) =>
      gaze(i, 0.45 * e * Math.cos(c * 1.5 * TAU + i * 2.1) + f * 0.25, 0.4 * e * Math.sin(c * 1.5 * TAU + i * 2.1)),
    );
    lids([92, 80, 96], [84, 76, 88]);
    eyes({ pupil: -0.2 * e, ball: 1.08 });
    mouth(Math.sin(c * TAU) > 0 ? M.catch : M.oh, 0.9);
    G.curl = 1.3;
    G.tailLen = 0.8;
  }
  function run(w: World, dt: number, k: number, sp: number) {
    if (S.bulk > 0.25) return rolling(w, dt, sp);
    const h = w.hero,
      f = Math.sign(h.vx) || h.face,
      stride = Math.max(1.72 * k ** 0.55, Math.abs(h.vx) * 0.0834 * 3),
      amp = clamp(0.35 + sp * 0.75, 0, 1.1);
    S.stride += (Math.abs(h.vx) * dt) / stride;
    const c = S.stride,
      a = (name: keyof typeof GALLOP, d = 0) => around(GALLOP[name], c - d) * amp;
    G.sy = mix(1, around(GALLOP.sy, c), amp);
    G.side = f * a('tx');
    G.y = Math.max(0, a('y'));
    G.str = a('str');
    G.strA = f > 0 ? 0.12 : -0.12;
    G.belly = a('belly');
    if (f > 0) {
      G.yaw = 1.48;
      G.twist = -0.78;
    } else G.yaw = -0.46;
    const front = f > 0 ? 1 : 0;
    for (let j = 0; j < 2; j++) {
      const back = j !== front,
        d = back ? 0.13 : 0,
        grab = clamp(around(GALLOP.grab, c - d), 0, 1),
        hx = around(GALLOP.hx, c - d) - (back ? 0.7 : 0),
        hy = Math.max(0.26, around(GALLOP.hy, c - d));
      pin(
        j,
        f * hx * mix(0.7, 1, amp),
        hy,
        around(GALLOP.hz, c - d) + (back ? 0.15 : -0.15),
        v3(f * mix(0.9, 0.25, grab), mix(0.35, -0.75, grab), 0.35),
        v3(-f * 0.4, -0.7, -0.3),
      );
      for (let i = 0; i < 3; i++) G.fingers[j][i] = mix(OPEN[i] + 0.2, FIST[i], grab);
      G.spread[j] = mix(0.45, -0.3, grab);
    }
    for (let i = 0; i < 3; i++) {
      const s = G.stalk[i];
      s.fz = f * (around(GALLOP.drag, c + 0.16 - 0.05 * i) * amp - 0.3 * sp);
      s.fx = -0.12 + 0.05 * i;
      s.len = mix(1, around(GALLOP.len, c - 0.05 * i), amp);
    }
    {
      const up = h.slope * f;
      if (up > 0.15) {
        G.side += f * Math.min(0.3, up * 0.4);
        G.sy *= 0.96;
      } else if (up < -0.15) {
        G.side += f * Math.max(-0.34, up * 0.5);
        G.belly += 0.05;
      }
    } // up a slope he leans into it, down it he sits back
    G.curl = 0.62;
    G.stiff = f > 0 ? 0.62 : 0.34;
    G.wag = f > 0 ? 1.75 : -0.35;
    G.tailUp = 0.12 + a('tail', 0.2);
    G.tailWave = 0.3 * Math.sin((c - 0.3) * TAU);
    G.tailLen = f > 0 ? 1.2 : 1.02;
    if (f > 0) G.tailUp -= 0.15;
    look(w, dt, k, false);
    const tired = h.size <= 2 ? 1 : 0;
    lids(tired ? 86 : 80, tired ? 86 : 78, 0.22);
    for (const e of G.eye) e.pupil = tired ? -0.25 : -0.05;
    const puff = Math.sin(c * TAU) > 0;
    mouth(puff ? M.catch : M.oh, 0.9);
  }
  /** Flat on the ground: a flatfish on its way somewhere */
  function shuffle(w: World, dt: number, k: number) {
    const h = w.hero,
      sp = clamp(Math.abs(h.vx) / 2.1, 0, 1),
      f = h.face;
    S.stride += (Math.abs(h.vx) * dt) / 0.62;
    const c = S.stride * TAU,
      s = Math.sin(c),
      t = S.flatFor;
    pancake(0.4);
    const cake = S.bulk > 0;
    G.str = 0.17 * s * sp;
    G.roll = 0.075 * Math.cos(c) * sp;
    G.y = 0.1 * Math.max(0, Math.cos(c)) * sp;
    G.side = f * 0.16 * sp;
    G.yaw = f * 0.42;
    G.bow = 0.1 * s * sp;
    stalks({
      len: [0.36, 0.5, 0.42],
      fx: [0.75, 0.62, 0.7],
      fz: [-0.5, 0.05, 0.5].map((q, i) => q - f * sp * (0.3 + 0.14 * Math.sin(c - i))),
    });
    G.curl = 1.08;
    G.wag = 0.1 + 0.5 * sp * Math.cos(c - 1);
    G.tailUp = -0.05;
    look(w, dt, k, true);
    lids([58, 52, 58], [60, 58, 60], -0.1);
    eyes({ pupil: -0.1 });
    if (cake) {
      // a big one is a wide cake: eyes up on top, mouth open enough to read, a hand planted on each side of it
      put(0, handAt(0, -2.0 + 0.2 * s * sp, 0.35, 2.0, [-0.45, -0.3, 0.85], [0, -1, 0]));
      put(1, handAt(1, 2.1 + 0.2 * s * sp, 0.35, 2.0, [0.45, -0.3, 0.85], [0, -1, 0]));
      fingers(0, OPEN, 0.55);
      fingers(1, OPEN, 0.55);
      stalks({
        len: [1.25, 1.45, 1.25],
        fx: 0.15,
        fz: [-0.45, 0, 0.45].map((q, i) => q - f * sp * (0.2 + 0.1 * Math.sin(c - i))),
      });
      lids(84, 80);
      eyes({ ball: 1.1 });
      mouth(M.fret);
    }
    if (!sp && t > 0.12) {
      const g = sstep(0.12, 1.1, t);
      shake(S.clock, 0.35 + g * 0.8);
      G.sy -= 0.03 * g;
      G.belly += 0.05 * g;
      if (t < 0.34 || h.look) return;
      lids([40, mix(50, 34, g), 38], [36, 36, 34], -0.5);
      eyes({ s: 0.92 });
      if (cake) lids([60, mix(72, 40, g), 56], [56, 56, 52], -0.5);
      // wound up like a spring, and it shows: he swells, and everything on him stands up and trembles
      G.belly += 0.1;
      G.sy *= 1.1 + 0.05 * Math.sin(S.clock * 26);
      stalks({ len: cake ? 1.75 : 1.1, fz: [-0.3, 0, 0.3] });
      shake(S.clock, 1.6);
    }
  }
  function airborne(w: World, dt: number, k: number) {
    if (ago.pour < 0.47) return pouring(ago.pour);
    const h = w.hero,
      up = clamp(h.vy / 11, -1, 1),
      f = h.face,
      vx = clamp(h.vx / 5.5, -1, 1),
      j = ago.jump,
      sprung = S.isSprung,
      hang = Math.exp(-((h.vy / 3.4) ** 2)),
      fall = clamp((-h.vy - 2) / 9, 0, 1),
      long = sstep(0.75, 1.1, S.fallFor),
      t = S.clock;
    G.yaw = f * 0.5;
    G.curl = 0.72;
    mouth(M.catch);
    // rising: a carrot, point down. At the top: round, everything still going up without him. Falling: long again, all of it trailing above.
    const rise = clamp(up, 0, 1);
    G.sy = 1 + 0.42 * rise - 0.1 * hang + 0.2 * fall;
    G.taper = 0.42 * rise + 0.22 * fall - 0.05 * hang;
    G.belly = 0.08 * hang;
    G.side = vx * (0.34 * rise + 0.16 * hang - 0.2 * fall);
    G.y = 0.1;
    const ax = f > 0 ? 1 : 0;
    put(
      0,
      handAt(
        0,
        -1.9,
        1.5 + 1.7 * rise + 1.5 * fall + 0.5 * hang,
        0.9,
        [-0.7, 0.2 + rise * 0.6 + fall * 0.7, 0.3],
        [0, -0.7, 0.5],
        { raise: 0.2, out: 0.6 },
      ),
    );
    put(
      1,
      handAt(
        1,
        2.1,
        1.3 + 1.4 * rise + 1.8 * fall + 0.7 * hang,
        1.0,
        [0.75, 0.1 + rise * 0.6 + fall * 0.8, 0.3],
        [0, -0.7, 0.5],
        { raise: 0.2, out: 0.7 },
      ),
    );
    if (rise > 0.35)
      put(
        ax,
        handAt(ax, ax ? 1.5 : -1.3, 3.5, 1.2, [ax ? 0.35 : -0.35, 0.95, 0.2], [0, -0.1, 1], { raise: 0.5, out: 0.4 }),
      ); // the leading hand goes first
    fingers(0, OPEN, 0.45);
    fingers(1, OPEN, 0.4);
    stalks({
      len: [0, 1, 2].map((i) => 1 - 0.3 * rise + 0.28 * hang + (0.5 + 0.12 * i) * fall),
      fz: [-0.16, 0, 0.18].map((q) => q * (1 + hang + fall) - vx * (0.5 * rise + 0.25 * fall + 0.12)),
      fx: -0.1,
    });
    G.tailUp = -0.5 * rise + 0.25 * hang + 0.7 * fall;
    G.stiff = 0.45 * rise + 0.3 * fall;
    G.wag = f > 0 ? 0.6 : -0.1;
    look(w, dt, k, false);
    if (rise > 0.3)
      G.eye.forEach((e) => {
        e.pitch = mix(e.pitch, 0.5, 0.7);
      });
    if (fall > 0.15)
      G.eye.forEach((e) => {
        e.pitch = mix(e.pitch, -0.55, 0.85);
      });
    lids(86 + 4 * hang, 84, 0.15);
    eyes({ pupil: -0.2 * hang - 0.42 * fall, ball: 1 + 0.1 * hang + 0.12 * fall });
    if (hang > 0.5 && !sprung) mouth(M.oh);
    if (fall > 0.3) mouth(M.gasp);
    if (hang > 0.72 && S.airFor > 0.2 && !sprung) {
      // poker face: deadpan "uh oh" at the hang (K3)
      mouth(M.poker);
      G.tooth[0].z = G.tooth[1].z = -0.35;
      lids(88, 86);
      eyes({ pupil: -0.22, ball: 1.06 });
      gaze(2, 0.05, 0);
    }
    if (sprung && hang > 0.52 && S.airFor > 0.14) {
      // triumph: celebratory apex spin flare with one fist punched high (sheet 2)
      const k = clamp((hang - 0.52) / 0.48, 0, 1);
      G.yaw += k * TAU * f;
      G.sy = mix(G.sy, 1.14, k);
      G.chest = 0.18 * k;
      put(
        ax,
        handAt(ax, ax ? 1.7 : -1.7, 4.45, 0.9, [ax ? 0.25 : -0.25, 0.96, 0.1], [0, 0, 1], { raise: 0.55, out: 0.5 }),
      );
      fingers(ax, FIST, 0.1);
      put(
        1 - ax,
        handAt(1 - ax, ax ? -2.3 : 2.3, 2.9, 0.9, [ax ? -0.9 : 0.9, 0.45, 0.1], [0, 0, 1], { raise: 0.3, out: 0.6 }),
      );
      fingers(1 - ax, OPEN, 0.55);
      eyes({ ball: 1.18, pupil: 0.48 });
      lids(90, 74, 0.4);
      mouth(M.smile);
      G.tailUp = 0.55;
      G.curl = 0.75;
    }
    if (isRound(w) && h.vy < 1.5 && S.airFor > 0.25) {
      // round with wool, and floating: he lies on the air, arms wide, and could do this for ever
      const sway = Math.sin(t * 2.1);
      G.sy = 0.97 + 0.03 * sway;
      G.taper = 0;
      G.belly = 0.1;
      G.side = 0.12 * vx + 0.1 * sway;
      for (const q of [0, 1]) {
        const s = q ? 1 : -1;
        put(
          q,
          handAt(q, s * 2.3, 2.1 + 0.3 * s * sway, 0.8, [s * 0.95, 0.25, 0.2], [0, -0.6, 0.6], {
            raise: 0.3,
            out: 0.7,
          }),
        );
        fingers(q, OPEN, 0.5);
      }
      stalks({ len: 1.12, fz: [-0.3 + 0.12 * sway, 0.1 * sway, 0.3 + 0.12 * sway], fx: -0.1 });
      G.tailUp = 0.3 + 0.2 * sway;
      eyes({ pupil: 0.3, ball: 1.05 });
      lids(66, 74, 0.3);
      mouth(M.smile);
    }
    if (long > 0) {
      // this is taking a while
      mouth(M.cavern, long);
      Object.assign(G.tongue, {
        up: 0.6 * long,
        curl: 0.4 * long,
        len: 1 + 0.5 * long,
        fat: 1 + 0.4 * long,
        ws: Math.sin(t * 20) * 0.7 * long,
        wc: Math.cos(t * 20) * 0.7 * long,
      });
      G.sy += 0.22 * long;
      eyes({ ball: 1.25 + 0.2 * long, pupil: -0.7, up: 90, lo: 88 });
      for (const q of [0, 1]) {
        const c = t * 19 + q * 2.6,
          s = q ? 1 : -1;
        put(
          q,
          handAt(
            q,
            s * (2.0 + 0.5 * Math.cos(c)),
            3.2 + 0.9 * Math.sin(c),
            0.8,
            [s * 0.7, 0.7 + 0.4 * Math.sin(c), 0.2],
            [0, 0, 1],
            { raise: 0.4, out: 0.6 },
          ),
        );
      }
      shake(t, long);
    }
    if (j < 0.09) {
      // the leap: legs he does not have, still touching the ground
      const b = sprung ? 1.35 : 1;
      G.sy = 1 + 0.6 * b;
      G.taper = 0.62;
      G.y = 0;
      G.side = vx * 0.42;
      stalks({ len: 0.55, fz: [-0.1, 0, 0.12].map((q) => q - vx * 0.3), fx: 0.1 });
      lids([30, 44, 30], [40, 50, 40], -0.4);
      mouth(M.press);
      S.snap = true;
      if (sprung) {
        G.str = 0.12;
        G.strA = Math.PI / 2;
        lids(8, 10, -0.6);
      }
    } else if (sprung && j < 0.55) {
      mouth(M.smile, 0.9);
      eyes({ ball: 1.22, pupil: 0.1 });
      G.sy += 0.15 * (1 - j / 0.55);
    }
  }
  /** An iron coming down */
  function slam(w: World) {
    const t = S.modeFor;
    G.yaw = w.hero.face * 0.15;
    put(0, L.tuck);
    put(1, R.tuck);
    for (const q of [0, 1]) {
      G.arm[q].hug = 0;
      fingers(q, FIST, -0.4);
    }
    if (t < 0.1) {
      G.sy = 0.78;
      G.belly = 0.18;
      G.y = 0.5;
      stalks({ len: 0.5, fx: 0.2 });
      lids(-4, 4);
      mouth(M.seal);
      S.snap = true;
      G.curl = 1.1;
      return;
    }
    G.sy = 1.22;
    G.taper = -0.62;
    G.belly = 0.1;
    G.str = 0.1;
    G.strA = Math.PI / 2;
    put(0, handAt(0, -1.5, 3.7, 0.7, [-0.3, 0.95, 0], [0, 0, 1]));
    put(1, handAt(1, 1.6, 3.9, 0.8, [0.3, 0.95, 0], [0, 0, 1]));
    stalks({ len: [1.7, 1.9, 1.8], fz: [-0.1, 0, 0.12], fx: -0.1 });
    lids([34, 40, 34], [30, 34, 30], -0.7); // a slit: shut they are only three purple balls
    mouth(M.clamp);
    G.tailUp = 0.9;
    G.stiff = 0.7;
    eyes({ s: 1.12 });
  }
  function cling(w: World, dt: number, k: number) {
    if (ago.string < 1.3) return onString(w, ago.string);
    if (ago.haul < 0.45) return hauling(w, k, ago.haul);
    const h = w.hero,
      s = h.wall || h.face,
      t = S.clock,
      slide = clamp(-h.vy / 1.6, 0, 1),
      q = s > 0 ? 1 : 0,
      o = 1 - q;
    G.yaw = s * 0.72;
    G.roll = s * 0.2;
    G.pivot = 1.2;
    G.str = 0.16;
    G.strA = Math.PI / 2 - s * 0.1;
    G.side = s * 0.24;
    G.sy = 1.05;
    G.belly = -0.04;
    G.taper = -0.12;
    G.x = s * 0.35;
    pin(q, s * 2.75, 3.5 + 0.12 * Math.sin(t * 9), 2.5, [s * 0.75, 0.65, 0], [0, 0.1, -1]);
    pin(o, s * 2.6, 1.9 - 0.12 * Math.sin(t * 9), 2.6, [s * 0.95, 0.15, 0], [0, 0.1, -1]);
    fingers(0, [0.1, 0.02, 0.08], 0.55);
    fingers(1, [0.1, 0.02, 0.08], 0.55);
    stalks({ len: [1.12, 1.2, 1.1], fz: [-0.1, 0, 0.1].map((z) => z - s * 0.42), fx: 0.05 });
    look(w, dt, k, false);
    for (const i of [0, 2]) gaze(i, s * 0.25, -0.6);
    gaze(1, S.modeFor % 1.1 < 0.6 ? 0 : s * 0.6, -0.1);
    lids([84, 80, 84], [78, 80, 78], 0.5);
    eyes({ pupil: -0.4 });
    mouth(M.press);
    G.curl = 0.85;
    G.tailUp = 0.45 * slide;
    G.wag = -s * 0.3;
    shake(t, 0.5 + slide * 0.5);
  }
  function pull(w: World, dt: number) {
    const h = w.hero,
      f = Math.sign(h.vx) || h.face,
      t = S.clock;
    S.haulStride += (Math.abs(h.vx) * dt) / 2.6;
    const c = S.haulStride,
      C = (name: keyof typeof HAUL, d = 0) => around(HAUL[name], c - d);
    G.yaw = f * 0.58;
    G.sy = C('sy') * 0.95;
    G.side = f * C('tx');
    G.belly = 0.14;
    G.chest = 0.08;
    G.str = 0.1;
    G.strA = f * 0.5;
    G.y = 0;
    for (const j of [0, 1]) {
      const d = j === (f > 0 ? 1 : 0) ? 0 : 0.5,
        g = clamp(1.4 - C('hy', d) * 0.5, 0, 1);
      pin(
        j,
        f * C('hx', d),
        Math.max(0.27, C('hy', d)),
        C('hz', d) - 0.2,
        [f * 0.6, mix(0.4, -0.7, g), 0.2],
        [-f * 0.6, -0.6, -0.3],
      );
      fingers(
        j,
        FIST.map((q) => q * (0.3 + 0.7 * g)),
        0.1,
      );
    }
    stalks({
      len: [0.92, 1.05, 0.95],
      fz: [-0.14, 0, 0.1].map((z, i) => z - f * (0.3 + 0.16 * Math.sin(c * 2 * TAU - i))),
      fx: 0.05,
    });
    allGaze(f * 0.6, 0.2);
    const e = (c * 0.5) % 1 < 0.12 ? (f > 0 ? 0 : 2) : -1;
    for (let i = 0; i < 3; i++) {
      const q = G.eye[i];
      q.up = i === e ? 10 : i === 1 ? 62 : 48;
      q.lo = i === e ? 16 : i === 1 ? 58 : 50;
      q.tilt = -0.8 * TILT[i];
    } // narrowed with the effort; one squeezes shut now and then, at the heave
    mouth(M.fret);
    mouth(M.bite, 0.75);
    G.curl = 1.12;
    G.wag = f > 0 ? 0.5 : -0.2;
    G.tailUp = 0.2;
    shake(t, 0.9);
  }
  function hurting(w: World) {
    const h = w.hero,
      u = ago.hurt,
      t = S.clock,
      s = Math.sign(h.vx) || -h.face;
    G.yaw = -s * 0.3;
    G.sy = 1.28;
    G.taper = 0.3;
    G.side = s * 0.3;
    G.roll = s * 0.5 * Math.sin(Math.min(u * 7, 2.6));
    G.pivot = 2;
    G.y = 0.2;
    put(0, L.fling);
    put(1, R.fling);
    fingers(0, OPEN, 0.6);
    fingers(1, OPEN, 0.6);
    stalks({ len: [1.55, 1.38, 1.65], fz: [-0.88, 0.18, 0.78].map((q) => q - s * 0.25), fx: [-0.12, 0.22, -0.08] });
    eyes({
      ball: [1.72, 1.58, 1.76],
      pupil: -0.84,
      up: 92,
      lo: 88,
      yaw: [-0.28, 0.06, 0.32],
      pitch: [0.22, 0.3, -0.12],
    });
    mouth(M.ow);
    G.stiff = 1;
    G.tailUp = 0.45;
    G.tongue.len = 1.25;
    G.tongue.up = 0.4;
    shake(t, 1.2);
    if (u < 0.09) {
      G.sy = 0.66;
      G.belly = 0.2;
      lids(-6, 6);
      mouth(M.clamp);
      G.stiff = 0;
      G.roll = 0;
      S.snap = true;
    }
  }

  return { run, shuffle, airborne, slam, cling, pull, hurting };
}
