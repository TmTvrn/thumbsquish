// What lives in the world, in a small place of its own (src/world/life/yard.ts), or in crops next to the paintings.
//   node tools/life.mjs shots/life/a.png [the same options as tools/look.mjs]      --light shore (default canyon)    --view "x,y,z, tx,ty,tz, fov"
// It is tools/look.mjs with the yard put where the canyon is: world.html stays as it is.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const words = process.argv.slice(2),
  i = words.indexOf('--light'),
  light = i < 0 ? 'canyon' : words.splice(i, 2)[1],
  look = fileURLToPath(new URL('look.mjs', import.meta.url));
process.exit(spawnSync('node', [look, 'canyon', ...words, '--yard', light], { stdio: 'inherit' }).status ?? 1);
