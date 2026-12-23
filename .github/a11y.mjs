// Weekly accessibility and right-to-left check of every public page in the sitemap, at phone width, from the files in
// this repo. Calls to the database are blocked, so no visit is counted. Signed-in portal pages are not covered.
import { createServer } from 'node:http';
import { readFileSync, statSync, appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { paths } from './site-pages.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = createServer((q, r) => {
  try {
    let f = join('.', normalize(decodeURIComponent(q.url.split('?')[0])));
    if (statSync(f).isDirectory()) f = join(f, 'index.html');
    const body = readFileSync(f);
    r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(body);
  } catch (e) { r.writeHead(404); r.end(); }
});
await new Promise(res => server.listen(0, '127.0.0.1', res));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 375, height: 800 }, reducedMotion: 'reduce' });
await page.route('**/*', r => /supabase\.co|vercel\.app|workers\.dev/.test(r.request().url()) ? r.abort() : r.continue());
const all = [];
for (const p of paths()) {
  try { await page.goto(base + p, { waitUntil: 'load', timeout: 30000 }); } catch (e) { all.push(p + ': did not load'); continue; }
  await page.waitForTimeout(800);
  const found = await page.evaluate(isArabic => {
    const out = [], doc = document.documentElement;
    const shown = e => !e.closest('[aria-hidden="true"],[hidden],[inert]') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const tag = e => e.outerHTML.slice(0, 90).replace(/\s+/g, ' ');
    const named = e => (e.textContent || '').trim() || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.title || e.value || [...e.querySelectorAll('img')].some(i => i.alt) || e.querySelector('svg title, [aria-label]');
    if (!doc.lang) out.push('the page has no language');
    if (!document.title.trim()) out.push('the page has no title');
    document.querySelectorAll('img:not([alt])').forEach(e => { if (shown(e)) out.push('picture without alt text: ' + tag(e)); });
    document.querySelectorAll('button, a[href], [role="button"]').forEach(e => { if (shown(e) && !named(e)) out.push('button or link without a name: ' + tag(e)); });
    document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea').forEach(e => {
      if (shown(e) && !(e.labels && e.labels.length) && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby') && !e.title) out.push('field without a label: ' + tag(e));
    });
    if (doc.scrollWidth > doc.clientWidth + 1 && getComputedStyle(doc).overflowX !== 'hidden' && getComputedStyle(document.body).overflowX !== 'hidden') out.push('scrolls sideways on a phone by ' + (doc.scrollWidth - doc.clientWidth) + 'px');
    if (isArabic && (doc.dir !== 'rtl' || !doc.lang.startsWith('ar'))) out.push('Arabic page is not marked right to left (lang="ar" dir="rtl")');
    return out;
  }, p.includes('/ar/'));
  found.slice(0, 8).forEach(f => all.push(p + ': ' + f));
}
await browser.close(); server.close();
const out = '## Accessibility and right-to-left\n\n' + (all.length ? all.map(a => '- `' + a.replace(/`/g, "'") + '`').join('\n') : 'No problems on ' + paths().length + ' pages.') + '\n';
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out);
process.exit(all.length ? 1 : 0);
