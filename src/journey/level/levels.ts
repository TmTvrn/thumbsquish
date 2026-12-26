/** The levels, and the places of each in the order he comes through them. One level is one world: he begins it whole, and only its own places are ever built (docs/levels.md). */
export const LEVELS = [
  {
    id: 'canyon',
    name: 'Canyon to Shore',
    places: ['canyon', 'steps', 'rope', 'feet', 'chase', 'cave', 'peep', 'climb', 'crown', 'shore'],
  },
  { id: 'wax', name: 'Where the Wax Runs', places: ['roots', 'drips', 'gongs', 'gnaw', 'comb'] },
  { id: 'felt', name: 'Felt Country', places: ['tufts', 'gusts', 'threads', 'burrs', 'nest'] },
  { id: 'salt', name: 'Salt and Shell', places: ['flats', 'shells', 'crusts', 'hush', 'polish'] },
  { id: 'home', name: 'Home', places: ['dawn'] },
] as const;
export type LevelId = (typeof LEVELS)[number]['id'];
export type PlaceId = (typeof LEVELS)[number]['places'][number];
/** Every place of the game. */
export const PLACES = LEVELS.flatMap((l) => [...l.places]) as PlaceId[];
/** The level this place is in. */
export const levelOf = (place: string | null | undefined) =>
  LEVELS.find((l) => (l.places as readonly string[]).includes(place ?? '')) ?? LEVELS[0];
/** The one after it, if there is one. */
export const nextAfter = (id: LevelId) => LEVELS[LEVELS.findIndex((l) => l.id === id) + 1];
