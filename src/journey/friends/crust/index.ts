/**
 * The rock lady (b2/crust-b, with the cracks and the pride of crust-a): three cut stones, set askew, and a bowl in her back.
 * She looks over her shoulder. When a pinch lies in the bowl his clay runs through all her cracks up to her eyes.
 */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { boulder, dice, join } from '../../sculpt';
import { cracks, dyed, face, flesh, hewn, running } from '../clay';
import { createCrustState, stepCrust, type CrustState } from './rules';

export * from './rules';

const DYES = ['#e2c79e', '#d8b98e', '#d2a497', '#c4958d', '#e6cfab'];
const LOW: [number, number, number] = [0.05, 0.36, 0],
  MID: [number, number, number] = [-0.07, 0.96, 0.02],
  HEAD: [number, number, number] = [0.05, 1.56, 0.03];

/** `yaw`: how far her body is turned from the eye (0: she faces it). `steps`: she runs her own rules (where no place does it for her). */
export function buildCrust(
  given: CrustState | ((w: World) => CrustState) = createCrustState('canyon', 2, 0, -1),
  o: { z?: number; yaw?: number; steps?: boolean; /** somebody else places her */ held?: boolean } = {},
) {
  const of = typeof given === 'function' ? given : () => given,
    steps = o.steps ?? typeof given !== 'function',
    root = new Group(),
    body = new Group(),
    head = new Group(),
    clay = flesh(),
    run = running();
  root.add(body);
  const put = (g, to) => {
    const q = new Mesh(g, clay);
    q.castShadow = q.receiveShadow = true;
    to.add(q);
    return q;
  };
  const back: [number, number, number] = [0.02, 0.42, -0.9],
    low = hewn([0.84, 0.44, 0.76], { seed: 3, uneven: 0.06, dyes: DYES, cuts: 84, sits: 0.8 }),
    mid = hewn([0.65, 0.4, 0.6], {
      seed: 8,
      uneven: 0.06,
      dyes: DYES,
      cuts: 72,
      sits: 0.9,
      detail: 84,
      bowl: { to: back, wide: 0.86, deep: 0.62 },
    }),
    top = hewn([0.45, 0.43, 0.43], {
      seed: 5,
      dyes: DYES.slice(0, 2).concat('#e6cfab'),
      cuts: 78,
      uneven: 0.04,
      sits: 0.86,
    });
  const tilt = 0.09,
    turn = (p) => {
      const c = Math.cos(tilt),
        s = Math.sin(tilt);
      return [p.x * c - p.y * s + MID[0], p.x * s + p.y * c + MID[1], p.z + MID[2]];
    };
  low.g.translate(...LOW);
  mid.g.rotateZ(tilt).translate(...MID);
  // crumbs that have fallen off her
  const d = dice(4),
    fallen = Array.from({ length: 11 }, (_, i) => {
      const a = d() * 6.283,
        r = 0.86 + d() * 0.42,
        s = 0.03 + 0.055 * d() ** 2;
      return dyed(boulder([s * 1.2, s * 0.8, s], { seed: i + 2, rough: 0.3, detail: 7 }), DYES[i % 5]).translate(
        Math.cos(a) * r,
        s * 0.5,
        Math.sin(a) * r * 0.9,
      );
    });
  put(join([low.g, mid.g, ...fallen]), body);
  head.position.set(...HEAD);
  body.add(head);
  put(top.g, head);
  // his clay finds its way: out of the bowl, down over both stones, and up to her face
  const line = (at, n, a0, a1, y0, y1, wild, seed) => {
      const q = dice(seed);
      return Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n,
          a = a0 + (a1 - a0) * t + (i && i < n ? (q() - 0.5) * wild : 0),
          y = y0 + (y1 - y0) * t + (i && i < n ? (q() - 0.5) * wild * 0.6 : 0),
          c = Math.sqrt(Math.max(0.05, 1 - y * y));
        return at(Math.sin(a) * c, y, Math.cos(a) * c);
      });
    },
    onMid = (x, y, z) => turn(mid.on(x, y, z, 1.005)),
    onLow = (x, y, z) => {
      const p = low.on(x, y, z, 1.005);
      return [p.x + LOW[0], p.y + LOW[1], p.z + LOW[2]];
    },
    onTop = (x, y, z) => top.on(x, y, z, 1.005);
  // the angles go round her: PI is her back, 0 her front
  body.add(
    cracks(
      [
        { on: line(onMid, 9, 2.95, 0.9, 0.36, -0.15, 0.3, 1), from: 0.12, to: 0.5, r: 0.022 },
        { on: line(onMid, 9, -2.95, -0.8, 0.36, -0.05, 0.3, 2), from: 0.12, to: 0.5, r: 0.022 },
        { on: line(onMid, 7, 3.05, 2.3, 0.2, -0.75, 0.3, 3), from: 0.1, to: 0.35, r: 0.024 },
        { on: line(onMid, 4, 1.6, 1.3, 0.1, 0.6, 0.3, 4), from: 0.32, to: 0.55 },
        { on: line(onMid, 4, -1.6, -1.1, 0.15, -0.55, 0.3, 5), from: 0.32, to: 0.55 },
        { on: line(onMid, 4, 2.2, 1.9, 0.22, 0.62, 0.3, 21), from: 0.2, to: 0.42, r: 0.014 },
        { on: line(onMid, 4, -2.2, -1.8, 0.2, -0.5, 0.3, 22), from: 0.2, to: 0.42, r: 0.014 },
        { on: line(onLow, 4, 2.0, 2.2, 0.55, -0.2, 0.3, 23), from: 0.42, to: 0.62, r: 0.014 },
        { on: line(onLow, 4, -2.0, -2.3, 0.55, -0.1, 0.3, 24), from: 0.42, to: 0.62, r: 0.014 },
        { on: line(onMid, 4, 0.9, 0.2, -0.15, 0.15, 0.3, 6), from: 0.48, to: 0.66 },
        { on: line(onLow, 7, 2.4, 1.0, 0.72, 0.1, 0.3, 7), from: 0.3, to: 0.66, r: 0.022 },
        { on: line(onLow, 7, -2.5, -0.9, 0.7, 0.2, 0.3, 8), from: 0.3, to: 0.66, r: 0.022 },
        { on: line(onLow, 5, 3.1, 2.7, 0.7, -0.3, 0.3, 9), from: 0.28, to: 0.5, r: 0.024 },
        { on: line(onLow, 4, 1.5, 1.7, 0.3, -0.45, 0.3, 10), from: 0.5, to: 0.7 },
        { on: line(onLow, 4, -1.3, -0.5, 0.4, -0.3, 0.3, 11), from: 0.5, to: 0.72 },
        { on: line(onLow, 4, 1.0, 0.2, 0.1, 0.35, 0.3, 12), from: 0.62, to: 0.78 },
      ],
      run,
    ),
  );
  head.add(
    cracks(
      [
        { on: line(onTop, 6, 2.6, 0.86, -0.5, 0.12, 0.25, 13), from: 0.66, to: 0.94, r: 0.018 },
        { on: line(onTop, 6, -2.4, -0.9, -0.45, 0.2, 0.25, 14), from: 0.66, to: 0.94, r: 0.018 },
        { on: line(onTop, 5, 1.8, 1.0, -0.1, 0.75, 0.3, 15), from: 0.78, to: 1, r: 0.015 },
        { on: line(onTop, 4, -1.6, -1.9, 0.1, 0.7, 0.3, 16), from: 0.8, to: 1, r: 0.015 },
      ],
      run,
    ),
  );
  const looks = face(
    {
      eyes: { x: 0.165, y: 0.05, z: 0.32, r: 0.105 },
      skin: '#dcbd94',
      lid: '#c9968c',
      lips: '#a4605a',
      blush: '#c08a72',
      mouth: { y: -0.15, z: 0.425, w: 0.095 },
      lashes: true,
    },
    clay,
  );
  head.add(looks.root);
  // the pinch that lies in the bowl and melts into her
  const lump = new Mesh(boulder([0.3, 0.27, 0.16], { seed: 6, rough: 0.12, detail: 20 }), cracks([{ on: [[0, 0, 0], [0, 0.1, 0], [0, 0.2, 0]], from: -1, to: -1 }], running()).material); // prettier-ignore
  lump.geometry.setAttribute('when', lump.geometry.attributes.band.clone());
  lump.geometry.attributes.when.array.fill(-1);
  const hole = mid.on(...back, 0.92);
  lump.position.set(...turn(hole));
  lump.lookAt(lump.position.x, lump.position.y + 0.45, lump.position.z - 1);
  body.add(lump);
  body.rotation.y = o.yaw ?? 0;
  let beat = -1,
    yaw = 0;
  const pose = (c: CrustState, w?: World, b = 0) => {
    const h = w?.hero,
      here = h && h.shell === c.shell,
      dx = here ? h.u - c.u : 0,
      p = c.puff,
      j = b % 2 ? 1 : -1,
      busy = c.phase === 'filling' || c.phase === 'waking';
    if (!o.held) root.position.set(c.u, c.y, o.z ?? -0.35);
    body.scale.set(p, 1 / Math.sqrt(p) + (p - 1) * 0.9, p);
    body.rotation.z = c.phase === 'glad' ? 0.03 * Math.sin(b * 0.52) : busy ? j * 0.02 : 0;
    // her head follows him slowly, and only as far as dignity allows
    const goal = c.phase === 'waking' ? 0 : Math.max(-0.75, Math.min(0.75, dx * 0.28));
    if (b % 3 === 0) yaw += Math.max(-0.2, Math.min(0.2, goal - yaw));
    head.rotation.set(0, yaw - (o.yaw ?? 0), c.tilt * 0.7 + 0.05);
    head.position.y = HEAD[1] + (busy ? 0.02 * (1 + j) : 0) + (c.phase === 'glad' ? 0.012 * Math.sin(b * 1.04) : 0);
    run.value = c.vein * 1.06;
    lump.visible = c.vein > 0;
    lump.scale.setScalar(1 - 0.35 * c.vein);
    const blink = b % 47 < 2 && !busy;
    looks.set({
      lid: blink ? 1 : c.lid * 0.86,
      lookX: Math.max(-1, Math.min(1, dx * 0.4 - yaw)),
      lookY: here ? Math.max(-1, Math.min(1, (h.y - c.y - 0.9) * 0.4)) : 0,
      brow: c.phase === 'dry' ? 0.75 : c.phase === 'filling' ? -0.9 : c.phase === 'waking' ? 1 : -0.25,
      mood: c.phase === 'filling' ? 'oh' : c.phase === 'glad' || c.phase === 'helping' ? 'glad' : 'proud',
    });
  };
  if (typeof given !== 'function') pose(given);
  return {
    root,
    state: typeof given === 'function' ? undefined : given,
    update(w: World, f: Frame) {
      if (f.beat === beat) return;
      beat = f.beat;
      const c = of(w);
      if (steps) stepCrust(c, w, 1 / 12);
      pose(c, w, f.beat);
    },
  };
}
