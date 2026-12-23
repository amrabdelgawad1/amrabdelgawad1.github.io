// Monthly look at the outside libraries the site loads from a CDN: newer versions are listed, and the run fails only
// when a version in use has a published security advisory.
import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';
const files = execFileSync('git', ['ls-files', '*.html', '*.js'], { maxBuffer: 64e6 }).toString().split('\n').filter(f => f && !f.startsWith('.github/'));
const used = new Map();
const re = /cdn\.jsdelivr\.net\/npm\/((?:@[\w.-]+\/)?[\w.-]+)@(\d+\.\d+\.\d+)|cdnjs\.cloudflare\.com\/ajax\/libs\/([\w.-]+)\/(\d+\.\d+\.\d+)/g;
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(re)) {
  const name = m[1] || m[3], ver = m[2] || m[4];
  if (!used.has(name)) used.set(name, new Set());
  used.get(name).add(ver);
}
const rows = [];
for (const [name, vers] of [...used].sort()) {
  let latest = '?';
  try { latest = (await (await fetch('https://registry.npmjs.org/' + name.replace('/', '%2F') + '/latest')).json()).version || '?'; } catch (e) {}
  rows.push([name, [...vers].join(', '), latest]);
}
const res = await fetch('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries([...used].map(([n, v]) => [n, [...v]]))) });
if (!res.ok) { console.log('::error::The advisory list did not answer (' + res.status + ')'); process.exit(1); }
const found = Object.entries(await res.json()).flatMap(([n, list]) => list.map(a => n + ': ' + a.severity + ', ' + a.title + ' ' + a.url));
const out = '## Libraries\n\n| Library | In use | Latest |\n|---|---|---|\n' + rows.map(r => '| ' + r.join(' | ') + ' |').join('\n') + '\n\n' + (found.length ? found.map(f => '- ' + f).join('\n') : 'No published advisories for the versions in use.') + '\n';
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out);
found.forEach(f => console.log('::error::' + f));
process.exit(found.length ? 1 : 0);
