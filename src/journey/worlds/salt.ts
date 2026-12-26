/**
 * The fourth level, after art/thumbsquish/look-1/L6.png: pale salt the wind has cut into long slanting fins, dishes of mother-of-pearl, old red crusts with frost on them, evening going from teal to pink.
 */
// @ts-nocheck
import { hide } from '../materials/living';
import { bumps, heaps, melt, step } from './field';
import { colours, lay, over, ridgeOf } from './shapes';
import { pearl } from '../salt/clays';
import { skin } from './skin';
import { button, cap, pool, pour, running, scene, thorns } from './stock';
import type { Land } from './world';

const [WHITE, PEACH, CLAY, SHADE, RED, OLDRED, PEARL, PINK, SEA] = colours('#f4e6de', '#e2bfae', '#c2917f', '#8f8f96', '#8a3a2e', '#5b2420', '#eee0d6', '#e6b9ae', '#b8cfd0'); // prettier-ignore

/** Fins: each rises slowly and breaks off, slanting the way the wind went. */
const fin = (x, y, z) => {
  const s = x * 0.34 + y * 0.72 - z * 0.42 + 0.8 * bumps(x * 0.16, y * 0.2, z * 0.2),
    a = ((s % 1) + 1) % 1;
  return a < 0.8 ? a / 0.8 : (1 - a) / 0.2;
};
const press = (x, y, z) => {
  const a = fin(x, y, z);
  return 0.4 * (a * a - 0.4) + 0.36 * bumps(x * 0.2, y * 0.24, z * 0.26) + 0.05 * bumps(x * 2.1, y * 2.1, z * 2.1);
};
const salted = (x, y, z, nx, ny, nz, o) => {
  const a = fin(x, y, z),
    top = step(0.35, 0.8, ny + 0.2 * bumps(x * 1.1, y, z * 1.1));
  lay(o, CLAY, PEACH, step(0.05, 0.5, a));
  over(o, WHITE, 0.75 * step(0.45, 1, a));
  over(o, SHADE, 0.25 * step(0, 0.7, -ny));
  over(o, WHITE, 0.9 * top);
  o.mix = 0;
};
/** Old crust: brick red, with salt blown into its hollows. */
const crust = (x, y, z, nx, ny, nz, o) => {
  lay(o, OLDRED, RED, step(-0.4, 0.4, heaps(x * 0.9, y * 0.9, z * 0.9)));
  const frost = step(0.35, 0.75, ny * 0.6 + 0.7 * heaps(x * 0.8 + 3, y * 0.8, z * 0.8));
  over(o, WHITE, frost);
  o.mix = frost;
};
const shell = (x, y, z, nx, ny, nz, o) => {
  const s = Math.sin(6.28 * (x * 0.35 + z * 0.5 + y * 0.8 + 0.4 * bumps(x * 0.8, y, z)));
  lay(o, PEARL, PINK, step(0, 0.9, s));
  over(o, SEA, 0.7 * step(0.1, 0.9, -s));
  o.mix = 0;
};
/** The bowls that hang: salt has settled on them, and mother-of-pearl shows below. */
const settled = (x, y, z, nx, ny, nz, o) => {
  shell(x, y, z, nx, ny, nz, o);
  const s = step(0.3, 0.8, ny + 0.25 * bumps(x * 2.2, 4, z * 2.2));
  over(o, WHITE, s);
  o.mix = s;
};
const damp = (x, y, z, nx, ny, nz, o) => {
  lay(o, PEACH, WHITE, step(-0.4, 0.5, bumps(x * 0.9, y * 0.4, z)));
  o.mix = 0;
};
const far = (x, y, z) => {
    let d = 99;
    for (const [z0, h, k, s] of [
      [-13, -0.6, 0.1, 4],
      [-25, 1.7, 0.07, 40],
      [-40, 4, 0.05, 71],
    ]) {
      // prettier-ignore
      const g = ((x * k + s) % 1 + 1) % 1, // long backs that rise and break off
        top = h + 1.6 * k * 14 * (-0.55 + 0.9 * (g < 0.78 ? step(0, 0.78, g) : step(1, 0.78, g))) + 0.5 * bumps(x * 0.2, z0, 3),
        e = Math.max(y - top + Math.abs(z - z0) * 0.55, Math.abs(z - z0) - 7);
      d = melt(d, e * 0.75, 1);
    }
    const a = fin(x * 0.4, y * 0.4, z * 0.4);
    return d - 0.7 * (a * a - 0.4);
  },
  farPaint = (x, y, z, nx, ny, nz, o) => {
    const a = fin(x * 0.4, y * 0.4, z * 0.4);
    lay(o, CLAY, PEACH, step(0.1, 0.8, a));
    over(o, WHITE, 0.6 * step(0.2, 0.9, ny + a - 0.5));
    o.mix = 0;
  };

let shining = null,
  ropes = null;
const rope = () => (ropes ??= hide({ layer: 'rope', tint: '#8a6a50', size: 0.9, rough: 0.95 }));

export const salt: Land = {
  rope,
  id: 'salt',
  look: {
    key: { dir: [-0.82, 0.42, 0.4], color: '#ffd2b4', power: 4.1 },
    rim: { dir: [0.7, 0.45, -0.55], color: '#8fd0d4', power: 2.4 },
    sky: { up: '#7fa9b2', down: '#a8776a', power: 1.5, hero: 1.25 },
    env: { up: '#3f7d86', mid: '#b9b3aa', down: '#7a5248', power: 0.6, cards: [{ dir: [-0.82, 0.42, 0.4], size: [0.6, 0.5], color: '#ffd0b0', power: 11 }, { dir: [0.8, 0.5, 0.3], size: [0.8, 1], color: '#7fc4c8', power: 1.6 }] }, // prettier-ignore
    fog: { color: '#a9b8b4', near: 22, far: 88 },
    back: '#a9b8b4',
    focus: { near: [10.5, 14.5], far: [23, 60], size: 0.011 },
    bloom: { power: 0.24, from: 1.05 },
    exposure: 1,
    vignette: 0.42,
  },
  make: () =>
    ({
      press,
      round: 0.5,
      paint: salted,
      cover: skin({ layer: 'salt', size: 2.4, rough: 0.72, bump: 0.5, own: 0.1, contrast: 0.42 }, { layer: 'brick', size: 2, rough: 0.8 }, { fuzz: { color: '#ffffff', power: 0.12 } }), // prettier-ignore
      moving: skin({ layer: 'brick', size: 1.8, rough: 0.8, bump: 1.2 }, { layer: 'salt', size: 1.2, rough: 0.75, bump: 1.2 }, { local: true }), // prettier-ignore
      special: (q) =>
        q.clay === 'glazed'
          ? { paint: shell, cover: (shining ??= pearl({ much: 0.9 })) }
          : !q.path
            ? { paint: crust }
            : null,
      far: { field: far, box: [[-15, -64], [24, -5]], cell: 1.15, peak: true, paint: farPaint }, // prettier-ignore
      farCover: skin({ layer: 'salt', size: 5, rough: 0.9, bump: 0.35, own: 0.1, contrast: 0.35 }, { layer: 'salt', size: 8, rough: 0.9 }), // prettier-ignore
      dish: {
        cover: skin({ layer: 'pearl', size: 1.8, rough: 0.2, bump: 0.6, own: 0.8 }, { layer: 'salt', size: 1, rough: 0.7 }, { local: true, coat: 1 }), // prettier-ignore
        paint: settled,
        thick: 0.7,
        press: (x, y, z) => 0.03 * Math.sin(14 * Math.hypot(x * 0.4, z)),
      },
      rope: rope(),
      soft: {
        cover: skin({ layer: 'salt', size: 1.6, rough: 0.35, bump: 0.6, own: 0.1, contrast: 0.6 }, { layer: 'salt', size: 1.6, rough: 0.35 }, { coat: 0.6 }), // prettier-ignore
        paint: damp,
      },
      ridge: (path, depth) => ridgeOf(path, depth, damp),
      water: (x0, x1) => pool(x0, x1, { layer: 'water', tint: '#4f8a90', size: 6, rough: 0.06, bump: 1.6, coat: 1, contrast: 0.4 }, 0.06), // prettier-ignore
      fall: (wide, y0, y1, i) =>
      pour({ wide, y0, y1, seed: i }, damp, skin({ layer: 'salt', size: 1.2, rough: 0.6, bump: 0.8 }, { layer: 'salt', size: 1.2, rough: 0.6 }, { then: running(2.4, i, 0.5) })), // prettier-ignore
      thing(kind, w, seed) {
        if (kind === 'sponge') return cap(w, seed, shell, this.dish.cover, 0.02);
        if (kind === 'plate') return button(w, crust, this.moving);
        return thorns(seed, (this.spike ??= hide({ layer: 'pearl', tint: '#d8e2e4', size: 0.8, rough: 0.2, coat: 1 })));
      },
      around(o) {
        return scene(o, {
          sky: 'salt',
          haze: { haze: '#c9beb0', high: 0.09, sun: [-0.42, 0.06], glow: '#ffb498', power: 0.5 },
          gate: { press: (x, y, z) => 0.6 * press(x * 1.4, y * 1.4, z), paint: crust, cover: skin({ layer: 'brick', size: 2.6, rough: 0.8, bump: 1.2 }, { layer: 'salt', size: 1.6, rough: 0.75 }), rim: 0.4, rimPaint: crust, rimCover: this.moving }, // prettier-ignore
          plants: { ball: ['#c99a8c', '#a86a5e', '#d9b3a4'], stalk: '#8a5a4a', often: 0.8 },
          big: 9,
          near: ['#6f443a', '#e0b4a0'],
          bigTints: ['#d9b8a8', '#cda594', '#c9a797'],
          fly: ['#b98a78', '#f0e4dc'],
          name: { layer: 'brick', tint: '#9a4234', size: 1.2, rough: 0.8, bump: 1.4 },
        });
      },
    }) as any,
};
