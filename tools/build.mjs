// Builds the game into one self-contained page, dist/thumbsquish.html. Fails if anything is left to fetch.
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const page = 'index.html',
  out = 'dist/thumbsquish.html',
  parts = 'dist/thumbsquish-parts';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const { build } = await import('vite');
await build({ build: { outDir: parts, emptyOutDir: true }, logLevel: 'warn' });

const read = (f) => readFileSync(`${parts}/${f}`, 'utf8'),
  scripts = [];
let html = read(page)
  .replace(/<link rel="modulepreload"[^>]*>/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, f) => `<style>${read(f)}</style>`)
  .replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, f) => {
    scripts.push(`<script type="module">${read(f).replace(/<\/script/gi, '<\\/script')}</script>`);
    return '';
  });
html = html.replace('</body>', () => scripts.join('') + '</body>');
const left = html.match(/(?:src|href)="(?!data:|#)[^"]+"/g);
if (left) throw new Error('still outside: ' + left.join(' '));
mkdirSync('dist', { recursive: true });
writeFileSync(out, html);
rmSync(parts, { recursive: true });
console.log(out, (statSync(out).size / 1e6).toFixed(2), 'MB');
