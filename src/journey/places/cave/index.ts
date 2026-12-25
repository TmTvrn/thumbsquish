/** Inside the rock, after L5: the rock (rock.ts), who looks in (eye.ts), the light past it (light.ts), what hangs and grows there (small.ts). */
// @ts-nocheck
import { Color, Mesh } from 'three/webgpu';
import type { Place, Look } from '../place';
import { level, shell, isWatched } from './level';
import { EYE } from './draw';
import { face, deep, clay, shelves } from './rock';
import { U, SOURCE, LEAN, shaft, dust, beamAt } from './light';
import { eye } from './eye';
import { small } from './small';
import { below } from './below';
import { caveLife } from './life';
import { biggestChunk } from '../../level/cup';
import { join } from '../../sculpt';
import { stand } from '../../materials/contact';
import { bulkOf } from '../../../rules/tuning';
import { foreground } from '../../life/foreground';
const look: Look = {
  key: { dir: [-0.6, 0.55, 0.62], color: '#ffcf9c', power: 3.1 },
  rim: { dir: [-0.93, 0.32, -0.12], color: '#ff9a48', power: 1.1 },
  sky: { up: '#b08070', down: '#b05a2c', power: 1.5, hero: 0.45 },
  env: {
    up: '#4a2a2a',
    mid: '#3a1c1c',
    down: '#200c0c',
    power: 0.5,
    cards: [
      { dir: [-0.9, 0.4, 0.4], size: [0.4, 0.7], color: '#ffc070', power: 12 },
      { dir: [0.15, 0.55, 0.8], size: [0.5, 0.25], color: '#b8c4ff', power: 7 },
    ],
  },
  fog: { color: '#2a1012', near: 24, far: 70 },
  back: '#1a090a',
  focus: { near: [8, 12.5], far: [19.8, 26], size: 0.017, moves: true },
  bloom: { power: 0.4, from: 1.1 },
  exposure: 0.92,
  vignette: 0.7,
};
export const cave: Place = {
  ...level,
  look,
  painting: { file: 'L5', pos: [...EYE.pos], to: [...EYE.to], fov: EYE.fov, act: 'peek' },
  camera: { back: 14.5, up: 1.3, high: 0.2, fov: 28, stop: [-8.4, 8.6, -2.2, 3] },
  async build(k) {
    const base = { power: look.key.power, color: new Color(look.key.color) };
    let lit = 0;
    const add = (g, m, o = {}) => {
      const q = Object.assign(new Mesh(g, m), { receiveShadow: true, frustumCulled: false, ...o });
      k.root.add(q);
      return q;
    };
    const C = clay();
    add(await face(k.rest), C);
    add(join(shelves()), C);
    await k.rest();
    add(deep(), clay(true));
    await k.rest();
    k.root.add(shaft(), dust(), foreground('cave'));
    await k.rest();
    const S = small(k.root),
      B = below(k.root),
      CL = caveLife(k.root),
      said = [];
    await k.rest();
    let shake = 9,
      beat = -1;
    const E = eye(k.root, (p) => {
      said.push(p);
      S.shed(Math.round(14 + 40 * p * p));
      shake = 0;
    });
    (window as any).__cave = { eye: E, U };
    const { sun, rim } = k.stage.lamps;
    return {
      // he is lit by the shaft when he stands in it, and by next to nothing when he does not: his light is changed here, and the rock's lamp put back in update()
      relight(w, L) {
        const z = k.stage.camera.position.z;
        L.focus.near = [z - 9.2, z - 4.7];
        L.focus.far = [z + 2.6, z + 8.8];
        S.near.visible = z < 19 && w.hero.y > -1.2;
        S.near.position.y = z < 16 ? -0.4 : 0; // the softness goes with the camera, which stands further back on a phone held upright
        const h = w.hero,
          m = biggestChunk(w, 'cave'),
          y = h.y + 0.45 * (1 - 0.7 * h.squash),
          hid =
            m && m.n > 3 && h.size < 4 && m.x < h.u && h.u - m.x < 1.5 && y < m.y + 1
              ? 1 - Math.max(0, h.u - m.x - 1) * 2
              : 0,
          to = Math.min(1, beamAt(h.u, y) * 2.6) * (1 - 0.75 * hid) * U.open.value;
        lit += (to - lit) * 0.25;
        L.key.power = 1.7 + 4 * lit;
        L.rim.power = 1.1 + 3.6 * lit;
        L.sky.hero = 0.42 + 0.15 * lit;
      },
      update(w, f) {
        sun.intensity = base.power;
        rim.intensity = 0.25;
        if (f.beat !== beat) {
          // while it looks, its light swings onto him and reaches as far as he is: out of the light is out of its sight
          beat = f.beat;
          const on = isWatched(w) && w.hero.shell === 'cave',
            L = U.lean.value,
            x = on ? w.hero.u - SOURCE.x : LEAN.x,
            y = on ? w.hero.y + 0.4 - SOURCE.y : LEAN.y,
            n = Math.hypot(x, y);
          L.x += (x / n - L.x) * 0.45;
          L.y += (y / n - L.y) * 0.45;
          L.normalize();
          U.reach.value += ((on ? 7 : 2.5) - U.reach.value) * 0.45;
          U.power.value += ((on ? 1.45 : 1) - U.power.value) * 0.45;
        }
        E.update(w, f);
        S.update(w, f);
        B.update(w, f);
        CL.update(w, f);
        for (const power of said.splice(0))
          w.events.push({ type: 'land', id: 'giant', shell: 'cave', u: -7, y: 0, power });
        shake += f.dt;
        k.root.position.y = shake < 0.5 ? -0.02 * Math.exp(-shake * 9) * Math.cos(shake * 40) : 0;
        const h = w.hero,
          m = biggestChunk(w, 'cave');
        U.t.value = f.t;
        stand(shell, w);
        {
          const b = bulkOf(h.size);
          U.hero.value.set(h.u, h.y + 0.42 + 0.1 * b, 0, 0.36 + 0.26 * b);
        }
        if (m) U.mass.value.set(m.x, m.y + m.r * 0.93, 0, m.r);
        else U.mass.value.x = 99;
      },
    };
  },
};
