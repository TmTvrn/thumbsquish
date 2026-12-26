/** The Last Soft Thing, as the rules see it: the fight (boss.ts), what becomes of it (home.ts), and the last cup, where the sun comes up. */
import type { World } from '../../../core/world';
import { onward, settle } from '../../level/cup';
import type { Stretch } from '../../level/stretch';
import { lookOnce } from '../../salt/white';
import { OVER, fight, roundOf } from './boss';
import { finale, ride } from './home';
import { CUP, SHELF, from, out, shell, things } from './land';

export { from, out, shell, things } from './land';
/** Coming in: the floor, the one on it, and who is at the end of it. */
export const VIEW = { u: 15, y: 4.6, view: 34, secs: 2.8 };
export function rules(w: World, dt: number) {
  const h = w.hero;
  if (h.shell !== 'polish') {
    if (w.shot?.shell === 'polish') w.shot = null;
    return;
  }
  const round = roundOf(w);
  if (round < OVER) {
    fight(w, dt);
    lookOnce(w, dt, 'po_seen', 'polish', h.on === 'po_in' && h.u > -6.4, VIEW);
  } else if (round === OVER) finale(w, dt);
  else ride(w, dt);
  settle(w, dt, { shell: 'polish', ...CUP });
  onward(w, { shell: 'polish', ...out });
}
export const level: Stretch = {
  id: 'polish',
  shell,
  things,
  start: { u: -7.2, y: SHELF + 0.1 },
  from,
  rules,
};
