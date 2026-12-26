# Read this first

For every agent who works here, whoever makes you. It is short on purpose; each line links to the long version.

**Thumbsquish** is a platformer made of clay about a tiny, worried, lime-green creature whom everybody wants to squish. It used to be another game (see [archive/](archive/README.md)); nothing of that game's world comes back.

## What the owner wants

- **Good enough to win a game jam, then to sell on Steam.** First one stretch of 10 to 15 minutes that is incredible. Only then an hour or more. Tight before long.
- **Something of its own.** The look, the camera and the idea must not remind you of an existing game. Nintendo's platformers are the measure for charm and for how a level teaches, never a source of characters.
- **Near photoreal clay and materials, in real time**, and light enough for a phone.
- The whole direction: [docs/game.md](docs/game.md). In the owner's own words, picture by picture: [docs/owner-notes.md](docs/owner-notes.md). The four levels: [docs/levels.md](docs/levels.md). The first one, and who does what: [docs/level-plan.md](docs/level-plan.md). What is next: [docs/next.md](docs/next.md). Easy to miss: [docs/misc-considerations.md](docs/misc-considerations.md).

## Never

- Anything from Bubble Trouble, Claude or Clawd: no names, no characters, no crab, no grid seen from above.
- Known characters or lookalikes. No copied textures or code from add-ons.
- Spaceships, cyberpunk, neon.
- Humans, their rooms, their tools, pottery. No walking people to animate either. (The first build, `archive/pot`, still has a potter's world. It is kept, not continued.)
- Animals or plants from Earth.
- Lime or strong purple on anything but him. He is always the first thing you see.
- Interface laid over the world. What the player must read is made of the world's own stuff.
- Movement that is evenly smooth. Whoever acts, acts on twos: [docs/animation.md](docs/animation.md).

## How work goes here

1. **The owner decides, usually by dictation.** Write what was said into `docs/owner-notes.md` first, in the owner's words. Remarks about a picture or a film are notes, not orders: build when the owner says go.
2. **Looks are settled with pictures first.** Grey blocks that can be played → a painting over a picture of them (ChatGPT, [the brief](art/thumbsquish/START-HERE.md)) → the owner picks → the place is built in 3D to match, side by side with the painting (`npm run look`).
3. **ChatGPT paints**, into `art/thumbsquish/`, and says so in the job's own issue. **Whoever needs a picture asks ChatGPT there, never the owner:** one issue for each job, with a small preview, the whole prompt, what to attach, the size and what counts as done (`kits/agent-kit/guides/images.md`). Everybody else leaves the pictures there as they are.
4. **Look at it and play it before you say it works.** `npm run check` and `npm run build`, then `tools/play.mjs` on the built file. How the code is built, and the traps in it: [docs/architecture.md](docs/architecture.md).
5. **One piece of work, one agent.** Work here only if the owner gave you something to do in *this* project. `git fetch` first. Say what you are taking on, in the first lines of what you tell the owner. Nothing goes to `main` unfinished: check, tests and build are green before you push.
6. **Everything lives on `main`.** The owner wants no branches lying about. If your tool makes one, merge it and delete it when the piece of work is done.
7. **Two teams of six** (A1 to A6, B1 to B6) work here beside the director, Claude. They start at [issue 4](https://github.com/TmTvrn/thumbsquish/issues/4) and take only jobs that name them. For them, and only for them:
   - One job, one issue, one owner, and the files that job names. If it needs another file, ask there first.
   - Work on a short branch `a3/<job>`, never on `main`. When check, tests and build are green, push it and say so in the issue. The director looks, plays and merges; whoever made the branch then deletes it.
   - They work without a pause: [docs/teams.md](docs/teams.md) says how, [docs/queue.md](docs/queue.md) what comes next. While the owner is busy the director makes *working picks*, which the owner may overturn.
   - One agent of each team runs Nano Banana, for the whole team. How to ask it: [docs/level-plan.md](docs/level-plan.md#pictures-from-nano-banana). The owner picks.
8. Say it short and plain, and say what you did not test.

This repository is public. Nothing private goes in: no email addresses, no other projects of the owner, no accounts or plans.

The owner also has three private pages on claude.ai, by these titles: "Thumbsquish: Canyon to Shore" (the playable build; update it when the game changes), the Thumbsquish gallery (made by `archive/pot/tools/gallery`) and "Old game leftovers" (what could be carried over; its ideas are in [docs/next.md](docs/next.md)).

## The two kits

Shared guides, fetched into `kits/` and not kept in this repository: `agent-kit` for working together, `design-kit` for design.

- Before each task, in an old chat too, one agent runs `node tools/refresh-kits.mjs` from the project root (or `npm run kits`). It looks for updates at most once in 24 hours. Use the same revision for the whole task. If it reports a failure, say so, keep the copy that is there, and go on with whatever does not need it.
- Working with others: `kits/agent-kit/START.md`. For a design review read this file, [docs/game.md](docs/game.md) and [docs/owner-notes.md](docs/owner-notes.md) first, then `kits/design-kit/START.md`. A review ends with findings, unless the owner asked for fixes.
- This file comes before both kits. Above all: the owner picks the pictures and decides, and no branches are left lying about.
