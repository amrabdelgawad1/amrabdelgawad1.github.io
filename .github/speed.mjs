// Weekly page speed check. Runs Lighthouse on the main pages and appends one line per page to speed-history.csv.
import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync, existsSync, writeFileSync } from 'node:fs';
const file = process.argv[2] || 'speed-history.csv';
const pages = ['/', '/courses/', '/team/', '/resources/', '/blog/'];
if (!existsSync(file)) writeFileSync(file, 'date,page,score,lcp_ms,cls,tbt_ms\n');
const day = new Date().toISOString().slice(0, 10);
let got = 0;
for (const p of pages) {
  try {
    const out = execFileSync('npx', ['--yes', 'lighthouse@12', 'https://amrabdelgawad.site' + p, '--quiet', '--only-categories=performance', '--output=json', '--chrome-flags=--headless=new --no-sandbox'], { maxBuffer: 64e6 });
    const r = JSON.parse(out), a = r.audits;
    const line = [day, p, Math.round(r.categories.performance.score * 100), Math.round(a['largest-contentful-paint'].numericValue), a['cumulative-layout-shift'].numericValue.toFixed(3), Math.round(a['total-blocking-time'].numericValue)].join(',');
    appendFileSync(file, line + '\n'); console.log(line); got++;
  } catch (e) { console.error('Could not check ' + p + ': ' + e.message.split('\n')[0]); }
}
if (!got) process.exit(1);
