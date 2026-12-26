# Getting it onto Steam

What exists, what the shop needs, and what only the owner can do. Working picks, like everything the owner has not decided.

## The program

`desktop/` puts the one built page into a window of its own (Electron): full screen from the start, sound at once, F11 or Alt+Enter for a window, Quit in the pause menu, one copy at a time, no network. What the page may ask of it: `src/journey/desktop.ts`.

```bash
npm run build && cd desktop && npm install && npm run pack
```

That makes the program for the system it is run on, in `dist/desktop`. For Windows it can be packed on Linux too: `npm run pack -- --win --x64`. Both were packed on 26 December; the Linux one was started and played its title, the Windows one has not been started by anybody. Mac needs a Mac. Nothing is signed. Saves lie in the program's own data folder; Steam Cloud can be pointed at that folder.

If the optional package `steamworks.js` is there and the game was started from Steam, achievements are told to it. Until there is an app number nothing of that can be tried.

## Achievements

By these ids (`src/journey/progress.ts`). Three for each level (`canyon`, `wax`, `felt`, `salt`, `home`) and one more.

| Id | Name | For |
|---|---|---|
| `home_<level>` | Home, more or less | Reach the cup |
| `whole_<level>` | All of me | Reach the cup with all thirteen pinches |
| `hollows_<level>` | I was here | Lie in every hollow of the level |
| `first_hollow` | It fits | Lie in a hollow |

## The shop page, a first draft

**Short:** You are a small, worried lump of clay, and everybody wants to squish you. Throw pieces of yourself, call them back, and get home whole.

**Long:** Thumbsquish is a platformer made of clay. He carries nothing, so he uses what he has: himself. A piece of him is a step, a weight, a bait. Every piece he throws makes him smaller, lighter and quicker, and a little more nervous. Press him flat, and he slips through cracks. Press him, then let go, and he flies.

- Four lands of clay, wax, wool and salt, each with something new that his body can do.
- Very big creatures who have not noticed him yet, and one who has.
- No numbers on the screen. What you need to know is in the clay.
- Race yourself: your best round through every place runs along in pale clay.
- Kind when you want it: slower time, clay that always comes back, your own keys.

**Tags:** 3D Platformer, 2.5D, Puzzle Platformer, Cute, Funny, Atmospheric, Singleplayer, Controller, Family Friendly.

## What the shop asks for

| Needed | Where it stands |
|---|---|
| Small, header, main and vertical capsules, library capsule and library hero | A first set, taken in the game by `node tools/shop.mjs`, in `art/shop/`. A painter may make better ones. The logo by itself (without a ground) and the page background are missing |
| Five or more screenshots, 1920 × 1080 | `npm run look` makes them; take them when the levels have their scenery |
| A trailer, the first ten seconds only play | `tools/film.mjs` films a place as it is played, with its sound. Not cut yet |
| Whole game with a pad | Yes, menus too. Not tried with a real pad by anybody |
| Steam Deck: 1280 × 800, text to read, 40 pictures a second | The panel fits. Speed not measured on any real graphics card |
| Languages | English and ten more (German, French, Spanish, Portuguese, Italian, Polish, Russian, Japanese, Chinese, Korean), all in `src/journey/words.ts`. Written by a machine: somebody who speaks each should read its 70 lines once. The names in clay stay English |
| What it was made with (Steam asks about pictures and code made with AI) | Has to be answered truthfully by the owner |

## Only the owner can do

Open the Steamworks account and pay the fee, choose the price and the date, answer the questions about age and about AI, and press the button. And play it on a real computer, a real pad and a Steam Deck before any of that.
