/** The top of the sleeper, for real: moon-chalk limestone with seafoam-teal lichen, dark banded slate rig & cratered stone, braided hemp rope, warm amber dish accents & rising cap, under crisp moonlight. What may be stood on is in level.ts. */
// @ts-nocheck
import { CircleGeometry, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { length, mix, smoothstep, uv, vec2 } from 'three/tsl';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { mindOf } from '../../../rules/mind';
import { beastView } from '../../beast/draw';
import { stand } from '../../materials/contact';
import { rgb } from '../../materials/living';
import { join } from '../../sculpt';
import { sky } from '../canyon/sky';
import type { Look, Place } from '../place';
import { CROWN_LAMPS, chalk, farClay } from './clay';
import { MOON_NIGHT, clouds, farHills, ground, hump, mounds, mouthArch, pebbles } from './land';
import * as level from './level';
import { PULLEY, buildRig } from './rig';

/** Crisp silver-blue moonlight over deep midnight indigo, keeping the moon-chalk top clean and the boss fight readable at a glance. */
const look: Look = {
  key: { dir: [0.42, 0.74, 0.54], color: '#d6e4ff', power: 2.85 },
  rim: { dir: [-0.68, 0.52, -0.52], color: '#8eb2f0', power: 2.6 },
  sky: { up: '#546da6', down: '#272c40', power: 1.85, hero: 1.45 },
  env: {
    up: '#1e2c54',
    mid: '#2c3d68',
    down: '#1c2030',
    power: 0.52,
    cards: [
      { dir: [0.42, 0.74, 0.54], size: [0.65, 0.55], color: '#dce8ff', power: 3.4 },
      { dir: [-0.68, 0.5, 0.25], size: [0.7, 0.65], color: '#7fa0df', power: 1.5 },
    ],
  },
  fog: { color: '#142144', near: 28, far: 96 },
  back: '#0f1a38',
  focus: { near: [11, 16], far: [34, 72], size: 0.006 },
  bloom: { power: 0.42, from: 0.82 },
  exposure: 1.02,
  vignette: 0.36,
};

export const crown: Place = {
  ...level.level,
  look,
  painting: { file: '', pos: [6.5, 5, 33], to: [6.5, 3.8, 0], fov: 28, act: 'run', at: [-3, 0] },
  camera: { back: 29.5, up: 4.9, high: 0.2, fov: 27, stop: [-9.4, 23.4, 4.9, 7.5] },
  async build({ root, rest, stage }) {
    const put = (g, m, to = root, cast = true, whole = false) => {
      const q = new Mesh(g, m);
      q.castShadow = cast;
      q.receiveShadow = true;
      q.frustumCulled = !whole;
      to.add(q);
      return q;
    };
    const { STONE, DISH, CAP } = level;

    // ---- midnight sky with subtle silver moonlight
    const skyBox = sky(stage.renderer, MOON_NIGHT);
    root.add(...skyBox.root);
    await rest();

    // ---- moon-chalk ground, sleeper brow mounds, carved hump, exit arch, and crumbs
    const CH = chalk({ lichen: 1 }),
      CH_SOFT = chalk({ lichen: 0.35, tint: '#cbc8c0' });
    put(join([ground(), hump(), mouthArch(), pebbles()]), CH, root, true, true);
    await rest();
    put(mounds(), CH_SOFT, root, false, true);

    // dark exit cave throat behind the fold gate (warms gently once opened)
    const throat = new MeshBasicNodeMaterial();
    throat.colorNode = mix(
      rgb('#4a3328'),
      rgb('#0b0e1a'),
      smoothstep(0.08, 0.78, length(uv().sub(0.5).mul(2).sub(vec2(0, -0.5)))),
    );
    put(new CircleGeometry(1.55, 28), throat, root, false).position.set(22.2, 0.92, -2.25);

    // distant indigo night hills and soft clay clouds
    const hills = farHills();
    if (hills.attributes.band) hills.deleteAttribute('band');
    if (hills.attributes.uv) hills.deleteAttribute('uv');
    put(hills, farClay('#192544'), root, false, true);
    put(clouds(), farClay('#1f2d52'), root, false, true);
    await rest();

    // ---- rigged frame, pulleys, braided ropes, cratered stone, dish & cups, amber cap, fold gate
    const { stone, shade, dish, cups, ropeA, ropeB, cap, fold } = buildRig(root, put);
    await rest();

    const beast = beastView(root);
    let beat = -1,
      sq = 0,
      v = 0;
    const string = (m, y0, y1) => {
      m.position.y = (y0 + y1) / 2;
      m.scale.y = Math.max(0.01, y1 - y0);
    };

    return {
      update(w: World, f: Frame) {
        stand(level.shell, w);
        skyBox.update(f.cam, w.t);
        beast.update(w, f, level.lairOf(w));

        const G = w.groups.seesaw,
          y = level.stoneY(w),
          dishY = DISH.y + (G?.dy ?? 0),
          done = level.isDone(w),
          need = done ? 0 : level.needOf(w),
          load = level.inDish(w) ?? 0;

        dish.position.set(DISH.u, dishY, 0);
        fold.position.y = w.groups.fold?.dy ?? 0;

        for (const e of f.events)
          if (e.id === 'crowncap' && (e.type === 'dip' || e.type === 'bounce')) v += e.type === 'dip' ? 9 : -9;
        v += (-160 * sq - 7 * v) * f.dt;
        sq = Math.max(-0.35, Math.min(0.55, sq + v * f.dt));

        const t = w.things.find((q) => q.def.id === 'crowncap'),
          d = mindOf(w).spring?.id === 'crowncap' ? 0.35 : 0;
        cap.visible = !!t && t.y > -2;
        if (t) cap.position.set(CAP.u, t.y + 0.35 - 0.4, 0);
        cap.scale.set(1 + 0.35 * (sq + d), 1 - sq - d, 1 + 0.35 * (sq + d));

        // warm amber accent light on the surrounding moon-chalk (cap, dish, exit mouth)
        CROWN_LAMPS[0].set(CAP.u, cap.visible ? cap.position.y + 0.55 : -99, 0.3, cap.visible ? 1.15 : 0);
        CROWN_LAMPS[1].set(DISH.u, dishY + 0.15, 0.45, 0.42 + (need > 0 ? 0.38 * Math.min(1, load / need) : 0));
        CROWN_LAMPS[2].set(22.2, 1.3, -1.5, done ? 0.95 : 0.2);

        // the hanging stone swings a little on twos, more the higher it is hoisted
        const fallen = w.flags.cr_fall ?? 0,
          sway = fallen || y < 1.5 ? 0 : 0.09 * Math.sin(Math.floor(w.t * 12) * 0.3) * (1 + (y - STONE.rest) * 0.3);
        stone.position.set(STONE.u + sway * 2, y, 0);
        stone.rotation.z = sway;
        string(ropeB.children[0], y + 2.55, PULLEY);
        ropeB.position.set(STONE.u + sway, 0, 0);
        for (const m of ropeA.children) string(m, dishY, PULLEY);
        ropeA.position.x = DISH.u;

        // the drop-zone shadow tightens as the stone rises
        const up = Math.max(0, Math.min(1, (y - STONE.rest) / STONE.hoist));
        shade.scale.set(1.12 - 0.16 * up, 1, 1.12 - 0.16 * up);

        if (f.beat === beat) return;
        beat = f.beat;
        cups.forEach(({ g, full }, i) => {
          g.visible = i < need;
          g.position.set(DISH.u + (i - (need - 1) / 2) * 0.7, dishY - 0.76, 0.85);
          full.visible = i < load;
        });
      },
    };
  },
};
