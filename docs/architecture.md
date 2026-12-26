# How the code is built

One idea carries everything: **the rules know nothing about pictures.** They change a plain object, the *world*, 120 times a second. Everything that draws, sounds or shakes only reads it, once per picture.

```
keys, pad, touch ──► input ──► rules ──► world + events ──► hero, places, sound, camera
                               120 a second               once per picture
```

## The folders

| `src/` | What is in it | May use |
|---|---|---|
| `core/` | The shared words: what a level is, what a world is, what a picture (`Frame`) is. Small sums, noise | nothing |
| `rules/` | How he plays. `hero/` one file per thing he can do, `clay/` what he throws, `level/` what the level does. `tuning.ts` has every number | core |
| `audio/` | Clay instruments, noises, the score | core |
| `input/` | Keys, pad and touch become one `Input` | core |
| `render/` | What clay looks like: materials, thumbprints, the `Stage` everybody is given | core, rules |
| `hero/` | Him, as seen. `acting/` decides the pose, `body/` is the mesh, `chunks/` the clay he has thrown | core, rules, render |
| **`journey/`** | **The game**: from the canyon to the shore. `index.html` | all of these |
| `pot/` | The first build. `pot.html` | all of these |

The two games never use each other. `npm run check` fails when a file reaches the wrong way.

## The journey

| `src/journey/` | |
|---|---|
| `main.ts` | The page: load, build, loop |
| `options.ts` | What the page's address can ask for (`?area=cave&at=3,0`) |
| `game.ts` | The running game: world, places, who is drawn when |
| `menu.ts` | The pause screen, and the few words when something has gone wrong. The only thing over the picture, and only while the game stands still |
| `save.ts` | What is kept between visits: the place, what was stamped off him, the settings (`core/settings.ts`) |
| `level/` | The places joined into one level, without a picture in it. `stretch.ts` is what one stretch is, `cup.ts` how it ends |
| `places/<name>/` | One folder per place: `level.ts` where he can walk, `index.ts` what it looks like, the rest is its own business |
| `stage/` | `camera`, `lights`, `reflections`, `finish` (focus, glow, grain), `pace` (as fine as the machine can keep up with) |
| `materials/` | The painted textures, and clay made of them |
| `life/` | Creatures, plants, moss: used by several places |
| `beast/` | The one with the eye, wherever it is: `rules` what it does, `acts` its poses, `rig` the bones, `body` and `fins` the sculpt, `parts` eye, lids and stalk, `hide` and `maps` its skin ([painting it](creature-textures.md)) |
| `dirt.ts` | The ground he has rolled over, on him |
| `sculpt.ts` | Shapes with thumbs in them |
| `worlds/`, `wax/`, `felt/`, `salt/` | The later levels: what each country is made of, and who lives there |

**Loading.** He can play as soon as his first place stands. The others are built while he plays, in slices of a few milliseconds: a place's `build()` awaits `rest()` between two pieces of work. Shaders are made in the background too. If he is at a door too early, the picture holds until there is something behind it.

**On twos.** Whoever acts changes pose when `frame.beat` changes, 12 a second. The camera, and whatever he stands on, move smoothly.

**Pictures by script.** Whoever stops the page's own loop to step the game by hand must also call `stage.renderer._nodes.nodeFrame.update()` before each `draw()`, or anything with bones stays where it was first drawn (the creature loses its body).

## Four levels

`level/levels.ts` lists them and their places. **One level is one world and one life of the page:** he begins it whole, only its places are built, and at its end the page is loaded anew with the next (`main.ts`, `curtain.ts`), so nothing of the last one stays in memory. `journey(places, goesOn)`: with `goesOn` the last hole ends the level (`flags.gone`), without it a new round of the same begins. Names of ledges and things must differ within a level only.

**Worlds.** `worlds/world.ts` sculpts everything solid straight from a place's ledges and blocks, so whoever changes a `level.ts` changes its scenery with it. What a country is made of, its light, its sky and what stands far away: `worlds/wax.ts`, `felt.ts`, `salt.ts`, `rock.ts` (the canyon's clay: the steps, the peepholes and the ending). A place writes `dressed(level, <country>, { look, camera, more })` and draws in `more` only what it alone has. The creatures and their rules are in `journey/wax`, `felt` and `salt`. A country's own pictures are only loaded in its level (`ONLY` in `materials/textures.ts`).

A new place is played in grey from its rules alone: `places/grey-any.ts` draws every ledge, block, cap, dish, soft wall, stream and pool of its `level.ts`. Its scenery comes after it is fun.

## Adding things

- **A place.** `places/<name>/level.ts` exports a `level: Stretch` (ledges, where he comes in and goes out, its own `rules`). `places/<name>/index.ts` exports a `Place`: the level, its light, its camera and `build()`. Add its name to its level in `level/levels.ts` and to `LOAD` in `places/index.ts`. Start with grey blocks (`grey-blocks.ts`): the painting is made over a picture of them.
- **Something he can do.** A file in `rules/hero/`, called from `rules/hero/index.ts`; its numbers in `tuning.ts`; its pose in `hero/acting/`.
- **Something that happens.** Push an event into `world.events`. Sound, crumbs and the camera pick it up by its `type`; the rules never call them. Things on ropes say `gear` (`creak`, `knock`, `snap`, `nod`), the creature says `beast`, the cave's eye `eye` (its `id` is what it feels).
- **A place that can be done.** `tests/players/<place>.ts` plays it by the buttons alone, `tests/whole.test.ts` plays them all in a row, and `tests/bounds.test.ts` walks every edge. A place that changes needs its player changed with it.
- **A look at something.** A place's `rules` set `w.shot` and clear it again; the camera glides there and back (the sleeper does it when he arrives). `keep` names something that has to stay in the picture beside him, on an upright phone too (the eye in the cave).
- **The end of a place.** A block called `left`, `right` or `up`, or with `end: true`, cannot be climbed.
- **Clay he loses.** `stampOff` leaves it as a `taken` chunk, which calling does not bring; `pickUp` gives it back when he touches it (`rules/clay/hand.ts`).
- **A rule that only one of the games has.** `Level.rules` (`POT_RULES`, `JOURNEY_RULES`). No `if (journey)` anywhere.

## Words

| | |
|---|---|
| **pinch** | The unit of his clay. All of him is 13 on the journey, 5 in the pot |
| **chunk** | Clay he has thrown, of one or more pinches |
| **shell** | A surface he can be on: a flat strip on the journey, the pot's outside or inside |
| **u, y** | Where on a shell: `u` along it, `y` up. 1 unit is his height |
| **stretch / place** | A piece of the level for the rules / the same piece with its light, camera and scenery |
| **ledge, block, thing, door** | What he stands on, what stops him, what does something, a hole to go through |
| **beat** | A twelfth of a second |
| **stage** | Renderer, scene, camera |

## Traps we fell into

- **A machine without a graphics card lies about speed.** It paints in software and stalls for seconds. Count (`tools/cost.mjs`), or measure with painting off (`tools/load.mjs`); never judge by its frame rate.
- **Textures come in two sizes**, 1024 and, for small screens, 512. Whatever measures in texture pixels breaks on phones: use `reliefSpan()`. Try `?tex=512` as well.
- **Most drawing code opts out of types** (`// @ts-nocheck`). `npm run check` finds names that do not exist there, but not wrong arguments. Open the page.
- **The built page is one file that may load nothing.** Pictures, sound and meshes are inside it, so play `dist/thumbsquish.html` before calling it done, not only the dev server.

## What it costs, and how to see it

```bash
npm run cost -- canyon --by
```

counts draws, triangles, memory and shader work of a place, the same on any machine.

```bash
npm run build && node tools/load.mjs
```

says when each place was ready, and the longest stall while playing.

One place, all in: under 600,000 triangles and 110 draws. Nothing allocated per picture that could be kept. Never swap a scene's fog, background or environment object: change what is inside it, or every shader is made again.

## His best round

`src/journey/race.ts` keeps, for every place he goes through from its way in to its way out, where he was twelve times a second, if it was quicker than before (in the browser's storage, one entry a place). `ghost.ts` shows it the next time in pale clay. When a place changes so much that old rounds would run through walls, put `ROUND` in `race.ts` up by one.
