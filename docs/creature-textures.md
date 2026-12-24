# Painting the creature with the eye

Its hide is made by code. Every layer can be replaced by a painted picture: put the file into `src/journey/beast/maps/` under the name below and it is used; without the file the code-made layer stays. Nothing else has to change. (The code: [maps.ts](../src/journey/beast/maps.ts), [hide.ts](../src/journey/beast/hide.ts).)

What it should look like: [E1.png](../art/thumbsquish/creature/E1.png). Paint over the templates, **without moving a single outline**, and keep the square format.

**The way the owner has chosen** is another one: twelve seamless materials instead of whole painted parts ([nano/README.md](../art/thumbsquish/creature/nano/README.md)). What follows still works and stays as the second way.

## The files

`.webp`, `.png` or `.jpg`, square. `body` is used at 2048 × 2048, `fin` and `stalk` at 1024 × 1024; other sizes are scaled. No transparency.

| File | What is in it | Paint over |
| --- | --- | --- |
| `body-colour` | colour of the clay | `template-body-colour.png`, with `template-body-clay.png` beside it for the shapes |
| `body-height`, `body-rough`, `body-wet` | grey, see below | your finished `body-colour` |
| `fin-colour` | one bellows fin, spread flat | `template-fin-colour.png` |
| `fin-height`, `fin-rough`, `fin-thin` | grey, see below | your finished `fin-colour` |
| `stalk-colour` | the skin of the stalk and the lids, unrolled | `template-stalk-colour.png` |
| `stalk-height`, `stalk-rough`, `stalk-wet` | grey, see below | your finished `stalk-colour` |

The templates are in [art/thumbsquish/creature/](../art/thumbsquish/creature/). Begin with `<part>-colour`: without it the other maps of that part are not used. After that any of them may be missing.

## The layers

- **colour**: only the colour of the clay. No light, no shadow, no shine, no glints: the game makes those. Rosy plum and oxblood nearly everywhere, and a few long unbroken bands of burnt ochre with rust running along both sides, from the tail over the back to the lip and up the stalk, of very different widths, each edge a slightly wavy pressed line; dusty rose knuckles; pale ochre belly; dull brown moss. No lime and no strong purple: those are the hero's.
- **height** (this is the "depth map"): middle grey (128) is the sculpt as it is. White stands out, black is cut in. Wrinkles, pores, finger prints, grit, the seams between the bands. Not the large shape: it is already there. From black to white is 0.12 units on the body, 0.08 on the stalk, 0.05 on a fin (the hero is about 1 high). Soft edges, no noise from compression.
- **rough**: white is dry clay, black is a mirror. Mostly light grey (about 180), knuckles and lips darker (about 120).
- **wet**: a film of water on top. Black nearly everywhere; white in creases, on the lips, and a few small spots.
- **thin** (fins only): white lets the sun through. White at the edge and between the ribs, black at the root and on the ribs.

There is no normal map (worked out from the height) and no shadow map (worked out from the sculpt).

All maps of one part must lie exactly on top of each other. Make the colour first, then ask for the others as versions of that same picture.

## How each picture lies on it

**body**: four photographs of it, one in each quarter, all at the same scale, arms spread:

| left | right |
| --- | --- |
| from its right side, looking to the right (used for both sides, turned over for the other) | from above, looking to the right |
| from the front | from behind |

They melt into each other where the skin turns away, so a band that crosses from one view to the next has to meet it at the same height. What no view sees (under the belly, behind the arms, inside the mouth) stays code-made. The background is not used, but paint the colour of the skin a little past the outline.

**fin**: the root at the bottom, the free edge at the top, eight ribs side by side. All fins use it; the wider ones repeat it. The left edge must meet the right edge.

**stalk**: the shoulders at the bottom; from about two thirds up it is the lids, and their edges are at the top. No rings: broad soft patches. The left edge must meet the right edge.

The tongue, the teeth and the ball of the eye are not painted this way.

## A prompt to start from

> Paint over this texture sheet for a game creature made of modelling clay. Keep every outline, position and size exactly as it is; same square format. Flat, even light: only the colour of the material, no shadows, no highlights. Hand-pressed clay with fine wrinkles along the coloured bands, small pores, faint finger prints, rubbed edges, a little dirt in the seams. Rosy plum and oxblood, with a few long unbroken bands of burnt ochre edged with rust, each edge a slightly wavy pressed line; dusty rose knuckles; pale ochre belly; crumbs of dull brown moss. No green, no purple, no text.

Then, with the result: *"The same picture as a greyscale height map: middle grey is the surface, white stands out, black is cut in. Only fine relief: wrinkles, pores, seams. Same outlines, pixel for pixel."*

## When the sculpt changes

`node tools/creature-template.mjs` makes the templates again out of the sculpt as it is. Painted body maps have to be made to match again after that.
