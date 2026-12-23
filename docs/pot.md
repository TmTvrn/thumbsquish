# Thumbsquish

*Working title. A platformer about a worried lump of modelling clay on a very big potter's wheel.*

## Where this is going now (the owner's notes on the first place, 22 December)

**These notes come before everything below them.** What follows describes the game as built.

- **The world is clay, and nobody made it.** No potter, no human room, no pottery, no tools, no child's thumb. It is not a thing on somebody's table: clay is simply what this place is made of, the way a woollen game world is wool. It should first of all be pretty. This replaces the pot, the wheel, the studio, the shelf and the ending.
- **Stays:** tearing off, throwing and calling back; how thrown pieces look when they fly and splat; putting yourself into things to solve them; standing on a dish to lift something; the small damaged him and his "ow!"; the drawings on the walls that move; the music, and how it changes when you go inside; the moth; the tilt-shift look; the white glaze as the menace.
- **Crust stays**, cuter and more feminine; the hole may move from the forehead to the back. **Slice goes.** **Cutout goes**: the design is not liked, the animation is, so the way it moves should live on in somebody else.
- **The white one is not a chess piece.** The spreading white stays; what it comes from is open.
- **New: he learns what his own body can do.** Doors that open because he has found a new use for himself, and never because he picked up an item. First idea: a lump of himself as a springboard. (Today only a flat press and the sponge throw him high.)
- **Keys:** X jumps, Z calls the pieces back, C throws.
- **Ideas to try:** growing bigger and heavier than whole, and clays of other colours that become part of him with qualities of their own (see `NOTES.md`).
- **Everybody wants to squish him.** Tiny guy, big world, big creatures who want to squish and splat him.
- **A level is a journey**, and winding up around something huge is one part of it, with a boss at the top.
- **Level one is chosen:** the clay canyon by day (`L1`), hiding inside the rock (`L5`), then the glowing shore at night (`L4`). How it's built: `WORLD.md`.
- **The owner's idea for the heart of the game, to be tried: he brings his mass home.** A big spotted lump of himself that he pushes through the whole stage, taking clay from it for puzzles and fights. The goal is to get it to the finish. How it is scored, and whether there is a least amount, is open. The rules' first version is in `src/world/mass.ts`.
- **Open:** why he is made of clay, and whether everybody else is too or only he is.
- **Rope, pulleys and levers**, and more materials with as much feel as rope.
- **Going inside is also hiding** from something big, with the light and colours of the outside coming through.
- **A helper of his own kind** turns up now and then, splats itself on the wall, and the moving drawing that teaches you plays inside its body.
- **Nothing is laid on top of the world**: what the player must read is made of the world's own stuff.
- **The title screen**: he jumps about, a big old animal squishes him, he pulls himself together, and the game begins.
- **How a level teaches (fundamental):** one thing at a time, easy first; then harder; then combined; then everything together in a last stretch; then a boss who uses all of it.
- **Every stage is its own biome**: near photoreal materials, its own colours, and he always stands out. The colours of the cutaway picture (W2) are the ones to aim for underground.
- **Music:** the inside piece stays. **Chosen for the climb: "The long view"** (`air` in `tools/sound/tunes.ts`), the new tune slowed down, instead of the waltz. Big moments go folktronica, with pans and tins.
- **Nothing from Earth:** creatures and plants belong to this world.
- **The look comes first.** Before a level is built, its look is settled with pictures: grey block scenes (`tools/pot/grey-scenes.ts`) painted over by ChatGPT. The brief is `art/thumbsquish/START-HERE.md`.
- The owner has been through the whole gallery. Every note is in `NOTES.md`.

The owner's notes card by card are in `NOTES.md`.

## In one breath

**The world is a half-made pot, turning on a wheel at night.** You run, and the world turns under you. Climb it, go round the back, go inside. You are Thumbsquish, a leftover lump: tear bits off yourself to make steps, weights and gifts, and whistle them home again. Everyone else on the shelf is finished. You never will be. That turns out to be the best thing about you.

## Why this and not another platformer

1. **The camera.** He stays at the front of the picture and the world turns. In a normal 3D platformer you look at the hero's back. Our hero's whole charm is his face, so we *always* see his face, lit like a film. No camera buttons, one thumb to run.
2. **He is the resource.** Steps, weights, bridges, friends' missing pieces: all made of him. Big is strong, small is nimble. Every use is a choice and nothing is ever lost for good.
3. **What a surface looks like is its rule.** Real clay has five stages, and they are our whole rulebook. No icons, no tutorials: you can see it.
4. **He makes the world.** On wet clay he can do what a potter's hands do: run and press, and a ridge rises under him. At the end he raises the whole pot, with himself on top.
5. **One idea underneath it all.** Wheel, clay, hands, turning pictures, a hero who can be anything. Nothing is bolted on.

*The oldest animation we know of may be a 5,200-year-old bowl from Shahr-e Sukhteh in Iran: a goat, drawn five times around the pot. Turn it and the goat leaps. (Scholars still argue whether it was meant to be spun.) A turning pot that brings drawings to life: that is this game.*

Honest neighbours: *Nebulus* (1987) had towers that turned as you ran. Double Fine's *Kiln* (2026) is a multiplayer brawler about fighting as pots you made. We share a wheel with them and nothing else.

## The rules of clay

| Stage | Looks | Does |
|---|---|---|
| **Wet** | Dark, shining, dented by everything | Soft. Lumps sink slowly. Press and run, and a ridge rises under you |
| **Firm** | Warm terracotta, satin, fingerprints | Honest ground. Lumps hold |
| **Dry** | Pale, chalky, cracked | Gives way under weight. Small feet last longer |
| **Fired** | Bright orange, hard, rings when hit | Never changes. Lumps hold |
| **Glazed** | Glassy, coloured, perfect | Slippery. Nothing sticks. Beautiful and no help at all |

## What he can do

- **Run, jump.** Quick and forgiving, a little sticky.
- **Press** (hold): goes flat. Slips under things, sticks to things. Jump out of it to **spring** higher. In the air it is a **slam**.
- **Tear and throw.** Forward: an arc that lands and stays. Up: it takes hold on the wall in front of him, as a step. Down: he lays it beside his feet, and if he stands on a dish it always lies on the dish. He gets smaller with each one: 5 pinches of clay, the last one is himself. A small row of pinches over his head shows, for a moment, how much of him is left.
- **Whistle.** Every lump he has left comes hopping home.
- **Pull** (press and run on wet wall): a ridge rises under him and winds him up the pot.
- **Haul.** An edge he misses by a hair is not a miss: eyes first, then one hand, then the rest of him like dough.
- **Pour.** Standing on the rim, press and hold: he bulges over the lip and drops down the outside. The same way down from the two rings below the rim. Up leaps into the pot.
- **The string.** The paper labels hang on one long string. Falling is the only price in this game, so at the lowest label, press up and it takes him back to the highest one he has stamped.
- *Later in the full game:* plant an **eye** somewhere and see what it sees. Take the **print** of a thing and be it for a while.

As he shrinks, his eyes stay the same size. The smaller he is, the more he is eyes.

## Who is here

**Thumbsquish.** A child's modelling clay, left behind on the wheel. Not even the same kind of clay as everyone else: he can never be fired, he would only melt. Worried, kind, fidgets constantly, braver than he knows. Acts with his **eyes**: three of them, and they do not always agree.

**The offcuts.** Scraps trimmed off better things, each missing something, each with one way to act.
- **Crust**: dried out, cracked, grumpy. Moves as little as possible, and when he must, bits fall off. Acts with **cracks**.
- **Cutout**: a flat sheet with a star-shaped hole where someone took the best part. Shy, always turning sideways to hide it. Acts by **folding**.
- **Slice**: cut clean in half by the wire and determined to be cheerful about it. The top half keeps sliding off mid-sentence. Acts by **sliding**.

Each has a dark little hollow with a red edge, the same as the dishes that want a lump. When you come near they ask with their whole body: they point at the hollow, they point at *you*, they hold both hands open. Each in its own way: Crust looks somewhere else while his hand asks, Cutout hides behind his own edge and lets only the hand come out, Slice beams and holds on to his top half.

Each needs one thing: a piece of you. Give it, and it is theirs for good: a lime star, a lime seam, lime-filled cracks. You are one pinch smaller from then on.

> **Every friend costs you a piece of yourself. In the end, the pieces add up.**

**Finial.** The knob off the lid of something very expensive. White porcelain, perfectly round, perfectly smooth, like a chess pawn dipped in milk, with a small painted sleeping face. **She never moves.** You run round the pot and she is standing on a ledge. You run round again, and she is on a nearer one. Where she has stood, the clay is white, glazed and slippery. She is not cruel. She thinks everyone would be happier *finished*. Hit her, or stamp beside her, and she does what china does: she rings, and rocks on the edge of her foot like a coin, and stands again.

**The Potter.** Asleep at the bench, enormous and out of focus: a sleeve, a slow breath, sometimes a snore that shakes the ledges.

**The child.** Never seen until the very end, and then only a thumb. But hidden all over the pot are small **thumbprints**, and he fits them exactly. (That thumb is what made him.) Find one, press yourself into it, and a scratched memory draws itself around you.

## The map: four sides, five floors

A pot is round, so it is easy to get lost on. Every side has its own face, its own clay and its own landmark you can recognise from far below.

| Side | u | What it is |
|---|---|---|
| **The Door side** (front) | 0 | Where you start. Firm, honest clay. The hole into the inside, half way up. Leaping goats scratched into the wall |
| **The Handle** (right) | π/2 | A huge ribbed clay handle arches out from the pot from low to high. You can run up it. Cobalt brush strokes |
| **The Dry side** (back) | π | Turned to the heater all evening: pale, chalky, cracked. Everything gives way. Crust lives here |
| **The Slip side** (left) | -π/2 | Dark and wet. Slow falls of liquid clay. The Potter left the tools here: sponge, brush, wooden rib. And the cutting wire, still sawing to and fro. It can be heard before it can be seen |

Floors: the **pan** (y 0), the **foot**, the **belly**, the **shoulder** (a ring all the way round, y 15), the **neck** (soft wet wall, y 15 to 25), the **rim** (y 25). In the end the pot grows to y 44.

Falling never kills. He lands flat, *splat*, looks at you, peels himself off. The pan catches everything.

## The slice: The Unfinished Pot (10 to 15 minutes)

1. **Waking.** Dark studio, rain on the window, a radio. A lime lump lies flat in the wheel's pan. *Bonk, bonk, bonk*: three eyes. High up on the shelf, a row of finished pots shines in the moonlight. He wants to be up there. And under it all, in the dark: a pedal, and on the board behind it three empty outlines.
2. **The pan and the foot.** Learn by doing: run, jump, press under a wooden rib, tear off a pinch to hold a plate down, whistle it back. Scratched pictures on the wall show each move.
3. **The belly.** The middle of the game, open in every direction: terraces, tools left in the clay, dry shelves, things round the back you only see when you get there. Three offcuts to find, in any order. The first one you mend hops down to the pedal and into its own outline, *clonk*, and the wheel gives a little. Two places are still empty. Nobody says a word, and now you know what the night is about. Thirteen hidden thumbprints, and with each one two more bars of a lullaby. Drawings that come alive as you run past. And far above, something white, very still.
4. **Inside.** Through a hole in the wall: dark, echoing, moonlight falling from the open top, black water at the bottom where only his three eyes show above the surface. This is where Finial gets close. A pale moth sits on the next ledge of the way up and waits for you; and beside every hole a small drawing of the pot shows where it comes out.
5. **The neck.** Soft wet wall and nothing to stand on. Here he learns to **pull**: run, press, and a ridge rises under his feet. He winds his own road up to the rim.
6. **The rim.** By now he is small. Far below, his friends climb onto the wheel's pedal, one, two, three, *thump*, and it is their weight, which is partly his, that sends the wheel round. Now the world is running and he has to keep up. He runs, he presses, and **the whole pot rises** under him: past the lamp, past the window, up into the moonlight. Finial stands on that rim too. She never moves, but the rim does: every time round she comes at him again, with more white glaze around her feet. Three friends reach the top shelf; fewer reach a lower one, and with fewer the wheel only groans until he leans in and means it. It never leaves him behind: at the edge of the picture it waits.
7. **She moves.** The wheel stops. For the first time in her life Finial wobbles. She stands on the very edge, perfect, hard and round, and she cannot take a step to save herself. Nothing sticks to her. But something soft *under* her... He has one pinch left to give. (Five pinches: three friends, one for her, and the last one is himself.)
8. **The shelf.** He steps out among the finished ones. Silent, still, perfect. He sees himself in a glaze: very small, very green. He looks back at the pot he made. Then the light changes. Morning. Footsteps. He does the only thing he can think of: he stands very still and tries to look like an ornament.
9. **The thumb.** A child's hand comes into the light. It passes the vase. It passes the bowl. One small thumb stops above him. All three eyes look up. It comes down, gently, and it fits. *Squish.* Three eyes pop out of a flat lime pancake, look at each other, and grin.

**THUMBSQUISH.**

He spent the whole night trying to be finished, so that someone would pick him. He was picked because he wasn't.

## Beyond the slice

The studio is the map; each place is another stage of clay, and another way of being finished.

1. **The Wheel**: wet and turning. *(the slice)*
2. **The Drying Shelf**: rows of pale, brittle, patient pots. Everything gives way. You must be light.
3. **The Slip Bucket**: where failed pots are melted down. A slow, warm, funny underworld. Lose your shape on purpose.
4. **The Glaze Room**: colour everywhere, nothing holds, and painted creatures swim round and round under the glass.
5. **The Shard Heap**: broken things mended with gold. Some would rather not be.
6. **The Kiln**: the door closes at the end of the day. The one place he must never be.
7. **The Mantelpiece**: Finial's home. White, silent, admired. Nothing has moved in a hundred years.

## How it looks

- **One lamp, one moon.** Warm raking light from the upper left, cold rim from the right, deep blue night between. As the pot turns, every dent and fingerprint rolls through the light. The studio behind stays still and out of focus: a moonlit window, shelves of finished pots.
- **You can always see it is a pot.** Its edges stay in the picture and shelves come round from behind like a slow carousel.
- **He owns lime and purple.** Nothing else in the world is lime. The clay is earth; the studio is night. Glaze colours (celadon, cobalt, honey, white) belong to finished things.
- **Hand-sized world.** It must always look like something on a table: big soft shadows, a blurred room, visible fingerprints, real tools stuck into the clay.
- **On twos.** Characters, drawings and crumbs change 12 times a second. The pot, the camera and his path stay smooth.
- **Everything could be made by hand.** Water is water because potters have it; dust is dust. No magic sparkles, no glowing outlines, no floating coins, no neon.

## What first-time players taught us

It was played by AI helpers who had never seen it and were told nothing, only shown the pictures. No substitute for people, but what they tripped over became rules:

- **A drawing shows the whole story, in order.** Cutout's says: lie flat, somebody comes, then a pinch. Not only the pinch.
- **A thing that counts shows what it counts.** A dish has a light for every pinch it wants. The one that is only his own weight flickers and has his eyes on it.
- **What cuts is never unfair.** Whoever falls or climbs into its reach has half a second to land and look, and it does not sweep where one has to jump.
- **Lying flat is a way of asking.** Wherever Cutout hides, somebody lying as flat as a sheet brings that shy sheet out.
- **Nothing important starts by accident**, and no scene is a cage: any key hurries it along.
- **Every way up is a way down.**
- **A sign goes away once it has been followed**, points towards the thing it is about, and shows a closing ring where a key has to be held.

## How it sounds

**Every instrument is made of clay**: ocarina for the tune, blown jugs for the bass, a clay pot drum, ceramic chimes, tapped cups. It comes out of a small radio in the room. Inside the pot it echoes. Each friend adds a player.

## How it feels

Funny with the sound off. Sincere about silly things. Never mean. When in doubt, hold the pose a beat longer.
