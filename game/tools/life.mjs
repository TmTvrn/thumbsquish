// What lives in the world, in a small place of its own (src/world/life/yard.ts), or in crops next to the paintings.
//   node tools/life.mjs shots/life/a.png [the same options as tools/look.mjs]      --light shore (default canyon)    --view "x,y,z, tx,ty,tz, fov"
// It is tools/look.mjs with the yard put where the canyon is: world.html stays as it is.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const a = process.argv.slice(2),
  take = (k) => {
    const i = a.indexOf('--' + k);
    return i < 0 ? null : a.splice(i, 2)[1];
  },
  light = take('light') ?? 'canyon',
  view = take('view'),
  here = fileURLToPath(new URL('.', import.meta.url)),
  tmp = `${here}.life-${process.pid}.mjs`;
const plug = `plugins: [{ name: 'yard', enforce: 'pre', resolveId(s, from) { if (from && /world\\/main\\.ts/.test(from) && s === './canyon') return ${JSON.stringify(here + '../src/world/life/yard.ts')}; }, transformIndexHtml: (h) => h.replace('<body>', '<body><script>window.__yard=' + ${JSON.stringify(JSON.stringify({ light, view: view?.split(',').map(Number) }))} + '</script>') }], `;
writeFileSync(
  tmp,
  readFileSync(here + 'look.mjs', 'utf8').replace('createServer({ root,', `createServer({ ${plug}root,`),
);
const r = spawnSync('node', [tmp, 'canyon', ...a], { stdio: 'inherit' });
rmSync(tmp, { force: true });
process.exit(r.status ?? 1);
