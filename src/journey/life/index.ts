/**
 * Whatever is alive out there and is not him.
 * Everything moves "on twos": a new pose when f.beat changes, a smooth place in between. Call update(w, f) every frame.
 *   bigOne({ skin })        one of the big ones: big.ts        sprouts(places, skin)   knobbly plants: sprouts.ts
 *   drifters(places, skin)  little things in the air: drifters.ts       moss(spots)    dusty-teal cushions: moss.ts
 * To look at them alone: node tools/life.mjs
 */
import type { Object3D } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
export interface Being {
  root: Object3D;
  update(w: World, f: Frame): void;
}
/** Its feet stand at y = 0, it faces +x and is about 9.6 units tall and 10 long at size 1 (put it far away). clay: the canyon's. jelly: see-through, lit from inside, for the shore at night. */
export { bigOne, type BigOne } from './big';
/** They sway, and duck when he runs or lands close by. berry: coral red and waxy. jelly: amber, glowing. */
export { sprouts, type Sprout } from './sprouts';
/** seed: a round clay body with ears of clay and a tuft of white hairs. glow: an amber bead with clear wings. They bob, turn, and shy away from him. */
export { drifters } from './drifters';
/** Thick where the places are close together. places: from sculpt.spots(). */
export { moss, type MossLook } from './moss';
/** The four small creatures: a pile of pucks, a peg, a lump with a light in its mouth, a ring that flies. Who lives where: crowd.ts. */
export { smallLumps, type SmallKind, type SmallSpot } from './small';
/** Four reactive grey plants (B-9): puff, ring, cling, spit. */
export { reactivePlants, type PlantKind, type PlantSpot } from './plants';
/** Wind-swept ground litter (B-22): crumbs, not-quite-pebbles, shed skins, hollow pods — one draw per kind. */
export { groundLitter, type LitterHeap, type LitterKind } from './litter';
