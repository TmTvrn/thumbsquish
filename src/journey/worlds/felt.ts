/**
 * The third level, after art/thumbsquish/look-1/L3.png: a country of wool. Hills in coral and cream, combed all one way, fringes that hang over every edge, fuzz against a soft blue sky.
 */
// @ts-nocheck
import { combed, dyed, lock } from '../felt/combed';
import { HOURS } from '../felt/hours';
import { scene } from '../felt/scene';
import { hide } from '../materials/living';
import { bumps, net, skinned, step } from './field';
import { colours, lay, over, ridgeOf } from './shapes';
import { skin } from './skin';
import { button, pool, pour, running, solid, thorns } from './stock';
import type { Land } from './world';

const [CREAM, STRAW] = colours('#e6cba6', '#d9b27c'); // prettier-ignore
const [HONEY, AMBER, RUST] = colours('#c98d2c', '#e9b94e', '#a5611f');

/** (No furrow deeper than this, or the clay behind it is laid bare.) */
const DEEPEST = 0.26;
const press = (x, y, z) => {
  const p = relief(x, y, z);
  return p < 0 ? DEEPEST * (Math.exp(p / DEEPEST) - 1) : p;
};
const relief = (x, y, z) =>
  0.24 * (lock(x, y, z) - 0.55) + 0.42 * bumps(x * 0.27, y * 0.24, z * 0.3) + 0.06 * bumps(x * 1.6, y * 0.7, z * 1.6);
const yarn = (x, y, z, nx, ny, nz, o) => {
  lay(o, STRAW, CREAM, step(-0.5, 0.5, bumps(x * 1.2, y * 0.6, z)));
  o.mix = 0;
};
/** Shelves and rims: pale on top, the main dye below. */
const cushion = (q) => {
  const [MAIN, TOP, DEEP] = colours(q.main, q.top, q.deep);
  return (x, y, z, nx, ny, nz, o) => {
    lay(o, MAIN, TOP, step(-0.05, 0.3, ny + 0.2 * bumps(x * 2, y * 2, z * 2)));
    over(o, DEEP, 0.4 * step(-0.3, -0.9, ny));
    o.mix = 0;
  };
};

/** What throws him up: one fat mustard roll, wound like a snail's shell and higher toward its middle, so that one sees it is a spring. Nothing else here has this colour or this shape. */
function bolster(w: number, seed: number, cover) {
  const R = w / 2,
    N = 2.3,
    turn = 0.9 + seed * 1.7,
    // at a point: which winding is nearest, how far off its middle it is, how far along the roll
    nearest = (x, z) => {
      const X = x / R,
        Z = z / 1.02,
        q = Math.hypot(X, Z),
        a = (((Math.atan2(Z, X) + turn) / 6.283) % 1) + 1,
        k = Math.max(0, Math.round(q * N - 0.42 + (a % 1))),
        qk = (k + 0.42 - (a % 1)) / N,
        L = q > 0.05 ? Math.hypot(x, z) / q : Math.min(R, 1);
      return [(q - Math.max(0, qk)) * L, Math.max(0, qk), k + 1 - (a % 1), q];
    },
    f = (x, y, z) => {
      const [across, qk, along, q] = nearest(x, z),
        fat = ((0.5 * Math.min(R, 1.05)) / N) * 1.12 * step(1.06, 0.86, qk),
        mid = 0.2 * (1 - qk * qk) - 0.02,
        d = Math.hypot(across, (y - mid) * 0.95) - fat,
        // two strands twisted round each other
        ply = 0.02 * Math.cos(Math.atan2(y - mid, across) * 2 + along * 15);
      return Math.max(Math.min(d - ply, Math.max(y - mid, (q - 0.86) * R)) * 0.8, -0.42 - y);
    },
    paint = (x, y, z, nx, ny, nz, o) => {
      const [across, qk] = nearest(x, z);
      lay(o, HONEY, AMBER, step(-0.1, 0.8, ny + 0.3 * bumps(x * 2, y * 2, z * 2)));
      over(o, RUST, 0.75 * step(0.14, 0.24, Math.abs(across)) * step(0.3, -0.2, y - 0.2 * (1 - qk * qk)));
      o.mix = 0;
    };
  return solid(skinned(net(f, [-w / 2 - 0.3, -0.6, -1.4], [w / 2 + 0.3, 0.6, 1.4], 0.075), f, paint, 0.55), cover);
}
const DISH: any = { thick: 0.85, press: (x, y, z) => 0.09 * bumps(x * 2.6, y * 1.6, z * 2.6) };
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
      own: ['knit', 'thread', 'veil'],
      cover: combed(),
      moving: combed({ local: true }),
      of: ({ id }) => {
        const { wool } = HOURS[id];
        return { paint: dyed(wool), dish: { ...DISH, paint: cushion(wool), cover: (DISH.cover ??= combed({ local: true, size: 0.7, long: 0.5 })) } }; // prettier-ignore
      },
      rope: hide({ layer: 'rope', tint: '#cdb491', size: 0.9, rough: 0.97 }),
      soft: {
        cover: skin({ layer: 'felt', size: 3, rough: 1, bump: 0, own: 0.1 }, { layer: 'felt', size: 3, rough: 1, bump: 0 }, { fuzz: { color: '#fff0d8', power: 0.5 } }), // prettier-ignore
        paint: yarn,
      },
      ridge: (path, depth) => ridgeOf(path, depth, yarn),
      water: (x0, x1) => pool(x0, x1, { layer: 'water', tint: '#6f8ea6', size: 5, rough: 0.1, bump: 2, coat: 1, contrast: 0.4 }), // prettier-ignore
      fall: (wide, y0, y1, i) =>
      pour({ wide, y0, y1, seed: i }, yarn, skin({ layer: 'felt', size: 3, rough: 1, bump: 0, own: 0.1 }, { layer: 'felt', size: 3, rough: 1, bump: 0 }, { then: running(1.2, i) })), // prettier-ignore
      thing(kind, w, seed) {
        if (kind === 'sponge') return bolster(w, seed, this.dish.cover);
        if (kind === 'plate') return button(w, this.dish.paint, this.dish.cover);
        return thorns(seed, (this.spike ??= hide({ layer: 'wood', tint: '#5c4a57', size: 0.8, rough: 0.6 })));
      },
      around(o) {
        return scene(o, this);
      },
    }) as any,
};
