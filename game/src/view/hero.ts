/** src/view/hero.ts: Thumbsquish as he stands today, borrowed from his acting test. The hero agent makes him really act in here. */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardNodeMaterial, IcosahedronGeometry, Vector3 } from 'three/webgpu';
import { loadSculpt } from '../../../thumbsquish/src/load.js';
import { makeDetail, makePrints } from '../../../thumbsquish/src/detail.js';
import { clayMaterial, U, upload } from '../../../thumbsquish/src/clay.js';
import { solve, eyeInfo, tailAxis } from '../../../thumbsquish/src/rig.js';
import { perform, fill, base, LOOP } from '../../../thumbsquish/src/act.js';
import { EYES, REF_YAW, clamp } from '../../../thumbsquish/src/rigdef.js';
import { scaleOf } from '../sim/tune';
import { LIGHT } from './stage';

const MODEL = 0.2;
export async function createHeroView(stage, w) {
  const S = await loadSculpt(), geo = new BufferGeometry(), at = (n, a, s, norm = false) => geo.setAttribute(n, new BufferAttribute(a, s, norm));
  at('position', S.position, 3); at('normal', S.normal, 3); for (const [n, a, norm] of [['data', S.data, true], ['ids', S.ids], ['boneA', S.boneA], ['boneB', S.boneB], ['limb', S.limb], ['wA', S.wA, true], ['wB', S.wB, true], ['mark', S.mark, true]]) at(n, a, 4, !!norm);
  geo.setIndex(new BufferAttribute(S.index, 1));
  const mesh = new Mesh(geo, clayMaterial(makeDetail(), await makePrints())); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; stage.scene.add(mesh);
  U.key.value = LIGHT.key.dir; U.rim.value = LIGHT.rim.dir; U.keyI.value = 1.5; U.ambI.value = 0.34; U.fillI.value = 0.16; U.rimI.value = 1.5; U.detail.value = 0.22; U.keyC.value.set(1, 0.85, 0.66);
  const COS = EYES.map((e) => Math.sqrt(1 - (e.open / e.rb) ** 2)), show = perform(), vec = new Float64Array(show.n), P = base(); let beat = -1, yaw = 0.5;
  const lumpGeo = new IcosahedronGeometry(0.26, 3), lm = new MeshStandardNodeMaterial({ color: 0xacc202, roughness: 0.7 }), pool = [];
  return {
    update(w, f) {
      const h = w.hero, sh = w.level.shells[h.shell], k = MODEL * scaleOf(h.size); mesh.position.copy(stage.onStage(sh, h.u, h.y, h.r)); mesh.scale.setScalar(k);
      yaw += (h.face * 0.55 - yaw) * (1 - Math.exp(-f.dt * 9));
      if (f.beat !== beat || f.dt === 0) {
        beat = f.beat; const run = Math.min(1, Math.abs(h.vx) / 5); fill(P, show.at((f.t + 15) % LOOP, vec)); P.yaw = -REF_YAW + yaw; P.lean = 0; P.side = -h.face * run * 0.16;
        P.sy = clamp(1 - 0.55 * h.squash + (h.on ? 0.04 * Math.sin(f.t * 20) * run : clamp(h.vy * 0.03, -0.12, 0.3)), 0.35, 1.5); P.y = 0;
        solve(P); const q = (x) => { const s = Math.sin(beat * x) * 43758.5453; return (s - Math.floor(s)) * 6.2832; }; U.boil.value.set(q(12.9898), q(78.233), q(37.719), 0.003); U.contact.value.set(P.x, P.z, 1.12, 0); U.tail.value.set(...tailAxis, 0.6);
        upload(eyeInfo, COS, P.eye.map((e) => 1 + clamp(e.pupil, -0.84, 0.65)), P.eye.map((e) => e.ball));
      }
      while (pool.length < w.lumps.length) { const m = new Mesh(lumpGeo, lm); m.castShadow = m.receiveShadow = true; stage.pot.add(m); pool.push(m); }
      pool.forEach((m, i) => { const l = w.lumps[i]; m.visible = !!l && l.shell === stage.cam.shell; if (!l) return; const s = w.level.shells[l.shell], a = l.u * s.side; m.position.set(l.r * Math.sin(a), l.y + 0.1, l.r * Math.cos(a)); const v = l.state === 'stuck' ? 0.6 : 1; m.scale.set(1.35 / Math.sqrt(v) * 1.1, v, 1.2); m.rotation.y = a; });
    },
  };
}
