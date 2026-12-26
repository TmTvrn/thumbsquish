/**
 * The third level, after art/thumbsquish/look-1/L3.png: a country of wool. Hills in coral and cream, combed all one way, fringes that hang over every edge, fuzz against a soft blue sky.
 */
// @ts-nocheck
import { hide } from '../materials/living';
import { bumps, heaps, melt, step } from './field';
import { colours, lay, mountain, over, ridgeOf } from './shapes';
import { skin } from './skin';
import { button, cap, pool, pour, running, scene, thorns } from './stock';
import type { Land } from './world';

const [CREAM, SAND, CORAL, ROSE, BLUE, DEEP, STRAW] = colours('#eadbc2', '#cbb08e', '#c85f62', '#a3434f', '#8d9fb0', '#5c4a57', '#d9b27c'); // prettier-ignore

/** Broad bands of colour that lie over the hills like a blanket: 0 coral, 1 cream, and how far into the next. */
const band = (x, y, z) => {
  const s = x * 0.13 + y * 0.2 - z * 0.12 + 0.7 * bumps(x * 0.12, y * 0.2, z * 0.15);
  return Math.sin(s * 6.28);
};
/** Locks of wool: they hang down the sides, each a soft round fold. */
const lock = (x, y, z) => {
  const s = x * 1.25 + z * 0.5 + 0.9 * bumps(x * 0.3, y * 0.28, z * 0.3) + 0.25 * bumps(x, y * 0.6, z),
    a = Math.abs((((s % 1) + 1) % 1) - 0.5) * 2;
  return 1 - a * a;
};
const press = (x, y, z) =>
  0.24 * (lock(x, y, z) - 0.55) + 0.42 * bumps(x * 0.27, y * 0.3, z * 0.3) + 0.08 * bumps(x * 1.6, y * 1.1, z * 1.6);
const wool = (x, y, z, nx, ny, nz, o) => {
  const top = step(0.4, 0.8, ny + 0.2 * bumps(x * 1.3, y, z * 1.3)),
    b = band(x, y, z) + 0.5 * bumps(x * 1.4, y * 0.5, z * 1.4),
    l = lock(x, y, z);
  lay(o, CORAL, CREAM, step(0.1, 0.45, b));
  over(o, ROSE, 0.55 * (1 - step(0.1, 0.6, l)) * (1 - step(0.1, 0.45, b)));
  over(o, SAND, 0.6 * (1 - step(0.1, 0.6, l)) * step(0.1, 0.45, b));
  over(o, CREAM, 0.85 * top);
  o.mix = 0;
};
const cushion = (x, y, z, nx, ny, nz, o) => {
  lay(o, CORAL, CREAM, step(-0.05, 0.25, ny + 0.2 * bumps(x * 2, y * 2, z * 2)));
  o.mix = 0;
};
const yarn = (x, y, z, nx, ny, nz, o) => {
  lay(o, STRAW, CREAM, step(-0.5, 0.5, bumps(x * 1.2, y * 0.6, z)));
  o.mix = 0;
};
const peak = mountain(58, -2, -54, 1.5),
  far = (x, y, z) => {
    let d = 99;
    for (const [z0, h, k, s] of [
      [-13, 1.6, 0.11, 2],
      [-24, 4.2, 0.075, 31],
      [-38, 7.5, 0.05, 57],
    ]) {
      // prettier-ignore
      const top = h + h * 0.55 * bumps(x * k + s, z0, 1) + 0.6 * bumps(x * k * 3, z0, 5),
        e = Math.hypot(Math.max(0, y - top + 3) / 3, (z - z0) / 6) - 1;
      d = melt(d, (y > top - 3 ? e * 2.6 : Math.abs(z - z0) - 6) , 1.4); // prettier-ignore
    }
    const X = ((((x + 40) % 150) + 150) % 150) - 40;
    if (z < -38) d = melt(d, peak(X, y, z), 1);
    return d - 0.5 * (lock(x * 0.4, y * 0.4, z * 0.4) - 0.5);
  },
  farPaint = (x, y, z, nx, ny, nz, o) => {
    const b = band(x * 0.6, y * 0.6, z * 0.6 + 3) + 0.4 * bumps(x * 0.6, y * 0.2, z * 0.6);
    lay(o, CORAL, CREAM, step(-0.2, 0.2, b));
    over(o, BLUE, 0.8 * step(0.35, 0.6, bumps(x * 0.12 + 7, y * 0.08, z * 0.2) + 0.3 * b));
    o.mix = 0;
  };

export const felt: Land = {
  id: 'felt',
  look: {
    key: { dir: [-0.6, 0.66, 0.46], color: '#ffe6c8', power: 3.9 },
    rim: { dir: [0.6, 0.5, -0.62], color: '#ffe0d8', power: 2.6 },
    sky: { up: '#c3d2e4', down: '#b07f78', power: 1.5, hero: 1.15 },
    env: { up: '#9fb8d2', mid: '#dcc8c0', down: '#7c4c4c', power: 0.5, cards: [{ dir: [-0.6, 0.66, 0.46], size: [0.6, 0.6], color: '#fff0dc', power: 8 }] }, // prettier-ignore
    fog: { color: '#dcc6c6', near: 22, far: 78 },
    back: '#dcc6c6',
    focus: { near: [10.5, 14.5], far: [23, 58], size: 0.012 },
    bloom: { power: 0.22, from: 1 },
    exposure: 1,
    vignette: 0.32,
  },
  make: () =>
    ({
      press,
      round: 0.85,
      paint: wool,
      cover: skin({ layer: 'felt', size: 1.7, rough: 0.96, bump: 1.1, own: 0.1, contrast: 0.9 }, { layer: 'felt', size: 1.7, rough: 0.96 }, { fuzz: { color: '#ffe9dc', power: 0.5 } }), // prettier-ignore
      moving: skin({ layer: 'felt', size: 1.7, rough: 0.96, bump: 1.1, own: 0.1, contrast: 0.9 }, { layer: 'felt', size: 1.7, rough: 0.96 }, { local: true, fuzz: { color: '#ffe9dc', power: 0.5 } }), // prettier-ignore
      far: { field: far, box: [[-9, -64], [22, -6]], cell: 1.155, paint: farPaint }, // prettier-ignore
      farCover: skin({ layer: 'felt', size: 6, rough: 1, bump: 0.8, own: 0.1 }, { layer: 'felt', size: 6, rough: 1 }),
      dish: {
        cover: skin({ layer: 'felt', size: 1.2, rough: 0.96, bump: 1.2, own: 0.1 }, { layer: 'felt', size: 1.2, rough: 0.96 }, { local: true, fuzz: { color: '#fff0e4', power: 0.6 } }), // prettier-ignore
        paint: cushion,
        thick: 0.85,
        press: (x, y, z) => 0.09 * bumps(x * 2.6, y * 1.6, z * 2.6),
      },
      rope: hide({ layer: 'rope', tint: '#cdb491', size: 0.9, rough: 0.97 }),
      soft: {
        cover: skin({ layer: 'felt', size: 0.9, rough: 0.95, bump: 1.3, own: 0.1 }, { layer: 'felt', size: 0.9, rough: 0.95 }, { fuzz: { color: '#fff0d8', power: 0.5 } }), // prettier-ignore
        paint: yarn,
      },
      ridge: (path, depth) => ridgeOf(path, depth, yarn),
      water: (x0, x1) => pool(x0, x1, { layer: 'water', tint: '#6f8ea6', size: 5, rough: 0.1, bump: 2, coat: 1, contrast: 0.4 }), // prettier-ignore
      fall: (wide, y0, y1, i) =>
      pour({ wide, y0, y1, seed: i }, yarn, skin({ layer: 'felt', size: 1, rough: 0.95, bump: 1.2, own: 0.1 }, { layer: 'felt', size: 1, rough: 0.95 }, { then: running(1.2, i) })), // prettier-ignore
      thing(kind, w, seed) {
        if (kind === 'sponge') return cap(w, seed, (x, y, z, nx, ny, nz, o) => (lay(o, STRAW, CREAM, step(-0.4, 0.5, bumps(x * 2, y * 2, z * 2))), (o.mix = 0)), this.dish.cover, 0.06); // prettier-ignore
        if (kind === 'plate') return button(w, cushion, this.dish.cover);
        return thorns(seed, (this.spike ??= hide({ layer: 'wood', tint: '#5c4a57', size: 0.8, rough: 0.6 })));
      },
      around(o) {
        return scene(o, {
          sky: 'felt',
          haze: { haze: '#ecd3c8', high: 0.1, sun: [-0.3, 0.25], glow: '#ffe8cc', power: 0.18 },
          gate: { press, paint: wool, cover: this.cover, rim: 0.55, rimPaint: cushion, rimCover: this.cover },
          plants: { ball: ['#b03a3f', '#c25048', '#8f2f3c'], stalk: '#c9a983' },
          big: 7,
          bigTints: ['#d8b0a4', '#ead6c0', '#d9c4ac'],
          fly: ['#e8d8c0', '#f4ece0'],
          name: { layer: 'felt', tint: '#b8464e', size: 0.8, rough: 0.97, bump: 1.3 },
        });
      },
    }) as any,
};
