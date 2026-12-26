/**
 * The traces he leaves. Crumbs, dry dust, drops of slip, dents and knuckle prints in soft clay, bits falling from a ledge that gives way,
 * and the crumbs that show where a throw will go. Few and chunky, all on twos, everything on the pot turning with it. Two draws.
 */
// @ts-nocheck
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import {
  Fn,
  attribute,
  clamp as tclamp,
  dot,
  exp,
  float,
  fract,
  length,
  normalize,
  positionGeometry,
  sin,
  smoothstep,
  texture,
  transformNormalToView,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { clamp, mix, wrap } from '../core/math';
import type { Clay } from '../core/level';
import type { Frame } from '../core/frame';
import type { World } from '../core/world';
import { delta, ledgeY, place, wallAngle, wallR, walkR, WALK } from '../core/geometry';
import { groundAt } from '../rules';
import { T as TUNE, scaleOf, throwSpeed } from '../rules/tuning';
import { detail } from '../render/clay';
import { rng } from '../core/noise';
import type { Stage } from '../render/stage';
import { SIGNS } from './acting';
import { LIME, along, createPieces } from './chunks/pieces';

const EARTH: Record<Clay, number[]> = {
  wet: [0.15, 0.05, 0.026],
  firm: [0.4, 0.155, 0.072],
  dry: [0.66, 0.45, 0.3],
  fired: [0.62, 0.21, 0.08],
  glazed: [0.7, 0.72, 0.68],
};
const SOFT: Record<Clay, number> = { wet: 1, firm: 0.5, dry: 0.12, fired: 0, glazed: 0 },
  G = 21;
const WHITE = [0.8, 0.82, 0.8];
const MAX = 100,
  MARKS = 26;

export function createFx(stage: Stage, w0: World) {
  let beat = -1,
    last = 0;
  const rnd = rng(5),
    spread = (a: number) => (rnd() - 0.5) * 2 * a;
  /** What the ground is made of there, seen: a place may have its own (stage.earth, by its name, linear), or it is clay. */
  const ground = (clay: Clay, place: string): number[] => (stage as any).earth?.[place] ?? EARTH[clay];
  const bits = createPieces(MAX + 14, { round: 1, rough: 0.9, bump: 0.25 });
  stage.pot.add(bits.mesh);
  const P: any[] = [],
    marks: any[] = [];

  // ---------------------------------------------------------------- marks pressed into the ground: a bowl with the clay it pushed up standing round it
  const mk = (() => {
    const A = 18,
      R = [0, 0.28, 0.52, 0.72, 0.86, 1.02, 1.24],
      pos: number[] = [],
      idx: number[] = [];
    for (const r of R)
      for (let i = 0; i < A; i++) {
        const a = (i / A) * Math.PI * 2;
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      }
    for (let j = 0; j < R.length - 1; j++)
      for (let i = 0; i < A; i++) {
        const a = j * A + i,
          b = j * A + ((i + 1) % A);
        if (j) idx.push(a, b, a + A);
        idx.push(b, b + A, a + A);
      }
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    const names = ['mR0', 'mR1', 'mR2', 'mCol'],
      B = names.map((n) => {
        const a = new InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
        a.setUsage(DynamicDrawUsage);
        g.setAttribute(n, a);
        return a;
      });
    g.instanceCount = 0;
    const m = new MeshStandardNodeMaterial(),
      vN = varyingProperty('vec3', 'vMarkN'),
      vQ = varyingProperty('vec4', 'vMarkQ'),
      col = attribute('mCol', 'vec4');
    const high = Fn(([q, own]) => {
      const a = q.x.mul(5).add(own.mul(40)),
        wob = sin(a)
          .mul(sin(q.y.mul(6).add(own.mul(17))))
          .mul(0.12),
        r = length(q).mul(wob.add(1));
      return exp(r.sub(0.86).div(0.15).pow2().negate())
        .mul(0.075)
        .sub(smoothstep(0.35, 0.85, r).oneMinus().mul(0.0));
    });
    m.positionNode = Fn(() => {
      const p = positionGeometry,
        rows = names.slice(0, 3).map((n) => attribute(n, 'vec4')),
        own = fract(rows[0].w.mul(7.3)),
        deep = col.w,
        q = p.xz,
        E = 0.05,
        h = (d) => high(q.add(d), own).mul(deep),
        y = h(vec2(0)).toVar(),
        put = (v) => vec3(dot(rows[0].xyz, v), dot(rows[1].xyz, v), dot(rows[2].xyz, v));
      // the bowl cannot sink through the ground, so it is told by its slopes: the light does the digging
      const r = length(q),
        bowl = smoothstep(0.5, 0.95, r)
          .oneMinus()
          .mul(smoothstep(0.0, 0.5, r))
          .mul(1.5)
          .mul(deep),
        dir = q.div(r.max(0.01));
      vN.assign(
        put(
          normalize(
            vec3(
              h(vec2(E, 0)).sub(y).div(E).negate().sub(dir.x.mul(bowl)),
              1,
              h(vec2(0, E)).sub(y).div(E).negate().sub(dir.y.mul(bowl)),
            ),
          ),
        ),
      );
      vQ.assign(vec4(q, r, deep));
      return put(vec3(q.x, y, q.y)).add(vec3(rows[0].w, rows[1].w, rows[2].w));
    })();
    const tx = texture(detail(), vQ.xy.mul(0.16));
    m.normalNode = transformNormalToView(normalize(normalize(vN).sub(vec3(tx.x.sub(0.5), 0, tx.y.sub(0.5)).mul(0.5))));
    m.colorNode = vec4(
      col.xyz.mul(smoothstep(0.2, 0.75, vQ.z).oneMinus().mul(vQ.w).mul(0.42).oneMinus()),
      smoothstep(0.92, 1.2, vQ.z)
        .oneMinus()
        .mul(smoothstep(0, 0.25, vQ.w))
        .mul(0.92),
    );
    m.roughnessNode = tclamp(float(0.62).add(col.x.mul(0.6)), 0.6, 0.95);
    m.transparent = true;
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -4;
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    stage.pot.add(mesh);
    return { g, B, mesh };
  })();
  const sh = (id: string) => w0.level.shells[id];
  /** A dent in soft ground. r: how wide, deep 0..1. */
  function mark(w: World, at: any, r: number, deep: number, long = 1) {
    const s = sh(at.shell);
    if (deep < 0.08 || (s.flat && !w.level.rules?.windsUp)) return; // (the shelf in the pot is wood)
    const g = groundAt(w, at.shell, at.u, 0.05, at.y - 0.3, at.y + 0.3);
    if (!g || g.id.startsWith('chunk') || g.clay === 'fired' || g.clay === 'glazed') return;
    const near = marks.find(
      (m) =>
        m.shell === at.shell &&
        Math.abs(m.y - g.y) < 0.2 &&
        Math.abs(delta(s, m.u, at.u)) * m.R < r * 0.6 &&
        m.r >= r * 0.8,
    );
    if (near) {
      near.t = Math.min(near.t, 0.2);
      return;
    }
    if (at.shell !== stage.cam.shell) return;
    if (marks.length >= MARKS) marks.shift();
    const gr = g.group ? w.groups[g.group] : null;
    marks.push({
      shell: at.shell,
      u: at.u,
      y: g.y,
      slope: g.slope,
      r,
      deep,
      long,
      t: 0,
      life: g.clay === 'wet' ? 16 : g.clay === 'firm' ? 7 : 3,
      col: ground(g.clay, at.shell),
      group: g.group,
      du: gr?.du ?? 0,
      dy: gr?.dy ?? 0,
      R: walkR(s, g.y),
      z: at.z ?? 0,
      on: g.id,
    });
  }
  const NO = { du: 0, dy: 0 },
    groupAt = (w: World, id?: string) => (id ? (w.groups[id] ?? NO) : NO);
  /** A piece flying off. kind: crumb, puff (dry dust, like cotton wool), drop (slip or water). dx, dy: which way, units a second. */
  function bit(
    at: any,
    kind: string,
    colour: number[],
    size: number,
    dx: number,
    dy: number,
    life: number,
    dz = spread(0.9),
    off = 0,
  ) {
    const s = sh(at.shell);
    if (P.length >= MAX) P.shift();
    const R = walkR(s, at.y);
    const under = at.floor === undefined ? groundAt(w0, at.shell, at.u, 0.05, at.y - 6, at.y + 0.25) : null,
      grp = under?.group ?? (at.y > 24.6 && at.shell === 'out' ? 'rim' : undefined),
      g0 = groupAt(w0, grp);
    P.push({
      grp,
      du: g0.du,
      dy: g0.dy,
      shell: at.shell,
      u: at.u + (off || spread(0.18)) / R,
      y: at.y + (at.up ?? 0.05),
      z: spread(0.22),
      vx: dx / R,
      vy: dy,
      vz: dz,
      k: kind,
      c: colour,
      r: size * (0.45 + 1.1 * rnd() ** 2),
      t: 0,
      life: life * (0.8 + 0.4 * rnd()),
      own: rnd(),
      floor: at.floor ?? under?.y ?? -99,
      rest: false,
      spin: rnd() * 6,
    });
  }
  const burst = (at: any, clay: Clay, n: number, force: number, side = 0) => {
    const c = ground(clay, at.shell);
    if (clay === 'glazed' || clay === 'fired') n = Math.ceil(n * 0.25);
    for (let i = 0; i < n; i++) {
      const d = (i % 2 ? 1 : -1) * (0.4 + rnd()) * force + side;
      if (clay === 'wet') bit(at, 'drop', c, 0.045, d * 1.1, (1.6 + 2.4 * rnd()) * force ** 0.5, 0.7);
      else if (clay === 'dry' && i % 2)
        bit(
          at,
          'puff',
          c.map((v) => v * 1.15),
          0.12,
          d * 0.6,
          0.7 * rnd(),
          0.5,
        );
      else bit(at, 'crumb', c, 0.045, d, (1.2 + 2 * rnd()) * force ** 0.5, 0.75);
    }
  };
  const lime = (at: any, n: number, force: number, dir = 0) => {
    for (let i = 0; i < n; i++)
      bit({ ...at, up: at.up ?? 0.5 }, 'crumb', LIME, 0.04, spread(force) + dir, 1 + 2.5 * rnd(), 0.8);
  };

  /** Is this on the part of the shell we can see? Inside, the near half of the pot is cut away, and whatever lay on it goes too. */
  const inView = (s: any, u: number, y: number) => {
    const c = stage.cam;
    if (s.flat) return true;
    const a = Math.abs(wrap(wallAngle(s, u) - c.a));
    return a < (s.side < 0 ? 1.55 : 1.9) && Math.abs(y - c.y) < c.view;
  };
  /** Down in the pot the clay is drained to moonlight, and so is whatever was knocked out of it. */
  const moonlit = (c: number[], own = false) => {
      if (stage.cam.shell !== 'in' || own) return c;
      const l = (c[0] * 0.35 + c[1] * 0.55 + c[2] * 0.1) * 1.3;
      T3[0] = mix(c[0], l * 1.15, 0.8);
      T3[1] = mix(c[1], l * 1.62, 0.8);
      T3[2] = mix(c[2], l * 2.05, 0.8);
      return T3;
    },
    T3 = [0, 0, 0];
  let seen = '',
    had = 0,
    ran = 0,
    foot = 1,
    runU = 0,
    wet = false;
  function hear(w: World, f: Frame) {
    const h = w.hero,
      k = scaleOf(h.size);
    for (const e of f.events) {
      const at = { shell: e.shell, u: e.u, y: e.y },
        p = e.power ?? 0.5,
        clay: Clay = e.clay ?? h.onClay ?? 'firm';
      if (!w.level.shells[e.shell]) continue;
      switch (e.type) {
        case 'jump':
          burst(at, groundAt(w, e.shell, e.u, 0.1, e.y - 0.4, e.y + 0.2)?.clay ?? 'firm', 3, 0.8, -h.face * 0.6);
          break;
        case 'spring':
          burst(at, groundAt(w, e.shell, e.u, 0.1, e.y - 0.6, e.y + 0.2)?.clay ?? 'firm', 7, 1.5);
          mark(w, at, 0.46 * k, 0.8);
          break;
        case 'land':
          if (p > 0.3) {
            burst(at, clay, Math.round(2 + 6 * p), 0.7 + 1.3 * p);
            mark(w, at, (0.3 + 0.16 * p) * k, SOFT[clay] * p * 1.1);
          }
          break;
        case 'slam':
          if (p > 0) {
            burst(at, clay, 14, 2.6);
            mark(w, at, 0.62 * k, Math.max(0.3, SOFT[clay]) * 1.25);
          }
          break;
        case 'squash':
          mark(w, at, 0.42 * k, SOFT[clay] * 0.6);
          break;
        case 'crumble': {
          const l = e.id && [...w.level.shells[e.shell].ledges, ...w.ridges].find((l) => l.id === e.id);
          if (l) {
            const a = l.path[0][0],
              b = l.path[l.path.length - 1][0];
            for (let i = 0; i < 20; i++) {
              const u = mix(a, b, (i + rnd()) / 20),
                y = ledgeY(w.level.shells[e.shell], l, u) ?? e.y;
              bit(
                { shell: e.shell, u, y: y - 0.15, floor: -99 },
                i % 3 ? 'crumb' : 'puff',
                EARTH.dry,
                i % 3 ? 0.13 : 0.2,
                spread(0.7),
                rnd() * 0.8,
                i % 3 ? 1.1 : 0.7,
                spread(0.5),
              );
            }
          } else burst(at, 'dry', 12, 1);
          break;
        }
        case 'splash':
          for (let i = 0; i < 11; i++)
            bit(at, 'drop', [0.05, 0.1, 0.13], 0.06, spread(2.2), 2.5 + 3 * rnd() * (0.5 + p), 0.8);
          break;
        case 'tear':
          lime({ ...at, up: 0.5 * k }, 3, 1.2);
          break;
        case 'throw':
          lime(at, 3, 0.8, h.face * 2);
          break;
        case 'stick':
          if (
            w.chunks.some(
              (l) =>
                l.state === 'stuck' &&
                l.shell === e.shell &&
                l.y < e.y - 0.1 &&
                Math.abs(l.u - e.u) < 0.6 &&
                w.level.own,
            )
          )
            break;
          /* clay on clay: nothing flies about */ lime({ ...at, up: 0.05 }, 5, 1.6);
          if (e.clay && e.clay !== 'glazed') burst(at, e.clay, 3, 0.8);
          break;
        case 'slide':
          lime({ ...at, up: 0 }, 2, 0.5);
          break;
        case 'absorb':
          lime({ ...at, up: 0.6 * k }, 2, 1);
          break;
        case 'crack':
          break;
        // the shell he was in flies off him in all directions; what he broke through comes down with him
        case 'set':
        case 'burst':
          for (let i = 0; i < (e.type === 'set' ? 5 : 26); i++)
            bit(
              { ...at, up: 0.7 * k * rnd() },
              'flake',
              WHITE,
              0.09,
              spread(e.type === 'set' ? 1.2 : 5),
              1 + 4 * rnd(),
              1,
            );
          break;
        case 'shatter':
          for (let i = 0; i < 24; i++)
            bit({ ...at, floor: -99 }, i % 4 ? 'flake' : 'puff', WHITE, 0.14, spread(3.4), 3 * rnd(), 1.1);
          break;
        case 'flattened':
          burst(at, clay, 10, 1.8);
          mark(w, at, 0.5 * k, SOFT[clay]);
          break;
        case 'peel':
          lime({ ...at, up: 0.05 }, 3, 0.8);
          break;
        case 'hurt':
          lime({ ...at, up: 0.5 * k }, 9, 3);
          break;
        case 'cling':
          lime({ ...at, up: 0.5 }, 2, 0.4);
          break;
        case 'bounce':
          break;
        case 'plate':
          if (p) burst(at, 'firm', 4, 0.8);
          break;
        case 'door':
          burst(at, 'firm', 4, 0.8);
          break;
        case 'check':
        case 'print':
          lime({ ...at, up: 0.1 }, 4, 1);
          break;
      }
    }
  }
  /** What he leaves behind him as he goes: knuckle prints, kicked-up bits, scrapings from a wall he slides down or pulls up. */
  function trail(w: World, dt: number) {
    const h = w.hero,
      k = scaleOf(h.size),
      s = sh(h.shell),
      d = Math.abs(delta(s, h.u, runU)) * walkR(s, h.y);
    runU = h.u;
    if (h.on && d < 1) ran += d;
    const at = { shell: h.shell, u: h.u, y: h.y },
      c = h.onClay ?? 'firm',
      sp = Math.abs(h.vx);
    if (h.on && ran > 0.8 * k + 0.25 && sp > 2.6) {
      ran = 0;
      foot = -foot;
      mark(
        w,
        { ...at, u: h.u + (Math.sign(h.vx) * 0.25 * k) / walkR(s, h.y), z: 0.2 + 0.1 * foot },
        0.115 * k + 0.02,
        SOFT[c] * 0.95,
        1.2,
      );
      if (c === 'dry' || c === 'wet' || rnd() < 0.4) burst(at, c, c === 'firm' ? 1 : 2, 0.7, -Math.sign(h.vx) * 1.2);
    }
    if (h.mode === 'pull') {
      for (let i = 0; i < 3; i++)
        bit({ ...at, up: -0.1 }, 'drop', EARTH.wet, 0.06, -Math.sign(h.vx) * (1 + 2 * rnd()), 1 + 2 * rnd(), 0.6);
    }
    if (h.mode === 'cling' && h.vy < -0.5 && rnd() < 0.6)
      bit(
        { ...at, u: h.u + (h.wall * 0.4 * k) / walkR(s, h.y), up: 0.4, floor: -99 },
        'crumb',
        EARTH.firm,
        0.04,
        -h.wall * 0.8,
        0.4,
        0.6,
      );
    if (h.on && c === 'dry' && sp < 1 && h.size > 1 && rnd() < 0.5)
      bit(
        { ...at, y: h.y - 0.4, u: h.u + spread(0.5) / walkR(s, h.y), floor: -99 },
        'crumb',
        EARTH.dry,
        0.05,
        0,
        0,
        0.8,
        spread(0.2),
      ); // the ledge is thinking about it
    let deep = false;
    for (const t of w.things) if (t.def.kind === 'water' && t.shell === h.shell && h.y < t.y - 0.1) deep = true;
    if (deep !== wet) {
      wet = deep;
      const y = h.y + 0.1;
      for (let i = 0; i < 10; i++)
        bit(
          { shell: h.shell, u: h.u, y, floor: -99 },
          'drop',
          [0.05, 0.1, 0.13],
          0.065,
          spread(2.4),
          2.4 + 3 * rnd(),
          0.7,
        );
    }
    void dt;
  }
  /** Finial's white: a crackle when he tears a side of himself loose, and when he has got away it falls off him in flakes. */
  function glaze(w: World) {
    const h = w.hero,
      g = h.glaze,
      k = scaleOf(h.size),
      lost = had - g,
      flake = (n: number, f: number, hi: number) => {
        for (let i = 0; i < n; i++)
          bit(
            { shell: h.shell, u: h.u, y: h.y, up: (0.1 + hi * rnd()) * k, floor: h.on ? h.y : -99 },
            'flake',
            WHITE,
            0.05,
            spread(f),
            0.6 + 1.6 * rnd(),
            0.9,
            0.35 + 0.5 * rnd(),
            spread(0.35),
          );
      };
    if (SIGNS.tug) flake(4, 1.6, 0.25);
    if (SIGNS.pour) {
      bit({ shell: h.shell, u: h.u, y: h.y, up: 0.62 * k }, 'drop', LIME, 0.05, 0, 0.1, 1.1, 0.35, -0.62 * k);
    }
    if (lost > 0.004)
      flake(lost > 0.1 ? 9 : 1 + (rnd() < 0.5 ? 1 : 0), lost > 0.1 ? 2.2 : 0.8, 0.95 * Math.max(g, 0.2));
    had = g;
  }
  /** Where a throw will go, laid out in crumbs of himself. */
  function aim(w: World) {
    const h = w.hero;
    if (!h.aim || h.mode === 'throw' || h.size <= 1 || h.mode === 'held') return;
    const s = sh(h.shell),
      k = scaleOf(h.size),
      R = walkR(s, h.y),
      up = h.aim.y > 0 && !(h.wind >= 0.08),
      f = h.face,
      t0 = 0.3;
    let vx,
      vy,
      x = f * 0.3 * k,
      y = h.y + 0.55 * k,
      z = 0;
    const g = TUNE.chunkG;
    if (up) {
      const [dx, dy] = TUNE.throwUp;
      vx = (f * dx) / t0;
      vy = (h.y + dy - y) / t0 + 0.5 * g * t0;
    } else {
      const q = h.wind ?? 0,
        v = throwSpeed(h.aim.y, q);
      vx = f * v[0] + h.vx * 0.35;
      vy = v[1] + Math.max(0, h.vy) * 0.2;
    }
    if (!Number.isFinite(vx + vy)) return;
    const n = up ? 7 : Math.round(16 + 8 * (h.wind ?? 0)),
      T = up ? t0 : 0.75 + 0.5 * (h.wind ?? 0),
      W = (px, py, pz, r, sq = 0) => {
        const u = h.u + px / R,
          a = u * s.side,
          rr = up ? mix(h.r, wallR(s, py) + s.side * 0.35, pz) : wallR(s, py) + s.side * WALK,
          q = place(s, u, py, rr);
        const X = [Math.cos(a), 0, -Math.sin(a)],
          Z = [Math.sin(a), 0, Math.cos(a)];
        if (s.side < 0)
          for (const v of [X, Z]) {
            v[0] *= -1;
            v[2] *= -1;
          }
        bits.add(
          q,
          X.map((v) => v * r * (1 + sq)),
          [0, r * (1 - sq * 0.7), 0],
          Z.map((v) => v * r * (1 + sq)),
          LIME,
          0,
          0,
          0,
          (px * 3.7) % 1,
        );
      };
    for (let i = 1; i <= n; i++) {
      const t = (i / n) * T,
        px = x + vx * t,
        py = y + vy * t - 0.5 * g * t * t,
        wob = 0.012 * Math.sin(beat * 2.3 + i * 2);
      if (!up && vy - g * t < 0) {
        const l = groundAt(w, h.shell, h.u + px / R, 0.1, py - 0.12, py + 0.35);
        if (l) {
          for (let j = 0; j < 5; j++) {
            const q = (j / 5) * 6.28 + beat * 0.35;
            W(px + 0.24 * Math.cos(q), l.y + 0.03, 0, 0.045, 0.3);
          }
          return;
        }
      }
      z = i / n;
      W(px, py + wob, z, 0.062 - 0.028 * z, 0);
    }
    if (up)
      for (let j = 0; j < 5; j++) {
        const q = (j / 5) * 6.28 + beat * 0.35;
        W(x + vx * t0 + 0.24 * Math.cos(q), h.y + TUNE.throwUp[1] + 0.1 + 0.16 * Math.sin(q), 1, 0.045, 0.2);
      }
  }

  return {
    update(w: World, f: Frame) {
      hear(w, f);
      if (f.beat === beat) return;
      const dt = clamp(f.t - last, 1 / 24, 1 / 8);
      beat = f.beat;
      last = f.t;
      trail(w, dt);
      const cur = stage.cam.shell;
      if (cur !== seen) {
        seen = cur;
        for (let i = P.length - 1; i >= 0; i--) if (P[i].shell !== cur) P.splice(i, 1);
      }
      glaze(w);
      bits.begin();
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i],
          s = sh(p.shell);
        p.t += dt;
        if (p.grp) {
          const g = groupAt(w, p.grp),
            a = g.du - p.du,
            b = g.dy - p.dy;
          p.u += a;
          p.y += b;
          if (p.floor > -90) p.floor += b;
          p.du = g.du;
          p.dy = g.dy;
        }
        if (p.t > p.life) {
          P.splice(i, 1);
          continue;
        }
        if (!p.rest) {
          p.u += p.vx * dt;
          p.z += p.vz * dt;
          if (p.k === 'puff') {
            p.vx *= 0.75;
            p.vz *= 0.75;
            p.y += (p.vy + 0.25) * dt;
          } else {
            p.vy -= G * dt;
            p.y += p.vy * dt;
            if (p.y < p.floor + 0.02 && p.vy < 0) {
              p.y = p.floor + 0.02;
              if (p.k === 'drop' || p.vy > -2.5) {
                p.rest = true;
              } else {
                p.vy *= -0.3;
                p.vx *= 0.5;
                p.vz *= 0.5;
              }
            }
          }
        }
        if (p.shell !== cur || !inView(s, p.u, p.y)) continue;
        const a = p.u * s.side,
          r = (s.flat ? WALK : wallR(s, p.y) + s.side * WALK) + s.side * p.z,
          c = s.flat ? [s.flat.x + p.u, p.y, s.flat.z + r] : place(s, p.u, p.y, r),
          q = p.t / p.life,
          X = s.flat ? [1, 0, 0] : [Math.cos(a) * s.side, 0, -Math.sin(a) * s.side],
          out = s.flat ? [0, 0, 1] : [Math.sin(a) * s.side, 0, Math.cos(a) * s.side];
        let R = p.r * (q > 0.75 ? 1 - (q - 0.75) * 3 : 1),
          ax;
        if (p.k === 'puff') R = p.r * Math.sin(Math.min(1, q * 1.6 + 0.25) * Math.PI * 0.93) * 1.3;
        if (p.k === 'drop') {
          if (p.rest) ax = [X.map((v) => v * R * 1.5), [0, R * 0.4, 0], out.map((v) => v * R * 1.3)];
          else {
            const vx = p.vx * walkR(s, p.y),
              d = [X[0] * vx + out[0] * p.vz, p.vy, X[2] * vx + out[2] * p.vz];
            ax = along(d, R, clamp(Math.hypot(...d) * 0.12, 0, 0.7));
          }
        } else {
          const t = p.rest ? p.spin : p.spin + p.t * 9,
            ca = Math.cos(t),
            sa = Math.sin(t),
            e = p.k === 'puff' ? 0.8 : p.k === 'flake' ? 0.2 : 0.65;
          ax = [
            X.map((v, j) => (v * ca + (j === 1 ? sa : 0)) * R),
            X.map((v, j) => (-v * sa + (j === 1 ? ca : 0)) * R * e),
            out.map((v) => v * R * 0.85),
          ];
        }
        bits.add(
          c,
          ax[0],
          ax[1],
          ax[2],
          moonlit(p.c, p.c === LIME),
          p.k === 'drop' || p.k === 'flake' ? 1 : 0,
          0,
          0,
          p.own,
        );
      }
      aim(w);
      bits.end();
      let n = 0;
      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i],
          s = sh(m.shell);
        m.t += dt;
        if (m.t > m.life) {
          marks.splice(i, 1);
          continue;
        }
        if (m.shell !== cur || !inView(s, m.u, m.y)) continue;
        const mc = moonlit(m.col);
        const gr = m.group ? w.groups[m.group] : null,
          u = m.u + (gr ? gr.du - m.du : 0),
          y = m.y + (gr ? gr.dy - m.dy : 0),
          a = u * s.side,
          c = s.flat
            ? [s.flat.x + u, y + 0.012, s.flat.z + WALK + m.z]
            : place(s, u, y + 0.012, wallR(s, y) + s.side * (WALK + m.z)),
          fade = m.deep * (1 - Math.max(0, m.t / m.life - 0.5) * 2) * (m.t < 0.1 ? 1.15 : 1),
          o = n++ * 4,
          X = s.flat ? [1, m.slope, 0] : [Math.cos(a) * s.side, m.slope, -Math.sin(a) * s.side],
          Z = s.flat ? [0, 0, 1] : [Math.sin(a) * s.side, 0, Math.cos(a) * s.side];
        for (let r = 0; r < 3; r++) {
          const b = mk.B[r].array as Float32Array;
          b[o] = X[r] * m.r * m.long;
          b[o + 1] = r === 1 ? m.r : 0;
          b[o + 2] = Z[r] * m.r;
          b[o + 3] = c[r];
        }
        (mk.B[3].array as Float32Array).set([mc[0], mc[1], mc[2], clamp(fade, 0, 1.3)], o);
      }
      mk.g.instanceCount = n;
      mk.mesh.visible = n > 0;
      for (const b of mk.B) b.needsUpdate = true;
    },
  };
}
