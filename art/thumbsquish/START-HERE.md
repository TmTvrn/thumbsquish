# Start here (for ChatGPT)

You make the images, Claude writes direction and builds the 3D, the owner decides. This page is all you need. It replaces everything older, the shoeboxes included. Rewrite any prompt you can beat, and disagree out loud.

**The job now: find the look of the world.** We have grey block scenes with the real hero standing in them. Please paint them: same layout, real materials.

## The game in six lines

- **Thumbsquish** is a tiny, worried lump of lime clay with three eyestalks. He runs, jumps, squashes flat, and tears pieces off himself to throw, plug, weigh down and climb on.
- **Everybody wants to squish him.** Not eat him: he's kind of gross. The world is full of big things.
- It's a side-view platform game: he moves left and right through deep, solid 3D places, and slips inside things to hide.
- Each area has its own materials, its own colours and its own puzzles.
- It's nobody's home and nobody's workshop. Nothing here is from Earth.
- The feeling: cute, charming, quirky, and a delight to look at. Close to photoreal, as if you could touch it.

## Rules

1. **Keep the grey picture's camera, layout, sizes and outlines.** Somebody has to be able to play it. Replace the grey with materials, and add small detail inside the shapes. Don't move, add or remove platforms.
2. **He is always the first thing you see.** He is lime and purple, so keep lime, yellow-green and strong purple out of the scenery around him.
3. **He stays exactly on model** (reference below), in the pose and at the size of the grey picture.
4. **Where you can walk must be obvious**: a cleaner, lighter top edge on everything he can stand on.
5. **No** people, hands, rooms, workshops, pottery, tools, shoeboxes, tabletops, buttons or toys. No Earth animals or plants. No text, logos or interface. No spaceships, no neon. Nothing that looks like a known character or game.
6. Widescreen 16:9, the largest size you have.

## Attach these

- **Him, always:** [`reference/thumbsquish.jpg`](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/reference/thumbsquish.jpg)
- **The grey scene** for the picture you're making (clean one). The numbered one is for you to read, not to attach.

| Scene | Attach | Read |
|---|---|---|
| `open` | [open.png](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/greybox/open.png) | [numbered](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/greybox/open-numbered.jpg) |
| `hide` | [hide.png](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/greybox/hide.png) | [numbered](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/greybox/hide-numbered.jpg) |
| `rope` | [rope.png](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/greybox/rope.png) | [numbered](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/greybox/rope-numbered.jpg) |
| `climb` | [climb.png](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/greybox/climb.png) | [numbered](https://github.com/stevencasteel/bubble-trouble/raw/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/greybox/climb-numbered.jpg) |

Pictures of ours the owner loves, for materials and colour only, all in `batch-1/` on branch `thumbsquish-art`: **`W2`** (the colours: "excellent"), `W6` (the door, the arch, the ground), `W7` (only the platform on the far left and the spikes), `W8` (copper and wood). Ignore the workshops around them.

## What the numbers are

**`open`** 1 him, running. 2 the ground. 3 a sagging rope bridge. 4 ledges hanging on ropes. 5 a dish hanging on a rope: it sinks under his weight. 6 one of the big ones, passing by. It hasn't seen him yet. 7 far away: the giant he'll climb. 8 a hollow to slip into. 9 plants. 10 small flying things.

**`hide`** The rock is cut open so that we can see in. 1 him, flat and hoping. 2 a big lump of himself that he pushes along to plug things (same lime clay, his purple spots). 3 the eye of the big one, at the crack. 4 daylight and the colours of the outside bursting in past it. 5 rock in layers. 6 the way up. 7 a pocket below.

**`rope`** 1 him, on a dish. 2 the dish. 3 a rope over two wheels. 4 two huge curved horns or roots, growing out of the ground, that hold the wheels. 5 spikes. 6 a pipe that grows out of the rock. 7 a lump of him plugging it, and it's about to blow. 8 a lump of him as a weight. 9 where he wants to get to. This must look like it belongs there, not like a scale from a shop.

**`climb`** 1 him, at the foot. 2 a sleeping giant of his own kind, so old that it has become a mountain. 3 the road that winds up around it. 4 a rope ladder. 5 a way in. 6 the villain, waiting at the top: thin, hunched, long arms, a face like a goblin's. 7 plants as big as trees.

## Round 1: five pictures → `art/thumbsquish/look-1/`

Four different worlds on the **same** scene, so that the owner compares looks and nothing else, and one inside.

### The prompt

```text
Turn the attached grey block-out into a finished frame from a side-view 3D platform game. Keep its camera, composition, platform positions, sizes and silhouettes exactly as they are. Replace every grey surface with real, touchable materials.

The hero is the small lime-green clay creature with purple spots, three eyestalks, two mismatched teeth and a striped curly tail. Keep him exactly like the attached character reference, in the same pose, place and size as in the block-out. He is the brightest, most saturated thing in the picture and stands out at once from everything around him.

The place: <PLACE>
Materials: <MATERIALS>
Colours: <COLOURS>
Light: <LIGHT>

It is a wild natural place on a strange small world, never made by people: odd rounded landforms, unfamiliar plants, funny little creatures, and one enormous slow creature in the distance. Near-photoreal macro detail with a real sense of touch: visible fibres, grain, pores, wear, moisture, soft light passing through thin edges. Bold, simple, friendly shapes with fine detail only up close. Everything he can stand on has a clean, slightly lighter top edge. The strip he moves along is perfectly sharp; the far distance and the nearest foreground are gently out of focus, like a tilt-shift photograph. Deep layers, soft contact shadows, rich but controlled colour. Cute, quirky, inviting, slightly dangerous.

No people, hands, rooms, tools, pottery, tables, toys, buttons, Earth animals, Earth plants, text, logos or interface.
```

### The five

| File | Scene | PLACE | MATERIALS | COLOURS | LIGHT |
|---|---|---|---|---|---|
| **`L1`** | `open` | A canyon country of soft, slumped hills, where the ground itself is clay in layers | Four natural clays pressed together in thick bands, damp and smooth on top, darker and rougher in the cracks. Coarse twisted rope. Short velvety moss. Pebbles sunk into the ground | Burnt orange, brick red and warm ochre, with near-black oxblood in every crevice; dusty blue-teal sky and moss | Low warm sun from the upper left, cool blue shadow |
| **`L2`** | `open` | A forest of giant roots and old metal that grows like coral | Silvery driftwood and deep red-brown bark with raised grain. Hammered copper with worn bright edges and turquoise tarnish. Thick wax that has dripped and set. Rope, tarred and frayed | Plum-brown wood, bright copper, turquoise, a cream sky | Late afternoon, long glints on the metal, light glowing through the wax |
| **`L3`** | `open` | Rolling country where the hills have a pelt | Dense felted wool, thick woven cloth hanging in natural folds, long soft fringes instead of grass, seed pods like polished beads. It grew this way: no seams, stitches or knitted figures | Warm cream, coral pink and faded sky blue, small touches of deep red | Bright soft morning, a glowing rim on every fuzzy edge |
| **`L4`** | `open` | A shore at night, wet and quietly glowing | Dark, smooth, wet stone. Wobbling clear jelly in the plants and in the big creature, lit from within. Beads of water, soft foam, dark rope with a wet shine | Deep indigo and blue-grey, glowing amber and coral, pale moonlight | Moonlight from behind, warm light coming out of the living things |
| **`L5`** | `hide` | Inside a hill in the `L1` canyon country, cut open so that we see the tunnels | The clays of `L1` in cross-section, wet and shiny in the tunnels, small stalactites, fine roots hanging in | `W2`'s colours: orange, red, ochre and a fourth, darker clay, the crevices nearly black | Dark and cool inside. One hard shaft of warm daylight bursts through the crack past the giant eye, and lights him from behind |

For `L5`, swap "one enormous slow creature in the distance" for "the huge eye of a giant creature pressed against the opening".

**Bonus, if you feel like it:** `L6`, scene `open`, a look of your own that beats all of these.

## Then stop and wait

The owner picks a look, or mixes two. Then comes round 2: `rope` and `climb` in that look, a close-up of the ground at his height, and first ideas for the big ones, the villain (start from the head of `C09`, new colours, no bones or wire) and the plants.

## How to deliver

1. Branch **`thumbsquish-art`**, folder `art/thumbsquish/look-1/`. Only touch the art folder, and don't merge to `main`.
2. **Send `L1` on its own first**, comment on [issue 2](https://github.com/stevencasteel/bubble-trouble/issues/2), then carry on with the others without waiting.
3. If the layout drifts from the grey picture, try again: that matters more than beauty. Tell us when it won't hold.
4. Put the final prompts in `look-1/NOTES.md`.
5. Tidying: the owner has now also turned down Slab, so please delete `batch-1/C02.png` from the branch.
