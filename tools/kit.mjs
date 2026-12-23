// Fetches or refreshes the design kit in kits/design-kit (not part of this repository).
//   npm run kit
// It never deletes, resets or stashes anything: if the copy is not what it expects, it says so and leaves it alone.
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ = 'https://github.com/stevencasteel/design-kit.git',
  DIR = 'kits/design-kit';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 }).trim(),
  kit = (...args) => git('-C', DIR, ...args),
  works = (f) => {
    try {
      f();
      return true;
    } catch {
      return false;
    }
  },
  look = (path) => lstatSync(path, { throwIfNoEntry: false }),
  stop = (why) => {
    console.log(`Design kit: ${why}`);
    process.exit(1);
  },
  revision = () => kit('log', '-1', '--format=%h, %cs');

for (const path of ['kits', DIR]) if (look(path)?.isSymbolicLink()) stop(`${path} is a link. Left alone.`);

if (!look(DIR)) {
  mkdirSync('kits', { recursive: true });
  if (!works(() => git('clone', '--branch', 'main', '--single-branch', URL_, DIR)))
    stop('not available, there is no copy here and it could not be fetched. Go on without it.');
  console.log(`Design kit: installed (${revision()}).`);
} else {
  let top = '',
    from = '';
  works(() => (top = kit('rev-parse', '--show-toplevel')));
  works(() => (from = kit('config', '--get', 'remote.origin.url')));
  if (!top || realpathSync(top) !== realpathSync(resolve(DIR)))
    stop(`${DIR} is not a checkout of its own. Left alone.`);
  if (from.replace(/(\.git)?\/?$/, '') !== URL_.replace(/\.git$/, ''))
    stop(`${DIR} comes from somewhere else. Left alone.`);
  if (kit('branch', '--show-current') !== 'main') stop(`${DIR} is not on main. Left alone.`);
  if (kit('status', '--porcelain')) stop(`${DIR} has local changes. Left alone.`);
  if (!works(() => kit('fetch', 'origin', 'main')))
    console.log(`Design kit: could not be refreshed, so it may be out of date (${revision()}).`);
  else if (!works(() => kit('merge-base', '--is-ancestor', 'HEAD', 'FETCH_HEAD')))
    stop(`${DIR} has commits of its own. Left alone (${revision()}).`);
  else if (!works(() => kit('merge', '--ff-only', 'FETCH_HEAD')))
    stop(`${DIR} could not be brought forward. Left alone.`);
  else console.log(`Design kit: up to date (${revision()}).`);
}
