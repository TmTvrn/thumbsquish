import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import * as cave from '../src/journey/places/cave/level';
import * as shore from '../src/journey/places/shore/level';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import { Euler, MeshBasicMaterial, Quaternion, Vector3 } from 'three/webgpu';
import { MEAN } from '../src/journey/materials/textures';
import { hooded, LIDS } from '../src/journey/beast/parts';

const { BORED, WATCH } = cave;
const come = (size = JOURNEY_PINCHES): World => {
  const w = createWorld(journey([cave.level, shore.level]));
  w.hero.size = size;
  return w;
};
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
/** So long (or until `till`) with these keys; says what happened. */
const run = (w: World, secs: number, i: (w: World) => Partial<Input> = () => ({}), till = () => false) => {
  const said: string[] = [];
  for (let k = 0; k < secs * 120 && !till(); k++) {
    step(w, { ...noInput(), ...i(w) });
    for (const e of w.events) said.push(e.type);
    w.events = [];
  }
  return said;
};
const said0 = (w: World) => w.hero.mode === 'hurt';
const gone = (w: World) => w.hero.shell !== 'cave';
/** Right, and quite still while something looks. */
const sensibly = (w: World) => ({ x: cave.isWatched(w) ? 0 : 1 });

describe('inside the rock, something looks in', () => {
  for (const size of [1, 5, 13]) {
    it(`is not walked through by holding right, at size ${size}`, () => {
      const w = come(size);
      let far = -9;
      const said = run(w, 30, (q) => {
        far = Math.max(far, q.hero.u);
        return { x: 1 };
      });
      expect(gone(w)).toBe(false);
      expect(far).toBeLessThan(WATCH.sill);
      expect(said.filter((s) => s === 'hurt').length).toBeGreaterThan(2);
      expect(w.hero.size).toBe(size);
      expect(clay(w)).toBe(size);
    });
    it(`is crossed by keeping still when it looks, at size ${size}`, () => {
      const w = come(size);
      const said = run(w, 12, sensibly, () => gone(w));
      expect(w.hero.shell).toBe('shore');
      expect(said).not.toContain('hurt');
      expect(w.t).toBeLessThan(8);
      expect(w.hero.size).toBe(size);
      expect(w.shot).toBe(null);
    });
    it(`can still be crossed after many bumps, from wherever he is, at size ${size}`, () => {
      for (const keys of [{ x: 1 }, { x: 1, jump: true }, { x: 1, squash: true }, { x: -1 }]) {
        const w = come(size);
        let k = 0;
        run(w, 9, () => ({ ...keys, jump: !!keys.jump && k++ % 90 < 50 }));
        run(w, 4); // lets go: it loses interest
        expect(w.flags.eye).toBe(BORED);
        run(
          w,
          12,
          () => ({ x: 1 }),
          () => gone(w),
        );
        expect(w.hero.shell).toBe('shore');
        expect(w.hero.size).toBe(size);
      }
    });
  }
  it('shakes him back towards the crack, never into the wall or out of the place', () => {
    const w = come(1);
    run(
      w,
      3,
      () => ({ x: 1 }),
      () => !!w.flags.bumps,
    );
    expect(w.flags.bumps).toBe(1);
    run(w, 0.7);
    expect(w.hero.u).toBeCloseTo(WATCH.back, 0);
    expect(w.hero.y).toBeCloseTo(0, 1);
  });
  describe('once it has lost him', () => {
    it('goes through everything it feels, one after the other, and starts again', () => {
      const w = come();
      const seen: number[] = [];
      run(w, 5, () => ({}));
      expect(w.flags.eye).toBe(BORED);
      run(w, 36, (q) => {
        if (seen[seen.length - 1] !== q.flags.mood) seen.push(q.flags.mood);
        return { x: q.flags.mood >= cave.SPOT && q.hero.u < -0.6 ? 1 : 0 };
      });
      const from = seen.indexOf(cave.SPOT);
      expect(seen.slice(from, from + 9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 1]);
      expect(w.hero.size).toBe(JOURNEY_PINCHES);
    });
    it('never gets as far as him', () => {
      const w = come();
      run(w, 20, (q) => {
        if (q.flags.eye === BORED && q.hero.u > cave.eyeX(q)) expect(q.hero.u - cave.eyeX(q)).toBeGreaterThan(1.2);
        return { x: q.flags.eye === BORED && q.hero.u < -2.2 ? 1 : 0 };
      });
    });
    it('shuts its lids on him who stands before them, and he only flies further in', () => {
      const w = come();
      const said = run(w, 14, (q) => ({ x: q.flags.eye === BORED && q.hero.u < -2.3 && !said0(q) ? 1 : 0 }));
      expect(said).toContain('hurt');
      expect(w.hero.u).toBeGreaterThan(-2);
      expect(w.hero.size).toBe(JOURNEY_PINCHES);
    });
  });
  it('leaves thrown clay his, to call back, while it looks', () => {
    const w = come();
    run(w, 1);
    run(w, 0.05, () => ({ throw: true }));
    run(w, 3);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
    run(w, 0.05, () => ({ call: true }));
    run(w, 3);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
  });
  it('does not look when he is set down further in', () => {
    const w = createWorld(journey([{ ...cave.level, start: { u: 0, y: 0.1 } }]));
    run(w, 3);
    expect(cave.isWatched(w)).toBe(false);
    expect(w.shot).toBe(null);
  });
});

describe('the cave below', () => {
  const { BELOW } = cave;
  const steer = (w: World, to: number, extra: Partial<Input> = {}): Partial<Input> => ({
    x: Math.abs(w.hero.u - to) < 0.12 ? 0 : Math.sign(to - w.hero.u),
    ...extra,
  });
  /** Hop onto a target ledge (or past it to `also`): walk to launchU, then jump until clearing targetY. */
  const hopTo = (
    w: World,
    id: string,
    launchU: number,
    aimU: number,
    targetY: number,
    also: string[] = [],
    secs = 5,
  ) => {
    const ok = () => w.hero.on === id || also.includes(w.hero.on ?? '');
    run(
      w,
      2.5,
      (q) => steer(q, launchU),
      () => ok() || (Math.abs(w.hero.u - launchU) < 0.22 && Math.abs(w.hero.vx) < 1.2),
    );
    let k = 0;
    run(
      w,
      secs,
      (q) => {
        k++;
        const grounded = !!q.hero.on && !ok(),
          big = q.hero.size > 4;
        return {
          x: ok() ? 0 : Math.sign(aimU - q.hero.u),
          jump: big ? (grounded ? k % 60 < 20 : q.hero.vy > 0 && q.hero.y < targetY + 0.35) : grounded && k % 60 === 1,
        };
      },
      ok,
    );
  };

  for (const size of [13, 1]) {
    it(`walks pool -> sap niche -> flyer ledges back up to the shore at size ${size}`, () => {
      const w = come(size);
      // 1. Cross the eye cleanly and stop over the drop-in crevice on `way`
      run(
        w,
        10,
        (q) => (cave.isWatched(q) ? {} : steer(q, 1.1)),
        () => w.hero.on === 'way' && Math.abs(w.hero.u - 1.1) < 0.2 && Math.abs(w.hero.vx) < 0.5,
      );
      expect(w.hero.on).toBe('way');

      // 2. Duck down through the crevice into the dark pool
      run(
        w,
        3,
        () => ({ squash: true }),
        () => w.hero.on === 'pool',
      );
      expect(w.hero.on).toBe('pool');
      expect(w.hero.y).toBeLessThan(BELOW.poolY);

      // Swim left into the pocket and hide in the dark water without dying
      run(
        w,
        4,
        () => ({ x: -1 }),
        () => w.hero.u < -0.5,
      );
      const floatY = w.hero.y;
      run(w, 1.5, () => ({ squash: true }));
      expect(w.hero.on).toBe('pool');
      expect(w.hero.y).toBeLessThan(floatY - 0.1);
      expect(w.hero.mode).not.toBe('lost');
      expect(clay(w)).toBe(size);

      // 3. Jump out of the pool onto fly1, then duck behind the slow sap fall into the niche
      hopTo(w, 'fly1', 1.6, 2.5, BELOW.fly[0].y, ['niche'], 6);
      expect(['fly1', 'niche']).toContain(w.hero.on);

      run(
        w,
        7,
        () => ({ x: 1, squash: true }),
        () => !!w.flags.nicheFound && w.hero.u > 6.8,
      );
      expect(w.flags.nicheFound).toBe(1);

      // Duck back out of the niche past the sap fall onto fly1
      run(
        w,
        7,
        () => ({ x: -1, squash: true }),
        () => w.hero.on === 'fly1' && w.hero.u < 3.4,
      );
      expect(w.hero.on).toBe('fly1');

      // 4. Climb the flyer's ledges back up onto `way`
      hopTo(w, 'fly2', 3.0, 3.85, BELOW.fly[1].y, ['fly3', 'fly4', 'way'], 5);
      if (w.hero.on !== 'way') hopTo(w, 'fly3', 3.4, 2.3, BELOW.fly[2].y, ['fly4', 'way'], 5);
      if (w.hero.on !== 'way') hopTo(w, 'fly4', 2.4, 2.55, BELOW.fly[3].y, ['way'], 5);
      if (w.hero.on !== 'way') hopTo(w, 'way', 2.45, 2.55, -0.2, [], 5);
      expect(w.hero.on).toBe('way');

      // 5. Walk out to the shore with all clay intact
      run(
        w,
        8,
        () => ({ x: 1 }),
        () => gone(w),
      );
      expect(w.hero.shell).toBe('shore');
      expect(w.hero.size).toBe(size);
      expect(clay(w)).toBe(size);
    });
  }

  it('has reactive cave life strictly right of u = 0 that responds on twos', async () => {
    const { NODDERS, THREADS, nodderPose, peekerPose } = await import('../src/journey/places/cave/life');
    for (const [u] of NODDERS) expect(u).toBeGreaterThan(0);
    for (const [u] of THREADS) expect(u).toBeGreaterThan(0);

    const [u, y, , , ph] = NODDERS[0];
    const far = nodderPose(-5, 0, u, y, 12, ph);
    const near = nodderPose(u - 0.2, y, u, y, 12, ph);
    expect(far.shy).toBe(0);
    expect(near.shy).toBeGreaterThan(0.5);
    expect(near.scaleY).toBeLessThan(far.scaleY - 0.25);

    const idle = peekerPose(0, 0, 8);
    const peeking = peekerPose(4.6, BELOW.niche.y, 8);
    const excited = peekerPose(6.2, BELOW.niche.y, 5);
    expect(idle.near).toBe(false);
    expect(peeking.near).toBe(true);
    expect(peeking.lean).toBeLessThan(0);
    expect(excited.behind).toBe(true);
    expect(excited.hop).toBeGreaterThan(0.15);
  });
});

describe('its hood', () => {
  Object.assign(MEAN, { eye: [0.5, 0.5, 0.5] }); // known once the pictures are loaded; here nothing is painted
  const E = hooded(new MeshBasicMaterial() as never),
    P = E.mesh.geometry.attributes.position as any,
    I = E.mesh.geometry.index!,
    C = new Vector3(1, 2, 3) as any,
    v = new Vector3() as any,
    q = (yaw: number, pitch: number, roll: number) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
  const lay = (lids: Partial<typeof LIDS>, neck: [number, number, number], face = q(0.5, 0.1, 0.2)) => {
    Object.assign(E.lids, LIDS, lids);
    E.lay({
      from: new Vector3(-6, 1, 1),
      to: C,
      face,
      neck: new Vector3(...neck),
      knees: [new Vector3(-3, 3, 2)],
    } as any);
  };
  const all: Partial<typeof LIDS>[] = [
    {},
    { hi: 84, lo: -84 },
    { hi: -4, lo: -4, jut: 1, pout: 1, knit: 1 },
    { hi: 20, hiSlant: -30, hiBow: -14, jut: 1 },
    { hi: 60, lo: -10, loSlant: 34, loBow: -20, pout: 1, knit: 1 },
    { hi: -30, lo: 30 },
  ];
  it('never lets the ball through, and is one skin without a hole, whatever the lids do', () => {
    // every edge belongs to two triangles, but for the end of the stalk and the edge tucked in behind the lids
    const seen = new Map<string, number>();
    for (let i = 0; i < I.count; i += 3)
      for (let k = 0; k < 3; k++) {
        const a = I.getX(i + k),
          b = I.getX(i + ((k + 1) % 3)),
          key = a < b ? `${a}-${b}` : `${b}-${a}`;
        seen.set(key, (seen.get(key) ?? 0) + 1);
      }
    expect([...seen.values()].filter((n) => n === 1)).toHaveLength(2 * E.around);
    for (const lids of all)
      for (const neck of [
        [-1, 0, 0],
        [-0.3, 1, -0.3],
        [0.2, -1, -0.2],
      ] as [number, number, number][]) {
        lay(lids, neck);
        let least = 9;
        // all but the last rows, which are rolled in behind the edge on purpose
        for (let i = 0; i < E.outside; i++) {
          v.fromBufferAttribute(P, i);
          expect(Number.isFinite(v.x + v.y + v.z)).toBe(true);
          least = Math.min(least, v.distanceTo(C));
        }
        expect(least).toBeGreaterThan(1.04);
      }
  });
  it('shuts: the two rims meet all the way along', () => {
    lay({ hi: -10, lo: -10 }, [-1, 0, 0]);
    for (const x of [-0.7, 0, 0.6]) expect(E.rim(x, true).distanceTo(E.rim(x, false))).toBeLessThan(0.01);
    expect(E.gape()).toBeLessThan(0.1);
    lay({ hi: 50, lo: -50 }, [-1, 0, 0]);
    expect(E.gape()).toBeGreaterThan(1);
  });
  it('always has an outline of a ball on a stalk: much wider than what carries it, however it lies and however thick a stalk is asked for', () => {
    for (const lids of all)
      for (const neck of [
        [-1, 0, 0],
        [-0.7, 0.7, -0.3],
        [-0.7, -0.7, -0.3],
      ])
        for (const thick of [undefined, [0.9, 0.9], [0.4, 0.27]])
          for (const knees of [[], [new Vector3(-3, 3, 2)]]) {
            Object.assign(E.lids, LIDS, lids);
            E.lay({
              from: new Vector3(-6, 1, 1),
              to: C,
              face: q(0.5, 0.1, 0.2),
              neck: new Vector3(...neck),
              knees,
              thick,
            } as any);
            expect(E.headed()).toBeGreaterThan(1.7);
          }
  });
});
