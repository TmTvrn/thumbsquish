/** src/view/stage.ts: renderer, camera, lamp, moon. The studio stands still; the pot turns. */
import { ACESFilmicToneMapping, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicNodeMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SRGBColorSpace, Vector3, WebGPURenderer } from 'three/webgpu';
import { clamp, damp, wrap, type CamState, type Shell, type World } from '../types';
import { place, wallAngle, wallR, WALK } from '../geom';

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
  renderer: WebGPURenderer; scene: Scene; camera: PerspectiveCamera; cam: CamState;
  /** Turns with the wheel. Everything on the pot goes in here, placed with geom.place(). Flat places and the room go straight into `scene`. */
  pot: Group;
  size(w: number, h: number, dpr: number): void;
  follow(w: World, dt: number, snap?: boolean): void;
  /** Where a place is in the room right now, after the pot has turned. */
  onStage(shell: Shell, u: number, y: number, r: number): Vector3;
}

export async function createStage(canvas: HTMLCanvasElement): Promise<Stage> {
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: !new URLSearchParams(location.search).has('webgpu'), powerPreference: 'high-performance' });
  await renderer.init();
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.outputColorSpace = SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), pot = new Group(), camera = new PerspectiveCamera(24, 1, 1, 160); scene.background = new Color(0x0d1018); scene.add(pot);
  const sun = new DirectionalLight(LIGHT.key.color, LIGHT.key.power); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 50 });
  const moon = new DirectionalLight(LIGHT.rim.color, LIGHT.rim.power), sky = new HemisphereLight(0x30405e, 0x3a2418, 1.1); scene.add(sun, sun.target, moon, sky);
  { // what shiny clay sees: a dark room, a window, a lamp
    const room = new Scene(); room.background = new Color(0x0b0d14); const card = (x: number, y: number, z: number, w: number, h: number, c: number[]) => { const m = new MeshBasicNodeMaterial(); m.color.setRGB(c[0], c[1], c[2]); const q = new Mesh(new PlaneGeometry(w, h), m); q.position.set(x, y, z); q.lookAt(0, 0, 0); room.add(q); };
    card(-6, 7, 5, 4, 3, [14, 10, 6]); card(9, 4, -4, 3, 5, [2.2, 3.4, 6.5]); card(9, 4, 0.5, 2.4, 5, [1.6, 2.6, 5]); card(0, -8, 0, 14, 14, [0.1, 0.06, 0.04]); card(-4, 1, 10, 8, 5, [0.25, 0.2, 0.18]);
    scene.environment = new PMREMGenerator(renderer).fromScene(room, 0.03).texture; scene.environmentIntensity = 0.55;
  }
  const cam: CamState = { shell: 'out', a: 0, y: 2, view: 7.2, cut: 0 }, fixed = Number(new URLSearchParams(location.search).get('view')) || 0;
  let lead = 0, aspect = 1;
  return {
    renderer, scene, camera, pot, cam,
    size(w, h, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); aspect = w / h; },
    follow(w, dt, snap = false) {
      const h = w.hero, shot = w.shot, at = shot ?? h, s = w.level.shells[at.shell], wide = clamp(1.35 / aspect, 1, 1.75);
      lead = snap ? h.face * 0.8 : damp(lead, h.face * 0.8 + h.vx * 0.1, 1.6, dt); // units ahead of him, so we see where he is going
      const u = shot ? shot.u : w.front ?? h.u + (s.flat ? lead : lead / Math.max(4, wallR(s, h.y))), a = s.flat ? u : wallAngle(s, u), y = shot ? shot.y : h.y + 1.5, view = fixed || (shot ? shot.view : 7.2) * wide;
      const jump = snap || cam.shell !== at.shell || !!shot?.cut, rate = shot ? shot.rate ?? 2 : 7; cam.shell = at.shell;
      if (jump) { cam.a = a; cam.y = y; cam.view = view; } else { const d = s.flat ? a - cam.a : wrap(a - cam.a); cam.a += d * (1 - Math.exp(-dt * rate)); cam.y = damp(cam.y, y, shot ? rate : h.on ? 4 : 2.2, dt); cam.view = damp(cam.view, view, shot ? rate : 2, dt); }
      cam.cut = s.side < 0 ? 1 : 0;
      const front = s.flat ? s.flat.z + WALK : wallR(s, cam.y) * s.side + WALK, x = s.flat ? s.flat.x + cam.a : 0, d = cam.view / 2 / Math.tan((camera.fov * Math.PI) / 360), pitch = 0.13;
      camera.position.set(x, cam.y + Math.sin(pitch) * d, front + Math.cos(pitch) * d); camera.lookAt(x, cam.y, front); camera.aspect = aspect; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      if (!s.flat) pot.rotation.y = -cam.a + (s.side < 0 ? Math.PI : 0); pot.updateMatrixWorld();
      sun.color.copy(LIGHT.key.color); sun.intensity = LIGHT.key.power; moon.color.copy(LIGHT.rim.color); moon.intensity = LIGHT.rim.power; sky.intensity = 1.1 * LIGHT.fill;
      sun.target.position.set(x, cam.y, front - 1); sun.position.copy(sun.target.position).addScaledVector(LIGHT.key.dir, 24); sun.target.updateMatrixWorld(); moon.position.copy(LIGHT.rim.dir).multiplyScalar(20);
    },
    onStage(shell, u, y, r) { const v = new Vector3(...place(shell, u, y, r)); return shell.flat ? v : v.applyMatrix4(pot.matrixWorld); },
  };
}
