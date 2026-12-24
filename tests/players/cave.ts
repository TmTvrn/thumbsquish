import type { World } from '../../src/core/world';
import { isWatched } from '../../src/journey/places/cave/level';
import { walkOut } from './hands';
/** Not a move while the big one looks. */
export const solve = (w: World) => walkOut(w, isWatched);
