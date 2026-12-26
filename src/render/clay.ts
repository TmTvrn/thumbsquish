/**
 * What clay looks like. Textures made once at load, and the materials.
 * Exports are shared (pot, cast, fx): keep their shape, improve what is inside.
 */
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
  type Texture,
} from 'three/webgpu';
import { skinPixels } from './clay-skin';

let shared: Texture | null = null;
/** Pores, creases, prints and mottling, tiling. xy: slope, z: height, w: mottling (all 0..1, 0.5 = flat). */
export const detail = (): Texture => {
  if (!shared) {
    shared = new DataTexture(skinPixels(1024), 1024, 1024, RGBAFormat, UnsignedByteType);
    const t = shared;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
  }
  return shared;
};
