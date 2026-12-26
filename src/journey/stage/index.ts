/** The journey's stage: one renderer, its camera (camera.ts), the light of the place he is in (lights.ts, reflections.ts), and the finishing (finish.ts), as fine as the machine can keep up with (pace.ts). */
import {
  Group,
  LinearSRGBColorSpace,
  NoToneMapping,
  PCFShadowMap,
  Scene,
  Vector3,
  WebGPURenderer,
  type Object3D,
  type Texture,
} from 'three/webgpu';
import { pmremTexture } from 'three/tsl';
import { place as spot } from '../../core/geometry';
import type { World } from '../../core/world';
import { loadPrints } from '../../render/prints';
import type { Stage } from '../../render/stage';
import type { Look, Place } from '../places/place';
import { createCamera } from './camera';
import { createFinish, STEPS } from './finish';
import { createLights } from './lights';
import { createPace } from './pace';
import { reflections } from './reflections';

export interface JourneyStage extends Stage {
  lamps: { sun: { intensity: number }; rim: { intensity: number } };
  /** He is in this place now. */ enter(p: Place): void;
  light(look: Look): void;
  follow(w: World, dt: number, snap?: boolean): void;
  hold: ReturnType<typeof createCamera>['hold'];
  size(w: number, h: number, dpr: number): void;
  /** 0 the finest of STEPS. null: whatever the machine can do. */ quality(step: number | null): void;
  draw(): void;
  /** Makes every shader for what is visible now, in the background, whether the camera sees it or not. */ compile(): Promise<void>;
  /** Something else is taking time: pictures say nothing about the machine now. */ busy: boolean;
  /** Tells the renderer that a new picture begins, which it otherwise only learns from the screen: without this he is missing from the first one. */ fresh(): void;
  /** Triangles and draw calls of the last picture, shadows and finishing included. */ cost: {
    triangles: number;
    calls: number;
  };
}

async function createRenderer(canvas: HTMLCanvasElement) {
  const r = new WebGPURenderer({ canvas, antialias: false, forceWebGL: true, powerPreference: 'high-performance' });
  await r.init();
  r.toneMapping = NoToneMapping; // finish.ts does it, last of all
  r.outputColorSpace = LinearSRGBColorSpace;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFShadowMap;
  r.info.autoReset = false;
  return r;
}

export async function createStage(canvas: HTMLCanvasElement): Promise<JourneyStage> {
  const [renderer] = await Promise.all([createRenderer(canvas), loadPrints()]),
    scene = new Scene(),
    pot = new Group(),
    view = createCamera(),
    lights = createLights(scene),
    finish = createFinish(renderer),
    seen = new Map<string, Texture>(),
    mirrored = pmremTexture(null!),
    cost = { triangles: 0, calls: 0 };
  scene.add(pot);
  let here: Place,
    forced = false,
    /** another place, another shadow */ moved = true,
    then = 0;
  const step = (n: number) => {
      finish.step(n);
      lights.shadows(STEPS[n].shadow);
    },
    pace = createPace(STEPS.length, step);
  step(0);
  /** Tells the pace how long the last picture took, if that says anything about the machine. */
  const measure = () => {
    const now = performance.now(),
      dt = then ? (now - then) / 1000 : 0;
    then = now;
    lights.cast(dt, forced || moved);
    moved = false;
    if (forced) return;
    if (stage.busy || document.hidden || dt <= 0 || dt > 1.5) pace.skip();
    else pace.took(dt);
  };
  /** The painting's focus is made for the painting's camera: this is how much further back ours stands. */
  const shift = (l: Look) => {
    if (view.held || l.focus.moves) return 0;
    const [a, b] = [here.painting.pos, here.painting.to];
    return view.distance() - Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  };
  const stage: JourneyStage = {
    renderer,
    busy: false,
    scene,
    camera: view.camera,
    cam: view.state,
    pot,
    cost,
    lamps: lights,
    enter(p) {
      here = p;
      moved = true;
      if (!seen.has(p.id)) seen.set(p.id, reflections(renderer, p.look));
      // always the same node with other contents: a new one would have every shader made again, at every door
      mirrored.value = seen.get(p.id)!;
      (scene as any).environmentNode = mirrored;
    },
    light(look) {
      lights.set(look, view.target, view.distance());
      finish.set(look, shift(look));
    },
    follow: (w, dt, snap) => view.follow(w, here, dt, snap),
    hold: view.hold,
    size(w, h, dpr) {
      view.camera.aspect = w / h;
      finish.size(w, h, dpr);
    },
    quality(n) {
      forced = n !== null;
      if (n !== null) step(n);
    },
    draw() {
      measure();
      renderer.info.reset();
      finish.draw(scene, view.camera);
      cost.triangles = renderer.info.render.triangles;
      cost.calls = renderer.info.render.drawCalls;
    },
    compile() {
      const culled: Object3D[] = [];
      scene.traverseVisible((o) => {
        if (o.frustumCulled) culled.push(o);
        o.frustumCulled = false;
      });
      const done = finish.compile(scene, view.camera);
      for (const o of culled) o.frustumCulled = true;
      return done;
    },
    fresh: () => (renderer as any)._nodes?.nodeFrame?.update(),
    onStage: (s, u, y, r) => new Vector3(...spot(s, u, y, r)),
  };
  return stage;
}
