/** The camera follows him: a little ahead of where he runs, calm when he jumps, never past the ends of a place, and it feels heavy feet come down. */
import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { clamp, damp } from '../../core/math';
import type { CamState } from '../../core/frame';
import type { Hero, World } from '../../core/world';
import type { Place } from '../places/place';

type View = [pos: number[], to: number[], fov: number];
/** Half of what the camera sees at this distance, up and down. */
const halfHeight = (fov: number, back: number) => Math.tan((fov * Math.PI) / 360) * back;

/** A jolt that dies away. */
function createShake() {
  let power = 0,
    since = 9,
    thumps = 0,
    slamming = false;
  const jolt = (p: number) => {
    power = p;
    since = 0;
  };
  return (w: World, dt: number) => {
    const h = w.hero,
      n = w.flags.thump ?? 0;
    if (n !== thumps && h.shell === 'feet') jolt(0.2);
    thumps = n;
    if (slamming && h.on) jolt(0.12);
    slamming = h.mode === 'slam';
    since += dt;
    return since < 0.6 ? -power * Math.exp(-since * 9) * Math.cos(since * 34) : 0;
  };
}
/** How fast it goes up and down with him. */
const lift = (h: Hero) => (h.on ? 3.6 : h.vy < -5 ? 6 : h.vy > 8 ? 3.4 : 1.6);

export function createCamera() {
  const camera = new PerspectiveCamera(27, 1, 1, 260),
    state: CamState = { shell: '', a: 0, y: 2, view: 9, cut: 0 },
    eye = new Vector3(),
    target = new Vector3(),
    shake = createShake();
  let lead = 0,
    held: View | null = null;
  return {
    camera,
    state,
    target,
    distance: () => eye.distanceTo(target),
    get held() {
      return !!held;
    },
    /** Hold it at a painting's place. null: follow him again. */
    hold(view: View | null) {
      held = view;
    },
    follow(w: World, { camera: c }: Place, dt: number, snap = false) {
      const h = w.hero,
        shot = w.shot,
        back = (shot?.view ?? c.back) * clamp(1.5 / camera.aspect, 1, 1.75),
        ahead = h.face * (1.2 + 3 * (h.wind ?? 0)) + h.vx * 0.16,
        wind = (h.wind ?? 0) > 0,
        jolt = shake(w, dt);
      snap ||= state.shell !== h.shell;
      state.shell = h.shell;
      lead = snap ? h.face * 1.2 : damp(lead, ahead, wind ? 3.4 : 1.7, dt);
      const [left, right, low, high] = c.stop,
        up = halfHeight(c.fov, back),
        side = up * camera.aspect,
        /** held upright, the extra height goes to the sky, not to the dirt */ tall =
          clamp((1 - camera.aspect) / 0.5, 0, 1) * 0.3 * up,
        x = shot ? shot.u : clamp(h.u + lead, left + side, Math.max(left + side, right - side)),
        y = shot ? shot.y : clamp(h.y + c.up, low, high) + tall;
      if (snap) Object.assign(state, { a: x, y, view: back });
      else {
        const rate = shot?.rate ?? 6;
        state.a = damp(state.a, x, rate, dt);
        state.y = damp(state.y, y, shot ? rate : lift(h), dt);
        state.view = damp(state.view, back, 2, dt);
      }
      if (held) {
        eye.fromArray(held[0]);
        target.fromArray(held[1]);
        camera.fov = held[2];
      } else {
        target.set(state.a, state.y + jolt, 0);
        eye.set(state.a, state.y + c.high + jolt, state.view);
        camera.fov = c.fov;
      }
      camera.position.copy(eye);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}
