// Monthly Michigan market note (Dec 27 2026). Reads free monthly Realtor.com housing inventory series from FRED (no key,
// fredgraph.csv) for Michigan and ten counties, and writes market/michigan/data.json for /market/michigan/.
// Run on every site deploy (static.yml); market-mi.yml starts a deploy on the 8th of each month, when the new month is out.
import { writeFileSync } from 'node:fs';
const AREAS = [['MI', 'Michigan'], ['26163', 'Wayne County'], ['26125', 'Oakland County'], ['26099', 'Macomb County'], ['26081', 'Kent County'],
  ['26049', 'Genesee County'], ['26161', 'Washtenaw County'], ['26065', 'Ingham County'], ['26077', 'Kalamazoo County'], ['26145', 'Saginaw County'], ['26139', 'Ottawa County']];
const SERIES = { dom:'MEDDAYONMAR', price:'MEDLISPRI', active:'ACTLISCOU', reduced:'PRIREDCOU', fresh:'NEWLISCOU' };
async function csv(id) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=' + id, { headers:{ 'User-Agent':'market-note/1.0' } });
      if (!r.ok) throw new Error(r.status);
      const rows = (await r.text()).trim().split('\n').slice(1).map(l => l.split(',')).filter(x => x[1] && x[1] !== '.').map(x => [x[0].slice(0, 7), +x[1]]);
      return rows.slice(-25);
    } catch (e) { await new Promise(s => setTimeout(s, 2000 * (i + 1))); }
  }
  return null;
}
const out = { updated:new Date().toISOString().slice(0, 10), source:'Realtor.com Economic Research, through FRED (Federal Reserve Bank of St. Louis)', areas:[] };
for (const [code, name] of AREAS) {
  const a = { code, name };
  for (const [k, s] of Object.entries(SERIES)) {
    const rows = await csv(s + code);
    if (!rows || !rows.length) continue;
    const [m, v] = rows[rows.length - 1], yr = rows.find(r => r[0] === (+m.slice(0, 4) - 1) + m.slice(4));
    a[k] = { month:m, value:v, yearAgo:yr ? yr[1] : null, last12:rows.slice(-13).map(r => r[1]) };
  }
  if (a.dom || a.price) out.areas.push(a);
  console.log(name, a.dom ? a.dom.month + ' dom ' + a.dom.value : 'no dom', a.price ? 'price ' + a.price.value : 'no price');
}
if (!out.areas.length) { console.error('No data came back'); process.exit(1); }
writeFileSync(process.argv[2] || 'market/michigan/data.json', JSON.stringify(out, null, 1) + '\n');
