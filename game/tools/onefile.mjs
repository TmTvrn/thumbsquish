// dist/<PAGE or index.html> + its script -> one self-contained page, dist/thumbsquish.html (or dist/<second word>). Fails if anything is left to fetch.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
const D = process.env.DIST ?? 'dist',
  page = process.env.PAGE ?? 'index.html',
  out = `${D}/${process.argv[2] ?? 'thumbsquish.html'}`;
let h = readFileSync(`${D}/${page}`, 'utf8');
const tail = [];
h = h
  .replace(/<link rel="modulepreload"[^>]*>/g, '')
  .replace(
    /<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g,
    (_, f) => `<style>${readFileSync(D + '/' + f, 'utf8')}</style>`,
  )
  .replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, f) => {
    tail.push(readFileSync(D + '/' + f, 'utf8'));
    return '';
  });
h = h.replace(
  '</body>',
  () =>
    tail.map((t) => `<script type="module">${t.replace(/<\/script/gi, '<\\/script')}</script>`).join('') + '</body>',
);
const left = h.match(/(?:src|href)="(?!data:|#)[^"]+"/g);
if (left) throw new Error('still outside: ' + left.join(' '));
writeFileSync(out, h);
console.log(out, (statSync(out).size / 1e6).toFixed(2), 'MB');
