/** The six places, in the order he comes through them, and how to fetch each. */
import type { Place } from './place';

export const LOAD = {
  canyon: () => import('./canyon').then((m) => m.canyon),
  rope: () => import('./rope').then((m) => m.rope),
  feet: () => import('./feet').then((m) => m.feet),
  cave: () => import('./cave').then((m) => m.cave),
  climb: () => import('./climb').then((m) => m.climb),
  shore: () => import('./shore').then((m) => m.shore),
} satisfies Record<string, () => Promise<Place>>;
export type PlaceId = keyof typeof LOAD;
