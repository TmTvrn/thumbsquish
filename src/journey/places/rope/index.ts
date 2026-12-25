/** The rope lift, after L8: things that hang on ropes over wheels. A dish and a stone; a bridge and the little dish that lifts it; two dishes, one against the other.
 * What may be stood on is in level.ts, the land in land.ts, all that moves in gear.ts, plants and stones in dress.ts, the materials in clay.ts. */
// @ts-nocheck
import { MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { World } from '../../../core/world';
import type { Frame } from '../../../core/frame';
import { bigOne } from '../../life';
import { stand } from '../../materials/contact';
import { join } from '../../sculpt';
import { sky } from '../canyon/sky';
import { layChunks } from '../grey-place';
import type { Look, Place } from '../place';
import { bone, far, near, pebble } from './clay';
import { ropeCloth } from './cloth';
import { buildHelper } from '../../friends/helper';
import { guideOf } from './guide';
import { dress, FEET, stones } from './dress';
import { gear } from './gear';
import { highRoad } from './high';
import { clay, hills, mountain, rocks, shoulder, thorns } from './land';
import * as level from './level';
import { foreground } from '../../life/foreground';

/** The canyon's light, some hours on: the sun lower and more golden, the air thicker. */
const look: Look = {
  key: { dir: [-0.76, 0.5, 0.42], color: '#ffc78f', power: 4.7 },
  rim: { dir: [0.75, 0.3, -0.5], color: '#86a0c0', power: 0.9 },
  sky: { up: '#8792b8', down: '#94584c', power: 1.3, hero: 1.3 },
  env: {
    up: '#4a6a7c',
    mid: '#a98070',
    down: '#5a2a1e',
    power: 0.45,
    cards: [
      { dir: [-0.76, 0.5, 0.42], size: [0.5, 0.5], color: '#ffc488', power: 14 },
      { dir: [0.8, 0.4, 0.3], size: [0.8, 1.2], color: '#6f9cb8', power: 1.2 },
    ],
  },
  fog: { color: '#7b7078', near: 22, far: 88 },
  back: '#6e5a5c',
  focus: { near: [10.5, 14.5], far: [22, 50], size: 0.012 },
  bloom: { power: 0.25, from: 1.1 },
  exposure: 1,
  vignette: 0.5,
};
export const rope: Place = {
  ...level.level,
  look,
  painting: {
    file: 'L8',
    pos: [2.3, 4.5, 22.3],
    to: [2.3, 3.6, 0],
    fov: 28,
    act: 'effort',
    at: [2.95, 0],
    pose(w) {
      w.hero.size = 9;
      w.flags.lift = 1;
      w.groups.lift.dy = level.rises(9.6);
      w.hero.y = w.groups.lift.dy + 0.03;
      layChunks(w, 'rope', [
        [6.3, level.UP + 0.05, 'top'],
        [7.6, level.UP + 0.08, 'top'],
      ]);
    },
  },
  camera: { back: 24, up: 3.5, high: 0.4, fov: 27, stop: [-9.4, 39.2, 3.6, 13.8] },
  async build(k) {
    const { root, rest } = k,
      G = gear(root),
      { put } = G;
    await rest();
    const C = near(),
      ground = clay(FEET);
    await rest();
    const holes = rocks(),
      back = shoulder();
    put(join([...holes, back, G.lump]), C);
    // the ground has nothing under it to shade. In pieces, so that what is out of sight is not drawn
    for (const some of [
      ground.slice(0, 2),
      ground.slice(2, 3),
      ground.slice(3, 5),
      ground.slice(5, 6),
      ground.slice(6),
    ])
      put(join(some), C, root, false).frustumCulled = true;
    put(G.tongue, C, G.deck);
    await rest();
    // the dark behind the two ways through
    const night = new MeshBasicNodeMaterial({ color: '#0a0709' });
    for (const [x, y, z, w, h] of [
      [-7.5, 1, -2.75, 2.7, 3],
      [37, level.CREST + 0.95, -3.3, 3, 3.2],
    ]) {
      const q = put(new PlaneGeometry(w, h), night, root, false);
      q.position.set(x, y, z);
    }
    put(
      join([...thorns(2.4, 4.7, -4.4, 5, 1, 3), ...thorns(level.LIP + 0.3, level.DECK[1] - 0.3, -4.4, 15, 1.3, 7)]),
      bone(),
    );
    await rest();
    const waves = hills(),
      F = far();
    put(waves[0], F, root, false); // near enough for the horns' long shadows
    put(join([...waves.slice(1), mountain()]), F, root, false).receiveShadow = false;
    await rest();
    const [big, small] = stones(),
      P = pebble();
    put(big, P);
    put(small, P, root, false);
    await rest();
    const life = dress(ground, waves[0], back, holes, G.lump);
    await rest();
    const beast = bigOne({ skin: 'clay', seed: 3 });
    beast.root.position.set(31, 2.6, -32);
    beast.root.scale.setScalar(1.05);
    beast.root.rotation.y = Math.PI;
    beast.root.traverse((q) => {
      q.castShadow = false;
    });
    life.push(beast, ropeCloth(), buildHelper(guideOf, { lessons: ['throw', 'call'], wide: 1.45 }));
    for (const b of life) root.add(b.root);
    const air = sky(k.stage.renderer);
    root.add(...air.root);
    root.add(highRoad(), foreground('rope'));
    return {
      // the haze begins behind where he walks, however far back the eye stands
      relight(w, l) {
        const z = k.stage.camera.position.z;
        l.fog.near = z + 1;
        l.fog.far = z + 58;
      },
      update(w: World, f: Frame) {
        G.move(w);
        stand(level.shell, w);
        air.update(k.stage.camera.position, f.t);
        for (const b of life) b.update(w, f);
      },
    };
  },
};
