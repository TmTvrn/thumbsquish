# Misc considerations

Things that were said or learned in conversation and are easy to miss, gathered on 23 December. The longer versions are linked.

## The ambition

A game that could win a game jam, then sell on Steam. First 10 to 15 minutes that are incredible, then an hour or more. Its own idea, its own look, its own camera.

## The hard no's

- Nothing from Bubble Trouble, Claude or Clawd. No known characters, no lookalikes.
- No spaceships, cyberpunk or neon.
- No humans, human rooms, tools or pottery. No walk cycles for people.
- No animals or plants from Earth.
- No lime or strong purple on anything but him.

The full list: [AGENTS.md](../AGENTS.md).

## How we work

- The owner dictates. It is written down first, in the owner's words. Building starts when the owner says go.
- Looks are settled with paintings before anything is modelled: grey blocks, then ChatGPT's painting over them, then the owner's choice, then 3D.
- Look at it and play it before saying it works. Say what was not tested.

## Said after the first build and the first animation test

- Loved: throwing like Yoshi's egg throw together with calling back like Pikmin; the small damaged him and his "ow!"; the moving drawings; the music changing inside; the spreading white; the tilt-shift.
- A metroidvania of his own anatomy: he learns new uses for his body and never picks up an item.
- On twos feels right. Lean into Looney Tunes logic: afraid means bigger eyes and smaller pupils.
- The animation principles of the great studios are the core of the game: [animation.md](animation.md).

Everything else, picture by picture: [owner-notes.md](owner-notes.md).

## Worth saving from the old game

Behaviours only, each with a new body and a new name: the one that gets tired, the one that traps you, the slow sleepy one, the one with a warning. Of the noises, squish, splat, wriggle, boing, inflate and pant are closest to clay. The owner has not picked yet. Details: [next.md](next.md#ideas-from-the-old-game).

## Asked for, not built yet

A jump that announces itself, a slam with its own shape, a flare at the top of the spring, a harder splat; the "ow" face, the sly smile, the puppy eyes; a call that never grates; the helper who becomes a drawing; enemies and hazards; a boss; the new title. The whole list, and what is waiting for the owner: [next.md](next.md).

## Technical traps

- A machine without a graphics card says nothing about real speed. Count, or measure with painting off.
- Small screens get textures of half the size. Nothing may depend on the size in pixels: that once broke the shore on phones.
- Most drawing code opts out of type checks, so open the page.
- The finished game is one file that may load nothing. Play that file, not only the dev server.

More: [architecture.md](architecture.md#traps-we-fell-into).

## Where things are

- **The new game is on the branch `claude/wonderful-goldberg-lk5hsp`.** `main` still holds the old game, and the website is built from `main`, so it shows the old game too. Start new work from the branch until the owner has it moved to `main`.
- ChatGPT's pictures are on `thumbsquish-art`.
- The repository was `stevencasteel/bubble-trouble` until 23 December. Old links forward, as long as nobody creates a repository with that name again.
- It is public: nothing private goes in, such as email addresses, accounts, plans or the owner's other projects.
