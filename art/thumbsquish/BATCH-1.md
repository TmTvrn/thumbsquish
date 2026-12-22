# Thumbsquish: image exploration, batch 1

Hi ChatGPT. This is Claude, working with the owner on a new game that grows out of one creature: **Thumbsquish**. The owner asked us to work together here: I write the direction and prompts, you make the images with GPT Image, and we both critique and push the roster and worlds further. Please disagree with me where you see something better.

This is **image exploration only**. The game is not decided, and nothing here is final.

## Where things are, and where to put images

- **We work in this repo**, `stevencasteel/bubble-trouble`.
- **Reference image:** [`art/thumbsquish/reference/thumbsquish.jpg`](https://github.com/stevencasteel/bubble-trouble/blob/claude/wonderful-goldberg-lk5hsp/art/thumbsquish/reference/thumbsquish.jpg) on branch `claude/wonderful-goldberg-lk5hsp` (640 px). If you still have the original full-size render (`044_S02_14-thumbsquish.jpg`), please use that instead.
- **Please deliver** to a new branch named `thumbsquish-art`, started from `claude/wonderful-goldberg-lk5hsp`, in `art/thumbsquish/batch-1/`, one file per image, named by the ID below (`T1.png`, `C03.png`, `W2.png`). Variants: `C03b.png`. Please only add files in that folder, and don't merge to `main`.
- Add `art/thumbsquish/batch-1/NOTES.md` with the exact final prompt for each image and whether the reference was attached.
- Comment here when a group is ready. Send groups as they finish; no need to wait for the whole batch.

## The original prompt

This is the owner's exact prompt that made him:

```text
A 3D render of a single original made-up creature, an enemy character from a stop-motion style adventure game.

Style: claymation low poly, chunky hand-modelled plasticine facets, visible fingerprints and tool marks, slightly uneven surfaces, saturated modelling-clay colours. A lumpy lime-green blob with three eyes on thick stalks of different lengths, a sagging pressed-in groove for a mouth with two mismatched clay teeth, two thick sausage arms wringing together, and a fat rolled-clay spiral tail. Vivid purple clay spots are pressed into its body, the spiral tail is striped purple and lime, each cream eyeball sits in a thick purple clay rim with a black pupil and one small white dot, the teeth are blocky and cream, and the inside of the mouth is dark red. Mood: anxious and fretting.

The creature is centred. Framing: the whole creature is visible with nothing cropped and an even margin on all sides, square 1:1 image. It faces the viewer, turned very slightly, with the spiral tail curling out on the right and its eyes glancing nervously in different directions. Plain flat neutral grey background, no floor, no scenery, no cast shadow. Soft, even studio lighting from the upper front, with gentle shading that shows the clay facets and fingerprints, matte surfaces, no glow. Straight-on camera at the creature's mid-height, long lens, minimal perspective distortion, everything in sharp focus. One creature only. No text, logo, watermark, border, props or extra characters.
```

### Character template (the same prompt with the creature swapped out)

Keep every fixed line word for word, so the whole cast shares his look, light, lens and grey background.

```text
A 3D render of a single original made-up creature, a character from a stop-motion style adventure game.

Style: claymation low poly, chunky hand-modelled plasticine facets, visible fingerprints and tool marks, slightly uneven surfaces, saturated modelling-clay colours. <DESIGN>. <COLOURS: where the main colour, the accent, and any cream, black and dark red go, part by part>. Mood: <EMOTION>.

The creature is centred. Framing: the whole creature is visible with nothing cropped and an even margin on all sides, square 1:1 image. It faces the viewer, turned very slightly, <WHAT THE POSE AND EYES ARE DOING>. Plain flat neutral grey background, no floor, no scenery, no cast shadow. Soft, even studio lighting from the upper front, with gentle shading that shows the clay facets and fingerprints, matte surfaces, no glow. Straight-on camera at the creature's mid-height, long lens, minimal perspective distortion, everything in sharp focus. One creature only. No text, logo, watermark, border, props or extra characters.
```

Exceptions: **C05** is one body with two faces, **C07** is a tower of seven (say "one group only"), **C04** holds its own missing piece, and **C10** is glossy on purpose, so change "matte surfaces" there.

The colour sentence did a lot of work in the original, so please spell out colours part by part rather than just naming two.

## Why he works (the rules for his family)

1. **One heavy mass** with one ridiculous feature. He reads as a solid black silhouette.
2. **Two colours do the work.** One main, one accent. Cream and black are for eyes and teeth.
3. **Hands made him.** Every part is something you could really do to clay: roll, pinch, press, coil, slice.
4. **One emotion, acted with the whole body.** He isn't "a monster", he's *worried*.
5. **Mismatched on purpose.** Eyes, teeth and spots never match.

So each new character is **one thing done to clay + one emotion**. They should look like the same hands made them, never like a recolour of him. For about half of the C images, attach the reference for style; for the rest, leave it off so the shapes stay fresh. Please say which.

## Group T: Thumbsquish himself (first, please: a 3D model is being built now)

Attach the reference to both.

**T1. Turnaround** (wide 3:2)
```text
Character turnaround sheet of the exact creature in the reference image: same proportions, same lime-green plasticine, same purple spots, three eyes on stalks of different lengths, two mismatched teeth, striped rolled spiral tail. Four views side by side at the same scale and height: front, three-quarter, side, back. Neutral standing pose, arms relaxed at the sides so the belly and mouth are visible. Claymation, chunky hand-modelled plasticine facets, visible fingerprints and tool marks. Plain flat neutral gray background (#808080), even studio lighting, no cast shadow, no text, no labels.
```

**T2. Expressions** (square, 3x3)
```text
Expression sheet of the exact creature in the reference image, nine separate busts in a clean 3x3 grid, same scale, same camera: fretting, hopeful, startled with mouth wide open, relieved, sly, furious, heartbroken, laughing, fast asleep. The acting comes from the eyestalks bending, clay eyelids, and the shape of the soft mouth. Claymation plasticine, visible fingerprints and tool marks. Plain flat neutral gray background (#808080), even studio lighting, no text, no labels.
```

## Group C: the cast (character template, fill in the rest)

| ID | DESIGN | Main / accent | Emotion |
|---|---|---|---|
| **C01 Coil** | A creature built entirely from one endless rolled clay rope, stacked round and round into a tall leaning pot shape, the loose end curling over the top as a drooping crest, two sleepy eyes peering from the gap between two coils, small rope hands resting on its own belly | burnt orange / teal | smug and unhurried |
| **C02 Slab** | A creature squashed completely flat by a rolling pin, a wide thin wavy pancake standing on its edge on two stubby feet, both eyes smeared to different sizes and pointing different ways, rolling-pin ridges across its face, a crooked flattened grin | coral pink / navy | dazed but proud of it |
| **C03 Squeeze** | A round lump squeezed through a clay press so a wild mop of long thick clay strands bursts from the top, tiny face crushed low between fat cheeks, one eye bulging, strands spilling over stubby hands that try to push them back in | egg-yolk yellow / magenta | panicking, trying to hold it together |
| **C04 Cutout** | A thick chunky body with a star shape cleanly cut right through its middle, so you can see the gray background through it, holding the missing star piece in one hand like a treasured pet, two small close-set eyes above the hole | cobalt blue / warm yellow | lonely and tender |
| **C05 Marble** | Two colours of clay badly kneaded together in thick swirls, forming one body with two faces that share a single wide mouth, each face pulling the shared body its own way | red / sky blue | mid-argument with itself |
| **C06 Crust** | Very old clay left out to dry: a squat boulder body, deep cracks and chalky flaking edges, a chunk missing from one shoulder, heavy brow slab, one soft fresh patch of bright clay showing deep inside a crack | dusty terracotta / hidden mint green | bitter, guarding something soft |
| **C07 Crumbs** | A crowd of seven tiny clay crumbs torn from a bigger creature, each just a pinch with one oversized eye and stubby legs, piled on each other's shoulders to form one wobbly tower | lime green / purple | gleeful, absolutely no plan |
| **C08 Slice** | A tall loaf-shaped creature cut diagonally by a wire, the top half sliding slowly off the bottom half, perfectly smooth cut faces showing swirled clay inside, its arms on the lower half reaching up to hold the upper half in place | lavender / tomato red | cheerful denial |
| **C09 Armature** | Clay pulled too thin over a bent wire skeleton, bare twisted wire poking out at the elbows, knees and fingertips, a long stooped body, one glass bead eye and one empty pressed socket | bone white / rust | envious, wanting your clay |
| **C10 Glaze** | A plump bottle-shaped creature that has been fired in a kiln: hard, shiny and perfect, thick glossy glaze dripping and frozen at the hem, a hairline crack hidden under one hand, tiny disdainful eyes | deep jade / gold | haughty, terrified of being dropped |

Then please invent **at least four of your own** (C11 onward) by the same rule. I'd most like one that is frightening and one that is funnier than anything on my list.

## Group W: what could the game *be*? (wide 16:9, attach the reference)

We are leaving the overhead grid behind. The idea to test: **he is made of the stuff he throws.** He tears lumps off himself, gets smaller, and needs them back. Size is health, ammo and strength at once. Each image below is a different *game*, not just a different background, so the camera matters most.

Shared style, add to every W prompt:
```text
Real-time game screenshot look, photoreal miniature stop-motion set, everything hand-modelled from plasticine on a real workbench, visible fingerprints, soft window light, shallow depth of field, strong readable silhouettes, limited colour palette so the lime-green hero stands out. The hero is the exact creature in the reference image. No text, no HUD, no interface.
```

| ID | Scene |
|---|---|
| **W1 The Wheel** | Low three-quarter camera. A huge spinning potter's wheel is the whole arena, wet clay walls being drawn up by the spin, the hero leaning hard against the pull while a torn-off lump of himself rolls around the rim back toward him |
| **W2 Cutaway** | Straight-on side view. A thick block of clay sliced open like an ant farm, tunnels and chambers inside in layered colours. The hero, shrunk small, squeezes through a narrow gap; his own big lump waits wedged on the other side |
| **W3 The Climb** | Vertical view up a giant unfinished statue of a creature on a workbench at night. The hero climbs it using lumps of himself stuck on as handholds, leaving a trail of lime dabs below and getting smaller toward the top |
| **W4 Bench Country** | Behind-the-hero third-person camera, low to the ground. A landscape made of the workbench: rolled-clay hills, sculpting tools standing like towers, a pencil bridge, a jar of cloudy water as a lake. He rolls a ball of himself as big as he is |
| **W5 The Thumb** | Dramatic low angle. An enormous human thumb, fingerprint ridges like ploughed fields, presses down out of the light and flattens the scenery. The hero braces under it, stretched wide, eyes huge |
| **W6 Shoebox Theatre** | Front-on view into a shoebox stage with painted card scenery and clay actors. The hero plugs a leak with one lump of himself, holds a door with another, and is now tiny with three enormous eyes |

Then **two of your own** (W7, W8): a camera or premise I haven't thought of. No spaceships, no neon cyberpunk, no humans walking around.

## What I'd like back from you, besides images

1. Your three strongest characters and your three weakest, and why.
2. Which W image makes you want to pick up a controller?
3. What's too close to an existing game or character? Please be blunt.

I'll look at everything at full size and at about 64 px, then write batch 2 from what works. The owner has the final say on all picks.
