/** In grey: the threads he pulls (from the loop, up over a knot, to what hangs on it), and the ball after it has wound up the last road: it sails over the edge behind him, bounces, and lies there. */
// @ts-nocheck
import { BoxGeometry, Group, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import type { World } from '../../../core/world';
import { threadBall } from '../../felt/grey';
import { endOf } from '../../felt/rules';
import { MID } from '../grey-blocks';
import { BALL, END, flownFor, PULLS, RUNS, Y1 } from './level';

const THREAD = '#c4574a',
  /** Where it comes to rest, how big it is by then. */ RESTS = 137.4,
  BIG = 1.7;
export function spools(K, root: Group) {
  const red = new MeshStandardNodeMaterial({ color: THREAD, roughness: 1 }),
    line = () => {
      const m = new Mesh(new BoxGeometry(1, 1, 1), red);
      root.add(m);
      m.castShadow = true;
      return m;
    },
    /** From (x0, y0) to (x1, y1). */
    span = (m, x0, y0, x1, y1, thick = 0.07) => {
      const long = Math.hypot(x1 - x0, y1 - y0);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.15);
      m.scale.set(Math.max(0.01, long), thick, thick);
      m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    };
  const machines = PULLS.map((p) => {
    const a = (p.loop[0] + p.loop[1]) / 2,
      b = (p.leaf[0] + p.leaf[1]) / 2,
      top = p.y + p.high + 4;
    K.boulder(MID, a, top, 0, [0.45, 0.45, 0.5], 3, 0.06);
    K.boulder(MID, b, top, 0, [0.45, 0.45, 0.5], 5, 0.06);
    span(line(), a, top + 0.4, b, top + 0.4);
    return { p, a, b, top, l: [line(), line(), line(), line()] };
  });
  const ball = threadBall(K, root);
  ball.scale.setScalar(BIG);
  const from = [endOf(RUNS.last), RUNS.last.parts[RUNS.last.parts.length - 1].path[1][1] + BIG],
    [one, two] = BALL.lands;
  return (w: World) => {
    for (const { p, a, b, top, l } of machines) {
      const loop = Y1 + 0.3 + (w.groups[`${p.id}loop`]?.dy ?? 0),
        leaf = p.y + (w.groups[`${p.id}leaf`]?.dy ?? 0),
        tight = (w.flags[`${p.id}had`] ?? 0) > 0 ? 0.09 : 0.06,
        half = (p.loop[1] - p.loop[0]) / 2 - 0.05,
        wide = (p.leaf[1] - p.leaf[0]) / 2 - 0.1;
      span(l[0], a - half, loop, a, top + 0.3, tight);
      span(l[1], a + half, loop, a, top + 0.3, tight);
      span(l[2], b - wide, leaf, b, top + 0.3, tight);
      span(l[3], b + wide, leaf, b, top + 0.3, tight);
    }
    const t = flownFor(w);
    ball.visible = t !== undefined;
    if (t === undefined) return;
    const floor = END.y + BIG,
      hop = (q, high) => 4 * high * q * (1 - q);
    let x = from[0],
      y = from[1];
    if (t < one) {
      const q = t / one;
      x += q * 14;
      y += (floor - y) * q * q + hop(q, 1.2);
    } else if (t < two) {
      const q = (t - one) / (two - one);
      x += 14 + q * 3;
      y = floor + hop(q, 1.3);
    } else {
      x += 17 + (RESTS - from[0] - 17) * (1 - Math.exp(-(t - two) * 1.4));
      y = floor;
    }
    ball.position.set(x, y, -1.6 * Math.min(1, t / 0.6));
    ball.rotation.z = -(x - from[0]) / BIG;
  };
}
