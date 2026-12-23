// Unpacks what bake/lighten.mjs packed, and builds the thumbprint sheet. Nothing is worked out here that could be worked out in the bake.
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
import bin from './hero.bin';
import printBin from './prints.bin';
import meta from './hero.json';
const inflate = async (b) =>
  new Uint8Array(
    await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(),
  );

export async function loadHero() {
  const raw = await inflate(bin),
    { nv, nt, lighter, lo, sc } = meta,
    g = new BufferGeometry();
  let o = 0;
  const u8 = (put) => {
      let p = 0;
      for (let i = 0; i < nv; i++) {
        p = (p + raw[o + i]) & 255;
        put(i, p);
      }
      o += nv;
    },
    u16 = (put) => {
      let p = 0;
      for (let i = 0; i < nv; i++) {
        const z = raw[o + i] | (raw[o + nv + i] << 8);
        p = (p + ((z >>> 1) ^ -(z & 1))) & 0xffff;
        put(i, p);
      }
      o += nv * 2;
    };
  const set = (n, a, k, norm = false) => g.setAttribute(n, new BufferAttribute(a, k, norm)),
    bytes = (n, cols, norm) => {
      const a = new Uint8Array(nv * 4);
      for (let c = 0; c < cols; c++)
        u8((i, v) => {
          a[i * 4 + c] = v;
        });
      set(n, a, 4, norm);
    };
  const pos = new Float32Array(nv * 3),
    nor = new Float32Array(nv * 3);
  for (let c = 0; c < 3; c++)
    u16((i, v) => {
      pos[i * 3 + c] = v * sc + lo[c];
    });
  for (let c = 0; c < 3; c++)
    u8((i, v) => {
      nor[i * 3 + c] = (v - 128) / 127;
    });
  set('position', pos, 3);
  set('normal', nor, 3);
  bytes('data', 4, true);
  bytes('ids', 4);
  bytes('limb', 2);
  bytes('boneA', 4);
  bytes('boneB', 4);
  bytes('wA', 4, true);
  bytes('wB', 4, true);
  const mark = new Uint16Array(nv * 4),
    pat = new Uint16Array(nv * 4);
  for (let c = 0; c < 4; c++)
    u8((i, v) => {
      mark[i * 4 + c] = c === 2 ? (v / 16) * 65535 : v * 257;
    });
  set('mark', mark, 4, true);
  for (let c = 0; c < 3; c++)
    u16((i, v) => {
      pat[i * 4 + c] = v;
    });
  u8((i, v) => {
    pat[i * 4 + 3] = v * 257;
  });
  set('pat', pat, 4, true);
  bytes('patN', 3, true);
  const n3 = nt * 3,
    index = new Uint16Array(n3 + 3 * lighter.reduce((s, n) => s + n, 0));
  for (let i = 0, hi = 0; i < n3; i++) {
    const d = raw[o + i] | (raw[o + n3 + i] << 8);
    index[i] = hi - d;
    if (d === 0) hi++;
  }
  o += n3 * 2;
  // behind the full skin lie the lighter ones, on the same points: `looks` says where each begins and how long it is
  g.userData.looks = [{ start: 0, count: n3 }];
  let at = n3;
  for (const t of lighter) {
    const n = t * 3;
    for (let i = 0, p = 0; i < n; i++) {
      const z = raw[o + i] | (raw[o + n + i] << 8);
      p = (p + ((z >>> 1) ^ -(z & 1))) & 0xffff;
      index[at + i] = p;
    }
    g.userData.looks.push({ start: at, count: n });
    at += n;
    o += n * 2;
  }
  g.setDrawRange(0, n3);
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}
/** The thumbprints (bake/prints.mjs): R, G slope of the ridges, B their height. */
export async function loadPrints(N = 512) {
  const h = await inflate(printBin),
    px = new Uint8Array(N * N * 4),
    b = new Float32Array(N * N),
    c = (v) => (v < 0 ? 0 : v > N - 1 ? N - 1 : v),
    q8 = (v) => Math.max(0, Math.min(255, Math.round(v * 127 + 128)));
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
  return t;
}
