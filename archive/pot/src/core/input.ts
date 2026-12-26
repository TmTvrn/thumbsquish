/** What the player is holding down. */

/** What the player is holding down right now. The sim finds the edges itself. */
export interface Input {
  x: number;
  y: number;
  jump: boolean;
  squash: boolean;
  throw: boolean;
  call: boolean;
}

export const noInput = (): Input => ({ x: 0, y: 0, jump: false, squash: false, throw: false, call: false });
