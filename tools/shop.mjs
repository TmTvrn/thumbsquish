// The pictures the shop asks for, taken in the game itself: his name in clay and him beside it (or under it).
//   node tools/shop.mjs                 all of them, into art/shop      node tools/shop.mjs header hero     only these
import { mkdirSync, writeFileSync } from 'node:fs';
import { browse, options, ready, seat, serve } from './browser.mjs';
/** Pixels, and what has to be in the picture: middle x, middle y, how wide, how high. tall: his name stands above him. bare: without his name. */
const ALL = {
  header: { px: [920, 430], see: [-8.55, 1.45, 8.3, 3.7] },
  small: { px: [462, 174], see: [-8.55, 1.35, 8.2, 3] },
  main: { px: [1232, 706], see: [-8.5, 1.7, 8.6, 4.6] },
  vertical: { px: [748, 896], see: [-6.6, 1.95, 4.9, 5.2], tall: true },
  library: { px: [600, 900], see: [-6.6, 2.2, 4.8, 6.2], tall: true },
  hero: { px: [1920, 620], twice: true, see: [-3.2, 2.1, 17, 5.2], bare: true },
};
const [names, opt] = options(),
  s = await serve(),
  b = await browse();
mkdirSync('art/shop', { recursive: true });
await seat('look', 2);
for (const name of names.length ? names : Object.keys(ALL)) {
  const { px, see, tall, bare, twice } = ALL[name],
    k = twice ? 2 : 1,
    p = await b.newPage({ viewport: { width: px[0] * k, height: px[1] * k } });
  p.on('pageerror', (e) => console.log('ERROR', String(e.stack).slice(0, 500)));
  await p.goto(`${s.url}/?still&dpr=1&area=canyon&at=${tall ? -6.6 : -5.35},0`);
  const err = await ready(p);
  if (err) throw new Error(err);
  const jpg = await p.evaluate(
    async ([[x, y, w, h], tall, bare, wait]) => {
      const g = window.__g,
        { createTitle } = await import('/src/journey/title.ts'),
        title = bare ? null : createTitle(g.stage),
        root = title && g.stage.scene.children.at(-1);
      g.run(wait);
      title?.update(g.w, { beat: 0, t: 0, dt: 0 });
      if (tall && root) (root.position.set(0.13, 1.62, 0), root.scale.setScalar(0.72));
      // from further away and with a longer lens than in the game: he is in focus from his eyes to his tail
      const back = 18,
        high = Math.max(h, (w * innerHeight) / innerWidth);
      g.stage.hold([[x + 0.6, y - 0.3, back], [x, y, -0.5], (2 * Math.atan(high / 2 / (back + 0.5)) * 180) / Math.PI]);
      g.game.show(1 / 24, true);
      g.stage.fresh?.();
      g.draw();
      g.draw();
      return document.getElementById('c').toDataURL('image/jpeg', 0.94).split(',')[1];
    },
    [see, tall, bare, Number(opt.wait ?? 1.2)],
  );
  writeFileSync(`art/shop/${name}.jpg`, Buffer.from(jpg, 'base64'));
  console.log(`art/shop/${name}.jpg ${px.map((n) => n * k).join('x')}`);
  await p.close();
}
await b.close();
await s.close();
process.exit(0);
