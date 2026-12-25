/** How it looks. The shore at night, after ../../../../art/thumbsquish/look-1/L7.png. */
// @ts-nocheck
import { Color, Mesh } from 'three/webgpu';
import type { Place, Look } from '../place';
import { damp } from '../../../core/math';
import { biggestChunk, homeOf } from '../../level/cup';
import { bigOne, drifters, sprouts } from '../../life';
import { level, shell } from './level';
import { stand } from '../../materials/contact';
import { NAMES, NOW, lampAt } from './kit';
import { NIGHT, sky } from './sky';
import { rocks, solids, SEA } from './rock';
import { drops, froth, splashes, water } from './water';
import { raft } from './raft';
import { glow } from './glow';
import { wader } from './wader';
import { gear } from './gear';
import { ending } from './ending';
import { foreground } from '../../life/foreground';
import { CROWD } from '../../life/crowd';
import { smallLumps } from '../../life/small';
const look: Look = {
  key: { dir: [0.14, 0.7, -0.62], color: '#b4c9f4', power: 1.4 },
  rim: { dir: [-0.35, 0.75, 0.8], color: '#f1ecff', power: 1.9 },
  sky: { up: '#5a71a8', down: '#5f5a66', power: 2.0, hero: 1.5 },
  env: {
    up: '#0e1730',
    mid: '#22304f',
    down: '#05070d',
    power: 1,
    cards: [
      { dir: [0.1, 0.55, -0.8], size: [1.2, 0.25], color: '#a6c2f5', power: 6 },
      { dir: [-0.55, 0.62, 0.55], size: [0.3, 0.36], color: '#dbe6ff', power: 5 },
      { dir: [0.8, 0.7, -0.2], size: [0.25, 0.8], color: '#7fa0dd', power: 2.5 },
    ],
  },
  fog: { color: NIGHT, near: 24, far: 105 },
  back: NIGHT,
  focus: { near: [14.6, 18.6], far: [26, 50], size: 0.0135, moves: true },
  bloom: { power: 0.42, from: 0.75 },
  exposure: 1,
  vignette: 0.45,
};
/** What the ground throws back at him: at night, and near the light at the end. */
const COLD = new Color('#5f5a66'),
  WARM = new Color('#8a4a24'),
  ground = new Color();
export const shore: Place = {
  ...level,
  look,
  painting: { file: 'L7', pos: [4.7, 3.0, 21], to: [4.7, 2.62, 0], fov: 27, act: 'run' },
  camera: { back: 17, up: 2.2, high: 0.38, fov: 27, stop: [-6.4, 17.3, 2, 6] },
  async build(k) {
    const night = await sky(k.stage.renderer),
      stone = await rocks(k.rest);
    await k.rest();
    const sea = water(),
      foam = froth(solids);
    await k.rest();
    const wash = splashes(),
      float = raft(),
      lit = glow();
    await k.rest();
    k.root.add(night.root, stone.root, sea.root, foam.root, wash.mesh, float.root, lit.root);
    const big = wader(bigOne({ skin: 'jelly', seed: 3 })),
      at0 = [-3.1, -4.75, -24],
      s = 1.2;
    big.tilt = 0.13;
    big.sleepy = 0.3;
    let pace = 0;
    big.root.position.set(...at0);
    big.root.scale.setScalar(s);
    await k.rest();
    const plants = sprouts(
      [
        { x: -1.8, y: 0, z: -1.9, h: 1.5, seed: 2 },
        { x: 9.75, y: 0.68, z: -2.1, h: 1.2, seed: 4 },
        { x: 13.35, y: 1.18, z: -1.1, h: 1.6, seed: 6 },
        { x: 15.3, y: 1.2, z: -2, h: 1.2, seed: 8 },
        { x: 17.6, y: 3.6, z: -47, h: 3.6, seed: 9 },
        { x: 3.6, y: 0.4, z: -58, h: 4, seed: 10 },
        { x: 13.2, y: -0.6, z: -44, h: 2, seed: 3 },
      ],
      'jelly',
    );
    // the one that grows on the hanging ledge goes down with it
    const onHang = sprouts([{ x: 5.0, y: 4.1, z: -0.6, h: 0.72, seed: 5 }], 'jelly'),
      works = gear(stone.hang, onHang.root);
    k.root.add(works.root, foreground('shore'));
    await k.rest();
    const flies = drifters(
      [
        { x: 8.7, y: 4.9, z: -2.4, s: 1 },
        { x: 9.6, y: 4.2, z: -3.2, s: 0.8 },
        { x: 0.6, y: 3.1, z: -2.6, s: 0.9 },
        { x: 14.6, y: 4.3, z: -2.2, s: 1 },
      ],
      'glow',
    );
    for (const q of [plants, onHang]) q.root.traverse((m) => (m.castShadow = false)); // they glow
    const end = ending();
    const alive = [big, plants, flies, end, smallLumps(CROWD.shore)];
    k.root.add(...alive.map((q) => q.root));
    alive.push(onHang); // (it is in the works already)
    let warm = 0,
      last = '',
      wash0 = 9,
      wet = false;
    const splash = (x, z, p) => {
      wash.at0.value.set(x, 0, z, 0);
      sea.ring.value.set(x, z, 0, p);
      wash0 = 0;
    };
    return {
      update(w, f) {
        NOW.t.value = f.t;
        night.keep(f.t);
        NOW.two.value = f.beat / 12;
        stand(shell, w);
        float.update(w, f);
        works.update(w, f);
        lit.update(w, f);
        sea.update(w);
        const h = w.hero,
          m = biggestChunk(w, 'shore'),
          inn = !!m && m.y < SEA - 0.05;
        if (inn && !wet) splash(m!.x, 0.2, 0.5);
        wet = inn;
        const under = h.y < SEA ? 'in' : '';
        if (under && !last) splash(h.u, 0.2, 0.8);
        last = under;
        wash0 += f.dt;
        wash.mesh.visible = wash0 < 1.2;
        wash.at0.value.w = Math.floor(wash0 * 12) / 12;
        sea.ring.value.z = wash0;
        // it wades along the shore after him, a few slow steps at a time, and never comes back the same way while he is here
        const goal = Math.min(7, h.u * 0.55 - 3.1),
          go = goal - at0[0] > (pace > 0.05 ? 0.3 : 1.6) ? 0.7 : 0;
        pace = damp(pace, go, 0.9, f.dt);
        big.walk = pace;
        at0[0] += (big.speed ?? 0.65) * pace * s * f.dt;
        if (h.u < 0.5 && at0[0] > 3) at0[0] = -3.1;
        big.root.position.x = at0[0];
        sea.wader.value.set(at0[0], at0[2], pace, 0);
        lampAt.array[NAMES.indexOf('belly')].x = at0[0] - 0.4;
        // it is looking for him: it wanders, and now and then it finds him; when the light goes up it turns to that
        const t = f.t % 17,
          see = (x, y, z) => [(x - at0[0]) / s, (y - at0[1]) / s, (z - at0[2]) / s];
        big.look = homeOf(w) > 0 ? see(11.7, 3, 0) : t > 9 && t < 14 ? see(h.u, h.y + 0.6, 0) : null;
        for (const q of alive) q.update(w, f);
      },
      relight(w, l) {
        const d = k.stage.camera.position.z;
        l.focus.near = [d - 6.4, d - 2.5];
        l.focus.far = [d + 5, d + 29];
        /* sharp where he is, however far the camera stands */ const near =
          Math.max(0, 1 - Math.hypot(w.hero.u - 11.2, w.hero.y - 1.6) / 3.2) * 0.4 + 0.8 * homeOf(w);
        warm = damp(warm, near, 2, 1 / 60);
        l.sky.down = ground.lerpColors(COLD, WARM, Math.min(1, warm));
        l.bloom.power = look.bloom.power + 0.12 * warm;
      },
    };
  },
};
