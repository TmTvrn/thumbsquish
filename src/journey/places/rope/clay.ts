/** What the rope lift is made of: the canyon's own clays a few hours later, bone, wood, rope and stone. */
// @ts-nocheck
import * as TSL from 'three/tsl';
import { clays } from '../canyon/clay';
import { AT } from '../canyon/shapes';
import { contact } from '../../materials/contact';
import { matter } from '../../materials/matter';
const { positionWorld } = TSL as any;

const deep = [
  ['oxblood', '#5e353a', 2.9],
  ['brick', '#80463f', 4.4],
  ['oxblood', '#523037', 5.6],
  ['brick', '#6c3f3b', 7.2],
  ['oxblood', '#432a30', 19],
];
/** Banks, bridge and the hanging lump. The first clay is thin and pale: the trodden rim that says "you can stand here". */
export const near = () =>
  clays(
    [
      { to: 0.085, layer: 'ochre', tint: '#dcb691', size: 2.3, rough: 0.6 },
      { to: 0.6, layer: 'ochre', tint: '#935a2b', size: 2.3, rough: 0.5 },
      { to: 1.7, layer: 'brick', tint: '#8c4b43', size: 2.3, rough: 0.66 },
      ...deep.map(([layer, tint, to]) => ({ to, layer, tint, size: 2.3, rough: 0.72 })),
      { to: AT.ledge + 0.08, layer: 'ochre', tint: '#dcb691', size: 2.3, rough: 0.6 },
      { to: AT.ledge + 0.4, layer: 'ochre', tint: '#c88148', size: 2.3, rough: 0.5 },
      { to: AT.ledge + 10, layer: 'brick', tint: '#d8855a', size: 2.3, rough: 0.6 },
      { to: AT.rock + 0.75, layer: 'brick', tint: '#88483e', size: 2.3, rough: 0.62 },
      { to: AT.rock + 1.35, layer: 'ochre', tint: '#ab6a30', size: 2.3, rough: 0.55 },
      { to: AT.rock + 2.3, layer: 'brick', tint: '#7c3f38', size: 2.3, rough: 0.62 },
      { to: AT.rock + 2.9, layer: 'ochre', tint: '#9c5a2c', size: 2.3, rough: 0.6 },
      { to: AT.rock + 19, layer: 'oxblood', tint: '#683a3a', size: 2.3, rough: 0.66 },
    ],
    { pits: 1, seam: 0.7, top: '#bd7d48', under: contact },
  );
/** The waves of land behind, and the mountain with three stalks. */
export const far = () =>
  clays(
    [
      ...[
        ['#8f6c60', 0.13],
        ['#6d4644', 0.9],
        ['#573639', 1.6],
        ['#6d4744', 2.1],
        ['#4e3036', 3.2],
        ['#5e3d40', 3.9],
        ['#432b32', 19],
      ].map(([tint, to], i) => ({ to: AT.hill + to, layer: i % 2 ? 'oxblood' : 'brick', tint, size: 9, rough: 0.85 })),
      ...[
        ['#8a5a4a', 2.4],
        ['#b07650', 3.1],
        ['#7c4a42', 4.3],
        ['#a86a44', 5.2],
        ['#74443e', 6.6],
        ['#94583e', 9.8],
        ['#5e3a3a', 40],
      ].map(([tint, to], i) => ({
        to: AT.peak + to,
        layer: i % 2 ? 'ochre' : 'brick',
        tint,
        size: 14,
        rough: 0.85,
      })),
    ],
    { far: true, seam: 0.6 },
  );
/** Horns: colour comes with the geometry (rust at the foot, pale at the tip). */
export const bone = () =>
  matter({
    layer: 'ochre',
    tint: '#d6b896',
    size: 1.1,
    bump: 3.4,
    rough: 0.72,
    cavity: 0.8,
    contrast: 1.1,
    vertexColors: true,
  });
export const wood = () =>
  matter({
    layer: 'wood',
    tint: '#86603f',
    size: 1.5,
    by: 'local',
    bump: 1.8,
    rough: 0.7,
    cavity: 0.9,
    contrast: 1.2,
    vertexColors: true,
  });
/** `below`: a rope that runs over a wheel is not to be seen above the wheel's middle. */
export const string = (below?: number) => {
  const m = matter({
    layer: 'rope',
    by: 'uv',
    size: 0.55,
    tint: '#b08c60',
    bump: 0.9,
    rough: 0.78,
    cavity: 0.8,
    contrast: 1.2,
  });
  if (below !== undefined) {
    m.maskNode = positionWorld.y.lessThan(below);
    m.maskShadowNode = positionWorld.y.lessThan(below);
  }
  return m;
};
export const pan = () =>
  matter({
    layer: 'copper',
    tint: '#a0694c',
    size: 1.3,
    contrast: 1.5,
    by: 'local',
    rough: 0.55,
    bump: 1.3,
    wet: 0.1,
  });
export const pebble = () =>
  matter({
    layer: 'shorestone',
    tint: '#8d7468',
    size: 1.2,
    rough: 0.62,
    contrast: 0.9,
    bump: 1.2,
    by: 'local',
    vertexColors: true,
  });
