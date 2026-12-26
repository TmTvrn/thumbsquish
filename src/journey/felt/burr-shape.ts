/**
 * How a burr is made: a ball of matted, plum-dark wool full of hooked thorns, with one wet eye under two tufts of brow, and a mouth that is swapped for another with every mood (as in a stop-motion film).
 * All that a burr wants is to hold something. Its face says so: the brows go up in the middle like a beggar's, and only come down when it takes aim.
 *   burrFigure(root, r, kind)     one of them, radius r, in a group at 0, 0. face({...}) sets it, once a beat
 *   hookShape()  the barbed seed on its thread, pointing along +x      claw()  one thorn      wound(r)  yarn wound round it, turn after turn
 */
// @ts-nocheck
import { BufferGeometry, Group } from 'three/webgpu';
import { boulder, dice, join, strand, v3 } from '../sculpt';
import { bumps, melt, net, skinned, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { skin } from '../worlds/skin';
import { eye } from './eye';
import { blend, fleece, many, once, put, RED, strips, thread, tuft, WOOL, yarn } from './wool';

export type Kind = 'plain' | 'big' | 'little';
const [PLUM, DUSK, ROSE, DEEP] = colours('#4a2730', '#2c161f', '#8a5350', '#160b10');
const BODY = {
  plain: '#6d3b40',
  big: '#6a383d',
  little: '#96605a',
};
/** matted wool, and horn for whatever is hooked */
export const hideOf = () =>
  once('burr hide', () =>
    skin(
      { layer: 'felt', size: 1.9, rough: 0.95, bump: 0.12, own: 0.15, contrast: 1.15 },
      { layer: 'wood', size: 0.7, rough: 0.4, bump: 0.7, own: 0.1, contrast: 0.7 },
      { local: true, fuzz: { color: '#ffc4ac', power: 0.85 } },
    ),
  );
/** `skin` of a joined piece: its last number says which of the two materials it is. */
const wooly = (g, a, b = a, t = undefined) => blend(g, a, b, t, () => 0),
  horn = (g, a, b = a, t = undefined) => blend(g, a, b, t, () => 1);
const EYE = { plain: [0.17, 0.62, 0.52], big: [0.22, 0.68, 0.45], little: [0.14, 0.52, 0.6] },
  MOUTH = { plain: -0.47, big: -0.36, little: -0.58 };

/** A thorn that stands on `at` (a direction), so long, its end hooked round to `round`. */
function thorn(at, long, thick, round, from = 0.86) {
  const p = (k, s) => at.clone().multiplyScalar(from + k * long).addScaledVector(round, s * long); // prettier-ignore
  const g = strand(
    [p(0, 0), p(0.5, 0.03), p(0.88, 0.16), p(1, 0.42), p(0.9, 0.62)],
    (t) => thick * (1 - t) ** 0.8 + 0.012,
    { sides: 6, step: long / 5, bark: 0.2 },
  );
  const r0 = from + 0.1 * long;
  return horn(g, '#2a1218', '#c98d62', (x, y, z) => {
    const k = Math.min(1, Math.max(0, (Math.hypot(x, y, z) - r0) / (0.95 * long)));
    return k * k;
  });
}
const body = (kind: Kind) =>
  once(`burr${kind}`, () => {
    const [ey, ez, er] = EYE[kind],
      my = MOUTH[kind],
      soft = kind === 'little',
      s = kind === 'big' ? 7 : soft ? 3 : 1,
      f = (x, y, z) => {
        const r = Math.hypot(x, y, z),
          e = Math.hypot(x, y - ey, z - ez);
        let d = r - 1 - 0.09 * bumps(x * 2.3 + s, y * 2.3, z * 2.3) - 0.045 * bumps(x * 6 + s, y * 6, z * 6);
        d = melt(d, e - er * 1.17, 0.16); // the ring round its eye
        for (const q of [-1, 1]) d = melt(d, Math.hypot(x - q * 0.4, (y - my - 0.13) * 1.15, z - 0.68) - 0.24, 0.16); // cheeks
        d = melt(d, Math.hypot(x * 0.7, y - my + 0.13, z - 0.76) - 0.16, 0.14); // and a lip that sticks out
        // the eye sits in it like an egg in a cup: open toward us
        return Math.max(d, er * 1.03 - e, er * 1.2 - Math.hypot(x, y - ey, z - ez - er * 0.78));
      },
      paint = (x, y, z, nx, ny, nz, o) => {
        const e = Math.hypot(x, y - ey, z - ez);
        lay(o, DUSK, PLUM, step(-0.5, 0.5, ny + 0.4 * bumps(x * 3, y * 3, z * 3)));
        over(o, ROSE, (soft ? 0.75 : 0.42) * step(0.1, 0.8, bumps(x * 2.1 + 4, y * 2.1, z * 2.1) + 0.5 * ny));
        over(o, ROSE, 0.6 * step(er * 1.45, er * 1.1, e));
        over(o, DEEP, 0.9 * step(er * 1.09, er * 1.02, e));
        o.mix = 0;
      },
      B = 1.35,
      n = net(f, [-B, -B, -B], [B, B, B], kind === 'big' ? 0.085 : 0.115),
      parts = [skinned(n, f, paint, 0.6)],
      d = dice(s + 5),
      count = kind === 'big' ? 74 : soft ? 26 : 50;
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count,
        a = i * 2.39996 + 0.7,
        q = Math.sqrt(1 - y * y),
        at = v3(Math.cos(a) * q, y, Math.sin(a) * q).normalize();
      // its face is free, and nobody sees its back
      if ((at.z > 0.5 && Math.abs(at.x) < 0.78) || at.z < -0.75) continue;
      const round = v3(-at.y, at.x, 0.25 * (d() - 0.5)),
        long = (soft ? 0.3 : kind === 'big' ? 0.3 : 0.36) * (0.75 + 0.6 * d());
      parts.push(thorn(at, long, soft ? 0.075 : kind === 'big' ? 0.085 : 0.1, round.normalize()));
    }
    return join(parts);
  });
/** The down on it: short stiff hairs that stand off all round, so that it has a soft edge between its thorns. */
const down = (kind: Kind) =>
  once(`down${kind}`, () => {
    const d = dice(31),
      [ey, ez, er] = EYE[kind],
      n = kind === 'big' ? 420 : 260,
      list = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n,
        a = i * 2.39996,
        q = Math.sqrt(1 - y * y),
        out = v3(Math.cos(a) * q, y, Math.sin(a) * q);
      if (out.z < -0.5 || out.distanceTo(v3(0, ey, ez)) < er * 1.35 || (out.z > 0.6 && Math.abs(out.y - MOUTH[kind]) < 0.25 && Math.abs(out.x) < 0.5)) continue; // prettier-ignore
      const h = 0.11 + 0.13 * d(),
        // combed down, a little to the side
        fall = v3(0.5 * (d() - 0.5) - out.x * 0.1, -0.75, 0.3 * d());
      list.push({
        p: [0, 0.5, 1].map((t) => out.clone().multiplyScalar(0.98 + h * t).addScaledVector(fall, h * t * t)), // prettier-ignore
        n: [out, out, out],
        w: (t) => 0.02 * (1.1 - t),
        dark: 0.55,
      });
    }
    return strips(list);
  });
export type Mood = 'sulk' | 'oh' | 'grin' | 'chew' | 'glad' | 'gag';
const mouth = (kind: Kind, mood: Mood) =>
  once(`mouth${kind}${mood}`, () => {
    const k = kind === 'little' ? 0.72 : kind === 'big' ? 1.25 : 1,
      z = (x) => -0.45 * x * x,
      lip = (pts, r = 0.05) => wooly(strand(pts.map(([x, y]) => [x * k, y * k, z(x * k)]), r * k, { sides: 7, step: 0.05, bark: 0.3 }), '#8d4a48'), // prettier-ignore
      dark = (rx, ry, y = 0) => wooly(boulder([rx * k, ry * k, 0.05], { detail: 14, rough: 0.05 }), '#1a090c').translate(0, y * k, -0.035), // prettier-ignore
      tooth = (x, y, h, r = 0.05) =>
        horn(
          strand([[x * k, y * k, z(x * k) + 0.02], [x * k + 0.01, (y + h * 0.6) * k, z(x * k) + 0.05], [x * k, (y + h) * k, z(x * k) + 0.04]], (t) => r * k * (1 - 0.72 * t), { sides: 6, step: 0.04 }), // prettier-ignore
          '#d9c294',
          '#f3e6c6',
          (_, yy) => Math.min(1, Math.abs(yy - y * k) / Math.abs(h * k)),
        ),
      ring = (rx, ry) => lip(Array.from({ length: 11 }, (_, i) => [Math.cos((i / 10) * 6.283) * rx, Math.sin((i / 10) * 6.283) * ry])); // prettier-ignore
    switch (mood) {
      case 'oh':
        return join([dark(0.13, 0.15), ring(0.13, 0.15)]);
      case 'grin': // too many teeth, all of them its own
        return join([
          dark(0.33, 0.13, -0.03),
          lip([[-0.4, 0.1], [-0.2, 0.05], [0, 0.03], [0.2, 0.05], [0.4, 0.12]]), // prettier-ignore
          lip([[-0.4, 0.1], [-0.27, -0.09], [0, -0.17], [0.27, -0.08], [0.4, 0.12]]), // prettier-ignore
          ...[-0.24, -0.09, 0.05, 0.2].map((x, i) => tooth(x, 0.05, -0.1 - 0.03 * (i % 2))),
          tooth(-0.14, -0.13, 0.09),
          tooth(0.13, -0.12, 0.1),
        ]);
      case 'chew':
        return join([lip([[-0.26, 0.03], [-0.16, -0.05], [-0.06, 0.04], [0.05, -0.04], [0.15, 0.04], [0.26, -0.02]], 0.06), tooth(0.1, 0, -0.1)]); // prettier-ignore
      case 'glad':
        return join([lip([[-0.31, 0.11], [-0.2, 0], [0, -0.06], [0.2, 0], [0.31, 0.11]]), tooth(0.09, -0.02, -0.1)]); // prettier-ignore
      case 'gag': // a thread across it
        return join([lip([[-0.28, 0], [-0.1, 0.02], [0.1, -0.01], [0.28, 0.02]], 0.045)]); // prettier-ignore
      default:
        return join([
          lip([[-0.29, -0.09], [-0.17, 0.02], [0, 0.05], [0.17, 0.02], [0.29, -0.1]], 0.055), // prettier-ignore
          lip([[-0.13, -0.07], [0, -0.05], [0.13, -0.075]], 0.055), // prettier-ignore
          tooth(-0.13, 0, 0.13),
        ]);
    }
  });
/** Half a brow: a tuft of the same matted wool, combed outward, thick in the middle. It hangs from its inner end. */
const brow = () =>
  once('brow', () =>
    wooly(
      join(
        Array.from({ length: 7 }, (_, i) => {
          const y = 0.05 * (i % 3) - 0.03,
            x = 0.05 * i;
          return strand([[x - 0.06, y, 0.03 * (i % 2)], [x + 0.07, y + 0.055, 0.07], [x + 0.2, y - 0.005 * i, 0]], (t) => 0.062 * Math.sin(0.6 + 2.2 * t) + 0.01, { sides: 6, step: 0.06, bark: 0.3, seed: i + 1 }); // prettier-ignore
        }),
      ),
      '#3a1c22',
      '#8a5048',
      (x, y) => Math.min(1, Math.max(0, y * 7)),
    ),
  );
export const claw = () => once('claw', () => thorn(v3(1, 0, 0), 1, 0.17, v3(0, 1, 0), 0));
/** The seed on its thread: a knot of wool with barbs all bent back, so that it goes in and never out. */
export const hookShape = () =>
  once('hook', () => {
    const parts = [wooly(boulder([0.62, 0.55, 0.55], { seed: 4, rough: 0.25, detail: 16 }), '#2c161f', '#7a464a', (x, y) => Math.max(0, y))]; // prettier-ignore
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 * 2.0,
        row = i % 3,
        n = v3(0.95 - 0.55 * row, Math.cos(a + row), Math.sin(a + row)).normalize(),
        back = v3(-1, 0, 0).addScaledVector(n, n.x).normalize();
      parts.push(thorn(n, 0.95, 0.15, back, 0.4));
    }
    for (const x of [-0.42, -0.54]) parts.push(wooly(strand(Array.from({ length: 9 }, (_, i) => [x, Math.cos((i / 9) * 6.283) * 0.36, Math.sin((i / 9) * 6.283) * 0.36]), 0.09, { sides: 6, step: 0.12, closed: true }), RED)); // prettier-ignore
    return join(parts);
  });
/** Yarn round a ball of radius 1: which way each turn lies, and how far off the middle. None of them covers its eye. */
const TURNS = [
  [0.12, 1, 0.1, -0.56],
  [0.5, 0.25, 0.8, 0.02],
  [-0.2, 1, 0.12, 0.66],
  [-0.55, 0.3, 0.78, 0.05],
  [0.1, 1, 0.3, -0.74],
];
const winding = () =>
  once('winding', () => {
    const d = dice(12);
    return join(
      TURNS.flatMap(([x, y, z, off]) => {
        const n = v3(x, y, z).normalize(),
          a = v3(0, 0, 1).cross(n).normalize(),
          b = n.clone().cross(a);
        return [0, 1, 2, 3].map((k) => {
          const o = off + (k - 1.5) * 0.1,
            wob = d() * 6;
          return thread(
            Array.from({ length: 25 }, (_, i) => {
              const t = (i / 24) * 6.283 + wob * 0.02,
                h = o + 0.05 * Math.sin(t * 2 + wob) + 0.02 * Math.sin(t * 5 + k),
                r = Math.sqrt(Math.max(0.05, 1.12 - h * h)) + 0.03 * (k % 2) + 0.03 * Math.sin(t * 3 + wob);
              return n.clone().multiplyScalar(h).addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r); // prettier-ignore
            }),
            0.047,
            { step: 0.22 },
          );
        });
      }),
    );
  });

export function burrFigure(root, r: number, kind: Kind = 'plain') {
  const g = new Group(),
    face = new Group(),
    cover = hideOf(),
    [ey, ez, er] = EYE[kind];
  g.add(face);
  root.add(g);
  g.scale.setScalar(r);
  put(face, body(kind), cover);
  put(face, down(kind), fleece(kind === 'little' ? '#a06a60' : '#7c464a', 0.9), false);
  const look = eye(face, er, { ring: kind === 'little' ? '#d39a48' : '#d08a32', lid: BODY[kind], hem: '#a46a5e', cover }); // prettier-ignore
  look.g.position.set(0, ey, ez);
  const brows = [-1, 1].map((s) => {
      const m = put(face, brow(), cover),
        k = kind === 'little' ? 0.62 : er * 2.05;
      m.scale.set(s * k, k, k);
      return m;
    }),
    lips = put(face, mouth(kind, 'sulk'), cover);
  const mz = kind === 'little' ? 0.86 : 0.99;
  lips.position.set(0, MOUTH[kind], mz);
  // the thread wound round it
  const bands = put(g, winding(), yarn(RED, 5)),
    turns = bands.geometry.index.count;
  const coil = new BufferGeometry(); // the same thread for all of them, but each has its own length of it
  for (const k in bands.geometry.attributes) coil.setAttribute(k, bands.geometry.attributes[k]);
  coil.setIndex(bands.geometry.index);
  bands.geometry = coil;
  // what it has taken off him, worn on top, and never quite straight
  const wig = many(face, tuft('mid'), fleece(WOOL), 12, { still: true }),
    curl = kind === 'little' ? put(face, once('curl', () => wooly(strand([[0, 0.9, 0.1], [0.05, 1.3, 0.12], [0.3, 1.52, 0.12], [0.48, 1.32, 0.12], [0.33, 1.2, 0.12]], (t) => 0.1 - 0.07 * t, { sides: 7, step: 0.08 }), '#4a2730', '#96605a', (x, y) => Math.min(1, y - 0.8))), cover) : null; // prettier-ignore
  let worn = -1;
  return {
    g,
    face,
    eye: look,
    lips,
    curl,
    r,
    /** brow: -1 begging .. 1 mean. Everything else: eye.ts */
    set(q: { x: number; y: number; lid: number; brow: number; mood: Mood; wide?: number; tilt?: number }) {
      look.set(q.x, q.y, q.lid, q.wide, q.tilt);
      brows.forEach((m, i) => {
        const s = i ? 1 : -1,
          up = er * (1.12 + 0.18 * (1 - q.lid) - 0.24 * Math.max(0, q.brow));
        m.position.set(s * 0.05, ey + up + er * 0.32 * Math.max(0, -q.brow), ez + er * (0.72 - 0.1 * Math.max(0, -q.brow))); // prettier-ignore
        m.rotation.z = s * (0.5 * q.brow - 0.12) + (q.tilt ?? 0) * 0.4;
      });
      lips.geometry = mouth(kind, q.mood);
    },
    /** 0..5 turns of thread on it, as far as they go */
    wind(k: number) {
      bands.visible = k > 0.03;
      bands.geometry.setDrawRange(0, Math.floor((turns * Math.min(5, k)) / 5 / 3) * 3);
    },
    /** So many coats of wool on its head. */
    wears(n: number) {
      if (n === worn) return;
      worn = n;
      wig.begin();
      for (let i = 0; i < Math.min(12, n * 4); i++) {
        const a = i * 2.4 + 0.6,
          s = 0.62 * Math.sqrt((i % 4) / 3.2);
        wig.add(Math.cos(a) * s + 0.06, 0.98 + 0.2 * Math.floor(i / 4) + 0.14 * (1 - s), Math.sin(a) * s * 0.7 + 0.06, 0.4 + 0.06 * (i % 3), 0.33, 0.4, a); // prettier-ignore
      }
      wig.end();
    },
  };
}
