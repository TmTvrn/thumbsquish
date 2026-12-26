/**
 * Nothing in the world is unwrapped: its pictures are looked up from three sides, along x, y and z, and mixed by which way the surface faces.
 * Most points face one side only, so the others are not looked at at all: that spares about every second look at a picture in the whole game, which is most of what a picture costs.
 */
// @ts-nocheck
import * as TSL from 'three/tsl';
import { stack } from './textures';
const { Fn, If, abs, dFdx, dFdy, float, log2, max, pow, texture, vec3, vec4 } = TSL as any;

/** A side that counts for less than this counts for nothing. */
const LEAST = 0.03;
/** How much each side counts, for a surface that faces n. */
export const sides = Fn(([n]) => {
  const w = pow(abs(n), vec3(5)).toVar();
  w.divAssign(w.x.add(w.y).add(w.z));
  w.assign(max(w.sub(LEAST), 0));
  return w.div(w.x.add(w.y).add(w.z));
});
/** Colour (as light) and height at p, in tiles. w: sides(n). X, Y: how p changes from one point of the screen to the next; more of it gives a softer picture. */
export const lookAround = Fn(([p0, w0, layer, X0, Y0]) => {
  // all of it worked out before the first question is asked: what is first needed behind an If exists only behind that If
  const p = vec3(p0).toVar(),
    w = vec3(w0).toVar(),
    X = vec3(X0).toVar(),
    Y = vec3(Y0).toVar(),
    l = float(layer).toVar(),
    sum = vec4(0).toVar(),
    // how fine the picture must be is told, not left to the card: it cannot know that for a look that its neighbour does not take. (Telling it by .grad() would keep slanting ground a little sharper, at several times the cost of a look.)
    fine = log2(max(X.dot(X).mul(Y.dot(Y)).sqrt().sqrt().mul(stack.image.width), 1)).toVar();
  for (const [side, plane] of [
    ['x', 'zy'],
    ['y', 'xz'],
    ['z', 'xy'],
  ])
    If(w[side].greaterThan(0), () => {
      sum.addAssign(texture(stack, p[plane]).depth(l).level(fine).mul(w[side]));
    });
  return sum;
});
/** The picture on a surface that faces n, at p in tiles. soft: so many times half as fine. */
export const tri = (p, n, layer, soft = 0) =>
  Fn(() => {
    const q = vec3(p).toVar(),
      k = 2 ** soft;
    return lookAround(q, sides(n), layer, dFdx(q).mul(k), dFdy(q).mul(k));
  })();
