// Sitemap on publish (Round AU8, Dec 15 2026). The Pages deploy runs this on the copied site before upload, so
// sitemap.xml always lists the current public pages with the date each one last changed.
// A page is listed when it has a canonical link on amrabdelgawad.site, is not marked noindex and is not in a
// folder robots.txt keeps private. Usage: node .github/sitemap.mjs <site dir> (dates come from git history).
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
const DIR = process.argv[2] || '.', SITE = 'https://amrabdelgawad.site';
const robots = existsSync(join(DIR, 'robots.txt')) ? readFileSync(join(DIR, 'robots.txt'), 'utf8') : '';
const blocked = [...robots.matchAll(/^Disallow:\s*(\S+)/gim)].map(m => m[1]);
const pages = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    if (f.startsWith('.') || f === 'node_modules') continue;
    const p = join(d, f);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (f !== 'index.html') continue;
    const url = '/' + relative(DIR, d).split('\\').join('/');
    const path = url === '/' ? '/' : url + '/';
    if (blocked.some(b => path.startsWith(b))) continue;
    const html = readFileSync(p, 'utf8');
    if (/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html)) continue;
    const canon = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i);
    if (!canon || !canon[1].startsWith(SITE)) continue;
    pages.push({ path, file: relative(DIR, p) });
  }
})(DIR);
function changed(file) {
  try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { encoding: 'utf8' }).trim(); } catch { return ''; }
}
pages.sort((a, b) => (a.path === '/' ? -1 : b.path === '/' ? 1 : a.path.localeCompare(b.path)));
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.map(p => { const d = changed(p.file); return '  <url>\n    <loc>' + SITE + p.path + '</loc>\n' + (d ? '    <lastmod>' + d + '</lastmod>\n' : '') + '  </url>\n'; }).join('') +
  '</urlset>\n';
writeFileSync(join(DIR, 'sitemap.xml'), xml);
console.log('Sitemap: ' + pages.length + ' pages\n' + pages.map(p => '  ' + p.path).join('\n'));
