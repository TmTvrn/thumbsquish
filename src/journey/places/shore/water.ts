/**
 * Calm dark water, one mesh. The picture of ripples (layer 'water') runs over it twice; every point then asks what its mirror ray would meet: the sky, the veiled moon,
 * a lamp, his mass, or the dark stone behind it. Nothing is drawn twice. Lace and froth where it meets the rock, drops that fall into it, and splashes.
 */
// @ts-nocheck
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Vector4,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { dice, join, noise } from '../../sculpt';
import { look, tri } from '../../materials/matter';
import { biggestChunk } from '../../level/cup';
import { LAMPS, NAMES, NL, NOW, at, balls, hump, hyp, lampAt, lampIs, rgb, sat } from './kit';
import { SEA } from './rock';
const {
  Fn,
  Loop,
  abs,
  attribute,
  cameraPosition,
  clamp,
  cross,
  dot,
  exp,
  float,
  fract,
  length,
  max,
  min,
  mix,
  normalView,
  normalWorld,
  normalize,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  reflect,
  sin,
  smoothstep,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;
/** The light that runs out over everything when he is home: how far it has come, how strong. */
export const WAVE = { r: uniform(0), k: uniform(0) };
export const MOON = [29.1, 31.2, -150];
const moonDir = (() => {
  const d = [MOON[0] - 8, MOON[1] - SEA, MOON[2] - 4],
    l = hyp(...d);
  return d.map((v) => v / l);
})();

export function water() {
  const root = new Group(),
    ring = uniform(new Vector4(0, 0, 99, 0)),
    wader = uniform(new Vector4(-3, -24, 0, 0)),
    chunk = uniform(new Vector4(0, 0, 0, 0));
  // fine rows close by, long ones far away
  const X = 60,
    Z = [9.5, 7, 5, 3.5, 2.4, 1.6, 0.8, 0, -1, -2.5, -4.5, -7, -10, -15, -22, -32, -48, -70, -100, -149],
    p = [],
    I = [];
  for (const z of Z) {
    const w = 22 + Math.abs(z - 21) * 0.75;
    for (let i = 0; i <= X; i++) p.push(4.7 + (i / X - 0.5) * 2 * w, SEA, z);
  }
  for (let j = 0; j < Z.length - 1; j++)
    for (let i = 0; i < X; i++) {
      const a = j * (X + 1) + i,
        b = a + X + 1;
      I.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(I);
  const m = new MeshBasicNodeMaterial();
  const box = (q, cx, cz, hx, hz) => {
    const d = abs(q.sub(vec2(cx, cz))).sub(vec2(hx, hz));
    return length(max(d, 0)).add(min(max(d.x, d.y), 0));
  };
  m.colorNode = Fn(() => {
    const P = positionWorld,
      q = P.xz,
      far = length(cameraPosition.sub(P)),
      t = NOW.t,
      h = (d) =>
        hump(
          'water',
          q
            .add(d)
            .div(vec2(6.5, 5.5))
            .add(vec2(t.mul(0.006), t.mul(0.013))),
        )
          .mul(0.72)
          .add(
            hump(
              'water',
              q
                .add(d)
                .div(vec2(2.9, 2.2))
                .add(vec2(t.mul(-0.011), t.mul(0.021))),
            ).mul(0.28),
          ),
      e = 0.07,
      c = h(vec2(0)).toVar(),
      gr = vec2(h(vec2(e, 0)).sub(c), h(vec2(0, e)).sub(c))
        .div(e)
        .toVar();
    // a splash sends one ring out
    const rq = q.sub(ring.xy),
      rl = length(rq).add(0.001),
      rr = rl.sub(ring.z.mul(1.7)),
      rw = exp(rr.mul(rr).mul(-22))
        .mul(ring.w)
        .mul(exp(ring.z.mul(-1.5)));
    gr.addAssign(
      rq
        .div(rl)
        .mul(sin(rr.mul(16)).mul(rw))
        .mul(1.6),
    );
    const N = normalize(vec3(gr.x.mul(-0.02), 1, gr.y.mul(-0.02))).toVar(),
      V = normalize(P.sub(cameraPosition)).toVar(),
      R = reflect(V, N).toVar();
    R.y.assign(abs(R.y).max(0.01));
    R.assign(normalize(R));
    const fres = pow(clamp(dot(V, N).add(1), 0, 1), 4)
      .mul(0.9)
      .add(0.06)
      .toVar();
    // the sky, darker the steeper we look into it; the moon far away behind its veil makes a wide cold path
    const sky = mix(rgb('#17223a'), rgb('#080e1c'), smoothstep(0.0, 0.42, R.y)).toVar(),
      md = dot(R, vec3(...moonDir));
    sky.addAssign(
      rgb('#7f9fd6').mul(
        pow(clamp(md, 0, 1), 26)
          .mul(0.13)
          .add(pow(clamp(md, 0, 1), 220).mul(0.7)),
      ),
    );
    // the rocks stand in the way of it
    const back = float(1.8).sub(P.z).div(R.z.min(-0.02)),
      hx = P.x.add(R.x.mul(back)),
      hy = P.y.add(R.y.mul(back)),
      left = float(1)
        .sub(smoothstep(2.1, 2.5, hx))
        .mul(smoothstep(-0.1, 0.1, hy).oneMinus()),
      right = smoothstep(5.9, 6.4, hx).mul(smoothstep(-0.1, 0.1, hy.sub(smoothstep(8, 10.7, hx).mul(1.15))).oneMinus()),
      rock = max(left, right)
        .mul(smoothstep(1.7, 1.95, P.z))
        .toVar();
    sky.assign(mix(sky, rgb('#0c1119'), rock.mul(0.85)));
    const shine = vec3(0).toVar();
    Loop(NL, ({ i }) => {
      const L = lampAt.element(i),
        d = L.xyz.sub(P).toVar(),
        k = dot(d, R).max(0),
        o = d.sub(R.mul(k)),
        r = L.w.mul(0.5);
      shine.addAssign(
        lampIs
          .element(i)
          .xyz.mul(lampIs.element(i).w)
          .mul(exp(dot(o, o).div(r.mul(r)).negate()))
          .mul(0.55),
      );
    });
    {
      const d = chunk.xyz.sub(P).toVar(),
        k = dot(d, R).max(0),
        o = d.sub(R.mul(k));
      shine.addAssign(rgb('#7d9a10').mul(exp(dot(o, o).mul(-3.6)).mul(chunk.w).mul(1.0)));
    }
    const body = rgb('#070d18').add(rgb('#16233c').mul(c.mul(0.35))),
      col = body
        .add(sky.mul(fres))
        .add(shine.mul(fres.mul(0.8).add(0.16)))
        .toVar();
    // glints: the crests that happen to face the moon
    const crest = smoothstep(0.42, 0.75, c).mul(smoothstep(0.5, 3, gr.y.abs().mul(4)));
    col.addAssign(rgb('#8aa9de').mul(crest).mul(rock.mul(0.6).oneMinus()).mul(0.17));
    {
      const d = length(q.sub(wader.xy).mul(vec2(1, 1.25))).sub(5.2),
        w = smoothstep(0.35, 1, sin(d.mul(2.3).sub(t.mul(1.5)).add(c.mul(1.2)))).mul(exp(d.abs().mul(-0.2)));
      col.addAssign(rgb('#7f9bd0').mul(w.mul(wader.z.mul(0.3).add(0.09))));
    } // rings round the big one
    // lace on the water by the rocks, breathing
    const edge = min(box(q, -8, -0.5, 10.55, 2.42), box(q, 16, -0.5, 10.0, 2.42))
        .add(c.sub(0.5).mul(0.25))
        .toVar(),
      breathe = sin(t.mul(0.9).add(P.x.mul(0.7)))
        .mul(0.09)
        .add(0.32),
      lace = look(q.div(1.25).add(vec2(sin(t.mul(0.35)).mul(0.012), t.mul(0.006))), at('foam')).a,
      fo = smoothstep(
        0.35,
        0.8,
        lace
          .mul(smoothstep(breathe.mul(0.2), breathe.add(0.18), edge).oneMinus())
          .add(smoothstep(0.0, 0.12, edge).oneMinus().mul(0.3)),
      );
    col.assign(mix(col, rgb('#8f909f').mul(lace.mul(0.4).add(0.1)), fo.mul(0.7)));
    // the light that runs out when his mass is home
    const wr = length(q.sub(vec2(LAMPS.cup.x, LAMPS.cup.z))),
      wv = exp(wr.sub(WAVE.r).div(2.4).pow(2).negate()).mul(WAVE.k);
    col.addAssign(rgb('#ff9440').mul(wv.mul(smoothstep(0.3, 0.75, c).mul(0.7).add(0.06))));
    return col;
  })();
  const sea = new Mesh(g, m);
  sea.frustumCulled = false;
  root.add(sea);
  return {
    root,
    ring,
    wader,
    chunk,
    update(w) {
      const q = biggestChunk(w, 'shore');
      if (q) chunk.value.set(q.x, q.y + q.r, 0, Math.min(1, q.r / 0.57));
      else chunk.value.w = 0;
    },
  };
}

/** Froth: many small bubbles heaped along the line where water meets rock. solids: distance functions. */
export function froth(solids) {
  const r = dice(9),
    list = [],
    put = (d, box, n) => {
      for (let i = 0; i < n; i++) {
        let x = box[0] + (box[2] - box[0]) * r(),
          z = box[1] + (box[3] - box[1]) * r(),
          ok = false;
        for (let k = 0; k < 6; k++) {
          const v = d(x, SEA + 0.03, z),
            e = 0.04,
            gx = d(x + e, SEA + 0.03, z) - v,
            gz = d(x, SEA + 0.03, z + e) - v,
            l = hyp(gx, gz) || 1;
          x -= (gx / l) * v;
          z -= (gz / l) * v;
          ok = Math.abs(v) < 0.03;
          if (k === 5 || ok) {
            x += (gx / l) * 0.02;
            z += (gz / l) * 0.02;
            const heap = sat(noise(x * 1.1, z * 1.3, 4) * 2.1 + 0.4),
              out = r() ** 1.6 * (0.03 + 0.17 * heap),
              big = r() ** 5,
              s = (0.012 + 0.028 * r() * (0.3 + heap) + 0.085 * big * heap) * 1.12;
            if (ok && z > -2.4 && r() < 0.1 + heap)
              list.push({
                p: [x + (gx / l) * out, SEA - s * 0.25 + 0.045 * heap * r() * (1 - out * 2.4), z + (gz / l) * out],
                r: s,
                s: [1.2 + 0.5 * r(), 0.5, 1.1],
                k: heap,
              });
            break;
          }
        }
      }
    };
  put(solids.shelf, [-7.5, 1.2, 2.2, 2.4], 2100);
  put(solids.shelf, [1.8, -2, 2.9, 1.9], 450);
  put(solids.bank, [6.2, 1.2, 17.2, 2.4], 2100);
  put(solids.bank, [5.6, -2, 6.6, 1.9], 450);
  const g = join([
      balls(
        list.filter((q) => q.r < 0.085),
        0,
      ),
      balls(
        list.filter((q) => q.r >= 0.085),
        1,
      ),
    ]),
    m = new MeshStandardNodeMaterial(),
    mid = attribute('mid', 'vec4'),
    own = attribute('own', 'vec2'),
    t = NOW.t,
    up = sin(t.mul(0.9).add(mid.x.mul(0.7)))
      .mul(0.014)
      .add(sin(t.mul(own.x.mul(1.3).add(0.6)).add(own.x.mul(40))).mul(0.006)),
    pop = smoothstep(0, 0.12, fract(t.mul(own.x.mul(0.06).add(0.035)).add(own.x.mul(9.7)))); // now and then one bursts and another takes its place
  m.positionNode = positionLocal
    .sub(mid.xyz)
    .mul(pop.mul(0.75).add(0.25))
    .add(mid.xyz)
    .add(vec3(0, up, 0));
  const V = normalize(positionView.negate()),
    f = clamp(dot(normalView, V), 0, 1),
    la = tri(positionWorld.div(0.5), normalWorld, at('foam')).a,
    n = normalWorld;
  m.colorNode = rgb('#26272e').mul(la.mul(0.5).add(0.75));
  m.roughness = 0.12;
  m.emissiveNode = rgb('#a3a3b6')
    .mul(pow(f.oneMinus(), 1.8).mul(0.17).add(0.07))
    .add(rgb('#dbe6ff').mul(smoothstep(0.95, 0.99, dot(n, normalize(vec3(-0.25, 0.7, 0.62)))).mul(0.3)))
    .add(rgb('#c9a593').mul(smoothstep(-0.7, 0.2, n.y).oneMinus().mul(0.12)));
  m.metalness = 0;
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { root: mesh, count: list.length };
}
/** Water drops that hang under things, grow, let go and fall. list: { p, r }. glass() is what they are made of: dark, upside-down sky, a bright rim. */
export function glass(m = new MeshStandardNodeMaterial()) {
  const V = normalize(positionView.negate()),
    f = clamp(dot(normalView, V), 0, 1),
    n = normalWorld;
  m.colorNode = rgb('#3a3536');
  m.roughness = 0.05;
  m.metalness = 0;
  m.emissiveNode = mix(
    rgb('#0b1120'),
    rgb('#b9a9a0'),
    smoothstep(-0.7, 0.45, n.y).oneMinus().mul(0.6).add(pow(f.oneMinus(), 2).mul(0.5)).add(0.12),
  )
    .mul(0.9)
    .add(
      rgb('#dfe9ff')
        .mul(smoothstep(0.93, 0.98, dot(n, normalize(vec3(-0.45, 0.62, 0.64)))))
        .mul(0.9),
    );
  return m;
}
export function drops(list) {
  const g = balls(list, 1),
    m = glass(),
    mid = attribute('mid', 'vec4'),
    own = attribute('own', 'vec2'),
    ph = fract(NOW.t.mul(own.x.mul(0.07).add(0.03)).add(own.x.mul(13.7))),
    size = smoothstep(0, 0.6, ph).mul(0.65).add(0.35),
    q = positionLocal.sub(mid.xyz).toVar(),
    fall = max(ph.sub(0.93), 0).div(0.07),
    y = q.y.div(mid.w),
    thin = float(1).sub(smoothstep(-0.1, 1, y).mul(0.72)); // most only hang: one in three lets go
  const go = own.x.greaterThan(0.66).select(fall, float(0));
  m.positionNode = vec3(q.x.mul(thin), q.y.mul(1.35), q.z.mul(thin))
    .mul(size)
    .mul(go.greaterThan(0).select(float(0.8), float(1)))
    .add(mid.xyz)
    .sub(vec3(0, go.mul(go).mul(4.5), 0));
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
/** What flies up when something falls in. */
export function splashes() {
  const N = 46,
    r = dice(5),
    list = Array.from({ length: N }, () => ({ p: [0, 0, 0], r: 0.03 + 0.07 * r() ** 2, k: r() })),
    g = balls(list, 1),
    m = glass(),
    at0 = uniform(new Vector4(0, 0, 0, 9)),
    own = attribute('own', 'vec2'),
    t = at0.w,
    a = own.x.mul(6.283 * 7),
    v = own.y.mul(3.4).add(1.6),
    out = fract(own.x.mul(17.3)).mul(1.5).add(0.3),
    y = v.mul(t).sub(t.mul(t).mul(5));
  m.positionNode = positionLocal
    .mul(y.greaterThan(-0.1).select(float(1), float(0)))
    .add(vec3(at0.x.add(a.cos().mul(out).mul(t)), float(SEA).add(y), at0.z.add(a.sin().mul(out).mul(t).mul(0.7))));
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, at0 };
}
