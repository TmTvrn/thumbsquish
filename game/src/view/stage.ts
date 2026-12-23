/** src/view/stage.ts: renderer, camera, lamp, moon, finishing. The studio stands still; the pot turns. */
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Group,
  HalfFloatType,
  HemisphereLight,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicNodeMaterial,
  NodeMaterial,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  QuadMesh,
  RenderTarget,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGPURenderer,
  type Texture,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp, damp, mix, smooth, wrap, type CamState, type Shell, type World, type Zone } from '../types';
import { SUN, loadPrints } from './clay';
import { delta, place, walkR, wallAngle, wallR, wallTop, WALK } from '../geom';
import { scaleOf } from '../sim/tune';
const { Fn, If, float, fract, renderOutput, screenUV, smoothstep, texture, uniform, vec2, vec3, vec4, dot, sin } =
  TSL as any;

/**
 * The light in the room right now. The stage keeps it up to date; characters with their own shading read it every frame.
 * dir: from the subject toward the light, in the room's axes (x right, y up, z toward the camera).
 */
export const LIGHT = {
  key: { dir: new Vector3(-0.62, 0.62, 0.62).normalize(), color: new Color(1.0, 0.8, 0.56), power: 4.6 },
  rim: { dir: new Vector3(0.75, 0.35, -0.55).normalize(), color: new Color(0.42, 0.58, 1.0), power: 2.6 },
  /** The soft light from everywhere, 1 = the studio at night, near 0 = deep inside the pot. */
  fill: 1,
};
/** The hanging lamp: where its bulb is in the room. */
export const LAMP = { y: 33 };
/** What shiny things see outside, and down inside the pot. */
export const ENV: { room: Texture; well: Texture } = {} as any;

export interface Stage {
  renderer: WebGPURenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  cam: CamState;
  /** Turns with the wheel. Everything on the pot goes in here, placed with geom.place(). Flat places and the room go straight into `scene`. */
  pot: Group;
  size(w: number, h: number, dpr: number): void;
  follow(w: World, dt: number, snap?: boolean): void;
  /** Where a place is in the room right now, after the pot has turned. */
  onStage(shell: Shell, u: number, y: number, r: number): Vector3;
  /** Triangles and draw calls of the last picture, shadows and finishing included. */
  cost: { triangles: number; calls: number };
  /** Hold the picture at a level: 2 full, 1 lighter, 0 lightest. null: let it follow the machine again, as it does by itself. */
  quality(q: 2 | 1 | 0 | null): void;
  /** 0 full, 1 lighter, 2 lightest: for small extras that can be left out. */
  level(): number;
  /** Once, when everything has been built: makes every shader now instead of in the middle of a jump. */
  warm(): void;
}

/** What each step down costs less of: pixels, the shadow map's side, how the soft edges are made (0 fourteen looks, 1 six, 2 none), and small extras. */
export const STEPS = [
  { scale: 1, shadow: 2048, finish: 0, tier: 0 },
  { scale: 0.84, shadow: 1024, finish: 1, tier: 1 },
  { scale: 0.7, shadow: 768, finish: 2, tier: 2 },
  { scale: 0.52, shadow: 768, finish: 2, tier: 2 },
] as const;
/**
 * The picture follows the machine: two slow stretches in a row and it steps down; a long good run and it tries again. A stretch is judged by its
 * middle frame, so a hitch is not slowness, and it looks away while loading, after a hidden tab, and just after any change.
 */
class Governor {
  level = 0;
  forced = false;
  private seen = new Float32Array(400);
  private acc = 0;
  private n = 0;
  private strikes = 0;
  private good = 0;
  private wait = 20;
  private since = 0;
  private warm = 4;
  private last = 0;
  constructor() {
    document.addEventListener('visibilitychange', () => this.rest(1.5));
    addEventListener('pageshow', () => this.rest(1.5));
  }
  /** Look away for so many seconds of drawn frames. */
  rest(t: number) {
    this.warm = Math.max(this.warm, t);
    this.acc = this.n = this.strikes = this.good = 0;
    this.last = 0;
  }
  tick(now: number): boolean {
    const dt = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    if (this.forced || document.hidden || dt <= 0) return false;
    if (dt > 0.4) {
      this.rest(1);
      this.last = now;
      return false;
    }
    if (this.warm > 0) {
      this.warm -= dt;
      return false;
    }
    this.since += dt;
    this.acc += dt;
    if (this.n < 400) this.seen[this.n++] = dt;
    if (this.acc < 2.5) return false;
    const mean = this.seen.subarray(0, this.n).sort()[this.n >> 1],
      capped = Math.abs(mean - 1 / 30) < 0.0012;
    this.acc = this.n = 0; // steady 30 is a battery saver, not a slow phone
    if (mean > 1 / 48 && !(capped && this.level > 0)) {
      this.good = 0;
      if (++this.strikes >= 2 && this.level < STEPS.length - 1) {
        if (this.since < this.wait) this.wait = Math.min(600, this.wait * 2);
        this.set(this.level + 1);
        return true;
      }
    } else {
      this.strikes = 0;
      if (mean < 1 / 57) this.good++;
      else this.good = 0;
      if (this.good > 5 && this.level > 0 && this.since > this.wait) {
        this.set(this.level - 1);
        return true;
      }
    }
    return false;
  }
  set(l: number) {
    this.level = l;
    this.since = 0;
    this.rest(1);
  }
}

export async function createStage(canvas: HTMLCanvasElement): Promise<Stage> {
  const Q = new URLSearchParams(location.search),
    renderer = new WebGPURenderer({
      canvas,
      antialias: false,
      forceWebGL: !Q.has('webgpu'),
      powerPreference: 'high-performance',
    });
  await renderer.init();
  await loadPrints();
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.info.autoReset = false;
  const scene = new Scene(),
    pot = new Group(),
    camera = new PerspectiveCamera(24, 1, 1, 260);
  scene.background = new Color(0.003, 0.004, 0.009);
  scene.add(pot);
  const sun = new DirectionalLight(LIGHT.key.color, LIGHT.key.power);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 3.2;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 50 });
  const moon = new DirectionalLight(LIGHT.rim.color, LIGHT.rim.power),
    sky = new HemisphereLight(0x30405e, 0x3a2418, 1.1);
  scene.add(sun, sun.target, moon, sky);
  const skyN = new Color(0x30405e),
    skyD = new Color(0x6f86d2),
    gndN = new Color(0x3a2418),
    gndD = new Color(0x9a6238);
  const cards: { m: MeshBasicNodeMaterial; by: Color; day: Color }[] = [];
  let mirror = (_k: number) => {};
  {
    // what shiny clay sees: a dark room, a window with its four panes, a lamp under its shade; or from inside, only the round opening far above
    const room = new Scene();
    room.background = new Color(0.006, 0.007, 0.012);
    const card = (s: Scene, x: number, y: number, z: number, w: number, h: number, c: number[], ox = 0, oy = 0) => {
      const m = new MeshBasicNodeMaterial();
      m.color.setRGB(c[0], c[1], c[2]);
      if (s === room) {
        const cool = c[2] > c[0],
          by = new Color(...(c as [number, number, number])),
          l = c[0] + c[1] + c[2];
        cards.push({
          m,
          by,
          day: cool
            ? new Color(l * 0.62, l * 0.4, l * 0.2)
            : l > 20
              ? new Color(0.9, 0.8, 0.7)
              : new Color(c[0] * 0.5 + 0.1, c[1] * 0.6 + 0.1, c[2] * 0.9 + 0.12),
        });
      }
      const q = new Mesh(new PlaneGeometry(w, h).translate(ox, oy, 0), m);
      q.position.set(x, y, z);
      q.lookAt(0, 0, 0);
      s.add(q);
    };
    card(room, -6.5, 5.5, 5.5, 3.2, 2.2, [26, 18, 10]);
    card(room, -7, 6, 5.8, 7, 5, [1.6, 1.0, 0.5]);
    for (const [x, y] of [
      [-1, 1.25],
      [1, 1.25],
      [-1, -1.25],
      [1, -1.25],
    ]) {
      card(room, 9, 3.5, -2.2, 1.7, 2.2, [3.4, 5.2, 10], x, y);
      card(room, 6.5, 3, 7, 1.0, 1.4, [0.55, 0.85, 1.6], x * 0.6, y * 0.65);
    }
    card(room, -8.5, -0.5, 4.2, 1.1, 9, [5.2, 3.2, 1.6]);
    card(room, 9, -1.5, 1.2, 1.5, 7, [1.3, 2.1, 4.2]); // tall soft strips: whatever is wet or glazed carries a long highlight down its side
    card(room, 0, -8, 0, 16, 16, [0.1, 0.055, 0.035]);
    card(room, -3, 0.5, 10, 9, 4, [0.16, 0.12, 0.1]);
    card(room, 2, 5, 9, 12, 0.5, [0.35, 0.26, 0.2]);
    const well = new Scene();
    well.background = new Color(0.002, 0.003, 0.006);
    card(well, 0.8, 9, 1.5, 5, 5, [2.2, 3.4, 7]);
    card(well, 0, 0, -10, 14, 8, [0.03, 0.03, 0.05]);
    const gen = new PMREMGenerator(renderer);
    const inRoom = gen.fromScene(room, 0.012);
    ENV.room = inRoom.texture;
    const bg = room.background as Color,
      dark = bg.clone(),
      pale = new Color(0.13, 0.095, 0.085);
    let shown = 0; // in the morning the room in every glaze is painted again, in a dozen small steps
    mirror = (k) => {
      const q = Math.round(k * 12) / 12;
      if (q === shown) return;
      shown = q;
      for (const c of cards) c.m.color.lerpColors(c.by, c.day, q);
      bg.lerpColors(dark, pale, q);
      const o = gen as any;
      o.fromScene(room, 0.012, 0.1, 100, { renderTarget: inRoom });
    };
    ENV.well = gen.fromScene(well, 0.02).texture;
    scene.environment = ENV.room;
    scene.environmentIntensity = 0.6;
  }
  // ---- finishing: a miniature's soft top and bottom, a dimmer edge, film grain. It takes the place of the plain copy to the screen, so it costs next to nothing.
  const film = new RenderTarget(4, 4, { type: HalfFloatType, samples: 4, depthBuffer: true }),
    uPix = uniform(new Vector3(1, 1, 0)),
    uSoft = uniform(1),
    uGain = uniform(0.98),
    uSeed = uniform(0),
    quad = new QuadMesh(new NodeMaterial());
  const finish = [14, 6, 0].map((taps) => {
    const m = new NodeMaterial();
    m.depthTest = m.depthWrite = false;
    m.fragmentNode = Fn(() => {
      const p = screenUV.toVar(),
        c = texture(film.texture, p).rgb.toVar(),
        y = p.y.sub(0.5),
        r = smoothstep(0.27, 0.56, y.abs()).mul(0.0105).mul(uSoft).toVar();
      if (taps)
        If(r.greaterThan(0.0009), () => {
          /* a glint counts for less among darker neighbours: else every one of them blurs into a ring of dots */ const dim =
              (t: any) => float(1).div(t.dot(vec3(0.4)).add(1)),
            w0 = dim(c),
            sum = c.mul(w0).toVar(),
            all = w0.toVar();
          for (let i = 1; i < taps; i++) {
            const a = i * 2.39996,
              q = Math.sqrt(i / (taps - 0.5));
            const t = texture(
                film.texture,
                p.add(vec2(Math.cos(a) * q, Math.sin(a) * q).mul(vec2(r.mul(uPix.y).div(uPix.x), r))),
              )
                .rgb.min(6)
                .toVar(),
              w = dim(t).toVar();
            sum.addAssign(t.mul(w));
            all.addAssign(w);
          }
          c.assign(sum.div(all));
        });
      const d = p.sub(0.5).mul(vec2(uPix.x.div(uPix.y).min(1.5).max(0.8), 1)),
        v = float(1).sub(smoothstep(0.3, 0.98, d.length()).mul(0.62));
      c.mulAssign(v.mul(uGain));
      const o = renderOutput(vec4(c, 1), ACESFilmicToneMapping, SRGBColorSpace).rgb,
        g = fract(sin(dot(p.mul(uPix.xy).floor(), vec2(12.9898, 78.233)).add(uSeed)).mul(43758.5453)).sub(0.5);
      return vec4(o.add(g.mul(0.022)), 1);
    })();
    return m;
  });
  const raw = renderer.render.bind(renderer),
    cost = { triangles: 0, calls: 0 },
    gov = new Governor(),
    measure = !Q.has('still') && !Q.has('sharp');
  let W = 4,
    H = 4,
    dpr = 1;
  const fit = () => {
    const step = STEPS[gov.level],
      k = dpr * step.scale;
    quad.material = finish[step.finish];
    if (sun.shadow.mapSize.x !== step.shadow) {
      sun.shadow.mapSize.set(step.shadow, step.shadow);
      sun.shadow.radius = (3.2 * step.shadow) / 2048;
    }
    renderer.setPixelRatio(k);
    renderer.setSize(W, H, false);
    const pw = Math.max(1, Math.floor(W * k)),
      ph = Math.max(1, Math.floor(H * k));
    film.setSize(pw, ph);
    uPix.value.set(pw, ph, 0);
  };
  (renderer as any).render = (s: any, c: any) => {
    if (s !== scene || c !== camera) return raw(s, c);
    /* shadows come through here too */ if (measure && gov.tick(performance.now())) fit();
    renderer.info.reset();
    renderer.setRenderTarget(film);
    raw(s, c);
    renderer.setRenderTarget(null);
    uSeed.value = (uSeed.value + 1.37) % 61;
    quad.render(renderer);
    cost.triangles = renderer.info.render.triangles;
    cost.calls = renderer.info.render.drawCalls;
  };

  {
    const keep = renderer.getRenderTarget();
    film.setSize(4, 4);
    renderer.setRenderTarget(null);
    for (const m of finish) {
      quad.material = m;
      quad.render(renderer);
    }
    quad.material = finish[0];
    renderer.setRenderTarget(keep);
  } // all three made ready now: none of them is a hitch later

  const cam: CamState = { shell: 'out', a: 0, y: 2, view: 7.2, cut: 0 },
    fixed = Number(Q.get('view')) || 0,
    T = new Vector3(),
    L = { y: 0, in: 0, dawn: 0 },
    dir = new Vector3();
  let lead = 0,
    aspect = 1,
    shake = 0,
    shakeT = 9,
    wasSlam = false,
    dip = 0,
    front = 0,
    lookY = 0;
  const zoneAt = (w: World): Zone | null => {
    const h = w.hero;
    let best: Zone | null = null;
    for (const z of w.level.zones)
      if (z.shell === h.shell && z.zoom && h.y >= z.y0 && h.y <= z.y1) {
        const s = w.level.shells[z.shell],
          mid = (z.u0 + z.u1) / 2,
          d = s.flat ? h.u - mid : wrap(h.u - mid);
        if (Math.abs(d) <= (z.u1 - z.u0) / 2 + 1e-6 || z.u1 - z.u0 > 6.28) best = z;
      }
    return best;
  };
  /** Lamp and moon as seen from height y. He climbs toward the lamp, passes it, and then it shines from below. */
  const light = (inside: number, y: number, dawn: number) => {
    const d = LAMP.y - y,
      key = LIGHT.key,
      rim = LIGHT.rim,
      night = 1 - smooth(0, 0.45, dawn),
      day = smooth(0.45, 1, dawn),
      high = smooth(35, 43, y),
      between = smooth(0.2, 0.45, dawn) * smooth(0.85, 0.5, dawn); // the minute when lamp and sun are both weak belongs to the sky
    if (inside > 0.5) {
      const down = smooth(-2, 16, y);
      key.dir.set(0.2, 0.84, 0.5).normalize();
      key.color.setRGB(0.55, 0.8, 1.0);
      key.power = mix(3.2, 5.0, down) * (1 + dawn);
      rim.dir.set(-0.72, 0.3, -0.55).normalize();
      rim.color.setRGB(0.5, 0.62, 1);
      rim.power = mix(0.8, 1.7, down);
      LIGHT.fill = mix(0.2, 0.42, down) + dawn * 0.4;
    } else {
      if (dawn < 0.45) {
        key.dir.set(-12.5, 11 * Math.tanh(d / 13), 8.5).normalize();
        key.color.setRGB(1.0, 0.77, 0.5);
        key.power = (4.9 + 1.5 * Math.exp(-((d / 7) ** 2)) - 1.6 * high) * night;
      } else {
        key.dir.set(0.9, mix(0.1, 0.36, day), 0.34).normalize();
        key.color.setRGB(1.0, mix(0.42, 0.7, day), mix(0.2, 0.36, day));
        key.power = 9 * day;
      } // the sun comes up red and turns to honey
      rim.dir.set(mix(0.78, 0.7, high), clamp((27 - y) * 0.022, 0.12, 0.42), mix(-0.5, -0.05, high)).normalize();
      rim.color.setRGB(mix(0.4, 1, dawn), mix(0.57, 0.66, dawn), mix(1, 0.44, dawn));
      rim.power = mix(3.0, 4.2, high) * (1 - 0.35 * dawn) + 1.6 * between;
      LIGHT.fill = 1 + 0.25 * high - 0.12 * dawn + 0.5 * between;
    }
  };
  return {
    renderer,
    scene,
    camera,
    pot,
    cam,
    cost,
    quality(q) {
      gov.forced = q !== null;
      const l = q === null ? gov.level : 2 - q;
      if (l !== gov.level) {
        gov.set(l);
        fit();
      }
    },
    level: () => STEPS[gov.level].tier,
    /** Draws everything there is once, on a picture the size of a stamp, so that no shader has to be made while somebody is playing. */
    warm() {
      const stamp = new RenderTarget(8, 8, { type: HalfFloatType, samples: 4, depthBuffer: true }),
        was: [any, boolean, boolean][] = [];
      scene.traverse((o) => {
        was.push([o, o.visible, o.frustumCulled]);
        o.visible = true;
        o.frustumCulled = false;
      });
      try {
        (renderer as any)._nodes?.nodeFrame?.update();
        /* a new frame, or the shadows are not drawn again */ renderer.setRenderTarget(stamp);
        raw(scene, camera);
      } finally {
        renderer.setRenderTarget(null);
        for (const [o, v, f] of was) {
          o.visible = v;
          o.frustumCulled = f;
        }
        stamp.dispose();
      }
    },
    size(w, h, k) {
      W = w;
      H = h;
      dpr = k;
      aspect = w / h;
      fit();
    },
    follow(w, dt, snap = false) {
      const h = w.hero,
        shot = w.shot,
        at = shot ?? h,
        s = w.level.shells[at.shell],
        wide = clamp(1.35 / aspect, 1, 1.75),
        z = shot ? null : zoneAt(w);
      lead = snap ? h.face * 0.8 : damp(lead, h.mode === 'held' ? 0 : h.face * 0.8 + h.vx * 0.13, 1.6, dt); // units ahead of him, so we see where he is going
      dip = damp(dip, h.on || shot ? 0 : clamp((h.vy + 5.5) * 0.55, -4.2, 0), h.on ? 3 : 5, dt); // falling: look at where he will land
      // whatever a scene wants to look at: if he is in it, he is in it whole, on a narrow screen too
      let su = shot?.u ?? 0;
      if (shot && h.shell === at.shell) {
        const R = s.flat ? 1 : walkR(s, h.y),
          half = ((fixed || shot.view * wide) * aspect) / 2,
          d = delta(s, h.u, su) * R;
        if (Math.abs(d) < half + 1.2 && Math.abs(h.y + 0.5 - shot.y) < (shot.view * wide) / 2)
          su += (d - clamp(d, 0.5 - half, half - 0.5)) / R;
      }
      const zoom = z?.zoom ? (z.zoom > 3 ? z.zoom : 7.2 / z.zoom) : 7.2,
        tall = (wide - 1) / 0.75;
      // on a narrow screen he is never less than about a twelfth of it, whatever a place or a glance asks for; a scene that holds him may go as far back as it likes
      const most = Math.max(7.2 * wide, (10.5 * scaleOf(h.size)) / aspect),
        asked = (shot ? shot.view : zoom) * wide,
        view =
          fixed ||
          (tall > 0 && !(shot && h.mode === 'held') ? mix(asked, Math.min(asked, most), Math.min(1, tall * 2)) : asked);
      // he climbs: a tall picture has him low in it, and lowest at the foot of the pot, where there is only wheel below him
      const over =
        s.top && s.side > 0
          ? smooth(8, 0.5, wallTop(s, w.grow) - h.y)
          : 0; /* near the rim there is only the room above him: then the pot is what we want to see */
      const up = mix(0.208, 0.262 + (s.id === 'out' ? 0.03 * smooth(4, 0, h.y) : 0) - 0.235 * over, tall),
        y = shot ? shot.y : h.y + (tall > 0 ? up * view : 1.5 * Math.min(1.3, view / 7.2)) + dip;
      // in a place that wants to be seen whole, a narrow picture leans toward the middle of it, but never so far that he is near the edge
      const R0 = s.flat ? 1 : Math.max(4, wallR(s, h.y));
      let goal = 0;
      if (!shot && z && zoom > 7.2 && !s.flat && tall > 0) {
        goal = wrap((z.u0 + z.u1) / 2 - h.u) * R0;
        for (const l of s.ledges)
          if (l.group && l.group !== 'rim' && l.path.length < 9) {
            const um = (l.path[0][0] + l.path[l.path.length - 1][0]) / 2,
              d = wrap(um - h.u) * R0;
            if (Math.abs(d) < 7 && Math.abs(l.path[0][1] + (w.groups[l.group]?.dy ?? 0) - h.y) < 7) goal = d / 2;
          }
      }
      const lean = clamp(goal === 0 ? 0 : goal - lead, -0.36 * view * aspect, 0.36 * view * aspect) * tall;
      const u = shot ? su : (w.front ?? h.u + (lead + lean) / R0),
        a = s.flat ? u : wallAngle(s, u);
      const ride = !shot && h.mode === 'cling' && h.vy > 7;
      /* up the string: he is the only thing that stands still in the picture */ if (ride) lead = damp(lead, 0, 8, dt);
      const jump = snap || cam.shell !== at.shell || !!shot?.cut,
        rate = shot ? (shot.rate ?? 2) : ride ? 18 : 7;
      cam.shell = at.shell;
      if (jump) {
        cam.a = a;
        cam.y = y;
        cam.view = view;
      } else {
        const d = s.flat ? a - cam.a : wrap(a - cam.a);
        cam.a += d * (1 - Math.exp(-dt * rate));
        cam.y = damp(
          cam.y,
          ride ? h.y + 1 : y,
          ride ? 16 : shot ? rate : h.on ? 4 : h.vy < -4 ? 2.2 - (h.vy + 4) * 0.55 : 2.2,
          dt,
        );
        if (!shot && !ride && h.mode !== 'lost')
          cam.y = clamp(cam.y, h.y - cam.view * 0.34, h.y + cam.view * mix(0.3, 0.33, tall));
        cam.view = damp(cam.view, view, shot ? rate : 1.6, dt);
      }
      cam.cut = s.side < 0 ? 1 : 0;
      // a slam lands with weight: the picture drops a little and settles
      if (wasSlam && h.on) {
        shake = 0.05 + 0.016 * h.size;
        shakeT = 0;
      }
      wasSlam = h.mode === 'slam';
      shakeT += dt;
      const jolt = shakeT < 0.6 ? -shake * Math.exp(-shakeT * 9) * Math.cos(shakeT * 34) : 0;
      const f = s.flat ? s.flat.z + WALK : wallR(s, cam.y) * s.side + WALK;
      front = jump ? f : damp(front, f, 4, dt);
      lookY = cam.y + jolt;
      const x = s.flat ? s.flat.x + cam.a : 0,
        d = cam.view / 2 / Math.tan((camera.fov * Math.PI) / 360),
        pitch = 0.13;
      camera.position.set(x, lookY + Math.sin(pitch) * d, front + Math.cos(pitch) * d);
      camera.lookAt(x, lookY, front);
      camera.aspect = aspect;
      camera.near = Math.max(0.5, d * 0.2);
      camera.far = d + 160;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (!s.flat) pot.rotation.y = -cam.a + (s.side < 0 ? Math.PI : 0);
      pot.updateMatrixWorld();
      L.in = s.side < 0 ? 1 : 0;
      L.dawn = w.dawn;
      L.y = jump ? h.y : damp(L.y, shot ? cam.y : h.y, 3, dt);
      light(L.in, L.y, w.dawn);
      sun.shadow.intensity = L.in ? 0.56 : 1;
      sun.color.copy(LIGHT.key.color);
      sun.intensity = LIGHT.key.power;
      moon.color.copy(LIGHT.rim.color);
      moon.intensity = LIGHT.rim.power;
      sky.intensity = 1.15 * LIGHT.fill;
      sky.color.lerpColors(skyN, skyD, w.dawn);
      sky.groundColor.lerpColors(gndN, gndD, w.dawn);
      scene.environmentIntensity = L.in ? 0.5 : 0.6 + 0.4 * w.dawn;
      mirror(w.dawn);
      SUN.k.value = L.in ? 0 : smooth(0.4, 1, w.dawn);
      SUN.dir.value.copy(LIGHT.key.dir);
      uGain.value = 0.98 + 0.3 * w.dawn * w.dawn;
      uSoft.value = clamp(9 / cam.view, 0.35, 1.1);
      // one shadow map, wrapped round what is in the picture. It moves in whole steps of its own grain, so that shadow edges do not crawl.
      const half = clamp(cam.view * 0.62 * Math.max(1, Math.min(aspect, 1.45)), 5, 34),
        sc = sun.shadow.camera;
      if (Math.abs(sc.right - half) > half * 0.12) {
        sc.left = -half;
        sc.right = half;
        sc.top = half;
        sc.bottom = -half;
        sc.far = 24 + half * 2 + 12;
        sc.updateProjectionMatrix();
      }
      T.set(x, cam.y, front - 1.5);
      dir.copy(LIGHT.key.dir);
      snapTo(T, dir, (sc.right * 2) / sun.shadow.mapSize.x);
      sun.target.position.copy(T);
      sun.position.copy(T).addScaledVector(dir, 24 + half * 0.5);
      sun.target.updateMatrixWorld();
      moon.position.copy(LIGHT.rim.dir).multiplyScalar(20);
    },
    onStage(shell, u, y, r) {
      const v = new Vector3(...place(shell, u, y, r));
      return shell.flat ? v : v.applyMatrix4(pot.matrixWorld);
    },
  };
}
const R = new Vector3(),
  U = new Vector3(),
  UP = new Vector3(0, 1, 0);
function snapTo(p: Vector3, d: Vector3, grain: number) {
  R.crossVectors(UP, d).normalize();
  U.crossVectors(d, R);
  const a = p.dot(R),
    b = p.dot(U);
  p.addScaledVector(R, Math.round(a / grain) * grain - a).addScaledVector(U, Math.round(b / grain) * grain - b);
}
