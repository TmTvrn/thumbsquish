/**
 * The second level, after art/thumbsquish/look-1/L2.png: giant roots, silvery on top and plum-brown at the sides, hammered copper gone green, honey-coloured wax running over it all, a low warm haze.
 */
// @ts-nocheck
import * as TSL from 'three/tsl';
import { hide } from '../materials/living';
import { softNoise } from '../materials/noise';
import { bumps, heaps, melt, step } from './field';
import { colours, lay, over, ridgeOf } from './shapes';
import { skin } from './skin';
import { button, cap, pool, pour, running, thorns } from './stock';
import { HERE } from '../wax/hours';
import { dress, wall } from '../wax/scenery';
import { deepIn, pores, woodOf } from '../wax/wood';
import type { Land } from './world';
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
const grain = (p) =>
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
const punk = (b) => {
  const deep = deepIn(b);
  return (x, y, z, nx, ny, nz, o) => {
    lay(o, BROWN, STRAW, step(-0.6, 0.35, heaps(x * 0.8, y * 0.8, z)));
    over(o, RED, 0.8 * Math.min(1, pores(x, y)));
    over(o, RED, 0.6 * step(0.5, 0, deep(x, y)));
    o.mix = 0;
  };
};
/** Rings round its middle. */
const ringsOf = (q) => {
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
const lidWax = (x, y, z, nx, ny, nz, o) => {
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
const through = (m, power) => {
  const s = varying(attribute('skin', 'vec4'));
  m.emissiveNode = (m.emissiveNode ?? vec3(0)).add(s.rgb.mul(s.w).mul(power));
  return m;
};
const hammered = (local) =>
  Object.assign(
    skin(
      { layer: 'copper', size: 1.7, rough: 0.34, bump: 1.6, own: 0.3 },
      { layer: 'copper', size: 1.3, rough: 0.75, bump: 1, own: 0.2 },
      { local, then: speckled },
    ),
    { metalness: 0.12 },
  );

export const wax: Land = {
  id: 'wax',
  look: {
    key: { dir: [-0.62, 0.62, 0.48], color: '#ffd7a0', power: 4.4 },
    rim: { dir: [0.7, 0.35, -0.6], color: '#ffc58a', power: 2.2 },
    sky: { up: '#cdb9a4', down: '#7b4c40', power: 1.25, hero: 1.25 },
    env: {
      up: '#b39c86',
      mid: '#cfa57c',
      down: '#4d2a26',
      power: 0.6,
      cards: [
        { dir: [-0.62, 0.62, 0.48], size: [0.6, 0.5], color: '#ffd9a0', power: 12 },
        { dir: [0.8, 0.3, 0.3], size: [0.8, 1], color: '#c9a07c', power: 1.2 },
      ],
    },
    fog: { color: '#c9a48e', near: 25, far: 88 },
    back: '#c9a48e',
    focus: { near: [10.5, 14.5], far: [23, 60], size: 0.011 },
    bloom: { power: 0.28, from: 1 },
    exposure: 1,
    vignette: 0.42,
  },
  make: () =>
    ({
      press,
      round: 0.6,
      cell: 0.29,
      band: wall,
      paint: bark,
      cover: skin(
        { layer: 'bark', size: 4.4, rough: 0.8, bump: 0.32, own: 0.12, contrast: 0.42 },
        { layer: 'moss', size: 1.6, rough: 0.95, bump: 1.4 },
        { warp: grain },
      ),
      moving: skin(
        { layer: 'bark', size: 4.4, rough: 0.8, bump: 0.32, own: 0.12, contrast: 0.42 },
        { layer: 'moss', size: 1.6, rough: 0.95 },
        { local: true },
      ),
      dish: {
        cover: hammered(true),
        paint: copper,
        thick: 0.75,
        press: (x, y, z) => 0.05 * bumps(x * 2.4, y * 2.4, z * 2.4),
      },
      rope: hide({ layer: 'rope', tint: '#6b4a33', size: 0.9, rough: 0.95 }),
      soft: {
        cover: through(
          skin(
            { layer: 'jelly', size: 3.4, rough: 0.24, bump: 0.35, own: 0.1, contrast: 0.3 },
            { layer: 'jelly', size: 3.4, rough: 0.24, bump: 0.35, own: 0.1, contrast: 0.3 },
            { coat: 0.8, lit: { color: '#a04a0c', power: 0.2 } },
          ),
          0.75,
        ),
        paint: honey,
      },
      /** What it can bite is dry and pale, all fibres; a knot is dark, hard and polished, with rings in it; what shuts the comb is wax. */
      special(q) {
        if (q.look === 'wood') return { paint: punk(q), field: woodOf(q), cover: (this.punk ??= skin({ layer: 'skin', size: 2.6, rough: 0.95, bump: 1.1, own: 0.05, contrast: 1.3 }, { layer: 'bark', size: 3, rough: 0.9 }, { local: true })) }; // prettier-ignore
        if (q.look === 'knot') return { paint: ringsOf(q), cover: (this.knot ??= skin({ layer: 'bark', size: 3, rough: 0.5, bump: 0.22, own: 0.1, contrast: 0.5 }, { layer: 'bark', size: 3, rough: 0.4 }, { local: true, coat: 0.6 })) }; // prettier-ignore
        if (q.id === 'comblid') return { paint: lidWax, round: 0.6, press: (x, y, z) => 1.1 * heaps(x * 0.5, y * 0.35, z) + 0.5 * bumps(x * 1.6, y * 0.22, z * 1.4), cover: (this.lid ??= skin({ layer: 'jelly', size: 2.4, rough: 0.4, bump: 0.8, own: 0.15, contrast: 0.5 }, { layer: 'jelly', size: 2.4, rough: 0.4 }, { local: true, coat: 0.4, lit: { color: '#d98a2c', power: 0.22 } })) }; // prettier-ignore
      },
      /** wax that ran and set long ago: pale and dull. It is only there to be looked at. */
      set: through(
        skin(
          { layer: 'jelly', size: 2.4, rough: 0.42, bump: 0.5, own: 0.1, contrast: 0.3 },
          { layer: 'jelly', size: 2.4, rough: 0.42, bump: 0.5, own: 0.1, contrast: 0.3 },
          { coat: 0.35 },
        ),
        0.4,
      ),
      ridge: (path, depth) => ridgeOf(path, depth, honey),
      water: (x0, x1) =>
        pool(x0, x1, { layer: 'water', tint: '#8a4f1c', size: 5, rough: 0.12, bump: 2.2, coat: 1, contrast: 0.4 }),
      fall(wide, y0, y1, i) {
        const m = pour(
          // (a fall says where it begins and where it ends)
          { wide, y0: Math.min(y0, y1), y1: Math.max(y0, y1) + 1.2, seed: i, cell: 0.24 },
          amber,
          skin(
            { layer: 'jelly', size: 2.2, rough: 0.18, bump: 0.6, own: 0.2, contrast: 0.45 },
            { layer: 'jelly', size: 2.2, rough: 0.2 },
            { coat: 1, lit: { color: '#ff6414', power: 0.24 }, then: running(1.5, i, 0.5) },
          ),
        );
        m.castShadow = false; // light goes through it
        return m;
      },
      thing(kind, w, seed) {
        // an amber cap: a heavy drop of wax that never quite set
        if (kind === 'sponge')
          return cap(
            w,
            seed,
            honey,
            (this.cap ??= skin(
              { layer: 'jelly', size: 1.4, rough: 0.16, bump: 0.6, own: 0.3, contrast: 0.6 },
              { layer: 'jelly', size: 1, rough: 0.2 },
              { local: true, coat: 1, lit: { color: '#ff9a32', power: 0.75 } },
            )),
          );
        if (kind === 'plate') return button(w, copper, this.dish.cover);
        return thorns(seed, (this.spike ??= hide({ layer: 'bark', tint: '#2f1a22', size: 0.8, rough: 0.5 })));
      },
      async around(o) {
        const here = HERE[o.level.id];
        return dress(o, this, here);
      },
    }) as any,
};
