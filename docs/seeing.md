# Seeing the game without a graphics card

Most agents work on a machine without one. The live game crawls there: **do not open it to judge anything.** Stop the clock instead. These tools step the game exactly and draw one sharp picture whenever you ask, in about 10 to 25 seconds. That is enough for level building, acting, light, shaders and creatures.

| You want to see | Command |
|---|---|
| A place | `node tools/look.mjs rope shots/a.png --size 640x360` |
| A spot in it, through the playing camera | the same with `--at 12,4` (u, y) |
| **Movement** | `node tools/look.mjs canyon shots/a.png --size 640x360 --at -5,0.1 --sheet --keys "r0.3 ! r+j0.15 ! r0.15 ! r0.2 !"`: a picture at every `!`, all of them on `shots/a.jpg` |
| **His face and body** | add `--close 4` |
| Him small | add `--size1 3` |
| A creature or plant alone | `node tools/life.mjs shots/a.png` ([src/journey/life/yard.ts](../src/journey/life/yard.ts)) |
| What a place costs | `npm run cost -- rope --by` |
| A sound | `node tools/sound/listen.mjs scene:deep`: draws it, measures it, writes a WAV |

Keys: `r l u d` directions, `j` jump, `s` spring, `t` throw, `c` call, joined by `+`, then seconds. A number alone or `!` twice shows whether something moves while he stands.

**Whether something can be done** needs no picture at all. The rules run many times faster than real time: the players in [tests/players](../tests/players) walk the whole level by the buttons. Write one for whatever you build.

- Work small (640x360), look big (1280x720) once at the end.
- At most two pictures are drawn at a time on one machine; the others wait their turn by themselves. Do not start ten.
- Movement: look at pictures 1/12 of a second apart (`w0.083`), because everything that acts is on twos.
- **What cannot be judged this way:** frames per second, how the buttons feel, and how it sounds. Say "not tested" there, and the owner tries it.
