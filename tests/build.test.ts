/** Every place can really be built, all in one page: the drawing code opts out of types, so nothing else would notice before a player does. */
import { describe, expect, it, vi } from 'vitest';
import { Group, PerspectiveCamera, Scene } from 'three/webgpu';
import { createWorld } from '../src/rules';
import { journey, LEVELS } from '../src/journey/level';
import { LOAD } from '../src/journey/places';

vi.mock('../src/journey/materials/textures', async (real) => {
  const m = (await real()) as Record<string, any>,
    { DataArrayTexture, Texture } = await import('three/webgpu');
  for (const l of m.LAYERS) m.MEAN[l] = [0.5, 0.5, 0.5];
  return {
    ...m,
    stack: new DataArrayTexture(new Uint8Array(64 * 64 * 4 * m.LAYERS.length), 64, 64, m.LAYERS.length),
    reliefSpan: () => [0.4, 0.2],
    picture: async () => new Texture(),
  };
});
/** Whatever is asked of it, it has it: a page and a graphics card that do nothing. */
const anything = (): any => {
  const seen: Record<PropertyKey, unknown> = {};
  return new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : (seen[k] ??= anything())),
    set: (_, k, v) => ((seen[k] = v), true),
    apply: anything,
    construct: anything,
  });
};

describe('every place', () => {
  it.each(LEVELS.flatMap((l) => l.places.map((id) => [id, l.places] as const)))(
    '%s can be built',
    async (one, ids) => {
      for (const name of ['Path2D', 'window', 'document']) vi.stubGlobal(name, anything());
      const places = await Promise.all(ids.map((id) => LOAD[id]())),
        w = createWorld(journey(places));
      for (const p of places.filter((p) => p.id === one)) {
        const root = new Group(),
          own: Record<PropertyKey, unknown> = {
            scene: new Scene(),
            camera: new PerspectiveCamera(),
            renderer: anything(),
          },
          stage = new Proxy(own, { get: (t, k) => t[k] ?? (() => {}) }) as any;
        await p.build({ stage, w, root, rest: async () => {} });
        expect(root.children.length, p.id).toBeGreaterThan(0);
      }
    },
    60_000,
  );
});
