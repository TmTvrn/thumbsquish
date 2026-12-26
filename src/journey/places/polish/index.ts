/** The Last Soft Thing: the two big ones, what is left of the smooth one, whoever was in it, the small ones that wake as he rides by; and the sun, for the first time in the game. */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three/webgpu'; // prettier-ignore
import * as TSL from 'three/tsl';
import { rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
import { dice } from '../../sculpt';
import { casing } from '../../salt/casing';
import { BEAT, porcelain } from '../../salt/clays';
import { saltPlace } from '../../salt/country';
import { polisherView } from '../../salt/polisher-view';
import { polisherOf } from '../../salt/polisher';
import { splash } from '../../salt/giants';
import { chips, small, wee } from '../../salt/small';
import { beastView } from '../../beast/draw';
import { beastOf } from '../../beast/rules';
import { homeOf } from '../../level/cup';
import { DAWN, saltOf } from '../../worlds/salt';
import { FEED, FREE, GATHER, OVER, STROKE, givenOf, halfOf, phaseOf, roundOf, wants } from './boss';
import { CRASH, RIDES, THERE, UP, WEE } from './home';
import { CUP, STUCK, groundOf } from './land';
import { level } from './level';
import { company, cup, sun } from './morning';
const { exp, positionWorld, sin, smoothstep, uv, vec3 } = TSL as any;

/** Caught, all along the way home; and round the cup. */
const CAUGHT = [36.5, 39, 45, 47.4, 51.6, 55, 57.8, 62, 64.6, 68.4, 72.4, 73.4, 79.4, 82.8, 85];
const NIGHT = saltOf('polish').look,
  MORNING = {
    key: [new Color('#ffc48a'), 5.4, [0.66, 0.4, 0.6]],
    rim: [new Color('#ffb27a'), 3.6],
    up: new Color('#a9cbd6'),
    down: new Color('#e0967c'),
    back: new Color('#f6b48c'),
  };
const mix = {},
  over = (name, a, b, k) => (mix[name] ??= new Color()).set(a).lerp(b, k);
/** From white night to the first morning there is. */
function relight(w, look) {
  const k = Math.min(1, (w.flags.po_dawn ?? 0) + 0.15 * homeOf(w));
  DAWN.value = k;
  look.key.color = over('key', NIGHT.key.color, MORNING.key[0], k);
  look.key.power = NIGHT.key.power + (MORNING.key[1] - NIGHT.key.power) * k;
  for (let i = 0; i < 3; i++) look.key.dir[i] = NIGHT.key.dir[i] + (MORNING.key[2][i] - NIGHT.key.dir[i]) * k;
  look.rim.color = over('rim', NIGHT.rim.color, MORNING.rim[0], k);
  look.rim.power = NIGHT.rim.power + (MORNING.rim[1] - NIGHT.rim.power) * k;
  look.sky.up = over('up', NIGHT.sky.up, MORNING.up, k);
  look.sky.down = over('down', NIGHT.sky.down, MORNING.down, k);
  look.sky.power = NIGHT.sky.power + (1.25 - NIGHT.sky.power) * k;
  look.sky.hero = NIGHT.sky.hero + (1.05 - NIGHT.sky.hero) * k;
  look.fog.color = over('fog', NIGHT.fog.color, MORNING.back, k);
  look.back = over('back', NIGHT.back, MORNING.back, k);
}
/** A piece of it: a bent plate with a broken edge, white glaze outside, and inside the colour of what was in there. */
function shard(seed: number) {
  const d = dice(seed + 60),
    n = 7,
    P = [],
    C = [],
    edge = Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.7 * d()) / n) * 6.283,
        r = 0.6 + 0.6 * d();
      return [Math.cos(a) * r, Math.sin(a) * r * 0.8];
    }),
    bend = (x, z, y) => [x, y - 0.42 * (x * x + z * z) + 0.2, z],
    tri = (a, b, c, col) => {
      P.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) C.push(...col);
    },
    OUT = [1, 1, 1],
    IN = [0.95, 0.42, 0.26],
    RIM = [0.9, 0.8, 0.72];
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % n],
      h = (p, k) => [p[0] * k, p[1] * k];
    for (const [y, col, flip] of [
      [0.07, OUT, 1],
      [-0.07, IN, 0],
    ]) {
      const [m, q] = [h(a, 0.55), h(b, 0.55)],
        t = (p) => bend(p[0], p[1], y);
      for (const T of [
        [[0, 0], q, m],
        [m, q, b],
        [m, b, a],
      ])
        flip ? tri(t(T[0]), t(T[1]), t(T[2]), col) : tri(t(T[0]), t(T[2]), t(T[1]), col);
    }
    const [A, B, D, E] = [bend(...a, 0.07), bend(...b, 0.07), bend(...a, -0.07), bend(...b, -0.07)];
    tri(A, B, D, RIM);
    tri(D, B, E, RIM);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3));
  g.computeVertexNormals();
  return g;
}
/** What flew up then, and stayed: glaze that has the night in it, so that whoever is white before it is seen. */
const frozen = () => {
  const m = porcelain({ veins: 0.15, mirror: 0, lit: 0.3, shade: true });
  m.roughness = 0.3;
  m.clearcoatRoughness = 0.3;
  m.colorNode = m.colorNode.mul(TSL.mix(rgb('#5f97a6'), rgb('#ffd9c0'), DAWN));
  return m;
};
/** What the floor shows before a stroke: a groove of warm light the whole way it is going to take, running toward him, its edges clear. */
function lane(root: Group) {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }),
    WAY = TSL.uniform(1),
    x = uv().x,
    z = uv().y.sub(0.5).mul(2).abs(),
    runs = sin(positionWorld.x.mul(1.6).sub(BEAT.mul(0.9).mul(WAY)))
      .mul(0.5)
      .add(0.5);
  m.colorNode = rgb('#ff9040').mul(1.25);
  m.opacityNode = exp(z.oneMinus().abs().mul(-9)).mul(0.8).add(runs.mul(0.38).add(0.14))
    .mul(smoothstep(1, 0.93, z))
    .mul(softNoise(vec3(positionWorld.x.mul(2), 0, positionWorld.z.mul(3))).mul(0.2).add(0.85))
    .mul(smoothstep(0, 0.02, x)).mul(smoothstep(1, 0.98, x)); // prettier-ignore
  m.polygonOffset = true;
  m.polygonOffsetFactor = m.polygonOffsetUnits = -4;
  const q = new Mesh(new PlaneGeometry(1, 1.9).rotateX(-Math.PI / 2), m);
  q.renderOrder = 56;
  root.add(q);
  return { q, WAY };
}
export const polish = saltPlace(
  level,
  { camera: { back: 26.5, up: 2.7, stop: [-10, 91, 3, 11] }, relight },
  [],
  async (K, root, w0, rest) => {
    const it = polisherView(root, 'polish', halfOf, {
        behind: -2.1,
        cracks: (w) => Math.min(1, roundOf(w) / 4 - (roundOf(w) && roundOf(w) < 4 ? 0.02 : 0)),
        still: (w) => [GATHER, STROKE].includes(phaseOf(w)) && roundOf(w) < FEED,
      }),
      beast = beastView(root),
      white = casing(root),
      path = lane(root),
      bits = chips(root, 90),
      inside = wee(root);
    white.g.position.set(STUCK, 0, -2.1);
    await rest?.();
    const rise = sun(root),
      friends = company(root);
    cup(root);
    // something fell in here once
    splash(root, 13, -1.4, 17, frozen());
    await rest?.();
    const lair = { shell: 'polish', lo: 0, hi: 90, ground: groundOf, rocks: [], speed: 8, run: 99, pant: 3 },
      them = CAUGHT.map((u, i) => {
        const q = small(root, u, groundOf(u), -1.5 - 0.3 * (i % 2), i, 1.05 + 0.3 * (i % 3));
        q.set(true);
        return q;
      });
    // what is left of it: it goes up, comes down, and lies about
    const n = 84,
      M = new Matrix4(),
      Q = new Quaternion(),
      V = new Vector3(),
      S = new Vector3(),
      luck = (i) => (Math.sin(i * 91.7 + 3) * 4373.1) % 1,
      glaze = porcelain({ veins: 0.2, mirror: 0, lit: 0.1 }),
      wreck = [0, 1, 2].map((k) => {
        const m = new InstancedMesh(shard(k), glaze, Math.ceil(n / 3));
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        m.visible = false;
        root.add(m);
        return m;
      });
    glaze.colorNode = glaze.colorNode.mul(TSL.attribute('color', 'vec3'));
    glaze.side = 2;
    let beat = -1;
    return (w, f) => {
      const fl = w.flags,
        round = roundOf(w),
        p = polisherOf(w, 'polish'),
        b = beastOf(w, 'polish'),
        h = w.hero;
      it.update(w, f);
      beast.update(w, f, lair);
      const share = round >= OVER ? 1 : round === FEED ? givenOf(w) / wants(w) : 0,
        isDrawnUp = !p.gone && round < FEED && phaseOf(w) === GATHER,
        end = p.dir > 0 ? 26 : 0.5;
      path.q.visible = isDrawnUp;
      path.WAY.value = p.dir;
      path.q.position.set((p.u + end) / 2, 0.05, 0);
      path.q.scale.x = Math.abs(end - p.u);
      rise(h.u, fl.po_dawn ?? 0, homeOf(w));
      if (f.beat === beat) return;
      beat = f.beat;
      bits.update();
      white.update(beat, Math.floor(share * 6 + 0.01), ([x, y]) => bits.pop(STUCK + x, y, -0.7, 0, 14, 1.2, 1.4));
      friends(w, f, round >= FREE && h.u > CUP.u - 24);
      // the small ones: white, until he comes by on somebody's back
      them.forEach((q, i) => {
        const isUp = round >= FREE && (fl.po_wake ?? 0) > CAUGHT[i];
        const u = CAUGHT[i];
        if (Math.abs(h.u - u) > 26) return;
        if (isUp && q.shell.visible) {
          bits.pop(u, groundOf(u) + 0.5, -1, groundOf(u), 10);
          q.jump(beat + 1);
        }
        q.set(!isUp);
        const n = (beat + i * 5) % (homeOf(w) ? 16 : 34);
        q.act(beat, { x: h.u - u, y: h.y - groundOf(u), hop: isUp && n === 0, glad: true });
      });
      const since = fl.po_broke ? w.t - fl.po_broke : -1;
      for (const m of wreck) m.visible = since >= 0;
      if (since >= 0 && since < 4) {
        for (let i = 0; i < n; i++) {
          const a = luck(i) * 3.1,
            v = 4 + 7 * Math.abs(luck(i + 40)),
            r = 0.12 + 0.42 * Math.abs(luck(i + 80)) ** 2,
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
            S.set(r, r, r),
          );
          wreck[i % 3].setMatrixAt(Math.floor(i / 3), M);
        }
        for (const m of wreck) m.instanceMatrix.needsUpdate = true;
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
        g.scale.setScalar(1.45);
        inside.act(beat, Math.sign(h.u - g.position.x), homeOf(w));
        inside.body.rotation.y = since < 4 ? 0.9 * Math.sign(Math.sin(beat * 0.5)) : Math.max(-1, Math.min(1, h.u - g.position.x)); // prettier-ignore
      }
    };
  },
);
