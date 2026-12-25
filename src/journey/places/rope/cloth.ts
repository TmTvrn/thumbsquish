/** Hanging clay cloth sheets along the rope lift's bone horns and cross-ropes (A-16).
 * All sheets wave on twos (`f.beat`) and lean in his wake; the pale ochre sheet over the `top` ledge is shy and turns away when he faces it. */
import { clayCloth } from '../../life/cloth';
import * as level from './level';

const { UP, DECK, PAN, SEAT, CREST } = level;

export function ropeCloth() {
  const px = (PAN[0] + PAN[1]) / 2,
    bx = (DECK[0] + DECK[1]) / 2 + 1.2,
    high = UP + 5,
    mx = (SEAT[0] + SEAT[1]) / 2,
    top = CREST + 1.5;

  return clayCloth([
    // Left arching bone horn over the lead-in to the first lift
    { x: -4.4, y: 6.65, z: -2.05, w: 0.92, h: 1.85, tint: '#b85f42', seed: 2 },
    // Right arching bone horn over the `top` ledge — shy: curls & turns away when he watches it, peeks back when he looks away
    { x: 7.55, y: 7.65, z: -1.75, w: 0.96, h: 1.95, tint: '#d6b892', shy: true, torn: 'right', seed: 5 },
    // Cross-rope between the bridge's two high wheels
    { x: (px + bx) / 2, y: high + 0.52, z: -0.75, w: 0.78, h: 1.55, tint: '#c9884c', seed: 3 },
    // Bone horn beside the balance dishes
    { x: mx - 1.6, y: top - 1.0, z: -2.15, w: 0.88, h: 1.75, tint: '#768994', seed: 4 },
  ]);
}
