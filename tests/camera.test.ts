import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { createCamera } from '../src/journey/stage/camera';
import type { Place } from '../src/journey/places/place';
import type { World } from '../src/core/world';
import { settings } from '../src/core/settings';

const DT = 1 / 60,
  ASPECTS = [16 / 9, 4 / 3, 390 / 844];
/** The places' own cameras. */
const CAMERAS: Record<string, Place['camera']> = {
  canyon: { back: 17, up: 2.3, high: 0.35, fov: 27, stop: [-13.4, 14.2, 2.2, 8] },
  climb: { back: 17.5, up: 3.5, high: -2.9, fov: 28, stop: [-7, 12, 3.4, 13] },
  cave: { back: 14.5, up: 1.3, high: 0.2, fov: 28, stop: [-8.4, 8.6, 0.4, 3] },
  feet: { back: 18.5, up: 2.8, high: -0.9, fov: 28, stop: [-9.4, 18.2, 2.6, 6] },
};
const world = (shell = 'canyon') =>
  ({
    hero: { shell, u: 0, y: 0, vx: 0, vy: 0, face: 1, wind: 0, on: 'x', mode: 'stand' },
    flags: {},
    shot: null,
  }) as unknown as World;
function rig(aspect: number, shell = 'canyon') {
  const view = createCamera(),
    w = world(shell),
    place = { camera: CAMERAS[shell] } as Place;
  view.camera.aspect = aspect;
  view.follow(w, place, DT, true);
  return {
    ...view,
    w,
    run(s: number, each?: () => void) {
      for (let i = 0; i < s / DT; i++) {
        view.follow(w, place, DT);
        each?.();
      }
    },
    /** How far in from the nearer side edge a point is, in units (less than 0: out of the picture). */
    inside(u: number, y: number) {
      const p = new Vector3(u, y, 0).project(view.camera),
        half = Math.tan((view.camera.fov * Math.PI) / 360) * view.camera.position.distanceTo(view.target) * aspect;
      return (1 - Math.abs(p.x)) * half;
    },
    height(u: number, y: number) {
      return Math.abs(new Vector3(u, y, 0).project(view.camera).y);
    },
  };
}

describe('camera', () => {
  it('keeps him inside the picture while he winds up a far throw, and at the end walls', () => {
    for (const aspect of ASPECTS)
      for (const shell of ['canyon', 'climb'])
        for (const face of [1, -1] as const) {
          const c = rig(aspect, shell),
            h = c.w.hero,
            [left, right] = CAMERAS[shell].stop;
          let least = 9;
          const look = () => (least = Math.min(least, c.inside(h.u, h.y + 0.5)));
          h.face = face;
          h.wind = 1;
          c.run(3, look);
          h.wind = 0;
          // runs to the wall and past where the picture stops, at his speed
          const end = face > 0 ? right + 5 : left - 5;
          h.vx = face * 6;
          c.run(Math.abs(end) / 6, () => {
            look();
            h.u += h.vx * DT;
          });
          h.vx = 0;
          h.wind = 1;
          c.run(2, look);
          expect(least, `${shell} ${aspect} ${face}`).toBeGreaterThan(1);
        }
  });
  it('draws back a little more while winding, only upright', () => {
    for (const aspect of ASPECTS) {
      const c = rig(aspect),
        before = c.state.view;
      c.w.hero.wind = 1;
      c.run(4);
      if (aspect < 1) expect(c.state.view / before).toBeCloseTo(1.15, 2);
      else expect(c.state.view).toBeCloseTo(before, 5);
    }
  });
  it('goes over to a shot and back softly, shows a giant upright too, and takes him up again at once', () => {
    for (const aspect of ASPECTS) {
      const c = rig(aspect, 'climb'),
        start = { ...c.state };
      let prev = { ...c.state },
        speed = 0,
        jump = 0,
        peak = 0,
        first = 0;
      const look = () => {
        const v = Math.hypot(c.state.a - prev.a, c.state.y - prev.y, c.state.view - prev.view) / DT;
        jump = Math.max(jump, Math.abs(v - speed));
        first ||= v;
        speed = v;
        peak = Math.max(peak, v);
        prev = { ...c.state };
      };
      c.w.shot = { shell: 'climb', u: 8, y: 11, view: 45 };
      c.run(2, look);
      // 20 high, and as wide
      for (const [u, y] of [
        [8, 1],
        [8, 21],
      ])
        expect(c.height(u, y), `${aspect}`).toBeLessThan(1);
      expect(c.inside(-2, 11)).toBeGreaterThan(0);
      expect(c.inside(18, 11)).toBeGreaterThan(0);
      const there = c.state.view - start.view;
      expect(first, 'starts gently').toBeLessThan(0.25 * peak);
      const far = c.state.view;
      c.w.shot = null;
      c.run(0.5, look);
      expect(far - c.state.view).toBeGreaterThan(0.25 * there);
      c.run(2, look);
      expect(c.state.view).toBeCloseTo(start.view, 0);
      expect(c.state.a).toBeCloseTo(start.a, 0);
      expect(jump, 'no jerk: change of speed in one picture, units a second').toBeLessThan(0.25 * peak);
    }
  });
  it('a shot of another place is nothing to it; a cut is there at once', () => {
    const c = rig(16 / 9, 'climb'),
      start = { ...c.state };
    c.w.shot = { shell: 'canyon', u: 8, y: 11, view: 45 };
    c.run(1);
    expect(c.state).toEqual(start);
    c.w.shot = { shell: 'climb', u: 8, y: 11, view: 45, cut: true };
    c.run(DT);
    expect([c.state.a, c.state.y, c.state.view]).toEqual([8, 11, 45]);
  });
  it('a shot keeps what it must in the picture beside him, however the screen is held', () => {
    for (const aspect of ASPECTS)
      for (const u of [-4.9, -3.5, -2.8]) {
        const c = rig(aspect, 'cave');
        c.w.hero.u = u;
        c.w.shot = { shell: 'cave', u: -2.3, y: 1.3, view: 14.5, rate: 3, keep: -7.2 };
        c.run(3);
        expect(c.inside(-7.2, 1.1), `the eye, ${aspect}`).toBeGreaterThan(0.8);
        expect(c.inside(u, 0.5), `him, ${aspect}`).toBeGreaterThan(0.8);
      }
    const far = rig(390 / 844, 'cave');
    far.w.hero.u = 2;
    far.w.shot = { shell: 'cave', u: -0.4, y: 1.3, view: 14.5, keep: -7.2 };
    far.run(3);
    expect(far.inside(2, 0.5), 'he comes first').toBeGreaterThan(0.8);
  });
  it('on an upright screen keeps whoever is after him in the picture, and him', () => {
    for (const gap of [-5, -7, 5]) {
      const c = rig(390 / 844, 'canyon');
      c.w.hero.u = 0;
      c.w.company = gap;
      c.run(4);
      expect(c.inside(0, 0.5), `him, ${gap}`).toBeGreaterThan(0.8);
      expect(c.inside(gap, 1), `the other, ${gap}`).toBeGreaterThan(0);
    }
    const wide = rig(16 / 9, 'canyon'),
      alone = rig(16 / 9, 'canyon');
    wide.w.company = wide.w.hero.u - 5;
    wide.run(2);
    alone.run(2);
    expect(wide.state).toEqual(alone.state);
  });
  it('jolts for a big foot, as much as the player wants', () => {
    const jolt = (shell: string, shake: number) => {
      settings.shake = shake;
      const c = rig(16 / 9, shell);
      let most = 0;
      c.w.flags.thump = 1;
      c.run(0.6, () => (most = Math.max(most, Math.abs(c.target.y - c.state.y))));
      settings.shake = 1;
      return most;
    };
    expect(jolt('feet', 0)).toBe(0);
    expect(jolt('feet', 0.5)).toBeCloseTo(jolt('feet', 1) / 2, 6);
    expect(jolt('feet', 1)).toBeGreaterThan(0.05);
  });
});
