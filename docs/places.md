# The places: canyon → rope lift → the feet → inside the rock → the sleeper → shore

One level in six places. Three are built after paintings the owner chose; three are playable in grey blocks, and their paintings wait for the owner's word.

**The goal: the real-time picture looks like the painting.** Same shapes, colours, materials, light, softness and mood, and alive.

| Place | Painting (`art/thumbsquish/look-1/`) | Folder in `src/journey/places/` |
|---|---|---|
| Canyon | `L1.png` | `canyon/` |
| Rope lift | `L8.png`, waiting | `rope/` |
| Under the feet | `L9b.png`, waiting | `feet/` |
| Inside the rock | `L5.png` | `cave/` |
| Up the sleeper | `L10.png`, waiting | `climb/` |
| Shore at night | `L7.png` | `shore/` |

What lives there (creatures, plants, moss) is in `src/journey/life/`. The layouts the paintings were made over are drawn by `tools/pot/grey-scenes.ts`; its numbers are the layout. How a place is put together: [architecture.md](architecture.md).

## What each place asks

| Place | What he needs | Where he met it |
|---|---|---|
| Canyon | The amber cap: hold jump to get up. The stone before the hollow hangs on the same rope as the dish: clay in the dish, or he himself, lifts it for good | here, in safety |
| Rope lift | Throw clay up ahead, be lighter, ride up, call it back. All of him cannot jump the cliff | canyon: throw, weight, call |
| Under the feet | Watch the shadow, then go. A stamp presses two pinches into the print, and there they stick: go back, wait for that foot to stamp once more and shake them loose, and fetch them before it falls again | new |
| Inside the rock | Keep still while the big one looks in: its lid droops, and it loses interest. Seen moving, he is bumped back towards the crack; nothing is taken | feet: watch, then go |
| Up the sleeper | Three big bounces | canyon: the cap |
| Shore | A stone lid shuts the cup and hangs on the same rope as the half moon. Come down on the half moon out of a big bounce off the jelly: its knot flies off. Leave a piece of him lying in it, and the lid stays up. (As one last pinch he holds it himself.) Then the cup: the stalks light and the chimes ring by how much of him he brought: 1 to 5 pinches one, 6 to 10 two, more all three. After that the hole in the end rock leads back to the canyon, for a new round | canyon: the cap, and clay in the dish lifts the stone |

How he is played is scratched into the clay of the canyon, four drawings where each move is first of use (`canyon/marks.ts`). They show the buttons of whatever he is being played with: keys, pad or thumbs. Pressing flat is not among them.

## Rules

- **He stays where he is.** `level.ts` says where he walks: the top of what you build must be within 0.03 of those lines at z = 0, and the walkable strip runs from about z = -0.8 to 0.8. Nothing may hide him while he plays: whatever stands in front of z = 0.8 stays below his feet or is a small thing at the picture's edge.
- 1 unit is his height. x right, y up, z to us. He walks at z = 0.
- **He is the brightest, most saturated thing.** No lime, no strong purple anywhere else.
- Clay feels pressed by hand: soft edges, dents, uneven bands. No straight lines, no perfect circles, no plain smooth balls, no visible facets.
- No humans, tools, pottery, Earth animals or plants, text.
- **On twos**: living things and anything that acts change pose when `f.beat` changes (12 a second). Camera, and whatever he stands on, move smoothly.
- Budget for one place, all in: 600,000 triangles, 110 draw calls, no new full-screen passes. Between two pieces of work in `build()`, `await rest()`. Merge what shares a material (`join`), use `planted` for many small things. Things far away need few triangles.
- Textures only from the stack (`materials/textures.ts`), made by `tools/textures.py` from the paintings in `art/thumbsquish/textures`.

## Looking

```bash
node tools/look.mjs canyon shots/canyon/a.png
```

writes `a.png` (the painting's own camera) and `a-vs.jpg`: the painting above, ours below. Read its header: `--crop` shows both close up, `--at x,y --keys "r1 !"` plays with the game's own camera, `--cost` counts.

What a picture costs, in numbers that hold on any machine (draws, triangles, memory, shaders): `node tools/cost.mjs canyon --by`.

Work in this order: big shapes and light first, then materials, then small things, then movement. Compare at full picture size *and* close up, every round. Judge it like a hard art director: what is the first thing that gives ours away? Fix that, look again. Don't stop at "close". Then play through your place with keys and look at pictures from both ends of it: the painting shows only part of it, and the rest must be as good.
