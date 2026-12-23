# Thumbsquish: real-time character test

A three.js model with an 18-second acting loop of twelve beats, on twos like stop motion. Open `dist/index.html`: it is one file and loads nothing else.

- Drag turns him, tap pokes him, his eyes follow the pointer. Buttons: Pause, On twos / Smooth, Spin.
- `?t=6.5&still=1` renders one frame; `&match=1` is the reference view; `?webgpu` tries WebGPU (not yet seen running live).
- `bake/sculpt.mjs` sculpts the mesh into `src/thumbsquish.bin`. `npm i && node build.mjs` builds the page.
- `bake/prints.mjs` grows the eight fingerprints in `src/prints.bin`. They belong to nobody.
- The rules it was made by: [animation](../../docs/animation.md), [clay](../../docs/clay.md), [charm](../../docs/charm.md).
- The reference is `art/thumbsquish/reference/thumbsquish.jpg`.

Not measured yet: frame rate on a real graphics card or phone.
