/** The words for the controls, for whatever he is being played with. The keyboard's come from the player's own keys where there are any. */
import { settings } from '../core/settings';
import { nameOf, type Key } from '../input/keys';
import type { Device } from '../input';

const DEFAULTS: Record<Key, string> = {
  l: 'Left or A',
  r: 'Right or D',
  jump: 'X or Space',
  d: 'Down or S',
  throw: 'C, J or E',
  u: 'Up or W',
  call: 'Z, K or Q',
};
/** What can be given a key of one's own, in the order it is learnt. */
export const JOBS: [Key, string][] = [
  ['l', 'Left'],
  ['r', 'Right'],
  ['jump', 'Jump'],
  ['d', 'Press down'],
  ['throw', 'Throw clay'],
  ['u', 'Aim up'],
  ['call', 'Call it back'],
];
export const keyFor = (k: Key) => (settings.keys[k] ? nameOf(settings.keys[k]) : DEFAULTS[k]);

export function controlsFor(device: Device): [string, string][] {
  if (device === 'keys')
    return [
      ['Walk', `${keyFor('l')}, ${keyFor('r')}`],
      ['Jump', `${keyFor('jump')}. Hold it on anything bouncy`],
      ['Press down', settings.latch ? `${keyFor('d')}: once to press, once to let go` : `Hold ${keyFor('d')}`],
      ['Spring', 'Press down, then jump'],
      ['Slam', 'Press down while in the air'],
      ['Throw clay', `${keyFor('throw')}. Hold to throw far`],
      ['Aim up', `Hold ${keyFor('u')} while you throw`],
      ['Call it back', keyFor('call')],
      ['Pause', 'Esc or P'],
    ];
  if (device === 'pad')
    return [
      ['Walk', 'Stick or d-pad'],
      ['Jump', 'A. Hold it on anything bouncy'],
      ['Press down', 'Stick down, or a trigger'],
      ['Spring', 'Press down, then A'],
      ['Slam', 'Press down while in the air'],
      ['Throw clay', 'X or B. Hold to throw far'],
      ['Aim up', 'Push up while you throw'],
      ['Call it back', 'Y or a shoulder button'],
      ['Pause', 'Start'],
    ];
  return [
    ['Walk', 'Left thumb, slide sideways'],
    ['Jump', 'Right thumb, anywhere. Hold on anything bouncy'],
    ['Press down', 'Pull the left thumb down'],
    ['Spring', 'Press down, then jump'],
    ['Slam', 'Press down while in the air'],
    ['Throw clay', 'The lump with the arc. Hold to throw far'],
    ['Aim up', 'Push the left thumb up while you throw'],
    ['Call it back', 'The lump with the open mouth'],
    ['Pause', 'The mark in the top corner'],
  ];
}
