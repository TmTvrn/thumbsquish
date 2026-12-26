// @ts-nocheck
import * as TSL from 'three/tsl';
import { softNoise } from '../materials/noise';
import { bumps, heaps, step } from './field';
import { colours, lay, over } from './shapes';
import { skin } from './skin';
import { deepIn, pores } from '../wax/wood';
const { mix, positionGeometry, sin, smoothstep, varying, attribute, vec3 } = TSL as any;

const [SILVER, DRIFT, PLUM, NIGHT, MOSS, COPPER, DARKCOPPER, GREEN, HONEY, AMBER] = colours(
  '#b09a86', '#8a7062', '#5d3840', '#38212a', '#6d6a33', '#a65a34', '#5f2f22', '#4f9484', '#cf9244', '#a9642a'); // prettier-ignore

/** The grain of the old roots runs in long waves: this is how high a point lies in it. The clay (strands) and its picture (grain) bend the same way. */
let fx = NaN,
  fy = NaN,
  flown = 0;
const flow = (x: number, y: number) => {
  // (asked many times in a row for points that lie behind each other)
  if (x === fx && y === fy) return flown;
  fx = x;
  fy = y;
  return (flown = y + 0.95 * Math.sin(x * 0.21 + 0.7) + 0.5 * Math.sin(x * 0.47 + 2.1) + 0.24 * Math.sin(x * 0.93 + y * 0.35)); // prettier-ignore
};
export const grain = (p) =>
  vec3(
    p.x.mul(0.55),
    p.y
      .add(sin(p.x.mul(0.21).add(0.7)).mul(0.95))
      .add(sin(p.x.mul(0.47).add(2.1)).mul(0.5))
      .add(sin(p.x.mul(0.93).add(p.y.mul(0.35))).mul(0.24)),
    p.z,
  );
/** The strands a root is wound from: they run along it, part round knots and cross each other. */
function strands(x: number, y: number, far: number) {
  // (on the face toward us they do not change with the depth, or the clay would fold over itself)
  const z = far > 0.9 ? 0.9 + (far - 0.9) * 0.1 : far;
  const w = 0.8 * bumps(x * 0.1, y * 0.2, z * 0.2) + 0.12 * bumps(x * 0.4 + 5, y * 0.4, z * 0.4),
    s = flow(x, y) * 0.62 + z * 0.5 + w,
    a = Math.abs((((s % 1) + 1) % 1) - 0.5) * 2, // 0 in the middle of a strand, 1 in the cleft
    t = s * 2 + 0.7 * bumps(x * 0.22, y * 0.5, 9),
    b = Math.abs((((t % 1) + 1) % 1) - 0.5) * 2;
  const c = a * (0.45 + 0.55 * a);
  return [1 - c * c * (3 - 2 * c), 1 - b * b * (3 - 2 * b)]; // round on top, a soft cleft between
}
export const press = (x, y, z) => {
  const [a, b] = strands(x, y, z);
  return 0.3 * (a - 0.6) + 0.06 * (b - 0.6) + 0.34 * bumps(x * 0.22, y * 0.25, z * 0.3);
};
export const bark = (x, y, z, nx, ny, nz, o) => {
  const [a, b] = strands(x, y, z);
  let top = step(0.6, 0.9, ny + 0.2 * bumps(x * 0.8, y, z * 1.3));
  const worn = step(0.72, 1, a * (0.8 + 0.2 * b)) * step(-0.2, 0.5, bumps(x * 0.3, y * 0.4, z * 0.3 + 4));
  lay(o, NIGHT, PLUM, 0.5 + 0.5 * step(0.05, 0.6, a));
  over(o, WINEDARK, 0.35 * step(-0.1, 0.6, bumps(x * 0.17, flow(x, y) * 0.5, 7)));
  over(o, DRIFT, 0.12 * worn);
  // here and there the green of the copper has washed down over it
  over(o, GREEN, 0.34 * step(0.3, 0.62, heaps(x * 0.3 + 3, flow(x, y) * 0.8, z * 0.2)) * step(0.2, 0.9, a));
  if (z > 1) top *= step(1.28, 1.02, z); // (not where the face only swells)
  over(o, DRIFT, top);
  over(o, SILVER, top * step(-0.2, 0.5, bumps(x * 0.7, y, z * 2.4)));
  over(o, MOSS, 0.5 * top * step(0.3, 0.6, heaps(x * 0.6 + 9, y, z * 0.8)));
  o.mix = 0;
};
/** Copper beaten by hand, green where the wet gets at it. */
export const copper = (x, y, z, nx, ny, nz, o) => {
  const g = step(-0.02, 0.32, heaps(x * 1.3, y * 1.6, z * 1.3) + 0.25 * bumps(x * 3.5, y * 3.5, z * 3.5) + 0.05 * ny);
  lay(o, DARKCOPPER, COPPER, step(-0.5, 0.5, bumps(x * 3.6, y * 3.6, z * 3.6)));
  over(o, GREEN, 0.8 * g);
  o.mix = g;
};
export const honey = (x, y, z, nx, ny, nz, o) => {
  lay(o, AMBER, HONEY, step(-0.5, 0.45, bumps(x * 0.8, y * 0.5, z) + 0.35 * ny));
  o.mix = 0;
};
const [WINEDARK] = colours('#4a2430');
const [STRAW, BROWN, WINE, RED, CREAM] = colours('#b98e60', '#8a6040', '#38221f', '#74493a', '#e8cf98');
/** Old wood, gone soft: pale and dry, brown in its cracks. */
export const punk = (b) => {
  const deep = deepIn(b);
  return (x, y, z, nx, ny, nz, o) => {
    lay(o, BROWN, STRAW, step(-0.6, 0.35, heaps(x * 0.8, y * 0.8, z)));
    over(o, RED, 0.8 * Math.min(1, pores(x, y)));
    over(o, RED, 0.6 * step(0.5, 0, deep(x, y)));
    o.mix = 0;
  };
};
/** Rings round its middle. */
export const ringsOf = (q) => {
  const u = (q.u0 + q.u1) / 2,
    v = (q.y0 + q.y1) / 2,
    a = Math.min(2.4, (q.u1 - q.u0) / (q.y1 - q.y0));
  return (x, y, z, nx, ny, nz, o) => {
    const r = Math.hypot((x - u) / a, y - v) * 2.6 + 0.9 * bumps(x * 0.7, y * 0.7, z * 0.7);
    lay(o, WINE, RED, step(0.15, 0.9, Math.sin(r * 3.1) * 0.5 + 0.5));
    over(o, WINE, step(0.9, 0.3, r));
    o.mix = 0;
  };
};
export const lidWax = (x, y, z, nx, ny, nz, o) => {
  // it ran down here, layer over layer
  lay(
    o,
    HONEY,
    CREAM,
    step(-0.75, 0.45, bumps(x * 1.6, y * 0.22, z * 1.4) + 0.4 * bumps(x * 0.7, y * 0.6, 4) + 0.25 * ny),
  );
  o.mix = 0;
};
const [BURNT, TOFFEE] = colours('#5c240a', '#b4601c');
/** Warm wax that comes down on him: dark amber, lighter where it is thin. */
export const amber = (x, y, z, nx, ny, nz, o) => {
  lay(o, BURNT, TOFFEE, step(-0.5, 0.7, bumps(x * 1.3, y * 0.8, z) + 0.5 * ny));
  o.mix = 0;
};
/** For skin({ then }): copper that the wet has got at. Specks and pits of the one in the other, finer than any corner of the clay. w: how green it is there. */
export const speckled = (c, h, w) => {
  const p = positionGeometry,
    fine = softNoise(p.mul(11))
      .mul(0.6)
      .add(softNoise(p.mul(27)).mul(0.45))
      .toVar(),
    wide = softNoise(p.mul(2.7).add(5)).mul(0.5).toVar(),
    bare = smoothstep(0.12, 0.3, fine.add(wide)),
    green = smoothstep(0.2, 0.36, wide.sub(fine)),
    pit = smoothstep(0.42, 0.2, h);
  return mix(
    mix(c, vec3(0.38, 0.16, 0.075), green.oneMinus().mul(bare).mul(w).mul(0.75)),
    vec3(0.17, 0.36, 0.29),
    green.mul(w.oneMinus()).mul(0.62),
  ).mul(pit.mul(-0.45).add(1));
};
/** Light that has gone into the wax and comes out where it is thin: the fourth number of its skin says how much. */
export const through = (m, power) => {
  const s = varying(attribute('skin', 'vec4'));
  m.emissiveNode = (m.emissiveNode ?? vec3(0)).add(s.rgb.mul(s.w).mul(power));
  return m;
};
export const hammered = (local) =>
  Object.assign(
    skin(
      { layer: 'copper', size: 1.7, rough: 0.34, bump: 1.6, own: 0.3 },
      { layer: 'copper', size: 1.3, rough: 0.75, bump: 1, own: 0.2 },
      { local, then: speckled },
    ),
    { metalness: 0.12 },
  );
