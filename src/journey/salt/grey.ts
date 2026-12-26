/** The salt country in grey: greyAny, and what only this level has. White is crystals standing up out of the ground, taller where it has a stronger hold; sharp salt is dark needles on the wind. */
// @ts-nocheck
import { BoxGeometry, ConeGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, Vector3 } from 'three/webgpu'; // prettier-ignore
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { greyAny } from '../places/grey-any';
import { groundAt } from '../../rules';
import { sharpAt, thingOf, type Sharp } from './white';

const M = new Matrix4(),
  Q = new Quaternion(),
  P = new Vector3(),
  S = new Vector3(),
  Z = new Vector3(0, 0, 1),
  luck = (n) => {
    const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return x - Math.floor(x);
  };
/** Crystals over a stretch of ground, and a haze where it stands deep. They grow with the tide. */
function crystals(root, w: World, def) {
  const t = thingOf(w, def.id),
    wide = def.w ?? 2,
    high = (def.y1 ?? def.y + 0.7) - def.y,
    strong = def.s ?? 1,
    n = Math.ceil(wide * 9),
    m = new InstancedMesh(new ConeGeometry(0.09, 1, 5), new MeshStandardNodeMaterial({ color: '#ffffff', roughness: 0.5, emissive: '#cfe6ea', emissiveIntensity: 0.35 }), n), // prettier-ignore
    haze = new Mesh(new BoxGeometry(1, 1, 1.4), new MeshStandardNodeMaterial({ color: '#ffffff', transparent: true, opacity: high > 1 ? 0.3 : 0.38, depthWrite: false })); // prettier-ignore
  m.frustumCulled = false;
  root.add(m);
  if (high < 1 || def.look === 'mist') root.add(haze);
  // it stands on whatever ground is there
  const foot = Array.from({ length: n }, (_, i) => groundAt(w, def.shell, def.u + ((i + luck(i)) / n - 0.5) * wide, 0.1, def.y - 0.35, def.y + high)?.y ?? null); // prettier-ignore
  return (f: Frame) => {
    const k = ((t.data.w as number) ?? wide) / wide,
      hold = (t.data.power as number) ?? strong;
    m.visible = haze.visible = k > 0.01 && hold > 0;
    if (!m.visible) return;
    haze.position.set(t.u, t.y + high / 2 - 0.05, 0);
    haze.scale.set(wide * k, high, 1);
    for (let i = 0; i < n; i++) {
      const x = (i + luck(i)) / n - 0.5,
        // each has its moment as the edge goes over it
        near = Math.max(0, Math.min(1, (k / 2 - Math.abs(x)) * wide * 1.4)),
        tall = near * (0.16 + 0.3 * luck(i + 50)) * (0.7 + 0.5 * Math.min(2, hold));
      Q.setFromAxisAngle(Z, (luck(i + 9) - 0.5) * 0.7);
      M.compose(
        P.set(t.u + x * wide, (foot[i] ?? -99) + t.y - def.y + tall * 0.4, (luck(i + 30) - 0.5) * 1.9),
        Q,
        S.set(near ? 1 : 0.001, Math.max(0.001, tall), 1),
      );
      m.setMatrixAt(i, M);
    }
    m.instanceMatrix.needsUpdate = true;
    void f;
  };
}
/** Dark needles, all one way. Before it blows a few of them, slowly. */
function needles(root, q: Sharp) {
  const wide = q.u1 - q.u0,
    high = q.y1 - q.y0,
    n = Math.ceil(26 + wide * high * 5),
    [dx, dy] = q.dir ?? [0, 1],
    m = new InstancedMesh(new BoxGeometry(0.5, 0.045, 0.045), new MeshStandardNodeMaterial({ color: '#1c1a22', roughness: 0.6 }), n); // prettier-ignore
  m.frustumCulled = false;
  root.add(m);
  Q.setFromAxisAngle(Z, Math.atan2(dy, dx));
  const turn = Q.clone();
  return (w: World) => {
    const on = sharpAt(q, w.t),
      wrap = (v) => v - Math.floor(v);
    m.count = on === 1 ? n : Math.ceil(n * 0.25 * on);
    for (let i = 0; i < m.count; i++) {
      const go = w.t * (on === 1 ? 9 : 3) * (0.8 + 0.4 * luck(i));
      M.compose(
        P.set(q.u0 + wrap(luck(i + 3) + (dx * go) / wide) * wide, q.y0 + wrap(luck(i + 8) + (dy * go) / high) * high, (luck(i + 21) - 0.5) * 1.6), // prettier-ignore
        turn,
        S.set(1, 1, 1),
      );
      m.setMatrixAt(i, M);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}
/** The hours of the salt: a hard sky that is no sky's colour, so that what is white is seen; and after it the white night. */
const SKIES = {
  noon: { back: '#2f7d86', up: '#cfeef0', down: '#7a4f42', key: ['#fff6e6', 3.7], dir: [-0.5, 0.72, 0.5], rim: ['#ffd9b0', 2.2] }, // prettier-ignore
  low: { back: '#5b8f94', up: '#d6ebe6', down: '#8a5346', key: ['#ffe7c8', 3.7], dir: [-0.74, 0.5, 0.5], rim: ['#ffb893', 2.6] }, // prettier-ignore
};
const skyOf = (look, s) =>
  s && {
    ...look,
    key: { dir: s.dir, color: s.key[0], power: s.key[1] },
    rim: { ...look.rim, color: s.rim[0], power: s.rim[1] },
    sky: { ...look.sky, up: s.up, down: s.down },
    env: { ...look.env, up: s.up, mid: s.back, down: s.down },
    fog: { ...look.fog, color: s.back },
    back: s.back,
  };
/** `sky`: one of SKIES, instead of the hour's own. */
export const greySalt = (level, { sky, ...o }, sharps: Sharp[] = [], more?) => {
  const place = greyAny(level, {
    ...o,
    giants: false,
    more(K, root, w) {
      const all = level.things.filter((t) => t.kind === 'white').map((t) => crystals(root, w, t)),
        winds = sharps.map((q) => needles(root, q)),
        each = more?.(K, root, w);
      return (now, f) => {
        for (const c of all) c(f);
        for (const c of winds) c(now);
        each?.(now, f);
      };
    },
  });
  return sky ? { ...place, look: skyOf(place.look, SKIES[sky]) } : place;
};
