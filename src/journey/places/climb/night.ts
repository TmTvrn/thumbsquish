/** What the night has added to the sleeper: a row of four soft amber caps on a crag that leans on it, a place behind its ear, and the middle eye that nearly wakes, once. */
// @ts-nocheck
import { Group, Mesh, SphereGeometry } from 'three/webgpu';
import type { World } from '../../../core/world';
import { mindOf } from '../../../rules/mind';
import { boulder, join, noise, strand } from '../../sculpt';
import { LAMPS } from './clay';
import { EYES, tone, weather } from './giant';
import { amber, dome, stalk } from './lamps';
import * as level from './level';

/** The crag that carries the row of caps: a few old stones, one on the other. */
const crag = () =>
  join(
    [
      [15.6, 1.6, -7.2, 5.6, 5.2, 3.6],
      [15.0, 8.0, -6.9, 4.4, 5.0, 3.3],
      [14.8, 13.4, -6.3, 3.9, 3.4, 3.0],
      [18.9, 14.2, -6.6, 2.3, 5.6, 2.5],
    ].map(([x, y, z, a, b, c], i) =>
      tone(boulder([a, b, c], { seed: 60 + i, rough: 0.1, scale: 0.7, detail: 40 }).translate(x, y, z), (X, Y, Z, ny) =>
        weather(X, Y, Z, ny, 0.75),
      ),
    ),
  );
/** The middle eye with its lids apart. Shown only while it nearly wakes. */
function wakingEye(put, stone) {
  const [x, y, r] = EYES[1],
    root = new Group(),
    shell = (size, from, to) => {
      const g = new SphereGeometry(r * size, 48, 26, 0, Math.PI * 2, from * Math.PI, (to - from) * Math.PI),
        P = g.attributes.position;
      g.deleteAttribute('uv');
      for (let i = 0; i < P.count; i++) {
        const k = 1 + 0.02 * noise(P.getX(i) * 1.4, P.getY(i) * 1.4, P.getZ(i) * 1.4);
        P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k);
      }
      g.computeVertexNormals();
      return g;
    },
    old = (g) => tone(g, (X, Y, Z, ny) => weather(X + x, Y + y, Z, ny, 0.95)),
    ball = put(
      tone(shell(0.97, 0, 1), (X, Y) => {
        const s = 1 - 0.25 * Math.max(0, Y / r);
        return [2.5 * s, 2.3 * s, 1.95 * s];
      }),
      stone,
      root,
    ),
    up = put(old(shell(1.08, 0, 0.56)), stone, root),
    low = put(old(shell(1.0, 0.56, 1)), stone, root);
  // the pupil: a flat dark pebble, pressed in
  put(
    tone(
      boulder([r * 0.34, r * 0.36, r * 0.12], { seed: 4, rough: 0.03, detail: 18 }).translate(0, 0, r * 0.93),
      () => [0.05, 0.045, 0.05],
    ),
    stone,
    ball,
  );
  root.position.set(x, y, -4.7);
  root.visible = false;
  return { root, ball, up, low };
}
export function night({ root, chest, put, stone, shelf, asleep }) {
  put(crag(), stone);
  const A = amber(0.58),
    D = dome(0.84, 0.56),
    ball = boulder([0.8, 0.74, 0.76], { seed: 12, rough: 0.03, scale: 0.9, detail: 26 }),
    K = stalk(),
    caps = level.BOUNCES.map((b) => {
      const roll = b.kind === 'roll',
        tall = Math.max(0.3, b.y - b.on - 0.5),
        stem = roll ? null : put(K, shelf),
        m = put(roll ? ball : D, A);
      stem?.position.set(b.u, b.on - 0.06, 0);
      stem?.scale.set(0.85, tall, 0.85);
      m.position.set(b.u, roll ? b.y - 0.72 : b.y - 0.55, 0);
      return { b, m, stem, sq: 0, v: 0 };
    });
  // the trough the round one rolls in
  const at = level.BOUNCES.find((b) => b.kind === 'roll'),
    trough = strand(
      Array.from({ length: 9 }, (_, i) => {
        const k = i / 4 - 1;
        return [at.u + 1.5 * k, at.on + 0.62 + 0.6 * k * k, -0.35];
      }),
      (t) => 0.3 + 0.12 * Math.sin(t * Math.PI),
      { sides: 14, step: 0.12, bark: 0.05, seed: 8 },
    );
  trough.deleteAttribute('uv');
  put(
    tone(trough, () => [1.05, 0.95, 0.85]),
    shelf,
  );
  put(
    join(
      [-0.7, 0.7].map((x) =>
        tone(boulder([0.35, 0.55, 0.4], { seed: 7 + x, detail: 12 }).translate(at.u + x, at.on + 0.2, -0.35), () => [
          0.9, 0.85, 0.8,
        ]),
      ),
    ),
    shelf,
  );
  const eye = wakingEye(put, stone);
  chest.add(eye.root);
  LAMPS[8].set(9.0, 24.7, -1.3, 1);
  let beat = -1;
  return (w: World, f) => {
    for (const e of f.events)
      for (const q of caps)
        if (e.id === q.b.id && (e.type === 'dip' || e.type === 'bounce')) q.v += e.type === 'dip' ? 9 : -9;
    caps.forEach((q, i) => {
      q.v += (-160 * q.sq - 7 * q.v) * f.dt;
      q.sq = Math.max(-0.35, Math.min(0.55, q.sq + q.v * f.dt));
      const s = q.sq + (mindOf(w).spring?.id === q.b.id ? 0.32 : 0),
        du = q.b.group ? (w.groups[q.b.group]?.du ?? 0) : 0;
      q.m.position.x = q.b.u + du;
      if (q.stem) {
        q.m.scale.set(1 + 0.38 * s, 1 - s, 1 + 0.38 * s);
        q.m.rotation.z = -du * 0.48;
        q.stem.rotation.z = -du * 0.7;
      } else {
        q.m.scale.setScalar(1 - 0.25 * s);
        q.m.rotation.z = -du / 0.8;
      }
      // two lamps for four caps, each between a pair
      if (i % 2) LAMPS[6 + (i >> 1)].set((caps[i - 1].m.position.x + q.m.position.x) / 2, q.b.y, 0.2, 1.5);
    });
    if (f.beat === beat) return;
    beat = f.beat;
    const W = level.WAKE,
      t = w.flags.wake ?? 0,
      awake = t > 0 && t < W.shut;
    asleep.visible = !awake;
    eye.root.visible = awake;
    if (!awake) return;
    const open =
      t < W.pause
        ? 0
        : t < W.open
          ? (t - W.pause) / (W.open - W.pause)
          : t < W.hold
            ? 1
            : 1 - (t - W.hold) / (W.shut - W.hold);
    eye.root.rotation.z = t < W.pause ? (f.beat % 2 ? 0.045 : -0.045) : 0.03;
    eye.up.rotation.x = -0.75 * open;
    eye.low.rotation.x = 0.22 * open;
    // it looks down, at him
    eye.ball.rotation.set(0.16 - 0.1 * (1 - open), Math.max(-0.6, Math.min(0.6, (w.hero.u - EYES[1][0]) * 0.12)), 0);
  };
}
