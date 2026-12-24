# Thumbsquish

A platformer made of clay. Thumbsquish is a lumpy lime creature with three eyes on stalks, and everything he needs is himself: he throws pieces of his body to make steps and weights, gets smaller, and calls them back. The first level goes from a clay canyon to a glowing shore at night, through eight places. It is saved at every door.

![Thumbsquish](art/thumbsquish/reference/thumbsquish.jpg)

## Play

```bash
npm install
```

```bash
npm run dev
```

| | Keys | Pad | Touch |
|---|---|---|---|
| Walk | arrows or A D | stick | left thumb |
| Jump; hold it on anything bouncy to go higher | X or Space | A | right thumb |
| Throw a chunk; hold to throw far | C | X | the lump with the arc |
| Call the chunks back | Z | Y | the lump with the open mouth |
| Press flat, slam | down or S | stick down | left thumb down |
| Pause: volume, controls, start over | Esc or P | Start | the mark in the corner |

`npm run build` puts the whole game into one file, `dist/thumbsquish.html`. It needs WebGL 2 and nothing from the network.

## Find your way

| | |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Rules and ways of working, for every agent |
| [`src/`](src) | The game. Start with [docs/architecture.md](docs/architecture.md) |
| [`tools/`](tools) | Look at it, measure it, film it, listen to it, without playing |
| [`tests/`](tests) | The rules, and somebody who walks through every place |
| [`docs/`](docs) | [Where the game is going](docs/game.md), [what is next](docs/next.md), [misc considerations](docs/misc-considerations.md), [the owner's notes](docs/owner-notes.md), [the places](docs/places.md), [the first build](docs/pot.md), and how things [move](docs/animation.md), [look](docs/clay.md) and [charm](docs/charm.md) |
| [`art/thumbsquish/`](art/thumbsquish) | Paintings and references. ChatGPT paints here: [START-HERE](art/thumbsquish/START-HERE.md) |
| [`archive/`](archive) | The old Bubble Trouble game, whole and playable, and the first test of the character |

## Tools

Each starts its own page in a headless browser. The first lines of each file say what else it can do.

| | |
|---|---|
| `npm run look -- canyon shots/a.png` | a place next to its painting; with `--at 0,1 --keys "r1 !"` as it is played |
| `npm run cost -- canyon` | what a picture costs |
| `node tools/load.mjs` | how long loading takes |
| `node tools/play.mjs shots/a.png "" "1 down:ArrowRight 2 !"` | the page in real time, with real keys |
| `node tools/life.mjs` | creatures and plants in a small yard of their own |
| `node tools/sound/listen.mjs noises` | the sounds, as files and pictures |
| `node tools/pot/…` | the same for the first build: pictures, films, its map, a bot that plays it |
| `node tools/bake/…` | sculpts him and grows his thumbprints |

`npm run check` checks types, names and who uses whom. `npm test` plays by the rules.
