/** Drawn in grey from its rules, until its scenery is made. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { DROP, drawDrops, drawFalls, drawLeaves, drawShells, PALE } from '../../wax/grey';
import { chewing, openOf, yawns } from '../../wax/shells';
import { drawSlow } from '../../wax/slow-grey';
import { greyAny } from '../grey-any';
import { DARK, FAR, kit } from '../grey-blocks';
import { DEN, HALL, roundOf, SHELLS as HIGH, waxAt } from './boss';
import { CUP, level, out, SHELLS } from './level';

export const comb = greyAny(level, {
  hour: 'dusk',
  camera: { back: 21, up: 1.8, stop: [-10, 91, -1.4, 25] },
  more(K, root, w) {
    const slow = drawSlow(kit, root, DEN.id, roundOf),
      leaves = drawLeaves(kit, root, w, 'comb', (id) => (id === 'combgreat' ? 14 : id.startsWith('combleaf') ? 3 : 5)),
      falls = drawFalls(kit, root, w, 'comb'),
      drops = drawDrops(kit, root, w, 'comb'),
      shells = drawShells(kit, root, SHELLS),
      // up in the dark for two rounds; then they come down
      loft = new Group(),
      high = drawShells(kit, loft, HIGH, ['combsl1', 'combsl2', 'combsr1', 'combsr2']),
      wax = new Group(),
      X = kit(wax);
    root.add(wax);
    root.add(loft);
    loft.position.y = 12;
    X.boulder(DROP, 0, 0, 0, [0.95, 1.05, 0.95], 5, 0.06);
    X.boulder(DROP, 0, 0.85, 0, [0.5, 0.7, 0.5], 6, 0.06);
    // the great comb behind the cup: cells upon cells
    for (let r = 0; r < 9; r++)
      for (let k = 0; k < 8; k++) {
        const u = 73 + k * 2.3 + (r % 2) * 1.15,
          y = 4.4 + r * 2;
        if (y > CUP.y + 0.8 || u < 79) K.boulder(PALE, u, y, -3.4, [1.2, 1.15, 0.5], k + r, 0.03);
        if (y > CUP.y + 0.8 || u < 79) K.boulder(DARK, u, y, -3.05, [0.85, 0.82, 0.28], k + r, 0.03);
      }
    // the cup: the one cell that has come down, full of soft wax; and the last hole
    K.boulder(PALE, CUP.u, CUP.y + 0.1, -0.5, [1.7, 0.5, 1.2], 2, 0.05);
    K.boulder(DROP, CUP.u, CUP.y + 0.16, -0.2, [1.3, 0.47, 0.9], 3, 0.05);
    K.boulder(PALE, out.u + 0.5, CUP.y + 1, -1.7, [1.45, 1.5, 0.3], 6, 0.05);
    K.boulder(DARK, out.u + 0.5, CUP.y + 1, -1.5, [1.1, 1.15, 0.22], 7, 0.04);
    // where the warm wax has dripped for ages
    K.boulder(PALE, HALL.at, HALL.y - 0.02, 0.2, [2.4, 0.07, 1.1], 4, 0.1);
    for (const x of [47, 60]) K.tube(FAR, [[x - 5, 20, -4], [x, 13, -3.4], [x + 4, 9, -3.6], [x + 5, 1, -4]], 0.6); // prettier-ignore
    return (_, f) => {
      slow(w, f);
      leaves(w, f);
      falls(w);
      drops(w, f);
      shells((id) => openOf(w, id), (id) => yawns(w, id), (id) => chewing(w, id), f); // prettier-ignore
      high((id) => openOf(w, id), (id) => yawns(w, id), (id) => chewing(w, id), f); // prettier-ignore
      loft.position.y = Math.max(roundOf(w) >= 2 ? 0 : 12, loft.position.y - 0.12);
      loft.visible = loft.position.y < 11;
      const g = waxAt(w),
        s = 0.25 + 0.75 * g.size,
        shiver = g.now === 1 ? 0.09 * (f.beat % 2 ? 1 : -1) : 0;
      wax.visible = !(g.now === 0 && roundOf(w) >= 3);
      // (behind him: he is always seen)
      wax.position.set(HALL.at + shiver, g.y - (g.now === 1 ? 0.15 : 0), -1.3);
      wax.scale.set(s, s * (g.now === 2 ? 1.3 : g.now === 1 ? 1.15 : 1), s);
    };
  },
});
