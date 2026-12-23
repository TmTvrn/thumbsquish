/** What the player has chosen. The pause screen writes it and keeps it; the sound, the camera and the pad read it live. */
export const settings = {
  /** 0..1 */ volume: 1,
  muted: false,
  /** How much the picture jolts, 0..1. */ shake: 1,
  /** Pads and phones may shake in the hand. */ rumble: true,
};
export type Settings = typeof settings;
