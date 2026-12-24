# The creature: from turnaround to materials

You make the pictures in Nano Banana 3. I measure, mark, cut, build and compare. **Now you only need step 1.** Send me the result, and I redo the red marks and the samples of step 2 from your new picture. Steps 2 and 3 are complete already, made from the present character sheet, in case you want to try them first.

Settings in Google AI Studio: a fresh chat for each picture, search off, Medium thinking, opaque background. Attach the pictures in the order of their letters, then paste the whole prompt file.

If a result is good but soft: make it at 2K first, then ask for the upscale to 8K. Google says an 8K upscale is sharpest from a 2K picture.

| Step | Attach, in this order | Prompt | Shape, size | Name it |
|---|---|---|---|---|
| **1. Turnaround** | `A-layout.png`, `B-character-sheet.png` | `prompt-1-turnaround.txt` | 3:2, 8K | `turnaround.png` |
| 1b. More views (helps a lot) | your `turnaround.png` | `prompt-2-more-views.txt` | 3:2, 8K | `more-views.png` |
| **2. Texture sheet** | `A-marked.png`, `B-clean.png`, `C-layout.png` | `prompt-texture-sheet.txt` | 4:3, 8K | `textures.png` |
| **3. Height** | your `textures.png` | `prompt-1-height.txt` | 4:3, 8K | `height.png` |
| 3. Roughness | your `textures.png` | `prompt-2-roughness.txt` | 4:3, 8K | `rough.png` |
| 3. Dirt | your `textures.png` | `prompt-3-dirt.txt` | 4:3, 8K | `dirt.png` |
| 3. Grunge | nothing | `prompt-4-grunge.txt` | 1:1, 4K | `grunge.png` |

## Good enough to send?

**Turnaround**
- The side, front and back views are truly from the side, the front and the back, all the same size, with their feet on one line.
- Same number of teeth, shells and bands in every view.
- Plain gray behind it, and no black shadows on it.

**Texture sheet**
- Twelve squares in the right order, each filled to its edges with one material.
- No light or shine painted in. That is what makes a texture look fake in the game.

**Maps**
- Laid over the texture sheet, every wrinkle sits in the same place. If they wander, make that one again; the others can stay.

The edges need not tile perfectly. I check every tile and repair its seams.

## Why no normal map?

I calculate it from the height map. It then fits exactly and has the right strength. A normal map painted by an image model looks right but usually has slopes pointing the wrong way. The shadows in the creases (ambient occlusion) come from the height map and the model as well.

## What I do with them

1. **Shape first.** I lay our creature over your turnaround, view by view, with outlines on top of each other, and move the sculpt until they meet. No material can save a wrong shape.
2. **Materials.** The twelve tiles go onto the body by region, following its folds, with height, roughness, dirt and grunge on top.
3. **Compare** part by part with your picture, and fix the worst part next.

## The twelve materials

1 hide, 2 ochre bands, 3 belly, 4 knuckles, 5 lips, 6 shells, 7 neck, 8 lids, 9 moss, 10 tongue, 11 teeth, 12 eyeball
