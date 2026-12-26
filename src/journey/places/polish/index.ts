/** Drawn in grey from its rules, until its scenery is made: the two big ones, what is left of the smooth one, whoever was in it, the small ones that wake as he rides by; and the sun, for the first time in the game. */
// @ts-nocheck
import { Color, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, SphereGeometry, Vector3 } from 'three/webgpu'; // prettier-ignore
import { kit } from '../grey-blocks';
import { greyLight } from '../grey-place';
import { greySalt } from '../../salt/grey';
import { polisherView } from '../../salt/polisher-view';
import { polisherOf } from '../../salt/polisher';
import { small, wee } from '../../salt/small';
import { beastView } from '../../beast/draw';
import { beastOf } from '../../beast/rules';
import { homeOf } from '../../level/cup';
import { FEED, FREE, GATHER, OVER, STROKE, givenOf, halfOf, phaseOf, roundOf, wants } from './boss';
import { CRASH, RIDES, THERE, UP, WEE } from './home';
import { CUP, STUCK, groundOf } from './land';
import { level } from './level';

/** Caught, all along the way home; and round the cup. */
const CAUGHT = [36.5, 39, 45, 47.4, 51.6, 55, 57.8, 62, 64.6, 68.4, 72.4, 73.4, 79.4, 81, 82.6, 85];
const NIGHT = greyLight('night'),
  MORNING = {
    key: [new Color('#ffd9a0'), 4.4, [0.62, 0.42, 0.66]],
    rim: [new Color('#ffb27a'), 3],
    up: new Color('#cfe0ee'),
    down: new Color('#b0705c'),
    back: new Color('#f2b48e'),
  };
const mix = {},
  over = (name, a, b, k) => (mix[name] ??= new Color()).set(a).lerp(b, k);
/** From white night to the first morning there is. */
function relight(w, look) {
  const k = Math.min(1, (w.flags.po_dawn ?? 0) + 0.15 * homeOf(w));
  look.key.color = over('key', NIGHT.key.color, MORNING.key[0], k);
  look.key.power = NIGHT.key.power + (MORNING.key[1] - NIGHT.key.power) * k;
  look.key.dir = NIGHT.key.dir.map((v, i) => v + (MORNING.key[2][i] - v) * k);
  look.rim.color = over('rim', NIGHT.rim.color, MORNING.rim[0], k);
  look.sky.up = over('up', NIGHT.sky.up, MORNING.up, k);
  look.sky.down = over('down', NIGHT.sky.down, MORNING.down, k);
  look.sky.power = NIGHT.sky.power + (1.2 - NIGHT.sky.power) * k;
  look.sky.hero = NIGHT.sky.hero + (1.05 - NIGHT.sky.hero) * k;
  look.fog.color = over('fog', NIGHT.fog.color, MORNING.back, k);
  look.back = over('back', NIGHT.back, MORNING.back, k);
}
export const polish = greySalt(
  level,
  { hour: 'night', camera: { back: 26.5, up: 2.7, stop: [-10, 91, 3, 11] }, relight },
  [],
  (K, root) => {
    const it = polisherView(root, 'polish', halfOf, {
        behind: -2.1,
        cracks: (w) => Math.min(1, roundOf(w) / 4 - (roundOf(w) && roundOf(w) < 4 ? 0.02 : 0)),
        still: (w) => [GATHER, STROKE].includes(phaseOf(w)) && roundOf(w) < FEED,
      }),
      beast = beastView(root),
      casing = new Group(),
      // what the light on the floor is before a stroke: the whole way it is going to take
      path = new Mesh(new SphereGeometry(1, 24, 12), new MeshBasicNodeMaterial({ color: '#ffb066', transparent: true, opacity: 0.5, depthWrite: false, fog: false })), // prettier-ignore
      inside = wee(root);
    root.add(path, casing);
    // white up to its neck; with every pinch he gives it one more piece comes off
    const pieces = [
      [-0.4, 3.0, 0.3, 0.9, 6],
      [-1.8, 0.4, 0.5, 0.8, 1],
      [1.5, 1.9, 0.1, 1.1, 4],
      [-0.8, 0.5, 1, 0.9, 7],
      [1.6, 0.6, 0.4, 1.4, 2],
      [0.4, 0.4, 1, 1.2, 3],
    ].map(
      ([x, y, z, r, s]) =>
      kit(casing).boulder('#ffffff', x, y, z, [r, r * 0.8, r], s, 0.12, { mat: { emissive: '#9fb4c4', emissiveIntensity: 0.3 } }), // prettier-ignore
    );
    casing.position.set(STUCK, 0, -1.8);
    const sun = new Mesh(new SphereGeometry(9, 48, 32), new MeshBasicNodeMaterial({ color: '#ffe3ac', fog: false }));
    root.add(sun);
    const lair = { shell: 'polish', lo: 0, hi: 90, ground: groundOf, rocks: [], speed: 8, run: 99, pant: 3 },
      them = CAUGHT.map((u, i) => {
        const q = small(root, u, groundOf(u), -1.5 - 0.3 * (i % 2), i, 0.9 + 0.3 * (i % 3));
        q.set(true);
        return q;
      });
    // what is left of it: it goes up, comes down, and lies about
    const n = 70,
      M = new Matrix4(),
      Q = new Quaternion(),
      V = new Vector3(),
      S = new Vector3(),
      luck = (i) => (Math.sin(i * 91.7 + 3) * 4373.1) % 1,
      bits = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshStandardNodeMaterial({ color: '#f6f5f1', roughness: 0.2, flatShading: true }), n); // prettier-ignore
    bits.frustumCulled = false;
    bits.castShadow = true;
    bits.visible = false;
    root.add(bits);
    let beat = -1;
    return (w, f) => {
      const fl = w.flags,
        round = roundOf(w),
        p = polisherOf(w, 'polish'),
        b = beastOf(w, 'polish'),
        h = w.hero;
      it.update(w, f);
      beast.update(w, f, lair);
      casing.visible = round < OVER || (fl.po_f ?? 0) < 0.4;
      const share = round >= OVER ? 1 : round === FEED ? givenOf(w) / wants(w) : 0;
      pieces.forEach((m, i) => (m.visible = share * pieces.length < i + 0.99));
      const isDrawnUp = !p.gone && round < FEED && phaseOf(w) === GATHER,
        end = p.dir > 0 ? 26 : 0.5;
      path.visible = isDrawnUp && f.beat % 4 < 2;
      path.position.set((p.u + end) / 2, 0.03, 0);
      path.scale.set(Math.abs(end - p.u) / 2, 0.05, 0.8);
      const k = fl.po_dawn ?? 0;
      sun.visible = k > 0;
      sun.position.set(h.u + 13, -14 + 21 * k + 2 * homeOf(w), -75);
      if (f.beat === beat) return;
      beat = f.beat;
      // the small ones: white, until he comes by on somebody's back
      them.forEach((q, i) => {
        const isUp = round >= FREE && (fl.po_wake ?? 0) > CAUGHT[i];
        q.set(!isUp);
        const hops = isUp && (beat + i * 5) % (homeOf(w) ? 14 : 30) < 10;
        q.g.position.y = groundOf(CAUGHT[i]) + (hops ? 0.6 * Math.abs(Math.sin(beat * 0.45 + i)) : 0);
        q.g.rotation.y = isUp ? Math.max(-1, Math.min(1, (h.u - CAUGHT[i]) * 0.3)) : 0;
      });
      const since = fl.po_broke ? w.t - fl.po_broke : -1;
      bits.visible = since >= 0;
      if (since >= 0 && since < 4) {
        for (let i = 0; i < n; i++) {
          const a = luck(i) * 3.1,
            v = 4 + 7 * Math.abs(luck(i + 40)),
            r = 0.1 + 0.34 * Math.abs(luck(i + 80)) ** 2,
            y0 = 3 * Math.abs(luck(i + 120)),
            fall = (v + Math.sqrt(v * v + 40 * y0)) / 20,
            t = Math.min(since, fall);
          Q.setFromAxisAngle(V.set(luck(i), luck(i + 1), 0.4).normalize(), t * 9 + i);
          M.compose(
            V.set(
              CRASH + a * (0.3 + 1.3 * t),
              Math.max(r * 0.5, y0 + v * t - 10 * t * t),
              -1.4 + 1.2 * luck(i + 7) - 0.4,
            ),
            Q,
            S.set(r, r * 0.7, r),
          );
          bits.setMatrixAt(i, M);
        }
        bits.instanceMatrix.needsUpdate = true;
      }
      // and who was in it: looks about, trembles; then up on the big one's head, and in the end beside the cup
      const g = inside.g;
      g.visible = since > 0.5;
      if (g.visible) {
        const ride = fl.po_ride ?? 0,
          isUp = round >= FREE && (ride === UP || ride === RIDES || b.u > CRASH + 4),
          tremble = !homeOf(w) && since < 9 ? 0.03 * (beat % 2 ? 1 : -1) : 0;
        if (ride === THERE) g.position.set(CUP.u - 2.1, CUP.y + 0.2 * Math.abs(Math.sin(beat * 0.3)), 0.4);
        else if (isUp) g.position.set(b.u - 1.1, groundOf(b.u) + b.y + 2.55 + 0.12 * (beat % 2), -0.9);
        else {
          // out of the rubble in one hop; then it only trembles
          const k = Math.min(1, (since - 0.5) / 0.6);
          g.position.set(CRASH + (WEE - CRASH) * k + tremble, 2.4 * Math.sin(Math.PI * k), 0.7);
        }
        g.scale.setScalar(1.25);
        inside.body.rotation.y = since < 4 ? 0.9 * Math.sign(Math.sin(beat * 0.5)) : Math.max(-1, Math.min(1, h.u - g.position.x)); // prettier-ignore
      }
    };
  },
);
