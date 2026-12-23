/** What a place is: a stretch of the level (../level/stretch.ts), its light, its camera, and how to build what is seen of it. */
import type { Color, Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import type { Stretch } from '../level/stretch';
import type { JourneyStage } from '../stage';

export type Tint = string | number | Color;
/** The light of a place, and how the camera sees it. Everything can be a function of the world too: PlaceView.relight() changes it every frame. */
export interface Look {
  /** From the subject TOWARD the light (x right, y up, z to us). key casts the shadows. power: 1 is dim, 5 is a low sun */
  key: { dir: [number, number, number]; color: Tint; power: number };
  rim: { dir: [number, number, number]; color: Tint; power: number };
  /** Soft light from above and below. `hero`: how much of it he gets, 1 is normal (he has his own shading) */
  sky: { up: Tint; down: Tint; power: number; hero: number };
  /** What shiny things see: a dome from `up` over `mid` to `down`, and bright cards. dir as above, size in radians-ish (0.5 is a window), power 1 is white */
  env: {
    up: Tint;
    mid: Tint;
    down: Tint;
    power: number;
    cards: { dir: [number, number, number]; size: [number, number]; color: Tint; power: number }[];
  };
  fog: { color: Tint; near: number; far: number };
  /** behind everything */ back: Tint;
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
export interface Place extends Stretch {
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
  build(k: Workshop): Promise<PlaceView> | PlaceView;
}
export interface Workshop {
  stage: JourneyStage;
  w: World;
  /** put everything in here */ root: Group;
  /** To be awaited between two pieces of work of more than a few ms: he may be playing while this is built. */ rest(): Promise<void>;
}
/** Called every frame while he is here. f.beat counts 12 a second: poses change on it ("on twos"), the camera and whatever he stands on move smoothly. */
export interface PlaceView {
  update?(w: World, f: Frame): void;
  /** change the light as things happen */ relight?(w: World, look: Look): void;
}
