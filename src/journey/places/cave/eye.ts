/**
 * Who looks in. One giant eye pressed to the crack, a lid as heavy as a boulder. What it does to him is in level.ts; here it is acted, on twos:
 * it comes, stares while he moves, droops the longer he keeps still. Once it has lost him and finds out, it comes in after him on its stalk and goes through everything one can feel about something one cannot have (`play`).
 * It is a hand puppet: one ball, two lids, one stalk (../../beast/parts.ts, `hooded`). A feeling is a pose out of the character sheet (art/thumbsquish/creature/E1.png), held long enough to be read, with something small before it that goes the other way.
 * The ball goes first, the head follows it, the lids arrive after both, and the stalk last.
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  Euler,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp, damp, mix } from '../../../core/math';
import { dice, boulder } from '../../sculpt';
import { hide } from '../../beast/hide';
import { hooded } from '../../beast/parts';
import { at } from './draw';
import { SOURCE, U, sunOn } from './light';
import {
  COMING,
  LOOKING,
  BORED,
  WATCH,
  SEEK,
  SPOT,
  REACH,
  STRAIN,
  SNAP,
  RAGE,
  PLEAD,
  DESPAIR,
  TEAR,
  eyeX,
  floors,
  roof,
} from './level';
const { exp, float, mix: mixn, normalView, positionLocal, smoothstep, uniform, vec3 } = TSL as any;
/** Where its stalk comes from, outside. */
const ROOT = new Vector3(-11.6, 1.0, -0.5);
const [ex, ey] = at(95, 492, -0.12),
  HOME = new Vector3(ex, ey, -0.12),
  DEG = Math.PI / 180,
  /** how far the hood reaches from the middle of the ball, for a ball of 1 */ HOOD = 1.2;
/** The roof over x. */
const over = (x) => {
  if (x <= roof[0][0]) return roof[0][1];
  const i = roof.findIndex(([a]) => a > x),
    [a, b] = [roof[i - 1], roof[i]];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};
/** What it lies between when it is that wide: the floor, and the lowest bit of roof. */
const room = (x, wide = 0) => ({
  low: floors.way(Math.max(x, -7)) + 0.03,
  top: Math.min(over(x - wide), over(x), over(x + wide)) - 0.05,
});
/** Its coming, in seconds after he comes in: two steps outside, and the shove. All of it within WATCH.comes. */
const STEPS = [0.05, 0.3],
  SHOVE = 0.45,
  HIT = 0.65,
  AWAY = -2.7;

/** Lids closer together than this (degrees) are as good as shut. */
const SLIT = 30;
/** The heaves of STRAIN, in beats: it gathers itself, goes, slips, and the next one. */
const HEAVES = [
  [0, 4, 13, 18],
  [18, 22, 30, 35],
  [35, 37, 42, 99],
];
/**
 * A pose. All of it is numbers, so that one can go over into another.
 *   gx, gy      where the ball looks: degrees to the right of us and up       yaw, pitch, roll   the head the same way, and tilted (against the clock)
 *   hi .. knit  the lids (parts.ts, LIDS). With slants, + is always the side it is looking to
 *   big, up     how large, and how high between floor (0) and roof (1)       dx   off where the rules have it      heave   squashed (-) or stretched (+)
 *   long        the ball pulled long (more than 1)
 *   neck, back  where the stalk joins the ball: 180 is behind, 90 on top, 270 underneath; and how far behind the picture
 *   ax, ay, bx, by   its two knees, coming from outside: x from the ball, in balls; y between floor and roof
 *   thin, folds pulled out or pushed together      shake   trembling
 */
const POSE = {
  gx: 45,
  gy: 0,
  yaw: 30,
  pitch: 0,
  roll: 0,
  pupil: 1.1,
  hi: 46,
  hiSlant: 0,
  hiBow: 0,
  jut: 0.2,
  lo: -50,
  loSlant: 0,
  loBow: 0,
  pout: 0,
  knit: 0.2,
  big: 0.92,
  up: 0.5,
  dx: 0,
  heave: 0,
  long: 1,
  neck: 180,
  back: -0.3,
  ax: -4,
  ay: 0.5,
  bx: -2.6,
  by: 0.5,
  thin: 0,
  folds: 0.5,
  shake: 0,
};
/** The six from the sheet, and those between. */
const FACES = {
  /** the crook thrown right over: it looks back under itself, lid low */
  search: {
    gx: -56,
    gy: -18,
    yaw: -32,
    pitch: -2,
    roll: 22,
    pupil: 1.05,
    hi: 24,
    hiSlant: -8,
    jut: 0.3,
    lo: -54,
    knit: 0.35,
    big: 0.87,
    up: 0.1,
    neck: 106,
    ax: -2.8,
    ay: 0.3,
    bx: -1.1,
    by: 1,
    folds: 0.6,
  },
  /** up on its neck, everything open */
  spot: {
    gx: 46,
    gy: -4,
    yaw: 28,
    roll: 6,
    pupil: 1.25,
    hi: 62,
    lo: -56,
    jut: 0,
    knit: 0.1,
    big: 0.90,
    up: 1,
    neck: 238,
    ax: -0.2,
    ay: 0,
    bx: -2.6,
    by: 0.1,
    folds: 0.6,
  },
  /** the lower lid pushed up and out, the pupil gone up under the brow */
  strain: {
    gx: 50,
    gy: 32,
    yaw: 28,
    pitch: 5,
    roll: 16,
    pupil: 0.85,
    hi: 54,
    lo: -20,
    loSlant: -32,
    loBow: -20,
    pout: 0.75,
    jut: 0.1,
    knit: 1,
    big: 0.92,
    up: 0.9,
    neck: 226,
    ax: -4.2,
    ay: 0.5,
    bx: -1.7,
    by: 0,
    thin: 0.7,
    folds: 0.05,
  },
  /** the brow comes down over it like a beak */
  fury: {
    gx: 42,
    gy: -7,
    yaw: 30,
    roll: -22,
    pupil: 1.05,
    hi: 15,
    hiSlant: -10,
    jut: 1,
    lo: -52,
    pout: 0.1,
    knit: 0.9,
    big: 0.95,
    up: 0.55,
    neck: 132,
    ax: -4.4,
    ay: 0.45,
    bx: -1.9,
    by: 1,
    folds: 0.9,
    pitch: -2,
  },
  /** pupil huge, looking up, the lower lip shoved out to one side */
  beg: {
    gx: 12,
    gy: 28,
    yaw: 20,
    pitch: 8,
    roll: 8,
    pupil: 1.65,
    hi: 66,
    hiBow: -4,
    jut: 0,
    lo: -42,
    loSlant: 26,
    loBow: 10,
    pout: 0.7,
    knit: 0.5,
    big: 0.87,
    up: 1,
    neck: 230,
    ax: -0.4,
    ay: 0,
    bx: -2.6,
    by: 0.05,
    folds: 0.6,
  },
  /** hanging from its own stalk, the lid too heavy to hold */
  sad: {
    gx: 44,
    gy: -28,
    yaw: 26,
    pitch: -5,
    roll: -14,
    pupil: 1.1,
    hi: 20,
    hiSlant: -4,
    hiBow: -10,
    jut: 0.5,
    lo: -40,
    loBow: 12,
    pout: 0.35,
    knit: 0.4,
    big: 0.82,
    up: 0.95,
    neck: 118,
    ax: -3,
    ay: 0.1,
    bx: -2.2,
    by: 1,
    folds: 0.3,
  },
  /** all of it on the floor */
  flat: {
    gx: 28,
    gy: -20,
    yaw: 22,
    pitch: 4,
    roll: -26,
    pupil: 1.2,
    hi: 16,
    hiBow: -14,
    jut: 0.4,
    lo: -34,
    loSlant: 10,
    loBow: 10,
    pout: 0.5,
    knit: 0.3,
    big: 0.92,
    up: 0,
    heave: -0.1,
    neck: 142,
    ax: -4.4,
    ay: 0,
    bx: -1.9,
    by: 0.9,
    folds: 0.15,
  },
  /** wound up like a fist */
  coil: {
    gx: 48,
    gy: 0,
    yaw: 32,
    roll: -8,
    pupil: 0.7,
    hi: 20,
    jut: 0.8,
    lo: -18,
    pout: 0.4,
    knit: 1,
    big: 0.92,
    up: 0.7,
    heave: 0,
    dx: -0.7,
    neck: 230,
    ax: -2.6,
    ay: 1,
    bx: -1.5,
    by: 0,
    folds: 1,
  },
  /** gone past what it can: nothing but wanting */
  reach: {
    gx: 52,
    gy: -2,
    yaw: 42,
    roll: 12,
    pupil: 1.5,
    hi: 70,
    lo: -62,
    jut: 0,
    knit: 0,
    big: 0.92,
    up: 0.9,
    heave: 0,
    neck: 222,
    ax: -4.6,
    ay: 0.6,
    bx: -1.8,
    by: 0,
    thin: 1,
    folds: 0,
  },
  /** wide open, and the lower lid grins: both its ends up */
  gape: {
    gx: 50,
    gy: -6,
    yaw: 26,
    pitch: 4,
    roll: 8,
    pupil: 0.8,
    hi: 58,
    hiSlant: -10,
    jut: 0.8,
    lo: -66,
    loBow: 40,
    pout: 0.9,
    knit: 0.1,
    big: 0.92,
    up: 0.85,
    heave: 0.1,
    neck: 226,
    ax: -3.2,
    ay: 0.9,
    bx: -1.7,
    by: 0,
    thin: 0.3,
    folds: 0.5,
  },
  /** shut like a mouth: two thick lips on one long line, its ends drawn up */
  bitten: {
    gx: 50,
    gy: -14,
    yaw: 24,
    roll: -20,
    pupil: 0.8,
    hi: -4,
    hiBow: 8,
    lo: -6,
    loBow: 8,
    jut: 0.9,
    pout: 1,
    knit: 0.08,
    big: 0.92,
    up: 0.8,
    heave: 0.04,
    neck: 222,
    ax: -4.4,
    ay: 0.6,
    bx: -1.8,
    by: 0,
    thin: 0.9,
    folds: 0,
  },
  /** gathered up for a heave, everything pressed together */
  gather: {
    gx: 46,
    gy: 0,
    yaw: 28,
    roll: -10,
    pupil: 0.7,
    hi: 15,
    hiBow: 0,
    jut: 0.9,
    lo: -20,
    loBow: 6,
    pout: 0.5,
    knit: 1,
    big: 0.95,
    up: 0.75,
    long: 0.94,
    neck: 228,
    ax: -2.7,
    ay: 1,
    bx: -1.6,
    by: 0,
    folds: 1,
    hiSlant: -8,
    heave: 0.04,
  },
  /** never wanted him anyway */
  hmph: {
    gx: -52,
    gy: 8,
    yaw: -34,
    pitch: 10,
    roll: -4,
    pupil: 0.85,
    hi: 18,
    hiSlant: 6,
    jut: 0.6,
    lo: -30,
    loSlant: -14,
    pout: 0.6,
    knit: 0.5,
    big: 0.87,
    up: 1,
    neck: 258,
    ax: -2.4,
    ay: 0,
    bx: -0.5,
    by: 0,
    folds: 0.6,
  },
};
/** At home in the crack: too big for it, pressed flat against the light (the painting, L5). */
const HOLE = {
  big: 1,
  gx: 47,
  gy: -3,
  yaw: 42,
  pitch: 0,
  roll: 8,
  hi: 22,
  jut: 0.4,
  lo: -76,
  pupil: 1.05,
  neck: 180,
  back: -0.5,
  folds: 0.4,
  up: 0.5,
};
/** One tear, and where it lands. Clear water: one sees it by its bright rim, the light that gathers at the bottom, the dark along its upper edge, and one glint. */
function tears() {
  const water = (lies) => {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
      N = normalView,
      edge = float(1).sub(N.z.abs()),
      rim = smoothstep(0.62, 0.9, edge),
      amber = smoothstep(0.25, 0.6, edge).mul(float(1).sub(rim)),
      low = lies ? float(0) : smoothstep(0.35, 0.85, N.y.negate()),
      dark = lies ? float(0) : smoothstep(0.3, 0.75, N.y).mul(0.75),
      glint = smoothstep(0.955, 0.972, N.dot(vec3(-0.42, 0.36, 0.83).normalize()));
    m.colorNode = vec3(1, 0.86, 0.68)
      .mul(rim.mul(0.9).mul(float(1).sub(dark)))
      .add(vec3(0.85, 0.36, 0.1).mul(amber))
      .add(vec3(1, 0.84, 0.6).mul(low).mul(0.8))
      .add(vec3(1.7).mul(glint));
    m.opacityNode = rim.mul(0.85).add(amber.mul(0.6)).add(low.mul(0.5)).add(dark.mul(0.5)).add(glint).add(0.18).min(1);
    return m;
  };
  const ROWS = 26,
    COLS = 18,
    g = new BufferGeometry(),
    p = new Float32Array((ROWS + 1) * COLS * 3),
    I = [];
  for (let i = 0; i < ROWS; i++)
    for (let j = 0; j < COLS; j++) {
      const q = i * COLS + j,
        r = i * COLS + ((j + 1) % COLS);
      I.push(q, r, q + COLS, r, r + COLS, q + COLS);
    }
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setIndex(I);
  /** Down from (0, 0): a bead that lies on the lid (`pool`: half its width), a neck, and the drop at the end (`drop`: its radius). */
  const shape = (long, drop, pool, neck) => {
    const thick = Math.min(0.035, pool * 0.6);
    for (let i = 0; i <= ROWS; i++) {
      const f = i / ROWS,
        u = long * (f - 0.06 * Math.sin(f * Math.PI * 2)),
        c = long - drop,
        d = (u - c) / (u > c ? drop : Math.max(1e-4, c)),
        body = u > c ? drop * Math.sqrt(Math.max(0, 1 - d * d)) : neck + (drop - neck) * (1 + d) ** 2 * (1 - 2 * d),
        bead = pool * Math.sqrt(Math.max(0, 1 - ((u - thick) / thick) ** 2)),
        r = Math.max(
          i === ROWS || (i === 0 && neck === 0) ? 0 : 0.001,
          Math.min(Math.max(body, neck), u > c ? body : drop) * (i ? 1 : 0),
          bead,
        );
      for (let j = 0; j < COLS; j++) {
        const a = (j / COLS) * Math.PI * 2;
        p.set([Math.cos(a) * r, -u, Math.sin(a) * r * (r === bead ? 0.7 : 1)], (i * COLS + j) * 3);
      }
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  };
  shape(0.2, 0.06, 0.07, 0.02);
  const tear = new Mesh(g, water(false)),
    puddle = new Mesh(new SphereGeometry(0.2, 24, 10), water(true));
  for (const q of [tear, puddle]) {
    q.visible = q.castShadow = q.frustumCulled = false;
    q.renderOrder = 7;
  }
  return { tear, puddle, shape };
}
/** Daylight that floods round the hole once the head is out of it: its hard white edge drowns in it. */
function flood() {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
    how = uniform(0),
    v = positionLocal.xy,
    k = exp(v.x.mul(v.x).mul(1.5).add(v.y.mul(v.y).mul(1.9)).negate());
  m.fog = false;
  m.colorNode = mixn(vec3(1.1, 0.5, 0.12), vec3(1.9, 1.15, 0.5), k);
  m.opacityNode = smoothstep(0.12, 0.72, k).mul(how);
  const mesh = new Mesh(new PlaneGeometry(4.4, 3.8), m);
  mesh.position.set(SOURCE.x - 0.02, SOURCE.y - 0.28, -1.12);
  mesh.renderOrder = 2;
  // and the dark of the corner it comes round, so that the stalk goes into it
  const d = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: '#0c0302' });
  d.opacityNode = smoothstep(0.55, -0.45, v.x)
    .mul(smoothstep(-0.85, -0.6, v.x))
    .mul(smoothstep(1, 0.4, v.y.abs()))
    .mul(0.93)
    .mul(how);
  const dark = new Mesh(new PlaneGeometry(1.8, 2), d);
  dark.position.set(-7.95, 0.95, 0.5);
  dark.renderOrder = 3;
  mesh.attach(dark);
  return { mesh, how };
}
/** thud: the ground gives (0..1). */
export function eye(root: Group, thud: (power: number) => void = () => {}) {
  const lit = { sunOn, sun: U.sun.mul(U.open) },
    E = hooded(hide({ rest: true, lit }), lit),
    back = new Mesh(boulder([1.5, 2.1, 1.2], { seed: 4, rough: 0.14, detail: 40 }), hide({ lit })),
    { tear, puddle, shape } = tears(),
    glow = flood();
  back.receiveShadow = back.castShadow = true;
  back.frustumCulled = false;
  back.position.set(HOME.x - 1.25, HOME.y + 0.25, HOME.z - 1.35); // the rest of it stays outside
  root.add(back, E.root, glow.mesh, tear, puddle);

  const d = dice(5),
    P = { ...POSE, ...HOLE, shift: 0, shut: 0 },
    T = { ...P },
    S = {
      t: 0,
      next: 3.5,
      blink: 3,
      blinkT: 9,
      shove: 7,
      shoveT: 9,
      arr: -1,
      was: 0,
      bumps: 0,
      mood: -1,
      hit: -1,
      snap: 0,
    };
  let beat = -1,
    last = 0;
  /** Takes up a pose: everything it does not say is as usual. */
  const pose = (...all) => Object.assign(T, POSE, ...all),
    /** The ball after something at (x, y); the head follows some of the way. We always see the pupil. */
    look = (x, y, most = 56) => {
      const dx = x - where.x,
        dy = y - where.y,
        far = Math.hypot(dx, dy) || 1;
      T.gx = Math.sign(dx) * Math.min(most, (Math.atan2(Math.abs(dx), 0.5 * Math.abs(dx) + 0.6) / DEG) * 0.95);
      T.gy = clamp((Math.asin(dy / far) / DEG) * 0.8, -34, 40);
      T.yaw = T.gx * 0.66;
      T.pitch = T.gy * 0.35;
    },
    glance = () => {
      const k = d();
      if (k < 0.16) Object.assign(T, { gx: 3 + 14 * d(), gy: 6 * d(), yaw: 14 });
      else look(-4.5 + 10.5 * d(), d() < 0.25 ? 2.4 : -0.3 + 0.7 * d());
    };
  const where = HOME.clone();
  const arrive = (dt) => {
    const was = S.arr,
      a = (S.arr += dt),
      past = (t) => was < t && a >= t;
    STEPS.forEach((t, i) => past(t) && thud(i ? 0.75 : 0.5));
    if (past(HIT)) thud(1);
    pose(HOLE, { gx: 40, gy: -3, yaw: 24, pupil: 0.8, hi: 12, jut: 0.6 });
    if (a < SHOVE) P.shift = AWAY;
    else if (a < HIT) {
      const q = (a - SHOVE) / (HIT - SHOVE);
      P.shift = AWAY + (0.42 - AWAY) * q * q;
      P.hi = 14;
    } // it comes in fast, too far, squashes, and settles
    else {
      P.shift *= 0.4;
      const hit = a < HIT + 0.17;
      Object.assign(T, { heave: hit ? 0.13 : -0.03, hi: 60, jut: 0, lo: -54, pupil: 1.35 });
    }
  };
  /** What it feels, `t` seconds into it. He is at h. */
  const play = (mood, t, h) => {
    const n = Math.floor(t * 12 + 0.01),
      F = FACES,
      him = (most) => look(h.u, h.y + 0.5, most),
      /** a quick one, in the middle of a thought */ blink = (...ns) => ns.includes(n) && (P.shut = 1),
      /** there at once, no way between */ now = (...ns) => ns.includes(n) && (S.snap = 1);
    T.shift = 0;
    if (mood === SEEK) {
      // where is he? Back under itself? Up there? A long look at us, as if we knew
      if (n < 11) pose(F.search, n > 6 && { gx: -30, gy: -26, roll: 26, hi: 30 }, n > 8 && { gx: -60, gy: -6 });
      else if (n < 14) pose(F.search, { gx: 10, gy: 24, hi: 6, lo: -20, knit: 0.8, up: 0.5 });
      else if (n < 20) {
        pose(F.spot, { hi: 34, jut: 0.4, pupil: 0.8, roll: 14, gx: 40, gy: 30, pitch: 10, up: 0.8 });
        if (n > 16) T.gx = -20;
      } else
        pose(F.spot, {
          gx: 1,
          gy: -2,
          yaw: 12,
          roll: -16,
          hi: 30,
          hiSlant: 12,
          jut: 0.35,
          lo: -40,
          loSlant: -8,
          pupil: 0.85,
          up: 0.7,
        });
      blink(12, 23);
    } else if (mood === SPOT) {
      // saw something. No. ... THERE
      if (n < 2) pose(F.spot, { hi: 34, jut: 0.4, lo: -44, pupil: 0.8, up: 0.4, roll: -6 });
      else if (n < 5)
        pose(F.spot, {
          gx: 4,
          gy: 0,
          yaw: 10,
          hi: 20,
          jut: 0.5,
          lo: -34,
          pupil: 0.65,
          up: 0.2,
          roll: 12,
          heave: -0.08,
        });
      else {
        pose(F.spot, { heave: n < 7 ? 0.16 : 0.03, pupil: n < 7 ? 0.6 : 1.4, dx: n < 7 ? -0.3 : -0.15 });
        him(48);
        now(5);
      }
    } else if (mood === REACH) {
      if (n < 2) {
        pose(F.coil);
        now(0);
      } else {
        pose(F.reach);
        now(2, 3);
      }
    } else if (mood === STRAIN) {
      // three heaves: sure of itself; furious; desperate, and that is the shortest. Each: back it goes in a bunch, lids pressed shut; it throws itself at him;
      // hangs there trembling and creeps on by hairs; slips. Between two of them it has a look how far that was
      const k = HEAVES.findIndex(([, , , to]) => n < to),
        [from, go, slip] = HEAVES[k < 0 ? 2 : k],
        q = n - go,
        hold = [{}, F.fury, F.beg][k < 0 ? 2 : k],
        lidsOf = ({ hi, hiSlant, hiBow, jut }) => ({ hi, hiSlant: hiSlant ?? 0, hiBow: hiBow ?? 0, jut: jut ?? 0 });
      if (n < go) {
        const m = (n - from + 1) / (go - from);
        pose(F.gather, {
          dx: -0.35 - (k === 2 ? 0.45 : 1) * m,
          heave: 0.03 * m,
          folds: 0.6 + 0.4 * m,
          roll: [-10, -20, 8][k],
          jut: k === 1 ? 1 : 0.5,
        });
        if (n === go - 1) T.shake = 0.03;
      } else if (n < slip) {
        if (q < 2) {
          // (the lids are blown back by it)
          pose(F.reach, {
            dx: 0.42,
            thin: 1.15,
            long: q ? 1 : 1.08,
            heave: q ? 0.02 : -0.06,
            pupil: 0.6,
            hi: 78,
            lo: -66,
            roll: [14, 22, -16][k],
          });
          now(n);
        } else {
          const m = (q - 2) / Math.max(1, slip - go - 3);
          pose(F.strain, k && lidsOf(hold), {
            dx: 0.22 + 0.24 * (Math.floor(m * 4) / 4),
            thin: 1.05,
            long: 0.98,
            heave: 0.03 * m,
            shake: [0.035, 0.06, 0.03][k],
            roll: [14, -18, 20][k] + (q % 2 ? 1.5 : 0),
            pupil: [0.85, 0.6, 1.35][k],
          });
          if (k === 1) Object.assign(T, { gx: 46, gy: -2, lo: -26, hi: 26 });
          if (k === 2) Object.assign(T, { gx: 40, gy: 16, lo: q % 2 ? -22 : -30, loSlant: 18, loBow: 6 });
        }
      } else if (n < slip + 2) {
        // off it slips, like something wet
        pose(F.strain, {
          dx: -0.6,
          thin: 0.3,
          folds: 0.8,
          long: 0.92,
          heave: 0.08,
          hi: 30,
          lo: -26,
          loSlant: 0,
          up: 0.3,
          roll: -10,
        });
        if (n === slip) P.shut = 1;
        now(slip);
      } else if (k < 2 && k >= 0) {
        // at him, at the floor between them, at him
        pose(F.reach, {
          dx: -0.5,
          thin: 0.5,
          folds: 0.45,
          up: 0.55,
          heave: 0.03,
          pupil: 0.9,
          hi: 40,
          jut: 0.3,
          hiSlant: k ? -10 : 6,
          lo: -46,
        });
        him(52);
        if (n === slip + 3) Object.assign(T, { gx: 48, gy: -32, hi: 20 });
      } else pose(F.sad, { dx: -0.55, up: 0.7, gx: 46, gy: -6, hi: 26, neck: 226, ax: -3.2, ay: 0.8, bx: -1.7, by: 0 });
    } else if (mood === SNAP) {
      // lids like jaws: a grin, clap; and out through a slit: has it got him? No. Again
      const q = n % 9;
      if (q < 3) {
        pose(F.gape, { dx: -0.3 - 0.05 * q });
        if (!q) now(n);
      } else if (q < 5) {
        pose(F.bitten, { dx: q < 4 ? 0.42 : 0.34, heave: q < 4 ? 0 : 0.05, roll: q < 4 ? -22 : -16 });
        now(n);
      } else {
        // the lower lid lets go first, the ball rolls down to see
        pose(F.bitten, {
          dx: 0.15,
          hi: 17,
          hiBow: -4,
          lo: -24,
          loBow: 6,
          pout: 0.4,
          jut: 0.6,
          heave: 0,
          pupil: 0.95,
          gx: 44,
          gy: -14,
          roll: 6,
        });
        if (n > 15) Object.assign(T, { gx: 8, gy: -2, yaw: 26 });
      }
    } else if (mood === RAGE) {
      // up, and down on the floor with it. Three times. Then it glares, and one can see it boil
      const q = n % 5;
      if (n < 15) {
        if (q < 3)
          pose(F.fury, { up: 1, heave: 0.12, roll: 12, dx: -0.2, hi: 26, hiSlant: -16, jut: 0.8, pupil: 0.6, gy: 0 });
        else {
          pose(F.bitten, {
            dx: 0.2,
            up: 0,
            heave: q < 4 ? -0.14 : -0.04,
            roll: -30,
            big: 0.98,
            neck: 118,
            bx: -1.8,
            by: 1,
            ax: -3,
            ay: 0.4,
            thin: 0,
            folds: 0.7,
            ...(q > 3 && { hi: 14, lo: -22, hiBow: 0, loBow: 8 }),
          });
          now(n);
          if (S.hit !== Math.floor(n / 5)) {
            S.hit = Math.floor(n / 5);
            thud(0.75);
          }
        }
      } else pose(F.fury, { shake: 0.022, heave: n % 6 < 2 ? 0.04 : 0, hiSlant: n % 6 < 2 ? -10 : -6, up: 0.6 });
    } else if (mood === PLEAD) {
      // please. It makes itself small, looks up from under, tries the other side. The lip trembles, two quick blinks
      if (n < 3) pose(F.sad, { hi: 6, up: 0.2, pupil: 0.9 });
      else {
        pose(F.beg, { pupil: 1.6 + 0.12 * (n % 6 < 3) });
        if (n > 18) Object.assign(T, { roll: -16, yaw: 26, gx: 32, gy: 22, dx: 0.25, loSlant: 14, up: 0.6, neck: 215 });
        if (n > 10 && n < 18) him(34);
        if (n > 24) T.lo += n % 2 ? 6 : 0;
        blink(9, 12, 26);
      }
    } else if (mood === DESPAIR) {
      const fall = Math.round(TEAR.falls * 12);
      if (n < 6)
        pose(F.beg, {
          hi: 50,
          hiBow: -14,
          pupil: 1.2,
          up: 0.6,
          lo: n % 2 ? -34 : -26,
          gx: 34,
          gy: 4,
          roll: -4,
          shake: 0.012,
        });
      else if (n < fall + 9) {
        // down it sinks. The lip goes first, then the tear
        pose(F.sad, { lo: n < fall && n % 2 ? -36 : -41, up: n < 10 ? 1 : 0.9 });
        if (n >= fall) Object.assign(T, { gy: -40, hi: 14, pitch: -10 }); // it looks after it
      } else {
        // and lies there. Once it looks up to see whether he has seen
        const peek = n > fall + 19 && n < fall + 25;
        pose(F.flat, { heave: -0.16 + 0.06 * (n % 14 < 5), up: 0 });
        if (peek) Object.assign(T, { gx: 46, gy: 6, hi: 32, hiBow: -10 });
        blink(fall + 17);
      }
    } else {
      // it never wanted him anyway. Only the ball slides round, once; caught: away again, nose up
      const side = n > 13 && n < 21;
      pose(
        F.hmph,
        n < 3 && { hi: 12, heave: -0.08, up: 0.4 },
        side && { gx: 16, gy: -6, yaw: -16, hi: 22, pupil: 1.05 },
      );
      if (n > 22)
        Object.assign(T, { pitch: 12, hi: n > 30 ? 6 : 12, lo: -26, up: 1, heave: n % 12 < 5 ? 0.04 : -0.03 });
      blink(21);
    }
  };
  const act = (w, dt) => {
    const h = w.hero,
      now = w.flags.eye ?? 0,
      is = h.shell === 'cave' ? now : 0;
    if (is === COMING && S.was !== COMING) {
      S.arr = 0;
      P.shift = AWAY;
    }
    if (is !== S.was) {
      S.was = is;
      S.t = 0;
      S.next = 0;
      S.blink = 3;
    }
    if (is === COMING) return arrive(dt);
    S.arr = -1;
    S.t += dt;
    if (is !== BORED) pose(HOLE, { gx: T.gx, gy: T.gy, yaw: T.yaw, pitch: T.pitch });
    if (is === LOOKING) {
      // the longer he keeps still, the heavier the lid: that is how one sees it working
      const calm = clamp((w.flags.eyeCalm ?? 0) / WATCH.calm, 0, 1),
        moving = Math.hypot(h.vx, h.vy) > 0.7;
      look(h.u + h.vx * 0.12, h.y + 0.45);
      const heavy = calm * calm;
      Object.assign(T, {
        hi: moving ? 62 : mix(50, 0, heavy),
        hiBow: -10 * heavy,
        jut: moving ? 0 : 0.2 + 0.4 * heavy,
        lo: mix(-72, -28, heavy),
        pupil: moving ? 1.45 : 1.3 - 0.5 * calm,
        roll: moving ? 0 : -6 * calm,
        shift: 0,
      });
    } else if (is === BORED) {
      const mood = w.flags.mood ?? SEEK;
      if (mood !== S.mood) S.hit = -1;
      S.mood = mood;
      S.shoveT = 9;
      S.bumps = w.flags.bumps ?? 0;
      return play(mood, w.flags.moodT ?? 0, h);
    } else {
      T.pupil = 1.05 + 0.05 * Math.sin(S.t * 2);
      if (S.t > S.next) {
        S.next = S.t + 0.3 + 1.3 * d() * d();
        glance();
      }
      if (S.t % 7 > 5.2) {
        Object.assign(T, { hi: 14, jut: 0.5, lo: -34, pupil: 0.85 });
      }
    }
    S.blinkT += dt;
    if ((S.blink -= dt) < 0) {
      S.blink = 3.5 + 4 * d();
      if (is !== LOOKING) S.blinkT = 0;
    }
    S.shoveT += dt;
    if (is === 0 && (S.shove -= dt) < 0) {
      S.shove = 9 + 8 * d();
      S.shoveT = 0;
    }
    // it bumps the rock: a short one, straight out of the stare
    if ((w.flags.bumps ?? 0) !== S.bumps) {
      S.bumps = w.flags.bumps;
      S.shoveT = 1.3;
      thud(0.9);
    }
    // it gathers itself (a little back), shoves, stays, and slumps home
    const s = S.shoveT;
    T.shift = s < 0.25 ? -0.09 : s < 1.75 ? 0.5 : 0;
    T.heave = s < 0.25 ? -0.03 : s < 0.5 ? 0.07 : s < 1.75 ? 0.02 : s < 2.0 ? -0.04 : 0;
  };
  /** The tear: it wells up along the lower lid, gets too heavy, hangs, lets go. */
  const drip = new Vector3(),
    hung = new Vector3(),
    cry = (t, floor) => {
      const { wells, falls, lands } = TEAR;
      tear.visible = t > wells && t < lands;
      puddle.visible = t >= lands && t < lands + 1.6;
      if (tear.visible) {
        const k = clamp((t - wells) / (falls - wells), 0, 1);
        if (t < falls) {
          // it wells up on the lid, runs over, hangs by a neck that gets thinner
          E.rim(0.34, false, drip, 1.1);
          hung.copy(drip);
          tear.position.set(drip.x, drip.y + 0.075, drip.z + 0.05);
          const run = clamp((k - 0.25) / 0.75, 0, 1);
          shape(
            0.09 + 0.33 * run ** 1.5,
            0.042 + 0.052 * run,
            0.05 + 0.065 * Math.min(1, k * 3) - 0.015 * run,
            0.045 - 0.018 * run,
          );
        } else {
          const q = clamp((t - falls) / (lands - falls), 0, 1);
          shape(0.31, 0.094, 0, 0);
          tear.position.set(hung.x, mix(hung.y - 0.05, floor + 0.31, q * q), hung.z + 0.05);
        }
      }
      if (puddle.visible) {
        const q = clamp((t - lands) / 0.25, 0, 1),
          gone = clamp((t - lands - 1.1) / 0.5, 0, 1);
        puddle.position.set(hung.x, floor + 0.02, hung.z + 0.12);
        puddle.scale.set(
          (0.4 + 0.8 * q) * (1 - 0.6 * gone),
          0.32 - 0.18 * q - 0.1 * gone,
          (0.35 + 0.45 * q) * (1 - 0.6 * gone),
        );
      }
    };
  const face = new Quaternion(),
    gaze = new Quaternion(),
    turn = new Euler(),
    tilt = new Quaternion(),
    Z = new Vector3(0, 0, 1),
    neck = new Vector3(),
    a = new Vector3(),
    b = new Vector3(),
    scale = new Vector3(),
    /** how quickly each part follows: the ball first, the stalk last */
    PACE = {
      gx: 0.85,
      gy: 0.85,
      pupil: 0.6,
      yaw: 0.65,
      pitch: 0.65,
      roll: 0.6,
      heave: 0.7,
      up: 0.6,
      dx: 0.62,
      big: 0.5,
      neck: 0.5,
      back: 0.5,
      ax: 0.42,
      ay: 0.42,
      bx: 0.42,
      by: 0.42,
      thin: 0.6,
      folds: 0.4,
    };
  return {
    P,
    S,
    E,
    back,
    update(w, f) {
      if (f.beat !== beat) {
        const dt = clamp(f.t - last, 1 / 24, 0.2);
        last = f.t;
        beat = f.beat;
        w.flags.tall = clamp((innerHeight / innerWidth - 0.7) / 1.2, 0, 1); // level.ts goes further off on a screen held upright
        act(w, dt);
        for (const k in POSE) P[k] += (T[k] - P[k]) * (S.snap ? 0.9 : (PACE[k] ?? 0.5));
        P.shake = T.shake;
        S.snap = 0;
        if (S.arr < 0) P.shift += clamp((T.shift - P.shift) * 0.45, -0.14, 0.17);
        // the lid falls faster than it lifts
        const q = S.blinkT,
          slow = q < 1.5 ? (q < 0.42 ? q / 0.42 : q < 0.62 ? 1 : 1 - (q - 0.62) / 0.88) : 0,
          shut = Math.max(P.shut, Math.sin((slow * Math.PI) / 2) ** 2),
          breath = Math.floor(f.t * 3) % 8 < 4 ? 0 : 1,
          s = beat % 2 ? 1 : -1,
          /** slants are told by the side it looks to */ side = P.yaw < 0 ? -1 : 1,
          x = eyeX(w) + P.dx,
          reach = Math.max(0, x - HOME.x),
          into = clamp((reach - 0.5) / 0.9, 0, 1),
          big = P.big * (1 + 0.008 * breath),
          tight = room(x + 0.1, big * 0.8),
          high = tight.top - tight.low,
          /** half its height: squashed as it likes, or as it must */ half = Math.min(
            big * HOOD * (1 + P.heave),
            high / 2,
          ),
          sq = mix(1 + P.heave, half / (big * HOOD), into),
          shake = P.shake * s;
        P.shut *= 0.35;
        const L = E.lids,
          m = mix(P.hi, P.lo, 0.75);
        L.hi = mix(P.hi, m, shut) + 0.7 * breath;
        L.lo = mix(P.lo, m, shut);
        L.hiSlant = P.hiSlant * side * (1 - shut);
        L.loSlant = P.loSlant * side * (1 - shut);
        L.hiBow = P.hiBow * (1 - shut);
        L.loBow = P.loBow * (1 - shut) + P.hiBow * 0.5 * shut;
        L.jut = P.jut;
        L.pout = P.pout;
        L.knit = clamp(P.knit + 0.6 * shut, 0, 1);
        // it never keeps them quite shut for longer than three beats: after that a bit of eye looks out
        S.dark = L.hi - L.lo < SLIT ? (S.dark ?? 0) + 1 : 0;
        if (S.dark > 3) {
          const c = (L.hi + L.lo) / 2;
          L.hi = c + SLIT / 2;
          L.lo = c - SLIT / 2;
        }
        E.pupil.value = P.pupil;
        tilt.setFromAxisAngle(Z, P.roll * DEG);
        face.setFromEuler(turn.set(-P.pitch * DEG, P.yaw * DEG, 0, 'YXZ')).premultiply(tilt);
        gaze.setFromEuler(turn.set(-(P.gy - 9 * shut) * DEG, P.gx * DEG, 0, 'YXZ'));
        // never drawn out along the stalk: rather a smaller ball than a long one
        scale.set(Math.min(P.long / Math.sqrt(sq), sq * 1.12), sq, 1);
        const y = mix(
          HOME.y + 0.02 * Math.max(0, P.shift) * s,
          tight.low + half + P.up * Math.max(0, high - 2 * half),
          into,
        );
        where.set(x + P.shift + shake * 0.6, y + shake, HOME.z);
        // the stalk, between floor and roof as well
        const thick = mix(mix(0.42, 0.27, P.thin), 0.44, 1 - into) * big;
        const knee = (o, kx, ky, z) => {
          o.x = where.x + kx * big;
          const r = room(o.x),
            t = thick * 1.15;
          return o.set(o.x, mix(ROOT.y, r.low + t + ky * Math.max(0, r.top - r.low - 2 * t), into), z);
        };
        E.lay({
          from: ROOT,
          to: where,
          size: big,
          scale,
          face,
          gaze,
          neck: neck.set(Math.cos(P.neck * DEG), Math.sin(P.neck * DEG), P.back),
          knees: into > 0 ? [knee(a, P.ax, P.ay, -0.6), knee(b, P.bx, P.by, -0.35)] : [],
          thick: [mix(0.8, 0.44, into), thick / big],
          folds: P.folds,
          run: P.shake * 14,
          beat,
        });
        // (its bulk makes way for the stalk: otherwise that would end in it as in a wall)
        back.position.x = HOME.x - 1.25 - 1.7 * into + clamp(P.shift + 0.12 * reach + shake, -3, 0.55);
        back.position.z = HOME.z - 1.35 - 0.6 * into;
        const cries = w.hero.shell === 'cave' && w.flags.eye === BORED && w.flags.mood === DESPAIR;
        cry(cries ? w.flags.moodT : -1, tight.low);
        S.reach = reach + P.shift;
        glow.how.value = Math.min(1, into * 3);
        glow.mesh.visible = into > 0.01;
      }
      U.open.value = damp(
        U.open.value,
        // in the crack it shuts the light out; further in there is only the stalk in the way
        (1 - clamp(((S.reach ?? 0) - 0.1) / 0.3, 0, 1) + 0.8 * clamp(((S.reach ?? 0) - 0.5) / 0.8, 0, 1)) *
          (1 + 0.3 * clamp(-P.shift / 1.6, 0, 1)),
        16,
        Math.max(f.dt, 0.001),
      );
    },
  };
}
