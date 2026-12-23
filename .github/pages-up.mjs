// Every public page in sitemap.xml answers 200 on the live site (3 tries). Run daily by pages.yml.
import { paths } from './site-pages.mjs';
const down = [];
for (const p of paths()) {
  let code = 0;
  for (let i = 0; i < 3; i++) {
    try { code = (await fetch('https://amrabdelgawad.site' + p, { signal: AbortSignal.timeout(20000) })).status; } catch (e) { code = 0; }
    if (code === 200) break;
    await new Promise(r => setTimeout(r, 20000));
  }
  if (code !== 200) down.push(p + ' answered ' + (code || 'nothing'));
}
down.forEach(d => console.log('::error::' + d));
console.log(down.length ? down.length + ' page(s) down' : 'All ' + paths().length + ' pages are up');
process.exit(down.length ? 1 : 0);
