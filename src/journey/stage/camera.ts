/** The camera follows him: a little ahead of where he runs, calm when he jumps, never past the ends of a place, and it feels heavy feet come down. */
import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { clamp, damp, mix } from '../../core/math';
import { settings } from '../../core/settings';
import type { CamState } from '../../core/frame';
import type { Hero, World } from '../../core/world';
import type { Place } from '../places/place';

type View = [pos: number[], to: number[], fov: number];
/** Half of what the camera sees at this distance, up and down. */
const halfHeight = (fov: number, back: number) => Math.tan((fov * Math.PI) / 360) * back;
/** He is never nearer to the left or right edge than this, in units. The picture gives way past a stop for it. */
const INSIDE = 1.1,
  /** how fast it may be hurried to keep him there: faster than he ever goes, so only a jump of his place is glided to */ HURRY = 20;

/** Falling, he keeps this much picture under his feet, in units. */
const UNDER = 1.6;

/** A jolt that dies away. */
function createShake() {
  let power = 0,
    since = 9,
    thumps = 0,
    thumping = false,
    slamming = false;
  const jolt = (p: number) => {
    power = p;
    since = 0;
  };
  return (w: World, dt: number) => {
    const h = w.hero,
      n = w.flags.thump ?? 0;
    if (h.shell !== 'feet' && thumping) power = 0;
    if (n !== thumps && h.shell === 'feet') jolt(0.2);
    thumping = h.shell === 'feet';
    thumps = n;
    if (slamming && h.on) jolt(0.12);
    slamming = h.mode === 'slam';
    since += dt;
    return since < 0.6 ? -settings.shake * power * Math.exp(-since * 9) * Math.cos(since * 34) : 0;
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
  /** where it would be if it only followed him: kept up under a shot, so he is picked up again at once */
  const him = { a: 0, y: 2, view: 9 },
    /** the shot last asked for, and how far over to it the picture is (in two steps, so it starts and stops softly) */
    to = { a: 0, y: 0, view: 9, rate: 4, lean: 0, over: 0 };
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
        shot = w.shot?.shell === h.shell ? w.shot : null,
        /** 0 wide .. 1 a phone held upright */ upright = clamp((1 - camera.aspect) / 0.5, 0, 1),
        further = clamp(1.5 / camera.aspect, 1, 1.75),
        back = c.back * further * (1 + 0.15 * upright * (h.wind ?? 0)),
        ahead = h.face * (1.2 + 3 * (h.wind ?? 0)) + h.vx * 0.16,
        wind = (h.wind ?? 0) > 0,
        jolt = shake(w, dt);
      snap ||= state.shell !== h.shell;
      state.shell = h.shell;
      const [left, right, low, high] = c.stop,
        view = snap ? back : damp(him.view, back, 2, dt),
        up = halfHeight(c.fov, view),
        side = up * camera.aspect,
        room = Math.max(0, side - INSIDE);
      lead = clamp(snap ? h.face * 1.2 : damp(lead, ahead, wind ? 3.4 : 1.7, dt), -room, room);
      const stopped = clamp(h.u + lead, left + side, Math.max(left + side, right - side)),
        x = clamp(stopped, h.u - room, h.u + room),
        y = clamp(h.y + c.up, low, high);
      him.view = view;
      if (snap) Object.assign(him, { a: x, y });
      else {
        him.a = damp(him.a, x, 6, dt);
        const out = him.a - clamp(him.a, h.u - room, h.u + room);
        him.a -= clamp(out, -HURRY * dt, HURRY * dt);
        him.y = damp(him.y, y, lift(h), dt);
        him.y = Math.min(him.y, Math.max(y, h.y + up - UNDER)); // however fast he falls, there is ground to be seen under him
      }
      if (snap) to.lean = to.over = shot?.keep === undefined ? 0 : 1; // what he has to see is there from the first picture
      if (shot) {
        // a shot shows as much across as up and down, however the screen is held
        const at = { a: shot.u, y: shot.y, view: shot.view * Math.max(further, Math.min(2.2, 1 / camera.aspect)) };
        if (shot.keep !== undefined) {
          const half = Math.max(0, halfHeight(c.fov, at.view) * camera.aspect - INSIDE);
          at.a = clamp(clamp(at.a, shot.keep - half, shot.keep + half), h.u - half, h.u + half); // he comes first
        }
        to.rate = shot.rate ?? 4;
        const k = to.over < 0.01 || shot.cut ? 1 : 1 - Math.exp(-to.rate * dt);
        to.a = mix(to.a, at.a, k);
        to.y = mix(to.y, at.y, k);
        to.view = mix(to.view, at.view, k);
        if (shot.cut) to.lean = to.over = 1;
      }
      to.lean = damp(to.lean, shot ? 1 : 0, to.rate, dt);
      to.over = damp(to.over, to.lean, to.rate, dt);
      state.a = mix(him.a, to.a, to.over);
      state.y = mix(him.y, to.y, to.over);
      state.view = mix(him.view, to.view, to.over);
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
