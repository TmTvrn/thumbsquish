/** Real thumbprints, eight on a sheet, unpacked from what tools/bake/prints.mjs grew: R, G slope of the ridges, B their height. */
import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
import { inflate } from '../core/inflate';
import bin from './prints.bin';

const N = 512;
let sheet: DataTexture;
/** Loaded once by the stage, before anything is built. */
export const prints = () => sheet;
export async function loadPrints() {
  if (sheet) return;
  const h = await inflate(bin),
    px = new Uint8Array(N * N * 4),
    b = new Float32Array(N * N),
    c = (v: number) => (v < 0 ? 0 : v > N - 1 ? N - 1 : v),
    q8 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 127 + 128)));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      b[y * N + x] =
        (h[y * N + x] * 2 + h[y * N + c(x - 1)] + h[y * N + c(x + 1)] + h[c(y - 1) * N + x] + h[c(y + 1) * N + x]) /
          768 -
        1;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const o = y * N + x;
      px[o * 4] = q8((b[y * N + c(x + 1)] - b[y * N + c(x - 1)]) * 0.9);
      px[o * 4 + 1] = q8((b[c(y + 1) * N + x] - b[c(y - 1) * N + x]) * 0.9);
      px[o * 4 + 2] = q8(b[o]);
      px[o * 4 + 3] = 255;
    }
  const t = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  sheet = t;
}
