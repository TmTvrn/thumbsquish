import { describe, expect, it } from 'vitest';
import { createPace } from '../src/journey/stage/pace';

/** Plays pictures for some seconds on a machine that needs `cost[step]` seconds for one, on a screen that shows `hz` a second. Returns every step it chose. */
function play(cost: number[], hz: number, seconds: number) {
  const steps: number[] = [],
    pace = createPace(cost.length, (s) => steps.push(s));
  let at0 = 0;
  for (let t = 0; t < seconds;) {
    const dt = Math.ceil(cost[pace.step] * hz - 1e-6) / hz;
    if (pace.step === 0) at0 += dt;
    t += dt;
    pace.took(dt);
  }
  return { steps, step: pace.step, at0 };
}

describe('how fine the picture is', () => {
  it('leaves a fast machine alone', () => expect(play([0.01, 0.008, 0.006, 0.004], 60, 120).steps).toEqual([]));
  it('helps a slow machine within a few seconds', () => {
    const r = play([0.045, 0.034, 0.025, 0.014], 60, 12);
    expect(r.step).toBe(3);
    expect(r.at0).toBeLessThan(4);
  });
  it('helps a machine that needs most of a second for a picture', () =>
    expect(play([0.8, 0.6, 0.4, 0.2], 60, 20).step).toBe(3));
  it('does not spoil the picture for a screen that shows 30 a second', () => {
    const r = play([0.01, 0.008, 0.006, 0.004], 30, 60);
    expect(r.step).toBe(0);
    expect(r.steps.length).toBeLessThan(5);
  });
  it('tries a step that is too much less and less often', () => {
    const r = play([0.024, 0.012, 0.01, 0.008], 60, 400);
    expect(r.at0).toBeLessThan(400 * 0.12);
  });
});
