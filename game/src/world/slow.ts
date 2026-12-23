/**
 * src/world/slow.ts: soft, slow things (a sky with its clouds, rays of light) painted into a small picture a few times a second, and only looked up on the screen.
 * They cost far more to work out than to look at, fill the whole screen, and change by less than a pixel in between.
 */
// @ts-nocheck
import { HalfFloatType, NodeMaterial, QuadMesh, RenderTarget } from 'three/webgpu';
/**
 * paint: what each point of the small picture shows (a node; `uv()` or `screenUV` says where, y down). often: how many times a second.
 * Call `keep(seconds)` every frame, and once while the place is built, so that it is there when the door opens.
 */
export function slowPicture(renderer, paint, wide: number, high: number, often = 4) {
  const film = new RenderTarget(wide, high, { type: HalfFloatType, depthBuffer: false }),
    m = new NodeMaterial();
  m.depthTest = m.depthWrite = false;
  m.fragmentNode = paint;
  const quad = new QuadMesh(m);
  let last = NaN;
  return {
    texture: film.texture,
    keep(seconds: number) {
      const now = Math.floor(seconds * often);
      if (now === last) return;
      last = now;
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(film);
      quad.render(renderer);
      renderer.setRenderTarget(was);
    },
  };
}
