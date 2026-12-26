/** Every painted material in one stack of pictures: colour, and height in alpha. Made by tools/textures.py. */
import {
  ClampToEdgeWrapping,
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  TextureLoader,
  UnsignedByteType,
  type Texture,
} from 'three/webgpu';
const files = import.meta.glob('./textures/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<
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
  // grown by code for the later levels (tools/grown-textures.py)
  'bark',
  'felt',
  'salt',
  'pearl',
] as const;
export type Layer = (typeof LAYERS)[number];
/** What only one level is made of stays out of the others' memory. */
const ONLY: Partial<Record<Layer, string[]>> = {
  bark: ['wax', 'home'],
  felt: ['felt', 'home'],
  salt: ['salt', 'home'],
  pearl: ['salt', 'home'],
};
let loaded: Layer[] = [...LAYERS];
/** Where a picture lies in the stack. */
export function slotOf(layer: Layer): number {
  const k = loaded.indexOf(layer);
  if (k < 0) console.error(`the picture "${layer}" is not loaded in this level (materials/textures.ts, ONLY)`);
  return Math.max(0, k);
}
/** The average colour of each picture as light (linear, never quite black), so that a tint can be worked out. */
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
/** sRGB, 0..1, as an amount of light. */
const asLight = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** size: of each picture; by itself it goes by the screen. level: whose pictures. */
export async function loadStack(size?: number, level?: string): Promise<void> {
  if (stack) return;
  loaded = LAYERS.filter((l) => !level || !ONLY[l] || ONLY[l].includes(level));
  N = size ?? (lines() < SMALL_SCREEN ? 512 : 1024);
  const n = N * N,
    all = new Uint32Array(n * loaded.length);
  await Promise.all(
    loaded.map(async (name, k) => {
      const [colour, height] = (
          await Promise.all([pixels(files[`./textures/${name}.webp`]), pixels(files[`./textures/${name}-h.webp`])])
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
      MEAN[name] = [r, g, b].map((v) => Math.max(0.004, asLight(v / (n * 255)))) as never;
    }),
  );
  stack = new DataArrayTexture(new Uint8Array(all.buffer), N, N, loaded.length);
  Object.assign(stack, {
    format: RGBAFormat,
    type: UnsignedByteType,
    colorSpace: SRGBColorSpace, // the card turns the colours into light while it looks them up; the height, in alpha, stays as it is
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    magFilter: LinearFilter,
    minFilter: LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
    needsUpdate: true,
  });
}
const spans = new Map<Layer, [number, number]>();
/** The height pictures sit close round one middle value, each in its own way. [lowest, how much higher the highest is], without the few that stick out. To be asked while the places are built. */
export function reliefSpan(layer: Layer): [number, number] {
  const known = spans.get(layer);
  if (known) return known;
  const pixels = stack.image.data as Uint8Array,
    from = slotOf(layer) * N * N * 4 + 3,
    k = N / 1024, // looked at in the same spots, whatever the size
    all: number[] = [];
  for (let y = 0; y < N; y += 16 * k)
    for (let x = 0; x < N; x += 16 * k) {
      let sum = 0;
      for (let j = 0; j < 8; j += 2)
        for (let i = 0; i < 8; i += 2) sum += pixels[from + (((y + j * k) | 0) * N + ((x + i * k) | 0)) * 4];
      all.push(sum / 16 / 255);
    }
  all.sort((a, b) => a - b);
  const low = all[Math.floor(all.length * 0.04)],
    span: [number, number] = [low, Math.max(0.02, all[Math.floor(all.length * 0.96)] - low)];
  spans.set(layer, span);
  return span;
}
/** Once every place is built and the card has the pictures, our own copy of them (60 MB) can go. */
export function forgetPixels() {
  (stack.image as { data: unknown }).data = null;
}
/** A painted sky (3:1, its left and right edges meet, no moon in it), or the iris decal (one eye's middle, round). */
export async function picture(
  name: `sky-${'canyon' | 'shore' | 'wax' | 'dawn' | 'felt' | 'salt'}` | 'iris',
): Promise<Texture> {
  const t = await new TextureLoader().loadAsync(files[`./textures/${name}.webp`]);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = name === 'iris' ? ClampToEdgeWrapping : RepeatWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}
