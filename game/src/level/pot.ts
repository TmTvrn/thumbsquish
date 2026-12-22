/**
 * src/level/pot.ts: the unfinished pot. Where everything is. What happens there is in story.ts, friends.ts and finial.ts.
 *
 * Four sides, each with one way of its own up to the shoulder:
 *   DOOR    a step thrown up the wall, or through the hole and round the inside      (the easy way in, the front of the pot)
 *   HANDLE  run up the handle; Cutout brings the brush that makes the last step       (press: be as flat as he is)
 *   DRY     shelves that give way, so be small; a spring from the last one            (tear: leave some of yourself behind)
 *   SLIP    the scales, where weight decides; a ridge pulled up the wet wall          (plates: leave weight behind)
 * Names of ledges: first letter is the side (d h b s), i inside, n neck.
 */
import { TAU, type Level, type Shell, type ThingDef } from '../types';
import { BOARDS, DOOR, DRY, FINIAL_RIM, HANDLE, HANDLE_FROM, HANDLE_TO, SLIP, kit } from './kit';
import { script } from './story';

const outWall = { id: 'out', side: 1 as const, profile: [[-1, 4.4], [0, 4.0], [1.3, 3.65], [5, 4.6], [10.5, 5.5], [14, 5.5], [18, 4.8], [22, 4.0], [25, 4.0], [31, 3.0], [37, 2.6], [41, 2.9], [44, 3.7]] as [number, number][] };
const inWall = { id: 'in', side: -1 as const, profile: [[1, 3.2], [5, 4.2], [10.5, 5.1], [14, 5.1], [18, 4.4], [25, 3.6]] as [number, number][] };
const o = kit(outWall), n = kit(inWall);

/** Where the upper collar is open, and where the way up the inside comes out above the lower one. */
const BITE = 5.65, OUT = 2.4;

const out: Shell = {
  ...outWall, clay: 'firm', floor: -3, top: [25, 44],
  ledges: [
    o.ring('pan', 0, 'wet', { look: 'pan', depth: 2.7 }),
    // ---- DOOR: two easy steps, then the first wall that is too high to jump
    o.ledge('d1', DOOR, -3.0, -1.0, 1.6), o.ledge('d2', DOOR, -0.4, 1.9, 3.2, 3.35), o.ledge('d3', DOOR, -2.0, 1.0, 6.1), o.ledge('d4', DOOR, 1.9, 3.6, 7.8), o.ledge('d5', DOOR, -1.9, 1.5, 9.4, 9.4, 'firm', { depth: 1.35 }), o.ledge('d6', DOOR, -4.2, -2.6, 11.1),
    // ---- HANDLE
    o.arc('lift', HANDLE + 0.56, HANDLE + 0.9, 0.14, 0.14, 'fired', { group: 'lift', look: 'shard' }), o.arc('hoist', HANDLE - 0.86, HANDLE - 0.5, 0.22, 0.22, 'fired', { group: 'hoist', look: 'ruler' }),
    o.arc('handle', HANDLE_FROM[0], HANDLE_TO[0], HANDLE_FROM[1], HANDLE_TO[1], 'firm', { depth: 1.7, look: 'handle' }),
    o.ledge('h1', HANDLE, 0.4, 3.6, 5.2), o.ledge('h2', HANDLE, -3.7, -0.2, 9.4), o.ledge('h3', HANDLE, -0.4, 3.0, 12.4), o.ledge('h0', HANDLE, -1.7, -0.3, 6.5),
    o.ledge('brush', HANDLE, 5.6, 7.8, 13.6, 13.6, 'fired', { group: 'brush', look: 'brush' }),
    // ---- DRY: a safe place to leave clay, then nothing that holds a big lump
    o.ledge('b0', DRY, -4.6, -3.1, 5.5), o.ledge('b1', DRY, -2.4, 2.2, 6.1, 6.1, 'dry', { depth: 1.25 }), o.ledge('b2', DRY, 2.9, 4.0, 7.6, 7.6, 'dry'), o.ledge('b4', DRY, -1.9, 2.3, 9.0, 9.0, 'dry', { depth: 1.25 }), o.ledge('b3', DRY, -1.6, 0.1, 10.6, 10.6, 'fired', { look: 'shard' }),
    o.ledge('b5', DRY, 0.9, 3.0, 12.4), o.ledge('bs', DRY, -2.7, 2.4, 3.6),
    ...[0, 1, 2].map((k) => o.arc(`shard${k}`, DRY + 0.11 + k * 0.21, DRY + 0.29 + k * 0.205, 0.12 + 0.04 * k, 0.12 + 0.04 * k, 'fired', { group: `shard${k}`, look: 'shard', depth: 1 })),
    // ---- SLIP: the Potter's tools
    o.ledge('s1', SLIP, -3.2, -1.3, 1.7), o.ledge('s2', SLIP, -0.6, 1.8, 3.4), o.ledge('s3', SLIP, 2.4, 3.9, 5.0, 5.0, 'firm', { look: 'rib' }), o.ledge('s4', SLIP, -2.9, 1.5, 6.5, 6.5, 'firm', { look: 'ruler' }),
    o.ledge('s5', SLIP, -3.6, -0.6, 8.3), o.ledge('scale', SLIP, 1.9, 3.8, 13.9, 13.9, 'fired', { group: 'scale', look: 'string' }), o.ledge('s6', SLIP, -5.4, -4.2, 9.9), o.ledge('s7', SLIP, -3.8, -0.6, 11.7), o.ledge('s8', SLIP, -4.2, -2.9, 4.5),
    // ---- shoulder, neck, rim
    // two bites out of the ring, so there is always a way back down: over the handle, and over the scales
    o.arc('shoulder', HANDLE + 0.16, SLIP - 1.16 + TAU, 15.2, 15.2, 'firm', { depth: 0.95 }), o.arc('shoulder2', SLIP - 0.86, HANDLE - 0.14, 15.2, 15.2, 'firm', { depth: 0.95 }),
    o.arc('np', 0.55, 0.9, 23.3, 23.3, 'fired', { depth: 0.9 }),
    o.ring('rim', 25, 'wet', { group: 'rim', depth: 0.8 }),
    ...[0.55, 0.95, 1.35].map((x, k) => o.arc(`glaze${k}`, FINIAL_RIM - x / 4.62, FINIAL_RIM + x / 4.62, 25.03, 25.03, 'glazed', { group: `glaze${k}`, depth: 0.82 })),
  ],
  blocks: [
    o.block('rib', DOOR, 2.3, 3.2, 0.5, 2.9, 'fired', 'rib'), // go under it, or over it
    o.block('brick', DRY, -1.9, 0.0, 0.44, 1.35, 'fired', 'brick'),
    // the neck. The first collar is whole: the only way past it is inside, where she is. The second has one bite out of it, half a turn from where he comes out
    ...[0, 1].map((k) => ({ id: `collarA${k}`, u0: k * Math.PI, u1: (k + 1) * Math.PI, y0: 17.8, y1: 18.2, depth: 1.05, clay: 'fired' as const, look: 'collar' })), { id: 'collarB', u0: BITE + 0.25 - TAU, u1: BITE - 0.25, y0: 21.3, y1: 21.7, depth: 1.05, clay: 'fired', look: 'collar' },
    o.block('t1', 4.2, -0.4, 0.4, 18.2, 19.2, 'fired', 'shard', 0.9), o.block('t2', 1.2, -0.35, 0.35, 18.2, 20.1, 'fired', 'shard', 0.9), o.block('t3', 4.4, -0.4, 0.4, 21.7, 22.8, 'fired', 'shard', 0.9),
  ],
  bands: [
    { id: 'soft', u0: SLIP - 0.72, u1: SLIP + 0.42, y0: 11.7, y1: 14.9 }, // the first ridge he ever pulls
    { id: 'neck1', u0: 0, u1: TAU, y0: 15.2, y1: 17.7 }, { id: 'neck2', u0: 0, u1: TAU, y0: 18.2, y1: 21.2 }, { id: 'neck3', u0: 0, u1: TAU, y0: 21.7, y1: 24.4 },
  ],
};

const inn: Shell = {
  ...inWall, clay: 'wet', floor: 0.5,
  ledges: [
    n.arc('i0', 0, TAU, 2.4, 2.4, 'wet', { depth: 1.7 }),
    n.arc('i1', 0.75, 1.45, 4.2), n.arc('i2', 1.85, 2.6, 5.9), n.arc('i3', 0.85, 1.5, 7.6),
    n.arc('i5', -0.42, 0.42, 9.4, 9.4, 'firm', { depth: 1.4 }), n.arc('i6', 0.82, 1.55, 10.6), n.arc('i7', 2.0, 2.75, 11.8), n.arc('i8', 3.15, 3.95, 13.0, 13.0, 'firm', { depth: 1.3 }), n.arc('i9', 4.35, 5.1, 14.2), n.arc('i10', 5.55, 6.6, 15.2, 15.2, 'firm', { depth: 1.35 }),
    n.arc('k1', 0.75, 1.3, 16.5), n.arc('k2', 1.8, 2.3, 17.8), n.arc('k3', 2.85, 3.25, 19.0, 19.0, 'fired', { look: 'shard' }), n.arc('k4', TAU - OUT - 0.3, TAU - OUT + 0.45, 18.2, 18.2, 'firm', { depth: 1.35 }), // on up inside the neck
    n.arc('i11', -1.55, -0.95, 12.2, 12.2, 'fired', { look: 'shard' }), // seen from the way in, too high to jump to
    n.arc('i12', -2.75, -2.1, 8.0), n.arc('i13', -1.7, -1.0, 9.0), n.arc('i14', -1.05, -0.38, 6.5),
  ],
  blocks: [n.block('lid', -0.88, -0.75, 0.75, 6.78, 7.6, 'fired', 'brick', 1.1)], bands: [], // 0.28: only for three pinches or fewer
};

const shelf: Shell = {
  id: 'shelf', side: 1, clay: 'glazed', floor: 20, profile: [[20, 1], [60, 1]], flat: { x: 4.4, z: -1.2 },
  ledges: BOARDS.map((y, k) => ({ id: `board${k + 1}`, path: [[0, y], [17, y]] as [number, number][], depth: 2.4, clay: 'fired' as const, look: 'shelf' })),
  blocks: BOARDS.map((y, k) => ({ id: `end${k + 1}`, u0: 16.6, u1: 17.2, y0: y, y1: y + 5, depth: 2.4, clay: 'fired' as const, look: 'shelf' })), bands: [],
};
const floor: Shell = { id: 'floor', side: 1, clay: 'fired', floor: -20, profile: [[-18, 1], [-8, 1]], flat: { x: -3, z: 3 }, ledges: [{ id: 'boards', path: [[-9, -16], [9, -16]], depth: 5, clay: 'fired', look: 'shelf' }], blocks: [], bands: [] };

const things: ThingDef[] = [
  // ---- moves, scratched into the wall where they are first of use
  { id: 'hint-jump', kind: 'hint', art: 'jump', ...o.at(DOOR, -2.0, 0.9) },
  { id: 'hint-press', kind: 'hint', art: 'press', ...o.at(DOOR, 1.6, 0.9) },
  { id: 'hint-tear', kind: 'hint', art: 'tear', ...o.at(HANDLE, -0.9, 1.2) },
  { id: 'hint-call', kind: 'hint', art: 'call', ...o.at(HANDLE, 1.9, 6.3) },
  { id: 'hint-step', kind: 'hint', art: 'step', ...o.at(DOOR, 0.9, 4.5) },
  { id: 'hint-spring', kind: 'hint', art: 'spring', ...o.at(DRY, 1.9, 13.6) },
  { id: 'hint-up', kind: 'hint', art: 'up', ...o.at(DOOR, -1.2, 10.4) },
  { id: 'hint-up2', kind: 'hint', art: 'up', ...o.at(DOOR, -2.9, 16.3) },
  { id: 'hint-flat', kind: 'hint', art: 'flat', ...o.at(HANDLE, -2.4, 10.5) },
  { id: 'hint-small', kind: 'hint', art: 'small', ...o.at(DRY, -3.8, 6.6) },
  { id: 'hint-weight', kind: 'hint', art: 'weight', ...o.at(SLIP, -3.0, 9.4) },
  { id: 'hint-pull', kind: 'hint', art: 'pull', ...o.at(SLIP, -1.6, 12.9) },
  { id: 'hint-pull2', kind: 'hint', art: 'pull', ...o.at(DOOR, 1.6, 16.3) },
  // ---- drawings that run when he runs
  { id: 'goats', kind: 'frieze', art: 'goat', frames: 5, span: 1.5, ...o.at(SLIP, 5.2, 2.3) },
  { id: 'snail', kind: 'frieze', art: 'snail', frames: 6, span: 0.9, ...o.at(DRY, -3.9, 1.0) },
  { id: 'potter', kind: 'frieze', art: 'potter', frames: 6, span: 1.2, ...o.at(HANDLE, -0.6, 4.2) },
  { id: 'fish', kind: 'frieze', art: 'fish', frames: 5, span: 1.0, ...o.at(SLIP, -0.6, 7.4) },
  { id: 'birds', kind: 'frieze', art: 'bird', frames: 6, span: 1.5, ...o.at(0.1, 0, 19.8) },
  { id: 'goats2', kind: 'frieze', art: 'goat', frames: 5, span: 1.6, ...o.at(DOOR, 3.4, 16.6) },
  // ---- doors and checkpoints
  { id: 'check-pan', kind: 'check', ...o.at(DOOR, -0.2, 0) }, { id: 'check-porch', kind: 'check', ...o.at(DOOR, 0.9, 9.4) }, { id: 'check-in', kind: 'check', ...n.at(0, 1.0, 9.4) }, { id: 'check-in2', kind: 'check', ...n.at(3.55, 0, 13.0) },
  { id: 'check-shoulder', kind: 'check', ...o.at(DOOR, 0, 15.2) }, { id: 'check-shoulder2', kind: 'check', ...o.at(DRY, 0, 15.2) }, { id: 'check-neck', kind: 'check', ...o.at(OUT, 0.8, 18.2) }, { id: 'check-neck2', kind: 'check', ...o.at(BITE, 1.9, 21.7) },
  // ---- HANDLE: the plate that lifts the way up
  { id: 'plate1', kind: 'plate', ...o.at(HANDLE, 0.8, 0), need: 1, flag: 'lift', w: 1.8 }, { id: 'lifter', kind: 'mover', ...o.at(HANDLE, 3.4, 0), group: 'lift', flag: 'lift', dy: 5.1 },
  // ---- DRY: the shards on the pan, which Crust puts to use
  ...[1.55, 3.1, 4.55].map((dy, k): ThingDef => ({ id: `riser${k}`, kind: 'mover', ...o.at(DRY, 2 + k * 1.4, 0), group: `shard${k}`, flag: 'crust', dy, du: [0.02, 0.05, 0.1][k] })),
  { id: 'brusher', kind: 'mover', ...o.at(HANDLE, 5, 13.6), group: 'brush', flag: 'cutout', du: -0.42 },
  // ---- SLIP: wire, falls, sponge, scales
  { id: 'wire1', kind: 'wire', ...o.at(SLIP, -0.7, 6.95), span: 0.3, period: 3.4 },
  { id: 'slip1', kind: 'slip', ...o.at(SLIP, 0.6, 6.2), y1: 0, w: 1.1 }, { id: 'slip2', kind: 'slip', ...o.at(SLIP, 4.6, 10.8), y1: 0, w: 0.9 },
  { id: 'sponge1', kind: 'sponge', ...o.at(SLIP, -3.4, 0) }, { id: 'sponge2', kind: 'sponge', ...n.at(4.0, 0, 2.4) },
  { id: 'plate2', kind: 'plate', ...o.at(SLIP, -2.4, 8.3), need: 3, flag: 'scale', w: 2.0 }, { id: 'scaler', kind: 'mover', ...o.at(SLIP, 2.8, 13.9), group: 'scale', flag: 'scale', dy: -5.0 },
  
  { id: 'slip3', kind: 'slip', ...o.at(3.75, 0, 21.3), y1: 18.2, w: 0.9 }, { id: 'slip4', kind: 'slip', ...o.at(1.75, 0, 21.3), y1: 18.2, w: 0.9 }, { id: 'wire2', kind: 'wire', ...o.at(0.1, 0, 22.15), span: 0.32, period: 3.4 }, { id: 'needle1', kind: 'needle', ...o.at(4.4, 0, 22.8) },
  // ---- inside
  { id: 'water', kind: 'water', shell: 'in', u: 0, y: 3.1 }, { id: 'moonbeam', kind: 'prop', model: 'moonbeam', ...n.at(Math.PI, 0, 2.4) },
  // ---- who is here
  { id: 'crust', kind: 'friend', who: 'crust', ...o.at(DRY, -0.9, 10.6) }, { id: 'cutout', kind: 'friend', who: 'cutout', ...o.at(HANDLE, -0.7, 9.4) }, { id: 'slice', kind: 'friend', who: 'slice', ...o.at(SLIP, 3.0, 13.9), group: 'scale' },
  { id: 'finial', kind: 'finial', ...o.at(DOOR, 2.2, 15.2) },
  // ---- thumbprints: each can be noticed from somewhere you will be anyway
  { id: 'print-rib', kind: 'print', ...o.at(DOOR, 2.75, 2.9) }, // on top of the thing you just crawled under
  { id: 'print-brick', kind: 'print', ...o.at(DRY, -0.95, 0) }, // the drawn snail crawls in under the brick
  { id: 'print-fall', kind: 'print', ...o.at(SLIP, 0.6, 3.4) }, // the fall parts round something
  { id: 'print-sponge', kind: 'print', ...o.at(SLIP, -3.6, 4.5) }, // straight above the sponge
  { id: 'print-small', kind: 'print', ...n.at(-0.88, 0, 6.5) }, // under the lid: only for a small him
  { id: 'print-moon', kind: 'print', ...n.at(Math.PI, 0, 2.4) }, // the moon shows it, at the bottom of the water
  { id: 'print-shard', kind: 'print', ...n.at(-1.25, 0, 12.2) }, // you see it the moment you come in
  { id: 'print-neck', kind: 'print', ...o.at(0.72, 0, 23.3) }, // all the birds fly up to it
  // ---- the floor and the shelf
  { id: 'pedal', kind: 'pedal', shell: 'floor', u: 0, y: -16 },
  ...BOARDS.flatMap((y, k): ThingDef[] => [{ id: `vase${k}`, kind: 'prop', model: 'vase', shell: 'shelf', u: 4.6, y, s: 1 }, { id: `bowl${k}`, kind: 'prop', model: 'bowl', shell: 'shelf', u: 7.8, y, s: 1 }, { id: `mirror${k}`, kind: 'prop', model: 'mirror-vase', shell: 'shelf', u: 11.8, y, s: 1.2 }]),
  { id: 'thumb', kind: 'thumb', shell: 'shelf', u: 9.8, y: 47 },
];

export const pot: Level = {
  id: 'pot', name: 'The Unfinished Pot', start: o.at(DOOR, -0.2, 0.02), shells: { out, in: inn, shelf, floor },
  doors: [{ id: 'hole', a: o.at(DOOR, 0, 9.4), b: n.at(0, 0, 9.4), r: 0.8 }, { id: 'window', a: o.at(DOOR, -1.6, 15.2), b: n.at(6.2, 0, 15.2), r: 0.8 }, { id: 'window2', a: o.at(OUT, 0, 18.2), b: n.at(TAU - OUT, 0, 18.2), r: 0.8 }, { id: 'mouth', a: { shell: 'out', u: 0.9, y: 25 }, b: { shell: 'in', u: 1.1, y: 8.6 }, r: 0.8, flag: 'mouth' }],
  things,
  zones: [
    { id: 'inside', shell: 'in', u0: 0, u1: TAU, y0: 0, y1: 26, music: 'inside', mood: 0.8 },
    { id: 'pan', shell: 'out', u0: 0, u1: TAU, y0: -3, y1: 4.6, music: 'climb', mood: 0.2 }, { id: 'belly', shell: 'out', u0: 0, u1: TAU, y0: 4.6, y1: 14.6, music: 'climb', mood: 0.4 },
    { id: 'neck', shell: 'out', u0: 0, u1: TAU, y0: 14.6, y1: 24.7, music: 'neck', mood: 0.6 }, { id: 'rim', shell: 'out', u0: 0, u1: TAU, y0: 24.7, y1: 46, music: 'rim', mood: 1 },
    { id: 'shelf', shell: 'shelf', u0: 0, u1: 17, y0: 20, y1: 60, music: 'shelf', mood: 0.1 },
  ],
  script,
};
