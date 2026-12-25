/** The top of the sleeper, late at night: one fights on its brow, and its three eyes are shut behind. With every blow of the stone more light shows in the cracks, and the eyes twitch. What may be stood on is in level.ts. */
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
import { LAMPS } from '../climb/clay';
import { lanterns } from '../climb/lamps';
import { EMBER, farClay, old } from './clay';
import { clouds, farHills, GROW, ground, hump, LIDS, lids, moon, MOON_NIGHT, mouthArch, pebbles } from './land';
import * as level from './level';
import { buildRig } from './rig';
import { foreground } from '../../life/foreground';

/** A cold moon from behind his shoulder, warm amber near the ground. */
const look: Look = {
  key: { dir: [-0.5, 0.7, 0.5], color: '#ccd8f6', power: 2.5 },
  rim: { dir: [0.7, 0.5, -0.5], color: '#8aa4e0', power: 2.6 },
  sky: { up: '#5f709c', down: '#3c3a4a', power: 1.9, hero: 1.5 },
  env: {
    up: '#1e2850',
    mid: '#3a3a5c',
    down: '#221f30',
    power: 0.5,
    cards: [
      { dir: [-0.5, 0.7, 0.5], size: [0.6, 0.5], color: '#dce6ff', power: 3.4 },
      { dir: [0.7, 0.5, 0.3], size: [0.7, 0.7], color: '#8093d6', power: 1.5 },
    ],
  },
  fog: { color: '#2c3050', near: 27, far: 95 },
  back: '#1c2340',
  focus: { near: [11, 16], far: [34, 72], size: 0.006 },
  bloom: { power: 0.42, from: 0.82 },
  exposure: 1.04,
  vignette: 0.4,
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
    root.add(...skyBox.root, foreground('crown'));
    await rest();

    // ---- its brow, the hump, the hole at the end; and its eyes, shut
    const B = old({ ember: true });
    put(join([ground(), hump(), mouthArch(), pebbles()]), B, root, true, true);
    await rest();
    const O = old({ lichen: 0.5, tile: 17 }),
      eyes = lids().map((g, i) => {
        const q = put(g, O);
        q.position.set(LIDS[i][0], LIDS[i][1], LIDS[i][4]);
        return q;
      });
    await rest();
    lanterns(GROW, O, root);
    const pale = new MeshBasicNodeMaterial({ vertexColors: true });
    pale.fog = false;
    const disc = put(moon(8.6), pale, root, false, true);
    disc.position.set(-9, 13.5, -62);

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
    let rounds = 0,
      struck = -9;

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

        // what the amber throws on the stone round it
        LAMPS[0].set(CAP.u, cap.position.y + 0.55, 0.3, cap.visible ? 1 : 0);
        LAMPS[1].set(DISH.u, dishY + 0.15, 0.45, 0.25 + (need > 0 ? 0.5 * Math.min(1, load / need) : 0));
        LAMPS[2].set(22.2, 1.3, -1.5, done ? 1 : 0.2);
        for (let i = 3; i < LAMPS.length; i++) {
          const q = GROW[i - 3];
          LAMPS[i].set(q[0], q[1] + q[3] * 0.8, q[2] + 0.4, 0.55 * q[3]);
        }

        // the hanging stone swings a little on twos, more the higher it is hoisted
        const fallen = w.flags.cr_fall ?? 0,
          sway = fallen || y < 1.5 ? 0 : 0.09 * Math.sin(Math.floor(w.t * 12) * 0.3) * (1 + (y - STONE.rest) * 0.3);
        stone.position.set(STONE.u + sway * 2, y, 0);
        stone.rotation.z = sway;
        ropeB.position.set(STONE.u + sway, y + 2.5, 0);
        ropeA.position.set(DISH.u, dishY - 0.05, 0);

        // the drop-zone shadow tightens as the stone rises
        const up = Math.max(0, Math.min(1, (y - STONE.rest) / STONE.hoist));
        shade.scale.set(1.12 - 0.16 * up, 1, 1.12 - 0.16 * up);

        if (f.beat === beat) return;
        beat = f.beat;
        const r = w.flags.cr_round ?? 0;
        if (r > rounds) struck = w.t;
        rounds = r;
        const since = w.t - struck,
          shock = Math.exp(-since * 2.2);
        // the light in the cracks flares with the blow and then stays, a little more each time
        EMBER.value = Math.min(1.2, r / 3 + (r ? 0.5 * shock : 0));
        eyes.forEach((q, i) => {
          q.rotation.z = 0.09 * shock * Math.sin(since * 23 + i * 2);
          q.position.y = LIDS[i][1] + 0.07 * Math.sin(w.t * 1.2 + i * 0.4) + 0.3 * shock * Math.cos(since * 17 + i);
        });
        cups.forEach(({ g, full }, i) => {
          g.visible = i < need;
          g.position.set(DISH.u + (i - (need - 1) / 2) * 0.7, dishY - 0.76, 0.85);
          full.visible = i < load;
        });
      },
    };
  },
};
