/**
 * How he is played, cut into the clay of the canyon, each where the move is first of use: grooves with pale clay in them, a lit lower lip and a shaded upper one.
 * The button drawn is the one of what was last played with: keys, pad or thumbs (the shapes of input/touch.ts). All four lie in one sheet and one mesh.
 * While he is near and the move is due, the drawing plays it through, a picture at a time.
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  MeshStandardNodeMaterial,
  SRGBColorSpace,
  Vector4,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { lastInput } from '../../../input';
import { dice } from '../../sculpt';
import { THUD } from './clay';

const { attribute, dot, positionLocal, texture, uniform, uv, vec2, vec3 } = TSL as any;

export const DEVICES = ['keys', 'pad', 'touch'] as const;
/** Middle, and size in units. `on`: what it is scratched into. In the order he comes to them. */
export const SPOTS = [
  { id: 'go', on: 'ground', x: -2.75, y: -0.74, w: 2.3, h: 1.0 },
  { id: 'hold', on: 'hang1', x: -2.6, y: 1.86, w: 2.25, h: 0.98 },
  { id: 'up', on: 'hang2', x: 1.27, y: 3.27, w: 2.05, h: 0.9 },
  { id: 'call', on: 'ground', x: 1.0, y: -0.74, w: 2.3, h: 1.0 },
] as const;
/** So many pictures each has. */
export const FRAMES = 3;

/** A sheet laid on the front of a shape: each of its points goes straight back along z until it meets the clay. Where there is no clay there is no sheet. */
export function drape(clay: BufferGeometry, s: { x: number; y: number; w: number; h: number }, nx = 26, ny = 12) {
  const P = clay.attributes.position,
    N = clay.attributes.normal,
    I = clay.index!.array,
    near: number[] = [];
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i], I[i + 1], I[i + 2]],
      xs = [P.getX(a), P.getX(b), P.getX(c)],
      ys = [P.getY(a), P.getY(b), P.getY(c)];
    if (Math.max(...xs) < s.x - s.w / 2 || Math.min(...xs) > s.x + s.w / 2) continue;
    if (Math.max(...ys) < s.y - s.h / 2 || Math.min(...ys) > s.y + s.h / 2) continue;
    near.push(a, b, c);
  }
  const points: ({ p: number[]; n: number[]; uv: number[] } | null)[] = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        v = j / ny,
        x = s.x + (u - 0.5) * s.w,
        y = s.y + (v - 0.5) * s.h;
      let best: (typeof points)[number] = null;
      for (let t = 0; t < near.length; t += 3) {
        const [a, b, c] = [near[t], near[t + 1], near[t + 2]],
          ax = P.getX(a),
          ay = P.getY(a),
          bx = P.getX(b) - ax,
          by = P.getY(b) - ay,
          cx = P.getX(c) - ax,
          cy = P.getY(c) - ay,
          det = bx * cy - cx * by;
        if (Math.abs(det) < 1e-9) continue;
        const k = ((x - ax) * cy - cx * (y - ay)) / det,
          l = (bx * (y - ay) - (x - ax) * by) / det,
          m = 1 - k - l;
        if (k < -1e-4 || l < -1e-4 || m < -1e-4) continue;
        const z = m * P.getZ(a) + k * P.getZ(b) + l * P.getZ(c);
        if (best && z <= best.p[2]) continue;
        const n = [0, 1, 2].map((q) => m * N.array[a * 3 + q] + k * N.array[b * 3 + q] + l * N.array[c * 3 + q]);
        best = { p: [x, y, z], n, uv: [u, v] };
      }
      points.push(best);
    }
  const index: number[] = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i,
        q = [a, a + 1, a + nx + 2, a + nx + 1];
      for (const [e, f, g] of [
        [q[0], q[1], q[2]],
        [q[0], q[2], q[3]],
      ])
        if (points[e] && points[f] && points[g]) index.push(e, f, g);
    }
  return { points, index };
}

// ---- the drawings, on a sheet of 512 x 224 (y down)
const W = 512,
  H = 224,
  PALE = 'rgba(232,188,140,0.92)', // dimmer than he is
  DEEP = 'rgba(48,14,10,0.9)',
  LIP = 'rgba(255,196,136,0.7)';

/** A point in the hand: every line wavers a little, has a shadow along its upper side and pale clay where it was opened. */
export function pen(c: CanvasRenderingContext2D, seed: number) {
  const d = dice(seed);
  // a groove: its upper wall is in shadow, its lower lip catches the sun, and pale clay lies in the bottom of it
  const both = (draw: () => void, fill: boolean, width: number) => {
    const pass = (dx: number, dy: number, w: number, color: string) => {
      c.lineWidth = w;
      c.strokeStyle = c.fillStyle = color;
      c.save();
      c.translate(dx, dy);
      draw();
      c.stroke();
      if (fill) c.fill();
      c.restore();
    };
    pass(1, 5, width + 3, LIP);
    pass(-1, -4, width + 5, DEEP);
    pass(0, 1, width * 0.72, PALE);
  };
  /** straight from point to point, but by a hand */
  const line = (pts: number[][], width = 13, fill = false) => {
    width *= 1.55; // a phone is small
    const q: number[][] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]],
        n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 24));
      for (let k = 1; k <= n; k++) {
        const j = k < n ? 3 : 1;
        q.push([a[0] + ((b[0] - a[0]) * k) / n + (d() - 0.5) * j, a[1] + ((b[1] - a[1]) * k) / n + (d() - 0.5) * j]);
      }
    }
    both(
      () => {
        c.beginPath();
        q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        if (fill) c.closePath();
      },
      fill,
      width,
    );
  };
  const oval = (x: number, y: number, rx: number, ry = rx, width = 11, fill = false, a0 = 0, a1 = Math.PI * 2) =>
    line(
      Array.from({ length: 19 }, (_, i) => {
        const a = a0 + ((a1 - a0) * i) / 18;
        return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
      }),
      width,
      fill,
    );
  /** an arrow along the points: its head on the last */
  const arrow = (pts: number[][], width = 13, head = 24) => {
    line(pts, width);
    const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]],
      t = Math.atan2(b[1] - a[1], b[0] - a[0]);
    line(
      [t + 2.45, 0, t - 2.45].map((q, i) => (i === 1 ? b : [b[0] + Math.cos(q) * head, b[1] + Math.sin(q) * head])),
      width,
    );
  };
  /** an outline and marks of input/touch.ts, which are drawn in a box of 120 round 0 */
  const shape = (path: string, x: number, y: number, size: number, width: number) => {
    const p = new Path2D(path),
      k = size / 120;
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    both(
      () => {
        c.beginPath();
        c.stroke(p);
      },
      false,
      width / k,
    );
    c.restore();
  };
  return { line, oval, arrow, shape };
}
export type Pen = ReturnType<typeof pen>;

/** The thumbs' buttons, as input/touch.ts draws them (tests/marks.test.ts holds the two together). */
export const THUMBS = {
  jump: {
    rim: 'M-52-2C-52-24-42-42-20-49C2-55 21-54 37-39C51-27 55-9 51 13C48 32 32 48 9 50C-14 53-33 49-44 32C-51 21-52 10-52-2Z',
    mark: 'M-20 10Q0-26 20 10',
  },
  throw: {
    rim: 'M-49-11C-45-34-25-51-3-50C22-51 44-42 50-19C56 1 51 25 35 39C17 53-9 52-28 46C-47 39-54 11-49-11Z',
    mark: 'M-22 16Q-8-24 20-4M20-4h.1',
  },
  call: {
    rim: 'M-51 9C-58-12-47-38-24-48C-8-56 14-50 30-44C49-36 57-14 52 8C49 27 38 45 16 49C-2 54-20 53-35 41C-45 33-48 22-51 9Z',
    mark: 'M-24-6Q0 34 24-6Z',
  },
};
export type Button = keyof typeof THUMBS;
const LETTER: Record<Button, number[][][]> = {
  jump: [
    // X
    [
      [-1, -1],
      [1, 1],
    ],
    [
      [1, -1],
      [-1, 1],
    ],
  ],
  throw: [
    // C
    [
      [0.9, -0.7],
      [0.3, -1],
      [-0.5, -0.9],
      [-1, -0.3],
      [-1, 0.3],
      [-0.5, 0.9],
      [0.3, 1],
      [0.9, 0.7],
    ],
  ],
  call: [
    // Z
    [
      [-0.9, -1],
      [0.9, -1],
      [-0.9, 1],
      [0.9, 1],
    ],
  ],
};
export const keycap = (p: Pen, x: number, y: number, r: number) =>
  p.line(
    [
      [x - r * 0.7, y - r],
      [x + r * 0.7, y - r],
      [x + r, y - r * 0.65],
      [x + r, y + r * 0.75],
      [x + r * 0.7, y + r],
      [x - r * 0.7, y + r],
      [x - r, y + r * 0.75],
      [x - r, y - r * 0.65],
      [x - r * 0.7, y - r],
    ],
    11,
  );
/** One of the three buttons, about `r` to every side of x, y. A pad is its four buttons, the one that is meant filled: A below, X left, Y above. */
export function button(p: Pen, dev: string, which: Button, x: number, y: number, r: number) {
  if (dev === 'touch') {
    p.shape(THUMBS[which].rim, x, y, r * 2.2, 9);
    p.shape(THUMBS[which].mark, x, y, r * 2.4, 14);
  } else if (dev === 'pad') {
    const lit = { jump: 2, throw: 3, call: 0 }[which];
    [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ].forEach(([i, j], n) => {
      const on = n === lit;
      p.oval(x + i * r * 0.68, y + j * r * 0.68, r * (on ? 0.34 : 0.27), undefined, on ? 11 : 7, on);
    });
  } else {
    keycap(p, x, y, r * 0.9);
    for (const l of LETTER[which])
      p.line(
        l.map(([i, j]) => [x + i * r * 0.34, y + j * r * 0.45]),
        14,
      );
  }
}
/** The way to steer: left and right. */
export function steer(p: Pen, dev: string, x: number, y: number) {
  if (dev === 'keys') {
    for (const s of [-1, 1]) {
      keycap(p, x + s * 47, y, 38);
      p.arrow(
        [
          [x + s * 27, y],
          [x + s * 68, y],
        ],
        12,
        17,
      );
    }
    return;
  }
  // a stick: the thumbs' is a ring with four dots, a pad's has its knob filled
  const r = 48;
  p.oval(x, y, r, r, 9);
  if (dev === 'touch') for (const j of [1, -1]) p.oval(x, y + j * r * 0.74, 3, 3, 8, true);
  p.oval(x, y, 22, 22, 11, dev === 'pad');
  for (const s of [-1, 1])
    p.arrow(
      [
        [x + s * (r + 14), y],
        [x + s * (r + 46), y],
      ],
      13,
      20,
    );
}
/** Him, in a few strokes: a lump and three eyes on stalks. */
export function him(p: Pen, x: number, y: number, r: number) {
  p.oval(x, y, r, r * 0.8, 9, true);
  for (const [i, j] of [
    [-1.1, -1.5],
    [0.05, -2],
    [1.15, -1.45],
  ]) {
    p.line(
      [
        [x + i * r * 0.4, y - r * 0.5],
        [x + i * r, y + j * r],
      ],
      7,
    );
    p.oval(x + i * r, y + j * r, r * 0.2, r * 0.2, 8, true);
  }
}
/** Lines round a button: keep it down. */
export function held(p: Pen, x: number, y: number, r: number) {
  p.oval(x, y, r, r, 8, false, Math.PI * 0.68, Math.PI * 1.32);
  p.oval(x, y, r, r, 8, false, -Math.PI * 0.32, Math.PI * 0.32);
}

/** `f`: which of the pictures, 0 (at rest) to FRAMES - 1. */
const DRAW: Record<(typeof SPOTS)[number]['id'], (p: Pen, dev: string, f: number) => void> = {
  // walk, and jump: he sets off, is at the top, has landed
  go(p, dev, f) {
    steer(p, dev, 116, 114);
    button(p, dev, 'jump', 290, 120, 58);
    if (f === 1) held(p, 290, 120, 74);
    p.arrow(
      [
        [366, 172],
        [378, 130],
        [396, 106],
        [420, 100],
        [444, 110],
        [462, 136],
        [470, 168],
      ],
      11,
      20,
    );
    him(
      p,
      ...([
        [368, 140],
        [420, 66],
        [462, 138],
      ][f] as [number, number]),
      22,
    );
  },
  // jump on what bounces with the button held: down on the cap, off it, high up
  hold(p, dev, f) {
    button(p, dev, 'jump', 100, 108, 54);
    held(p, 100, 108, 82);
    const dip = f === 0 ? 14 : 0;
    p.oval(300, 190 + dip * 0.5, 62 + dip, 30 - dip, 12, false, Math.PI, Math.PI * 2);
    p.line(
      [
        [232, 196],
        [368, 196],
      ],
      12,
    );
    p.arrow(
      [
        [302, 144],
        [308, 92],
        [326, 52],
        [360, 36],
      ],
      14,
      28,
    );
    him(
      p,
      ...([
        [300, 142],
        [414, 110],
        [428, 66],
      ][f] as [number, number]),
      27,
    );
  },
  // tap throw: the pinch flies over in one bow and into the dish, which goes down under it
  up(p, dev, f) {
    // one button, no ring round it (that would say: keep it down), and no more: a tap. It gives under the thumb as the pinch sets off
    button(p, dev, 'throw', 100, 116 + (f === 0 ? 8 : 0), f === 0 ? 62 : 68);
    const bow = [
      [200, 116],
      [234, 80],
      [276, 62],
      [320, 62],
      [362, 82],
      [396, 116],
    ];
    bow.forEach(([x, y], i) => {
      if (i !== f * 2 + 1) p.oval(x, y, 5, 5, 8, true);
    });
    const [cx, cy] = bow[f * 2 + 1];
    p.oval(cx, cy, 17, 15, 9, true);
    const down = f === 2 ? 14 : 0;
    for (const x of [350, 482])
      p.line(
        [
          [416, 24],
          [x - (x > 416 ? 14 : -14), 124 + down],
        ],
        4,
      );
    p.line(
      [
        [342, 122 + down],
        [376, 146 + down],
        [456, 146 + down],
        [490, 122 + down],
        [342, 122 + down],
      ],
      12,
    );
  },
  // and call it all back to him: the pinches come nearer
  call(p, dev, f) {
    button(p, dev, 'call', 104, 114, 56);
    for (const [x, y, ex, ey] of [
      [212, 58, 322, 100],
      [202, 118, 318, 130],
      [220, 176, 322, 160],
    ]) {
      const k = [0, 0.4, 0.8][f];
      p.oval(x + (ex - x) * k, y + (ey - y) * k, 15, 13, 9, true);
      if (f < 2)
        p.arrow(
          [
            [x + 34 + (ex - x) * k, y + (ey - y) * (k + 0.2)],
            [ex + 14, ey],
          ],
          10,
          18,
        );
    }
    him(p, 410, 142, f === 2 ? 44 : 38);
  },
};
/** All of them: a column for each device, a row for each mark, and that again for each picture. */
function sheet() {
  const canvas = document.createElement('canvas');
  canvas.width = W * DEVICES.length;
  canvas.height = H * SPOTS.length * FRAMES;
  const c = canvas.getContext('2d')!;
  DEVICES.forEach((dev, i) =>
    SPOTS.forEach((s, j) => {
      for (let f = 0; f < FRAMES; f++) {
        c.save();
        c.translate(i * W, (f * SPOTS.length + j) * H);
        c.beginPath();
        c.rect(0, 0, W, H);
        c.clip();
        c.lineCap = c.lineJoin = 'round';
        DRAW[s.id](pen(c, 17 + j), dev, f);
        c.restore();
      }
    }),
  );
  return canvas;
}

/** Is it time for this one: he is near, and has not yet got where the move takes him. */
export const due = (id: (typeof SPOTS)[number]['id'], w) => {
  const h = w.hero,
    s = SPOTS.find((q) => q.id === id)!;
  if (h.shell !== 'canyon' || Math.abs(h.u - s.x) > 3 || Math.abs(h.y - s.y - 1) > 3) return false;
  if (id === 'go') return h.y < 1 && h.u < -1;
  if (id === 'hold') return h.y < 1.5;
  if (id === 'up') return h.on === 'hang2' && !w.flags.plug;
  return w.chunks.some((l) => l.shell === 'canyon' && l.state === 'stuck');
};
export function createMarks(clay: Record<(typeof SPOTS)[number]['on'], BufferGeometry>) {
  const P: number[] = [],
    N: number[] = [],
    U: number[] = [],
    B: number[] = [],
    K: number[] = [],
    I: number[] = [];
  SPOTS.forEach((s, row) => {
    const { points, index } = drape(clay[s.on], s),
      first = P.length / 3;
    for (const q of points) {
      const p = q?.p ?? [s.x, s.y, 0],
        n = q?.n ?? [0, 0, 1],
        uv = q?.uv ?? [0, 0],
        k = 0.012 / (Math.hypot(...n) || 1); // lifted off the clay, not to flicker in it
      P.push(p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k + 0.006);
      N.push(...n);
      const rows = SPOTS.length * FRAMES;
      U.push(uv[0] / DEVICES.length, (rows - 1 - row + uv[1]) / rows);
      K.push(...[0, 1, 2, 3].map((k) => (k === row ? 1 : 0)));
      B.push(s.on === 'ground' ? 0 : 1);
    }
    I.push(...index.map((i) => i + first));
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setAttribute('bob', new BufferAttribute(new Float32Array(B), 1));
  g.setAttribute('pick', new BufferAttribute(new Float32Array(K), 4));
  g.setIndex(I);
  const map = new CanvasTexture(sheet());
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const column = uniform(0),
    frames = uniform(new Vector4()),
    down = dot(attribute('pick', 'vec4'), frames).div(-FRAMES),
    drawn = texture(map, uv().add(vec2(column, down))),
    m = new MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0, transparent: true, depthWrite: false });
  m.positionNode = positionLocal.add(vec3(0, attribute('bob', 'float').mul(THUD), 0)); // the ledges bob (clay.ts)
  m.colorNode = drawn.rgb;
  m.opacityNode = drawn.a;
  m.emissiveNode = drawn.rgb.mul(0.07); // most of these faces are turned from the sun
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(w, f) {
      column.value = DEVICES.indexOf(lastInput()) / DEVICES.length;
      // a picture held for a third of a second; the last one a little longer
      const pose = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2][f.beat % 14];
      frames.value.set(...(SPOTS.map((s) => (due(s.id, w) ? pose : 0)) as [number, number, number, number]));
    },
  };
}
