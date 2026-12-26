// The player made of code (tests/players/<place>.ts) plays a place in the real page, and pictures are taken on the way: every beat of a place on one sheet.
//   node tools/watch.mjs gnaw shots/gnaw.jpg --every 5            a picture every 5 seconds
//   node tools/watch.mjs gnaw shots/gnaw.jpg --times 12,13.5,40   at these seconds       --size 640x360   --size1 5 (how many pinches he has)   --across 4   --till 90
// At most two of these (and look.mjs) run at once on this machine: others wait their turn.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browse, options, ready, seat, serve, sizeOf } from './browser.mjs';
const [[area = 'canyon', out = 'shots/watch.jpg'], opt] = options(),
  root = fileURLToPath(new URL('..', import.meta.url)),
  [W, H] = sizeOf(opt.size ?? '640x360');
mkdirSync(dirname(resolve(out)), { recursive: true });
await seat('look', 2);
const s = await serve({ root }),
  b = await browse(),
  p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', (e) => console.log('ERROR', String(e.stack).slice(0, 700)));
await p.goto(`${s.url}/?still&dpr=1&area=${area}${opt.size1 ? `&size=${opt.size1}` : ''}`);
const err = await ready(p);
if (err) console.log(err);
else {
  const { jpg, said } = await p.evaluate(
    async ([area, every, times, till, across, W, H]) => {
      const g = window.__g,
        { w, game } = g,
        { solve } = await import(`/tests/players/${area}.ts`),
        script = w.level.script,
        start = w.t,
        shots = [],
        said = [],
        END = {};
      let n = 0,
        next = 0;
      w.level.script = (q, dt) => {
        script(q, dt);
        if (++n % 5 === 0) game.show(1 / 24);
        const t = w.t - start,
          due = times ? times[next] : next * every;
        if (due === undefined || t > till) throw END;
        if (t < due) return;
        next++;
        window.__g.stage?.fresh?.();
        g.draw();
        g.draw();
        shots.push(document.getElementById('c').toDataURL('image/png'));
        said.push(`${t.toFixed(1)}: ${w.hero.u.toFixed(1)}, ${w.hero.y.toFixed(1)} ${w.hero.mode} ${w.hero.size}`);
      };
      let done = null;
      try {
        done = solve(w);
      } catch (e) {
        if (e !== END) throw e;
      }
      said.push(`done: ${done}`);
      const c = Object.assign(document.createElement('canvas'), {
          width: across * W,
          height: Math.ceil(shots.length / across) * H,
        }),
        x = c.getContext('2d');
      for (const [i, src] of shots.entries()) {
        const img = new Image();
        img.src = src;
        await img.decode();
        x.drawImage(img, (i % across) * W, Math.floor(i / across) * H);
      }
      return { jpg: c.toDataURL('image/jpeg', 0.85), said };
    },
    [
      area,
      Number(opt.every ?? 5),
      opt.times?.split(',').map(Number),
      Number(opt.till ?? 200),
      Number(opt.across ?? 4),
      W,
      H,
    ],
  );
  console.log(said.join('\n'));
  writeFileSync(out, Buffer.from(jpg.split(',')[1], 'base64'));
  console.log(out);
}
await b.close();
await s.close();
process.exit(0);
