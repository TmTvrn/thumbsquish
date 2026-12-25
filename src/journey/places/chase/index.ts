/** The chase, in grey blocks but for the rock at its end (rock.ts, nook.ts). What may be stood on is in level.ts. */
// @ts-nocheck
import { Color, Group, SphereGeometry } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { clamp, damp, mix } from '../../../core/math';
import { mindOf } from '../../../rules/mind';
import { beastView } from '../../beast/draw';
import { BOUNCE, DARK, FAR, MID, WALK, giant, kit } from '../grey-blocks';
import { greyLight, ground, joinStill, ledgeLine } from '../grey-place';
import { boulder, strand } from '../../sculpt';
import { stand } from '../../materials/contact';
import type { Place } from '../place';
import * as level from './level';
import { nook } from './nook';

/** The grey blocks, but the round ones made of fewer pieces: most of them are far away, or as small as a thumb. */
function coarse(root) {
  const K = kit(root),
    round = (g, x, y, z, s, seed = 1, rough = 0.16, o = {}) =>
      K.add(
        boulder(1, { seed, rough: rough * 0.9, scale: 1.3, detail: o.detail ?? 22 }).deleteAttribute('band'),
        g,
        x,
        y,
        z,
        { s, ...o },
      );
  return {
    ...K,
    boulder: round,
    plant(x, y, z, h, g = MID, seed = 1) {
      const n = 3 + (seed % 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n - 0.4) * 1.5 + 0.2 * Math.sin(seed * 7 + i),
          k = h * (0.65 + 0.35 * Math.abs(Math.sin(seed * 3 + i * 2))),
          tip = [x + Math.sin(a) * k * 0.7, y + k, z + 0.2 * Math.cos(i * 3)];
        K.add(
          strand([[x, y - 0.1, z], [x + Math.sin(a) * k * 0.2, y + k * 0.6, z], tip], 0.045 + 0.02 * h, { sides: 7 }),
          g,
        );
        round(g, ...tip, [0.16 * h ** 0.5, 0.22 * h ** 0.5, 0.16 * h ** 0.5], seed + i, 0.1, { detail: 14 });
      }
    },
  };
}
/** While he is in the hole the sun outside goes down behind the big one: low, warm, from the left. [as it is, in there] */
const c2 = (a, b) => [new Color(a), new Color(b), new Color()],
  LIGHTS = {
    back: c2('#c9906a', '#c98450'),
    key: c2('#ffb67c', '#ffb574'),
    rim: c2('#ff8f52', '#ff9a4e'),
    up: c2('#dcc0b4', '#ffd9b8'),
    down: c2('#74483c', '#5c3a38'),
  };

export const chase: Place = {
  ...level.level,
  look: greyLight('red'),
  painting: { file: '', pos: [8, 3.4, 27], to: [8, 3, 0], fov: 28, act: 'run', at: [2, 1.5] },
  camera: { back: 21, up: 2.7, high: 0.3, fov: 27, stop: [-9.4, 111, 2.7, 7] },
  async build({ root, rest, stage }) {
    const K = coarse(root);
    const { ROCKS, STUMPS, CAP, CRACK } = level;
    ground(
      K,
      [
        [-16, 0],
        ...ledgeLine(level, 'plain').slice(1, -1),
        [CRACK.u - 6.4, 0],
        [CRACK.u - 6.2, -0.07],
        [CRACK.u - 1, -0.07],
      ],
      -14,
      1.6,
      -5,
    );
    // the rocks: pale tops to stand on, soft sides
    for (const r of ROCKS.filter((q) => !STUMPS.includes(q))) {
      const h = r.top;
      K.slab(
        WALK,
        [
          [r.u0, -0.3],
          [r.u0, h],
          [(r.u0 + r.u1) / 2, h],
          [r.u1, h],
          [r.u1, -0.3],
        ],
        0.95,
        -1.0,
        [],
        { sharp: true, bevel: 0.14 },
      );
      // thumb marks on the face, so that it reads as a lump and not a box
      for (let x = r.u0 + 0.7, i = 0; x < r.u1 - 0.4; x += 1.5, i++)
        K.boulder(MID, x, h * 0.4, 0.93, [0.34, 0.22, 0.08], i + h, 0.2, { cast: false });
    }
    await rest();
    // the hole he comes out of, behind him
    K.slab(
      MID,
      [
        [-11, -0.2],
        [-10.6, 2.6],
        [-8.6, 4],
        [-6.4, 3.4],
        [-5.6, 1.6],
        [-5.5, -0.2],
      ],
      -0.95,
      -2.9,
      [
        [
          [-8.3, 0.04],
          [-8.4, 1.2],
          [-7.5, 2.1],
          [-6.5, 1.7],
          [-6.3, 0.9],
          [-6.3, 0.04],
        ],
      ],
      { bevel: 0.3 },
    );
    K.boulder(0.04, -7.3, 1.1, -3.1, [1.4, 1.5, 0.2], 2, 0.05);
    // far behind: a gully, and the big ones going by
    for (let i = 0; i < 17; i++) {
      const x = -14 + i * 7.3;
      K.boulder(DARK, x, -0.5, -9 - (i % 3) * 2, [3.4, 2.2 + 1.3 * Math.abs(Math.sin(i * 2.3)), 2], i, 0.14, {
        cast: false,
      });
    }
    await rest();
    giant(K, -6, -1, -55, 1.6, 0.44);
    giant(K, 52, -1, -62, 1.9, 0.46);
    for (const [x, z, h, s] of [
      [-4.6, -2.4, 1.4, 2],
      [13, -2.6, 1.0, 5],
      [25, -2.4, 0.8, 3],
      [42, -2.6, 1.3, 4],
      [57, -2.8, 0.9, 6],
      [72, -2.6, 1.2, 7],
      [86, -2.4, 0.9, 8],
      [94.6, -3.6, 1.4, 9],
    ])
      K.plant(x, 0, z, h, MID, s);
    K.slab(
      FAR,
      [
        [-60, 1],
        [-34, 5],
        [-12, 2.4],
        [8, 6],
        [30, 2.2],
        [56, 7],
        [84, 3],
        [120, 5],
        [150, 2],
        [150, -6],
        [-60, -6],
      ],
      -40,
      -43,
    );
    // one breath: overhanging grey perch after rock2, on a recessed back pillar
    const { BREATH, CHUTE } = level;
    K.slab(
      WALK,
      [
        [BREATH.u0, BREATH.y],
        [BREATH.u1, BREATH.y],
        [BREATH.u1 - 0.14, BREATH.y - 0.34],
        [BREATH.u0 + 0.14, BREATH.y - 0.34],
      ],
      0.86,
      -0.92,
      [],
      { bevel: 0.08, cast: false },
    );
    K.slab(
      MID,
      [
        [(BREATH.u0 + BREATH.u1) / 2 - 0.35, BREATH.y - 0.3],
        [(BREATH.u0 + BREATH.u1) / 2 + 0.35, BREATH.y - 0.3],
        [(BREATH.u0 + BREATH.u1) / 2 + 0.45, -0.3],
        [(BREATH.u0 + BREATH.u1) / 2 - 0.45, -0.3],
      ],
      -0.86,
      -1.45,
      [],
      { sharp: true, bevel: 0.06, cast: false },
    );
    // rolling shortcut: smooth downhill grey chute over the long bare stretch from rock3 to rock4
    K.slab(
      WALK,
      [
        ...CHUTE,
        ...CHUTE.slice()
          .reverse()
          .map(([x, y]) => [x, y - 0.34]),
      ],
      0.86,
      -0.88,
      [],
      { sharp: true, bevel: 0.08, cast: false },
    );
    for (const [px, py] of [
      [34.8, 2.75],
      [48.2, 1.55],
    ])
      K.slab(
        MID,
        [
          [px - 0.32, py - 0.25],
          [px + 0.32, py - 0.25],
          [px + 0.42, -0.3],
          [px - 0.42, -0.3],
        ],
        -0.86,
        -1.45,
        [],
        { sharp: true, bevel: 0.06, cast: false },
      );
    await joinStill(root, rest);
    const end = await nook(root, rest);
    await rest();
    // the amber cap
    const cap = new Group(),
      G = kit(cap);
    cap.position.set(CAP.u, 0, 0);
    root.add(cap);
    G.add(new SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), BOUNCE, 0, -0.05, 0, {
      s: [CAP.w / 2, 0.42, CAP.w / 2],
    });
    G.boulder(MID, 0, 0.02, 0, [CAP.w / 2 + 0.12, 0.09, CAP.w / 2 + 0.12], 3, 0.06);
    // the stumps: whole, or run through
    const stumps = STUMPS.map((r, n) => {
      const whole = new Group(),
        bits = new Group(),
        W = kit(whole),
        B = kit(bits),
        wide = r.u1 - r.u0;
      W.slab(
        WALK,
        [
          [0, -0.3],
          [0, r.top],
          [wide / 2, r.top],
          [wide, r.top],
          [wide, -0.3],
        ],
        0.95,
        -1.0,
        [],
        { sharp: true, bevel: 0.14 },
      );
      for (let i = 0; i < 5; i++)
        B.boulder(WALK, (wide * (i + 0.5)) / 5, 0.16, ((i * 2) % 3) * 0.6 - 0.7, [0.42, 0.3, 0.4], i + n, 0.25);
      for (const g of [whole, bits]) {
        g.position.x = r.u0;
        root.add(g);
      }
      return { r, whole, bits, since: 9 };
    });
    for (const q of stumps) await joinStill(q.whole, rest);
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
        L.fog.far = L.fog.near + mix(84, 32, k);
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
