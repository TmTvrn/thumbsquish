# What is next

As of 24 December. Take things out when they are done. **The plan for the first level, and the two teams who work on it: [level-plan.md](level-plan.md).**

## Waiting for the owner's word

- **The rope lift, the feet, the sleeper and the land of the chase are built** after `look-1/L8.png`, `L9b.png`, `L10.png` and `creature/E2a.png` (25 December). The top of the sleeper is built too: its three shut eyes behind the fight, and light in the cracks after each blow. The side roads are built as well. The rock lady (canyon) and the helper (rope lift) are in and wait on the shore. Not in the level yet: the small creatures, plants and litter (`src/journey/life`), which so far live in the yard only.
- **His big body**, from the pose sheet `reference/whole.png`, also there: above all the arm that pulls like taffy, and the roll with an eyestalk popping out from under him. In pose five he has little feet; he has none.
- Also there: `textures/tiles/sky-canyon-loop.webp` (its edges meet) and `textures/tiles/shorestone-wet`.
- **What to carry over from the old game** (below).

## Asked for in the notes, not built yet

The journey was built first, so the notes on his moves and faces are still open. The full wording is in [owner-notes.md](owner-notes.md).

- **Moves:** a full spin with a flare at the top of the spring. A harder splat, with bits flying off. A way for the player to find out that spring and slam exist.
- **Faces:** the "ow" of the reference pictures. The sly smile, with lids half over the eyes. The straight-line mouth. More fear, melting. The quivering puppy eyes for when he is nearly gone are there, but look more surprised than sad.
- **The call:** a single noise that never grates. It is still the first whistle.
- **The world:** the helper who splats on the wall and becomes a moving drawing. Crust, more feminine. A new source for the spreading white. Water to play with. The waving clay cloth as scenery.
- **The level:** ways that branch.
- **Doors his own body opens:** like a metroidvania, except that what he finds is a new use for himself. Clays of other colours, each with its own quality.

## Ideas from the old game

How its creatures behaved, never what they looked like. Each would get a new body and a new name. The owner has not picked yet.

- **The one that traps you.** You see where it aims, then you are held until you wriggle free. He could squeeze out a chunk at a time.
- **The slow, sleepy one.** All jaw and underbite. Chews through what is in its way and never hurries.
- **The one with a warning.** A short pause means one thing, a crackle another. Every big thing that wants to squish him should warn like this.
- **Noises**, all our own, in `archive/bubble-trouble/public/assets/audio`: squish, splat, wriggle, boing, inflate and pant are closest to clay. The tunes there could play from something in the world, quiet and far away.
- Its pictures stay behind: painted, underwater, full of Earth animals.

## After the audit and the slice of 24 December

Eight places now, from the title to the cup; what each asks is in [places.md](places.md). Still open:

- **The one with the eye** is built after its sheet (`art/thumbsquish/creature/E1.png`): body, fins, hide, every face of the eye, and the scene at the crack. Its hide is made by code until painted maps come: [creature-textures.md](creature-textures.md) says which files, over which templates.
- **Refining it** has begun: the owner makes a turnaround, a sheet of twelve seamless materials and their maps with Nano Banana ([prompts and order](../art/thumbsquish/creature/nano/README.md); `tools/creature-kit.py` makes the pictures to attach). When the turnaround is there: mark it again in red, then the shape before the material. Lay the sculpt over each view (outlines on top of each other, cell by cell, always the worst cell next), then light, then colour, then fine detail. The twelve tiles still need a place in `beast/hide.ts`, by region and along the folds; so far it takes only whole painted parts.
- **The land of the chase**: which of `E2a`, `E2b`, `E2c`? Until the owner says, only the rock at its end is built.
- **A painting for the sleeper's top.** The new second halves of the rope, the feet and the sleeper are not in their paintings either.
- `L9b` shows an elephant's feet. The built ones are not: wrapped clay, a knotted leg, three stones for toes (`places/feet/foot.ts`).
- **Somebody who has never seen it should play it**, without being told anything. Above all: do they see that a dish lifts a stone, that calling drops it, that the cave's eye loses interest, and that the shore's half moon lifts the lid?
- **Is it fair?** Is the last run of the chase breathless or only tiring, and does anyone stay to watch the eye? Is a bite worth two pinches, and does he get them back often enough? Should the eye give up after many bumps?
- **Is it long enough?** Only counted with players made of code, who know everything.
- **Nobody has listened** to the new sounds: the creature, ropes and stones, the tins under the tune in the chase and the boss fight.
- **Rolling and jumping at once** can look tumbled for a drawing or two, and his rolling arms are long and thin.

## Not known yet

- How it runs on a real graphics card and on real phones. It has only been measured on a machine without one.
