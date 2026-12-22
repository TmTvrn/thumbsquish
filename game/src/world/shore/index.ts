/** src/world/shore/index.ts: how it looks. */
import type { Area, Look } from '../area';
import { shell, things } from './level';
const look: Look = {
  key: { dir: [0.25, 0.8, -0.45], color: '#a8c8ff', power: 2.6 }, rim: { dir: [-0.6, 0.5, 0.6], color: '#6a86c0', power: 1.2 }, sky: { up: '#33466e', down: '#1a1a26', power: 0.9, hero: 0.9 },
  env: { up: '#101a30', mid: '#24324e', down: '#070a12', power: 0.8, cards: [{ dir: [0.25, 0.55, -0.8], size: [0.35, 0.35], color: '#cfe0ff', power: 14 }, { dir: [-0.8, 0.5, 0.5], size: [0.5, 1.2], color: '#5a78b0', power: 1.4 }, { dir: [0.7, 0.05, 0.6], size: [0.8, 0.3], color: '#ff9a4e', power: 1.2 }] },
  fog: { color: '#1c2740', near: 28, far: 120 }, back: '#0c1424', focus: { near: [10, 16], far: [25, 55], size: 0.011 }, bloom: { power: 0.5, from: 0.9 }, exposure: 1, vignette: 0.6,
};
export const area: Area = {
  id: 'shore', shell, things, zones: [], doors: [], start: { u: -3.9, y: 0.1 }, look,
  painting: { file: 'L4', pos: [4.7, 3.0, 21], to: [4.7, 2.62, 0], fov: 27, act: 'run' },
  camera: { back: 17, up: 2.2, high: 0.38, fov: 27, stop: [-6.4, 16, 2, 6] },
  async build(k) {
    // grey stand-in: goes as soon as there is something better
    const { SCENES, kit } = (await import('../../../tools/greybox')) as any; SCENES.shore.build(kit(k.root)); return {};
  },
};
