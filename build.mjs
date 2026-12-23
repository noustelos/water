// Builds public/index.html (English) and public/el/index.html (Greek) from src/.
// Run: npm run build — no dependencies.
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const json = (f) => JSON.parse(read(f, 'utf8'));
const ui = json('src/content/ui.json');
const parts = { cycle: read('src/cycle.svg', 'utf8').trim(), lamp: read('src/lamp.svg', 'utf8').trim() };
const template = read('src/template.html', 'utf8');
// Cache-busting is automatic: the version changes whenever the CSS or JS does.
const v = createHash('sha1').update(read('public/css/site.css')).update(read('public/js/site.js')).digest('hex').slice(0, 8);

for (const lang of ['en', 'el']) {
  const root = lang === 'en' ? './' : '../';
  const words = {
    ...parts, ...json(`src/content/${lang}.json`), ...ui[lang], v, root,
    other: lang === 'en' ? './el/' : '../', script: lang === 'en' ? 'latin' : 'greek'
  };
  const fill = (s) => s.replace(/\{\{([\w-]+)\}\}/g, (_, k) => {
    if (!(k in words)) throw new Error(`Missing text "${k}" (${lang})`);
    return k in parts ? fill(words[k]) : words[k].replace(/&(?!#?\w+;)/g, '&amp;');
  });
  mkdirSync('public/el', { recursive: true });
  write(lang === 'en' ? 'public/index.html' : 'public/el/index.html', fill(template));
}
console.log(`Built EN and EL, assets v=${v}`);
