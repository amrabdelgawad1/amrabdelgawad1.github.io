// Weekly link check: every internal link and file address on the public pages must answer on the live site.
// Usage: node .github/links.mjs [base url]
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const BASE = process.argv[2] || 'https://amrabdelgawad.site';
const pages = execFileSync('git', ['ls-files', '*.html'], { encoding: 'utf8' }).split('\n')
  .filter(f => f && !/^(app|crm|cash|deal|tools|supabase)\//.test(f) && !/^google/.test(f));
const want = new Map();
for (const f of pages) {
  const html = readFileSync(f, 'utf8').replace(/<script\b(?![^>]*\ssrc=)[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(figure|video|div)\b[^>]*\shidden(?=[\s>])[^>]*>[\s\S]*?<\/\1>/g, ''); // blocks waiting for a file to be uploaded
  const from = new URL('/' + f.replace(/index\.html$/, ''), BASE);
  for (const m of html.matchAll(/<(?:a|link|script|img|source|audio|video)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
    let u; try { u = new URL(m[1].replace(/&amp;/g, '&'), from); } catch { continue; }
    if (u.origin !== new URL(BASE).origin) continue;
    u.hash = '';
    if (!want.has(u.href)) want.set(u.href, f);
  }
}
const bad = [];
const list = [...want];
async function check([url, f]) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (r.ok) return;
      if (i === 2) bad.push(r.status + ' ' + url + ' (on ' + f + ')');
    } catch (e) { if (i === 2) bad.push('no answer ' + url + ' (on ' + f + ')'); }
    await new Promise(x => setTimeout(x, 2000));
  }
}
for (let i = 0; i < list.length; i += 8) await Promise.all(list.slice(i, i + 8).map(check));
console.log('Checked ' + list.length + ' addresses, ' + bad.length + ' broken.');
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
