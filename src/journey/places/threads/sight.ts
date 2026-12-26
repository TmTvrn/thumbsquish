/** What one sees on the Long Ravel and nowhere else: the whole country is being wound up. A ball of red yarn as big as a mountain turns behind the hills like a sun that goes down, and thread after thread runs to it out of the knitted hills. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { surfaceOf } from '../../felt/hills';
import type { Sight } from '../../felt/scene';
import { blend, fleece, line, once, put, RED, rnd, thread, yarn } from '../../felt/wool';
import { boulder, dice, join, v3 } from '../../sculpt';

/** Where the hills are still knitted: x, in which row, how wide, how many rows of stitches are left. */
const SHAWLS = [
  [-4, 0, 9, 5],
  [15, 1, 15, 6],
  [33, 0, 10, 4],
  [49, 1, 16, 7],
  [68, 0, 9, 5],
  [86, 1, 16, 6],
  [101, 0, 11, 6],
  [121, 1, 15, 5],
  [139, 0, 10, 5],
];
const BIG = 11;
/** Wound this way and that, round enough to be looked at as big as a mountain. */
const wound = () =>
  once('mountain of yarn', () => {
    const d = dice(4),
      list = [];
    for (let k = 0; k < 10; k++) {
      const n = v3(d() - 0.5, d() - 0.5, (d() - 0.5) * 1.6).normalize(),
        a = v3(0.3, 1, 0.2).cross(n).normalize(),
        b = n.clone().cross(a);
      for (let i = 0; i < 6; i++) {
        const h = (i - 2.5) * 0.098,
          r = Math.sqrt(1 - h * h) * (0.945 + 0.011 * k);
        list.push(thread(Array.from({ length: 34 }, (_, j) => {
          const t = (j / 34) * 6.2832;
          return n.clone().multiplyScalar(h + 0.02 * Math.sin(t * 2 + k)).addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r);
        }), 0.056, { step: 0.17, sides: 5, closed: true })); // prettier-ignore
      }
    }
    return join(list);
  });
export async function sight({ root, stage, hour, way, lo, hi, rest }: Sight) {
  const ends = [];
  for (const [i, [x0, n, wide, rows]] of SHAWLS.entries()) {
    const r = hour.rows[n],
      at = surfaceOf(r, way),
      s = n ? 1.7 : 1,
      out = [0, 0, 0],
      list = [];
    for (let k = 0; k < rows; k++) {
      const p = [],
        left = k === 0 ? wide * 0.55 : wide - (rows - k) * 0.35, // the topmost is half undone
        loops = Math.round(left / (0.62 * s));
      for (let q = 0; q <= loops * 6; q++) {
        const a = (q / 6) * 6.283,
          x = x0 - wide / 2 + (q / (loops * 6)) * left + 0.2 * s * Math.sin(2 * a),
          t = -0.05 + (k * 0.62 * s + 0.44 * s * Math.cos(a)) / (0.16 * Math.abs(r.z) + 0.8) / (k < 2 ? 1.1 : 0.95);
        at(x, t, out);
        p.push([out[0], out[1] + 0.07 * s, out[2] + 0.09 * s + 0.05 * s * Math.cos(2 * a)]);
      }
      list.push(thread(p, 0.07 * s, { step: 0.2 * s, sides: 5 }));
      // (only from the second row of hills: from the first it would have to go through them)
      if (!k && n) ends.push(p[p.length - 1]);
    }
    put(root, join(list), yarn('#a5524c', 2.4 / s), false);
    if (i % 2) await rest();
  }
  const ball = new Group();
  put(ball, once('yarncore', () => blend(boulder(0.93, { detail: 24, rough: 0.02 }), '#7a2c30')), fleece('#ffffff', 0.2), false); // prettier-ignore
  put(ball, wound(), yarn(RED, 1.6), false);
  ball.scale.setScalar(BIG);
  root.add(ball);
  const lines = [0, 1, 2, 3, 4].map((i) => line(root, '#b8443e', { n: 22, r: 0.1 + 0.02 * i }));
  let beat = -1,
    was = NaN;
  const spin = new Group();
  root.add(spin);
  return (w: World, f: Frame) => {
    const x = stage.camera.position.x,
      k = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
    // it goes along with him, as whatever is very far does, and sinks
    ball.position.set(x + 15 - 27 * k, 7.8 - 6.5 * k + 0.35 * way(x), -56);
    if (f.beat === beat) return;
    beat = f.beat;
    // a tug, and a rest, and a tug
    const t = (f.beat % 30) / 30;
    ball.rotation.z -= 0.012 + (t < 0.3 ? 0.05 * Math.sin((t / 0.3) * 3.14) : 0);
    ball.scale.setScalar(BIG * (1 + 0.006 * Math.sin(t * 12) * (t < 0.4 ? 1 : 0)));
    let n = 0;
    for (const [i, e] of ends.entries()) {
      if (n >= lines.length || Math.abs(e[0] - x) > 30) continue;
      const a = 0.9 + 1.3 * rnd(i),
        tight = t < 0.3 ? 0.4 : 1;
      lines[n](e[0], e[1], ball.position.x + Math.cos(a) * BIG * 0.96, ball.position.y + Math.sin(a) * BIG * 0.96, 0.1 + 0.05 * (i % 2), 1.2 * tight, 0, e[2], -54); // prettier-ignore
      n++;
    }
    for (; n < lines.length; n++) lines[n]();
    was = x;
  };
}
