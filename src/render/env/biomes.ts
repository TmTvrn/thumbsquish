/**
 * src/render/env/biomes.ts — the look of each biome (colours, light, decor
 * layout). Owner: environment agent.
 *
 * Readability rule: floors stay low contrast and out of the entities'
 * luminance band (see LOOKS) so translucent bubbles, fish and Clawd always
 * read on top; light effects are additive and faint over the field.
 */

import type { BiomeId } from '../../sim/types';

export interface BiomeLook {
  /** Full-bleed water gradient (letterbox, procedural vista). */
  waterTop: number;
  waterBottom: number;
  /** Seabed base colours (top → bottom of the field). */
  floorTop: number;
  floorBottom: number;
  /** How strongly the seabed texture's luminance shows (0..1). */
  floorDetail: number;
  /** How much of the texture's own hue variation survives (0..1). */
  floorChroma: number;
  /** How much of the texture's own colour (at floor brightness) shows through (0..1). */
  floorTexMix: number;
  /**
   * Optional duotone: ripple crests (bright texture detail) take this colour,
   * troughs keep the floor gradient. Gives a sunlit sandbed its warm hue
   * without raising overall contrast.
   */
  floorCrest?: number;
  /** Strength of the duotone (0..1). */
  floorCrestMix?: number;
  /** Floor brightness multiplier at the very rim (sunken edge), 1 = none. */
  floorEdge: number;
  /** Radial floor vignette (0..1): deeper water, darker corners. */
  floorVignette: number;
  /** Tile size of the seabed texture in arena px. */
  floorTile: number;
  /** Procedural floor style when no texture: 0 sand ripples, 1 rubble, 2 silt+planks, 3 rock+specks. */
  floorStyle: number;
  /** Opacity of the painted floor art (floorart.ts) over the base floor. */
  floorArt: number;
  /**
   * Luminance window the finished floor (base + art) is soft-clipped into:
   * [lo, loKnee, hiKnee, hi]. Below loKnee values roll off toward lo, above
   * hiKnee toward hi (hue kept). This is what keeps colourful floor art out
   * of the actors' band (0.48–0.61) and lower contrast than them.
   */
  floorClamp: [number, number, number, number];
  caustic: number;
  causticStrength: number;
  /**
   * Bioluminescent pools drifting over the floor (additive, under every
   * entity): two colours and a strength. 0 in sunlit water.
   */
  glowA: number;
  glowB: number;
  glowStrength: number;
  /**
   * Pools toward the arena edges: glowB turns to this colour, and in the
   * middle (where the actors play) pools are scaled by glowCentre.
   */
  glowEdge: number;
  glowCentre: number;
  /** Emissive floor art (lichen, vent mouths, portholes) breathing in the caustics pass (0..1). */
  lichen: number;
  /** Light shafts through the hull, landing on the floor (additive, under entities). */
  shaft: number;
  shaftColor: number;
  rays: number;
  rayStrength: number;
  /**
   * God rays are drawn in `post` (above the actors). Over the arena they are
   * scaled by this so the light never washes out or desaturates an actor.
   */
  rayInside: number;
  /** Background motes: two colours (alternating), alpha and how many are lit. */
  mote: number;
  mote2: number;
  moteAlpha: number;
  moteCount: number;
  /** Plankton / silt drifting over the floor (under entities): count, alpha, size (px). */
  plankton: number;
  planktonAlpha: number;
  planktonSize: number;
  /** Arena rim band, highlight and outer shadow colours. */
  rim: number;
  rimLight: number;
  rimDark: number;
  /** Additive halo around the rim (0..1). */
  rimGlow: number;
  /** Glow beyond the arena (background corona, 0..1) and its colour. */
  corona: number;
  coronaColor: number;
  /** Multiply tint and dimming for the vista art. */
  vistaTint: number;
  /** Background vignette strength (0..1): the deeper, the darker the edges. */
  vignette: number;
  /** Depth fog colour for background decor. */
  fog: number;
  /** Tint for decor props (multiplied). */
  decorTint: number;
}

/**
 * Readability ladder (measured on screen at cell corners): every entity
 * (Clawd #d9774f, fish #4f9a8f #8a63d2 #6f8fae #ff6b8f, bubbles) has a
 * luminance of 0.48–0.61, so no floor sits in that band. Each floor is base
 * + painted floor art (floorart.ts), soft-clipped into its `floorClamp`
 * window, so the art reads by hue and shape, never by brightness:
 *   shallows  warm sunlit sand (≈0.66, kept ≥ 0.615): shells, sand dollars,
 *             crab tracks, seagrass, cool kelp shadows
 *   reef      blue rubble (≈0.27, kept ≤ 0.43): coral gardens in coral /
 *             amber / green, rippled sand patches, dappled light
 *   wreck     slate silt (≈0.12) under broken deck planks, rusted plates,
 *             portholes, rope and chain (≈0.19 overall, kept ≤ 0.33); light
 *             shafts through the hull; violet Voltz pops on the brown wood
 *   abyss     near-black rock (≈0.07–0.13, kept ≤ 0.27): fissures, vents,
 *             breathing lichen; pools teal / ultramarine mid-board, violet
 *             only toward the rim
 * The dive escalates: warm sun → reef colour → wreck murk → living darkness.
 */
export const LOOKS: Record<BiomeId, BiomeLook> = {
  shallows: {
    waterTop: 0x46bfd6,
    waterBottom: 0x0d5670,
    floorTop: 0xc0b08a,
    floorBottom: 0xab9a76,
    floorDetail: 0.32,
    floorChroma: 0.1,
    floorTexMix: 0.16,
    floorCrest: 0xd4c49c,
    floorCrestMix: 0.45,
    floorEdge: 0.84,
    floorVignette: 0.04,
    floorTile: 420,
    floorStyle: 0,
    floorArt: 1,
    floorClamp: [0.615, 0.655, 0.95, 1],
    caustic: 0xfff6d8,
    causticStrength: 0.2,
    glowA: 0x000000,
    glowB: 0x000000,
    glowStrength: 0,
    glowEdge: 0x000000,
    glowCentre: 1,
    lichen: 0,
    shaft: 0,
    shaftColor: 0xfff2cc,
    rays: 0xfff2cc,
    rayStrength: 0.2,
    rayInside: 0.32,
    mote: 0xfffbea,
    mote2: 0xe8fdff,
    moteAlpha: 0.45,
    moteCount: 38,
    plankton: 10,
    planktonAlpha: 0.28,
    planktonSize: 3,
    rim: 0x47c3d3,
    rimLight: 0xd8fdff,
    rimDark: 0x06303d,
    rimGlow: 0.2,
    corona: 0,
    coronaColor: 0xfff2cc,
    vistaTint: 0xffffff,
    vignette: 0.1,
    fog: 0x2a8fa8,
    decorTint: 0xffffff,
  },
  reef: {
    waterTop: 0x2d8fc4,
    waterBottom: 0x0a2e55,
    floorTop: 0x235a80,
    floorBottom: 0x163c62,
    floorDetail: 0.26,
    floorChroma: 0.1,
    floorTexMix: 0.12,
    floorEdge: 0.7,
    floorVignette: 0.12,
    floorTile: 400,
    floorStyle: 1,
    floorArt: 1,
    floorClamp: [0, 0, 0.3, 0.43],
    caustic: 0xc8f2ff,
    causticStrength: 0.2,
    glowA: 0x000000,
    glowB: 0x000000,
    glowStrength: 0,
    glowEdge: 0x000000,
    glowCentre: 1,
    lichen: 0,
    shaft: 0,
    shaftColor: 0xc4e8ff,
    rays: 0xc4e8ff,
    rayStrength: 0.13,
    rayInside: 0.3,
    mote: 0xdff2ff,
    mote2: 0xffd6ea,
    moteAlpha: 0.5,
    moteCount: 56,
    plankton: 18,
    planktonAlpha: 0.3,
    planktonSize: 3,
    rim: 0x5eb4ea,
    rimLight: 0xdff4ff,
    rimDark: 0x061d3a,
    rimGlow: 0.28,
    corona: 0,
    coronaColor: 0x9fd8ff,
    vistaTint: 0xffffff,
    vignette: 0.18,
    fog: 0x24609a,
    decorTint: 0xffffff,
  },
  wreck: {
    waterTop: 0x4f4794,
    waterBottom: 0x0f0c28,
    floorTop: 0x29303f,
    floorBottom: 0x191d2a,
    floorDetail: 0.4,
    floorChroma: 0.1,
    floorTexMix: 0.06,
    floorEdge: 0.6,
    floorVignette: 0.3,
    floorTile: 440,
    floorStyle: 2,
    floorArt: 1,
    floorClamp: [0, 0, 0.21, 0.33],
    caustic: 0xcfc0ff,
    causticStrength: 0.06,
    glowA: 0x3fd9b0,
    glowB: 0x8c6cff,
    glowStrength: 0.05,
    glowEdge: 0x8c6cff,
    glowCentre: 0.5,
    lichen: 0.55,
    shaft: 0.3,
    shaftColor: 0xcdeeff,
    rays: 0xc0b0ff,
    rayStrength: 0.08,
    rayInside: 0.28,
    mote: 0xe2d9ff,
    mote2: 0x9ff5d8,
    moteAlpha: 0.5,
    moteCount: 70,
    plankton: 34,
    planktonAlpha: 0.32,
    planktonSize: 3.5,
    rim: 0x9583dc,
    rimLight: 0xeee8ff,
    rimDark: 0x0e0a26,
    rimGlow: 0.4,
    corona: 0.12,
    coronaColor: 0x8c6cff,
    vistaTint: 0xe6e0ff,
    vignette: 0.3,
    fog: 0x3a3170,
    decorTint: 0xd8d2f2,
  },
  abyss: {
    waterTop: 0x0f3b4a,
    waterBottom: 0x01060c,
    floorTop: 0x0f1c2e,
    floorBottom: 0x080d1a,
    floorDetail: 0.3,
    floorChroma: 0.18,
    floorTexMix: 0.1,
    floorEdge: 0.5,
    floorVignette: 0.45,
    floorTile: 460,
    floorStyle: 3,
    floorArt: 1,
    floorClamp: [0, 0, 0.15, 0.27],
    caustic: 0x6af6e4,
    causticStrength: 0.05,
    glowA: 0x2fe8d8,
    glowB: 0x2f6bff,
    glowStrength: 0.4,
    glowEdge: 0x8a5cff,
    glowCentre: 0.7,
    lichen: 1,
    shaft: 0,
    shaftColor: 0x7fe9e0,
    rays: 0x7fe9e0,
    rayStrength: 0.05,
    rayInside: 0.25,
    mote: 0x8ffff0,
    mote2: 0xc6a2ff,
    moteAlpha: 0.85,
    moteCount: 96,
    plankton: 46,
    planktonAlpha: 0.85,
    planktonSize: 11,
    rim: 0x2fc7c0,
    rimLight: 0xc8fff8,
    rimDark: 0x010a12,
    rimGlow: 0.75,
    corona: 0.4,
    coronaColor: 0x2fe8d8,
    vistaTint: 0xd8f0f4,
    vignette: 0.48,
    fog: 0x0a2a36,
    decorTint: 0xbfdfe6,
  },
};

/**
 * Finale (the last round of a lap, "Abyssal Finale") layers this over the
 * abyss look: a richer accent, a circling bioluminescent trim on the rim,
 * sweeping beams, a sonar ripple across the floor and an aurora corona
 * beyond the arena. Everything stays under the actors or very faint over them.
 */
export const FINALE = {
  /** Accent (magenta-violet) and its partner (cyan) for the trim, beams, corona. */
  accent: 0xd65cff,
  accent2: 0x45f4ff,
  /**
   * Floor pools: deep teal / ultramarine where the actors play (the violet
   * Voltz and pink Whirl must never stand on their own colour), the violet
   * accent only toward the rim; a little stronger overall.
   */
  glowB: 0x2a5cff,
  glowEdge: 0xb04dff,
  glowCentre: 0.7,
  glowBoost: 0.1,
  /** Breathing floor lichen gets brighter. */
  lichenBoost: 0.35,
  /** Sweeping beams in post (stage-wide, scaled by rayInside over the arena). */
  beam: 0.3,
  /** The same beams where they land on the floor (under the actors). */
  floorBeam: 0.11,
  beamColor: 0x8ff6ff,
  /** Second beam's colour on the floor: blue, not the violet accent (fish colour). */
  floorBeamB: 0x4f8cff,
  /** Sonar ripple across the floor (additive, under entities). */
  ripple: 0.09,
  /** Corona beyond the arena. */
  corona: 1,
  rimGlow: 1,
  moteCount: 120,
  plankton: 70,
};

/**
 * One decor prop. Stage coordinates (1280×720 logical); `y` is the base
 * (bottom-centre anchor). `h` = drawn height. `depth` 0 = in front, 1 = far
 * (fogged and darker). Props are drawn in the background layer, so the
 * arena floor and the side panels always sit in front of them: they peek out
 * around the arena and through the panel glass, never over a play lane.
 */
export interface DecorPlacement {
  name: DecorName;
  x: number;
  y: number;
  h: number;
  flip?: boolean;
  depth?: number;
  /** Sway amplitude (radians of skew), 0 = rigid. */
  sway?: number;
  /** Rising bubble stream from the top of the prop (vents). */
  stream?: boolean;
  /** Extra multiply tint. */
  tint?: number;
  /** Horizontal stretch (low, wide silhouettes for the 30 px strip under the arena). */
  sx?: number;
}

export type DecorName = 'kelp_a' | 'kelp_b' | 'coral_a' | 'coral_b' | 'rock_a' | 'anemone' | 'wreck' | 'vent';

export const DECOR_NAMES: readonly DecorName[] = ['kelp_a', 'kelp_b', 'coral_a', 'coral_b', 'rock_a', 'anemone', 'wreck', 'vent'];

// Panel columns: left 14..176, right 1104..1266; arena 190..1090 × 30..690.
// Bottom strip below the arena: y 690..720 (more in tall windows). Props there
// are low and wide with their base just below the window edge, so their whole
// top contour sits inside the 30 px strip instead of being chopped; tall props
// stay in the corners, rising behind the panels.
export const DECOR: Record<BiomeId, DecorPlacement[]> = {
  shallows: [
    { name: 'kelp_a', x: 52, y: 742, h: 330, depth: 0.55, sway: 0.06 },
    { name: 'kelp_a', x: 150, y: 748, h: 250, depth: 0.35, sway: 0.07, flip: true },
    { name: 'kelp_b', x: 1236, y: 748, h: 230, depth: 0.45, sway: 0.05 },
    { name: 'kelp_a', x: 1128, y: 750, h: 300, depth: 0.5, sway: 0.065 },
    { name: 'rock_a', x: 104, y: 752, h: 112, depth: 0.15 },
    { name: 'anemone', x: 1196, y: 742, h: 92, depth: 0.1 },
    { name: 'coral_b', x: 1262, y: 744, h: 120, depth: 0.3, flip: true },
    { name: 'rock_a', x: 1082, y: 737, h: 44, sx: 1.35, depth: 0.12, flip: true },
    { name: 'rock_a', x: 192, y: 737, h: 44, sx: 1.35, depth: 0.12 },
    { name: 'anemone', x: 402, y: 735, h: 40, depth: 0.18 },
    { name: 'kelp_b', x: 640, y: 737, h: 46, depth: 0.2, sway: 0.04 },
    { name: 'rock_a', x: 692, y: 738, h: 32, sx: 1.5, depth: 0.2, flip: true },
    { name: 'rock_a', x: 872, y: 737, h: 38, sx: 1.45, depth: 0.16, flip: true },
  ],
  reef: [
    { name: 'coral_a', x: 60, y: 744, h: 240, depth: 0.4 },
    { name: 'kelp_a', x: 150, y: 750, h: 280, depth: 0.45, sway: 0.07, flip: true },
    { name: 'coral_b', x: 128, y: 750, h: 150, depth: 0.15 },
    { name: 'anemone', x: 30, y: 742, h: 90, depth: 0.05 },
    { name: 'coral_a', x: 1210, y: 746, h: 260, depth: 0.4, flip: true },
    { name: 'coral_b', x: 1122, y: 748, h: 170, depth: 0.2 },
    { name: 'anemone', x: 1262, y: 744, h: 96, depth: 0.05, flip: true },
    { name: 'coral_a', x: 1086, y: 735, h: 44, depth: 0.12 },
    { name: 'anemone', x: 196, y: 735, h: 42, depth: 0.12 },
    { name: 'coral_b', x: 520, y: 736, h: 44, sx: 1.15, depth: 0.18, flip: true },
    { name: 'rock_a', x: 566, y: 738, h: 30, sx: 1.5, depth: 0.2 },
    { name: 'rock_a', x: 770, y: 737, h: 38, sx: 1.45, depth: 0.16 },
    { name: 'coral_a', x: 948, y: 735, h: 42, depth: 0.18, flip: true },
  ],
  wreck: [
    { name: 'wreck', x: 1186, y: 748, h: 230, depth: 0.35, flip: true },
    { name: 'kelp_b', x: 36, y: 748, h: 270, depth: 0.5, sway: 0.05 },
    { name: 'rock_a', x: 116, y: 752, h: 130, depth: 0.25 },
    { name: 'kelp_a', x: 168, y: 752, h: 230, depth: 0.55, sway: 0.06 },
    { name: 'anemone', x: 70, y: 748, h: 70, depth: 0.05 },
    { name: 'coral_a', x: 1112, y: 752, h: 120, depth: 0.25, tint: 0xb9b0e0 },
    { name: 'kelp_b', x: 1262, y: 752, h: 200, depth: 0.5, sway: 0.05, flip: true },
    { name: 'rock_a', x: 1086, y: 737, h: 44, sx: 1.35, depth: 0.12 },
    { name: 'rock_a', x: 196, y: 737, h: 44, sx: 1.35, depth: 0.12, flip: true },
    { name: 'rock_a', x: 620, y: 738, h: 36, sx: 1.6, depth: 0.2 },
    { name: 'kelp_b', x: 664, y: 737, h: 44, depth: 0.22, sway: 0.04, flip: true },
    { name: 'anemone', x: 380, y: 735, h: 38, depth: 0.15, tint: 0xc9b8f2 },
    { name: 'kelp_b', x: 900, y: 737, h: 46, depth: 0.18, sway: 0.04 },
  ],
  abyss: [
    { name: 'vent', x: 92, y: 748, h: 190, depth: 0.3, stream: true },
    { name: 'rock_a', x: 168, y: 756, h: 110, depth: 0.2, tint: 0x8aa6b8 },
    { name: 'anemone', x: 34, y: 748, h: 86, depth: 0.1, tint: 0xa8f0ff },
    { name: 'vent', x: 1196, y: 750, h: 220, depth: 0.35, flip: true, stream: true },
    { name: 'rock_a', x: 1112, y: 758, h: 96, depth: 0.15, tint: 0x8aa6b8 },
    { name: 'anemone', x: 1262, y: 748, h: 80, depth: 0.1, tint: 0xa8f0ff, flip: true },
    { name: 'rock_a', x: 1086, y: 737, h: 44, sx: 1.35, depth: 0.12, tint: 0x9ab4c4 },
    { name: 'rock_a', x: 194, y: 737, h: 44, sx: 1.35, depth: 0.12, tint: 0x9ab4c4, flip: true },
    { name: 'vent', x: 470, y: 738, h: 46, sx: 1.3, depth: 0.12, stream: true },
    { name: 'rock_a', x: 512, y: 739, h: 28, sx: 1.5, depth: 0.2, tint: 0x9ab4c4 },
    { name: 'anemone', x: 800, y: 735, h: 38, depth: 0.12, tint: 0xa8f0ff },
  ],
};
