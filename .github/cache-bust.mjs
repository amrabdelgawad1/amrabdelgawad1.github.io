// Automatic cache numbers (Dec 21 2026). The deploy runs this on the copied site before upload.
// It rewrites every local "file.css?v=N" or "file.js?v=N" in the HTML pages to "?v=<first 8 characters of the file's content hash>",
// (the portal in /app is left alone: its offline list needs fixed addresses), so a changed file always gets a new address and an unchanged file keeps its address. The files in the repo keep their hand numbers.
// Usage: node .github/cache-bust.mjs <site dir>
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
const DIR = resolve(process.argv[2] || '.');
const hashes = new Map();
function hashOf(p) {
  if (!hashes.has(p)) hashes.set(p, existsSync(p) && statSync(p).isFile() ? createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 8) : null);
  return hashes.get(p);
}
let pages = 0, links = 0;
(function walk(d) {
  for (const f of readdirSync(d)) {
    if (f.startsWith('.') || f === 'node_modules') continue;
    const p = join(d, f), s = statSync(p);
    if (d === DIR && f === 'app') continue;   // the portal has its own offline file list and version numbers
    if (s.isDirectory()) { walk(p); continue; }
    if (!f.endsWith('.html')) continue;
    const html = readFileSync(p, 'utf8');
    const out = html.replace(/((?:src|href)=")((?!https?:|\/\/)[^"?#]+\.(?:css|js|png|jpg|svg|m4a|json|webmanifest))\?v=[^"&]*(")/g, (m, a, path, c) => {
      const file = path.startsWith('/') ? join(DIR, path) : resolve(dirname(p), path);
      const h = hashOf(file);
      if (!h) return m;
      links++;
      return a + path + '?v=' + h + c;
    });
    if (out !== html) { writeFileSync(p, out); pages++; }
  }
})(DIR);
console.log('Cache numbers: ' + links + ' links updated in ' + pages + ' pages');
