// Screen reader check of every lesson, with axe-core in headless Chromium at phone and desktop width. Signed in as a made-up
// owner against a stand-in database: nothing leaves this computer.
//   npm i --no-save axe-core@4 playwright && node .github/a11y-lessons.mjs
// By default it checks made-up lessons that use every block (.github/a11y-fixtures). With LESSONS=<folder> it checks
// real lesson files kept outside the repo, named <course>.json (course content.json), acq.json (course_modules rows),
// psy.json, or hts-m01.html. Real lesson text must never be committed.
import { createServer } from 'node:http';
import { readFileSync, statSync, existsSync, readdirSync, appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as fx from './a11y-fixtures/make.mjs';
const req = createRequire(import.meta.url);
const load = n => { try { return req(n); } catch (e) { return createRequire(join(process.env.NODE_DEPS || process.cwd(), 'x.js'))(n); } };
const { chromium } = load('playwright');
const AXE = load('axe-core').source;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), REAL = process.env.LESSONS;
const TYPES = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.json':'application/json', '.woff2':'font/woff2' };
let files = {};   // what the stand-in storage holds for the course being checked
const server = createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/__files/')) { const b = files[u.slice(9)]; r.writeHead(b == null ? 404 : 200); return r.end(b); }
  try {
    let f = join(ROOT, normalize(u));
    if (statSync(f).isDirectory()) f = join(f, 'index.html');
    r.writeHead(200, { 'content-type':TYPES[extname(f)] || 'application/octet-stream' });
    let body = readFileSync(f);
    if (f.endsWith('.html')) body = String(body).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '').replace(/\s(integrity|crossorigin)="[^"]*"/g, '');
    r.end(body);
  } catch (e) { r.writeHead(404); r.end(); }
});
await new Promise(res => server.listen(0, '127.0.0.1', res));
const base = 'http://127.0.0.1:' + server.address().port;

const real = name => REAL && existsSync(join(REAL, name)) ? readFileSync(join(REAL, name), 'utf8') : null;
const jobs = [];
const lhCourses = readdirSync(join(ROOT, 'app')).filter(d => existsSync(join(ROOT, 'app', d, 'course.js')) && existsSync(join(ROOT, 'app', d, 'index.html')) && /course\/player\.js/.test(readFileSync(join(ROOT, 'app', d, 'index.html'), 'utf8')));
for (const c of lhCourses) {
  // The player only draws modules whose ids are in the course plan, so the made-up module takes the plan's first id.
  const first = (readFileSync(join(ROOT, 'app', c, 'course.js'), 'utf8').match(/id\s*:\s*["'](\w+)["']\s*,\s*stage/) || [])[1] || 'm01';
  const text = real(c + '.json') || (REAL ? null : JSON.stringify({ ...fx.lh, modules:{ [first]:{ ...fx.lh.modules[0], id:first } } }));
  if (!text) continue;
  const mods = Object.values(JSON.parse(text).modules);
  jobs.push({ name:c, path:'/app/' + c + '/', need:'.cp-lesson', init:{ COURSE_TEST:{ owner:true, content:'/__files/content.json' } }, content:text,
    pages:mods.flatMap(m => m.parts.map((p, i) => '#/' + m.id + '/' + (i + 1))) });
}
const acq = real('acq.json') ? JSON.parse(real('acq.json')) : REAL ? null : fx.acqRows;
if (acq) {
  const mods = acq.map(m => ({ id:'m' + m.number, number:m.number, title:'Module ' + m.number, short:'Module ' + m.number, open:true, openForLearners:true, checkpointOpen:true, items:m.items }));
  jobs.push({ name:'acq', path:'/course/', rpc:{ course_state:{ modules:mods, done:[], quizzes:{}, submissions:{}, isAdmin:false } },
    pages:mods.flatMap(m => m.items.filter(x => x.type === 'lesson').map(x => '#/m/' + m.id + '/l/' + x.id)) });
}
const psy = real('psy.json') ? JSON.parse(real('psy.json')) : REAL ? null : fx.psy;
if (psy) jobs.push({ name:'psy', path:'/app/psychology/', init:{ PSY_TEST:{ owner:true, content:'/__files/content.json' } }, content:JSON.stringify(psy),
  pages:psy.modules.flatMap(m => m.items.filter(x => x.type === 'section').map(x => '#/' + m.id + '/' + x.id)) });
for (let n = 1; n <= 10; n++) {
  const id = 'm' + String(n).padStart(2, '0'), text = real('hts-' + id + '.html') || (!REAL && n === 1 ? fx.hts : null);
  if (text) jobs.push({ name:'hts-' + id, path:'/app/hts/', init:{ HTS_TEST:{ owner:true, content:'/__files/content.json' } }, content:text, pages:['#/' + id] });
}

const only = (process.env.ONLY || '').split(',').filter(Boolean);
const browser = await chromium.launch(process.env.CHROME ? { executablePath:process.env.CHROME } : {});
const stub = readFileSync(join(ROOT, '.github/a11y-fixtures/stub.js'), 'utf8');
const found = new Map(); let lessons = 0; const broken = [];
const WIDTHS = [375, 1280];   // phone, and desktop where the lesson list is on screen
for (const job of jobs) for (const width of WIDTHS) {
  if (only.length && !only.includes(job.name)) continue;
  files = { 'content.json':job.content };
  const ctx = await browser.newContext({ viewport:{ width, height:800 }, reducedMotion:'reduce', serviceWorkers:'block' });
  await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); if (u.includes('supabase-js')) return r.fulfill({ body:stub, contentType:'text/javascript' }); return r.abort(); });
  await ctx.addInitScript(j => { window.__RPC = j.rpc || {}; Object.assign(window, j.init || {}); }, { rpc:job.rpc, init:job.init });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e.stack || e).split('\n').slice(0, 4).join(' | ')));
  await page.goto(base + job.path); await page.waitForTimeout(1500);
  for (const hash of job.pages) {
    await page.evaluate(h => { location.hash = h; }, hash);
    await page.waitForTimeout(job.name.startsWith('hts') ? 1200 : +(process.env.WAIT || 250));
    for (const fr of page.frames()) await fr.evaluate(src => { if (!window.axe) (0, eval)(src); }, AXE).catch(() => {});
    const res = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly:{ type:'tag', values:['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes:['violations'], iframes:true });
      const inner = [...document.querySelectorAll('iframe')].map(f => { try { return f.contentDocument.body.innerText.length; } catch (e) { return 0; } });
      return { text:document.body.innerText.length + inner.reduce((a, b) => a + b, 0), v:r.violations.map(v => ({ id:v.id, impact:v.impact, nodes:v.nodes.slice(0, 3).map(n => n.target.join(' ') + ' ' + n.html.slice(0, 110) + ' | ' + (n.any[0] ? n.any[0].message.slice(0, 140) : '')) })) };
    });
    if (width === WIDTHS[0]) lessons++;
    if (res.text < 200 || (job.need && !await page.$(job.need))) broken.push(job.name + hash + ': the lesson did not render');
    for (const v of res.v) {
      const f = found.get(v.id) || { impact:v.impact, pages:new Set(), courses:new Set(), sample:v.nodes };
      f.pages.add(job.name + hash); f.courses.add(job.name); found.set(v.id, f);
    }
  }
  if (errors.length) broken.push(job.name + ': script error: ' + errors[0]);
  await ctx.close();
}
await browser.close(); server.close();
const out = ['## Screen reader check of lessons', '', lessons + ' lesson pages checked at ' + WIDTHS.join(' and ') + ' px.'];
for (const [id, f] of found) out.push('', '- **' + id + '** (' + f.impact + ') on ' + f.pages.size + ' pages: ' + [...f.courses].join(', '), ...f.sample.map(s => '  - `' + s.replace(/\s+/g, ' ').replace(/`/g, "'") + '`'), '  - first page: ' + [...f.pages][0]);
broken.forEach(b => out.push('- ' + b));
if (!found.size && !broken.length) out.push('', 'No problems found.');
console.log(out.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
process.exit(broken.length || [...found.values()].length ? 1 : 0);
