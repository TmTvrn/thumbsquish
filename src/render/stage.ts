/** What every stage has, whoever builds it (pot/view/stage.ts, journey/stage): the hero, his chunks and the effects only know this much. */
import { Color, Vector3, type Group, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu';
import type { CamState } from '../core/frame';
import type { Shell } from '../core/level';

/**
 * The light in the room right now. The stage keeps it up to date; characters with their own shading read it every frame.
 * dir: from the subject toward the light, in the room's axes (x right, y up, z toward the camera).
 */
export const LIGHT = {
  key: { dir: new Vector3(-0.62, 0.62, 0.62).normalize(), color: new Color(1.0, 0.8, 0.56), power: 4.6 },
  rim: { dir: new Vector3(0.75, 0.35, -0.55).normalize(), color: new Color(0.42, 0.58, 1.0), power: 2.6 },
  /** The soft light from everywhere, 1 = the studio at night, near 0 = deep inside the pot. */
  fill: 1,
};
export interface Stage {
  renderer: WebGPURenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  cam: CamState;
  /** Turns with the wheel. Everything on the pot goes in here, placed with geometry.place(). Flat places and the room go straight into `scene`. */
  pot: Group;
  /** Where a place is in the room right now, after the pot has turned. */
  onStage(shell: Shell, u: number, y: number, r: number): Vector3;
}
