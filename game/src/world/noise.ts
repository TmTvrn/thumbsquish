/**
 * src/world/noise.ts: smooth noise for shaders, -1..1, about one bump per unit. The same picture as three's mx_noise_float, at a tenth of its cost: that one works out eight random slopes for every look
 * (about 450 steps), this one reads them, already blended, from two small tables. The pattern repeats after 128 x 64 x 32 bumps.
 */
// @ts-nocheck
import { Data3DTexture, LinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three/webgpu';
import * as TSL from 'three/tsl';
const { Fn, dot, float, floor, mix, mod, texture3D, vec3 } = TSL as any;

const SIZE = [128, 64, 32],
  /** the bump the tables begin with, so that the parts of the places he walks through lie before the first repeat */ FIRST =
    [-44, -20, -20];

/** three's hash of a corner of the grid (mx_hash_int), so that the pattern stays the one everything was painted with. */
function hash(x: number, y: number, z: number) {
  const turn = (v: number, k: number) => (v << k) | (v >>> (32 - k)),
    seed = (0xdeadbeef + 12 + 13) | 0;
  let a = (seed + x) | 0,
    b = (seed + y) | 0,
    c = (seed + z) | 0;
  c = ((c ^ b) - turn(b, 14)) | 0;
  a = ((a ^ c) - turn(c, 11)) | 0;
  b = ((b ^ a) - turn(a, 25)) | 0;
  c = ((c ^ b) - turn(b, 16)) | 0;
  a = ((a ^ c) - turn(c, 4)) | 0;
  b = ((b ^ a) - turn(a, 14)) | 0;
  c = ((c ^ b) - turn(b, 24)) | 0;
  return c;
}
/** Which way the noise climbs at a corner: one of twelve directions, along two of the three axes. */
function slope(h: number, out: number[]) {
  h &= 15;
  out[0] = out[1] = out[2] = 0;
  const u = h < 8 ? 0 : 1,
    v = h < 4 ? 1 : h === 12 || h === 14 ? 0 : 2;
  out[u] += h & 1 ? -1 : 1;
  out[v] += h & 2 ? -1 : 1;
}
function table(px: Uint8Array) {
  const t = new Data3DTexture(px, ...SIZE);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.magFilter = t.minFilter = LinearFilter;
  t.unpackAlignment = 4;
  t.needsUpdate = true;
  return t;
}
/** slopes: at every corner. odd: the same, but an axis counts only at its odd corners; from the two together follows how much of each slope lies at the near and at the far corner of a cell. */
const [slopes, odd] = (() => {
  const [X, Y, Z] = SIZE,
    a = new Uint8Array(X * Y * Z * 4),
    b = new Uint8Array(X * Y * Z * 4),
    s = [0, 0, 0],
    wrap = (i: number, k: number) => {
      const first = FIRST[k],
        n = SIZE[k];
      return ((((i - first) % n) + n) % n) + first;
    };
  for (let z = 0, o = 0; z < Z; z++)
    for (let y = 0; y < Y; y++)
      for (let x = 0; x < X; x++, o += 4) {
        slope(hash(wrap(x, 0), wrap(y, 1), wrap(z, 2)), s);
        a[o] = 128 + 127 * s[0];
        a[o + 1] = 128 + 127 * s[1];
        a[o + 2] = 128 + 127 * s[2];
        b[o] = x & 1 ? a[o] : 128;
        b[o + 1] = y & 1 ? a[o + 1] : 128;
        b[o + 2] = z & 1 ? a[o + 2] : 128;
      }
  return [table(a), table(b)];
})();

export const softNoise = Fn(([p]) => {
  const cell = floor(p).toVar(),
    f = p.sub(cell).toVar(),
    ease = f
      .mul(f)
      .mul(f)
      .mul(f.mul(f.mul(6).sub(15)).add(10)),
    at = cell
      .add(ease)
      .add(0.5)
      .div(vec3(...SIZE))
      .toVar(),
    read = (t) =>
      texture3D(t, at)
        .level(0)
        .rgb.mul(255 / 127)
        .sub(128 / 127)
        .toVar(),
    all = read(slopes),
    far = read(odd);
  return dot(all, f)
    .sub(dot(mix(far, all.sub(far), mod(cell, 2)), vec3(1)))
    .mul(0.982);
});
/** Several of them, each finer and weaker than the last. */
export const softFractal = (p, octaves: number, finer = 2, weaker = 0.5) => {
  let sum = float(0);
  for (let i = 0; i < octaves; i++) sum = sum.add(softNoise(p.mul(finer ** i)).mul(weaker ** i));
  return sum;
};
