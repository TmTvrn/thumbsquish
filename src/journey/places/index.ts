/** Every place of the game, and how to fetch each. */
import type { PlaceId } from '../level/levels';
import type { Place } from './place';

export const LOAD = {
  canyon: () => import('./canyon').then((m) => m.canyon),
  steps: () => import('./steps').then((m) => m.steps),
  peep: () => import('./peep').then((m) => m.peep),
  rope: () => import('./rope').then((m) => m.rope),
  feet: () => import('./feet').then((m) => m.feet),
  chase: () => import('./chase').then((m) => m.chase),
  cave: () => import('./cave').then((m) => m.cave),
  climb: () => import('./climb').then((m) => m.climb),
  crown: () => import('./crown').then((m) => m.crown),
  shore: () => import('./shore').then((m) => m.shore),
  roots: () => import('./roots').then((m) => m.roots),
  drips: () => import('./drips').then((m) => m.drips),
  gongs: () => import('./gongs').then((m) => m.gongs),
  gnaw: () => import('./gnaw').then((m) => m.gnaw),
  comb: () => import('./comb').then((m) => m.comb),
  tufts: () => import('./tufts').then((m) => m.tufts),
  gusts: () => import('./gusts').then((m) => m.gusts),
  threads: () => import('./threads').then((m) => m.threads),
  burrs: () => import('./burrs').then((m) => m.burrs),
  nest: () => import('./nest').then((m) => m.nest),
  flats: () => import('./flats').then((m) => m.flats),
  shells: () => import('./shells').then((m) => m.shells),
  crusts: () => import('./crusts').then((m) => m.crusts),
  hush: () => import('./hush').then((m) => m.hush),
  polish: () => import('./polish').then((m) => m.polish),
  dawn: () => import('./dawn').then((m) => m.dawn),
} satisfies Record<PlaceId, () => Promise<Place>>;
export type { PlaceId };
