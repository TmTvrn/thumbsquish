/** The Morning After: the canyon's own clay at the first light there is, and everybody he met on the way. They are the same puppets as in their own places. */
// @ts-nocheck
import { Color, CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, SphereGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { beastView } from '../../beast/draw';
import { IDLE, set } from '../../beast/rules';
import { buildCrust, createCrustState } from '../../friends/crust';
import { buildHelper, createHelperState } from '../../friends/helper';
import { drifters } from '../../life/drifters';
import { nest } from '../../life/hollows';
import { hide } from '../../materials/living';
import { bigFoot, nameIn } from '../../title';
import { homeOf } from '../../level/cup';
import { morning } from '../../worlds/rock';
import { dice } from '../../sculpt';
import { burrFigure } from '../../felt/burr-shape';
import { small, wee } from '../../salt/small';
import { drawLeaves } from '../../wax/leaves';
import { drawSlow } from '../../wax/slow-one';
import { dressed } from '../../worlds/world';
import {
  BIG,
  burrAt,
  BURR,
  CUP,
  endOf,
  footAt,
  footOf,
  GONE,
  groundOf,
  ID,
  letterAt,
  level,
  OLD,
  sunOf,
} from './level';
const { float, normalView, smoothstep, uniform, vec3 } = TSL as any;

const mix = (o, a, b, k) => o.set(a).lerp(new Color(b), k);
/** From the first light to the sun itself. */
function relight(w, L) {
  const k = sunOf(w);
  mix((L.key.color = new Color()), '#ffc08a', '#ffe0b0', k);
  L.key.power = 3.4 + 1.7 * k;
  L.key.dir = [0.62 - 0.1 * k, 0.36 + 0.12 * k, 0.62];
  L.sky.power = 1.5 + 0.35 * k;
  mix((L.fog.color = new Color()), '#d8aca4', '#f4cba6', k);
  mix((L.back = new Color()), '#d8aca4', '#f4cba6', k);
}
export const dawn = dressed(level, morning, {
  camera: { back: 18, high: 0.8 },
  relight,
  more(K, root, w) {
    // ---- the hollow on the hill, and the light in it
    const lit = uniform(0),
      m = hide({ layer: 'ochre', tint: '#9a5f38', size: 1.6, rough: 0.75 }),
      bed = new Mesh(nest(5), m);
    m.emissiveNode = vec3(1, 0.42, 0.13).mul(TSL.attribute('inside', 'float').pow(2)).mul(lit);
    bed.scale.set(1.55, 1.1, 1.5);
    bed.position.set(CUP.u, groundOf(CUP.u), -0.3);
    bed.castShadow = bed.receiveShadow = true;
    root.add(bed);
    // ---- the sun, behind the far hills
    const sunM = new MeshBasicNodeMaterial(),
      sun = new Mesh(new SphereGeometry(8, 48, 32), sunM);
    sunM.fog = false;
    sunM.colorNode = TSL.mix(vec3(1, 0.5, 0.2), vec3(1.5, 1.15, 0.66), smoothstep(0, 1, normalView.z));
    root.add(sun);
    // ---- the last words, in the same clay as his name: the small ones that fly bring them, letter by letter
    const words = 'THE END',
      clay = hide({ layer: 'ochre', tint: '#c07f40', size: 1.6, rough: 0.8 }),
      cord = hide({ layer: 'rope', tint: '#cdb491', size: 0.9, rough: 0.97 }),
      thread = new CylinderGeometry(0.028, 0.028, 1, 6).translate(0, 0.5, 0),
      letters = [];
    let x = 0;
    [...words].forEach((c, i) => {
      if (c === ' ') return void (x += 1.1);
      const { geometry, wide } = nameIn(c, 1.7),
        g = new Group(),
        flier = drifters([{ x: 0, y: 3.15, z: 0, s: 1.9 }], 'seed', ['#b8664c', '#c07a5c']);
      g.add(new Mesh(geometry, clay), flier.root);
      for (const side of [-1, 1]) {
        const m = new Mesh(thread, cord),
          a = [side * wide * 0.3, 1.6];
        m.position.set(a[0], a[1], 0);
        m.scale.y = Math.hypot(a[0], 1.35);
        m.rotation.z = Math.atan2(a[0], 1.35);
        g.add(m);
      }
      g.visible = false;
      root.add(g);
      letters.push({ g, flier, x: x + wide / 2, i: letters.length });
      x += wide + 0.42;
    });
    const half = x / 2;
    // and for every hollow he has lain in on the way, one more of them comes up from behind the hill
    const luck = dice(77),
      flock = drifters(
        w.prints.map((_, i) => ({
          x: CUP.u + ((i * 0.618) % 1) * 34 - 17,
          y: groundOf(CUP.u) + 2.5 + 9 * luck(),
          z: -7 - 9 * luck(),
          s: 0.9 + 0.5 * luck(),
        })),
        'seed',
        ['#c4664c', '#d08a6c'],
      );
    flock.root.visible = false;
    if (w.prints.length) root.add(flock.root);
    // ---- the foot
    const foot = bigFoot();
    root.add(foot);
    // ---- who is there already
    const beast = beastView(root),
      lair = { shell: ID, lo: BIG, hi: BIG, ground: groundOf, rocks: [], speed: 1, run: 99, pant: 3 },
      stand = (x, z, s, body) => {
        const g = new Group();
        g.add(body.root);
        g.position.set(x, groundOf(x), z);
        g.scale.setScalar(s);
        root.add(g);
        return { g, body, y: groundOf(x) };
      },
      her = Object.assign(createCrustState(ID, 58.6, 0, 1), { phase: 'glad', vein: 1, gift: 1, lid: 0.26 }),
      them = [
        stand(58.9, -2, 1, buildCrust(her, { held: true, yaw: 0.35 })),
        stand(60.4, -2.4, 1, buildHelper(createHelperState(ID, 60.4, 0, 'call'), { held: true, steps: false })),
      ];
    // the slow one, the copper leaf, the littlest burr; and up at the hollow three of the small white-country folk, who got here first
    const old = drawSlow(root, OLD.id),
      leaves = drawLeaves(root, w, ID, () => 12),
      burr = burrFigure(root, 0.44, 'little'),
      folk = [
        [57.2, -1.1, 3],
        [64.1, -1.5, 5],
        [68.4, -0.9, 4],
      ].map(([u, z, seed]) => small(root, u, groundOf(u), z, seed, 0.95)),
      him = wee(root);
    him.g.visible = true;
    him.g.position.set(65, groundOf(65), 0.35);
    let burrWas = BURR,
      hops = 0;
    let beat = -1;
    return (w, f) => {
      if (w.hero.shell !== ID) return;
      if (w.flags[`${ID}_s`] === undefined && !beast.isPut) {
        beast.isPut = true;
        set(w, ID, BIG, -1, IDLE);
      }
      beast.update(w, f, lair);
      const k = sunOf(w),
        t = footOf(w);
      sun.position.set(48 + 0.05 * w.hero.u, -13 + 17 * (1 - (1 - k) ** 2), -88);
      lit.value = 0.9 * homeOf(w) + 0.12 * Math.sin(f.t * 1.4) * homeOf(w);
      old(w, f);
      leaves(w, f);
      if (f.beat === beat) return;
      beat = f.beat;
      them.forEach((q, i) => {
        q.body.update(w, f);
        const step = (beat + i * 5) % 14,
          hop = homeOf(w) > 0 && endOf(w) < 7 ? ([0, 0.16, 0.24, 0.14, 0][step] ?? 0) : 0;
        q.g.position.y = q.y + hop;
      });
      // it only ever hops, and looks up at him the whole time
      const at = burrAt(w),
        goes = Math.abs(at - burrWas) > 0.02,
        glad = homeOf(w) > 0,
        met = !!w.flags.da_met;
      hops = goes || (glad && beat % 40 < 5) || hops % 5 ? hops + 1 : 0;
      const up = [0, 0.3, 0.46, 0.3, 0.04][hops % 5],
        dx = w.hero.u - at,
        dy = w.hero.y + 0.6 - groundOf(at);
      burr.g.position.set(at, groundOf(at) + 0.44 + up, 0.25);
      burr.g.scale.set(0.44 * (up ? 0.95 : 1.04), 0.44 * (up ? 1.08 : hops ? 0.85 : 0.97), 0.44);
      burr.g.rotation.z = goes ? -0.16 * Math.sign(at - burrWas) : 0.05 * Math.sin(beat * 0.3);
      burr.set({
        x: Math.max(-0.8, Math.min(0.8, dx * 0.4)),
        y: Math.max(-0.3, Math.min(0.7, dy * 0.3)),
        lid: beat % 47 < 2 ? 1 : 0.1,
        brow: met ? -0.5 : -1,
        mood: glad ? 'grin' : met ? 'glad' : 'oh',
      });
      burr.wind(met ? 0 : 1);
      burrWas = at;
      folk.forEach((q, i) => {
        const x = w.hero.u - q.g.position.x;
        q.act(beat, { x, y: w.hero.y - q.g.position.y, hop: glad && endOf(w) < 9 && (beat + i * 7) % 19 === 0, glad });
      });
      him.act(beat, Math.max(-1, Math.min(1, (w.hero.u - 65) * 0.3)), glad ? 1 : 0.4);
      // they come in from the right one after the other, each with its own way of holding still
      for (const q of letters) {
        const e = Math.min(1, Math.max(0, (endOf(w) - letterAt(q.i)) / 3.2)),
          left = (1 - e) ** 2;
        q.g.visible = e > 0;
        if (!e) continue;
        q.g.position.set(
          CUP.u + 0.2 + q.x - half + 21 * left,
          groundOf(CUP.u) + 6.6 + 3 * left + 0.13 * Math.sin(beat * 0.21 + q.i * 1.9),
          -4,
        );
        q.g.rotation.z = 0.05 * Math.sin(beat * 0.17 + q.i * 2.3) - 0.35 * Math.min(1, left * 4);
        q.flier.update(w, f);
      }
      flock.root.visible = endOf(w) > 5;
      if (flock.root.visible) {
        flock.root.position.y = -13 * Math.max(0, 1 - (endOf(w) - 5) / 7) ** 1.6;
        flock.update(w, f);
      }
      foot.visible = t > 0 && t < GONE;
      if (foot.visible) {
        const [u, y] = footAt(t),
          down = y < 0.05;
        foot.position.set(u, groundOf(u) + y + 0.3, -1.05);
        foot.scale.set(down ? 1.08 : 0.95, down ? 0.88 : 1.05, 0.66);
        foot.rotation.z = t > 1.5 && t < 3.1 ? 0.05 * (beat % 4 < 2 ? 1 : -1) : 0;
      }
    };
  },
});
