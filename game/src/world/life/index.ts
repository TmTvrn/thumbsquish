/**
 * src/world/life/index.ts: whatever is alive out there and is not him. (LIFE's. The canyon, the cave and the shore use it: keep these signatures.)
 * Everything moves "on twos": a new pose when f.beat changes, a smooth place in between.
 */
// @ts-nocheck
import { Object3D, Group } from 'three/webgpu';
import type { Frame, World } from '../../types';
import type { SpotOn } from '../sculpt';
import { kit, giant } from '../../../tools/greybox';

export interface Being { root: Object3D; update(w: World, f: Frame): void }
/** One of the big ones. Its feet stand at y = 0, it faces +x and is about 9.6 units tall and 10 long at size 1 (put it far away). clay: the canyon's. jelly: see-through, lit from inside, for the shore at night. */
export function bigOne(o: { skin: 'clay' | 'jelly'; seed?: number }): Being & { /** where it is looking, in its own space; null: it wanders */ look: [number, number, number] | null; /** 0 stands, 1 walks */ walk: number } { const root = new Group(); giant(kit(root), 0, 0, 0, 1, 0.3); return { root, look: null, walk: 0, update() {} }; }
/** Knobbly plants: a few bent stalks, each with a ball on top. h: how tall in units. They sway, and duck when he runs or lands close by. berry: coral red and waxy. jelly: amber, glowing. */
export function sprouts(at: { x: number; y: number; z: number; h: number; seed: number }[], skin: 'berry' | 'jelly'): Being { const root = new Group(), k = kit(root); for (const p of at) k.plant(p.x, p.y, p.z, p.h, 0.3, p.seed); return { root, update() {} }; }
/** Little things that hang in the air. seed: a round clay body with ears of clay and a tuft of white hairs, drifting. glow: an amber bead with two clear wings. They bob, turn, and shy away from him. */
export function drifters(at: { x: number; y: number; z: number; s: number }[], skin: 'seed' | 'glow'): Being { const root = new Group(), k = kit(root); for (const p of at) k.lump(0.3, p.x, p.y, p.z, 0.16 * p.s, 2); return { root, update() {} }; }
/** Soft dusty-teal moss in small cushions, thick where the places are close together. places: from sculpt.spots(). */
export function moss(places: SpotOn[], o: { size?: [number, number]; seed?: number } = {}): Being { return { root: new Group(), update() {} }; }
