/**
 * The second level, after art/thumbsquish/look-1/L2.png: giant roots, silvery on top and plum-brown at the sides, hammered copper gone green, honey-coloured wax running over it all, a low warm haze.
 */
// @ts-nocheck
import { hide } from '../materials/living';
import { bumps, heaps } from './field';
import { ridgeOf } from './shapes';
import { skin } from './skin';
import { button, cap, pool, pour, running, thorns } from './stock';
import { HERE } from '../wax/hours';
import { dress, wall } from '../wax/scenery';
import { woodOf } from '../wax/wood';
import type { Land } from './world';
import { amber, bark, copper, grain, hammered, honey, lidWax, press, punk, ringsOf, through } from './wax-surface';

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
