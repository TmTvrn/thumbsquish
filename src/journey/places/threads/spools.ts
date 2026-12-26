/** The threads he pulls: from the sling, up over a burl that turns with them, to what hangs on the other end. And the ball after it has wound up the last road: it sails over the edge behind him, bounces, and lies there. */
// @ts-nocheck
import type { World } from '../../../core/world';
import { ballOfYarn, burl } from '../../felt/knit';
import { endOf } from '../../felt/rules';
import { line } from '../../felt/wool';
import { BALL, END, flownFor, PULLS, LOOP, RUNS } from './level';

/** Where it comes to rest, how big it is by then. */
const RESTS = 137.4,
  BIG = 1.7;
export function spools(K, root) {
  const machines = PULLS.map((p) => {
    const a = (p.loop[0] + p.loop[1]) / 2,
      b = (p.leaf[0] + p.leaf[1]) / 2,
      top = p.y + p.high + 4;
    line(root)(a, top + 0.45, b, top + 0.45, 0.06, 0.12);
    return { p, a, b, top, knobs: [burl(root, a, top), burl(root, b, top)], l: [0, 1, 2, 3].map(() => line(root)) };
  });
  const ball = ballOfYarn(root);
  ball.scale.setScalar(BIG);
  const from = [endOf(RUNS.last), RUNS.last.parts[RUNS.last.parts.length - 1].path[1][1] + BIG],
    [one, two] = BALL.lands;
  return (w: World) => {
    for (const { p, a, b, top, l, knobs } of machines) {
      const low = w.groups[`${p.id}leaf`]?.dy ?? 0,
        loop = LOOP + (w.groups[`${p.id}loop`]?.dy ?? 0),
        leaf = p.y + low,
        tight = (w.flags[`${p.id}had`] ?? 0) > 0 ? 0.065 : 0.05,
        half = (p.loop[1] - p.loop[0]) / 2 - 0.05,
        wide = (p.leaf[1] - p.leaf[0]) / 2 - 0.1;
      l[0](a - half, loop, a - 0.32, top, tight);
      l[1](a + half, loop, a + 0.32, top, tight);
      l[2](b - wide, leaf, b - 0.32, top, tight);
      l[3](b + wide, leaf, b + 0.32, top, tight);
      for (const k of knobs) k.turn(-low * 2);
    }
    const t = flownFor(w);
    ball.visible = t !== undefined;
    if (t === undefined) return;
    const floor = END.y + BIG,
      hop = (q, high) => 4 * high * q * (1 - q);
    let x = from[0],
      y = from[1],
      flat = 0;
    if (t < one) {
      const q = t / one;
      x += q * 14;
      y += (floor - y) * q * q + hop(q, 1.2);
    } else if (t < two) {
      const q = (t - one) / (two - one);
      x += 14 + q * 3;
      y = floor + hop(q, 1.3);
      flat = Math.max(0, 1 - q * 5);
    } else {
      x += 17 + (RESTS - from[0] - 17) * (1 - Math.exp(-(t - two) * 1.4));
      y = floor;
      flat = Math.max(0, 1 - (t - two) * 5) * 0.6;
    }
    ball.scale.set(BIG * (1 + 0.1 * flat), BIG * (1 - 0.16 * flat), BIG * (1 + 0.1 * flat));
    ball.position.set(x, y - 0.16 * BIG * flat, -1.6 * Math.min(1, t / 0.6));
    ball.rotation.z = flat > 0.05 ? 0 : -(x - from[0]) / BIG;
  };
}
