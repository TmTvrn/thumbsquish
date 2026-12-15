/**
 * src/render/ui/clearlayout.ts — where the round-clear band and tally panel go.
 *
 * Owner: ui agent. Shared with fx: ui draws the ROUND CLEAR band (or the
 * finale banner) and the tally panel at the picked layout, and fx bursts its
 * celebration fireworks in the open water around them. Both import this one
 * pick, so they always agree. Pure geometry in arena px (no Pixi, no state).
 */

import { FIELD_W } from '../../sim/constants';
import type { Vec2 } from '../../sim/types';

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Tally panel size. */
export const TALLY_W = 472;
export const TALLY_H = 204;
/** Extents around the centre y of the ROUND CLEAR band, the finale banner and the tally panel. */
export const CLEAR_BAND = { up: 62, down: 96 } as const;
export const FINALE_BAND = { up: 128, down: 100 } as const;
export const TALLY_BOX = { up: TALLY_H / 2 + 26, down: TALLY_H / 2 + 2 } as const;
/**
 * The finale's own tally panel: wide and low (a facts column beside the sum),
 * so with the tall finale banner it always leaves a lane for Clawd.
 */
export const FINALE_TALLY_W = 700;
export const FINALE_TALLY_H = 176;
export const FINALE_TALLY_BOX = { up: FINALE_TALLY_H / 2 + 26, down: FINALE_TALLY_H / 2 + 2 } as const;

/** Candidate layouts [band centre y, tally centre y] in arena px, in order of preference. */
const CLEAR_LAYOUTS: ReadonlyArray<readonly [number, number]> = [
  [120, 356],
  [96, 540],
  [532, 300],
  [532, 136],
  [300, 540],
  [300, 136],
  [390, 136],
];
const FINALE_LAYOUTS: ReadonlyArray<readonly [number, number]> = [
  [140, 358],
  [128, 568],
  [556, 116],
  [556, 334],
  [448, 116],
  [228, 568],
];
/** The tally may slide sideways to clear Clawd or a pickup (the wide finale panel less far). */
const TALLY_XS = [0, -190, 190] as const;
const FINALE_TALLY_XS = [0, -90, 90] as const;

export interface ClearLayout {
  /** Band centre y and tally centre y (arena px), tally x shift from the arena centre. */
  bandY: number;
  tallyY: number;
  tallyX: number;
  /** The band's and the tally panel's boxes (arena px). */
  band: Box;
  tally: Box;
}

const overlap = (a: Box, b: Box): number => {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
};

/**
 * Pick the layout whose band and tally cover least of Clawd (weight 3, null
 * when he is gone) and the live pickups (weight 2); ties go to the preferred
 * order, then a centred tally. Positions in arena px (pass the interpolated
 * positions you draw at).
 */
export function pickClearLayout(finale: boolean, player: Vec2 | null, airs: readonly Vec2[]): ClearLayout {
  const keep: Array<{ r: Box; w: number }> = [];
  if (player) keep.push({ r: { x0: player.x - 46, x1: player.x + 46, y0: player.y - 50, y1: player.y + 42 }, w: 3 });
  for (const a of airs) keep.push({ r: { x0: a.x - 36, x1: a.x + 36, y0: a.y - 36, y1: a.y + 36 }, w: 2 });
  const B = finale ? FINALE_BAND : CLEAR_BAND;
  const list = finale ? FINALE_LAYOUTS : CLEAR_LAYOUTS;
  let best: ClearLayout | null = null;
  let bestScore = Infinity;
  list.forEach(([by, ty], i) => {
    const band: Box = { x0: 40, x1: FIELD_W - 40, y0: by - B.up, y1: by + B.down };
    let bandHit = 0;
    for (const k of keep) bandHit += overlap(band, k.r) * k.w;
    const W = finale ? FINALE_TALLY_W : TALLY_W;
    const TB = finale ? FINALE_TALLY_BOX : TALLY_BOX;
    for (const tx of finale ? FINALE_TALLY_XS : TALLY_XS) {
      const cx = FIELD_W / 2 + tx;
      const tally: Box = { x0: cx - W / 2 - 8, x1: cx + W / 2 + 8, y0: ty - TB.up, y1: ty + TB.down };
      let hit = bandHit;
      for (const k of keep) hit += overlap(tally, k.r) * k.w;
      const score = hit + i * 60 + (tx === 0 ? 0 : 400);
      if (score < bestScore) {
        bestScore = score;
        best = { bandY: by, tallyY: ty, tallyX: tx, band, tally };
      }
    }
  });
  return best!;
}
