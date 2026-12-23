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
/** A screen of fewer lines than this never shows the painted pictures at their full size: half of it (a quarter of the memory) looks the same there. */
const SMALL_SCREEN = 900;
const lines = () => Math.min(screen.width, screen.height) * Math.min(devicePixelRatio || 1, 2);
let N = 1024;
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
/** size: of each picture; by itself it goes by the screen. */
export async function loadStack(size?: number): Promise<void> {
  if (stack) return;
  N = size ?? (lines() < SMALL_SCREEN ? 512 : 1024);
  const n = N * N,
    all = new Uint32Array(n * LAYERS.length);
  await Promise.all(
    LAYERS.map(async (name, k) => {
      const [colour, height] = (
          await Promise.all([pixels(files[`./tex/${name}.webp`]), pixels(files[`./tex/${name}-h.webp`])])
        ).map((p) => new Uint32Array(p.buffer)), // a pixel at a time: alpha, blue, green, red
        from = k * n;
      let r = 0,
        g = 0,
        b = 0;
      for (let i = 0; i < n; i++) {
        const c = colour[i];
        r += c & 255;
        g += (c >>> 8) & 255;
        b += (c >>> 16) & 255;
        all[from + i] = (c & 0xffffff) | (height[i] << 24);
      }
      MEAN[name] = [r, g, b].map((v) => v / (n * 255)) as never;
    }),
  );
  stack = new DataArrayTexture(new Uint8Array(all.buffer), N, N, LAYERS.length);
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
/** Once every place is built and the card has the pictures, our own copy of them (60 MB) can go. */
export function forgetPixels() {
  (stack.image as { data: unknown }).data = null;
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
