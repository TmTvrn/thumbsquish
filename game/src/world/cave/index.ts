/** src/world/cave/index.ts: how it looks. */
import type { Area, Look } from '../area';
import { shell, things } from './level';
const look: Look = {
  key: { dir: [-0.85, 0.42, 0.32], color: '#ffb45e', power: 3.2 }, rim: { dir: [0.5, 0.5, 0.6], color: '#c08a9a', power: 0.7 }, sky: { up: '#7a4a4a', down: '#5a2418', power: 0.9, hero: 0.8 },
  env: { up: '#4a2a2a', mid: '#3a1c1c', down: '#200c0c', power: 0.6, cards: [{ dir: [-0.9, 0.4, 0.4], size: [0.4, 0.7], color: '#ffc070', power: 12 }, { dir: [0.4, 0.8, 0.5], size: [0.9, 0.3], color: '#d8b0c8', power: 1.6 }] },
  fog: { color: '#2a1012', near: 24, far: 70 }, back: '#1a090a', focus: { near: [9, 14], far: [22, 40], size: 0.011 }, bloom: { power: 0.35, from: 1.0 }, exposure: 1, vignette: 0.6,
};
export const area: Area = {
  id: 'cave', shell, things, zones: [], doors: [], start: { u: -3.6, y: 0.1 }, look,
  painting: { file: 'L5', pos: [-0.7, 1.55, 17.2], to: [-0.7, 1.35, 0], fov: 28, act: 'peek' },
  camera: { back: 14.5, up: 1.3, high: 0.2, fov: 28, stop: [-8.4, 8.6, 0.4, 3] },
  async build(k) {
    // grey stand-in: goes as soon as there is something better
    const { SCENES, kit } = (await import('../../../tools/greybox')) as any; SCENES.hide.build(kit(k.root)); return {};
  },
};
