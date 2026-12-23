/** Long work done a slice at a time, so that the game keeps moving meanwhile. */

/** The part of a picture's time that work in the background may take, in ms. */
const SLICE = 6;
/** After the next picture has gone out. */
const nextPicture = () => new Promise<void>((go) => requestAnimationFrame(() => setTimeout(go)));

export function createSlices() {
  let hurry = true,
    began = 0;
  return {
    /** Nobody is playing yet, or he stands at the door and waits: no pauses. */
    set hurry(on: boolean) {
      hurry = on;
    },
    /** To be awaited between two pieces of work: goes on at once, or after the next picture when this slice is used up. */
    async rest() {
      if (hurry || performance.now() - began < SLICE) return;
      await nextPicture();
      began = performance.now();
    },
  };
}
