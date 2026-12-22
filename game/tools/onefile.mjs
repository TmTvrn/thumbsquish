// dist/index.html + its script -> one self-contained page, dist/thumbsquish.html. Fails if anything is left to fetch.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
let h = readFileSync('dist/index.html', 'utf8'); const tail = [];
h = h.replace(/<link rel="modulepreload"[^>]*>/g, '').replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, f) => `<style>${readFileSync('dist/' + f, 'utf8')}</style>`).replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, f) => { tail.push(readFileSync('dist/' + f, 'utf8')); return ''; });
h = h.replace('</body>', () => tail.map((t) => `<script type="module">${t.replace(/<\/script/gi, '<\\/script')}</script>`).join('') + '</body>');
const left = h.match(/(?:src|href)="(?!data:|#)[^"]+"/g); if (left) throw new Error('still outside: ' + left.join(' '));
writeFileSync('dist/thumbsquish.html', h); console.log('dist/thumbsquish.html', (statSync('dist/thumbsquish.html').size / 1e6).toFixed(2), 'MB');
