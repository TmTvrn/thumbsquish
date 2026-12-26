/**
 * The unfinished pot. Where everything is. What happens there is in story.ts, friends.ts and finial.ts.
 *
 * Four sides, each with one way of its own up to the shoulder:
 *   DOOR    a step thrown up the wall, or through the hole and round the inside      (the easy way in, the front of the pot)
 *   HANDLE  run up the handle; Cutout brings the brush that makes the last step       (press: be as flat as he is)
 *   DRY     shelves that give way, so be small; a spring from the last one            (tear: leave some of yourself behind)
 *   SLIP    the scales, where weight decides; a ridge pulled up the wet wall          (plates: leave weight behind)
 * Names of ledges: first letter is the side (d h b s), i inside, n neck.
 */
import { TAU } from '../../core/math';
import type { Level, Shell, ThingDef } from '../../core/level';
import { BOARDS, DOOR, DRY, FINIAL_RIM, HANDLE, HANDLE_FROM, HANDLE_TO, SLIP, kit, TREAD } from './kit';
import { script } from './story';

const outWall = {
  id: 'out',
  side: 1 as const,
  profile: [
    [-1, 4.4],
    [0, 4.0],
    [1.3, 3.65],
    [5, 4.6],
    [10.5, 5.5],
    [14, 5.5],
    [18, 4.8],
    [22, 4.0],
    [25, 4.0],
    [31, 3.0],
    [37, 2.6],
    [41, 2.9],
    [44, 3.7],
  ] as [number, number][],
};
const inWall = {
  id: 'in',
  side: -1 as const,
  profile: [
    [1, 3.2],
    [5, 4.2],
    [10.5, 5.1],
    [14, 5.1],
    [18, 4.4],
    [25, 3.6],
  ] as [number, number][],
};
const o = kit(outWall),
  n = kit(inWall);

/** Where the way up the inside comes out above the lower collar, and where the upper one is open: to his right, in the same picture. HALF is half the gap. */
const OUT = 2.4,
  BITE = 3.2,
  HALF = 0.25;

const out: Shell = {
  ...outWall,
  clay: 'firm',
  floor: -3,
  top: [25, 44],
  ledges: [
    o.ring('pan', 0, 'wet', { look: 'pan', depth: 2.7 }),
    // ---- DOOR: two easy steps, then the first wall that is too high to jump
    o.ledge('d1', DOOR, -4.0, -2.2, 1.6),
    o.ledge('d2', DOOR, -0.9, 1.9, 3.2, 3.35),
    o.ledge('d3', DOOR, -2.6, 0.4, 6.1),
    o.ledge('d4', DOOR, 1.5, 3.2, 7.8),
    o.ledge('d5', DOOR, -1.9, 1.5, 9.4, 9.4, 'firm', { depth: 1.35 }),
    o.ledge('d6', DOOR, -4.7, -2.4, 11.1),
    o.ledge('nook', DOOR, 0.3, 4.1, 12.0, 12.0, 'fired', { look: 'shard' }),
    // ---- HANDLE
    o.arc('lift', HANDLE + 0.56, HANDLE + 0.9, 0.14, 0.14, 'fired', { group: 'lift', look: 'shard' }),
    o.arc('hoist', HANDLE - 0.86, HANDLE - 0.5, 0.1, 0.1, 'fired', {
      group: 'hoist',
      look: 'ruler',
    }) /* flat on the wheel: any higher and it bars the way back under the rib */,
    o.arc('handle', HANDLE_FROM[0], HANDLE_TO[0], HANDLE_FROM[1], HANDLE_TO[1], 'firm', { depth: 1.7, look: 'handle' }),
    o.ledge('h1', HANDLE, 0.4, 3.6, 5.2),
    o.ledge('h2', HANDLE, -3.7, -0.2, 9.4),
    o.ledge('h3', HANDLE, -0.4, 3.0, 12.4),
    o.ledge('h0', HANDLE, -1.7, -0.3, 6.5),
    o.ledge('h4', HANDLE, 0.5, 5.3, 7.3),
    o.ledge('brush', HANDLE, 5.6, 7.8, 13.5, 13.5, 'fired', { group: 'brush', look: 'brush' }),
    // ---- DRY: a safe place to leave clay, then nothing that holds a big chunk
    o.ledge('b0', DRY, -4.6, -3.1, 5.5),
    o.ledge('b1', DRY, -2.4, 2.2, 6.1, 6.1, 'dry', { depth: 1.25 }),
    o.ledge('b2', DRY, 2.9, 4.0, 7.6, 7.6, 'dry'),
    o.ledge('b4', DRY, -1.9, 2.3, 9.0, 9.0, 'dry', { depth: 1.25 }),
    o.ledge('b3', DRY, -2.0, 0.9, 10.6, 10.6, 'fired', { look: 'shard' }),
    o.ledge('b5', DRY, 0.9, 3.0, 12.4),
    o.ledge('bs', DRY, -2.7, 2.4, 3.6),
    ...[0, 1, 2].map((k) =>
      o.arc(`shard${k}`, DRY + 0.24 + k * 0.18, DRY + 0.4 + k * 0.18, 0.12 + 0.04 * k, 0.12 + 0.04 * k, 'fired', {
        group: `shard${k}`,
        look: 'shard',
        depth: 1,
      }),
    ),
    // ---- SLIP: the Potter's tools
    o.ledge('s1', SLIP, -2.5, 0.2, 1.7),
    o.ledge('s2', SLIP, -0.6, 1.8, 3.4),
    o.ledge('s3', SLIP, 2.4, 3.9, 5.0, 5.0, 'firm', { look: 'rib' }),
    o.ledge('s4', SLIP, -2.9, 1.5, 6.5, 6.5, 'firm', { look: 'ruler' }),
    o.ledge('s5', SLIP, -3.6, -0.6, 8.3),
    o.ledge('scale', SLIP, 1.7, 4.3, 13.5, 13.5, 'fired', { group: 'scale', look: 'string' }),
    o.ledge('s6', SLIP, -6.0, -4.6, 9.9),
    o.ledge('s7', SLIP, -4.4, -1.2, 11.7),
    o.ledge('s8', SLIP, -3.8, -2.2, 4.5),
    // ---- shoulder, neck, rim
    // two bites out of the ring, so there is always a way back down: over the handle, and over the scales
    o.arc('shoulder', HANDLE + 0.16, SLIP - 1.16 + TAU, 15.2, 15.2, 'firm', { depth: 0.95 }),
    o.arc('shoulder2', SLIP - 0.86, HANDLE - 0.14, 15.2, 15.2, 'firm', { depth: 0.95 }),
    o.arc('np', 0.75, 1.2, 21.9, 21.9, 'fired', { depth: 0.9 }),
    o.arc('vp', 5.75, 6.25, 21.9, 21.9, 'fired', { depth: 0.9 }), // as high as it goes, beyond the wire
    o.ring('rim', 25, 'wet', { group: 'rim', depth: 0.8 }),
    ...[0.55, 0.95, 1.35].map((x, k) =>
      o.arc(`glaze${k}`, FINIAL_RIM - x / 4.62, FINIAL_RIM + x / 4.62, 25.03, 25.03, 'glazed', {
        group: `glaze${k}`,
        depth: 0.82,
      }),
    ),
  ],
  blocks: [
    o.block('rib', DOOR, 2.3, 3.2, 0.5, 2.9, 'fired', 'rib'), // go under it, or over it
    o.block('brick', DRY, -2.6, -1.8, 0.44, 2.4, 'fired', 'brick'),
    o.block('brick2', DRY, 0.55, 0.9, 0, 2.4, 'fired', 'brick'), // a little yard you crawl into, and the hole that leads under the wheel
    // closed all round, with a hole in its wall: the other end of the handle, which is hollow
    o.block('nook0', DOOR, 0.3, 0.6, 12.0, 13.7, 'fired', 'shard'),
    o.block('nook1', DOOR, 3.8, 4.1, 12.0, 13.7, 'fired', 'shard'),
    o.block('nook2', DOOR, 0.3, 4.1, 13.7, 13.95, 'fired', 'shard'),
    // under the handle: a gap of 0.2, for the last pinch alone
    o.block('low0', HANDLE, 0.5, 0.8, 7.3, 8.9, 'fired', 'brick'),
    o.block('low1', HANDLE, 3.4, 3.9, 7.5, 8.9, 'fired', 'brick'),
    o.block('low2', HANDLE, 0.5, 3.9, 8.9, 9.1, 'fired', 'brick'),
    o.block('low3', HANDLE, 0.5, 3.9, 6.75, 7.28, 'fired', 'none'), // and a floor you cannot jump up through, or somebody fat would be in there and never fit the door
    // the neck. The first collar is whole: the only way past it is inside, where she is. The second has one bite out of it, in sight of where he comes out.
    // Whoever pulls a ridge from the door to the right ends against the drip that hangs beside the bite, and jumps straight up through it: at every size, and with right held down
    ...[0, 1].map((k) => ({
      id: `collarA${k}`,
      u0: 0.36 + k * Math.PI,
      u1: 0.36 + (k + 1) * Math.PI,
      y0: 17.8,
      y1: 18.2,
      depth: 1.05,
      clay: 'fired' as const,
      look: 'collar',
    })),
    {
      id: 'collarB',
      u0: BITE + HALF - TAU,
      u1: BITE - HALF,
      y0: 20.7,
      y1: 21.1,
      depth: 1.05,
      clay: 'fired',
      look: 'collar',
    },
    {
      id: 'drip',
      u0: BITE + HALF - 0.01,
      u1: BITE + HALF + 0.12,
      y0: 18.75,
      y1: 20.7,
      depth: 1.05,
      clay: 'fired',
      look: 'collar',
    },
    o.block('t1', 4.2, -0.4, 0.4, 18.2, 19.2, 'fired', 'shard', 0.9),
    o.block('t2', 1.2, -0.35, 0.35, 18.2, 19.6, 'fired', 'shard', 0.9),
    o.block('t3', 0.2, -0.4, 0.4, 21.1, 22.2, 'fired', 'shard', 0.9),
  ],
  bands: [
    { id: 'soft', u0: SLIP - 0.72, u1: SLIP + 0.42, y0: 11.7, y1: 14.9 }, // the first ridge he ever pulls
    { id: 'neck2', u0: 0, u1: TAU, y0: 18.2, y1: 20.6 },
    { id: 'neck3', u0: 0, u1: TAU, y0: 21.1, y1: 24.4 },
  ],
};

const inn: Shell = {
  ...inWall,
  clay: 'wet',
  floor: 0.5,
  ledges: [
    n.arc('i0', 0, TAU, 2.4, 2.4, 'wet', { depth: 1.7 }),
    n.arc('i1', 0.5, 1.8, 4.3),
    n.arc('i2', 1.85, 2.75, 5.9),
    n.arc('i3', 0.75, 1.55, 7.6),
    n.arc('i5', -0.42, 0.42, 9.4, 9.4, 'firm', { depth: 1.4 }),
    n.arc('i6', 0.8, 1.65, 10.6),
    n.arc('i7', 1.95, 2.85, 11.8),
    n.arc('i8', 3.15, 3.95, 13.0, 13.0, 'firm', { depth: 1.3 }),
    n.arc('i9', 4.25, 5.15, 14.2),
    n.arc('i10', 5.55, 6.6, 15.2, 15.2, 'firm', { depth: 1.35 }),
    n.arc('k1', 0.65, 1.4, 16.5),
    n.arc('k2', 1.72, 2.4, 17.8),
    n.arc('k3', 2.75, 3.3, 19.0, 19.0, 'fired', { look: 'shard' }),
    n.arc('k4', TAU - OUT - 0.3, TAU - OUT + 0.45, 18.2, 18.2, 'firm', { depth: 1.35 }), // on up inside the neck
    n.arc('i11', -1.65, -0.8, 12.2, 12.2, 'fired', { look: 'shard' }), // seen from the way in, too high to jump to
    n.arc('i12', -2.9, -1.98, 8.0),
    n.arc('i13', -1.7, -1.0, 9.0),
    n.arc('i14', -1.2, -0.36, 6.5),
  ],
  blocks: [
    // a room for a small him: the gap under its front wall is 0.28, for three pinches or fewer
    { id: 'room0', u0: -0.74, u1: -0.6, y0: 6.78, y1: 8.4, depth: 1.1, clay: 'fired', look: 'brick' },
    { id: 'room1', u0: -1.24, u1: -1.14, y0: 6.5, y1: 8.4, depth: 1.1, clay: 'fired', look: 'brick' },
    { id: 'room2', u0: -1.24, u1: -0.6, y0: 8.4, y1: 8.7, depth: 1.1, clay: 'fired', look: 'brick' },
    { id: 'room3', u0: -1.24, u1: -0.6, y0: 5.95, y1: 6.48, depth: 1.1, clay: 'fired', look: 'none' },
  ],
  bands: [],
};

const shelf: Shell = {
  id: 'shelf',
  side: 1,
  clay: 'glazed',
  floor: 20,
  profile: [
    [20, 1],
    [60, 1],
  ],
  flat: { x: 4.4, z: -1.2 },
  ledges: BOARDS.map((y, k) => ({
    id: `board${k + 1}`,
    path: [
      [0, y],
      [17, y],
    ] as [number, number][],
    depth: 2.4,
    clay: 'fired' as const,
    look: 'shelf',
  })),
  blocks: BOARDS.map((y, k) => ({
    id: `end${k + 1}`,
    u0: 16.6,
    u1: 17.2,
    y0: y,
    y1: y + 5,
    depth: 2.4,
    clay: 'fired' as const,
    look: 'shelf',
  })),
  bands: [],
};
const floor: Shell = {
  id: 'floor',
  side: 1,
  clay: 'fired',
  floor: -20,
  profile: [
    [-18, 1],
    [-8, 1],
  ],
  flat: { x: -3, z: 3 },
  ledges: [
    {
      id: 'boards',
      path: [
        [-14, -16],
        [14, -16],
      ],
      depth: 5,
      clay: 'fired',
      look: 'shelf',
    },
    {
      id: 'tread',
      path: [
        [-2.2, TREAD],
        [2.2, TREAD],
      ],
      depth: 1.4,
      clay: 'fired',
      look: 'none',
    },
  ],
  blocks: [],
  bands: [],
};

const things: ThingDef[] = [
  // ---- moves, scratched into the wall where they are first of use
  ...(
    [
      ['jump', DOOR, -0.95, 0.15],
      ['crawl', DOOR, 1.75, 0.5],
      ['drop', HANDLE, 0.9, 0.35],
      ['call', HANDLE, 2.0, 5.55],
      ['throwUp', DOOR, 0.9, 3.75],
      ['door', DOOR, 2.0, 9.75],
      ['press', HANDLE, -2.9, 9.75],
      ['crawl', HANDLE, 5.1, 7.75],
      ['spring', HANDLE, 3.3, 12.45],
      ['spring', DRY, 1.9, 12.45],
      ['drop', DRY, -3.8, 5.85],
      ['drop', SLIP, 0.9, 8.6],
      ['pull', SLIP, -1.4, 12.1],
      ['slam', SLIP, -3.45, 0.6],
      ['door', DOOR, -3.6, 15.6],
      ['pull', OUT, 3.1, 18.5],
      ['gift', DRY, 1.9, 10.8],
      ['gift', SLIP, 3.0, 10.0],
      ['coax', HANDLE, 1.6, 9.9],
      ['gift', SLIP, 5.6, 15.5],
      ['wire', SLIP, 2.9, 6.5],
      ['wire', BITE, 5.4, 21.4], // before he meets each of them
    ] as [string, number, number, number][]
  ).map(([art, side, x, y], k): ThingDef => ({ id: `hint-${art}${k}`, kind: 'hint', art, ...o.at(side, x, y) })),
  { id: 'hint-doorin', kind: 'hint', art: 'door', ...n.at(5.72, 0, 15.5) },
  // ---- at every hole inside: the pot from outside, and where on it this one comes out
  ...(
    [
      ['cave', 1.42, 1.85, 4.2, SLIP, 0.6, 3.4],
      ['hole', 0, -1.85, 9.6, DOOR, 0, 9.4],
      ['window', 6.2, 1.85, 15.4, DOOR, -1.6, 15.2],
      ['window2', TAU - OUT, -1.6, 18.45, OUT, 0, 18.2, 0.8],
    ] as [string, number, number, number, number, number, number, number?][]
  ).map(([id, u, x, y, side, x1, y1, s]): ThingDef => ({
    id: `where-${id}`,
    kind: 'hint',
    art: 'where',
    ...n.at(u, x, y),
    to: o.at(side, x1, y1),
    ...(s ? { s } : {}),
  })),
  // ---- drawings that run when he runs
  { id: 'hint-shade', kind: 'hint', art: 'drop', ...n.at(4.65, 0, 18.7) },
  { id: 'hint-shade2', kind: 'hint', art: 'drop', ...n.at(-2.75, 0, 8.75), s: 0.8 },
  // early: a child's hands make a small chunk with three eyes. Late: it is left behind. In between, whatever is going on
  { id: 'making', kind: 'frieze', art: 'making', span: 0.5, ...o.at(DOOR, -1.6, 3.9) },
  { id: 'goats', kind: 'frieze', art: 'goat', span: 1.45, ...o.at(HANDLE, 0.4, 2.3) },
  { id: 'runner', kind: 'frieze', art: 'runner', span: 0.95, ...o.at(DRY, 0.0, 4.1), s: 0.9 },
  { id: 'wheels', kind: 'frieze', art: 'wheel', span: 0.5, ...o.at(DOOR, -1.1, 6.6) },
  { id: 'fish', kind: 'frieze', art: 'fish', span: 0.36, ...o.at(SLIP, 0.7, 6.95) },
  { id: 'hands', kind: 'frieze', art: 'hands', span: 0.42, ...o.at(HANDLE, 0.7, 12.8) },
  { id: 'herd', kind: 'frieze', art: 'herd', span: 1.7, ...o.at(DRY, 0.6, 15.75) },
  { id: 'shelves', kind: 'frieze', art: 'shelf', span: 1.0, ...o.at(DOOR, 3.4, 15.75) },
  { id: 'dark', kind: 'frieze', art: 'night', span: 0.8, ...n.at(3.6, 0, 13.6) },
  { id: 'her', kind: 'frieze', art: 'finial', span: 0.6, ...n.at(1.6, 0, 12.6) },
  { id: 'deep', kind: 'frieze', art: 'fish', span: 1.4, ...n.at(4.6, 0, 3.8) },
  { id: 'left', kind: 'frieze', art: 'forgotten', span: 0.8, ...o.at(5.4, 0, 18.75) },
  { id: 'birds', kind: 'frieze', art: 'birds', span: 1.3, ...o.at(0.2, 0, 19.0) },
  { id: 'three', kind: 'frieze', art: 'friends', span: 1.2, ...o.at(2.1, 0, 21.7) },
  // ---- doors and checkpoints
  { id: 'check-pan', kind: 'check', ...o.at(DOOR, 1.5, 0) },
  { id: 'check-slope', kind: 'check', ...o.at(SLIP, 0.6, 15.2) },
  { id: 'check-handle', kind: 'check', ...o.at(HANDLE, -1.6, 15.2) },
  { id: 'check-rim', kind: 'check', ...o.at(1.4, 0, 25) },
  { id: 'check-porch', kind: 'check', ...o.at(DOOR, 0.9, 9.4) },
  { id: 'check-in', kind: 'check', ...n.at(0, 1.0, 9.4) },
  { id: 'check-in2', kind: 'check', ...n.at(3.55, 0, 13.0) },
  { id: 'check-shoulder', kind: 'check', ...o.at(DOOR, 0, 15.2) },
  { id: 'check-shoulder2', kind: 'check', ...o.at(DRY, -0.5, 15.2) },
  { id: 'check-neck', kind: 'check', ...o.at(OUT, 1.2, 18.2) },
  { id: 'check-neck2', kind: 'check', ...o.at(BITE, 1.95, 21.1) },
  // ---- HANDLE: the first plate. The step stays up while his clay stays there: leave some, and climb on without it
  { id: 'plate1', kind: 'plate', ...o.at(HANDLE, 0.8, 0), need: 1, flag: 'lift', w: 2.4 },
  { id: 'lifter', kind: 'mover', ...o.at(HANDLE, 3.4, 0), group: 'lift', flag: 'lift', dy: 1.95 },
  // ---- DRY: the shards on the pan, which Crust puts to use
  ...[1.55, 3.1, 4.55].map((dy, k): ThingDef => ({
    id: `riser${k}`,
    kind: 'mover',
    ...o.at(DRY, 2 + k * 1.4, 0),
    group: `shard${k}`,
    flag: 'crust',
    dy,
    du: [0.02, 0.05, 0.1][k],
  })),
  { id: 'brusher', kind: 'mover', ...o.at(HANDLE, 5, 13.6), group: 'brush', flag: 'cutout', du: -0.42 },
  // ---- SLIP: wire, falls, sponge, scales
  { id: 'wire1', kind: 'wire', ...o.at(SLIP, -0.9, 6.95), span: 0.22, period: 3.4 },
  { id: 'slip1', kind: 'slip', ...o.at(SLIP, 0.6, 6.2), y1: 0, w: 1.1 },
  { id: 'slip2', kind: 'slip', ...o.at(SLIP, 4.6, 10.8), y1: 0, w: 0.9 },
  { id: 'sponge1', kind: 'sponge', ...o.at(SLIP, -2.9, 0) },
  { id: 'sponge2', kind: 'sponge', ...n.at(4.0, 0, 2.4) },
  { id: 'plate2', kind: 'plate', ...o.at(SLIP, -2.4, 8.3), need: 3, flag: 'scale', w: 2.0 },
  { id: 'scaler', kind: 'mover', ...o.at(SLIP, 2.8, 13.5), group: 'scale', flag: 'scale', dy: -4.6 },

  { id: 'slip3', kind: 'slip', ...o.at(4.88, 0, 20.7), y1: 18.2, w: 0.9 },
  { id: 'slip4', kind: 'slip', ...o.at(1.75, 0, 20.7), y1: 18.2, w: 0.9 },
  { id: 'wire2', kind: 'wire', ...o.at(5.18, 0, 21.8), span: 0.27, period: 3.4 },
  { id: 'needle1', kind: 'needle', ...o.at(0.2, 0, 22.2) }, // nothing that hurts within three units of the label above the gap
  // ---- inside. The way out at the top is shuttered; the weight that lifts the shutter hangs by the plate, on the other side, straight below the climb
  { id: 'plate3', kind: 'plate', ...n.at(-2.42, 0, 8), need: 1, flag: 'shade', w: 1.6 },
  { id: 'water', kind: 'water', shell: 'in', u: 0, y: 3.5 },
  { id: 'moonbeam', kind: 'prop', model: 'moonbeam', ...n.at(Math.PI, 0, 2.4) },
  // ---- who is here
  { id: 'crust', kind: 'friend', who: 'crust', ...o.at(DRY, -1.2, 10.6) },
  { id: 'cutout', kind: 'friend', who: 'cutout', ...o.at(HANDLE, -0.7, 9.4) },
  { id: 'slice', kind: 'friend', who: 'slice', ...o.at(SLIP, 3.5, 13.5), group: 'scale' },
  { id: 'finial', kind: 'finial', ...o.at(DOOR, 2.2, 15.2) },
  // ---- thumbprints: each can be noticed from somewhere you will be anyway
  { id: 'print-rib', kind: 'print', ...o.at(DOOR, 2.75, 2.9), art: 'sun' }, // on top of the thing you just crawled under
  { id: 'print-door', kind: 'print', ...o.at(DOOR, -3.6, 11.1), art: 'bag' }, // over the front door, a step to the side
  { id: 'print-under', kind: 'print', shell: 'floor', u: 4.4, y: -16, art: 'maker' }, // under the wheel: through the hole behind the brick
  { id: 'print-fall', kind: 'print', ...n.at(0.85, 0, 4.3), art: 'cat' }, // behind the fall
  { id: 'print-sponge', kind: 'print', ...o.at(SLIP, -3.0, 4.5), art: 'whale' }, // straight above the sponge
  { id: 'print-nook', kind: 'print', ...o.at(DOOR, 3.1, 12.0), art: 'balloon', s: 0.7 }, // you see it from the porch, shut in on all sides
  { id: 'print-low', kind: 'print', ...o.at(HANDLE, 1.9, 7.3), art: 'snail', s: 0.7 }, // for the last pinch alone
  { id: 'print-small', kind: 'print', ...n.at(-0.93, 0, 6.5), art: 'hedgehog', s: 0.7 }, // under the lid: only for a small him
  { id: 'print-moon', kind: 'print', ...n.at(Math.PI, 0, 2.55), art: 'moon' }, // the moon shows it, at the bottom of the water
  { id: 'print-shard', kind: 'print', ...n.at(-1.25, 0, 12.2), art: 'flower' }, // you see it the moment you come in
  { id: 'print-neck', kind: 'print', ...o.at(0.97, 0, 21.9), art: 'snowman', s: 0.9 }, // all the birds fly up to it
  { id: 'print-shard2', kind: 'print', ...o.at(1.2, 0, 19.6), art: 'clock', s: 0.7 }, // on the tallest shard
  { id: 'print-view', kind: 'print', ...o.at(6.0, 0, 21.9), art: 'called', s: 0.9 }, // the furthest one: from here you see how far it was
  // ---- the floor and the shelf
  { id: 'pedal', kind: 'pedal', shell: 'floor', u: 0, y: -16 },
  ...BOARDS.flatMap((y, k): ThingDef[] => [
    { id: `vase${k}`, kind: 'prop', model: 'vase', shell: 'shelf', u: 4.6, y, s: 1 },
    { id: `bowl${k}`, kind: 'prop', model: 'bowl', shell: 'shelf', u: 7.8, y, s: 1 },
    { id: `mirror${k}`, kind: 'prop', model: 'mirror-vase', shell: 'shelf', u: 11.8, y, s: 1.2 },
  ]),
  { id: 'thumb', kind: 'thumb', shell: 'shelf', u: 9.8, y: 44 },
];

export const pot: Level = {
  id: 'pot',
  name: 'The Unfinished Pot',
  start: o.at(DOOR, -0.2, 0.02),
  shells: { out, in: inn, shelf, floor },
  doors: [
    { id: 'cave', a: o.at(SLIP, 0.6, 3.4), b: n.at(1.42, 0, 4.3), r: 0.8 },
    { id: 'tube', a: o.at(HANDLE_FROM[0], 0.35, 6.76), b: o.at(DOOR, 1.7, 12.0), r: 0.8 },
    { id: 'under', a: o.at(DRY, -0.65, 0), b: { shell: 'floor', u: -6, y: -16 }, r: 0.8 },
    { id: 'hole', a: o.at(DOOR, 0, 9.4), b: n.at(0, 0, 9.4), r: 0.8 },
    { id: 'window', a: o.at(DOOR, -1.6, 15.2), b: n.at(6.2, 0, 15.2), r: 0.8 },
    { id: 'window2', a: o.at(OUT, 0, 18.2), b: n.at(TAU - OUT, 0, 18.2), r: 0.8, flag: 'shade', stay: 'check-neck' },
    { id: 'mouth', a: { shell: 'out', u: 0.9, y: 25 }, b: { shell: 'in', u: 1.1, y: 8.6 }, r: 0.8, flag: 'mouth' },
  ],
  things,
  zones: [
    { id: 'inside', shell: 'in', u0: 0, u1: TAU, y0: 0, y1: 26, music: 'inside', mood: 0.8 },
    { id: 'pan', shell: 'out', u0: 0, u1: TAU, y0: -3, y1: 4.6, music: 'climb', mood: 0.2 },
    { id: 'belly', shell: 'out', u0: 0, u1: TAU, y0: 4.6, y1: 14.6, music: 'climb', mood: 0.4 },
    { id: 'neck', shell: 'out', u0: 0, u1: TAU, y0: 14.6, y1: 24.7, music: 'neck', mood: 0.6 },
    { id: 'rim', shell: 'out', u0: 0, u1: TAU, y0: 24.7, y1: 46, music: 'rim', mood: 1 },
    { id: 'under', shell: 'floor', u0: -20, u1: 20, y0: -21, y1: 0, music: 'inside', mood: 0.3 },
    { id: 'scales', shell: 'out', u0: SLIP - 0.78, u1: SLIP - 0.02, y0: 8.1, y1: 9.9, zoom: 10 }, // the plate and what it moves in one picture. After the others: it is only for the camera
    { id: 'shelf', shell: 'shelf', u0: 0, u1: 17, y0: 20, y1: 60, music: 'shelf', mood: 0.1 },
  ],
  script,
};
