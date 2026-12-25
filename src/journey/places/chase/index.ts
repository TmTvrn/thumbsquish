/** The chase, after E2a: across a red flat with salt pools, to the rock at its end (rock.ts, nook.ts). The land is in land.ts. What may be stood on is in level.ts. */
// @ts-nocheck
import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { clamp, damp, mix } from '../../../core/math';
import { mindOf } from '../../../rules/mind';
import { beastView } from '../../beast/draw';
import { stand } from '../../materials/contact';
import { matter } from '../../materials/matter';
import { boulder, join } from '../../sculpt';
import { sky } from '../canyon/sky';
import type { Look, Place } from '../place';
import { pebble } from '../rope/clay';
import {
  chuteGlaze,
  crumb,
  far,
  front,
  glaze,
  ground,
  hole,
  honey,
  humps,
  life,
  lump,
  lumps,
  near,
  overhead,
  pebbles,
  plain,
  pools,
  salt,
  SHADE,
  tower,
  TOWERS,
  water,
} from './land';
import * as level from './level';
import { nook } from './nook';
import { foreground } from '../../life/foreground';
import { CROWD } from '../../life/crowd';
import { smallLumps } from '../../life/small';

/** Early light, low from the left behind his back: gold on whatever faces it, a clear teal sky on the other side. */
const look: Look = {
  key: { dir: [-0.8, 0.46, 0.42], color: '#ffc88e', power: 4.2 },
  rim: { dir: [-0.4, 0.4, -0.8], color: '#ffb46c', power: 2.2 },
  sky: { up: '#9cc0b4', down: '#a45a3c', power: 1.25, hero: 1.25 },
  env: {
    up: '#6fae9e',
    mid: '#e0b48a',
    down: '#8a4028',
    power: 0.5,
    cards: [
      { dir: [-0.8, 0.46, 0.42], size: [0.5, 0.5], color: '#ffc080', power: 14 },
      { dir: [0.8, 0.5, 0.3], size: [0.8, 1.2], color: '#8fc4b4', power: 1.2 },
    ],
  },
  fog: { color: '#dcb58c', near: 24, far: 140 },
  back: '#dcb58c',
  focus: { near: [12, 16], far: [30, 90], size: 0.008 },
  bloom: { power: 0.32, from: 1.05 },
  exposure: 1,
  vignette: 0.35,
};
/** E2a's sky, on the canyon sky's grid */
const MORNING = {
  grid: [
    'fdf0c4 fdeebc f4deac c6d4ba 86c5b3 76c0b0 68b8aa',
    'feeeb6 fee6a8 f0d6a4 c2d2b8 88c6b1 7cc3b1 6cbaac',
    'fdd898 fbd08c f2d29c c2d0b2 96ccb4 88c6b2 78beae',
    'f8c480 f4c484 f0d09c cad3b2 a8ceb2 98c8b0 86c0ac',
    'edbc83 ecbf88 ecca98 d4d4b0 bccfb0 a8c9ae 98c0a8',
    'e7bd8c e6c08c e6caa0 dacdaa cccdae bcc6aa accaa8',
    'e2b484 e0b688 dfbc92 dabf98 d2c09c c8bc9c bcb89c',
    'dcaa7c dcaa7c dcac80 d8ae84 d4b088 ccac88 c4a888',
  ],
  lit: '#fbe6bc',
  shade: '#cfc4a0',
  warm: '#ffd88a',
  sun: [0.03, 0.02, 0.05],
  sunColor: '#fff0b8',
};
/** While he is in the hole the sun outside goes down behind the big one: low, warm, from the left. [as it is, in there] */
const c2 = (a, b) => [new Color(a), new Color(b), new Color()],
  LIGHTS = {
    back: c2('#dcb58c', '#c98450'),
    key: c2('#ffc88e', '#ffb574'),
    rim: c2('#ffb46c', '#ff9a4e'),
    up: c2('#9cc0b4', '#ffd9b8'),
    down: c2('#a45a3c', '#5c3a38'),
  };

export const chase: Place = {
  ...level.level,
  look,
  painting: { file: '../creature/E2a', pos: [97.5, 2.9, 20], to: [97.5, 2.6, 0], fov: 27, act: 'run', at: [95.4, 0] },
  camera: { back: 21, up: 2.7, high: 0.3, fov: 27, stop: [-9.4, 111, 2.7, 7] },
  async build({ root, rest, stage }) {
    const put = (g, m, to = root, cast = true, whole = false) => {
        const q = new Mesh(g, m);
        q.castShadow = cast;
        q.receiveShadow = true;
        q.frustumCulled = !whole;
        to.add(q);
        return q;
      },
      { STUMPS, CAP } = level,
      C = near(),
      F = far(),
      P = pebble();
    for (const g of ground(SHADE)) put(g, C, root, false);
    await rest();
    for (const g of front()) put(g, C, root, false);
    await rest();
    const tops = lumps();
    for (const g of tops) put(g, C);
    for (const g of overhead()) put(g, C);
    put(chuteGlaze(), glaze(), root, false);
    const den = hole();
    put(den, C);
    put(new PlaneGeometry(2.6, 2.8), new MeshBasicNodeMaterial({ color: '#0c0605' }), root, false).position.set(
      -7.35,
      1,
      -2.75,
    );
    await rest();
    put(plain(), F, root, false);
    const low = humps();
    for (const g of low) put(g, C, root, false);
    const wet = water();
    for (const back of [0, 1]) put(pools(back), wet, root, false, true).castShadow = false;
    root.add(
      salt(matter({ layer: 'shorestone', tint: '#e8d2c4', size: 0.5, rough: 0.3, by: 'local', vertexColors: true })),
    );
    await rest();
    const shapes = [tower(3, 15, 15), tower(8, 12, 12), tower(14, 17, 17)];
    shapes.forEach((g, k) => {
      const mine = TOWERS.filter((t) => t[0] === k),
        q = new InstancedMesh(g, F, mine.length),
        at = new Matrix4();
      mine.forEach(([, x, z, s, a], i) =>
        q.setMatrixAt(i, at.makeRotationY(a).scale({ x: s, y: s, z: s }).setPosition(x, -0.6, z)),
      );
      q.frustumCulled = false;
      root.add(q);
    });
    put(pebbles(), P, root, false);
    await rest();
    const alive = life(join(tops), join(low), den);
    alive.push(smallLumps(CROWD.chase));
    for (const b of alive) root.add(b.root);
    const air = sky(stage.renderer, MORNING);
    root.add(...air.root, foreground('chase'));
    await rest();
    const end = await nook(root, rest);
    await rest();
    // the amber cap
    const cap = new Group();
    cap.position.set(CAP.u, 0, 0);
    root.add(cap);
    put(
      boulder([CAP.w / 2 + 0.04, 0.62, CAP.w / 2], { seed: 4, rough: 0.03, scale: 0.9, detail: 28 }),
      honey(),
      cap,
    ).position.y = 0.02;
    // the stumps: whole, or run through
    const stumps = STUMPS.map((r, n) => {
      const whole = put(lump(r, n + 11, true), C),
        bits = new Group(),
        wide = r.u1 - r.u0;
      whole.position.x = bits.position.x = r.u0;
      root.add(bits);
      for (let i = 0; i < 5; i++)
        put(crumb(i + n), C, bits).position.set((wide * (i + 0.5)) / 5, 0.16, ((i * 2) % 3) * 0.6 - 0.7);
      return { r, whole, bits, since: 9 };
    });
    await rest();
    const beast = beastView(root);
    let sq = 0,
      v = 0,
      inside = 0;
    const turn = (k, q) => LIGHTS[k][2].lerpColors(LIGHTS[k][0], LIGHTS[k][1], q);
    return {
      relight(w, L) {
        const k = inside;
        // on an upright phone the camera stands further back: the haze begins behind him all the same
        L.fog.near = Math.max(26 - 12 * k, stage.camera.position.z + mix(4, 1.5, k));
        L.fog.far = L.fog.near + mix(118, 32, k);
        L.back = L.fog.color = turn('back', k);
        L.key.color = turn('key', k);
        L.key.dir = [-0.86, mix(0.36, 0.44, k), mix(0.5, 0.42, k)];
        L.key.power = mix(3.9, 5, k);
        L.rim.color = turn('rim', k);
        L.rim.dir = [mix(0.6, -0.82, k), mix(0.5, 0.42, k), mix(-0.7, -0.5, k)];
        L.rim.power = mix(2.6, 9, k);
        L.sky.up = turn('up', k);
        L.sky.down = turn('down', k);
        L.sky.power = mix(0.9, 0.65, k);
        L.vignette = mix(0.2, 0.5, k);
      },
      update(w: World, f: Frame) {
        inside = damp(inside, w.flags.chase_in ? 1 : 0, 4, f.dt);
        stand(level.shell, w);
        end.update(w, f);
        air.update(stage.camera.position, f.t);
        for (const b of alive) b.update(w, f);
        for (const q of stumps) {
          const broke = !!w.flags[`chase_broke_${q.r.id}`];
          q.since = broke ? q.since + f.dt : -f.dt;
          q.whole.visible = !broke;
          q.bits.visible = broke;
          // the bits fly on ahead of it and come down, on twos
          const t = Math.floor(clamp(q.since / 0.6, 0, 1) * 7) / 7;
          q.bits.children.forEach((m, i) => {
            m.userData.x ??= m.position.x;
            m.position.x = m.userData.x + t * (0.6 + 0.7 * i);
            m.position.y = 0.16 + (1.2 + 0.5 * (i % 3)) * 4 * t * (1 - t);
            m.rotation.z = -t * (2 + i);
          });
        }
        beast.update(w, f, level.lairOf(w));
        for (const e of f.events)
          if (e.id === 'chasecap' && (e.type === 'dip' || e.type === 'bounce')) v += e.type === 'dip' ? 9 : -9;
        v += (-160 * sq - 7 * v) * f.dt;
        sq = Math.max(-0.35, Math.min(0.55, sq + v * f.dt));
        const d = mindOf(w).spring?.id === 'chasecap' ? 0.35 : 0;
        cap.scale.set(1 + 0.35 * (sq + d), 1 - sq - d, 1 + 0.35 * (sq + d));
      },
    };
  },
};
