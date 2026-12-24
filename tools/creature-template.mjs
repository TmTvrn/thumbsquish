/** The pictures the painter of the creature with the eye paints over: node tools/creature-template.mjs
 * Out of the sculpt as it is now, so run it again when src/journey/beast/body.ts changes. They go to art/thumbsquish/creature/template-*.png; what they are for: docs/creature-textures.md */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { browse, serve } from './browser.mjs';
const out = fileURLToPath(new URL('../art/thumbsquish/creature/', import.meta.url)),
  server = await serve(),
  browser = await browse(),
  page = await browser.newPage();
page.on('pageerror', (e) => console.log('page error', e.message));
await page.goto(server.url);
const made = await page.evaluate(async () => {
  const { sculpt } = await import('/src/journey/beast/body.ts'),
    { look, SIGHTS } = await import('/src/journey/beast/maps.ts'),
    { CLAY, OCHRE, RUST, toneAt } = await import('/src/journey/beast/hide.ts'),
    { skin } = sculpt(),
    rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
    mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t))),
    step = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
    paper = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return [c, c.getContext('2d')];
    },
    clays = (t) => {
      const q = mix(rgb(CLAY.plum), rgb(CLAY.ox), step(0.08, 0.36, t));
      return mix(
        mix(q, rgb(CLAY.rust), step(RUST - 0.035, RUST + 0.035, t)),
        rgb(CLAY.ochre),
        step(OCHRE - 0.04, OCHRE + 0.04, t),
      );
    },
    /** as in hide.ts: a third oxblood, with rings of rust and ochre */ patches = (v, much = 1) =>
      0.22 + 0.7 * much * step(0.2, 0.95, v),
    H = 1024;
  skin.computeVertexNormals();
  const A = skin.attributes,
    get = (at, k, a, b, c, u, v, w) =>
      at.array[a * at.itemSize + k] * u + at.array[b * at.itemSize + k] * v + at.array[c * at.itemSize + k] * w,
    clay = paper(H * 2, H * 2),
    flat = paper(H * 2, H * 2);
  for (const S of SIGHTS) {
    const one = new ImageData(H, H),
      two = new ImageData(H, H);
    for (let i = 0; i < H * H; i++) {
      one.data.set([128, 128, 128, 255], i * 4);
      two.data.set(
        CLAY.plum.match(/\w\w/g).map((x) => parseInt(x, 16)),
        i * 4,
      );
      two.data[i * 4 + 3] = 255;
    }
    look(skin, S, H, (k, ...at) => {
      const n = [0, 1, 2].map((i) => get(A.normal, i, ...at)),
        l = Math.hypot(...n) || 1,
        on = (d) => (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / l,
        light = 0.35 + 0.65 * Math.max(0, on(S.near) * 0.55 + on(S.up) * 0.5 - on(S.right) * 0.4),
        m = [0, 1, 2, 3].map((i) => get(A.mask, i, ...at)),
        o = [0, 1, 2].map((i) => get(A.more, i, ...at));
      one.data.set([0, 0, 0].fill(235 * light * (0.35 + 0.65 * o[0])), k * 4);
      const [x, y, z] = [0, 1, 2].map((i) => get(A.position, i, ...at)),
        roll = x * 0.62 - y * 0.4 + Math.abs(z) * 0.45,
        loose = patches(
          Math.sin(roll * 8.2 + Math.sin(y * 3.1 + x) * 0.5 + 1.2) + Math.sin(y * 1.7 + x * 2.3 - z + 1.1) * 0.22,
        );
      let c = clays(loose + (toneAt(get(A.hue, 0, ...at)) - loose) * get(A.flow, 3, ...at));
      c = mix(c, rgb(CLAY.lip), o[1] * 0.75);
      c = mix(c, rgb(CLAY.rose), step(0.3, 0.75, m[0]));
      c = mix(c, rgb(CLAY.belly), step(0.3, 0.7, m[1]));
      c = mix(c, rgb(CLAY.coral), o[2]);
      c = mix(c, rgb(CLAY.maw), m[3]);
      c = mix(c, rgb(CLAY.moss), step(0.5, 0.75, m[2]));
      two.data.set(c, k * 4);
    });
    clay[1].putImageData(one, S.at[0] * H, S.at[1] * H);
    flat[1].putImageData(two, S.at[0] * H, S.at[1] * H);
  }
  // a fin: the root below, the edge above, its ribs side by side
  const fin = paper(1024, 1024);
  for (let y = 0; y < 1024; y++) {
    const v = 1 - y / 1024,
      c = mix(mix(rgb(CLAY.finRoot), rgb(CLAY.fin), step(0.05, 0.7, v)), rgb(CLAY.finEdge), step(0.8, 0.97, v) * 0.7);
    for (let x = 0; x < 1024; x += 4) {
      const rib = Math.cos((x / 1024) * 16 * Math.PI) * v * 0.16 + 0.92;
      fin[1].fillStyle = `rgb(${c.map((q) => q * rib)})`;
      fin[1].fillRect(x, y, 4, 1);
    }
  }
  // the stalk: streaks that come up out of the forehead, then rings, a little askew; above, the lids
  const ring = paper(1024, 1024),
    px = new ImageData(1024, 1024);
  for (let y = 0; y < 1024; y++)
    for (let x = 0; x < 1024; x++) {
      const a = (x / 1024) * Math.PI * 2,
        r = (1 - y / 1024) * 7,
        up = Math.sin(a * 2 + Math.sin(r * 2.2) * 0.5 - 0.9),
        over = Math.sin(r * 3.9 + Math.sin(a + r * 0.4) * 1.5 + 0.6) + Math.sin(a + r) * 0.3;
      px.data.set(
        [
          ...mix(
            clays(patches(up + (over - up) * step(0.9, 1.7, r), step(3.6, 2.6, r))),
            rgb(CLAY.lid),
            step(4.6, 5.6, r),
          ),
          255,
        ],
        (y * 1024 + x) * 4,
      );
    }
  ring[1].putImageData(px, 0, 0);
  return Object.entries({ 'body-clay': clay, 'body-colour': flat, 'fin-colour': fin, 'stalk-colour': ring }).map(
    ([k, [c]]) => [k, c.toDataURL('image/png').split(',')[1]],
  );
});
for (const [name, data] of made) writeFileSync(`${out}template-${name}.png`, Buffer.from(data, 'base64'));
console.log(made.map(([n]) => `art/thumbsquish/creature/template-${n}.png`).join('\n'));
await browser.close();
await server.close();
process.exit(0);
