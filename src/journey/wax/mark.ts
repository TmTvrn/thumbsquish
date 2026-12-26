/**
 * How the second level is played, scratched into the ground where the move is first of use, by the same hand as in the canyon (places/canyon/marks.ts).
 *   pull: flat, and run: the wax comes along and is a ridge
 *   ring: a pinch at the leaf, and the shell opens
 * They play the move through, a picture at a time, for as long as `due` says so.
 */
// @ts-nocheck
import { CanvasTexture, Mesh, MeshStandardNodeMaterial, PlaneGeometry, SRGBColorSpace, type Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { lastInput } from '../../input';
import { button, DEVICES, him, keycap, pen, type Pen } from '../places/canyon/marks';

const W = 640,
  H = 224,
  FRAMES = 3;
/** Down, and along: two keys held, or the stick leaned down with the arrow of the way he goes. */
function flatAndRun(p: Pen, dev: string, on: boolean) {
  if (dev === 'keys') {
    const dip = on ? 5 : 0;
    keycap(p, 70, 118 + dip, 42);
    p.arrow([[70, 96 + dip], [70, 140 + dip]], 13, 19); // prettier-ignore
    keycap(p, 172, 118 + dip, 42);
    p.arrow([[150, 118 + dip], [194, 118 + dip]], 13, 19); // prettier-ignore
    return;
  }
  // (as far as it goes, down and to the side)
  const k = on ? 1 : 0;
  p.oval(110, 104, 56, 56, 9);
  p.oval(110 + 24 * k, 104 + 24 * k, 24, 24, 11, dev === 'pad');
  p.arrow([[164, 158], [204, 192]], 13, 22); // prettier-ignore
}
/** Him, flat as a cake, his eyes laid back. */
function flat(p: Pen, x: number, y: number) {
  p.oval(x, y, 40, 11, 9, true);
  for (const k of [-34, -20, -6]) p.line([[x + k + 14, y - 8], [x + k - 6, y - 26]], 6); // prettier-ignore
}
const DRAW = {
  pull(p: Pen, dev: string, f: number) {
    flatAndRun(p, dev, f > 0);
    const x = [286, 410, 528][f],
      y = [178, 140, 104][f];
    p.line([[262, 194], [616, 194]], 11); // prettier-ignore
    // the ridge behind him: as high as he has come far
    if (f > 0) p.line([[286, 190], [x - 24, y + 22], [x + 24, y + 14], [x + 30, 190]], 9, true); // prettier-ignore
    flat(p, x, y - 6);
    if (f === 0) p.arrow([[360, 160], [430, 138]], 12, 22); // prettier-ignore
  },
  ring(p: Pen, dev: string, f: number) {
    button(p, dev, 'throw', 92, 116, 58);
    him(p, 226, 158, 24);
    // the leaf on its stalk, leaning over once it is hit
    const a = f === 0 ? 0 : 14;
    p.line([[392, 14], [392 + a, 60]], 8); // prettier-ignore
    p.line([[392 + a, 60], [366 + a, 92], [396 + a * 1.6, 142], [420 + a, 92], [392 + a, 60]], 10); // prettier-ignore
    if (f === 0) for (const x of [272, 304]) p.oval(x, 122 - (x - 272) * 0.35, 5, 5, 8, true);
    p.oval(f === 0 ? 336 : 378, 104, 13, 12, 9, true);
    if (f > 0) for (const r of [44, 66]) p.oval(400, 100, r, r, 6, false, -0.6, 0.6);
    // the shell: shut like a fist, then a step
    const up = f === 2 ? 58 : 6;
    p.oval(552, 170, 54, 26, 11, false, 0, Math.PI);
    p.line([[498, 168], [606, 168]], 11); // prettier-ignore
    p.line([[498, 166], [516, 142 - up], [552, 130 - up], [590, 142 - up], [606, 166]], 11); // prettier-ignore
  },
};
/** Lays one on the front of the ground. `z`: how far in front that is. */
export function drawMark(
  root: Group,
  which: keyof typeof DRAW,
  at: { u: number; y: number; z?: number; w?: number },
  due: (w: World) => boolean,
) {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d')!,
    wide = at.w ?? 3.6;
  canvas.width = W * DEVICES.length;
  canvas.height = H * FRAMES;
  DEVICES.forEach((dev, i) => {
    for (let f = 0; f < FRAMES; f++) {
      c.save();
      c.translate(i * W, f * H);
      c.beginPath();
      c.rect(0, 0, W, H);
      c.clip();
      c.lineCap = c.lineJoin = 'round';
      DRAW[which](pen(c, 23), dev, f);
      c.restore();
    }
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  map.repeat.set(1 / DEVICES.length, 1 / FRAMES);
  const mesh = new Mesh(
    new PlaneGeometry(wide, (wide * H) / W),
    new MeshStandardNodeMaterial({ roughness: 0.9, map, transparent: true, depthWrite: false }),
  );
  mesh.position.set(at.u, at.y, at.z ?? 1.53);
  root.add(mesh);
  return (w: World, f: Frame) => {
    const pose = due(w) ? [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2][f.beat % 14] : 0;
    map.offset.set(DEVICES.indexOf(lastInput()) / DEVICES.length, 1 - (pose + 1) / FRAMES);
  };
}
