/**
 * Relief that stays clean close up. The kit's `relief` takes its slope from the difference between neighbouring pixels, which turns to grit on a big screen;
 * this one looks at the height three times, a small step apart (nine looks in all), slightly softened.
 */
// @ts-nocheck
import * as TSL from 'three/tsl';
import { lookAround, sides } from './three-sides';
const { Fn, abs, cross, dFdx, dFdy, dot, max, normalView, normalize, positionView, length } = TSL as any;
/** Looked at this much more softly than the screen could show. */
const SOFT = 2 ** 0.7;
/** p: place / tile size; deep: relief as a part of a tile. */
export const bumpy = (p, n, layer, deep) =>
  Fn(() => {
    const w = sides(n).toVar(),
      N = normalView,
      X = dFdx(positionView),
      Y = dFdy(positionView),
      px = dFdx(p).toVar(),
      py = dFdy(p).toVar(),
      wx = px.mul(SOFT).toVar(),
      wy = py.mul(SOFT).toVar(),
      high = (q) => lookAround(q, w, layer, wx, wy).a,
      step = max(0.0035, max(length(px), length(py)).mul(0.8)).toVar(),
      a = step.div(length(px).max(1e-7)).toVar(),
      b = step.div(length(py).max(1e-7)).toVar(),
      h0 = high(p).toVar(),
      hx = high(p.add(px.mul(a)))
        .sub(h0)
        .mul(deep)
        .div(step),
      hy = high(p.add(py.mul(b)))
        .sub(h0)
        .mul(deep)
        .div(step); // slopes along the two screen directions, on the surface
    const tx = normalize(X).toVar(),
      ty = normalize(Y).toVar(),
      r1 = cross(ty, N),
      r2 = cross(N, tx),
      det = dot(tx, r1);
    return normalize(N.mul(abs(det)).sub(r1.mul(hx).add(r2.mul(hy)).mul(det.sign())));
  })();
