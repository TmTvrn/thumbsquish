/**
 * How the later moves are played, scratched into the ground where the move is first of use, by the same hand as in the canyon (places/canyon/marks.ts).
 *   pull: flat, and run: the wax comes along and is a ridge
 *   ring: a pinch at the leaf, and the shell opens
 *   crawl, spring, slam: the first level's Stamp Steps: flat under a roof, out of flat up high, and out of the air down onto a stone whose twin comes up
 * They play the move through, a picture at a time, for as long as `due` says so.
 */
// @ts-nocheck
import { CanvasTexture, Mesh, MeshStandardNodeMaterial, PlaneGeometry, SRGBColorSpace, type Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { lastInput } from '../../input';
import { button, DEVICES, held, him, keycap, pen, type Pen } from '../places/canyon/marks';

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
/** Down: a key, or the stick pulled down. */
function down(p: Pen, dev: string, x: number, y: number, on: boolean) {
  if (dev === 'keys') {
    const dip = on ? 5 : 0;
    keycap(p, x, y + dip, 40);
    p.arrow([[x, y - 22 + dip], [x, y + 22 + dip]], 13, 19); // prettier-ignore
    return;
  }
  p.oval(x, y, 46, 46, 9);
  p.oval(x, y + (on ? 24 : 0), 21, 21, 11, dev === 'pad');
  p.arrow([[x, y + 58], [x, y + 92]], 13, 18); // prettier-ignore
}
/** An old stone, its top at y: it stands in the ground at 196. */
const stone = (p: Pen, x: number, y: number) => {
  p.line([[x - 36, 196], [x - 34, y], [x + 34, y], [x + 36, 196]], 11); // prettier-ignore
  if (y < 160) p.oval(x, y + 30, 11, 11, 7);
};
const DRAW = {
  crawl(p: Pen, dev: string, f: number) {
    flatAndRun(p, dev, f > 0);
    p.line([[262, 194], [616, 194]], 11); // prettier-ignore
    p.line([[372, 14], [372, 138], [552, 138], [552, 14]], 11); // prettier-ignore
    if (f === 0) him(p, 306, 170, 24);
    else flat(p, [0, 440, 588][f], 178);
    if (f === 0) p.arrow([[392, 172], [452, 172]], 12, 20); // prettier-ignore
  },
  spring(p: Pen, dev: string, f: number) {
    down(p, dev, 66, 96, f === 0);
    button(p, dev, 'jump', 196, 104, 54);
    if (f > 0) held(p, 196, 104, 70);
    p.line([[292, 196], [470, 196], [470, 70], [620, 70]], 11); // prettier-ignore
    if (f === 0) flat(p, 380, 180);
    else if (f === 1) {
      // long as a carrot
      p.oval(392, 96, 15, 46, 9, true);
      for (const k of [-16, 0, 16]) p.line([[392 + k * 0.5, 54], [392 + k, 26]], 6); // prettier-ignore
      p.arrow([[346, 172], [346, 92]], 11, 18); // prettier-ignore
    } else him(p, 548, 48, 20);
  },
  slam(p: Pen, dev: string, f: number) {
    button(p, dev, 'jump', 66, 100, 50);
    down(p, dev, 196, 92, f > 0);
    p.line([[282, 196], [332, 196]], 10); // prettier-ignore
    p.line([[414, 196], [500, 196]], 10); // prettier-ignore
    p.line([[584, 196], [628, 196]], 10); // prettier-ignore
    stone(p, 374, f === 2 ? 178 : 126);
    stone(p, 542, f === 2 ? 104 : 178);
    if (f === 0) him(p, 374, 104, 19);
    else if (f === 1) {
      him(p, 374, 52, 19);
      p.arrow([[430, 34], [430, 96]], 11, 18); // prettier-ignore
    } else {
      flat(p, 374, 164);
      p.arrow([[486, 168], [486, 112]], 11, 18); // prettier-ignore
    }
  },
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
