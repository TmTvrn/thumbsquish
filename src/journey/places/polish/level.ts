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
/** The three plates, from end to end. */
const FLOOR = { u: 13.4, y: 4, view: 31, rate: 1.6 };
export function rules(w: World, dt: number) {
  const h = w.hero;
  if (h.shell !== 'polish') {
    if (w.shot?.shell === 'polish') w.shot = null;
    return;
  }
  const round = roundOf(w);
  if (round < OVER) {
    fight(w, dt);
    // while it comes over in strokes the whole floor is in the picture: where it draws itself up, and where the white is
    const r = roundOf(w);
    if ((r === 2 || r === 3) && h.u > 0.2) w.shot = { shell: 'polish', ...FLOOR, keep: h.u };
    else if (w.shot?.shell === 'polish' && w.shot.view === FLOOR.view) w.shot = null;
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
