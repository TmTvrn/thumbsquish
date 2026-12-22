/** src/world/canyon/index.ts: how it looks. */
import type { Area, Look } from '../area';
import { shell, things } from './level';
const look: Look = {
  key: { dir: [-0.62, 0.62, 0.5], color: '#ffc48a', power: 4.6 }, rim: { dir: [0.7, 0.35, -0.6], color: '#7fb0d8', power: 1.4 }, sky: { up: '#8fb4c8', down: '#8a4630', power: 1.3, hero: 1 },
  env: { up: '#3d6a80', mid: '#b98a78', down: '#5a2a1e', power: 0.5, cards: [{ dir: [-0.62, 0.62, 0.5], size: [0.5, 0.5], color: '#ffd09a', power: 14 }, { dir: [0.8, 0.4, 0.3], size: [0.8, 1.2], color: '#6f9cb8', power: 1.2 }] },
  fog: { color: '#6d5f68', near: 26, far: 120 }, back: '#3f6273', focus: { near: [9, 14.5], far: [23, 52], size: 0.011 }, bloom: { power: 0.25, from: 1.1 }, exposure: 1, vignette: 0.55,
};
export const area: Area = {
  id: 'canyon', shell, things, zones: [], doors: [], start: { u: -4, y: 0.1 }, look,
  painting: { file: 'L1', pos: [3.2, 3.1, 19], to: [3.2, 2.75, 0], fov: 27, act: 'run' },
  camera: { back: 17, up: 2.3, high: 0.35, fov: 27, stop: [-13.4, 14.2, 2.2, 8] },
  async build(k) {
    // grey stand-in: goes as soon as there is something better
    const { SCENES, kit } = (await import('../../../tools/greybox')) as any; SCENES.open.build(kit(k.root)); return {};
  },
};
