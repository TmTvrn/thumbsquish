# The new world: canyon → rope lift → the feet → inside the rock → the sleeper → shore

(The rope lift, the feet and the sleeper are grey for now: their rules are in `src/world/{rope,feet,climb}/level.ts`, their blocks in `src/journey/places/grey.ts`. Pictures for painting: `node tools/look.mjs rope out.png --size 1920x1080`.)

One level in three places, built after three paintings the owner chose. The page is `world.html` (`src/journey/main.ts`). The rules, the hero, his acting and his lumps are the old game's (`src/sim`, `src/hero`, `src/hero/view.ts`) and stay as they are.

**The job: make the real-time picture look like the painting.** Same shapes, colours, materials, light, softness and mood, and alive. The owner puts them side by side. "Match these images as closely as possible" is the whole brief.

| Place | Painting (`../art/thumbsquish/look-1/`) | Code | Who |
|---|---|---|---|
| Canyon | `L1.png` | `src/world/canyon/` | CANYON |
| Inside the rock | `L5.png` | `src/world/cave/` | CAVE |
| Shore at night | `L4.png` for materials and light, `../greybox/shore.png` for the layout (a painting of it, `L7.png`, may arrive) | `src/world/shore/` | SHORE |
| Creatures, plants, moss | all of them | `src/world/life/` | LIFE |
| Everything else in `src/world/`, `tools/`, `world.html` | | | Director |

Read `src/journey/places/place.ts` (what a place is), `sculpt.ts` (shapes), `matter.ts` (materials), `life/index.ts` (what lives there) and your painting before you start. The grey stand-in in your `build()` is `tools/pot/grey-scenes.ts`: its numbers are the layout.

## Rules

- **He stays where he is.** `level.ts` says where he walks: the top of what you build must be within 0.03 of those lines at z = 0, and the walkable strip runs from about z = -0.8 to 0.8. Nothing may hide him while he plays: whatever stands in front of z = 0.8 stays below his feet or is a small thing at the picture's edge. You may change `level.ts` where the picture needs it, but then check by playing.
- 1 unit is his height. x right, y up, z to us. He walks at z = 0.
- **He is the brightest, most saturated thing.** No lime, no strong purple anywhere else.
- Clay feels pressed by hand: soft edges, dents, uneven bands. No straight lines, no perfect circles, no plain smooth balls, no visible facets.
- No humans, tools, pottery, Earth animals or plants, text.
- **On twos**: living things and anything that acts change pose when `f.beat` changes (12 a second). Camera, and whatever he stands on, move smoothly.
- Budget for one place, all in: 600,000 triangles, 110 draw calls, built in under 2.5 s here, no new full-screen passes. Merge what shares a material (`join`), use `planted` for many small things. Things far away need few triangles.
- Shaders: GLSL through TSL on WebGL 2. Textures only from the stack (`tex.ts`). New paintings will replace stand-ins (`shorestone`, `wood`, `rope`, `skin`, `berry`) under the same names, so don't tune against their small flaws.
- Only edit files in your own folder. If the shared kit lacks something, build your own version in your folder and say so in your report. If it has a bug, tell the Director. Others are working in the same checkout at the same time: a page that fails because of a file that isn't yours is somebody in the middle of an edit; wait a little and try again.
- **No git.** The Director commits.
- `npx tsc --noEmit` must pass for your files. `// @ts-nocheck` at the top of a view file is fine.
- Code style of this repo: compact, a plain-English header comment, comments that say why.

## Looking

```bash
node tools/look.mjs canyon shots/canyon/a.png
```

writes `a.png` (the painting's own camera) and `a-vs.jpg`: the painting above, ours below. Read its header: `--crop` shows both close up, `--at x,y --keys "r1 !"` plays with the game's own camera, `--cost` counts. About 20 s a picture; only two run at once on this machine, so a call may wait. Keep every command under two minutes. Put your pictures in `shots/<your place>/`.

What a picture costs, in numbers that hold on any machine (draws, triangles, memory, shaders): `node tools/cost.mjs canyon --by`.

Work in this order: big shapes and light first, then materials, then small things, then movement. Compare at full picture size *and* close up, every round. Judge it like a hard art director: what is the first thing that gives ours away? Fix that, look again. Don't stop at "close". Then play through your place with keys and look at pictures from both ends of it: the painting shows only part of it, and the rest must be as good.

## Report

Under 250 words: what is there, your best `-vs.jpg`, cost, what still falls short of the painting (honestly), what you need from others.
