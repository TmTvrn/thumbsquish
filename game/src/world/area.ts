/** src/world/area.ts: what a stretch of the level is. (Director's: propose changes, don't edit.) */
import type { Group, Texture } from 'three/webgpu';
import type { Door, Frame, Shell, ThingDef, World, Zone } from '../types';
import type { Stage } from '../view/stage';

type RGB = string | number;
/** The light of a place, and how the camera sees it. Everything can be a function of the world too: `look.live` changes it every frame. */
export interface Look {
  /** From the subject TOWARD the light (x right, y up, z to us). key casts the shadows. power: 1 is dim, 5 is a low sun */
  key: { dir: [number, number, number]; color: RGB; power: number };
  rim: { dir: [number, number, number]; color: RGB; power: number };
  /** Soft light from above and below. `hero`: how much of it he gets, 1 is normal (he has his own shading) */
  sky: { up: RGB; down: RGB; power: number; hero: number };
  /** What shiny things see: a dome from `up` over `mid` to `down`, and bright cards. dir as above, size in radians-ish (0.5 is a window), power 1 is white */
  env: {
    up: RGB;
    mid: RGB;
    down: RGB;
    power: number;
    cards: { dir: [number, number, number]; size: [number, number]; color: RGB; power: number }[];
  };
  fog: { color: RGB; near: number; far: number };
  /** behind everything */ back: RGB;
  /** The picture is sharp from `near[1]` to `far[0]` units from the camera, and fully soft before near[0] and beyond far[1]. size: how soft, as a part of the picture's height (0.012) */
  focus: {
    near: [number, number];
    far: [number, number];
    size: number;
    /** set this if you move them yourself while playing: otherwise they follow the camera's distance */ moves?: boolean;
  };
  /** Glow round bright things: how much (0.3), and what counts as bright (1). */ bloom: {
    power: number;
    from: number;
  };
  exposure: number;
  /** darker corners, 0..1 */ vignette: number;
}
export interface Area {
  id: string;
  shell: Shell;
  things: ThingDef[];
  zones: Zone[];
  doors: Door[];
  start: { u: number; y: number };
  look: Look;
  /** The painting it is built after, for tools/look.mjs: the grey scene's camera (he stands at 0, 0, 0), and what he is doing. */
  painting: {
    file: string;
    pos: [number, number, number];
    to: [number, number, number];
    fov: number;
    act: 'run' | string;
    /** where he stands in it, if not at 0, 0; and what else is so just then */ at?: [number, number];
    pose?(w: World): void;
  };
  /** The camera while playing: how high it looks above his feet, how far back it stands, and where it must stop: [left, right, low, high] for the point it looks at. */
  camera: { back: number; up: number; high: number; fov: number; stop: [number, number, number, number] };
  build(k: Kit): Promise<Live> | Live;
}
export interface Kit {
  stage: Stage;
  w: World;
  /** put everything in here */ root: Group;
  /** what shiny things see here */ env: Texture;
}
/** Called every frame while he is here. f.beat counts 12 a second: poses change on it ("on twos"), the camera and whatever he stands on move smoothly. */
export interface Live {
  update?(w: World, f: Frame): void;
  /** change the light as things happen */ live?(w: World, look: Look): void;
}
/** A stretch of the world as the rules see it: x is u, in units, and he walks at z = 0. */
export const land = (id: string, o: Partial<Shell>): Shell => ({
  id,
  side: 1,
  clay: 'firm',
  floor: -9,
  profile: [
    [-40, 1],
    [40, 1],
  ],
  flat: { x: 0, z: -1 },
  ledges: [],
  blocks: [],
  bands: [],
  ...o,
});
