/** What the player has chosen. The pause screen writes it and keeps it; the sound, the camera, the pad and the loop read it live. */
/** What a key of the keyboard can do. */
export type Key = 'l' | 'r' | 'u' | 'd' | 'jump' | 'throw' | 'call';
export const settings = {
  /** 0..1: everything, the tune, and all that is not the tune */ volume: 1,
  music: 1,
  noises: 1,
  muted: false,
  /** How much the picture jolts, 0..1. */ shake: 1,
  /** Pads and phones may shake in the hand. */ rumble: true,
  /** How fast time goes, 0.6..1: for whoever wants longer to look. */ speed: 1,
  /** Clay that was stamped or bitten off him can be called like any other after a moment. */ gentle: false,
  /** Pressing down is one press on, one press off, instead of holding. */ latch: false,
  /** His best round through a place runs along (journey/race.ts). */ race: true,
  /** The language of the few words there are (journey/words.ts); empty: what the machine speaks. */ lang: '',
  /** Keys of the player's own, on top of the usual ones: what they do, by where they are on the keyboard. */
  keys: {} as Partial<Record<Key, string>>,
};
export type Settings = typeof settings;
