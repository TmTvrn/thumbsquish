/**
 * src/world/cave/skin.ts: relief that stays clean close up. The kit's `relief` takes its slope from the difference between neighbouring pixels, which turns to grit on a big screen;
 * this one looks at the height three times, a small step apart (nine looks in all), slightly softened.
 */
// @ts-nocheck
import * as TSL from 'three/tsl';
import { stack } from '../tex';
const { Fn, abs, cross, dFdx, dFdy, dot, max, normalView, normalize, positionView, pow, length, texture, vec3 } =
  TSL as any;
const high = (p, w, layer) => {
  const h = (q) => texture(stack, q).depth(layer).bias(0.7).a;
  return h(p.zy).mul(w.x).add(h(p.xz).mul(w.y)).add(h(p.xy).mul(w.z));
};
/** p: place / tile size; deep: relief as a part of a tile. */
export const bumpy = (p, n, layer, deep) =>
  Fn(() => {
    const w = pow(abs(n), vec3(5)).toVar();
    w.divAssign(w.x.add(w.y).add(w.z));
    const N = normalView,
      X = dFdx(positionView),
      Y = dFdy(positionView),
      px = dFdx(p),
      py = dFdy(p),
      step = max(0.0035, max(length(px), length(py)).mul(0.8)).toVar(),
      a = step.div(length(px).max(1e-7)).toVar(),
      b = step.div(length(py).max(1e-7)).toVar(),
      h0 = high(p, w, layer).toVar(),
      hx = high(p.add(px.mul(a)), w, layer)
        .sub(h0)
        .mul(deep)
        .div(step),
      hy = high(p.add(py.mul(b)), w, layer)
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
