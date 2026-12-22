// Site search index: runs in the Pages deploy after sitemap.mjs, so new pages are searchable as soon as they are live.
// Usage: node .github/search-index.mjs <site dir>. Indexes exactly the pages listed in sitemap.xml.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const DIR = process.argv[2] || '.';
const text = h => h.replace(/<(script|style|svg|nav|header|footer|form)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&middot;|&rsquo;|&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const urls = [...readFileSync(join(DIR, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/amrabdelgawad\.site([^<]*)<\/loc>/g)].map(m => m[1]);
const out = urls.filter(u => u !== '/search/').map(u => {
  const h = readFileSync(join(DIR, u, 'index.html'), 'utf8');
  const main = (h.match(/<main[\s\S]*<\/main>/i) || h.match(/<body[\s\S]*<\/body>/i) || [''])[0];
  return {
    u,
    t: text((h.match(/<title>([\s\S]*?)<\/title>/i) || ['', u])[1]).replace(/\s*[|·]\s*Amr Abdelgawad$/, ''),
    d: ((h.match(/<meta name="description" content="([^"]*)"/i) || ['', ''])[1]).replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&'),
    h: [...main.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map(m => text(m[1])).join(' ').slice(0, 1500),
    x: text(main).slice(0, 4000)
  };
});
writeFileSync(join(DIR, 'search-index.json'), JSON.stringify(out));
console.log('Search index: ' + out.length + ' pages');
