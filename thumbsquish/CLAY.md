# What makes it look like real clay

Notes from people who do this well, set against our first model. Based on project documentation where it was readable, and on search excerpts for the Aardman, Creative Bloq, Clay Doh and Midnight Walk rows. Techniques only: everything here is written from scratch, and no add-on's code or textures are copied.

## What the good ones do

| Idea | Who | What it means for us |
|---|---|---|
| **Lumps in the shape, not only the shading** | [Procedural Clay for Blender](https://github.com/ignaciojsoler/blender-procedural-clay) | The outline itself must be uneven. A perfect edge gives the game away |
| **Flat pressed planes** | [joebinns/clay](https://github.com/joebinns/clay) flattens the surface in patches (Voronoi cells) to look handmade | Broad thumb planes with softly creased borders, all different sizes |
| **Stack several scales, each doing several jobs** | Procedural Clay: lumps, pores, grain and prints each drive bump *and* cavity, colour or roughness | A dent is also darker, and shinier or duller. Bump alone looks like a sticker |
| **A fingerprint is a dent first** | Procedural Clay: overlapping presses with raised rims. Rims read at any distance, ridges only up close | Soft oval dent, pushed-up rim, then faint ridges |
| **Fingers leave oil** | joebinns/clay makes prints smoother than the clay around them; a [student study](https://zar67.github.io/Portfolio/assets/ClayRendering/ClayRendering-Report.pdf) notes that oily clay shines more | Prints catch a small soft highlight as he turns |
| **Don't overdo or repeat prints** | [Creative Bloq's clay tutorial](https://www.creativebloq.com/3d/4-steps-digitally-perfecting-look-clay-111413374) | A few clear ones where fingers would really press. No tiling |
| **Low-angle light** | Procedural Clay's own tip | Raking light is what reveals clay |
| **Details stick, then change with the pose** | Procedural Clay and [Clay Doh](https://superhivemarket.com/products/claydoh) both do sticky textures plus a stop-motion "boil" | Fixed to the body during a hold, a few prints reworked when the pose changes |
| **Don't polish the life out** | [Aardman](https://www.shortlist.com/entertainment/aardmans-sir-peter-lord-on-his-journey-from-a-kitchen-table-to-hollywood-rocket-packs-and-how-the-studio-favours-thumbiness-over-ai) treats visible fingerprints as part of the warmth and charm. They call it "thumbiness" | When unsure, leave the mark |
| **Scan the real thing** | [The Midnight Walk](https://en.wikipedia.org/wiki/The_Midnight_Walk) scanned 700+ real clay models | Photograph real thumbprints and use those |

## Our first model against the reference

1. **Lime is overexposed.** Lit areas are one flat bright colour, so all the surface detail disappears. Highest priority.
2. **Shadows go grey-green and dirty.** Real coloured clay stays rich in the creases: deeper and warmer, never sooty.
3. **Blotchy lumps where there should be planes.** The reference has clear flat facets with fine detail on top. Ours has soft cloudy bumps.
4. **No fine layer.** Missing tiny cracks, pits, crumbs and nail nicks, most visible on the cream eyeballs.
5. **Spots look printed on.** They need a pressed-in seam, slightly ragged edges and their own surface.
6. **Joins are too clean.** Where two clays meet there should be a crease, a little overlap and the odd smudge of the other colour.

## Extra touches (our own ideas)

- **Colour contamination:** specks of purple in the lime near the spots, a lime smudge on a cream tooth. Hands that touch everything leave traces.
- **Tool vocabulary:** smooth where a thumb pressed, fine parallel scratches where a tool dragged, tiny cracks where clay bent. Stretched skin gets fine cracks; squashed skin gets folds.
- **Wear tells the story:** the more he has been torn and put back, the more seams he carries.

## Texture: made by code or from photos?

**Mostly code, plus one small image of real fingerprints.**

- **By code:** lumps, planes, grain, cracks, colour variation. It adds nothing to the download, never visibly repeats if we vary it, and keeps its size when he stretches.
- **From photos:** only the few hero fingerprints. Our coded ones look like ripples in sand. Real ridges split, end and wobble in ways that are hard to fake.
- **Budget:** one 512 px greyscale sheet with 6 to 8 prints, under about 150 KB, shared by every creature.
- **Sources:** openly licensed (CC0 or public domain) only, licence noted beside the file. No forensic or biometric databases, and ridges are warped so no print matches a real person.
- **Avoid:** a full photo texture set per creature. That is what makes games heavy, and photos carry baked-in lighting that fights ours.
