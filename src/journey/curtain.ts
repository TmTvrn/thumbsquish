/** Between two levels: a dark lump of clay closes over the picture, and opens again over the next one. It says nothing; it is only a blink. */
const NAME = 'thumbsquish-curtain';
const make = (at: number) => {
  const e = document.createElement('div');
  e.id = 'curtain';
  e.style.cssText = `position:fixed;inset:0;z-index:5;pointer-events:none;background:radial-gradient(circle at 50% 55%,transparent ${at}vmax,#1c100e ${at + 1.5}vmax)`;
  return document.body.appendChild(e);
};
/** Its hole goes from here to there, a new drawing twelve times a second. */
function move(from: number, to: number, secs: number, then: () => void) {
  const e = document.getElementById('curtain') ?? make(from),
    began = performance.now();
  const draw = () => {
    const t = Math.min(1, (performance.now() - began) / 1000 / secs),
      k = from + (to - from) * t * t * (3 - 2 * t);
    e.style.background = `radial-gradient(circle at 50% 55%,transparent ${k}vmax,#1c100e ${k + 1.5}vmax)`;
    if (t >= 1) then();
    else setTimeout(draw, 1000 / 12);
  };
  draw();
}
export function fall(then: () => void) {
  try {
    sessionStorage.setItem(NAME, '1');
  } catch {
    /* then the next level is simply there */
  }
  move(75, -2, 0.9, then);
}
/** Only after a curtain has fallen. */
export function rise() {
  try {
    if (!sessionStorage.getItem(NAME)) return;
    sessionStorage.removeItem(NAME);
  } catch {
    return;
  }
  move(-2, 75, 1.1, () => document.getElementById('curtain')?.remove());
}
