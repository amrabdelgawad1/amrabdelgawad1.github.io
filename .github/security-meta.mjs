// GitHub Pages cannot send security headers, so each page carries them as meta tags. Every public page in the
// sitemap, and the portal, must have a Content-Security-Policy with object-src 'none' or default-src, and a referrer rule.
import { readFileSync } from 'node:fs';
import { paths, fileOf } from './site-pages.mjs';
const bad = [];
for (const p of [...paths(), '/app/']) {
  const f = fileOf(p);
  if (!f) { bad.push(p + ': no file for this sitemap entry'); continue; }
  const s = readFileSync(f, 'utf8');
  const csp = (s.match(/http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i) || [])[1];
  if (!csp) bad.push(f + ': no Content-Security-Policy');
  else {
    if (!/default-src|object-src/.test(csp)) bad.push(f + ': the policy does not limit plugins (default-src or object-src)');
    if (/script-src[^;]*('unsafe-eval'|\s\*(\s|;|$))/.test(csp)) bad.push(f + ': the policy allows any script or eval');
  }
  if (!/<meta\s+name="referrer"/i.test(s) && !/http-equiv="refresh"/i.test(s)) bad.push(f + ': no referrer rule');
}
bad.forEach(b => console.log('::error::' + b));
console.log(bad.length ? bad.length + ' problem(s)' : 'Security tags are in place');
process.exit(bad.length ? 1 : 0);
