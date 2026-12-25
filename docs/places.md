# The places: canyon → rope lift → the feet → the chase → inside the rock → the sleeper → its top → shore

One level in eight places. Five are built after paintings; three are playable in grey blocks: one has a painting that waits for the owner's word, the land of the chase waits for one of three (`creature/E2a.png` to `E2c.png`), and the sleeper's top has none yet. The one with the eye, after its sheet `creature/E1.png`, is the same creature in the chase, in the cave and on top of the sleeper. In grey, whatever throws him up is amber, and each grey place has the light of its hour (`HOURS` in `grey-place.ts`): the way goes from noon to night, and after the cave it is dark.

It begins beside his name in clay: something big squishes him, he pops back into shape, and off he goes (`level/opening.ts`, `title.ts`). Only at the very start of a new game.

**The goal: the real-time picture looks like the painting.** Same shapes, colours, materials, light, softness and mood, and alive.

| Place | Painting (`art/thumbsquish/look-1/`) | Folder in `src/journey/places/` |
|---|---|---|
| Canyon | `L1.png` | `canyon/` |
| Rope lift | `L8.png`, built | `rope/` |
| Under the feet | `L9b.png`, built (the feet are no animal's) | `feet/` |
| The chase | `../creature/E2a.png` to `E2c.png`, waiting; the rock at its end is built like `E2a` | `chase/` |
| Inside the rock | `L5.png` | `cave/` |
| Up the sleeper | `L10.png`, waiting | `climb/` |
| On top of the sleeper | none yet | `crown/` |
| Shore at night | `L7.png` | `shore/` |

What lives there (creatures, plants, moss) is in `src/journey/life/`. The layouts the paintings were made over are drawn by `tools/pot/grey-scenes.ts`; its numbers are the layout. How a place is put together: [architecture.md](architecture.md).

## What each place asks

| Place | What he needs | Where he met it |
|---|---|---|
| Canyon | The amber cap: hold jump to get up. The stone before the hollow hangs on the same rope as the dish: clay in the dish, or he himself, lifts it for good | here, in safety |
| Rope lift | Throw clay up ahead, be lighter, ride up, call it back: it lifts ten, and he is thirteen. Then the same rope the other way round: seven pinches left in a little dish lift a bridge, and the small rest of him crosses and jumps high. Then two dishes on one rope: throw into the other until it outweighs him | canyon: throw, weight, call |
| Under the feet | Watch the shadow, then go. A stamp presses two pinches into the print, and there they stick: go back, wait for that foot to stamp once more and shake them loose, and fetch them before it falls again. Then three out of step, and one that helps: it stamps on one end of an amber bladder, and the other end throws him up onto a shelf | new |
| The chase | The one that gets tired wakes and hunts him. It is faster than he is but has to stop and pant: from rock to rock, wait for it to pant, or throw it a pinch, which it stops to eat. Calling brings that pinch back out of it. A bite costs two pinches, and it coughs them up when it pants. Off the last rock it has had enough: now it comes after him without tiring, always a little behind, straight through the stumps he has to jump, and the picture runs along with both. He who stops is bitten. At the end a crack where it does not fit. It tries all the same: slams into the rock, heaves twice, is stuck, looks at him, and lunges once more; that breaks the wall behind him, and only then he can go on (about four seconds, shorter the second time; he can always move). Its eye does fit | feet: watch, then go; throw, call |
| Inside the rock | Keep still while the big one looks in: its lid droops, and it loses interest. Seen moving, he is bumped back towards the crack; nothing is taken. Once it has lost him he may go, and it finds out: the eye comes in after him on its stalk and searches, strains, snaps, rages, begs, despairs and sulks, over and over while he is about. That is there to be watched; only he who stands right before its lids is shoved on | feet: watch, then go |
| Up the sleeper | Three big bounces. Then the sleeper breathes: a terrace on its chest is a lift, a pore blows him up when he is light, and the cap on its brow reaches only at the top of a breath | canyon: the cap; rope: be lighter |
| On top of the sleeper | The one that gets tired once more. A stone hangs on the same rope as a dish: load the dish, lure the thing under the stone (stand on the hump, or throw a pinch there), and call. Three times: one pinch, three, five, and the last time the dish hangs high | chase, and every rope before it |
| Shore | A stone lid shuts the cup and hangs on the same rope as the half moon. Come down on the half moon out of a big bounce off the jelly: its knot flies off. Leave a piece of him lying in it, and the lid stays up. (As one last pinch he holds it himself.) Then the cup: the stalks light and the chimes ring by how much of him he brought: up to 8 pinches one, 9 to 12 two, all of him all three. After that the hole in the end rock leads back to the canyon, for a new round | canyon: the cap, and clay in the dish lifts the stone |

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
