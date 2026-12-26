/**
 * What the black vase sees: him. Near a finished vase he is drawn once more, on every beat, from where the vase stands;
 * its glaze (pot/things.ts) follows each reflected ray to him and reads the drawing there.
 */
import { Color, HalfFloatType, PerspectiveCamera, RenderTarget, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { clamp } from '../core/math';
import type { Frame } from '../core/frame';
import type { World } from '../core/world';
import { place } from '../core/geometry';
import { scaleOf } from '../rules/tuning';
import type { Stage } from './stage';

/** Only what is on this layer can be seen in the glaze: he, and the lights. */
export const SEEN = 1;
export const MIRROR = {
  film: new RenderTarget(256, 256, { type: HalfFloatType, samples: 4, depthBuffer: true }),
  /** To the right in that drawing, and how many units from its middle to its edge. */ right: uniform(
    new Vector3(0, 0, 1),
  ),
  half: uniform(1),
  him: uniform(new Vector3(0, -99, 0)),
  dir: uniform(new Vector3(-1, 0, 0)),
  on: uniform(0),
};

const TURN = 0.7;
export function createMirror(stage: Stage) {
  const cam = new PerspectiveCamera(40, 1, 0.15, 12),
    eye = new Vector3(),
    him = new Vector3(),
    was = new Color();
  cam.layers.set(SEEN);
  stage.scene.traverse((o) => {
    if ((o as { isLight?: boolean }).isLight) o.layers.enable(SEEN);
  });
  let beat = -1;
  return {
    update(w: World, f: Frame) {
      const h = w.hero,
        s = w.level.shells[h.shell],
        t = s.flat
          ? w.things.find(
              (q) =>
                q.def.model === 'mirror-vase' &&
                q.shell === h.shell &&
                Math.abs(q.y - h.y) < 1.5 &&
                Math.abs(q.u - h.u) < 7,
            )
          : undefined;
      MIRROR.on.value = t ? 1 : 0;
      if (!t || f.beat === beat) return;
      beat = f.beat;
      const k = scaleOf(h.size),
        mid = 0.88 * k;
      him.set(...place(s, h.u, h.y, h.r));
      him.y += mid;
      eye.set(...place(s, t.u, h.y, 0.45));
      eye.y = him.y + 0.1 * k;
      const far = Math.max(0.8, Math.hypot(eye.x - him.x, eye.z - him.z));
      const D = MIRROR.dir.value.set((him.x - eye.x) / far, 0, (him.z - eye.z) / far);
      MIRROR.right.value.set(D.z, 0, -D.x);
      MIRROR.half.value = 1.2 * k;
      MIRROR.him.value.copy(him);
      // a little cheat: the drawing is made from between the vase and us, or he would only ever see his ear
      const c = Math.cos(TURN),
        n = Math.sin(TURN);
      cam.position.set(him.x - far * (D.x * c), eye.y, him.z - far * (D.z * c) + far * n);
      cam.lookAt(him);
      cam.fov = clamp((Math.atan((1.2 * k) / far) * 360) / Math.PI, 5, 110);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      const r = stage.renderer,
        bg = stage.scene.background,
        a = r.getClearAlpha(),
        suns: { autoUpdate: boolean }[] = [];
      r.getClearColor(was as never);
      stage.scene.background = null;
      r.setClearColor(0x000000, 0);
      stage.scene.traverseVisible((o) => {
        const q = (o as unknown as { shadow?: { autoUpdate: boolean } }).shadow;
        if (q?.autoUpdate) {
          q.autoUpdate = false;
          suns.push(q);
        }
      });
      r.setRenderTarget(MIRROR.film);
      r.render(stage.scene, cam);
      r.setRenderTarget(null);
      for (const q of suns) q.autoUpdate = true;
      stage.scene.background = bg;
      r.setClearColor(was, a);
    },
  };
}
