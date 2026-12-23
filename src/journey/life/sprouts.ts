/**
 * Knobbly plants, a few bent stalks with a ball on each. All of a place in two meshes; the bending is in the shader, the springs behind it are here.
 * berry (L1): one rough brown-red foot that forks, coral waxy balls.     jelly (L4, L7): clear stalks from one spot, clear balls with a warm spark where the stalk goes in.
 */
// @ts-nocheck
import { BufferAttribute, Color, Group, MeshPhysicalNodeMaterial, Mesh, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { LAYERS } from '../materials/textures';
import { tri } from '../materials/matter';
import { dice, join, boulder, strand, v3 } from '../sculpt';
import { bell, facing, hide, ray, rgb, sight, upward } from '../materials/living';
const {
  abs,
  attribute,
  clamp,
  cos,
  float,
  mix,
  modelWorldMatrix,
  normalGeometry,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  uniformArray,
  varying,
  vec3,
  vec4,
} = TSL as any;
export interface Sprout {
  x: number;
  y: number;
  z: number;
  h: number;
  seed: number;
  /** how many balls (3 to 5, by the seed) */ n?: number;
  /** which way the whole plant leans: how far its top goes sideways, as a part of h */ lean?: number;
  /** how big its balls are, 1 is normal */ ball?: number;
  /** how thick its stalks are, 1 is normal */ thick?: number;
}

export function sprouts(
  at: Sprout[],
  skin: 'berry' | 'jelly',
  o: {
    /** colours of a berry plant's balls and stalks: one for all, or several to deal out */ ball?: string | string[];
    stalk?: string;
    /** how finely the balls are made (26) */ detail?: number;
  } = {},
) {
  const wet = skin === 'jelly',
    root = new Group(),
    stems = [],
    balls = [],
    plants = [],
    arms = [];
  const tag = (g, plant, arm, w, foot, c, r, dark) => {
    const P = g.attributes.position,
      n = P.count,
      a = new Float32Array(n * 4),
      b = new Float32Array(n * 4),
      f = new Float32Array(n * 3),
      s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const y = P.getY(i),
        q = c ? 1 : Math.min(1, Math.max(0, (y - foot.y) / w));
      a.set([plant, arm, q, r], i * 4);
      f.set([foot.x, foot.y, foot.z], i * 3);
      const o = c ?? v3(P.getX(i), y, P.getZ(i));
      b.set([o.x, o.y, o.z, c ? 1 : 0], i * 4);
      s[i] = dark(q, P.getX(i), y, P.getZ(i));
    }
    g.setAttribute('who', new BufferAttribute(a, 4));
    g.setAttribute('mid', new BufferAttribute(b, 4));
    g.setAttribute('foot', new BufferAttribute(f, 3));
    g.setAttribute('shade', new BufferAttribute(s, 1));
    for (const k of ['uv', 'band']) g.deleteAttribute(k);
    return g;
  };
  at.forEach((p, I) => {
    const d = dice(p.seed * 13 + 5),
      n = p.n ?? 3 + (p.seed % 3 === 0 ? 0 : p.seed % 3 === 1 ? 1 : 2),
      h = p.h,
      foot = v3(p.x, p.y, p.z),
      lean = (p.lean ?? (d() - 0.5) * 0.14) * h,
      R = 0.205 * h ** 0.42 * (p.ball ?? 1),
      T = (wet ? 0.052 : 0.07) * h ** 0.5 * (p.thick ?? 1),
      fork = wet || n === 1 ? 0 : 0.4 + 0.12 * d();
    plants.push({ p, h, lx: 0, vx: 0, duck: 0, vd: 0, glow: 0, t: d() * 9, last: 0 });
    const spot = (t) => v3(p.x + lean * t * t, p.y + h * t, p.z),
      F = spot(fork);
    if (fork)
      stems.push(
        tag(
          strand(
            [v3(p.x, p.y - 0.12, p.z), v3(p.x + 0.02 * h, p.y + h * fork * 0.5, p.z), F, v3(F.x, F.y + 0.02, F.z)],
            (t) => T * (1.62 - 0.12 * t) * (1 - 0.5 * t ** 5),
            { sides: 10, step: 0.05, bark: 0.34, seed: p.seed },
          ),
          I,
          -1,
          h,
          foot,
          null,
          0,
          (q) => 0.55 + 0.5 * Math.min(1, q * 4),
        ),
      );
    for (let i = 0; i < n; i++) {
      const side = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2,
        k = n === 1 ? 1 : 0.8 + 0.2 * (1 - Math.abs(side)) + (d() - 0.5) * 0.12,
        tall = n === 1 ? 1 : n > 3 && i % 2 ? k * 0.78 : k,
        r = R * (n === 1 ? 1 : 0.86 + 0.28 * d()) * (i % 2 && n > 3 ? 0.84 : 1),
        out = side * (0.12 * h + R * (n > 3 ? 0.95 : 0.62)) * (0.9 + 0.2 * d()),
        deep = ((i % 2 ? -1 : 1) * 0.55 + (d() - 0.5) * 0.4) * R * (n === 1 ? 0 : 1);
      const c = v3(p.x + lean + out, p.y + h * tall, p.z + deep),
        a = fork
          ? F.clone().add(v3(side * T * 0.4, -0.2 * h, 0))
          : v3(p.x + side * T * 0.9, p.y - 0.1, p.z + deep * 0.3),
        A = arms.length,
        bow = 0.14 + 0.2 * d();
      arms.push({ x: 0, v: 0, y: 0, vy: 0, t: d() * 9, I, w: 0.8 + 0.5 * d() });
      const m1 = a
          .clone()
          .lerp(c, 0.5)
          .add(v3(-(c.x - a.x) * bow, 0, 0)),
        top = c.clone().addScaledVector(c.clone().sub(m1).normalize(), -r * 0.72);
      stems.push(
        tag(
          strand([a, m1, top], (t) => T * ((fork ? 1.25 : 1.12) - 0.34 * t + (wet ? 0.12 * Math.max(0, t - 0.8) : 0)), {
            sides: 9,
            step: Math.max(0.05, h * 0.05),
            bark: wet ? 0.08 : 0.3,
            seed: p.seed * 5 + i,
          }),
          I,
          A,
          h,
          foot,
          null,
          0,
          (q) => (wet ? q : (0.62 + 0.45 * Math.min(1, q * 4)) * (q > tall - 0.24 ? 0.8 : 1)),
        ),
      );
      const g = boulder([r, r * (wet ? 1.06 : 0.97), r], {
        seed: p.seed * 3 + i,
        rough: 0.045,
        scale: 0.9,
        detail: h < 0.4 ? 16 : (o.detail ?? 26),
      });
      g.translate(c.x, c.y, c.z);
      if (Array.isArray(o.ball)) {
        const k = new Color(o.ball[(p.seed + i) % o.ball.length]),
          q = new Float32Array(g.attributes.position.count * 3);
        for (let j = 0; j < q.length; j += 3) k.toArray(q, j);
        g.setAttribute('hue', new BufferAttribute(q, 3));
      }
      balls.push([
        c.z,
        tag(g, I, A, h, foot, c, r, (q, x, y, z) => {
          let s = 0.8 + (0.25 * (y - c.y + r)) / (2 * r);
          return s;
        }),
      ]);
    }
  });
  // plants: lean x, duck, glow, -    arms: x, y of the ball against its plant, how squashed
  const PL = plants.map(() => new Vector4()),
    AR = arms.map(() => new Vector4()),
    Up = uniformArray(PL.length ? PL : [new Vector4()], 'vec4'),
    Ua = uniformArray(AR.length ? AR : [new Vector4()], 'vec4');
  const who = attribute('who', 'vec4'),
    mid = attribute('mid', 'vec4'),
    foot = attribute('foot', 'vec3'),
    pl = Up.element(who.x.add(0.5).toInt()),
    ar = Ua.element(who.y.max(0).add(0.5).toInt()).mul(who.y.greaterThan(-0.5).select(float(1), float(0)));
  const bend = (q) => {
    const t = who.z,
      up = q.y.sub(foot.y),
      w = pow(t, 1.7),
      s = float(1).sub(pl.y.mul(smoothstep(0, 0.25, t)));
    return vec3(
      q.x
        .sub(foot.x)
        .mul(pl.y.mul(0.5).add(1))
        .add(foot.x)
        .add(pl.x.mul(w))
        .add(ar.x.mul(pow(t, 2.2))),
      foot.y
        .add(up.mul(s))
        .sub(abs(pl.x).mul(w).mul(0.25))
        .add(ar.y.mul(t.mul(t))),
      q.z,
    );
  };
  const place = () => {
    const o = positionGeometry.sub(mid.xyz),
      sq = ar.z.mul(mid.w);
    return bend(mid.xyz).add(o.mul(vec3(sq.mul(0.5).add(1), float(1).sub(sq), sq.mul(0.5).add(1))));
  };
  const mesh = (list, m) => {
    m.positionNode = place();
    const M = new Mesh(join(list), m);
    M.castShadow = M.receiveShadow = true;
    M.frustumCulled = false;
    root.add(M);
    return M;
  };
  if (stems.length) {
    if (!wet) {
      mesh(
        stems,
        hide({
          layer: 'skin',
          tint: o.stalk ?? '#865039',
          size: 0.6,
          bump: 2.6,
          rough: 0.78,
          contrast: 2,
          shade: true,
        }),
      );
      const f = facing(),
        up = upward();
      mesh(
        balls.map((b) => b[1]),
        hide({
          layer: 'berry',
          tint: Array.isArray(o.ball) ? '#ffffff' : (o.ball ?? '#b64e3e'),
          size: 0.8,
          bump: 2,
          rough: 0.46,
          coat: 0.28,
          contrast: 1.25,
          shade: true,
          then: (c) =>
            mix(
              Array.isArray(o.ball) ? c.mul(varying(attribute('hue', 'vec3'))) : c,
              rgb('#e8907a'),
              pow(float(1).sub(f), 3).mul(0.4),
            ).mul(mix(float(0.72), float(1.08), smoothstep(-0.9, 0.5, up))),
        }),
      );
    } else {
      const glow = varying(pl.z),
        D = sight(),
        W = (q) => varying(modelWorldMatrix.mul(vec4(q, 1)).xyz),
        jam = (p) => tri(p, normalGeometry, float(LAYERS.indexOf('jelly')));
      const s = new MeshPhysicalNodeMaterial(),
        h = varying(attribute('shade', 'float')),
        f = facing(),
        t = jam(positionGeometry.mul(1.6)).toVar();
      s.colorNode = mix(rgb('#8a5f5a'), rgb('#b9826c'), h).mul(0.55);
      s.roughness = 0.2;
      s.clearcoat = 1;
      s.clearcoatRoughness = 0.12;
      s.metalness = 0;
      s.emissiveNode = mix(rgb('#8a5c50'), rgb('#d98350'), smoothstep(0.25, 0.95, h))
        .mul(mix(float(0.25), float(1.25), pow(h, 2.5)))
        .mul(pow(f, 0.8).mul(0.75).add(0.25))
        .mul(t.a.mul(0.9).add(0.55))
        .mul(glow.mul(0.9).add(1))
        .add(
          rgb('#e8b49a')
            .mul(pow(float(1).sub(f), 2.4))
            .mul(0.3),
        );
      mesh(stems, s);
      // the balls: drawn from the back to the front, and a little see-through
      const m = new MeshPhysicalNodeMaterial(),
        c = W(bend(mid.xyz)),
        r = varying(who.w),
        spark = c.sub(vec3(0, r.mul(0.6), 0)),
        d1 = ray(spark, D),
        d0 = ray(c.add(vec3(0, r.mul(0.1), 0)), D),
        q = jam(positionGeometry.add(TSL.normalWorld.mul(-0.12)).mul(1.5)).toVar(),
        edge = pow(float(1).sub(f), 2.6).toVar();
      m.colorNode = rgb('#a8705c').mul(0.5);
      m.roughness = 0.1;
      m.clearcoat = 1;
      m.clearcoatRoughness = 0.04;
      m.metalness = 0;
      const spec = smoothstep(0.6, 0.8, q.a).mul(smoothstep(-0.6, 0.3, upward()).oneMinus().mul(0.7).add(0.3)),
        fire = bell(d1, r.mul(0.24))
          .mul(1.9)
          .add(bell(d1, r.mul(0.62)).mul(0.42))
          .toVar();
      m.emissiveNode = rgb('#ff8a34')
        .mul(fire)
        .mul(q.a.mul(0.7).add(0.7))
        .mul(glow.mul(1.4).add(1))
        .add(rgb('#d98a66').mul(bell(d0, r).mul(0.3)).mul(q.a.mul(1.5).add(0.15)).mul(glow.add(1)))
        .add(rgb('#ffa85c').mul(spec).mul(0.5))
        .add(
          mix(rgb('#f0b8a0'), rgb('#b7bfe0'), smoothstep(-0.2, 0.8, upward()))
            .mul(edge)
            .mul(0.55),
        );
      m.transparent = true;
      m.opacityNode = clamp(float(0.62).add(edge.mul(0.6)).add(fire.mul(0.3)), 0, 1);
      mesh(
        balls.sort((a, b) => a[0] - b[0]).map((b) => b[1]),
        m,
      ).castShadow = false;
    }
  }
  let beat = -1;
  return {
    root,
    update(w, f) {
      const H = w.hero,
        here = root.visible;
      for (const e of f.events)
        if (here && (e.type === 'land' || e.type === 'slam' || e.type === 'bounce'))
          for (const a of plants) {
            const dx = a.p.x - e.u,
              D = Math.hypot(dx, (a.p.y - e.y) * 1.3, a.p.z * 0.5),
              k = Math.max(0, 1 - D / (e.type === 'slam' ? 4 : 2.6)) * (0.4 + (e.power ?? 0.5));
            a.vd += 5 * k;
            a.vx += Math.sign(dx || 1) * 2.2 * k;
            a.glow = Math.max(a.glow, Math.min(1, k * 1.6));
          }
      if (f.beat === beat) return;
      const gone = beat < 0 ? 1 : Math.min(3, f.beat - beat);
      beat = f.beat;
      for (let s = 0; s < gone * 4; s++) {
        const dt = 1 / 48;
        for (const a of plants) {
          const dx = a.p.x + (a.p.lean ?? 0) * a.h * 0.5 - H.u,
            up = H.y + 0.5 - a.p.y,
            near = Math.max(0, 1 - Math.hypot(dx, a.p.z * 0.45) / 1.35) * (up > -0.6 && up < a.h + 0.9 ? 1 : 0),
            run = Math.min(1, Math.abs(H.vx) / 3),
            k = near * run;
          a.t += dt;
          a.glow += ((k > 0.15 ? 1 : 0) - a.glow) * dt * (k > 0.15 ? 9 : 1.1);
          const wind = 0.022 * a.h * (Math.sin(a.t * 1.3) + 0.6 * Math.sin(a.t * 2.17 + 1)),
            toX = wind + k * a.h * 0.2 * (Math.sign(H.vx) || 1),
            toD = k * 0.42 + near * 0.05 * (1 - run);
          a.vx += ((toX - a.lx) * 70 - a.vx * 5.5) * dt;
          a.lx += a.vx * dt;
          a.vd += ((toD - a.duck) * 120 - a.vd * 7) * dt;
          a.duck = Math.max(-0.12, Math.min(0.5, a.duck + a.vd * dt));
        }
        for (const m of arms) {
          const a = plants[m.I];
          m.t += dt;
          const x = 0.018 * a.h * Math.sin(m.t * 1.7 * m.w) - a.vx * 0.05,
            y = a.vd * 0.028 * a.h;
          m.v += ((x - m.x) * 60 * m.w - m.v * 4) * dt;
          m.x += m.v * dt;
          m.vy += ((y - m.y) * 90 - m.vy * 5) * dt;
          m.y += m.vy * dt;
        }
      }
      plants.forEach((a, i) => PL[i].set(a.lx, a.duck, a.glow, 0));
      arms.forEach((m, i) => AR[i].set(m.x, m.y, Math.max(-0.16, Math.min(0.2, -m.vy * 0.12)), 0));
    },
  };
}
