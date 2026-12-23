/** src/world/tex.ts: every painted material in one stack of pictures: colour, and height in alpha. Made by tools/textures.py. (Director's.) */
import {
  ClampToEdgeWrapping,
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  TextureLoader,
  UnsignedByteType,
  type Texture,
} from 'three/webgpu';
const files = import.meta.glob('./tex/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>;
export const LAYERS = [
  'brick',
  'ochre',
  'oxblood',
  'moss',
  'mass',
  'shorestone',
  'wood',
  'rope',
  'skin',
  'berry',
  'eye',
  'copper',
  'jelly',
  'water',
  'foam',
] as const;
export type Layer = (typeof LAYERS)[number];
/** The average colour of each picture (sRGB 0..1), so that a tint can be worked out. */
export const MEAN: Record<Layer, [number, number, number]> = {} as never;
export let stack: DataArrayTexture;
const N = 1024;
async function pixels(url: string): Promise<Uint8ClampedArray> {
  const i = new Image();
  i.src = url;
  await i.decode();
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(i, 0, 0, N, N);
  return x.getImageData(0, 0, N, N).data;
}
export async function loadStack(): Promise<void> {
  if (stack) return;
  const all = new Uint8Array(N * N * 4 * LAYERS.length);
  await Promise.all(
    LAYERS.map(async (n, k) => {
      const [c, h] = await Promise.all([pixels(files[`./tex/${n}.webp`]), pixels(files[`./tex/${n}-h.webp`])]),
        o = k * N * N * 4,
        m = [0, 0, 0];
      for (let i = 0; i < N * N * 4; i += 4) {
        for (let q = 0; q < 3; q++) {
          all[o + i + q] = c[i + q];
          m[q] += c[i + q];
        }
        all[o + i + 3] = h[i];
      }
      MEAN[n] = m.map((v) => v / (N * N * 255)) as never;
    }),
  );
  stack = new DataArrayTexture(all, N, N, LAYERS.length);
  Object.assign(stack, {
    format: RGBAFormat,
    type: UnsignedByteType,
    colorSpace: NoColorSpace,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    magFilter: LinearFilter,
    minFilter: LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
    needsUpdate: true,
  });
}
/** A painted sky (3:1, its left and right edges meet, no moon in it), or the iris decal (one eye's middle, round). */
export async function picture(name: 'sky-canyon' | 'sky-shore' | 'iris'): Promise<Texture> {
  const t = await new TextureLoader().loadAsync(files[`./tex/${name}.webp`]);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = name === 'iris' ? ClampToEdgeWrapping : RepeatWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}
