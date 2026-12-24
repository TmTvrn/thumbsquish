/**
 * The one place where painted maps for the one with the eye come in. Put a picture into `maps/`, by its name, and it is used; take it away and the code-made layer is back.
 * What the painter needs to know is in docs/creature-textures.md; change the two together.
 *   <part>-colour   the colour, without light or shadow. Without this one the whole part stays code-made
 *   <part>-height   grey: 0.5 is the sculpt itself, white stands out, black is cut in
 *   <part>-rough    grey: black shines, white is dry
 *   <part>-wet      grey: white has a film of water over it (body, stalk)
 *   fin-thin        grey: white lets the light through
 * The parts: `body` is photographed from four sides, not unwrapped (SIGHT below). `fin` runs across and from the root to the edge. `stalk` runs round and along.
 */
// @ts-nocheck
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  type BufferGeometry,
} from 'three/webgpu';
import { uniform } from 'three/tsl';
import { clamp } from '../../core/math';

const files = import.meta.glob('./maps/*.{webp,png,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<
    string,
    string
  >,
  find = (name) => Object.entries(files).find(([k]) => k.slice(7).replace(/\.\w+$/, '') === name)?.[1];

/** How many units each quarter of the body's picture shows, and what is in its middle (x, y, z). */
export const SIGHT = { wide: 5.4, x: -0.1, y: 1.6 };
export const PARTS = {
  body: { size: 2048, deep: 0.12 },
  fin: { size: 1024, deep: 0.05 },
  stalk: { size: 1024, deep: 0.08 },
};
/** The slopes in a picture run from -SLOPE to SLOPE. */
export const SLOPE = 2;
/** How many units a picture is wide and high, for the steepness of its height. */
const SPAN = { body: [SIGHT.wide * 2, SIGHT.wide * 2], fin: [3, 1.3], stalk: [3.4, 7] };
/** The stalk's picture goes from the shoulders (0) to the edges of the lids: so long is all of it, for a ball of 1. */
export const STALK = 7;

/** The four sights of the body: which quarter of the picture (from the left, from the top), and which way is right, up and towards us. */
export const SIGHTS = [
  { name: 'side', at: [0, 0], right: [1, 0, 0], up: [0, 1, 0], near: [0, 0, 1] },
  { name: 'top', at: [1, 0], right: [1, 0, 0], up: [0, 0, -1], near: [0, 1, 0] },
  { name: 'front', at: [0, 1], right: [0, 0, -1], up: [0, 1, 0], near: [1, 0, 0] },
  { name: 'back', at: [1, 1], right: [0, 0, 1], up: [0, 1, 0], near: [-1, 0, 0] },
];
const along = (d, x, y, z) => d[0] * x + d[1] * y + d[2] * z;
/** What is nearest in each spot of a sight: the depth, and with `on` whatever the caller wants to keep of it. */
export function look(g: BufferGeometry, sight, size: number, on?) {
  const P = g.attributes.position.array,
    I = g.index.array,
    depth = new Float32Array(size * size).fill(-1e9),
    S = new Float32Array((P.length / 3) * 3);
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i] - SIGHT.x,
      y = P[i + 1] - SIGHT.y,
      z = P[i + 2];
    S[i] = (along(sight.right, x, y, z) / SIGHT.wide + 0.5) * size - 0.5;
    S[i + 1] = (0.5 - along(sight.up, x, y, z) / SIGHT.wide) * size - 0.5;
    S[i + 2] = along(sight.near, P[i], P[i + 1], P[i + 2]);
  }
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3],
      area = (S[b] - S[a]) * (S[c + 1] - S[a + 1]) - (S[c] - S[a]) * (S[b + 1] - S[a + 1]);
    // what is turned away is not seen: the inside of the cheeks
    if (area >= 0) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(S[a], S[b], S[c]))),
      x1 = Math.min(size - 1, Math.floor(Math.max(S[a], S[b], S[c]))),
      y0 = Math.max(0, Math.ceil(Math.min(S[a + 1], S[b + 1], S[c + 1]))),
      y1 = Math.min(size - 1, Math.floor(Math.max(S[a + 1], S[b + 1], S[c + 1])));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const v = ((x - S[a]) * (S[c + 1] - S[a + 1]) - (S[c] - S[a]) * (y - S[a + 1])) / area,
          w = ((S[b] - S[a]) * (y - S[a + 1]) - (x - S[a]) * (S[b + 1] - S[a + 1])) / area,
          u = 1 - v - w;
        if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
        const d = u * S[a + 2] + v * S[b + 2] + w * S[c + 2],
          k = y * size + x;
        if (d <= depth[k]) continue;
        depth[k] = d;
        on?.(k, a / 3, b / 3, c / 3, u, v, w);
      }
  }
  return { depth, S };
}
/** For each point, which sights really see it: the flank behind the arm must not get the arm's paint. Only worked out when there is paint. */
export function seen(g: BufferGeometry): Float32Array {
  const n = g.attributes.position.count,
    z = g.attributes.position.array,
    out = new Float32Array(n * 4),
    size = 384;
  const test = (sight, slot, only?) => {
    const { depth, S } = look(g, sight, size);
    for (let i = 0; i < n; i++) {
      if (only && !only(z[i * 3 + 2])) continue;
      const x = clamp(Math.round(S[i * 3]), 1, size - 2),
        y = clamp(Math.round(S[i * 3 + 1]), 1, size - 2);
      // the nearest of its neighbours decides: at an outline there is always something nearer or farther
      let d = 1e9;
      for (let j = -1; j < 2; j++)
        for (let k = -1; k < 2; k++) d = Math.min(d, Math.abs(depth[(y + j) * size + x + k] - S[i * 3 + 2]));
      out[i * 4 + slot] = d < 0.07 ? 1 : 0;
    }
  };
  // both flanks get the same picture: what is painted for the right one is turned over for the left
  test(SIGHTS[0], 0, (v) => v >= 0);
  test({ ...SIGHTS[0], near: [0, 0, -1] }, 0, (v) => v < 0);
  test(SIGHTS[1], 1);
  test(SIGHTS[2], 2);
  test(SIGHTS[3], 3);
  return out;
}

async function pixels(url: string, size: number) {
  const i = new Image();
  i.src = url;
  await i.decode();
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(i, 0, 0, size, size);
  return x.getImageData(0, 0, size, size).data;
}
const kept = {};
/** The painted pictures of a part, packed into two textures, or null. first: colour (sRGB) and height. second: slope to the right, slope up, rough, wet (fin: thin). `on` turns 1 when they are there. */
export function painted(part: string) {
  if (part in kept) return kept[part];
  const colour = PARTS[part] && find(part + '-colour');
  if (!colour) return (kept[part] = null);
  const { size, deep } = PARTS[part],
    [wide, high] = SPAN[part],
    blank = (name) => {
      const t = new DataTexture(new Uint8Array(size * size * 4).fill(128), size, size, RGBAFormat);
      Object.assign(t, { magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true });
      Object.assign(t, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4, name: `beast ${part} ${name}` });
      t.needsUpdate = true;
      return t;
    },
    height = find(part + '-height'),
    rough = find(part + '-rough'),
    last = find(part + (part === 'fin' ? '-thin' : '-wet')),
    got = {
      first: blank('colour, height'),
      second: blank('slopes, rough, wet'),
      on: uniform(0),
      has: { height: !!height, rough: !!rough, last: !!last },
    };
  void Promise.all([colour, height, rough, last].map((u) => (u ? pixels(u, size) : null)))
    .then(([c, h, r, l]) => {
      const A = got.first.image.data,
        B = got.second.image.data,
        m = size - 1;
      A.set(c);
      const at = (x, y) => h[((y & m) * size + (x & m)) * 4] / 255,
        code = (s) => clamp(127.5 + (s / SLOPE) * 127.5, 0, 255);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const k = (y * size + x) * 4;
          A[k + 3] = h ? h[k] : 128;
          if (h) {
            B[k] = code(((at(x + 1, y) - at(x - 1, y)) * deep * size) / (2 * wide));
            B[k + 1] = code(((at(x, y - 1) - at(x, y + 1)) * deep * size) / (2 * high));
          }
          if (r) B[k + 2] = r[k];
          if (l) B[k + 3] = l[k];
        }
      got.first.needsUpdate = got.second.needsUpdate = true;
      got.on.value = 1;
    })
    .catch((e) => console.warn(`the painted ${part} did not load; it stays code-made`, e));
  return (kept[part] = got);
}
