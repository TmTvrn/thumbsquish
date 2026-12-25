// What can be told about his acting without drawing it: nothing in a drawing is ever not a number, at any size through every move,
// and however the big body is stretched or pressed, there is as much of him as before.
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import { bulkOf } from '../src/rules/tuning';
import { journey } from '../src/journey/level';
import * as canyon from '../src/journey/places/canyon/level';
import { createActor } from '../src/hero/acting';
import { createBulk, frame, limbs, ring, RN } from '../src/hero/body/big-body.js';

/** A round lump of points where his skin would be: all the big body asks of the mesh. */
const skin = () => {
  const n = 200,
    P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    P.set([1.5 * Math.cos(a), 1.55 + 1.5 * Math.sin(a), 0], i * 3);
  }
  return {
    attributes: {
      position: { array: P },
      limb: { array: new Float32Array(n * 4) },
      ids: { array: new Uint8Array(n * 4) },
    },
  };
};
const finite = (x: unknown): boolean =>
  typeof x === 'number'
    ? Number.isFinite(x)
    : !x || typeof x !== 'object' || Object.values(x as object).every((y) => finite(y));

/** [keys, seconds]: run, turn, stop, jump, land, press, crawl, spring, throw, call, run off again. */
const MOVES: [Partial<Input>, number][] = [
  [{}, 0.3],
  [{ x: 1 }, 0.8],
  [{ x: -1 }, 0.7],
  [{}, 0.8],
  [{ jump: true }, 0.4],
  [{}, 1.2],
  [{ squash: true, y: -1 }, 0.8],
  [{ squash: true, y: -1, x: 1 }, 0.4],
  [{ squash: true, y: -1, jump: true }, 0.3],
  [{}, 1.4],
  [{ throw: true }, 0.6],
  [{}, 0.8],
  [{ call: true }, 0.2],
  [{}, 0.6],
  [{ x: 1, jump: true }, 0.5],
  [{ x: 1 }, 0.8],
];

describe('his acting', () => {
  it('is all numbers, at every size from 1 to 13, through every move', () => {
    for (let size = 1; size <= 13; size++) {
      const w = createWorld(journey([{ ...canyon.level, start: { u: -4, y: 0.1 } }])),
        actor = createActor(),
        bulk = createBulk(skin());
      w.hero.size = size;
      let t = 0;
      const see = (name: string) => {
        const h = w.hero,
          P = actor.beat(w, 1 / 12, 0, 0);
        bulk.run(1 / 12, {
          k: bulkOf(h.size),
          x: h.u,
          y: h.y,
          vx: h.vx,
          vy: h.vy,
          on: h.on,
          calm: !!actor.S.shear,
          skid: !!actor.S.shear,
          press: actor.S.press,
          around: { ground: () => (h.on ? h.y : -99), left: -1e9, right: 1e9, he: null },
        });
        bulk.draw(1 / 12, h.u, h.y, 0.22, h.on ? 0 : -99, 0, actor.S);
        const at = `size ${size}, ${name}, step ${t}`;
        expect(finite(P), at).toBe(true);
        expect([...ring, ...limbs, ...frame].every(Number.isFinite), at).toBe(true);
      };
      for (const [keys, secs] of MOVES)
        for (let k = 0; k < secs * 120; k++) {
          step(w, { ...noInput(), ...keys });
          actor.hear(w, w.events);
          w.events = [];
          if (++t % 10 === 0) see(JSON.stringify(keys));
        }
      w.hero.mode = 'held';
      w.hero.act = 'pressed';
      for (let k = 0; k < 24; k++) see('under a foot');
    }
  });

  /** The clay the shader is told of: the outline's area, times how deep he is. */
  const amount = () => {
    let a = 0;
    for (let i = 0; i < RN; i++) {
      const j = (i + 1) % RN;
      a += ring[i * 4] * ring[j * 4 + 1] - ring[j * 4] * ring[i * 4 + 1];
    }
    return (Math.abs(a) / 2) * frame[6];
  };
  const settled = (press: number) => {
    const bulk = createBulk(skin()),
      how = { k: 1, x: 0, y: 0, vx: 0, vy: 0, on: 'ground', press };
    for (let i = 0; i < 40; i++) bulk.run(1 / 12, { ...how, around: { ground: () => 0, left: -9, right: 9 } });
    return bulk;
  };

  it('keeps as much of him when he is stretched in the air or flung to one side', () => {
    const bulk = settled(1);
    const drawn = (stretch: number, tip: number, shear: number) => {
      bulk.draw(1 / 12, 0, 0, 0.22, -99, 0, { stretch, tip, shear });
      return amount();
    };
    const whole = drawn(1, 0, 0);
    for (const [stretch, tip, shear] of [
      [1.55, 0.34, 0],
      [1.4, -0.34, 0],
      [1, 0, 0.45],
      [1.2, 0, -0.45],
    ])
      expect(Math.abs(drawn(stretch, tip, shear) / whole - 1), `${stretch} ${tip} ${shear}`).toBeLessThan(0.05);
  });

  it('pressed flat is one wide cake with as much clay in it', () => {
    const volume = (press: number) => {
      settled(press).draw(1 / 12, 0, 0, 0.22, 0, 0);
      expect(frame[10]).toBe(1);
      return [frame[0] * frame[3] * frame[6], frame[0] / frame[3]];
    };
    const [low, wide] = volume(0.34),
      [less] = volume(0.45);
    expect(wide).toBeGreaterThan(2);
    expect(Math.abs(low / less - 1)).toBeLessThan(0.01);
  });

  it('shows ow, sly, and puppy eyes with distinct lids, pupils, and finite poses', () => {
    const fresh = (size: number) => {
      const w = createWorld(journey([{ ...canyon.level, start: { u: -4, y: 0.1 } }])),
        actor = createActor();
      w.hero.size = size;
      for (let k = 0; k < 30; k++) step(w, noInput());
      w.events = [];
      return { w, actor };
    };

    // Puppy eyes at <= 3 pinches: droopy upper lids and large dilated pupils
    const pup = fresh(2);
    let pupPose = pup.actor.beat(pup.w, 1 / 12, 0, 0);
    for (let i = 0; i < 8; i++) pupPose = pup.actor.beat(pup.w, 1 / 12, 0, 0);
    expect(finite(pupPose)).toBe(true);
    expect(pupPose.eye[0].pupil).toBeGreaterThan(0.4);
    expect(pupPose.eye[0].up).toBeLessThan(65);

    // Ow! on hurt event: bulging eyes and pinprick pupils
    const owCase = fresh(8);
    owCase.actor.beat(owCase.w, 1 / 12, 0, 0);
    owCase.actor.hear(owCase.w, [{ type: 'hurt', shell: 'canyon', u: -4, y: 0.1, id: 'beast' }]);
    let owPose = owCase.actor.beat(owCase.w, 1 / 12, 0, 0);
    for (let i = 0; i < 3; i++) owPose = owCase.actor.beat(owCase.w, 1 / 12, 0, 0);
    expect(finite(owPose)).toBe(true);
    expect(owPose.eye[0].ball).toBeGreaterThan(1.25);
    expect(owPose.eye[0].pupil).toBeLessThan(-0.3);

    // Sly on solved machine event: half-shut angled upper lids
    const slyCase = fresh(8);
    slyCase.actor.beat(slyCase.w, 1 / 12, 0, 0);
    slyCase.actor.hear(slyCase.w, [{ type: 'gear', shell: 'canyon', u: 0, y: 0, id: 'snap', power: 1 }]);
    let slyPose = slyCase.actor.beat(slyCase.w, 1 / 12, 0, 0);
    for (let i = 0; i < 4; i++) slyPose = slyCase.actor.beat(slyCase.w, 1 / 12, 0, 0);
    expect(finite(slyPose)).toBe(true);
    expect(slyPose.eye[0].up).toBeLessThan(55);
  });

  it('shows poker face, melting puddle, triumph, and ornament with finite poses', () => {
    const runAct = (act: string, beats: number) => {
      const w = createWorld(journey([{ ...canyon.level, start: { u: -4, y: 0.1 } }])),
        actor = createActor();
      w.hero.size = 6;
      w.hero.mode = 'held';
      w.hero.act = act;
      let pose = actor.beat(w, 1 / 12, 0, 0);
      for (let i = 0; i < beats; i++) pose = actor.beat(w, 1 / 12, 0, 0);
      expect(finite(pose), act).toBe(true);
      return pose;
    };

    const poker = runAct('poker', 4);
    expect(poker.tooth[0].z).toBeLessThan(-0.1);
    expect(poker.eye[0].up).toBeGreaterThan(75);

    const melt = runAct('melt', 18);
    expect(melt.eye[0].pupil).toBeLessThan(-0.4);
    expect(melt.eye[0].ball).toBeGreaterThan(1.2);

    const triumph = runAct('triumph', 4);
    expect(triumph.eye[0].pupil).toBeGreaterThan(0.25);

    const ornament = runAct('pretend', 6);
    expect(ornament.eye[1].yaw).not.toBe(0);
  });
});
