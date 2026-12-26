/** The lamps of a place: the sun with its shadows, the light from behind, the sky, the fog. Set anew for every picture, because places change their light while he plays. */
import { Color, DirectionalLight, Fog, HemisphereLight, Vector3, type Scene } from 'three/webgpu';
import { clamp } from '../../core/math';
import { LIGHT } from '../../render/stage';
import type { Look, Tint } from '../places/place';

const mixed = new Map<string | number, Color>();
/** A colour, mixed only once. To be read, not changed. */
const tint = (c: Tint): Color => {
  if (c instanceof Color) return c;
  let k = mixed.get(c);
  if (!k) mixed.set(c, (k = new Color(c)));
  return k;
};
const UP = new Vector3(0, 1, 0),
  /** Every second picture of a screen that shows 60, every fourth of one that shows 120. */ SHADOWS_EVERY = 1 / 40;

export function createLights(scene: Scene) {
  const sun = new DirectionalLight(),
    rim = new DirectionalLight(),
    sky = new HemisphereLight(),
    fog = new Fog(0, 1, 2),
    back = new Color(),
    middle = new Vector3(),
    across = new Vector3(),
    along = new Vector3();
  scene.add(sun, sun.target, rim, rim.target, sky);
  scene.background = back;
  scene.fog = fog;
  sun.castShadow = true;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 3;
  sun.shadow.autoUpdate = false;
  /** Seconds since the shadows were last drawn. */
  let old = 0;

  /** Shadows only where the camera looks. They move in whole shadow pixels, or their edges would crawl. */
  function aim(target: Vector3, distance: number) {
    const span = clamp(distance * 0.62, 8, 26),
      c = sun.shadow.camera,
      dir = LIGHT.key.dir;
    if (Math.abs(c.right - span) > 0.5) {
      Object.assign(c, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 110 });
      c.updateProjectionMatrix();
    }
    across.crossVectors(UP, dir).normalize();
    along.crossVectors(dir, across);
    const pixel = (2 * span) / sun.shadow.mapSize.x,
      a = target.dot(across),
      b = target.dot(along);
    middle
      .copy(target)
      .addScaledVector(across, Math.round(a / pixel) * pixel - a)
      .addScaledVector(along, Math.round(b / pixel) * pixel - b);
    sun.target.position.copy(middle);
    sun.position.copy(middle).addScaledVector(dir, 45);
    sun.target.updateMatrixWorld();
  }
  return {
    /** The two lamps, for a place that dims them for itself once he has been lit. */
    sun,
    rim,
    set(l: Look, target: Vector3, distance: number) {
      LIGHT.key.dir.set(...l.key.dir).normalize();
      LIGHT.key.color.copy(tint(l.key.color));
      LIGHT.key.power = l.key.power;
      LIGHT.rim.dir.set(...l.rim.dir).normalize();
      LIGHT.rim.color.copy(tint(l.rim.color));
      LIGHT.rim.power = l.rim.power;
      LIGHT.fill = l.sky.hero;
      sun.color.copy(LIGHT.key.color);
      sun.intensity = l.key.power;
      rim.color.copy(LIGHT.rim.color);
      rim.intensity = l.rim.power;
      rim.position.copy(LIGHT.rim.dir).multiplyScalar(20);
      sky.color.copy(tint(l.sky.up));
      sky.groundColor.copy(tint(l.sky.down));
      sky.intensity = l.sky.power;
      scene.environmentIntensity = l.env.power;
      back.copy(tint(l.back));
      fog.color.copy(tint(l.fog.color));
      fog.near = l.fog.near;
      fog.far = l.fog.far;
      aim(target, distance);
    },
    /**
     * Draws the shadows anew with the next picture, if it is time. They are nearly half of all draws, nothing that throws one is quicker than the eye at 30 a second, and whoever acts, acts on twos.
     * What was drawn keeps its own place in the world meanwhile, so the camera may go on. `now`: whatever the time.
     */
    cast(dt: number, now = false) {
      old += dt;
      if (!now && old < SHADOWS_EVERY) return;
      old = 0;
      sun.shadow.needsUpdate = true;
    },
    /** How fine the shadows are, in pixels. */
    shadows(size: number) {
      if (sun.shadow.mapSize.x === size) return;
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.needsUpdate = true;
    },
  };
}
