/** src/world/cave/index.ts: inside the rock, after L5: the rock (rock.ts), who looks in (eye.ts), the light past it (light.ts), what hangs and grows there (small.ts). */
// @ts-nocheck
import { Color, Mesh } from 'three/webgpu';
import type { Area, Look } from '../area';
import { shell, things } from './level';
import { EYE } from './draw';
import { face, deep, clay } from './rock';
import { U, shaft, dust, beamAt } from './light';
import { eye } from './eye';
import { small } from './small';
import { massOf } from '../mass';
const look: Look = {
  key: { dir: [-0.6, 0.55, 0.62], color: '#ffcf9c', power: 2.8 }, rim: { dir: [0.5, 0.5, 0.6], color: '#c08a9a', power: 0.5 }, sky: { up: '#b08070', down: '#b05a2c', power: 2.3, hero: 0.7 },
  env: { up: '#4a2a2a', mid: '#3a1c1c', down: '#200c0c', power: 0.6, cards: [{ dir: [-0.9, 0.4, 0.4], size: [0.4, 0.7], color: '#ffc070', power: 12 }, { dir: [0.15, 0.55, 0.8], size: [0.5, 0.25], color: '#b8c4ff', power: 7 }] },
  fog: { color: '#2a1012', near: 24, far: 70 }, back: '#1a090a', focus: { near: [8, 12.5], far: [19.8, 26], size: 0.017, moves: true }, bloom: { power: 0.5, from: 1.0 }, exposure: 0.92, vignette: 0.5,
};
export const area: Area = {
  id: 'cave', shell, things, zones: [], doors: [], start: { u: -3.6, y: 0.1 }, look,
  painting: { file: 'L5', pos: [...EYE.pos], to: [...EYE.to], fov: EYE.fov, act: 'peek' },
  camera: { back: 14.5, up: 1.3, high: 0.2, fov: 28, stop: [-8.4, 8.6, 0.4, 3] },
  build(k) {
    const base = { power: look.key.power, color: new Color(look.key.color) }; let lit = 0;
    const add = (g, m, o = {}) => { const q = Object.assign(new Mesh(g, m), { receiveShadow: true, frustumCulled: false, ...o }); k.root.add(q); return q; };
    add(face(), clay()); add(deep(), clay(true)); k.root.add(shaft(), dust()); const E = eye(k.root), S = small(k.root); (window as any).__cave = { eye: E, force: (n) => { E.S.force = n; }, U }; let sun; k.stage.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o; });
    return {
      // he is lit by the shaft when he stands in it, and by next to nothing when he does not: his light is changed here, and the rock's lamp put back in update()
      live(w, L) {
        const z = k.stage.camera.position.z; L.focus.near = [z - 9.2, z - 4.7]; L.focus.far = [z + 2.6, z + 8.8]; S.near.visible = z < 19; S.near.position.y = z < 16 ? -0.4 : 0; // the softness goes with the camera, which stands further back on a phone held upright
         const h = w.hero, m = massOf(w), y = h.y + 0.45 * (1 - 0.7 * h.squash), hid = m && m.shell === 'cave' && m.x < h.u && h.u - m.x < 1.5 && y < m.y + 1 ? 1 - Math.max(0, h.u - m.x - 1) * 2 : 0, to = Math.min(1, beamAt(h.u, y) * 2.6) * (1 - 0.75 * hid) * U.open.value; lit += (to - lit) * 0.25; L.key.power = 1.9 + 3.3 * lit; L.rim.power = 0.5 + 0.9 * lit; L.sky.hero = 0.62 + 0.2 * lit; },
      update(w, f) { sun.intensity = base.power; E.update(w, f); S.update(w, f); const h = w.hero, m = massOf(w); U.t.value = f.t; U.hero.value.set(h.u, h.y + 0.42, 0, 0.36); if (m && m.shell === 'cave') U.mass.value.set(m.x, m.y + m.r * 0.93, 0, m.r); else U.mass.value.x = 99; },
    };
  },
};
