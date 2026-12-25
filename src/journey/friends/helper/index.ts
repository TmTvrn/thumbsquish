/**
 * The Helper in grey (B-17):
 * Plump scalloped grey clay dumpling (per working pick helper-c) that leaps onto a wall,
 * splats into a flat medallion, and plays a looping moving drawing of spring/slam/throw/call
 * directly inside its flat body (zero text, zero UI, only his own 3-fingered paw & clay blob).
 */
// @ts-nocheck
import {
  CanvasTexture,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { createHelperState, stepHelperBeat, type HelperState, type Lesson } from './rules';

export * from './rules';

/** Draw one frame (0..5) of a wordless stop-motion lesson onto a 128x128 canvas. */
function drawLesson(ctx: CanvasRenderingContext2D, lesson: Lesson, frame: number) {
  const W = 128,
    H = 128,
    t = frame / 5;
  ctx.fillStyle = '#d6d1c8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#3d3732';
  ctx.fillStyle = '#3d3732';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground line
  ctx.beginPath();
  ctx.moveTo(18, 98);
  ctx.lineTo(110, 98);
  ctx.stroke();

  const blob = (cx: number, cy: number, rx: number, ry: number) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // three tiny eyestalk dots
    for (const ox of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.arc(cx + ox, cy - ry - 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (lesson === 'spring') {
    const squash = frame < 2 ? 1 : 0;
    const y = squash ? 88 : 88 - Math.sin(((frame - 1) / 4) * Math.PI) * 52;
    blob(64, y, squash ? 20 : 11, squash ? 9 : 18);
    // upward arc arrow
    ctx.beginPath();
    ctx.moveTo(64, 72);
    ctx.lineTo(64, 24);
    ctx.moveTo(54, 34);
    ctx.lineTo(64, 24);
    ctx.lineTo(74, 34);
    ctx.stroke();
  } else if (lesson === 'slam') {
    const y = frame < 2 ? 32 : frame < 4 ? 32 + (frame - 1) * 26 : 86;
    blob(64, y, frame >= 4 ? 22 : 16, frame >= 4 ? 10 : 14);
    ctx.beginPath();
    ctx.moveTo(64, 20);
    ctx.lineTo(64, 78);
    ctx.moveTo(54, 68);
    ctx.lineTo(64, 78);
    ctx.lineTo(74, 68);
    ctx.stroke();
  } else if (lesson === 'throw') {
    blob(36, 86, 13, 12);
    // dashed arc + flying clay chunk
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(46, 78);
    ctx.quadraticCurveTo(72, 24, 98, 72);
    ctx.stroke();
    ctx.setLineDash([]);
    const cx = 46 + t * 52,
      cy = 78 - Math.sin(t * Math.PI) * 44;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // call: chunk zips back into him with concentric waves
    blob(38, 86, 13, 12);
    const cx = 98 - t * 50,
      cy = 84 - Math.sin(t * Math.PI) * 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    for (let r = 1; r <= 2; r++) {
      ctx.beginPath();
      ctx.arc(52, 76, 8 + r * 9 + (frame % 2) * 3, -0.7, 0.7);
      ctx.stroke();
    }
  }
}

export function buildHelper(state: HelperState = createHelperState('canyon', -0.2, 0, 'throw')) {
  const root = new Group();
  const bodyMat = new MeshStandardNodeMaterial({ color: 0xa69f98, roughness: 0.82, metalness: 0 }),
    darkMat = new MeshStandardNodeMaterial({ color: 0x262422, roughness: 0.7, metalness: 0 });

  const dome = new Mesh(new SphereGeometry(0.46, 16, 12).scale(1.08, 0.9, 1.0), bodyMat);
  dome.position.set(0, 0.36, 0);
  const frill = new Mesh(new TorusGeometry(0.46, 0.1, 10, 20).rotateX(Math.PI / 2), bodyMat);
  frill.position.set(0, 0.14, 0);
  const eyeL = new Mesh(new SphereGeometry(0.065, 8, 8), darkMat);
  const eyeR = new Mesh(new SphereGeometry(0.065, 8, 8), darkMat);
  eyeL.position.set(-0.14, 0.44, 0.42);
  eyeR.position.set(0.14, 0.44, 0.42);

  // Canvas medallion for the moving drawing inside its flat body
  let tex: CanvasTexture | null = null,
    ctx: CanvasRenderingContext2D | null = null;
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    ctx = cv.getContext('2d');
    if (ctx) drawLesson(ctx, state.lesson, 0);
    tex = new CanvasTexture(cv);
  }
  const faceMat = new MeshBasicNodeMaterial({ color: 0xd6d1c8 });
  if (tex) faceMat.map = tex;
  const screen = new Mesh(new CircleGeometry(0.56, 20), faceMat);
  screen.position.set(0, 0.36, 0.16);
  screen.visible = false;

  dome.castShadow = dome.receiveShadow = frill.castShadow = frill.receiveShadow = true;
  root.add(dome, frill, eyeL, eyeR, screen);

  let lastBeat = -1,
    lastFrame = -1;
  const pose = () => {
    const fl = state.flat;
    root.position.set(state.x, state.y, state.z);
    // Flatten into a wide wall medallion as flat -> 1
    dome.scale.set(1 + 0.52 * fl, 1 + 0.42 * fl, 1 - 0.82 * fl);
    frill.rotation.x = fl * (Math.PI / 2);
    frill.scale.setScalar(1 + 0.45 * fl);
    frill.position.set(0, 0.14 + 0.22 * fl, 0.04 * fl);
    eyeL.visible = eyeR.visible = fl < 0.7;
    screen.visible = state.phase === 'draw';
    if (state.phase === 'draw' && ctx && tex && state.frame !== lastFrame) {
      lastFrame = state.frame;
      drawLesson(ctx, state.lesson, state.frame);
      tex.needsUpdate = true;
    }
  };
  pose();

  return {
    root,
    state,
    update(w: World, f: Frame) {
      if (f.beat === lastBeat) return;
      lastBeat = f.beat;
      stepHelperBeat(state, w.hero.shell, w.hero.u, 1 / 12);
      pose();
    },
  };
}
