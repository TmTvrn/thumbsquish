/**
 * Thumbsquish on the stage. His place is smooth, every frame; his pose is a new drawing on every beat.
 * The acting is in acting/, the skeleton in body/rig.js, the clay in body/clay.js, the pieces he throws in chunks/. The body is baked: see tools/bake/lighten.mjs.
 */
// @ts-nocheck
import { Color, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu';
import { exp, float, length, uniform, uv, vec4 } from 'three/tsl';
import { clamp, wrap } from '../core/math';
import type { Frame } from '../core/frame';
import type { World } from '../core/world';
import { wallAngle, walkR } from '../core/geometry';
import { blockAt, groundAt } from '../rules';
import { bulkOf, drawnOf as scaleOf } from '../rules/tuning';
import { LIGHT, type Stage } from '../render/stage';
import { detail } from '../render/clay';
import { SEEN } from '../render/mirror';
import { loadHero } from './body/load.js';
import { prints } from '../render/prints';
import { U, clayMaterial, sunkMaterial, upload } from './body/clay.js';
import { eyeInfo, tailAxis } from './body/rig.js';
import { EYES } from './body/skeleton.js';
import { flatness } from './body/pancake.js';
import { MODEL, createActor } from './acting';
import { createChunks } from './chunks/view';
import { createBulk } from './body/big-body.js';

/** From so many pixels to a unit of his model on, he wears his full skin. */
const CLOSE = 45;
export async function createHeroView(stage: Stage, w: World) {
  const geo = await loadHero(),
    mesh = new Mesh(geo, clayMaterial(detail(), prints()));
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.layers.enable(SEEN);
  stage.scene.add(mesh);
  // his skin comes in three weights on the same points (tools/bake/lighten.mjs): the full one close up, a lighter one when its triangles would be smaller than a pixel, and the lightest for his shadow
  const [FULL, LIGHT_SKIN, SHADE] = geo.userData.looks;
  let skin = FULL;
  mesh.onBeforeShadow = () => geo.setDrawRange(SHADE.start, SHADE.count);
  mesh.onAfterShadow = () => geo.setDrawRange(skin.start, skin.count);
  const actor = createActor(),
    bulk = createBulk(geo),
    chunks = createChunks(stage),
    COS = EYES.map((e) => Math.sqrt(1 - (e.open / e.rb) ** 2));
  if (new URLSearchParams(location.search).has('still')) (window as any).__hero = { actor, mesh, U, bulk };
  // the dark under him: where he touches, no light gets in. In the air it waits for him on the ground below
  const dark = uniform(0.6),
    bm = new MeshBasicNodeMaterial();
  {
    const r = length(uv().sub(0.5).mul(2));
    bm.colorNode = vec4(0.03, 0.012, 0.008, 1);
    bm.opacityNode = exp(r.mul(r).mul(-3.2)).sub(0.04).max(0).mul(dark);
  }
  bm.transparent = true;
  bm.depthWrite = false;
  bm.polygonOffset = true;
  bm.polygonOffsetFactor = -3;
  bm.polygonOffsetUnits = -6;
  const blob = new Mesh(new PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2), bm);
  blob.frustumCulled = false;
  blob.renderOrder = 2;
  stage.scene.add(blob);
  const level = uniform(0),
    clock = uniform(0),
    sunk = new Mesh(geo, sunkMaterial(level, clock));
  sunk.frustumCulled = false;
  sunk.visible = false;
  sunk.renderOrder = 2;
  mesh.add(sunk);
  let float = 0; // what shows of him through the water
  let beat = -1,
    tick = 0,
    last = 0,
    slope = 0,
    round = 0,
    broke = 0,
    small = 0,
    redo = 0,
    keep = '';
  const white = new Color(1, 1, 1),
    tint = new Color();

  const spot = new Vector3();
  let seen = true;
  /** Could any of him, or his shadow, be in the picture? If not, he can sit still until he is. */
  function inPicture() {
    const c = stage.camera;
    c.updateMatrixWorld();
    const d = spot.copy(mesh.position).sub(c.position).length(),
      half = Math.tan((c.fov * Math.PI) / 360) * d;
    spot.copy(mesh.position);
    spot.y += 0.5;
    spot.project(c);
    const m = 1 + 2.6 / half;
    return spot.z < 1 && Math.abs(spot.y) < m && Math.abs(spot.x) < 1 + 2.6 / (half * c.aspect);
  }

  function light() {
    const k = LIGHT.key,
      r = LIGHT.rim,
      f = LIGHT.fill;
    U.key.value.copy(k.dir);
    U.rim.value.copy(r.dir);
    U.keyC.value.set(k.color.r, k.color.g, k.color.b);
    tint.copy(k.color).lerp(white, 0.25);
    U.keyC.value.set(tint.r, tint.g, tint.b);
    U.keyI.value = (k.power / Math.PI) * 1.12;
    U.rimC.value.set(r.color.r, r.color.g, r.color.b);
    U.rimI.value = (r.power / Math.PI) * 1.9;
    U.fillI.value = 0.03 + 0.2 * f;
    U.ambI.value = 0.16 + 0.5 * f;
    U.ambC.value.set(0.92, 0.96, 1.12);
    U.detail.value = 0.8;
  }
  // the big soft body lives on the floor and between the walls that are there
  const G = new Float32Array(15);
  let gx = 0;
  const ground = (x: number) => {
    const f = clamp((x - gx) / 0.2 + 7, 0, 13.999),
      i = Math.floor(f),
      t = f - i;
    return G[i] < -90 || G[i + 1] < -90 ? (t < 0.5 ? G[i] : G[i + 1]) : G[i] + (G[i + 1] - G[i]) * t;
  };
  function soft(w: World, f: Frame, s: World['level']['shells'][string]) {
    const h = w.hero,
      k = bulkOf(h.size);
    if (!k) {
      bulk.run(f.dt, { k: 0, x: h.u, y: h.y, vx: 0, vy: 0 });
      return;
    }
    const R = bulk.R,
      home = h.act === 'home';
    gx = h.u;
    for (let i = 0; i < 15; i++) {
      const x = gx + (i - 7) * 0.2;
      G[i] = home ? h.y + 0.9 * (x - gx) ** 2 : (groundAt(w, h.shell, x, 0.02, h.y - 0.7, h.y + 0.45)?.y ?? -99);
    }
    const L = blockAt(w, h.shell, h.u - R, h.y + 0.15, 0.3, R),
      Q = blockAt(w, h.shell, h.u + R, h.y + 0.15, 0.3, R);
    let left = L ? L.b.u1 + L.du : -1e9,
      right = Q ? Q.b.u0 + Q.du : 1e9;
    if (left > h.u) left = -1e9;
    if (right < h.u) right = 1e9;
    for (const e of f.events)
      if (e.type === 'absorb') bulk.reach(() => [e.u, e.y + 0.3, 0.2], 0.7, 9, 0.06);
      else if (e.type === 'throw') {
        const id = w.chunks.at(-1)?.id;
        bulk.reach(
          () => {
            const l = w.chunks.find((l) => l.id === id && l.state === 'fly');
            return l ? [l.u, l.y + 0.12, 0.1] : null;
          },
          0.5,
          0.55,
          0.4,
        );
      }
    for (const l of w.chunks)
      if (
        (l.state === 'home' || l.state === 'fly') &&
        l.shell === h.shell &&
        !met.has(l) &&
        l.t > 0.12 &&
        Math.hypot(l.u - h.u, l.y - h.y - R) < R + 0.55
      ) {
        met.add(l);
        bulk.reach(() => (w.chunks.includes(l) && l.state !== 'stuck' ? [l.u, l.y + 0.14, 0.05] : null), 0.6, 0.6, 0.5);
      } // he comes to meet himself
    bulk.run(f.dt, {
      k,
      x: h.u,
      y: h.y,
      vx: h.vx,
      vy: h.vy,
      // afloat he rests on nothing: without this his body looked for a floor that is not there and sagged
      on: (h.on && !actor.S.wet) || home,
      calm: !!h.aim || home || actor.S.wet > 0 || h.mode === 'held' || h.squash > 0.3 || !!actor.S.shear,
      skid: !!actor.S.shear,
      press: Math.min(actor.S.press ?? 1, 1 - 0.6 * h.squash),
      around: { ground, left, right, he: null },
    });
  }
  let deep = 0;
  const met = new WeakSet<object>();
  function draw(f: Frame, dt: number, turn: number) {
    const h = w.hero,
      P = actor.beat(w, dt, turn, slope),
      b = ++tick,
      q = (x: number) => {
        const s = Math.sin(b * x) * 43758.5453;
        return (s - Math.floor(s)) * 6.2832;
      };
    U.boil.value.set(q(12.9898), q(78.233), q(37.719), 0.003 + 0.002 * (1 - scaleOf(h.size)));
    const now = h.mode + (h.act ?? '') + (actor.S.fid?.[0] ?? '');
    if (now !== keep) {
      keep = now;
      U.redo.value = ++redo % 22;
    } // somebody's thumbs have been at him between poses
    const F = flatness(P.sy);
    U.flat.value = F;
    U.contact.value.set(P.x, P.z, 1.1, 0);
    U.fist.value.set(...P.spread.map((s: number) => clamp(1 - (s + 0.45) / 0.5, 0, 1)), 0);
    U.wet.value = 0.7;
    U.tail.value.set(...tailAxis, clamp(P.curl * 1.6 - 0.6, 0, 1) * (1 - P.stiff));
    U.glaze.value = h.glaze;
    {
      const m = mesh.position,
        M = mesh.scale.y;
      bulk.draw(dt, m.x, m.y, M, h.on ? (h.y - m.y) / M : -99, h.on ? h.slope : 0, actor.S);
    }
    upload(
      eyeInfo,
      COS.map((c, i) => c + (-0.1 - c) * clamp((P.eye[i].ball - 1) * 2.2, 0, 1)),
      P.eye.map((e: any) => 1 + clamp(e.pupil, -0.84 + 0.3 * small, 0.65)),
      P.eye.map((e: any) => e.ball),
    );
  }
  return {
    update(w: World, f: Frame) {
      const h = w.hero,
        s = w.level.shells[h.shell],
        size = scaleOf(h.size),
        S = actor.S;
      actor.hear(w, f.events, f.dt);
      // which way is out of the wall here, seen from the camera: he turns with it a little when the wheel carries him round
      const az = s.flat ? 0 : wrap(wallAngle(s, h.u) + stage.pot.rotation.y - (s.side < 0 ? Math.PI : 0)),
        nb = f.beat !== beat || f.dt === 0,
        u = h.mode === 'door' ? h.modeT : 9,
        into = u < 0.42 ? clamp(u / 0.4, 0, 1) ** 2 : clamp(1 - (u - 0.42) / 0.3, 0, 1);
      // going up or down through a ledge, he swings out round its lip, so that it never hides him
      broke -= f.dt;
      for (const e of f.events) if (e.type === 'crumble' && !h.on) broke = 0.4;
      const lip =
        !h.on &&
        h.mode !== 'door' &&
        h.mode !== 'held' &&
        !s.flat &&
        groundAt(w, h.shell, h.u, 0.35 * size, h.y - 0.05, h.y + 1.35 * size + 0.3);
      round +=
        ((broke > 0 || (lip && !lip.id.startsWith('chunk')) ? 1.05 : h.mode === 'cling' ? 0.34 : 0) - round) *
        (1 - Math.exp(-f.dt * (lip || broke > 0 ? 26 : 9)));
      slope += (clamp(h.on ? Math.atan(h.slope) * 0.85 : 0, -0.6, 0.6) - slope) * (1 - Math.exp(-f.dt * 14));
      const at = stage.onStage(s, h.u, h.y, h.r + (round - into * 0.9) * s.side);
      mesh.position.copy(at);
      mesh.position.y += into * 0.25 - (h.on ? 0.035 * size : 0);
      float += ((S.float ?? 0) * MODEL * size - float) * (1 - Math.exp(-f.dt * 7));
      mesh.position.y += float;
      deep += ((h.act === 'home' ? at.z + 0.02 : 0) - deep) * (1 - Math.exp(-f.dt * 9));
      mesh.position.z -= deep;
      sunk.visible = S.wet > 0.1;
      if (sunk.visible) {
        level.value = h.y + S.wet;
        clock.value = f.t;
      }
      mesh.scale.setScalar(MODEL * size * (1 - 0.75 * into));
      mesh.visible = !(h.mode === 'lost' && h.modeT > 0.8);
      // (his round belly rests a little way into soft clay)
      soft(w, f, s);
      light();
      {
        const c = stage.camera,
          far = c.position.distanceTo(mesh.position),
          H = stage.renderer.domElement.height,
          unit = (H / (2 * Math.tan((c.fov * Math.PI) / 360) * far)) * MODEL * size;
        U.near.value = clamp((unit - 20) / 55, 0, 1);
        small = clamp((60 - unit) / 40, 0, 1);
        skin = unit > (skin === FULL ? CLOSE * 0.9 : CLOSE) ? FULL : LIGHT_SKIN;
        geo.setDrawRange(skin.start, skin.count);
      }
      const shown = mesh.visible && inPicture(),
        back = shown && !seen;
      mesh.visible = seen = shown; // back in the picture after a cut: a new drawing at once, not the old one until the next beat
      if (nb && !shown) {
        const dt = clamp(f.t - last, 0, 1);
        last = f.t;
        actor.unseen(w, dt);
      } else if (nb || back) {
        const dt = back ? 1 / 12 : f.dt === 0 && beat === f.beat ? 0 : clamp(f.t - last, 1 / 24, 1 / 8);
        if (dt > 0 || beat < 0) {
          last = f.t;
          draw(f, dt || 1 / 12, az * 0.8);
        }
      }
      const fresh = f.beat !== beat;
      beat = f.beat;
      chunks.update(w, f, fresh, actor.held, mesh.position, size, bulk, actor.S.hand);

      const below = h.on ? { y: h.y, slope: h.slope } : groundAt(w, h.shell, h.u, 0.1, h.y - 5, h.y + 0.1),
        gap = below ? h.y - below.y : 9;
      blob.visible = !!below && gap < 5 && h.mode !== 'door' && mesh.visible && !S.wet;
      if (blob.visible) {
        const R = s.flat ? 1 : walkR(s, below!.y),
          wide =
            Math.max(size * (bulk.amount ? 0 : 1), bulk.amount * bulk.R * 2.1) *
            (0.92 + 0.5 * flatness(actor.P.sy)) *
            (1 - 0.1 * gap),
          end = (d: number) => {
            for (let i = 4; i > 0; i--)
              if (groundAt(w, h.shell, h.u + (d * i * wide * 0.17) / R, 0, below!.y - 0.4, below!.y + 0.4))
                return i * wide * 0.17;
            return 0.05;
          },
          r = end(1),
          l = end(-1);
        blob.position.copy(stage.onStage(s, h.u, below!.y, h.r));
        blob.position.x += (r - l) / 2;
        blob.position.y += 0.02;
        blob.scale.set((r + l) * 1.08, 1, wide * 1.15);
        blob.rotation.set(0, 0, Math.atan(below!.slope));
        dark.value = 0.8 * Math.exp(-gap * 0.55);
      }
    },
  };
}
