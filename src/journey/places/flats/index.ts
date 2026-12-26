/** Drawn in grey from its rules, until its scenery is made. Far behind, something that glides (index of what is to come): it never stops and never hurries. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { DARK, kit } from '../grey-blocks';
import { greySalt } from '../../salt/grey';
import { level } from './level';

export const flats = greySalt(
  level,
  { hour: 'late', sky: 'noon', camera: { back: 20, stop: [-10, 113.6, 0.6, 10] } },
  [],
  (K, root) => {
    // salt towers, and between them the one that moves as nothing moves
    for (let i = 0; i < 9; i++)
      K.boulder(0.5, -6 + i * 17, 0, -34 - ((i * 13) % 9), [3 + (i % 3), 5 + ((i * 5) % 7), 3], i, 0.1);
    const it = new Group();
    kit(it).boulder(DARK, 0, 3.4, 0, [1.5, 3.6, 1.5], 3, 0.02);
    kit(it).boulder(DARK, 0, 0.4, 0, [2.6, 0.7, 2.2], 4, 0.01);
    root.add(it);
    return (w) => it.position.set(66 + ((w.t * 1.7) % 60), 2.5, -26);
  },
);
