/** The words for the controls, for whatever he is being played with. The keyboard's come from the player's own keys where there are any. */
import { settings } from '../core/settings';
import { nameOf, type Key } from '../input/keys';
import type { Device } from '../input';
import { say } from './words';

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
export const keyFor = (k: Key) => (settings.keys[k] ? nameOf(settings.keys[k]) : say(DEFAULTS[k]));

export function controlsFor(device: Device): [string, string][] {
  if (device === 'keys')
    return [
      ['Walk', `${keyFor('l')}, ${keyFor('r')}`],
      ['Jump', say('{0}. Hold it on anything bouncy', keyFor('jump'))],
      [
        'Press down',
        settings.latch ? say('{0}: once to press, once to let go', keyFor('d')) : say('Hold {0}', keyFor('d')),
      ],
      ['Spring', 'Press down, then jump'],
      ['Slam', 'Press down while in the air'],
      ['Throw clay', say('{0}. Hold to throw far', keyFor('throw'))],
      ['Aim up', say('Hold {0} while you throw', keyFor('u'))],
      ['Call it back', keyFor('call')],
      ['Pause', 'Esc or P'],
    ];
  if (device === 'pad')
    return [
      ['Walk', 'Stick or d-pad'],
      ['Jump', say('{0}. Hold it on anything bouncy', 'A')],
      ['Press down', 'Stick down, or a trigger'],
      ['Spring', 'Press down, then A'],
      ['Slam', 'Press down while in the air'],
      ['Throw clay', say('{0}. Hold to throw far', say('X or B'))],
      ['Aim up', 'Push up while you throw'],
      ['Call it back', 'Y or a shoulder button'],
      ['Pause', 'Start'],
    ];
  return [
    ['Walk', 'Left thumb, slide sideways'],
    ['Jump', say('{0}. Hold it on anything bouncy', say('Right thumb, anywhere'))],
    ['Press down', 'Pull the left thumb down'],
    ['Spring', 'Press down, then jump'],
    ['Slam', 'Press down while in the air'],
    ['Throw clay', say('{0}. Hold to throw far', say('The lump with the arc'))],
    ['Aim up', 'Push the left thumb up while you throw'],
    ['Call it back', 'The lump with the open mouth'],
    ['Pause', 'The mark in the top corner'],
  ];
}
