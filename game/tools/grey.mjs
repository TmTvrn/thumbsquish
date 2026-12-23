// The grey scenes of tools/greybox.ts as pictures.   node tools/grey.mjs <folder> [names] [--small]
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const a = process.argv.slice(2),
  small = a.includes('--small'),
  [dir = 'shots', ...names] = a.filter((x) => !x.startsWith('--')),
  [W, H] = small ? [960, 540] : [1920, 1080];
mkdirSync(dir, { recursive: true });
const ACT = { run: null, peek: 'peek', effort: 'effort', wonder: 'wonder' },
  SC = { open: 'run', hide: 'peek', rope: 'effort', climb: 'wonder', shore: 'run' };
const s = await createServer({ server: { port: 0, hmr: false, ws: false, watch: null }, logLevel: 'error' });
await s.listen();
const b = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
for (const name of names.length ? names : Object.keys(SC)) {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', (e) => console.log(name, 'ERR', String(e.stack).slice(0, 400)));
  await p.goto(`http://127.0.0.1:${s.httpServer.address().port}/?still&dpr=1&level=cast&go&wait=0.5`);
  await p.waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout: 90000 });
  const j = await p
    .evaluate(
      async ([name, act]) => {
        const g = window.__g,
          w = g.w,
          { stand } = await import('/tools/greybox.ts'),
          { default: _ } = { default: 0 };
        g.stage.quality(2);
        w.things.forEach((t) => {
          if (t.def.kind === 'friend' || t.def.kind === 'finial') t.y = -90;
        });
        g.set({ shell: 'out', u: 0, y: 5.05, size: 5, face: 1 });
        g.run(0.6, null, true);
        if (act) {
          w.hero.act = act;
          g.run(act === 'peek' ? 1.5 : 1.3, null, true);
        } else g.run(0.78, { x: 1 }, true);
        w.hero.act = act;
        g.run(1 / 12, act ? null : { x: 1 }, false);
        const { mesh } = window.__hero,
          r = g.stage.renderer,
          at = mesh.position.clone();
        const cam = stand(name, g.stage.scene, mesh, at);
        r.toneMapping = 4;
        r.outputColorSpace = 'srgb';
        r.setRenderTarget(null);
        r.setClearColor(0x888888, 1);
        r.render(g.stage.scene, cam);
        r.render(g.stage.scene, cam);
        return document.getElementById('c').toDataURL('image/png');
      },
      [name, ACT[SC[name]]],
    )
    .catch((e) => (console.log(name, String(e).slice(0, 500)), null));
  if (j) writeFileSync(join(dir, `${name}.png`), Buffer.from(j.split(',')[1], 'base64'));
  await p.close();
  console.log(name, j ? 'done' : 'failed');
}
await b.close();
await s.close();
process.exit(0);
