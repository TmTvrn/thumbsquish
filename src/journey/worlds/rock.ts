/**
 * The first level's own clay for places that are sculpted from their rules, after art/thumbsquish/look-1/L1.png: banded rock, ochre over brick over oxblood, moss on its shoulders, a teal evening sky.
 */
// @ts-nocheck
import { Vector3 } from 'three/webgpu';
import { moss } from '../life';
import { hide } from '../materials/living';
import { sky } from '../places/canyon/sky';
import { dice } from '../sculpt';
import { bumps, heaps, melt, step } from './field';
import { colours, lay, over, ridgeOf } from './shapes';
import { skin } from './skin';
import { button, cap, pool, scene, thorns } from './stock';
import type { Land } from './world';

const [OCHRE, GOLD, BRICK, ROSE, OX, DARK, MOSS, REDSTONE, REDDARK, HAZE] = colours('#b06f34', '#d08a45', '#96463a', '#a9584a', '#5f333a', '#44262e', '#5f7d72', '#8f3a30', '#5a2628', '#8a5c56'); // prettier-ignore

/** Bands that lie in the rock one on the other, all of them bent the same way: which one this is, and how far into it. */
const bandAt = (x, y, z) =>
  500 + (y + 0.55 * Math.sin(x * 0.31) + 0.3 * Math.sin(x * 0.83 + z) + 0.5 * bumps(x * 0.2, y * 0.2, z * 0.4)) / 1.05;
const band = (x, y, z) => {
  const s = bandAt(x, y, z),
    k = Math.floor(s);
  return [k % 5, s - k];
};
const COLOURS = [OCHRE, BRICK, OX, ROSE, DARK];
const STANDS = [0.1, 0.02, -0.1, 0.04, -0.06],
  /** how near to the seam between two bands, 0 to 1, and which one is on the other side */
  seam = (k, t) => [step(0.22, 0.5, Math.abs(t - 0.5)), (k + (t > 0.5 ? 1 : 4)) % 5],
  /** the seams are never quite straight */
  crumble = (x, y, z) => 0.09 * bumps(x * 1.2, y * 1.2, z * 1.2);
const press = (x, y, z) => {
  const [k, t] = band(x, y + crumble(x, y, z), z),
    [s, k2] = seam(k, t);
  // each band is a soft roll of its own, and the ochre ones stand out furthest
  return STANDS[k] * (1 - s / 2) + (STANDS[k2] * s) / 2 - 0.07 * s ** 2 + 0.34 * bumps(x * 0.22, y * 0.26, z * 0.3) + 0.06 * bumps(x * 1.7, y * 1.7, z * 1.7); // prettier-ignore
};
/** A colour that lies over the bands. */
export const veil = (o, c, k) => {
  k = Math.min(1, Math.max(0, k));
  const all = k + o.cover * (1 - k);
  if (all < 1e-4) return;
  const part = k / all;
  o.r += (c[0] - o.r) * part;
  o.g += (c[1] - o.g) * part;
  o.b += (c[2] - o.b) * part;
  o.cover = all;
};
const plain = (o) => {
  o.band = 0;
  o.cover = 1;
};
const strata = (x, y, z, nx, ny, nz, o, wild = 1) => {
  o.band = bandAt(x, y + crumble(x, y, z), z);
  o.cover = 0;
  veil(o, GOLD, 0.9 * step(0.62, 0.92, ny + 0.15 * bumps(x * 1.1, y, z * 1.1)));
  const green = wild * step(0.32, 0.6, heaps(x * 0.5 + 4, y * 0.5, z * 0.8)) * step(0.3, 0.75, ny);
  veil(o, MOSS, green * 0.9);
  o.mix = green;
};
/** The old stones that can be driven in: two and two have the same sign cut into them. How deep it is cut here, 0 to 1; x and y from its middle. */
const cut = (d, wide) => step(wide, wide * 0.45, Math.abs(d));
const SIGNS = [
  (x, y) => cut(Math.hypot(x, y) - 0.34, 0.12),
  (x, y) => Math.max(cut(Math.hypot(x, y) - 0.42, 0.1), cut(Math.hypot(x, y), 0.2)),
  (x, y) => Math.max(...[-0.42, 0, 0.42].map((q) => cut(Math.hypot(x - q, y + 0.28 * Math.cos(q * 3.7) - 0.1), 0.19))),
  (x, y) =>
    Math.abs(x) < 0.62
      ? Math.max(cut(y - 0.2 - 0.16 * Math.sin(x * 5.5), 0.11), cut(y + 0.2 - 0.16 * Math.sin(x * 5.5), 0.11))
      : 0,
];
const oldStone = (q) => {
  const sign = SIGNS[(Number(q.id.slice(-1)) - 1) % 4] ?? SIGNS[0],
    u = (q.u0 + q.u1) / 2,
    // cut where it is seen while it stands high
    v = q.y1 - 0.72,
    at = (x, y, z) => (z > 0.4 ? sign(x - u, y - v) : 0);
  return {
    press: (x, y, z) =>
      0.05 * bumps(x * 1.6 + u, y * 1.6, z * 1.6) + 0.02 * bumps(x * 4, y * 4, z * 4) - 0.1 * at(x, y, z) - 0.05 * step(0.7, 1, Math.abs(bumps(x * 0.9 + u, y * 0.5, z)) * 1.6), // prettier-ignore
    paint(x, y, z, nx, ny, nz, o) {
      plain(o);
      lay(o, REDDARK, REDSTONE, step(-0.6, 0.3, heaps(x * 0.8, y * 0.8, z * 0.8)));
      // worn pale on top by everybody who ever came down on it
      over(o, ROSE, 0.8 * step(0.5, 0.9, ny));
      over(o, GOLD, 0.35 * step(0.5, 0.9, ny) * step(1, 0.2, Math.abs(x - u)));
      over(o, GOLD, 0.85 * at(x, y, z));
      o.mix = 0;
    },
  };
};
const plate = (x, y, z, nx, ny, nz, o) => {
  plain(o);
  lay(o, BRICK, GOLD, step(-0.1, 0.15, ny + 0.25 * Math.sin(x * 2.1)));
  o.mix = 0;
};
const amber = (x, y, z, nx, ny, nz, o) => {
  lay(o, [0.5, 0.16, 0.03], [0.9, 0.42, 0.1], step(-0.5, 0.5, bumps(x * 2, y * 2, z * 2) + 0.4 * ny));
  o.mix = 0;
};
const far = (x, y, z) => {
    let d = 99;
    for (const [z0, h, k, s] of [
      [-13, -1, 0.1, 3],
      [-24, 1.6, 0.07, 31],
      [-38, 3.6, 0.05, 57],
    ]) {
      const top = h + 2.4 * bumps(x * k + s, z0, 1) + 0.5 * bumps(x * k * 3, z0, 5),
        e = Math.hypot(Math.max(0, y - top + 3) / 3, (z - z0) / 6) - 1;
      d = melt(d, y > top - 3 ? e * 2.6 : Math.abs(z - z0) - 6, 1.4);
    }
    return d - 0.3 * bumps(x * 0.3, y * 0.4, z * 0.3);
  },
  farPaint = (x, y, z, nx, ny, nz, o) => {
    const [k, t] = band(x * 0.5, y * 0.55, z * 0.2);
    lay(o, COLOURS[k], COLOURS[(k + 1) % 5], step(0.7, 1, t));
    over(o, HAZE, 0.45);
    over(o, MOSS, 0.6 * step(0.35, 0.6, heaps(x * 0.15, y * 0.3, z * 0.2)) * step(0.5, 0.9, ny));
    o.mix = 0;
  };

export const rock: Land = {
  id: 'rock',
  look: {
    key: { dir: [-0.72, 0.6, 0.38], color: '#ffcd9c', power: 4.6 },
    rim: { dir: [0.75, 0.3, -0.5], color: '#7f9fc4', power: 1 },
    sky: { up: '#8f9ac0', down: '#94584c', power: 1.4, hero: 1.3 },
    env: { up: '#4a6a7c', mid: '#a98478', down: '#5a2a1e', power: 0.45, cards: [{ dir: [-0.7, 0.62, 0.42], size: [0.5, 0.5], color: '#ffd09a', power: 13 }, { dir: [0.8, 0.4, 0.3], size: [0.8, 1.2], color: '#6f9cb8', power: 1.2 }] }, // prettier-ignore
    fog: { color: '#80757d', near: 21, far: 84 },
    back: '#6e5a5c',
    focus: { near: [10.5, 14.5], far: [22, 54], size: 0.012 },
    bloom: { power: 0.25, from: 1.1 },
    exposure: 1,
    vignette: 0.48,
  },
  make: () =>
    ({
      press,
      round: 0.6,
      paint: strata,
      cover: skin({ layer: 'brick', size: 2.3, rough: 0.6, bump: 1.1, own: 0.25 }, { layer: 'moss', size: 1.2, rough: 0.95, bump: 1.6 }, { bands: COLOURS }), // prettier-ignore
      moving: skin({ layer: 'oxblood', size: 1.8, rough: 0.55, bump: 1.2, own: 0.2 }, { layer: 'moss', size: 1.2, rough: 0.95 }, { local: true, bands: COLOURS }), // prettier-ignore
      special: (q) => (q.look === 'stone' ? oldStone(q) : null),
      far: { field: far, box: [[-15, -64], [16, -6]], cell: 1.15, peak: true, paint: farPaint }, // prettier-ignore
      farCover: skin({ layer: 'brick', size: 5, rough: 0.9, bump: 0.5, own: 0.15, contrast: 0.7 }, { layer: 'moss', size: 3, rough: 1 }), // prettier-ignore
      dish: {
        cover: skin({ layer: 'ochre', size: 1.6, rough: 0.5, bump: 1.1, own: 0.25 }, { layer: 'moss', size: 1, rough: 0.9 }, { local: true }), // prettier-ignore
        paint: plate,
        thick: 0.85,
        press: (x, y, z) => 0.05 * bumps(x * 2, y * 1.6, z * 2),
      },
      rope: hide({ layer: 'rope', tint: '#a07a4e', size: 0.9, rough: 0.95 }),
      soft: { cover: skin({ layer: 'jelly', size: 1.6, rough: 0.3, bump: 0.5, contrast: 0.5 }, { layer: 'jelly', size: 1.6, rough: 0.3 }, { coat: 0.8 }), paint: amber }, // prettier-ignore
      ridge: (path, depth) => ridgeOf(path, depth, amber),
      water: (x0, x1) => pool(x0, x1, { layer: 'water', tint: '#3b5a66', size: 6, rough: 0.1, bump: 1.8, coat: 1, contrast: 0.4 }), // prettier-ignore
      thing(kind, w, seed) {
        if (kind === 'sponge') return cap(w, seed, amber, (this.amber ??= skin({ layer: 'jelly', size: 1.1, rough: 0.22, bump: 0.5, contrast: 0.4 }, { layer: 'jelly', size: 1.1, rough: 0.22 }, { local: true, coat: 1, lit: { color: '#ff9a32', power: 0.6 } }))); // prettier-ignore
        if (kind === 'plate') return button(w, plate, this.dish.cover);
        return thorns(seed, (this.spike ??= hide({ layer: 'wood', tint: '#4a2c28', size: 0.8, rough: 0.6 })));
      },
      /** `more`: what is different where the same clay lies under another sky */ async around(o, more = {}) {
        // cushions of moss along the back of the way, thick in the middle
        const spots = [],
          d = dice(o.level.id.length * 3 + 1);
        for (let u = o.lo + 1; u < o.hi - 1; u += 3 + 4 * d()) {
          const y = o.ground(u),
            wide = 0.5 + 0.9 * d();
          if (y < -20 || o.free(u, y + 0.5) < 0.3) continue;
          for (let i = 0; i < 80; i++) {
            const x = u + (d() + d() - 1) * wide;
            if (Math.abs(o.ground(x) - y) > 0.1 || o.free(x, y + 0.3) < 0.2) continue;
            spots.push({ p: new Vector3(x, y - 0.1, -1.35 + (d() - 0.5) * 0.7), n: new Vector3(0, 1, 0.12), r: d() });
          }
        }
        const green = moss(spots, { size: [0.1, 0.27], seed: 4 });
        o.root.add(green.root);
        await o.rest();
        const each = await scene(o, {
          air: more.sky ? undefined : sky(o.stage.renderer),
          gate: { press, paint: strata, cover: this.cover, rim: 0.4, rimPaint: plate, rimCover: this.cover },
          plants: { ball: ['#a8443a', '#b85a48', '#94382f'], stalk: '#6d4030', often: 0.8 },
          near: ['#3a1c18', '#a2553f'],
          big: 5,
          fly: ['#b8664c', '#c07a5c'],
          name: { layer: 'ochre', tint: '#b06f34', size: 1.4, rough: 0.8 },
          ...more,
        });
        return (w, f) => {
          green.update?.(w, f);
          each(w, f);
        };
      },
    }) as any,
};

/** The same rock from inside, where the evening only comes in through holes (art/thumbsquish/look-1/L5.png): deeper colours, warm light from the side, no plants but what likes the dark. */
export const inside: Land = {
  id: 'inside',
  look: {
    key: { dir: [-0.6, 0.55, 0.62], color: '#ffcf9c', power: 3 },
    rim: { dir: [0.5, 0.5, -0.6], color: '#ff9a48', power: 1.3 },
    sky: { up: '#a07a80', down: '#a0562c', power: 1.25, hero: 1.1 },
    env: { up: '#4a2a2a', mid: '#3a1c1c', down: '#200c0c', power: 0.5, cards: [{ dir: [-0.9, 0.4, 0.4], size: [0.4, 0.7], color: '#ffc070', power: 12 }, { dir: [0.15, 0.55, 0.8], size: [0.5, 0.25], color: '#b8c4ff', power: 6 }] }, // prettier-ignore
    fog: { color: '#5a2e24', near: 22, far: 60 },
    back: '#2a1012',
    focus: { near: [8, 12], far: [21, 40], size: 0.013 },
    bloom: { power: 0.4, from: 1.05 },
    exposure: 0.95,
    vignette: 0.62,
  },
  make() {
    const m = rock.make() as any;
    return {
      ...m,
      far: undefined,
      paint(x, y, z, nx, ny, nz, o) {
        // nothing green grows in here, and the wall at the back lies in its own shade
        strata(x, y, z, nx, ny, nz, o, 0);
        veil(o, DARK, 0.5 * step(-1.7, -2.3, z));
      },
      async around(o) {
        return scene(o, {
          air: sky(o.stage.renderer),
          gate: { press, paint: strata, cover: m.cover, rim: 0.4, rimPaint: plate, rimCover: m.cover },
          plants: { ball: ['#c0602c', '#b0483a', '#a83a34'], stalk: '#6d3a28', often: 0.45 },
          near: ['#2a1216', '#7a3424'],
          big: 0,
          fly: ['#c87a4c', '#c07a5c'],
        });
      },
    };
  },
};

/** And at the very first light of day, in the last place of the game: rose and apricot, long shadows, mist in the valleys. */
export const morning: Land = {
  id: 'morning',
  look: {
    key: { dir: [0.62, 0.36, 0.62], color: '#ffc08a', power: 3.4 },
    rim: { dir: [-0.6, 0.5, -0.6], color: '#c8b4e0', power: 1.6 },
    sky: { up: '#b8b4d6', down: '#a8685c', power: 1.5, hero: 1.2 },
    env: { up: '#8fa0c4', mid: '#e0b4a4', down: '#5a2a1e', power: 0.5, cards: [{ dir: [0.62, 0.36, 0.62], size: [0.6, 0.5], color: '#ffd2a0', power: 11 }] }, // prettier-ignore
    fog: { color: '#d8aca4', near: 20, far: 74 },
    back: '#d8aca4',
    focus: { near: [10.5, 14.5], far: [26, 64], size: 0.011 },
    bloom: { power: 0.35, from: 1.02 },
    exposure: 1,
    vignette: 0.36,
  },
  make() {
    const m = rock.make() as any;
    return {
      ...m,
      around: (o) =>
        m.around(o, {
          sky: 'felt',
          haze: { haze: '#f0b89a', high: 0.13, sun: [0.12, 0.02], glow: '#ffc890', power: 0.5 },
          big: 0,
          near: ['#4a2624', '#c4705a'],
        }),
    };
  },
};
