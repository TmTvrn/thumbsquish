/**
 * src/world/pace.ts: how fine the picture may be on this machine. It is told how long every picture took and says which of `steps` to use: 0 the finest, the last the cheapest.
 * A slow stretch or two and it steps down, a long good run and it tries the finer one again.
 */

/** Seconds a picture may take. */
const SLOW = 1 / 46,
  VERY_SLOW = 1 / 28,
  GOOD = 1 / 57;
/** Seconds that are looked at together, and that are left out after a change. */
const STRETCH = 1.5,
  REST = 1;

export function createPace(steps: number, change: (step: number) => void) {
  const last = steps - 1;
  let step = 0,
    time = 0,
    count = 0,
    slow = 0,
    good = 0,
    rest = 1.5,
    /** how long pictures took when it first stepped down */ before = 0,
    /** good stretches in a row before it tries a finer step: twice as many each time that was too much */ patience = 8,
    trying = false,
    settled = false;
  const go = (to: number) => {
    step = to;
    slow = good = 0;
    rest = REST;
    change(to);
  };
  return {
    get step() {
      return step;
    },
    /** Something else took the time (the page was hidden): forget the stretch. */
    skip() {
      time = count = 0;
    },
    /** A picture took this many seconds. */
    took(dt: number) {
      if (settled) return;
      if (rest > 0) {
        rest -= dt;
        return;
      }
      time += dt;
      count++;
      if (time < STRETCH) return;
      const mean = time / count;
      time = count = 0;
      if (mean <= SLOW) {
        slow = before = 0;
        if (mean < GOOD && ++good > patience && step > 0) {
          trying = true;
          go(step - 1);
        }
        return;
      }
      good = 0;
      if (step === last) {
        // all the way down and no faster: it is the screen that is slow (30 pictures a second to save the battery), so he may as well look his best
        if (before && mean > before * 0.93) {
          settled = true;
          go(0);
        }
        return;
      }
      if (++slow < 2 && mean < VERY_SLOW) return;
      if (trying) patience = Math.min(64, patience * 2);
      trying = false;
      if (step === 0) before = mean;
      go(Math.min(last, step + (mean > 2 * VERY_SLOW ? 2 : 1)));
    },
  };
}
