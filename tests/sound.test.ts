import { describe, expect, it } from 'vitest';
import { Kiln } from '../src/audio/kiln';

describe('the sounds', () => {
  it('are all real numbers, can be heard, and do not click where they go round', { timeout: 60000 }, () => {
    const kiln = new Kiln();
    while (!kiln.fire(500));
    const wrong: string[] = [];
    expect(kiln.made.size).toBeGreaterThan(60);
    for (const [name, takes] of kiln.made)
      takes.forEach((x, i) => {
        let bad = 0,
          peak = 0;
        for (const v of x)
          if (Number.isFinite(v)) peak = Math.max(peak, Math.abs(v));
          else bad++;
        if (bad || peak < 0.02 || peak > 1.5)
          wrong.push(`${name} ${i}: ${bad} of ${x.length} are not numbers, peak ${peak.toFixed(2)}`);
      });
    expect(wrong).toEqual([]); // one bad sample and the whole mix is silent for the rest of the evening
    for (const name of [
      'wheel',
      'rain',
      'rub',
      'frost',
      'slip',
      'radio',
      'saw',
      'canyonWind',
      'dustHaze',
      'caveAir',
      'giantSleep',
    ]) {
      const x = kiln.made.get(name)![0],
        jump = Math.abs(x[0] - x[x.length - 1]);
      let most = 0;
      for (let i = 1; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - x[i - 1]));
      expect(jump, name).toBeLessThanOrEqual(most * 1.2);
    }
  });
});
