/** Under the big ones' feet, in grey blocks. What may be stood on is in level.ts. */
// @ts-nocheck
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three/webgpu';
import { length, smoothstep, uniform, uv } from 'three/tsl';
import type { Frame } from '../../../core/frame';
import { clamp, mix } from '../../../core/math';
import type { World } from '../../../core/world';
import { STAMPED } from '../../../rules/clay/hand';
import { FAR, LIME, MID, WALK, giant, kit } from '../grey-blocks';
import { greyLight, ground, joinStill, ledgeLine } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

const BITS = 14;
/** The shadow under one foot, on the ground: faint and wide while it is high, small, dark and sharp just before and while it falls. */
function blob(root) {
  const dark = uniform(0),
    edge = uniform(0),
    m = new MeshBasicNodeMaterial({ color: '#000000', transparent: true, depthWrite: false });
  m.opacityNode = smoothstep(1, edge, length(uv().sub(0.5).mul(2))).mul(dark);
  const q = new Mesh(new PlaneGeometry(2, 2), m);
  q.rotation.x = -Math.PI / 2;
  q.position.set(0, 0.08, 0.1);
  root.add(q);
  return { q, dark, edge };
}

export const feet: Place = {
  ...level.level,
  look: greyLight('#c2c2c2'),
  painting: {
    file: '',
    pos: [6.1, 2.6, 20.6],
    to: [6.1, 3.5, 0],
    fov: 29,
    act: 'run',
    at: [5.4, 0],
    pose(w) {
      w.t = 3.75;
    },
  },
  camera: { back: 18.5, up: 2.8, high: -0.9, fov: 28, stop: [-9.4, 18.2, 2.6, 6] },
  async build({ root, rest }) {
    const K = kit(root);
    ground(K, [[-14, 0.05], ...ledgeLine(level, 'flat'), [26, 0.05]], -7); // where they always tread, the ground is worn into a print
    for (const F of level.FEET) {
      K.add(new TorusGeometry(F.half * 1.06, 0.1, 10, 60), WALK, F.u, 0.0, 0.1, {
        r: [Math.PI / 2, 0, 0],
        s: [1, 0.86, 0.7],
      });
      K.add(new CylinderGeometry(F.half, F.half, 0.02, 48), 0.46, F.u, 0.0, 0.1, { s: [1, 1, 0.86], cast: false });
    }
    const HEEL = -1.5;
    const F = level.FEET.map((q, i) => {
      const g = new Group(),
        rock = new Group(),
        body = new Group(),
        toes = new Group(),
        G = kit(body),
        T = kit(toes),
        s = q.half / 1.5,
        z = -0.1;
      root.add(g);
      g.add(rock);
      rock.add(body);
      rock.position.z = HEEL; // it tips back on this, and his flat edge shows under its toes
      body.position.z = -HEEL;
      body.add(toes);
      g.position.x = q.u;
      G.add(new CylinderGeometry(1.5 * s, 1.62 * s, 0.3, 48), FAR, 0, 0.17, z, { s: [1, 1, 0.9] });
      G.boulder(FAR, 0, 0.8, z - 0.05, [1.72 * s, 0.85, 1.45], 3 + i, 0.05);
      const toe = [
        [-1.05, 0.46],
        [-0.1, 0.56],
        [0.95, 0.5],
      ].map(([dx, r]) => T.boulder(FAR, dx * s, 0.44, z + 1.12, [r * s, 0.42, 0.42], 4 + r, 0.05));
      for (const m of toe) ((m.userData.moves = true), (m.userData.x = m.position.x));
      G.tube(
        FAR,
        [
          [0, 0.8, z - 0.2],
          [0.15, 3.4, z - 0.5],
          [-0.25, 7, z - 0.9],
          [0.5, 15, z - 1.6],
        ],
        1.2 * s,
        { n: 40 },
      );
      for (const y of [1.9, 2.7])
        G.add(new TorusGeometry(1.18 * s, 0.14, 10, 44), MID, 0.08, y, z - 0.35, { r: [Math.PI / 2 + 0.1, 0, 0] });
      return { g, rock, body, toe };
    });
    await rest();
    // the ground goes on behind, and the rest of the herd stands on it, going the same way, pale with distance
    K.add(new BoxGeometry(120, 0.2, 38), 0.44, 3, -0.2, -21.5, { cast: false });
    for (const [x, z, s] of [
      [-9.5, -9, 1.5],
      [-2.5, -13, 1.7],
      [12.5, -10, 1.5],
      [20, -15, 1.9],
    ]) {
      K.tube(
        0.5,
        [
          [x, 0.6, z],
          [x + 0.3, 5 * s, z - 0.4],
          [x - 0.4, 22, z - 1],
        ],
        1.15 * s,
        { n: 30, cast: false },
      );
      K.boulder(0.5, x + 0.3 * s, 0.55 * s, z + 0.6, [1.7 * s, 0.7 * s, 1.35 * s], 3, 0.07, { cast: false });
    }
    giant(K, -22, -1, -52, 1.7, 0.42);
    giant(K, 8, -1, -64, 1.9, 0.44);
    giant(K, 40, -1, -58, 1.6, 0.42);
    await rest();
    // the crack he is making for
    K.slab(
      MID,
      [
        [14.9, -0.2],
        [15.2, 3],
        [16.3, 6.2],
        [19, 8.4],
        [28, 9],
        [28, -1],
      ],
      -0.9, // behind him: it must not hide him
      -3.6,
      [
        [
          [16.1, 0.03],
          [16.15, 1.7],
          [16.8, 3.4],
          [17.5, 2.2],
          [17.8, 0.05],
        ],
      ],
      { bevel: 0.3 },
    );
    K.add(new BoxGeometry(4.5, 5, 0.3), 0.04, 17, 2, -3.3);
    // the mouth he comes out of, from the rope lift: behind him, so that nothing hides him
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
    K.add(new BoxGeometry(3, 2.6, 0.2), 0.04, -7.3, 1.2, -2.8);
    for (const [x, y, z, h, s] of [
      [-4.6, 0, -1.8, 1.6, 2],
      [-1.6, 0, -2.0, 1.0, 5],
      [5.7, 0.05, -2.0, 1.1, 3],
      [11.4, 0, -2.2, 0.8, 4],
    ])
      K.plant(x, y, z, h, MID, s);
    K.boulder(0.05, 0.2, -1.5, 6, [2.1, 1.3, 1], 5);
    K.plant(12.6, -2.6, 6.3, 1.7, 0.05, 2);
    await rest();
    K.slab(
      0.4,
      [
        [-60, 1],
        [-34, 5],
        [-12, 2.4],
        [8, 6],
        [30, 2.2],
        [60, 5],
        [60, -6],
        [-60, -6],
      ],
      -40,
      -43,
    );
    await joinStill(root, rest);
    const grey = new MeshStandardNodeMaterial({ color: '#d8d8d8', roughness: 0.95 });
    const shade = level.FEET.map(() => blob(root)),
      dust = new InstancedMesh(new SphereGeometry(1, 8, 6), grey, 3 * BITS),
      at = new Matrix4();
    dust.frustumCulled = false;
    root.add(dust);
    /** what was stamped off him: pressed flat while it is stuck in the print, a round lump once it has been shaken loose */
    const pats = Array.from({ length: 6 }, (_, i) => {
      const g = new Group(),
        G = kit(g);
      G.boulder(LIME, 0, 0, 0, [0.42, 0.13, 0.42], 2 + i, 0.14);
      G.boulder(LIME, 0.3, -0.02, 0.2, [0.2, 0.09, 0.2], 7 + i, 0.14);
      g.visible = false;
      root.add(g);
      return g;
    });
    let beat = -1;
    /** how a foot holds itself: changes on the beat */
    function pose(w: World, i: number) {
      const { g, rock, body, toe } = F[i],
        p = level.step(w, i),
        under = w.flags.sole === i + 1 && p >= 1.66,
        gather = p >= level.WARN && p < level.FALL ? clamp((p - level.WARN) / 0.5, 0, 1) : 0,
        hit = p >= 1.66 && p < 1.95 ? Math.sin(((p - 1.66) / 0.29) * Math.PI) : 0;
      g.userData.wob = gather > 0.9 ? 0.07 * (Math.floor(w.t * 12) % 2 ? 1 : -1) : 0;
      body.scale.set(1 + 0.07 * hit, 1 - 0.12 * hit + 0.08 * gather, 1);
      rock.rotation.x = under ? -0.27 : -0.1 * gather; // toes up: it is about to
      toe.forEach((m, k) => {
        m.position.x = m.userData.x * (1 + 0.22 * gather + (under ? 0.2 : 0));
        m.position.y = 0.44 + 0.22 * gather + (under && k === 1 ? 0.16 : 0);
      });
    }
    function puff(w: World) {
      level.FEET.forEach((q, i) => {
        const a = (level.step(w, i) - 1.66) / 0.7;
        for (let k = 0; k < BITS; k++) {
          const side = k % 2 ? 1 : -1,
            far = 0.3 + ((k * 0.37) % 1),
            r = a >= 0 && a < 1 ? (0.08 + 0.09 * ((k * 0.61) % 1)) * (1 - a * a) : 0,
            go = 1 - (1 - clamp(a, 0, 1)) ** 2;
          at.makeScale(r, r * 0.8, r);
          at.setPosition(
            q.u + side * (q.half * 1.05 + 1.5 * far * go),
            0.1 + 1.3 * ((k * 0.23) % 1) * Math.sin(Math.PI * clamp(a, 0, 1) * 0.8),
            0.4 + 1.1 * ((k * 0.53) % 1),
          );
          dust.setMatrixAt(i * BITS + k, at);
        }
      });
      dust.instanceMatrix.needsUpdate = true;
    }
    return {
      update(w: World, f: Frame) {
        const isNew = f.beat !== beat;
        beat = f.beat;
        F.forEach(({ g }, i) => {
          const y = level.soleY(w, i),
            p = level.step(w, i),
            q = level.FEET[i],
            // how near the fall is: it grows through the warning, and lasts until the foot goes up again
            near = p < level.FALL ? clamp((p - level.WARN) / (level.FALL - level.WARN), 0, 1) : p < 2.5 ? 1 : 0,
            { q: m, dark, edge } = shade[i],
            r = q.half * mix(1.45, 1, near);
          if (isNew) pose(w, i);
          g.position.set(q.u + (g.userData.wob ?? 0), y, 0);
          g.rotation.z = 0.05 * clamp(y / 3, 0, 1);
          m.position.x = q.u;
          m.scale.set(r, 1.5, 1);
          dark.value = mix(0.3, 0.85, near * near);
          edge.value = mix(0.1, 0.9, near);
        });
        if (isNew) {
          puff(w);
          const left = w.chunks.filter((l) => l.state === 'taken' && l.shell === 'feet');
          pats.forEach((g, i) => {
            const l = left[i];
            g.visible = !!l;
            if (!l) return;
            const s = (l.n ?? 1) ** 0.33,
              loose = w.t - l.t >= STAMPED,
              wob = loose && f.beat % 8 < 2 ? 0.18 : 0; // it stirs: take me
            g.position.set(l.u, l.y + (loose ? 0.24 + wob * 0.2 : 0.04) * s, 0.35);
            if (loose) g.scale.set(0.9 - wob, 2.1 + 2 * wob, 0.9 - wob).multiplyScalar(s);
            else g.scale.set(1.5, 0.45, 1.3).multiplyScalar(s);
          });
        }
      },
    };
  },
};
