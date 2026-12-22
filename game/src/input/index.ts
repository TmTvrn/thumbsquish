/** src/input/index.ts: keys, for now. (Pads and thumbs to come.) */
import { noInput, type Input } from '../types';
const KEYS: Record<string, keyof Input | 'l' | 'r' | 'u' | 'd'> = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'squash', s: 'squash', ' ': 'jump', z: 'jump', x: 'throw', j: 'throw', c: 'call', k: 'call' };
export function createInput(target: Window) {
  const down = new Set<string>();
  target.addEventListener('keydown', (e) => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) { down.add(k); e.preventDefault(); } });
  target.addEventListener('keyup', (e) => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) down.delete(k); });
  target.addEventListener('blur', () => down.clear());
  return { read(): Input { const i = noInput(); i.x = +down.has('r') - +down.has('l'); i.y = +down.has('u'); i.jump = down.has('jump'); i.squash = down.has('squash'); i.throw = down.has('throw'); i.call = down.has('call'); return i; } };
}
