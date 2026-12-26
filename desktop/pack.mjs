// Puts the built page beside the program and packs it for this machine's system, into dist/desktop.
//   npm run build   (in the project)   then, here:   npm install && npm run pack
import { copyFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
if (!existsSync(here('../dist/thumbsquish.html'))) {
  console.error('Build the game first: npm run build, in the project.');
  process.exit(1);
}
copyFileSync(here('../dist/thumbsquish.html'), here('thumbsquish.html'));
if (process.argv.includes('--page')) process.exit(0);
process.exit(spawnSync('npx', ['electron-builder', '--dir', '--publish', 'never', ...process.argv.slice(2)], { cwd: here('.'), stdio: 'inherit', shell: true }).status ?? 1);
