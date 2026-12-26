# The queue

What comes next for each of you, top to bottom. How to work through it: [teams.md](teams.md). What the whole is meant to be: [level-plan.md](level-plan.md). The jobs with a number of an issue are written out there; the others are written out here, and you open the issue when you begin.

| | First | Second | Third | Fourth | Fifth |
|---|---|---|---|---|---|
| **A1** | A-6, done | **A-11 the wave, with the changes named below** | A-10 all together | A-12 every place at every size | review |
| **A2** | A-4 | B-4's pictures | B-3's pictures | A-13 seamless materials | A-14 the new corners |
| **A3** | A-1 | A-8 | A-16 the cloth | A-25 the canyon's secret for real | polish |
| **A4** | A-2 | A-17 the cave below for real | A-26 life in the cave | **A-28 the cave below, second go** | polish |
| **A5** | A-3 | the director took A-20; A-21 next | **A-21 its top for real** | A-22 the shore at the end | polish |
| **A6** | A-5, done | A-7 | **A-27 what must be seen** | A-24 play it again | polish |
| **B1** | B-7 | B-10 wear on the creature | B-11 the splat | B-12 dust and air | review |
| **B2** | the flyer again, four plants again (B-27) | B-13 turnarounds | B-14 the picture that sells it | B-15 small things to hold | second goes |
| **B3** | B-2 | B-4 | B-16 the rock lady lives | B-17 the helper lives | B-18 the white creeps |
| **B4** | B-1 | B-8 | B-19 they jump out of the way | B-20 the flyer | B-21 four of them for real |
| **B5** | B-3 | B-9 | B-22 the ground at his feet | B-23 a family of plants for real | polish |
| **B6** | B-6 | B-24 four more faces | B-25 the spring and the slam | B-26 a joke for each place | polish |

**Polish, when your column is empty, and it never is:** draw every screen of a place as a strip, find the weakest one, and make exactly one thing on it better: something to do, something to laugh at, something to find, or something nicer to look at. Hand in before and after. Then the next one.

## Working picks (the director, 25 December; the owner may overturn any of them)

| What | Pick | Take along, and leave out |
|---|---|---|
| His faces | all eight of [level/b5](../art/thumbsquish/level/b5) | the pose and the lids, not the coarser skin |
| The rock lady | [crust-b](../art/thumbsquish/level/b2/crust-b.jpg), three cushions | set them more askew, so that nobody thinks of a snowman; the cracks and the pride of crust-a |
| The helper | [helper-c](../art/thumbsquish/level/b2/helper-c.jpg), the frilled dumpling | in the drawing **his** hand with three fingers, no human one. helper-a is out: a bear with rabbit's ears |
| The flyer | halo-bobbin, the ring, of [level/b27](../art/thumbsquish/level/b27/flyers.jpg) | the scrolls are a rose, and roses grow on Earth |
| Four plants again | ocarina-lumps; pore-pillars **one by one**, never as a gate of three stones; echo-clacks with the ball grown in, not tied | the chains are iron, not grown: soft uneven loops instead |
| Under the feet, the side roads | [level/a14](../art/thumbsquish/level/a14): the roost 1, bone with teal crust; the print 1, a dark wet seep | the rim of the print stays low, he must be seen lying in it |
| How it begins, how it ends | [begin-1](../art/thumbsquish/level/a33/begin-1.jpg), he lies squished flat and peels himself up; [end-3](../art/thumbsquish/level/a33/end-3.jpg), home in the warm cup | whoever presses a key is playing at once: nothing has to be watched |
| The top of the sleeper | [crown-2](../art/thumbsquish/level/a4/crown-2.jpg), pale chalk by moonlight | the cracked stone of `places/climb/clay.ts`, so that one sees it is the sleeper's head; the glowing cracks of crown-1 where the fight has been |
| Rope and feet, far halves | as built | from the paintings of [level/a4](../art/thumbsquish/level/a4), later: dark seams with a glint in the cliffs |
| The cave below | the wet oxblood of [pool-1 and sap-niche-1](../art/thumbsquish/level/a14) | it stays one rock with the cave above; the drip rings of version 2 |
| What brings the white | [idea 1](../art/thumbsquish/level/b4/idea1-after.jpg), the Polisher | no face, no base like a chess piece; it glides, everything else here hops on twos |
| Small creatures | stack-pucks, pebble-nodders, nudge-pegs, wick-lumps; then tide-tumbles, fold-puffs, chalk-ticks | wick-lumps without arms. Out, because somebody would have had to make them: spools, bells, sacks, obelisks |
| The flyer | what the drifter-veil **does** | its shape is a manta ray: draw three new ones |
| Plants | cup-spitters, puff-cairns, whip-reeds, crust-scales, burs, chime-spindles, blush-knobs, drip-threads, slick-beads, dew-cups, snap-bladders | Out, because they grow on Earth: the bamboo, both bellflowers, the fronds with a middle rib. Nothing violet at night |
| Ground | all four close-ups | the ground of `dust-ground` is the measure for the feet and the chase |

## Team A

**Building "for real"** means: the grey blocks become the painting. [canyon/](../src/journey/places/canyon) is the example, `sculpt.ts` makes the shapes, `materials/` the clay. The painting's own camera is set in the place's `painting`, and `npm run look` puts the painting and the build one above the other: go again until they agree in layout, light, colour and material. The level itself (`level.ts`) does not change. Whatever he can stand on has a pale, clean upper edge. At most 600,000 triangles and 110 draws. Split it into files, as the canyon does.

- **A-10 All of it together.** Keep a branch `a1/together`: the newest `main` and every branch that is handed in, both teams. Merge them, repair what does not fit, run everything, walk all eight places. Report which branch breaks which. It never goes to `main` itself; it tells the director in which order to merge.
- **A-11 The wave, go ahead (25 December).** The changes of A-6 and A-5 that are to be made now, each tried with the clumsy players before and after: the door back into the cave stays shut for a while after he arrives at the sleeper; the last jump at the rope is a little easier; round three on top gives him more time; the dish in the canyon catches a little wider; the bladder at the feet is wider. The perfect players must stay green. Goal: at least 60 of 100 clumsy ones get through every place. Files: the `level.ts` of `canyon`, `rope`, `feet`, `climb`, and of `crown` after A5 has handed in A-21. Ask before touching a file somebody else holds.
- **A-27 What must be seen.** In the rope lift and on top, the wheels are cut off above, so one does not see what hangs on what. Let the camera go back or up at the dishes. At the feet a soft dark patch grows under each foot before it lands. Upright on a phone he must see further ahead. Files: `camera` in `rope/` and `crown/`, `feet/dust.ts`; upright: `src/journey/` where the camera is.
- **A-28 The cave below, second go.** The water is a flat grey plate and its front is a black box beside an orange box; the ledges and the back wall are plain. Shape the bank and the basin like the rock above it, with a curved edge, and let the water mirror the light. Files: `places/cave/below.ts`.
- **The first text of A-11:** With the numbers of A-6: draw how hard and how full the level is, place by place, minute by minute. Compare it with how a great first level breathes (new thing, safe try, twist, rest, all of it together). Propose the three changes that help most, and make them once the owners of those files have handed in.
- **A-12 Every place at every size.** Players that do each place with 13, 8, 4 and 1 pinches. Nobody gets locked in, small or big. Files: `tests/sizes.test.ts`, `tests/players/sizes/`.
- **A-13 Seamless materials** for the rope, the feet and the sleeper: bone horn, banded clay, dusty wrinkled skin, cracked dark stone skin, pale trodden ledge. One square tile each, flat light, no shadows, then its height. Look at `art/thumbsquish/textures/README.md` and use its tools. Show each tile repeated 3 by 3: no seam and no spot that one recognises.
- **A-14 The new corners.** Paint over the grey pictures of what A-1, A-2, A-3 and A-8 have added, two ways each, in the family of the place's painting.
- **A-25 The canyon's low road for real**, once A-1 is merged: the hollow in the canyon's own rock, clay and moss. Files: new ones in `places/canyon/`, one call in its `index.ts`.
- **A-15 The rope lift for real (done by the director, 25 December)**, after [L8.png](../art/thumbsquish/look-1/L8.png), late afternoon: banded horns, wooden wheels, twisted rope, dishes with trodden rims, banded cliffs with dusty moss. The far half has no painting; continue in the same spirit (A-4 brings ideas). Files: `places/rope/` except `level.ts`.
- **A-16 Clay cloth in the wind.** Sheets of it hung on the ropes and the horns, waving on twos. They lean when he runs past. One is shy and turns away when he looks at it. Files: `src/journey/life/cloth.ts`, `tests/cloth.test.ts`. Try it in the yard.
- **A-17 The cave below for real.** The black water (only his three eyes above it, rings around them, drips), the thick slow sap with light in it, wet stone. It must belong to the rock that is there. Files: new ones in `places/cave/`, and `small.ts`, `index.ts`. `eye.ts` stays as it is.
- **A-18 The feet for real (done by the director, 25 December)**, after [L9b.png](../art/thumbsquish/look-1/L9b.png), red dust and low sun. The legs are **not an elephant's**: no wrinkled grey trunk with toenails. Look for a foot that no animal has (A-4 brings three). Weight: the ground gives, dust jumps, his eyes go up. Files: `places/feet/` except `level.ts`, after A-8 is handed in.
- **A-19 The land of the chase (done by the director, 25 December)**, after [E2a.png](../art/thumbsquish/creature/E2a.png) (working pick). Readable at a run: what he must jump is pale and simple, everything else is soft and far. Files: `places/chase/index.ts` and new ones; `nook.ts` and `rock.ts` stay.
- **A-20 The sleeper for real (done by the director, 25 December)**, after [L10.png](../art/thumbsquish/look-1/L10.png), dusk: a mountain in his own shape, cracked stone skin, moss, amber domes that glow. It breathes and one sees that it does. Never lime, never purple. Files: `places/climb/` except `level.ts`.
- **A-21 The top for real**, by moonlight, in the sleeper's material. The fight must be readable at a glance: the stone, the dish, the rope, the creature. Files: `places/crown/` except `level.ts`.
- **A-22 The shore at the end.** Whoever he has helped is there and does its one thing as he comes home. He sees himself in the wet stone. Grey stand-ins until the real ones are merged. Files: new ones in `places/shore/`, one call in its `index.ts`.
- **A-23 Friends in the band.** Whoever he helps plays along from then on, each with one clay instrument, and all of them at the shore. `src/audio/band.ts` can do most of it already. Render the tune with none, two and all as WAV into `art/thumbsquish/level/a23/`.
- **A-26 Life in the cave.** The cave has the eye and nobody else. Three small things that live there and do one thing each: something that hides when the eye opens and comes out before he dares to, drips that answer his steps, a light that goes ahead of him and waits. Files: new ones in `places/cave/`, one call in its `index.ts`. `eye.ts` stays as it is.
- **A-29 The side roads for real**, one after the other: the canyon's low road (that is A-25), the rope's high road, under the feet the roost and the print to hide in. Files: `canyon/hollow.ts`, `rope/high.ts`, `feet/side.ts`.
- **A-30 The top, second go (done by the director, 25 December).** The sleeper's cracked stone and its sky with the moon, so that one sees whose head this is; twisted ropes, lanterns, cracks that glow where the fight has been.
- **A-31 One notch better (A2).** A picture of each of the eight places as it is now, painted over once: same view, same things, only light, material and depth as they should be. Under each, the three differences that matter most, so that somebody can build them. Files: `art/thumbsquish/level/a31/`.
- **A-32 The cave below, third go (done by the director, 25 December).** Its front, the bank, the back wall and the way out, in the rock of the cave above.
- **A-33 How it begins and how it ends (A5).** Three quite different ideas for the first ten seconds and three for the last ten, each as a strip of four grey pictures from the game. No writing over the world, no menu. The owner picks. Files: `art/thumbsquish/level/a33/`.
- **A-34 Something close to the eye (A4).** In each place two or three big soft shapes between the camera and the way, out of focus, dark, at the edges only: they make the picture deep. Never in front of him or of a jump. At most two draws a place.
- **A-35 The beginning and the end for real (A5)**, after the working picks begin-1 and end-3. Any key cuts them short. The first ten seconds use the acting that is there (flat, peel, blink). Files: `canyon/start.ts`, `shore/ending.ts`, one call in each `index.ts`, tests.
- **A-36 Can a beginner do it (A1).** The clumsy players still fail at the rope (8%), the climb (5%) and on top. First find out whether they are too clumsy or the level is too hard: film three of them at the worst spot and look. Then change the spot, not the player.
- **A-37 The ten worst things, second round** (A6's list in issue 37), shared out by files so that nobody meets: **A3** `places/rope/high.ts`, `rope/dress.ts`, `rope/land.ts` (perches that hang in the air, the pit in an upright phone, blunt spikes; 1, 6, 10) · **A4** `places/crown/` and `places/feet/side.ts` (dish ropes over the left wheel, the block and the gate as real folds of hide, the shelf that hangs from nothing; 2, 4, 9) · **A5** `places/climb/dress.ts` and the terraces, the puddles in `chase/land.ts` (8, 10) · **A6** `beast/draw.ts`, uploads and shadows (5) · **A1** `climb/level.ts` (whoever only walks over a glowing cap gets a small hop; 3).
- **Left over when Team A signed off (25 December), free to take:** moss that hangs in the air and the seam between two ledges (`places/climb/`); the pit of the rope lift in an upright phone, its blunt spikes, the bright puddles of the chase; A-31, the paintings one notch better.
- **A-24 Play it again** with the clock stopped, on `a1/together`. Is each of the ten worst things gone? Name ten new ones. This one comes back each round.

## Team B

- **B-10 Wear on the creature.** Dust on whatever faces up, rubbed places, scratches, mud on its feet and jaw. It should look as if it had lived in that red land for a long time. Files: `beast/hide.ts`.
- **B-11 The splat.** When he lands hard or is squished: bits fly off, wet and heavy, stick to things, slide down, and crawl back to him. A ring of dust. Never more than the budget. Files: `src/hero/effects.ts`.
- **B-12 Dust and air.** Each hour of the day has its own: seeds at noon, long motes in the late sun, red dust under the feet, drops in the cave, mist at dusk, sparks at night. Thin; it never hides him. Files: `src/journey/life/air.ts`, tried in the yard.
- **B-13 Turnarounds** of the working picks: the rock lady, the helper, four creatures. Side, front, back, three-quarter; one scale, one ground line, very long lens, flat light, plain grey.
- **B-27 Again, without the Earth.** Three shapes for the flyer that no animal has, and new shapes for the four plants that are out (see the picks above). What they do stays.
- **B-14 The picture that sells it.** Five quite different ideas for the one picture on the shop's page: him, tiny and worried, and something enormous that is about to squish him. No writing. They should make one laugh and be sorry for him at the same time.
- **B-15 Small things to hold.** What marks how far he has come (a leaf that he stamps, which then flutters after him), the shell cup, what lies about in secrets. One sheet, eight things, each something that somebody would want to touch.
- **B-16 The rock lady lives**, in grey: she sits there cracked and proud. He puts a pinch into the hole in her back, lime runs through all her cracks to her eyes and mouth, she wakes, is a little offended, and does one thing for him. What she does and how she moves counts, not how she looks. Files: `src/journey/friends/crust/`, `tests/crust.test.ts`. Tried in the canyon through a stretch of its own.
- **B-17 The helper lives**, in grey: it comes, splats itself on a wall, and a moving drawing plays in its flat body that shows a move (spring, slam, throw, call). `archive/pot/src/pot/` has such drawings: take the idea of how they move, write it new. No writing, no signs. Files: `src/journey/friends/helper/`.
- **B-18 The white creeps**, with the working pick of B-4: it grows from edge to edge, what it covers is smooth, pale and slippery, it is heard before it is seen, and his own clay holds it back. Files: `src/journey/white/`, `tests/white.test.ts`. The yard is its home for now.
- **B-19 They jump out of the way.** In the chase everybody who lives there gets out of the creature's path, each in its own way and late enough to be funny. Built of the grey lumps of B-8. Files: `src/journey/life/small/`.
- **B-20 The flyer** that he follows: waits, looks back, goes on, is bored when he dawdles, sits on the eye's lid once. Agree with A4, whose cave it lives in. Files: `src/journey/life/flyer.ts`.
- **B-21 Four creatures for real**, after the working pick and its turnaround. Pose first, skin second. Files: `src/journey/life/small/`.
- **B-22 The ground at his feet.** Crumbs, pebbles that are not quite pebbles, shed skins, pods, in heaps where the wind would leave them, and none in the middle of the way. Some roll when he runs through. One draw for each kind. Files: `src/journey/life/litter.ts`.
- **B-23 One family of plants for real**, after the working pick, noon first. Files: `src/journey/life/plants/`.
- **B-24 Four more faces:** poker face, melting with fear (the puddle), triumph, ornament, after [B-5's sheets](../art/thumbsquish/level/b5). Files: `src/hero/acting/`, `src/hero/body/pancake.js`.
- **B-25 The spring and the slam.** Top of a spring: a full turn with a flare, a fist in the air, held for a blink. Slam: the heavy drop shape of sheet 2, not the pancake. And a way in which the player finds out that both exist. Files: `src/hero/acting/`.
- **B-26 A joke for each place.** Standing still he does something that fits only there: sneezes red dust, holds his breath in the cave, breathes in time with the sleeper, shivers on top, looks at himself at the shore. Files: `src/hero/acting/idle.ts` and a new one beside it.
- **B-28 The friends move in: done** (`friends/clay.ts` cuts them and makes their faces; `canyon/lady.ts`, `rope/guide.ts`, `shore/ending.ts`). The rock lady sits in the canyon beyond the bridge, where he has just learnt to throw: the first who is helped. The helper waits in the rope lift, before the first dish. Whoever is helped goes into `w.friends`, plays along in the band and stands on the shore at the end, in place of the stand-ins. Nobody has to help them to go on. Files: one new one in each place, one call in its `index.ts`, `shore/ending.ts`, tests.
- **B-30 The small one by the mirror-stone (B3)** has no story yet: where does he meet it, and what does he do for it? One idea in three pictures, then build it with `friends/clay.ts`.
- **B-31 The helper shows more (B4).** The other lessons, in the places that need them: `spring` before the first spring jump of the climb, `slam` where something must be broken. Better drawings too: his three stalks, his hand with three fingers, the thing in question. File: `friends/helper/index.ts` (`drawLesson`) and one guide a place, after `rope/guide.ts`.
- **B-29 The small ones move in: done for creatures** (`life/crowd.ts` says who lives where, `life/small/clay.ts` what they look like). Still open: litter (`life/litter.ts`) and the four plants (`life/plants/`) are grey shapes and stand only in the yard; small ones for the rope, the cave and the top.
