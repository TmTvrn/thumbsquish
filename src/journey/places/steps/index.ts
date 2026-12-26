/** The Stamp Steps, in the canyon's own banded rock. The stones that are driven in are darker, redder and cracked on top, so that one sees at once what can be hit. */
// @ts-nocheck
import { rock } from '../../worlds/rock';
import { dressed } from '../../worlds/world';
import { level } from './level';

export const steps = dressed(level, rock, {
  camera: { back: 20 },
  // the rock behind what is hollow: the low roof with its pocket, the room under the cliff, the chimney
  extra: [
    [0.6, 9.6, -2, 8.3, -2.3, -5],
    [32.6, 49, -2, 7.2, -2.4, -5],
    [39, 45, 5, 13, -2.2, -5],
  ],
});
