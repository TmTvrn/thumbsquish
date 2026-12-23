/**
 * How he is played, scratched into the clay of the canyon, each where the move is first of use. A thumb smoothed a patch, and a point drew in it.
 * The button drawn is the one of what was last played with: keys, pad or thumbs (the shapes of input/touch.ts). All four lie in one sheet and one mesh.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { lastInput } from '../../../input';
import { dice } from '../../sculpt';
import { THUD } from './clay';

const { attribute, positionLocal, texture, uniform, uv, vec2, vec3 } = TSL as any;

export const DEVICES = ['keys', 'pad', 'touch'] as const;
/** Middle, and size in units. `on`: what it is scratched into. In the order he comes to them. */
export const SPOTS = [
  { id: 'go', on: 'ground', x: -2.75, y: -0.73, w: 2.0, h: 0.87 },
  { id: 'hold', on: 'hang1', x: -2.65, y: 1.86, w: 2.0, h: 0.87 },
  { id: 'up', on: 'hang2', x: 1.25, y: 3.25, w: 1.9, h: 0.83 },
  { id: 'call', on: 'ground', x: 1.0, y: -0.73, w: 2.0, h: 0.87 },
] as const;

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
  PALE = '#f6d6ac',
  DEEP = '#2a100d';

/** A point in the hand: every line wavers a little, has a shadow along its upper side and pale clay where it was opened. */
function pen(c: CanvasRenderingContext2D, seed: number) {
  const d = dice(seed);
  const both = (draw: () => void, fill: boolean, width: number) => {
    c.lineWidth = width + 5;
    c.strokeStyle = c.fillStyle = DEEP;
    c.save();
    c.translate(-1, -4);
    draw();
    c.stroke();
    if (fill) c.fill();
    c.restore();
    c.lineWidth = width;
    c.strokeStyle = c.fillStyle = PALE;
    draw();
    c.stroke();
    if (fill) c.fill();
  };
  /** straight from point to point, but by a hand */
  const line = (pts: number[][], width = 13, fill = false) => {
    width *= 1.15; // a phone is small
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
      [t + 2.45, 0, t - 2.45].map((q, i) =>
        i === 1 ? b : [b[0] + Math.cos(q) * head, b[1] + Math.sin(q) * head],
      ),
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
type Pen = ReturnType<typeof pen>;

/** The thumbs' buttons, as input/touch.ts draws them (tests/canyon.test.ts holds the two together). */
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
type Button = keyof typeof THUMBS;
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
const keycap = (p: Pen, x: number, y: number, r: number) =>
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
function button(p: Pen, dev: string, which: Button, x: number, y: number, r: number) {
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
/** The way to steer: left and right (`to` 0), or up (`to` -1). */
function steer(p: Pen, dev: string, up: boolean, x: number, y: number) {
  if (dev === 'keys') {
    if (up) {
      keycap(p, x, y, 46);
      p.arrow(
        [
          [x, y + 24],
          [x, y - 24],
        ],
        13,
        20,
      );
    } else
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
  const r = up ? 58 : 48;
  p.oval(x, y, r, r, 9);
  if (dev === 'touch')
    for (const [i, j] of up
      ? [
          [1, 0],
          [-1, 0],
          [0, 1],
        ]
      : [
          [0, 1],
          [0, -1],
        ])
      p.oval(x + i * r * 0.74, y + j * r * 0.74, 3, 3, 8, true);
  p.oval(x, up ? y - 22 : y, up ? 25 : 22, up ? 25 : 22, 11, dev === 'pad');
  if (up)
    p.arrow(
      [
        [x, y + 44],
        [x, y + 14],
      ],
      11,
      17,
    );
  else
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
function him(p: Pen, x: number, y: number, r: number) {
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
function held(p: Pen, x: number, y: number, r: number) {
  p.oval(x, y, r, r, 8, false, Math.PI * 0.68, Math.PI * 1.32);
  p.oval(x, y, r, r, 8, false, -Math.PI * 0.32, Math.PI * 0.32);
}

const DRAW: Record<(typeof SPOTS)[number]['id'], (p: Pen, dev: string) => void> = {
  // walk, and jump
  go(p, dev) {
    steer(p, dev, false, 116, 114);
    button(p, dev, 'jump', 292, 122, 56);
    p.arrow(
      [
        [364, 170],
        [378, 128],
        [396, 104],
        [420, 98],
        [444, 108],
        [462, 134],
        [470, 166],
      ],
      11,
      20,
    );
    him(p, 418, 72, 22);
  },
  // jump on what bounces with the button held: one line from the button, down into the cap and high up
  hold(p, dev) {
    button(p, dev, 'jump', 100, 108, 54);
    held(p, 100, 108, 82);
    p.line(
      [
        [112, 184],
        [180, 196],
        [250, 184],
      ],
      16,
    );
    p.oval(300, 190, 62, 30, 12, false, Math.PI, Math.PI * 2);
    p.line(
      [
        [238, 190],
        [362, 190],
      ],
      12,
    );
    p.arrow(
      [
        [300, 150],
        [304, 90],
        [322, 50],
        [356, 36],
      ],
      16,
      28,
    );
    him(p, 424, 96, 30);
  },
  // aim up, hold throw, and let fly at the dish on its rope
  up(p, dev) {
    steer(p, dev, true, 82, 112);
    button(p, dev, 'throw', 224, 122, 50);
    held(p, 224, 122, 72);
    for (const [x, y, r] of [
      [300, 90, 5],
      [322, 66, 7],
      [350, 52, 10],
    ])
      p.oval(x, y, r, r, 8, true);
    p.line(
      [
        [352, 130],
        [412, 74],
        [472, 130],
      ],
      8,
    );
    p.line(
      [
        [412, 74],
        [412, 34],
      ],
      8,
    );
    p.line(
      [
        [344, 130],
        [372, 148],
        [452, 148],
        [480, 130],
        [344, 130],
      ],
      11,
    );
    p.arrow(
      [
        [368, 56],
        [388, 72],
        [396, 112],
      ],
      9,
      17,
    );
  },
  // and call it all back to him
  call(p, dev) {
    button(p, dev, 'call', 104, 114, 56);
    for (const [x, y, ex, ey] of [
      [212, 58, 322, 100],
      [202, 118, 318, 130],
      [220, 176, 322, 160],
    ]) {
      p.oval(x, y, 15, 13, 9, true);
      p.arrow(
        [
          [x + 34, y + (ey - y) * 0.2],
          [ex, ey],
        ],
        10,
        18,
      );
    }
    him(p, 408, 142, 38);
  },
};
/** The patch a thumb smoothed: darker, uneven, lit along its lower lip. */
function patch(c: CanvasRenderingContext2D, seed: number) {
  const d = dice(seed),
    ring = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2,
        k = 0.95 + 0.05 * d(),
        round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
      return [W / 2 + round(Math.cos(a)) * (W / 2 - 8) * k, H / 2 + round(Math.sin(a)) * (H / 2 - 7) * k];
    });
  const path = () => {
    c.beginPath();
    ring.forEach(([x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      if (!i) c.moveTo((x + nx) / 2, (y + ny) / 2);
      c.quadraticCurveTo(nx, ny, (nx + ring[(i + 2) % 28][0]) / 2, (ny + ring[(i + 2) % 28][1]) / 2);
    });
    c.closePath();
  };
  c.lineWidth = 5;
  c.save();
  c.translate(0, 4);
  c.strokeStyle = 'rgba(255,205,150,0.55)';
  path();
  c.stroke();
  c.restore();
  c.fillStyle = 'rgba(62,24,20,0.66)';
  c.strokeStyle = 'rgba(40,12,10,0.7)';
  path();
  c.fill();
  c.stroke();
}
/** All of them: a column for each device, a row for each mark. */
function sheet() {
  const canvas = document.createElement('canvas');
  canvas.width = W * DEVICES.length;
  canvas.height = H * SPOTS.length;
  const c = canvas.getContext('2d')!;
  DEVICES.forEach((dev, i) =>
    SPOTS.forEach((s, j) => {
      c.save();
      c.translate(i * W, j * H);
      c.lineCap = c.lineJoin = 'round';
      patch(c, 5 + j);
      DRAW[s.id](pen(c, 17 + j), dev);
      c.restore();
    }),
  );
  return canvas;
}

export function createMarks(clay: Record<(typeof SPOTS)[number]['on'], BufferGeometry>) {
  const P: number[] = [],
    N: number[] = [],
    U: number[] = [],
    B: number[] = [],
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
      U.push(uv[0] / DEVICES.length, (SPOTS.length - 1 - row + uv[1]) / SPOTS.length);
      B.push(s.on === 'ground' ? 0 : 1);
    }
    I.push(...index.map((i) => i + first));
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setAttribute('bob', new BufferAttribute(new Float32Array(B), 1));
  g.setIndex(I);
  const map = new CanvasTexture(sheet());
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const column = uniform(0),
    drawn = texture(map, uv().add(vec2(column, 0))),
    m = new MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0, transparent: true, depthWrite: false });
  m.positionNode = positionLocal.add(vec3(0, attribute('bob', 'float').mul(THUD), 0)); // the ledges bob (clay.ts)
  m.colorNode = drawn.rgb;
  m.opacityNode = drawn.a;
  m.emissiveNode = drawn.rgb.mul(0.1); // most of these faces are turned from the sun
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    mesh,
    update() {
      column.value = DEVICES.indexOf(lastInput()) / DEVICES.length;
    },
  };
}
