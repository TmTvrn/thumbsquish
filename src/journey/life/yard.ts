/** A small place to look at whatever lives here, in the canyon's light or the shore's. Only tools/life.mjs opens it. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import type { Place } from '../places/place';
import { land, ledge } from '../level/stretch';
import { canyon as day } from '../places/canyon';
import { shore } from '../places/shore';
import { boulder, slab, spots, noise } from '../sculpt';
import { matter } from '../materials/matter';
import { buildCrust, createCrustState } from '../friends/crust';
import { buildHelper, createHelperState } from '../friends/helper';
import { bigOne, drifters, groundLitter, moss, reactivePlants, smallLumps, sprouts } from '.';
const Y = (globalThis as any).__yard ?? {},
  night = Y.light === 'shore',
  from = night ? shore : day,
  [x, y, z, X, Yy, Z, fov] = Y.view ?? [...from.painting.pos, ...from.painting.to, 27];
export const canyon: Place = {
  id: 'canyon',
  shell: land('canyon', {
    floor: -5,
    ledges: [
      ledge('ground', [
        [-14, 0],
        [14, 0],
      ]),
    ],
  }),
  things: [],
  start: { u: -4, y: 0.1 },
  look: Y.view ? { ...from.look, focus: { near: [0, 0.1], far: [60, 400], size: 0.004 } } : from.look,
  painting: { file: night ? 'L4' : 'L1', pos: [x, y, z], to: [X, Yy, Z], fov, act: 'run' },
  camera: day.camera,
  async build(k) {
    const floor = slab({
        edge: [
          [-14, 0],
          [14, 0],
          [14, -6],
          [-14, -6],
        ],
        sharp: true,
        front: 1.7,
        back: -4,
        dents: 0.02,
        heave: 0,
      }),
      rock = boulder([2.4, 1.9, 1.5], { seed: 3, detail: 64 }).translate(3.2, 1, -2.2),
      all = [],
      add = (b) => {
        k.root.add(b.root);
        all.push(b);
        return b;
      };
    for (const [g, m] of [
      [floor, matter(night ? { layer: 'shorestone', wet: 0.8 } : { layer: 'ochre' })],
      [rock, matter(night ? { layer: 'shorestone', wet: 0.8 } : { layer: 'brick' })],
    ]) {
      const q = new Mesh(g, m);
      q.castShadow = q.receiveShadow = true;
      k.root.add(q);
    }
    add(
      moss([
        ...spots(
          floor,
          350,
          (s) => s.n.y > 0.8 && s.p.z < -0.9 && s.p.x < 1 && s.p.x > -8 && noise(s.p.x * 0.8, s.p.z * 1.2, 3) > 0.05,
          2,
        ),
        ...spots(
          rock,
          260,
          (s) =>
            s.n.z > -0.3 &&
            Math.abs(s.p.y - 1.4 - 0.7 * (s.p.x - 3) - 0.3 * noise(s.p.x * 2, 4)) < 0.24 + 0.2 * noise(s.p.x * 1.5, 9),
          3,
        ),
      ]),
    );
    const skin = night ? 'jelly' : 'berry';
    add(
      sprouts(
        [
          { x: -5.6, y: 0, z: -1.6, h: 1.9, seed: 2 },
          { x: -2.6, y: 0, z: -1.9, h: 1.2, seed: 3 },
          { x: 0.4, y: 0, z: -1.4, h: 0.7, seed: 5 },
          { x: 3.4, y: 2.8, z: -2, h: 0.7, seed: 7 },
          { x: 7.5, y: 0, z: -1.5, h: 1.5, seed: 4 },
        ],
        skin,
      ),
    );
    add(
      drifters(
        [
          { x: 6.7, y: 5.4, z: -0.5, s: 1 },
          { x: 7.3, y: 5.9, z: -0.5, s: 1 },
          { x: 0.5, y: 2.4, z: -0.5, s: 1 },
        ],
        night ? 'glow' : 'seed',
      ),
    );
    add(
      smallLumps([
        { x: -1.8, y: 0, z: -0.45, kind: 'stack', seed: 1 },
        { x: 0.4, y: 0, z: -0.65, kind: 'flyer', toX: 3.4, toY: 0.9, seed: 2 },
        { x: 2.2, y: 0, z: -0.35, kind: 'jumper', seed: 3 },
        { x: 4.5, y: 0, z: -0.5, kind: 'glow', seed: 4 },
      ]),
    );
    // further on, what grows there and answers him
    add(
      reactivePlants([
        { x: 8.4, y: 0, z: -0.5, kind: 'puff', seed: 1 },
        { x: 10.8, y: 0, z: -0.6, kind: 'ring', seed: 2 },
        { x: 13.1, y: 0, z: -0.35, kind: 'cling', seed: 3 },
        { x: 15.0, y: 0, z: -0.45, kind: 'spit', aim: [13.6, 8.8], seed: 4 },
      ]),
    );
    // friends in grey: the helper who splats flat to teach, and Crust waiting for a chunk
    add(buildHelper(createHelperState('canyon', -3.0, 0, 'throw', 1.45, -1.25)));
    add(buildCrust(createCrustState('canyon', -0.6, 0, 1), { z: -0.9, yaw: 2.1 }));
    // wind-swept ground litter along the edges & boulder base (center running path kept clear)
    add(
      groundLitter([
        { x: -3.4, y: 0, z: 0.62, kind: 'crumb', count: 14, spread: 0.9, seed: 1 },
        { x: -1.1, y: 0, z: 0.58, kind: 'pebble', count: 12, spread: 0.85, seed: 2 },
        { x: 1.4, y: 0, z: -0.78, kind: 'skin', count: 8, spread: 0.8, seed: 3 },
        { x: 2.9, y: 0, z: -0.95, kind: 'pod', count: 10, spread: 0.95, seed: 4 },
        { x: 4.8, y: 0, z: 0.65, kind: 'crumb', count: 12, spread: 0.9, seed: 5 },
      ]),
    );
    const b = add(bigOne({ skin: night ? 'jelly' : 'clay' })),
      g = new Group();
    b.root.position.set(-8.4, 0.2, -21);
    b.root.scale.setScalar(0.86);
    (globalThis as any).__big = b;
    return {
      update(w, f) {
        if (b.walk && b.speed && !b.still) b.root.position.x += b.speed * b.walk * 0.86 * f.dt;
        for (const q of all) q.update(w, f);
      },
    };
  },
};
