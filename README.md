# Thumbsquish: the pot

A platformer about a worried lump of modelling clay on a very big potter's wheel. No words, no menus to speak of, about ten minutes from waking to morning. What it is and why: [GAME.md](GAME.md). How the parts meet: [CONTRACT.md](CONTRACT.md).

## Play

```bash
npm install
```

```bash
npm run dev
```

`npm run build` puts the whole game in one file, `dist/thumbsquish.html`. It needs WebGL 2 and nothing from the network.

| | Keys | Pad | Touch |
|---|---|---|---|
| Run | arrows or A D | stick | left thumb |
| Jump | X or Space | A | right thumb |
| Press flat, slam | down or S | stick down | left thumb down |
| Tear off a lump and throw it (up: onto the wall) | C | X | upper lump |
| Whistle the lumps home | Z | Y, or hold X | hold it |
| Go through a hole | up or W | stick up | left thumb up |
| Pause, sound | Esc, M | Start | the small lump on the right |

Hold any button to skip a scene.

## Tools

Everything can be looked at without playing. All of them start their own page in a headless browser.

| | |
|---|---|
| `node tools/pot/shot.mjs shots/a.png "u=0.1&y=9.4" "r0.4 ! r+j0.2 !"` | puts him somewhere, plays the keys, takes a picture at every `!` |
| `node tools/pot/film.mjs shots/film --from 0 --to 90 --every 3` | the bot plays the whole game; a sheet of pictures with what happened under each |
| `node tools/pot/live.mjs shots/live.png "" "2 ! key:Enter 1 !"` | the page as a player gets it, in real time; can also say how loud it is |
| `node tools/pot/hand.mjs open 4801` | keeps a game open that waits between commands |
| `node tools/sound/listen.mjs scene:climb:3:0:16` | writes music and noises to `shots/`, with a picture of the sound |
| `node tools/pot/movie.mjs shots/a.mp4 "0-14 22-31"` | films those seconds of the bot's game with their sound (after `npm run build`, with ffmpeg) |
| `node tools/pot/map.mjs` | draws the level unrolled |

`npm test` runs the rules, hours of mashing, and a bot that finishes the level.
