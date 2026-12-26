// Atlas brain view (Dec 24 2026). A 3D map of everything Atlas keeps: his rules and memories, skills, agents and the
// knowledge library, drawn as glowing dots in the folds of a brain, coloured by area. Built from the "Brain View
// Preview" page Kyle picked on Dec 23. Opened from Atlas (Memory page button or Ctrl K) by assistant-brain.js, which
// loads three.js from app/vendor/three/ and this file only when he opens it, and passes the rows it read.
// It only reads: nothing here saves, edits or forgets a record. "Open in Memory" and "Ask Atlas" hand back to Atlas.
//   AtlasBrain.open({ data:{ memories, skills, agents, sources, refs }, tr, sub, snippet(item), act(kind, item), onClose })
// Areas come from what Atlas stores: skill groups, agent jobs and source tags. Bigger dot = used, run or read more.
(function () {
  'use strict';
  const AB = window.AtlasBrain = window.AtlasBrain || {};
  const AREAS = [
    ['you', 'You', 'Rules and notes about you', '#3dff8f'],
    ['sales', 'Sales', 'Calls, scripts and coaching', '#4fb4ff'],
    ['marketing', 'Marketing', 'Posts, copy and writing', '#ff4fa0'],
    ['deals', 'Real estate', 'Land deals and due diligence', '#b06bff'],
    ['courses', 'Courses', 'Teaching and learning', '#3fe0e0'],
    ['work', 'Work', 'TerraCore and job hunting', '#ffd83d'],
    ['life', 'Life', 'Money, health, home and travel', '#ff6a4a'],
    ['world', 'World', 'Reference library and research', '#b8f03a']];
  const AI = {}; AREAS.forEach((a, i) => { AI[a[0]] = i; });
  const GRP = { 'Coaching EN/AR':'sales', 'Sales':'sales', 'Marketing':'marketing', 'Writing':'marketing', 'Real estate':'deals', 'Teaching':'courses', 'Learning':'courses',
    'TerraCore work':'work', 'Upwork and jobs':'work', 'Money and planning':'life', 'Health and life':'life', 'Home and travel':'life', 'World and news':'world', 'Research and code':'world', 'Tech':'world' };
  const AGENT = { 'sales-coach':'sales', 'marketing':'marketing', 'deal-hunter':'deals', 'course-builder':'courses', 'a2a-students':'courses', 'terracore-ops':'work', 'upwork-jobs':'work', 'inbox-triage':'work', 'money':'life', 'research':'world' };
  const REFNAME = { 'wiki-en':'English Wikipedia', 'wiki-ar':'Arabic Wikipedia', 'medlineplus':'MedlinePlus health pages', 'wikivoyage':'Wikivoyage travel guides', 'law-wiki':'Law articles from Wikipedia',
    'wikibooks':'Wikibooks textbooks', 'learned':'Wikipedia pages Atlas looked up', 'openstax':'OpenStax textbooks', 'census':'US Census housing figures' };
  const KINDLAB = { rule:'Rule', fact:'Fact', preference:'Preference', person:'Person' };
  const tagsOf = r => (Array.isArray(r.tags) ? r.tags : String(r.tags || '').split(',')).map(s => String(s).trim().toLowerCase()).filter(Boolean);
  function sourceArea(tags){
    const h = t => tags.includes(t);
    if (h('chat') || h('recap') || h('decisions')) return 'you';
    if (h('course') || h('textbook')) return 'courses';
    if (h('sales') || h('scripts') || h('calls') || h('cold-calling') || h('transcript')) return 'sales';
    if (h('marketing')) return 'marketing';
    if (h('real-estate') || h('deals') || h('leads') || h('acquisitions') || h('housing') || (h('law') && h('guide'))) return 'deals';
    if (h('health') || h('travel')) return 'life';
    return 'world';
  }
  const ms = d => { const t = d ? Date.parse(d) : NaN; return isNaN(t) ? 0 : t; };
  // every record becomes one item: { type, area, title, text, uses, saved, last, row }
  AB.items = function (data) {
    const out = [];
    (data.memories || []).forEach(r => out.push({ type:'memory', area:'you', id:r.id, title:String(r.text || ''), text:String(r.text || ''), tags:Array.isArray(r.tags) ? r.tags : [], tag:KINDLAB[r.kind] || 'Memory', uses:+r.uses || 0, saved:ms(r.created_at), last:ms(r.last_used), row:r }));
    (data.skills || []).forEach(r => out.push({ type:'skill', area:GRP[r.grp] || 'world', id:r.id, title:String(r.name || ''), text:String(r.when_to_use || ''), tag:'Skill', group:r.grp || '', uses:+r.uses || 0, saved:ms(r.created_at), last:ms(r.last_used), row:r }));
    (data.agents || []).forEach(r => out.push({ type:'agent', area:AGENT[r.slug] || 'you', id:r.id || r.slug, title:String(r.name || r.slug || ''), text:String(r.job || ''), tag:'Agent', uses:+r.runs || 0, saved:ms(r.created_at), last:ms(r.last_run), row:r }));
    (data.sources || []).forEach(r => { const tg = tagsOf(r); out.push({ type:'source', area:sourceArea(tg), id:r.id, title:String(r.title || ''), text:'', tags:tg, tag:r.kind === 'course' ? 'Course' : r.kind === 'reference' ? 'Reference page' : tg.includes('chat') ? 'Chat recap' : 'Your notes',
      uses:Math.round(Math.log2((+r.parts || 0) + 1)), parts:+r.parts || 0, saved:ms(r.created_at), last:0, row:r }); });
    // preview only: the reference library as groups, one dot per page, named in the portal
    (data.refs || []).forEach(g => { const tg = tagsOf(g); const key = tg.find(t => REFNAME[t]) || ''; for (let i = 0; i < g.n; i++) out.push({ type:'refpage', area:sourceArea(tg), id:'ref-' + key + '-' + i, title:REFNAME[key] || 'Reference library', text:'', tags:tg, tag:'Reference page', uses:1, group:g, saved:0, last:0 }); });
    return out;
  };

  AB.open = function (opt) {
    if (AB.live) AB.live.close();
    const THREE = window.THREE; if (!THREE) throw new Error('three.js is missing');
    const tr = opt.tr || (s => s), host = opt.mountIn || document.body;
    // ideas 102 to 105 (Dec 24 2026): the same view can show another brain (a course, clients, the team) with its own eight areas
    const BR = opt.brain || null, AREAS0 = AREAS.map(a => a.slice());
    if (BR) (BR.areas || []).forEach((a, i) => { if (AREAS[i]) { AREAS[i][1] = a[0]; AREAS[i][2] = a[1] || ''; } });
    const items = BR ? (BR.items || []).map(x => Object.assign({ type:'note', uses:0, saved:0, last:0, row:{} }, x)) : AB.items(opt.data || {}), now = Date.now(), WEEK = 7 * 864e5;
    items.forEach(it => { if (it.type === 'refpage') it.title = tr(it.title); });
    const root = document.createElement('div'); root.id = 'abRoot'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', tr('Brain view'));
    root.innerHTML = '<style>' + CSS + '</style><div id="ab-stage"><canvas id="ab-gl"></canvas><canvas id="ab-ov" aria-label="' + esc(tr('3D map of what Atlas keeps')) + '"></canvas>' +
      '<div id="ab-head">' + (opt.onClose ? '<button type="button" id="ab-back" aria-label="' + esc(tr('Back to Atlas')) + '">‹</button>' : '') + '<h1>' + esc(BR ? BR.name : tr('Brain view')) + '<small id="ab-sub"></small></h1></div>' +
      '<div id="ab-top" class="ab-glass"><button type="button" id="ab-fly">' + esc(tr('Fly in')) + '</button><button type="button" id="ab-grow">' + esc(tr('Grow')) + '</button><button type="button" id="ab-recent">' + esc(tr('Recent')) + '</button>' +
      '<button type="button" id="ab-stats">' + esc(tr('Stats')) + '</button><button type="button" id="ab-video">' + esc(tr('Video')) + '</button><button type="button" id="ab-tidy">' + esc(tr('Tidy')) + '</button><button type="button" id="ab-proj">' + esc(tr('Projects')) + '</button><button type="button" id="ab-time">' + esc(tr('Time')) + '</button><button type="button" id="ab-set">' + esc(tr('Settings')) + '</button>' + (opt.brains ? '<button type="button" id="ab-brains">' + esc(tr('Brains')) + '</button>' : '') + (BR && BR.compare ? '<button type="button" id="ab-cmp">' + esc(tr('Compare')) + '</button>' : '') + '<button type="button" id="ab-reset">' + esc(tr('Reset')) + '</button></div>' +
      '<div id="ab-list" class="ab-glass"></div><div id="ab-dock"><div id="ab-tabs" class="ab-glass"></div><form id="ab-chat" class="ab-glass"><input id="ab-q" placeholder="' + esc(tr('Search everything Atlas keeps')) + '" autocomplete="off" aria-label="' + esc(tr('Search everything Atlas keeps')) + '"><button type="button" id="ab-mic" aria-label="' + esc(tr('Search by voice')) + '" hidden>🎙</button><button aria-label="' + esc(tr('Search')) + '">→</button>' + (opt.ask ? '<button type="button" id="ab-askat" aria-label="' + esc(tr('Ask Atlas')) + '">' + esc(tr('Ask')) + '</button>' : '') + '</form><div id="ab-slider" class="ab-glass" hidden><input type="range" id="ab-range" min="0" max="1000" value="1000" aria-label="' + esc(tr('Show the brain as it was on')) + '"><span id="ab-rlab"></span></div></div>' +
      '<div id="ab-panel" class="ab-glass" hidden></div><div id="ab-card" class="ab-glass" hidden></div><div id="ab-mem" class="ab-glass" hidden></div></div>';
    host.appendChild(root);
    const $ = i => root.querySelector('#ab-' + i);
    const stage = $('stage');
    const offs = [];   // listeners to remove on close
    const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
    $('sub').textContent = opt.sub || '';

    // ---------- shapes ----------
    const NA = AREAS.length;
    let seed = 29; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, G = () => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.2832 * R());
    const nz = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, rnd = () => nz([G(), G(), G()]);
    const dst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    // where each area lives (x side, y up, z front); World takes the back and the cerebellum
    const SEA = [[.05, .5, .86], [-.78, .05, .6], [.78, .1, .6], [.8, .35, -.45], [-.15, .98, -.05], [-.82, .3, -.45], [.35, -.78, .35], [0, -.15, -1]].map(nz), BIAS = [0, 0, 0, 0, 0, 0, 0, -.14];
    const gyr = (n, f, w) => { const a = n[0] * f + w * Math.sin(n[1] * 4.1 + n[2] * 2.3), b = n[1] * f + w * Math.sin(n[2] * 3.7 + n[0] * 2.9 + 1), c = n[2] * f + w * Math.sin(n[0] * 4.3 + n[1] * 2.1 + 2);
      return Math.sin(a) * Math.cos(b) + Math.sin(b) * Math.cos(c) + Math.sin(c) * Math.cos(a); };
    function onLine(f, w, lv){ let n = rnd(); for (let i = 0; i < 7; i++) { const e = .002, v = gyr(n, f, w) - lv, g = [0, 1, 2].map(j => { const m = n.slice(); m[j] += e; return (gyr(m, f, w) - lv - v) / e; }), d = g[0] * n[0] + g[1] * n[1] + g[2] * n[2];
      const t = g.map((q, j) => q - d * n[j]), l = t[0] ** 2 + t[1] ** 2 + t[2] ** 2 + .4; n = nz(n.map((q, j) => q - t[j] * Math.max(-.12, Math.min(.12, v / l)))); } return n; }
    const bump = (n, c, s) => Math.exp(-((n[0] - c[0]) ** 2 + (n[1] - c[1]) ** 2 + (n[2] - c[2]) ** 2) / s);
    function cortex(n, lift){
      const ax = [Math.abs(n[0]), n[1], n[2]];
      const r = 1 + lift + .13 * bump(ax, [.75, -.5, .35], .16) - .13 * bump(ax, [.7, -.12, .65], .03) - .1 * bump(ax, [0, 1, 0], .02) + .05 * bump(ax, [.2, .1, 1], .3);
      let x = n[0] * .8 * r; const y = n[1] * (n[1] < 0 ? .66 : .84) * r, z = n[2] * 1.04 * r;
      x += (x < 0 ? -1 : 1) * .075; return [x, y + .1, z]; }
    // cerebellum: two flattened lobes tucked under the back of the brain, joined by a narrow middle ridge, covered in
    // fine curved folds that run side to side (seen from behind they read as thin stacked arcs, not rings)
    function cerebellumPt(){
      // folds are rings around an axis that points forward and up to where the stem joins, so the pole stays hidden
      const vermis = R() < .1, sd = R() < .5 ? -1 : 1, ax = nz([vermis ? 0 : sd * .22, .5, .84]), n = rnd();
      const d = n[0] * ax[0] + n[1] * ax[1] + n[2] * ax[2], pp = nz([n[0] - d * ax[0], n[1] - d * ax[1], n[2] - d * ax[2]]);
      const step = Math.PI / 34, psi = Math.acos(Math.max(-1, Math.min(1, d))), pq = Math.round(psi / step) * step + G() * .004;
      if (pq < .95) return null;                                   // front and top: hidden under the brain and behind the stem
      const m = [ax[0] * Math.cos(pq) + pp[0] * Math.sin(pq), ax[1] * Math.cos(pq) + pp[1] * Math.sin(pq), ax[2] * Math.cos(pq) + pp[2] * Math.sin(pq)];
      if (m[1] > .55) return null;
      const lob = 1 + .03 * Math.sin(pq * 9 + sd);                  // gentle lobules
      if (vermis) return [m[0] * .075, -.44 + m[1] * .16 * lob, -.6 + m[2] * .3 * lob];
      let ex = m[0] * .27; if (m[0] * sd < 0) ex *= .7;            // inner sides lean in toward the middle groove
      return [sd * .255 + ex, -.45 + m[1] * .165 * lob, -.57 + m[2] * .31 * lob]; }
    // brain stem: pons bulge at the top, tapering into the medulla, with lengthwise fibres
    function stemPt(){
      const t = R(), a0 = R() * 6.2832, lines = 18, a = Math.round(a0 / (6.2832 / lines)) * (6.2832 / lines) + G() * .02;
      const pons = Math.exp(-(((t - .22) / .16) ** 2)), r = .07 + .055 * pons;
      const cy = -.26 - t * .72, cz = -.17 - t * .16 + .04 * pons;
      return [r * Math.cos(a) * 1.15, cy, cz + r * Math.sin(a) * (Math.sin(a) > 0 ? 1.25 : .9)]; }
    function brainPt(){
      const u = R();
      if (u < .13) { const q = cerebellumPt(); if (!q) return brainPt(); q.part = 'cb'; return q; }
      if (u < .155) { const q = stemPt(); q.part = 'stem'; return q; }
      if (u < .23) { const k = .3 + R() * .65, q = cortex(rnd(), 0).map(v => v * k); q[0] += (q[0] < 0 ? -1 : 1) * .075 * (1 - k); q.part = 'deep'; return q; }
      const faint = R() < .2, n = onLine(8.2, 1.5, faint ? (R() < .5 ? -.75 : .75) : 0);
      if (R() > .35 + .65 * Math.max(0, .5 + .7 * gyr(n, 2.6, .8))) return brainPt();
      return cortex(n, faint ? .02 : -.015 + G() * .006); }
    function planetPt(ring){
      if (ring) { const t = R() * 6.2832, r = [1.2, 1.26, 1.31, 1.42, 1.47, 1.55][R() * 6 | 0] + G() * .008, y = r * Math.sin(t) * .32; return [r * Math.cos(t), y + r * Math.cos(t) * .12, r * Math.sin(t) * .95]; }
      let n; if (R() < .7) n = onLine(3.1, 1.7, .1); else { n = rnd(); const y = Math.round(n[1] * 7) / 7, q = Math.sqrt(1 - y * y), l = Math.hypot(n[0], n[2]); n = [n[0] / l * q, y, n[2] / l * q]; }
      return n.map(q => q * .85); }
    const LIMB = [[0, .74, 0, .6, .075, .09], [0, .58, 0, .2, .27, .2], [0, .2, 0, -.12, .2, .22], [-.29, .54, -.43, .12, .075, .058], [.29, .54, .43, .12, .075, .058], [-.43, .12, -.53, -.28, .055, .036], [.43, .12, .53, -.28, .055, .036], [-.125, -.12, -.16, -.62, .115, .075], [.125, -.12, .16, -.62, .115, .075], [-.16, -.62, -.18, -1.12, .075, .042], [.16, -.62, .18, -1.12, .075, .042]], LW = [.03, .27, .41, .48, .55, .61, .67, .78, .89, .945, 1];
    function bodyPt(){
      if (R() < .13) { const n = rnd(), y = Math.round(n[1] * 9) / 9, q = Math.sqrt(1 - y * y), a = R() * 6.2832; return [q * Math.cos(a) * .135, .95 + y * .18, q * Math.sin(a) * .155]; }
      const w = R(), L = LIMB[LW.findIndex(q => w <= q)], len = Math.hypot(L[2] - L[0], L[3] - L[1]), st = Math.round(len / .035); let u = R(); if (R() < .75) u = Math.round(u * st) / st;
      const a = R() * 6.2832, r = L[4] + (L[5] - L[4]) * u, torso = L[0] === 0 && L[4] > .1; return [L[0] + (L[2] - L[0]) * u + r * Math.cos(a), L[1] + (L[3] - L[1]) * u, r * Math.sin(a) * (torso ? .55 : 1)]; }
    const BH = [[0, .95, .16], [-.29, .54, .05], [.29, .54, .05], [0, .5, .15], [0, .2, .12], [-.43, .12, .05], [.43, .12, .05], [0, -.4, .1]];

    // ---------- particles: one per record, plus fine dust that draws the folds ----------
    const phone = Math.min(innerWidth, innerHeight) < 520 || (navigator.hardwareConcurrency || 8) <= 4;
    const opt2 = { Trails:!phone, 'Auto spin':true, 'Names up close':true, 'Area labels':true, 'Light mode':phone, 'Read the tour aloud':false, 'Headset view':false };
    let POSTER = 0;
    // ideas 85, 86 (Dec 24 2026): turn the brain by tilting the phone, and all the buttons in reach of one thumb
    if (phone) { opt2['Tilt to turn'] = false; opt2['One hand'] = false; }
    opt2.Sound = false; opt2['Wall display'] = false; if (!phone && opt.split) opt2['Next to the chat'] = false;   // idea 79: brain on the right, Atlas's chat on the left   // ideas 107, 108 (Dec 24 2026): soft tones, off until he turns them on, and a wall display mode
    const P = [], DUST = phone ? 7000 : 14000;
    const byTime = items.slice().sort((a, b) => a.saved - b.saved);   // Grow plays them in the order they were saved
    byTime.forEach((it, i) => { it.born = .03 + .95 * (byTime.length > 1 ? i / (byTime.length - 1) : 0) * (it.saved ? 1 : .2 + .8 * ((i * 7919) % 97) / 97); });
    AREAS.forEach((a, k) => P.push({ k, mem:1, hub:true, t:tr(a[1]), use:20, born:0, la:0 }));
    // idea 50 (Dec 24 2026): a memory he moved to another area stays there (kept in this browser)
    const MOVED = (() => { try { return JSON.parse(localStorage.getItem('ab-moved') || '{}'); } catch (_) { return {}; } })();
    items.forEach(it => { if (MOVED[it.id] && AI[MOVED[it.id]] != null) it.area = MOVED[it.id]; });
    items.forEach(it => { it.k = AI[it.area]; it.recent = (it.last && now - it.last < WEEK) || (it.saved && now - it.saved < 3 * 864e5 && it.type !== 'refpage');
      P.push({ k:it.k, mem:1, it, t:it.title, use:it.uses, born:it.born, la:0 }); });
    const NM = P.length, NT = NM + DUST;
    for (let i = NM; i < NT; i++) P.push({ k:-1, born:R(), la:0 });
    const owner = q => { let k = 0, d = 9; const n = [q[0] / .8, (q[1] - .05) / .8, q[2] / 1.04]; SEA.forEach((s, i) => { const e = dst(n, s) + BIAS[i]; if (e < d) { d = e; k = i; } }); return k; };
    const pool = AREAS.map(() => []);
    for (let i = NM; i < NT; i++) { const p = P[i]; p.brain = brainPt(); p.part = p.brain.part; p.c = owner(p.brain); if (!p.part) pool[p.c].push(p.brain); }
    const clump = pool.map(l => [...Array(7)].map(() => l[R() * l.length | 0] || [0, 0, 0]));
    for (let i = 0; i < NM; i++) { const p = P[i]; p.c = p.k;
      if (p.hub) { p.brain = cortex(SEA[p.k], 0); continue; }
      const l = pool[p.k]; if (!l.length) { p.brain = cortex(SEA[p.k], 0); continue; }
      const c = clump[p.k][p.it.type === 'agent' ? 0 : R() * 7 | 0]; let b = l[R() * l.length | 0], n = R() < .6 || p.it.type === 'agent' ? 14 : 1; while (--n > 0) { const q = l[R() * l.length | 0]; if (dst(q, c) < dst(b, c)) b = q; }
      p.brain = b.map(q => q + G() * .008); }
    const hubsP = P.filter(p => p.hub);
    P.forEach(p => { const k = p.c; p.s = R();
      p.planet = p.hub ? SEA[k].map(q => q * .88) : planetPt(R() < .24);
      const a = R(), core = !p.hub && R() < .2, rad = p.hub ? .45 + k * .11 : core ? Math.abs(G()) * .13 : .12 + a * 1.3, t = (p.hub ? k % 3 : R() * 3 | 0) * 2.0944 + Math.log(rad + .12) * 2.7 + (p.hub ? 0 : G() * (core ? 3 : .17));
      p.galaxy = [rad * Math.cos(t), G() * (core ? .07 : .022) * (p.hub ? 0 : 1), rad * Math.sin(t)];
      p.lens = !p.hub && R() < .2; p.hr = p.hub ? .62 + k * .09 : p.lens ? .44 + Math.abs(G()) * .022 : .5 + R() ** 1.7 * .95; p.ht = p.hub ? k * 2.4 : R() * 6.2832; p.hy = p.hub ? 0 : G() * .01;
      p.hole = [0, 0, 0]; p.body = p.hub ? BH[k] : bodyPt(); p.p = p.brain.slice(); });
    const nearHub = (s, q, p) => { let k = 0, d = 9; hubsP.forEach((h, i) => { const e = s === 'hole' ? Math.abs(h.hr - p.hr) : dst(h[s], q); if (e < d) { d = e; k = i; } }); return k; };
    P.forEach(p => { p.cs = {}; for (const s of ['planet', 'body', 'galaxy', 'hole']) p.cs[s] = p.c; });
    for (const s of ['planet', 'body', 'galaxy']) { const bins = AREAS.map(() => []); P.forEach(p => { if (!p.hub) bins[nearHub(s, p[s], p)].push(p[s]); });
      for (let i = NM; i < NT; i++) P[i].cs[s] = nearHub(s, P[i][s], P[i]);
      for (let i = 0; i < NM; i++) { const p = P[i]; if (!p.hub && bins[p.k].length && R() < .85) p[s] = bins[p.k][R() * bins[p.k].length | 0].map(q => q + G() * .004); } }
    P.forEach(p => { if (!p.mem) p.cs.hole = nearHub('hole', 0, p); });

    // ---------- WebGL ----------
    const ov = $('ov'), x = ov.getContext('2d');
    let W, H, tall, DPR, Q = opt2['Light mode'] ? .7 : 1;
    const rdr = new THREE.WebGLRenderer({ canvas:$('gl'), antialias:false, powerPreference:'high-performance' }); rdr.autoClear = false; rdr.setClearColor(0, 1);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .02, 40);
    const U = { px:{ value:1 }, focus:{ value:3.5 }, ap:{ value:0 }, T:{ value:0 }, wO:{ value:new THREE.Vector3(9, 9, 9) }, wR:{ value:9 }, far:{ value:3.6 } };
    const VS = 'attribute float size,alpha,sd,kind;attribute vec3 tint;uniform float px,focus,ap,T,wR,far;uniform vec3 wO;varying vec3 vC;varying float vA,vB;' +
      'void main(){vec3 q=position;q+=.006*vec3(sin(T*.7+sd*40.),cos(T*.6+sd*57.),sin(T*.5+sd*31.));' +
      'vec4 m=modelViewMatrix*vec4(q,1.);float d=max(-m.z,.02);gl_Position=projectionMatrix*m;' +
      'float wave=exp(-pow((distance(position,wO)-wR)*11.,2.))*exp(-wR*1.6);' +
      'float s=size*(1.+wave*1.1)*px*3.5/d;s=min(s,mix(5.,20.,kind)*px);' +
      'float coc=min(abs(d-focus)/d*ap*(kind>.5?1.:.4),kind>.5?17.:4.)*px;' +
      'float tot=s+coc;gl_PointSize=tot*2.4;vB=coc/tot;' +
      'float tw=.78+.22*sin(T*(1.+sd*2.5)+sd*90.);' +
      'vC=mix(tint,vec3(1.),clamp(wave*1.2,0.,.8));' +
      'vA=alpha*tw*(1.+wave*3.)*pow(s/tot,1.25)*smoothstep(.04,.3,d)*mix(1.,.3,smoothstep(far-.5,far+1.,d))*min(1.,s/px*.95+.15);}';
    const FS = 'varying vec3 vC;varying float vA,vB;void main(){float r=length(gl_PointCoord-.5)*2.4;' +
      'float core=exp(-r*r*5.),disc=smoothstep(1.,.82,r)*(.3+.3*smoothstep(.3,.95,r));' +
      'float a=mix(core*1.25,disc,smoothstep(.25,.75,vB));gl_FragColor=vec4(mix(vC,vec3(1.),core*.22*(1.-vB))*a*vA,1.);}';
    const HV = 'attribute float size,alpha;attribute vec3 tint;uniform float px;varying vec3 vC;varying float vA;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float d=max(-m.z,.02);gl_Position=projectionMatrix*m;gl_PointSize=min(size*px*3.5/d,1000.);vC=tint;vA=alpha*smoothstep(.3,2.2,d);}';
    const HF = 'varying vec3 vC;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float g=max(0.,exp(-r*r*3.6)-.027);gl_FragColor=vec4(vC*g*vA,1.);}';
    const owned = [];
    function cloud(n, vs, fs){ const g = new THREE.BufferGeometry(); for (const [k, m] of [['position', 3], ['tint', 3], ['size', 1], ['alpha', 1], ['sd', 1], ['kind', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * m), m));
      const mat = new THREE.ShaderMaterial({ uniforms:U, vertexShader:vs, fragmentShader:fs, transparent:true, depthTest:false, depthWrite:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor });
      const o = new THREE.Points(g, mat); o.frustumCulled = false; scene.add(o); owned.push(g, mat); return g.attributes; }
    const NH = NA + 3, haze = cloud(NH, HV, HF), STAR = 500, dots = cloud(NT + STAR, VS, FS);
    const col = AREAS.map(a => new THREE.Color(a[3])), soft = col.map(c => c.clone().lerp(new THREE.Color('#ffffff'), .1)), dimc = col.map(c => c.clone().lerp(new THREE.Color('#7d8796'), .35)), WHITE = new THREE.Color('#e8f0ff'), cbc = soft.map(c => c.clone().lerp(new THREE.Color('#d7dee9'), .38));
    P.forEach((p, i) => { dots.sd.array[i] = p.s; dots.kind.array[i] = p.mem ? 1 : 0; });
    for (let i = NT; i < NT + STAR; i++) { const n = rnd(), r = 4 + R() * 7; dots.position.array.set(n.map(q => q * r), i * 3); dots.tint.array.set([.75, .82, 1], i * 3); dots.size.array[i] = 1.2 + R() * 1.5; dots.alpha.array[i] = .25 + R() * .35; dots.sd.array[i] = R(); }
    // faint threads between neighbours in the same area, seen from inside
    const TH = []; for (let k = 0; k < NA; k++) { const m = P.filter(p => p.mem && !p.hub && p.k === k); for (let i = 0; i < Math.min(60, m.length); i++) { const a = m[R() * m.length | 0]; let b = null, bd = 9; for (let j = 0; j < 12; j++) { const q = m[R() * m.length | 0], d = dst(a.brain, q.brain); if (q !== a && d < bd) { bd = d; b = q; } } if (b) TH.push([a, b]); } }
    // idea 25 (Dec 24 2026): threads between memories that answers used together
    const byId = new Map(P.slice(NA, NM).map(q => [q.it.id, q])), PAIR = new Map();
    ((opt.data && opt.data.pairs) || []).forEach(([a2, b2, n2]) => { const A = byId.get(a2), B = byId.get(b2); if (A && B && A !== B) { TH.push([A, B]); (PAIR.get(A) || PAIR.set(A, []).get(A)).push([B, n2]); (PAIR.get(B) || PAIR.set(B, []).get(B)).push([A, n2]); } });
    const tg = new THREE.BufferGeometry(), tp = new THREE.BufferAttribute(new Float32Array(Math.max(1, TH.length) * 6), 3), tc = new Float32Array(Math.max(1, TH.length) * 6); TH.forEach(([a], i) => { const c = soft[a.k]; tc.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6); });
    tg.setAttribute('position', tp); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
    const tm = new THREE.LineBasicMaterial({ vertexColors:true, transparent:true, opacity:.1, depthTest:false, blending:THREE.AdditiveBlending }), threads = new THREE.LineSegments(tg, tm); threads.frustumCulled = false; scene.add(threads); owned.push(tg, tm);
    // post: trails, two-level bloom, lens
    const HALF = !!rdr.getContext().getExtension('EXT_color_buffer_float'), rt = () => { const r = new THREE.WebGLRenderTarget(4, 4, { type:HALF ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, depthBuffer:false }); owned.push(r); return r; };
    const rS = rt(); let rA = rt(), rB = rt(); const b1 = rt(), b1t = rt(), b2 = rt(), b2t = rt();
    const fs = new THREE.Scene(), fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qg = new THREE.PlaneGeometry(2, 2), quad = new THREE.Mesh(qg); quad.frustumCulled = false; fs.add(quad); owned.push(qg);
    const pass = (u, f) => { const m = new THREE.ShaderMaterial({ uniforms:u, depthTest:false, depthWrite:false, vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader:'varying vec2 v;' + f }); owned.push(m); return m; };
    const tx = () => ({ value:null });
    const mTrail = pass({ a:tx(), b:tx(), k:{ value:0 } }, 'uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=vec4(max(texture2D(a,v).rgb,texture2D(b,v).rgb*k-.002),1.);}');
    const mBlur = pass({ a:tx(), o:{ value:new THREE.Vector2() } }, 'uniform sampler2D a;uniform vec2 o;void main(){vec3 c=texture2D(a,v).rgb*.2;c+=(texture2D(a,v+o).rgb+texture2D(a,v-o).rgb)*.17;c+=(texture2D(a,v+o*2.).rgb+texture2D(a,v-o*2.).rgb)*.12;c+=(texture2D(a,v+o*3.1).rgb+texture2D(a,v-o*3.1).rgb)*.07;c+=(texture2D(a,v+o*4.3).rgb+texture2D(a,v-o*4.3).rgb)*.04;gl_FragColor=vec4(c,1.);}');
    const mOut = pass({ a:tx(), b:tx(), c:tx(), T:U.T }, 'uniform sampler2D a,b,c;uniform float T;void main(){vec2 q=v-.5;float r=dot(q,q);vec2 o=q*r*.006;vec3 s=vec3(texture2D(a,v+o).r,texture2D(a,v).g,texture2D(a,v-o).b);s+=texture2D(b,v).rgb*.3+texture2D(c,v).rgb*.36;s=1.-exp(-s*1.3);float g=dot(s,vec3(.299,.587,.114));s=clamp(mix(vec3(g),s,1.25),0.,1.);s*=1.-r*.55;float n=fract(sin(dot(gl_FragCoord.xy+fract(T)*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(s+(n-.5)/110.,1.);}');
    function run(m, to){ quad.material = m; rdr.setRenderTarget(to); rdr.render(fs, fc); }
    function blur(src, tmp, out){ const u = mBlur.uniforms; u.a.value = src.texture; u.o.value.set(1.4 / tmp.width, 0); run(mBlur, tmp); u.a.value = tmp.texture; u.o.value.set(0, 1.4 / tmp.height); run(mBlur, out); }

    // ---------- state ----------
    const AMBER = new THREE.Color('#ffb547'); let upTo = 0;
    let shape = 'brain', morph = 9, only = -1, hits = null, sel = null, grow = 1, dirty = true, idle = -9e9, tour = null, pop = null, popT = 1.2, T = 0, raf = 0, dead = false;
    const C = { yaw:1.25, pitch:.1, d:3.6, l:[0, 0, 0] }, V = { yaw:0, pitch:0, d:0, l:[0, 0, 0] }, Z = { yaw:1.25, pitch:.1, d:3.6, l:[0, 0, 0] };
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    let rel = new Set();
    function style(){
      rel = new Set(sel && !sel.hub ? kin(sel) : []);
      const light = opt2['Light mode'];
      P.forEach((p, i) => { const kc = p.cs[shape] ?? p.c; let c = soft[kc], s, a; const lit = hits && hits.has(p), dim = (only >= 0 && kc !== only) || (hits && !lit);
        if (p.hub) { s = 5; a = .9; c = col[p.c]; }
        else if (p.mem) { const it = p.it, ty = it.type;
          s = ty === 'agent' ? 3.6 + Math.sqrt(p.use) * .35 : ty === 'memory' ? 2.6 + Math.sqrt(p.use) * .7 : ty === 'skill' ? 1.5 + Math.sqrt(p.use) * .9 : ty === 'source' && it.row && it.row.kind !== 'reference' ? 1.3 + Math.log10(it.parts + 1) * .9 : .95;
          s += lit ? 4.5 : 0; a = ty === 'refpage' || (it.row && it.row.kind === 'reference') ? .62 : .95;
          if (ty === 'refpage' || (it.row && it.row.kind === 'reference')) c = dimc[kc];
          // idea 22: a dot used lately stays bright, then fades over about a week
          const heat = it.last ? Math.exp(-(now - it.last) / (3.5 * 864e5)) : 0;
          if (lit || it.recent || heat > .05 || ty === 'agent' || ty === 'memory') c = c.clone().lerp(WHITE, lit ? .6 : Math.max(ty === 'agent' || ty === 'memory' ? .2 : 0, it.recent ? .45 : 0, heat * .6)); if (heat > .3 && !lit) s += heat * 1.6;
          // idea 28: an agent that missed its run shows amber
          if (ty === 'agent' && it.row && it.row.enabled !== false && it.row.next_run && Date.parse(it.row.next_run) < now - 36e5) c = AMBER;
          if (lit) a = 1; if (p.gone || (upTo && (it.saved || 0) > upTo)) { a = .05; s = 1; } }
        else { s = .85 + p.s * .65; a = (.7 + p.s * .4) * (light && p.s > .45 ? 0 : 1); if (p.part === 'cb' || p.part === 'stem') { c = cbc[kc]; s *= .9; } }
        if (dim) a *= .1;
        if (sel && !sel.hub) { if (p === sel) { a = 1; s += 5; } else if (rel.has(p)) { a = 1; s += 2.5; } else a *= p.mem ? .2 : .3; } else if (sel && kc !== sel.c) a *= .18;
        if (p.born > grow) a = 0;
        dots.tint.array[i * 3] = c.r; dots.tint.array[i * 3 + 1] = c.g; dots.tint.array[i * 3 + 2] = c.b; dots.size.array[i] = s; dots.alpha.array[i] = a; });
      for (let i = 0; i < NH; i++) { const k = i < NA ? i : -1, c = k >= 0 ? col[k] : WHITE; haze.tint.array.set([c.r, c.g, c.b], i * 3); haze.size.array[i] = k >= 0 ? 330 : 380; haze.alpha.array[i] = (((only >= 0 && only !== k) || hits) ? .015 : k >= 0 ? .06 : .025) * grow * (light ? .6 : 1); }
      for (const a of [dots.tint, dots.size, dots.alpha, haze.tint, haze.size, haze.alpha]) a.needsUpdate = true; }
    let L = 238; const VO = [-119, 6];
    function fit(){ const ppu = tall ? Math.min((W - 20) / 2.3, (H - 330) / 1.9) : Math.min((W - L - (W > 1000 ? 190 : 90)) / 2.25, (H - 170) / 1.85); return H / 2 / (.384 * Math.max(90, ppu)); }
    const base = () => fit();
    function size(){ const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; tall = w < 700 || h > w * 1.25; W = w; H = h; L = tall || root.classList.contains('split') ? 0 : 238; stage.classList.toggle('tall', tall); stage.classList.toggle('reading', !$('mem').hidden);   /* Dec 24 2026: keeps wall and one hand classes */
      DPR = POSTER || Math.min(devicePixelRatio || 1, opt2['Light mode'] ? 1.5 : 2); ov.width = w * DPR; ov.height = h * DPR; buffers();
      cam.aspect = W / H; cam.setViewOffset(W, H, -L / 2, tall ? 30 : 6, W, H); cam.updateProjectionMatrix(); Z.d = C.d = base(); }
    function buffers(){ rdr.setPixelRatio(DPR * Q); rdr.setSize(W, H, false); const w = Math.round(W * DPR * Q), h = Math.round(H * DPR * Q); for (const r of [rS, rA, rB]) r.setSize(w, h); for (const r of [b1, b1t]) r.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); for (const r of [b2, b2t]) r.setSize(Math.max(1, w >> 4), Math.max(1, h >> 4)); }
    on(window, 'resize', size); size();

    // ---------- icons: outlined badge + inner mark, one per area ----------
    const poly = (cx, cy, r, n, o) => { x.beginPath(); for (let i = 0; i <= n; i++) { const a = o + i * 6.2832 / n; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } };
    function icon(k, cx, cy, r, c){
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r * 2.6); g.addColorStop(0, c + '99'); g.addColorStop(.4, c + '44'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 2.6, 0, 6.2832); x.fill();
      const out = [() => poly(cx, cy, r, 6, .5236), () => poly(cx, cy, r * 1.05, 4, 0), () => poly(cx, cy + r * -.12, r * 1.12, 3, 1.5708), () => { x.beginPath(); x.moveTo(cx - r * .85, cy + r * .8); x.lineTo(cx - r * .85, cy - r * .1); x.arc(cx, cy - r * .1, r * .85, Math.PI, 0); x.lineTo(cx + r * .85, cy + r * .8); x.closePath(); }, () => { x.beginPath(); x.rect(cx - r * .8, cy - r * .8, r * 1.6, r * 1.6); }, () => poly(cx, cy, r * .95, 24, 0)][[0, 1, 2, 3, 4, 1, 5, 0][k]];
      out(); x.fillStyle = '#000a'; x.fill(); x.strokeStyle = c; x.lineWidth = 1.5; x.stroke(); x.strokeStyle = '#ffffffcc'; x.lineWidth = 1.1; const m = r * .42, Ln = (...q) => { x.beginPath(); for (let i = 0; i < q.length; i += 2) x[i ? 'lineTo' : 'moveTo'](cx + q[i] * m, cy + q[i + 1] * m); x.stroke(); };
      [() => { poly(cx, cy - m * .2, m * .45, 16, 0); x.stroke(); Ln(-.8, .9, -.5, .4, .5, .4, .8, .9); }, () => Ln(-.8, .3, -.3, -.6, .2, .4, .8, -.5), () => { Ln(-1, 0, 1, 0); Ln(0, -1, 0, 1); }, () => Ln(-.8, .8, 0, -.9, .8, .8),
        () => { Ln(-.9, -.5, .9, -.5); Ln(-.9, .1, .9, .1); Ln(-.9, .7, .3, .7); }, () => { poly(cx, cy, m * .8, 4, 0); x.stroke(); }, () => Ln(-.7, -.4, -.1, .4, .8, -.8), () => { poly(cx, cy, m * .7, 16, 0); x.stroke(); Ln(-1, 0, 1, 0); }][k](); }
    const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
    let hov = null;
    const tv = new THREE.Vector3();
    const proj = q => { tv.set(q[0], q[1], q[2]).project(cam); return { X:(tv.x + 1) / 2 * W, Y:(1 - tv.y) / 2 * H, z:tv.z < 1 && tv.z > -1 }; };
    const FACE = ['Inter,system-ui,sans-serif', ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'].join()], F = (b, s) => [b ? 600 : 500, s + 'px', FACE[b ? 1 : 0]].join(' ');
    function txt(t, X, Y){ x.strokeStyle = '#000c'; x.lineWidth = 3; x.strokeText(t, X, Y); x.fillText(t, X, Y); }
    const short = (t, n) => t.length > n ? t.slice(0, n - 1).trim() + '…' : t;
    const areaCount = AREAS.map((a, k) => items.filter(it => it.k === k).length);
    let botT = 0;
    function bot(dt){ botT += dt; const cx = L + (W - L) / 2 + Math.sin(botT * .8) * 40, cy = H * .68 + Math.sin(botT * 2.4) * 6, w2 = 34, h2 = 26;
      x.save(); x.globalAlpha = .92; x.shadowColor = '#7db7ff'; x.shadowBlur = 18; x.strokeStyle = '#9cc8ff'; x.lineWidth = 1.6; x.fillStyle = 'rgba(10,20,36,.75)';
      x.beginPath(); x.roundRect ? x.roundRect(cx - w2 / 2, cy - h2 / 2, w2, h2, 9) : x.rect(cx - w2 / 2, cy - h2 / 2, w2, h2); x.fill(); x.stroke(); x.shadowBlur = 0; x.fillStyle = '#eaf3ff';
      const blink = (botT % 3.2) < .12 ? 1.5 : 9; x.fillRect(cx - 8, cy - blink / 2, 4, blink); x.fillRect(cx + 4, cy - blink / 2, 4, blink); x.beginPath(); x.moveTo(cx, cy - h2 / 2); x.lineTo(cx, cy - h2 / 2 - 7); x.stroke(); x.restore(); }
    function overlay(dt){
      x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, W, H); x.lineJoin = 'round';
      if (tour && !still) bot(dt);   // idea 118 (Dec 24 2026): Atlas rides along on the fly-through
      const reading = !$('mem').hidden, left = L, right = reading && !tall ? W - 372 : W, bot = tall ? (reading ? H * .43 : H - 160) : H - (W < 1000 ? 122 : 74), cp = [cam.position.x, cam.position.y, cam.position.z], near = C.d < base() * .62, placed = [], ez = 1 - Math.exp(-dt * 9);
      const hub = hubsP.filter(p => p.born <= grow && !(BR && !areaCount[p.k]) && (only < 0 || p.k === only) && (!sel || p.k === sel.c)).map(p => ({ p, s:proj(p.p), d:dst(p.p, cp) })).filter(o => o.s.z && o.s.X > left + 6 && o.s.X < right - 6 && o.s.Y > 56 && o.s.Y < bot);
      hub.sort((a, b) => a.d - b.d); hub.forEach(o => placed.push([o.s.X - 9, o.s.Y - 9, 18, 18]));
      const c = proj(C.l), clash = b => placed.some(o => b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1]);
      if (opt2['Area labels']) for (const o of hub) { const { p, s } = o, a = AREAS[p.k], roomy = !tall && W > 900, sub2 = areaCount[p.k].toLocaleString() + ' · ' + tr(a[2]); x.font = F(1, tall ? 12 : 13.5); const nw = x.measureText(tr(a[1])).width; x.font = F(0, 11); const rw = roomy ? x.measureText(sub2).width : 0, w = Math.max(nw, rw) + 18; o.w = w; o.h = roomy ? 36 : 22; o.sub = sub2;
        const sx = s.X < c.X ? -1 : 1, sy = s.Y < c.Y ? -1 : 1, u = tall ? .62 : 1, opts = []; for (const l of [1, 1.7, 2.5, 3.4]) for (const [dx, dy] of [[sx, sy], [sx, -sy], [-sx, sy]]) opts.push([dx * (26 + 6 * l) * u, dy * 34 * l * u, dx]);
        if (p.lab) opts.unshift(p.lab); let hit = null;
        for (const q of opts) { const ex = s.X + q[0], ey = s.Y + q[1], b = [q[2] < 0 ? ex - w : ex, ey - o.h / 2, w, o.h + 2]; if (b[0] < left + 4 || b[0] + w > right - 5 || b[1] < (tall ? 106 : 66) || b[1] + b[3] > bot + 6 || clash(b)) continue; hit = q; placed.push(b); break; }
        p.lab = hit; p.lo = (p.lo || 0) + ((hit ? 1 : 0) - (p.lo || 0)) * ez; if (hit) { if (!p.o || p.lo < .1) p.o = hit.slice(); for (let i = 0; i < 2; i++) p.o[i] += (hit[i] - p.o[i]) * ez; p.o[2] = hit[2]; } }
      // names from close up
      if (opt2['Names up close']) { const want = new Set(), seen = new Set();
        if (near && !sel) { let n = 0; for (let i = 0; i < NM && n < (tall ? 11 : 26); i++) { const p = P[(i * 7) % NM]; if (p.hub || seen.has(p.t) || p.it.type === 'refpage' || p.born > grow || (only >= 0 && p.k !== only)) continue; const d = dst(p.p, cp); if (d < .22 || d > 1.5) continue; const s = proj(p.p); if (!s.z || s.X < left || s.X > W - 120 || s.Y < 70 || s.Y > bot - 4) continue; const t = short(p.t, 38), b = [s.X + 8, s.Y - 28, t.length * 6.4 + 16, 26]; if (clash(b) || b[0] + b[2] > W - 6) continue; placed.push(b); seen.add(p.t); want.add(p); n++; } }
        for (let i = 0; i < NM; i++) { const p = P[i], wn = want.has(p); if (!wn && p.la < .03) continue; p.la += ((wn ? 1 : 0) - p.la) * ez * .7; const s = proj(p.p); if (!s.z) continue; const t = short(p.t, 38); x.globalAlpha = p.la * .92; x.font = F(0, 11.5); const w = x.measureText(t).width; x.strokeStyle = AREAS[p.k][3] + 'aa'; x.lineWidth = .8; x.beginPath(); x.moveTo(s.X, s.Y); x.lineTo(s.X + 9, s.Y - 9); x.lineTo(s.X + 11 + w, s.Y - 9); x.stroke(); x.fillStyle = '#e9edf5'; txt(t, s.X + 11, s.Y - 13); } x.globalAlpha = 1; }
      for (const o of hub.reverse()) { const { p, s, d } = o, a = AREAS[p.k], k = Math.max(.75, Math.min(1.5, C.d / d)) * (tall ? .8 : 1), r = 8.5 * k; x.globalAlpha = hits && !hits.has(p) ? .35 : 1;
        if (p.o && p.lo > .03 && opt2['Area labels']) { x.save(); x.globalAlpha *= p.lo; const dx = p.o[2], ex = s.X + p.o[0], ey = s.Y + p.o[1], an = Math.atan2(p.o[1], p.o[0]);
          x.strokeStyle = a[3] + 'aa'; x.lineWidth = 1; x.beginPath(); x.moveTo(s.X + Math.cos(an) * r * 1.15, s.Y + Math.sin(an) * r * 1.15); x.lineTo(ex, ey); x.stroke();
          const bx = dx < 0 ? ex - o.w : ex, by = ey - o.h / 2; rr(bx, by, o.w, o.h, 7); x.fillStyle = 'rgba(9,11,17,.84)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.14)'; x.stroke();
          x.textAlign = 'left'; x.font = F(1, tall ? 12 : 13.5); x.fillStyle = '#fff'; x.fillText(tr(a[1]), bx + 9, by + 15.5); if (o.h > 30) { x.font = F(0, 11); x.fillStyle = '#9aa3b5'; x.fillText(o.sub, bx + 9, by + 29.5); } x.restore(); }
        icon(p.k, s.X, s.Y, r, a[3]); }
      x.globalAlpha = 1; x.textAlign = 'left';
      if (sel && !sel.hub) { const s = proj(sel.p); for (const m of kin(sel)) { const t = proj(m.p); x.strokeStyle = AREAS[sel.c][3] + '99'; x.lineWidth = 1; x.beginPath(); x.moveTo(s.X, s.Y); x.lineTo(t.X, t.Y); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(t.X, t.Y, 3.5, 0, 6.29); x.fill(); } const k = 1 + (performance.now() / 900 % 1); x.strokeStyle = '#fff'; x.globalAlpha = 2 - k; x.beginPath(); x.arc(s.X, s.Y, 9 * k * 1.4, 0, 6.29); x.stroke(); x.globalAlpha = 1; }
      // idea 34: pointing at an area shows its top 3 without a click
      if (hov && hov.hub && hov !== sel) { const s = proj(hov.p), top = P.slice(NA, NM).filter(q => q.k === hov.k && q.it.type !== 'refpage').sort((m2, n) => n.use - m2.use).slice(0, 3);
        const lines = [tr(AREAS[hov.k][1])].concat(top.map(q => '· ' + short(q.t, 48))); x.font = F(0, 12); const w = Math.max(...lines.map(l => x.measureText(l).width)) + 20, h = 12 + lines.length * 17, bx = Math.min(W - w - 6, s.X + 14), by = Math.min(H - h - 6, s.Y + 12);
        rr(bx, by, w, h, 8); x.fillStyle = '#0b0d12f2'; x.fill(); x.strokeStyle = AREAS[hov.k][3] + '88'; x.lineWidth = 1; x.stroke();
        lines.forEach((l, i) => { x.font = i ? F(0, 12) : F(1, 12.5); x.fillStyle = i ? '#cfd5e1' : '#fff'; x.fillText(l, bx + 10, by + 18 + i * 17); }); }
      else if (hov && hov !== sel) { const s = proj(hov.p), t = short(hov.t, 60); x.font = F(0, 12); const w = x.measureText(t).width + 18, bx = Math.min(W - w - 6, s.X + 12); rr(bx, s.Y + 10, w, 24, 7); x.fillStyle = '#0b0d12f2'; x.fill(); x.strokeStyle = '#ffffff33'; x.lineWidth = 1; x.stroke(); x.fillStyle = '#fff'; x.fillText(t, bx + 9, s.Y + 26); }
      const q = sel ? null : pop; if (sel) { const s = proj(sel.p); x.strokeStyle = '#fff'; x.lineWidth = 1.2; x.strokeRect(s.X - 6, s.Y - 6, 12, 12); }
      if (q) { const s = proj(q.p); if (s.z && s.X > left && s.X < W - 10 && s.Y > 70 && s.Y < bot) {
        const t = short(q.t, 46), sub = q.hub ? areaCount[q.k].toLocaleString() + ' ' + tr('things Atlas keeps here') : popSub(q.it); x.font = F(1, 13); const w = x.measureText(t).width + 26; x.font = F(0, 11); const ww = Math.max(w, x.measureText(sub).width + 22);
        let spot = null; const low = tall ? 90 : 60; for (const l of [1, 2, 3.2]) for (const [dx, dy] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) { const cx = dx > 0 ? s.X + 28 * l : s.X - 28 * l - ww, cy = dy < 0 ? s.Y - 20 - 36 * l : s.Y - 16 + 36 * l; if (!spot && cx > left + 4 && cx + ww < right - 6 && cy >= low && cy + 40 < bot + 4 && !clash([cx, cy, ww, 40])) spot = [cx, cy]; }
        if (spot) { const bx = spot[0], by = spot[1];
          x.globalAlpha = 1; x.strokeStyle = '#fff'; x.lineWidth = .9; x.strokeRect(s.X - 5, s.Y - 5, 10, 10); x.beginPath(); x.moveTo(s.X, by < s.Y ? s.Y - 5 : s.Y + 5); x.lineTo(bx > s.X ? bx : bx + ww, by < s.Y ? by + 40 : by); x.stroke();
          rr(bx, by, ww, 40, 8); x.fillStyle = '#0b0d12'; x.fill(); x.strokeStyle = '#ffffff30'; x.stroke(); x.fillStyle = AREAS[q.k][3]; x.fillRect(bx, by + 8, 3, 24); x.fillStyle = '#fff'; x.font = F(1, 13); x.fillText(t, bx + 13, by + 17); x.fillStyle = '#9aa3b5'; x.font = F(0, 11); x.fillText(sub, bx + 13, by + 32); } } } }
    function popSub(it){
      if (it.type === 'agent') return tr('Agent') + ' · ' + timesLab(it.uses, true);
      if (it.type === 'memory' || it.type === 'skill') return tr(it.tag) + ' · ' + (it.uses ? timesLab(it.uses, false) : tr('Not used yet'));
      if (it.type === 'source') return tr(it.tag) + (it.parts ? ' · ' + (it.parts === 1 ? tr('1 part') : tr('{} parts').replace('{}', it.parts.toLocaleString())) : '');
      if (it.type === 'note') return tr(it.tag || '');
      return tr('Reference page');
    }
    function timesLab(n, ran){ return n === 1 ? tr(ran ? 'Ran once' : 'Used once') : tr(ran ? 'Ran {} times' : 'Used {} times').replace('{}', n.toLocaleString()); }

    // ---------- motion ----------
    const spring = (o, v, t, k, dt, w) => { const a = (t - o[k]) * w * w - 2 * w * v[k]; v[k] += a * dt; o[k] += v[k] * dt; };
    function wave(p){ U.wO.value.set(...p.p); U.wR.value = 0; }
    const pickable = () => P.slice(NA, NM).filter(p => p.it.type !== 'refpage' && (only < 0 || p.k === only));
    function pickMem(){ const l = pickable(), hot = l.filter(p => p.it.recent || p.use > 1); const from = hot.length && Math.random() < .6 ? hot : l; return from[Math.random() * from.length | 0]; }
    function aim(p, d){ Z.l = p.p.map(q => q * .93); let y = Math.atan2(p.p[0], p.p[2]) + (Math.random() < .5 ? -.25 : .25); y += Math.round((C.yaw - y) / 6.2832) * 6.2832; Z.yaw = y; Z.pitch = Math.max(-.5, Math.min(.5, p.p[1] * .6)); Z.d = d; }
    function home(){ tour = null; Z.l = [0, 0, 0]; Z.d = base(); Z.pitch = { galaxy:.55, hole:.2, body:.03, planet:.16, picture:0 }[shape] ?? .1; }
    function startTour(){ sel = null; tour = { t:0, i:-1 }; }
    let last = 0, slow = 0, gk = 0;
    function frame(nowT){
      if (dead) return;
      const dt = Math.min(.05, (nowT - last) / 1000 || .016), raw = nowT - last; last = nowT; T += dt; U.T.value = T % 1000; U.wR.value += dt * .9; morph += dt;
      if (document.visibilityState === 'visible' && T > 2) { slow += raw > 30 ? 1 : -.5; if (slow < 0) slow = 0; if (slow > 45 && Q > .55) { Q *= .85; slow = 0; buffers(); } }
      if (grow < 1) { grow = Math.min(1, grow + dt * .13); if (++gk % 3 === 0 || grow === 1) dirty = true; }
      if (dirty) { style(); dirty = false; }
      const cr = [Math.cos(C.yaw), 0, -Math.sin(C.yaw)], cu = [-Math.sin(C.pitch) * Math.sin(C.yaw), Math.cos(C.pitch), -Math.sin(C.pitch) * Math.cos(C.yaw)];
      const arr = dots.position.array, hole = shape === 'hole', moving = morph < 5 || hole;
      if (moving || T < 1 || grow < 1) { for (let i = 0; i < NT; i++) { const p = P[i], q = p.p; let to = p[shape] || p.brain;
          if (hole) { to = p.hole; const a = p.ht + (p.lens ? 0 : T * .32 / p.hr ** 1.5), cc = Math.cos(a) * p.hr, s = Math.sin(a) * p.hr; if (p.lens) { for (let j = 0; j < 3; j++) to[j] = cr[j] * cc + cu[j] * s; } else { to[0] = cc; to[1] = p.hy; to[2] = s; } }
          const e = still ? 1 : 1 - Math.exp(-dt * Math.max(0, Math.min(1, morph * 2 - p.s * 1.3)) * (hole && morph > 3 ? 9 : 3.4));
          const sw = Math.max(0, 1 - Math.abs(morph - .9)) * dt * 1.1 * (still ? 0 : 1), ox = q[0];
          q[0] += (to[0] - q[0]) * e + q[2] * sw; q[1] += (to[1] - q[1]) * e; q[2] += (to[2] - q[2]) * e - ox * sw; arr[i * 3] = q[0]; arr[i * 3 + 1] = q[1]; arr[i * 3 + 2] = q[2]; }
        dots.position.needsUpdate = true;
        TH.forEach(([a, b], i) => { tp.array.set(a.p, i * 6); tp.array.set(b.p, i * 6 + 3); }); tp.needsUpdate = true;
        const wh = [[.15, .75, -.5], [-.25, .5, -.75], [.3, .35, -.8]];
        for (let i = 0; i < NH; i++) { const q = i < NA ? hubsP[i].p : wh[i - NA], m = i < NA ? .98 : shape === 'brain' ? 1 : .5; haze.position.array.set([q[0] * m, q[1] * m, q[2] * m], i * 3); } haze.position.needsUpdate = true; }
      popT += dt; if (popT > 3.4) { popT = 0; pop = grow === 1 && !hits ? pickMem() : null; if (tour && tour.p) pop = tour.p; if (pop) wave(pop); }
      if (tour) { tour.t += dt; const i = Math.floor(tour.t / 4.6); if (i !== tour.i) { tour.i = i; if (i > 2) home(); else { const p = i === 1 ? pickMem() : hubsP[only >= 0 ? only : Math.random() * NA | 0]; tour.p = i === 1 ? p : null; if (p) say(i === 1 ? p.t : tr(AREAS[p.k][1]) + '. ' + tr(AREAS[p.k][2])); if (p) { aim(p, i === 1 ? .5 : .85); if (i === 1) { pop = p; popT = 0; wave(p); } } } } if (tour) Z.yaw += dt * .12; }
      else if (!still && opt2['Auto spin'] && !ptrs.size && !sel && nowT - idle > 1500) Z.yaw += dt * .13 * (shape === 'body' ? .8 : 1);
      if (!still && opt2['Auto spin'] && !tour && !sel && !hits && shape === 'brain' && grow === 1 && nowT - idle > 45000 && T > 30) { startTour(); idle = nowT; }
      { const open = !$('mem').hidden, tx2 = open && !tall ? -(L - 364) / 2 : -L / 2, ty = open && tall ? H * .23 : tall ? 30 : 6, e = still ? 1 : 1 - Math.exp(-dt * 6); VO[0] += (tx2 - VO[0]) * e; VO[1] += (ty - VO[1]) * e; cam.setViewOffset(W, H, VO[0], VO[1], W, H); cam.updateProjectionMatrix(); }
      const w = ptrs.size ? 16 : tour ? 1.7 : 2.6; for (const k of ['yaw', 'pitch', 'd']) spring(C, V, Z[k], k, dt, w); for (let j = 0; j < 3; j++) spring(C.l, V.l, Z.l[j], j, dt, w);
      const cp = Math.cos(C.pitch); cam.position.set(C.l[0] + C.d * cp * Math.sin(C.yaw), C.l[1] + C.d * Math.sin(C.pitch), C.l[2] + C.d * cp * Math.cos(C.yaw)); cam.lookAt(C.l[0], C.l[1], C.l[2]); cam.updateMatrixWorld();
      const inn = Math.max(0, Math.min(1, (base() * .75 - C.d) / 1.2)); U.focus.value = C.d; U.far.value = C.d + inn * 1.2; U.ap.value = 2 + inn * 9; U.px.value = DPR * Q * Math.max(.7, Math.min(1.3, H / 720)) * Math.max(1, Math.min(1.6, base() / 3.5 * .75)); tm.opacity = .02 + inn * .13;
      if (opt2['Headset view']) { stereo(); raf = requestAnimationFrame(frame); return; }
      rdr.setRenderTarget(rS); rdr.clear(); rdr.render(scene, cam);
      mTrail.uniforms.a.value = rS.texture; mTrail.uniforms.b.value = rB.texture; mTrail.uniforms.k.value = opt2.Trails && !still ? Math.exp(-dt * 15) : 0; run(mTrail, rA);
      blur(rA, b1t, b1); blur(b1, b2t, b2); mOut.uniforms.a.value = rA.texture; mOut.uniforms.b.value = b1.texture; mOut.uniforms.c.value = b2.texture; run(mOut, null); [rA, rB] = [rB, rA];
      overlay(dt); if (rec) rec.draw(); raf = requestAnimationFrame(frame); }

    // ---------- area list ----------
    const rows = []; const offRows = () => rows.forEach((o, i) => o.classList.toggle('off', only >= 0 && i !== only));
    const cnt = t => items.filter(it => it.type === t || (t === 'source' && it.type === 'refpage')).length;
    AREAS.forEach((a, k) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i style="color:' + a[3] + '"></i><span>' + esc(tr(a[1])) + '<small>' + esc(tr(a[2])) + '</small></span><b>' + areaCount[k].toLocaleString() + '</b>';
      b.onclick = () => { shut(); only = only === k ? -1 : k; hits = sel = pop = null; offRows(); card(); home(); dirty = true; if (only === k) groups(k); }; if (BR && !areaCount[k]) b.hidden = true; rows.push(b); $('list').appendChild(b); });
    // idea 33 (Dec 24 2026): an area splits into its groups, like Skills under Sales
    function groups(k){ const pts = P.slice(NA, NM).filter(q => q.k === k), g = new Map(); pts.forEach(q => { const n = q.it.type === 'skill' ? (q.it.group || tr('Skills')) : tr(q.it.tag); (g.get(n) || g.set(n, []).get(n)).push(q); });
      if (g.size < 2) return; card(tr(AREAS[k][1]), tr('{} groups. Tap one to light it up.').replace('{}', g.size), null, AREAS[k][3]); const c = $('card'), u = el('ul', null, c);
      [...g.entries()].sort((a2, b2) => b2[1].length - a2[1].length).slice(0, 10).forEach(([n, l]) => { const bb = el('button', n + ' · ' + l.length, el('li', null, u)); bb.type = 'button'; bb.onclick = () => { hits = new Set(l); dirty = true; if (l[0]) wave(l[0]); }; }); }
    if (BR) $('list').insertAdjacentHTML('beforeend', '<div id="ab-foot">' + esc(tr('{} things in this brain.').replace('{}', items.length.toLocaleString()) + (BR.note ? ' ' + BR.note : '')) + '</div>'); else
    $('list').insertAdjacentHTML('beforeend', '<div id="ab-foot">' + esc([[cnt('memory'), 'memories'], [cnt('skill'), 'skills'], [cnt('agent'), 'agents'], [cnt('source'), 'knowledge sources']].map(([n, w]) => n.toLocaleString() + ' ' + tr(w)).join(' · ')) + '.<br>' + esc(tr('Bigger dot = used, run or read more.')) + '</div>');
    const kin = p => { if (p._k) return p._k; const seen = new Set([p.t]); const pool2 = P.slice(NA, NM).filter(q => q.k === p.k && q !== p && q.it.type !== 'refpage' && (q.it.type === p.it.type || p.it.type === 'agent' || q.it.type === 'agent'));
      return p._k = pool2.sort((a, b) => dst(a.brain, p.brain) - dst(b.brain, p.brain)).filter(q => !seen.has(q.t) && seen.add(q.t)).slice(0, 4); };
    function el(tag, text, parent){ const e = document.createElement(tag); if (text != null) e.textContent = text; parent.appendChild(e); return e; }
    function card(t, sub, list, color){ const c = $('card'); c.hidden = !t; c.textContent = ''; if (!t) return;
      const xb = el('button', '×', c); xb.type = 'button'; xb.id = 'ab-x'; xb.setAttribute('aria-label', tr('Close')); xb.onclick = () => { sel = hits = null; dirty = true; card(); home(); };
      el('h2', t, c); const pr = el('p', null, c); if (color) el('em', null, pr).style.color = color; el('span', sub, pr);
      if (list && list.length) { const u = el('ul', null, c); list.forEach(m => { const b = el('button', short(m.t, 70), el('li', null, u)); b.type = 'button'; b.onclick = () => pick(m); }); } }

    // ---------- reader ----------
    const hist = [];
    const dayFmt = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', timeZone:'Africa/Cairo' }), keyFmt = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' });
    const day = t => { if (!t) return tr('Never'); const a = keyFmt.format(new Date(t)), b = keyFmt.format(new Date()), y = keyFmt.format(new Date(Date.now() - 864e5)); return a === b ? tr('Today') : a === y ? tr('Yesterday') : dayFmt.format(new Date(t)); };
    const family = p => P.slice(NA, NM).filter(q => q.k === p.c && q.it.type === p.it.type && q.it.type !== 'refpage').sort((m, n) => n.use - m.use || m.t.localeCompare(n.t));
    const snipCache = new Map();
    const hm = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return t; const h = +m[1], ap = h < 12 ? 'AM' : 'PM'; return (h % 12 || 12) + ':' + m[2] + ' ' + ap; };
    const DAYS = { mon:'Monday', tue:'Tuesday', wed:'Wednesday', thu:'Thursday', fri:'Friday', sat:'Saturday', sun:'Sunday' };
    function when(sc){
      const w = String(sc || '').trim().split(/\s+/);
      if (w[0] === 'daily' && w[1]) return tr('every day at {}').replace('{}', hm(w[1]));
      if (w[0] === 'weekdays' && w[1]) return tr('on weekdays at {}').replace('{}', hm(w[1]));
      if (w[0] === 'weekly' && DAYS[w[1]] && w[2]) return tr('every {} at {}').replace('{}', tr(DAYS[w[1]])).replace('{}', hm(w[2]));
      return sc ? tr('on its schedule ({})').replace('{}', sc) : tr('when you start it');
    }
    const lower = t => t ? t.charAt(0).toLowerCase() + t.slice(1).replace(/\.$/, '') : '';
    // the records are written about "him" and "Amr"; the reader speaks to him
    const VERB = { wants:'want', asks:'ask', needs:'need', has:'have', hit:'hit', pastes:'paste', plans:'plan', talks:'talk', finished:'finished', is:'are', gets:'get', leaves:'leave' };
    const you = t => String(t || '').replace(/\bHe (\w+)/g, (m, v) => 'You ' + (VERB[v] || v)).replace(/\bhe (\w+)/g, (m, v) => 'you ' + (VERB[v] || v)).replace(/\bAmr (\w+)s\b/g, 'you $1').replace(/\bAmr\b/g, 'you').replace(/\bhimself\b/g, 'yourself').replace(/\bhis\b/g, 'your').replace(/\bhim\b/g, 'you').replace(/\bHis\b/g, 'Your').replace(/\b(send|post)s it yourself\b/g, '$1 it yourself');
    // a short, careful write-up for every record: what it is, where it lives, how Atlas uses it
    function about(it){
      const row = it.row || {}, area = tr(AREAS[it.k][1]) + ' ' + tr('area'), tags = it.tags || [];
      if (it.type === 'note') return { title:short(it.title, 160), what:it.what || '', where:[['In the brain', area]].concat(it.place ? [['In the portal', it.place]] : [], it.db ? [['Database', it.db]] : []), how:it.how || '', copy:it.title + (it.text && it.text !== it.title ? '\n\n' + it.text : '') };
      if (it.type === 'memory') {
        const kind = row.kind || 'fact';
        const what = { rule:'A standing rule you gave Atlas.', fact:'A fact Atlas keeps about you.', preference:'Something you prefer, saved so Atlas does it your way.', person:'A note about someone in your life or work.' }[kind] || 'Something Atlas keeps about you.';
        const nm = kind === 'person' ? /^([^:]{2,40}):\s+(.+)$/.exec(it.text) : null;
        if (nm) { const w = you(nm[2]); return { title:nm[1], what:w.charAt(0).toUpperCase() + w.slice(1),
          where:[['In the brain', area], ['In Atlas', tr('Memory page') + ', ' + tr('People')], ['Database', 'assistant_memories'], ['Came from', row.source === 'seed' ? tr('Your starting set, from what Claude knew about you') : row.source === 'chat' ? tr('A chat with Atlas') : tr('You, on the Memory page')]],
          how:tr('When a question is close in meaning, Atlas pulls this in and uses it in the answer.'), copy:it.text }; }
        return { title:short(it.text, 160), what:tr(what) + (it.text.length > 160 ? ' ' + it.text : ''),
          where:[['In the brain', area], ['In Atlas', tr('Memory page') + ', ' + tr({ rule:'Rules', fact:'Facts', preference:'Preferences', person:'People' }[kind] || 'Facts')], ['Database', 'assistant_memories'], ['Came from', row.source === 'seed' ? tr('Your starting set, from what Claude knew about you') : row.source === 'chat' ? tr('A chat with Atlas') : tr('You, on the Memory page')]],
          how:kind === 'rule' ? tr('Atlas reads all your rules before every answer and follows them in everything it writes.') : tr('When a question is close in meaning, Atlas pulls this in and uses it in the answer.'),
          copy:it.text };
      }
      if (it.type === 'skill') {
        const n = Array.isArray(row.steps) ? row.steps.length : +row.steps || 0;
        return { title:it.title, what:tr('A skill: a set method Atlas follows for one kind of request, in {} steps.').replace('{}', n),
          where:[['In the brain', area], ['In Atlas', tr('Tools') + ', ' + tr('Skills') + ', ' + tr(it.group || '')], ['Database', 'assistant_skills']],
          how:tr('Atlas picks this skill and follows its steps when this comes up') + ': ' + lower(you(it.text)) + '.' + (row.needs_ok ? ' ' + tr('Its rule') + ': ' + lower(you(row.needs_ok)) + '.' : '') + (row.enabled === false ? ' ' + tr('It is turned off right now.') : ''),
          copy:it.title + ': ' + it.text };
      }
      if (it.type === 'agent') return { title:it.title, what:tr('One of your agents, a helper that works on its own.') + ' ' + you(it.text),
        where:[['In the brain', area], ['In Atlas', tr('Team page')], ['Database', 'assistant_agents']],
        how:tr('It runs {}, Cairo time, and posts what it finds on the Team page.').replace('{}', when(row.schedule)) + (row.enabled === false ? ' ' + tr('It is turned off right now.') : ''),
        copy:it.title + ': ' + you(it.text) };
      const lib = tags.find(t => REFNAME[t]);
      if (it.type === 'refpage') return { title:it.title, what:tr('A page in your reference library from {}, saved so Atlas can answer world questions with a source.').replace('{}', it.title),
        where:[['In the brain', area], ['In Atlas', tr('Tools') + ', ' + tr('Knowledge')], ['Database', 'assistant_knowledge_sources']],
        how:tr('For general questions, Atlas reads the two closest library pages and names them as its source.') + ' ' + tr('This preview groups the pages; in the portal each one shows by its own name and text.'),
        copy:it.title };
      const chat = tags.includes('chat') || /^Chat:/.test(it.title), own = tags.includes('own'), course = row.kind === 'course' || tags.includes('course'), ref = row.kind === 'reference';
      const long = it.title.length >= 62, title = chat ? tr('Chat recap') + ': “' + it.title.replace(/^Chat:\s*/, '').trim() + (long ? '…' : '') + '”' : it.title + (long ? '…' : '');
      const what = chat ? tr('A short summary of an earlier chat with Atlas.') : own ? tr('Your own material, written or recorded by you.') : course ? tr('One of your courses, saved in {} parts so Atlas can quote it.').replace('{}', it.parts.toLocaleString())
        : ref ? tr('A reference page from {}, saved so Atlas can answer world questions with a source.').replace('{}', lib ? tr(REFNAME[lib]) : tr('the open web')) : tr('A saved note in your knowledge library.');
      const how = chat ? tr('When a new question matches that chat, Atlas reads this summary so it remembers what you discussed.')
        : own ? tr('Atlas checks your own material first and follows it over general advice when a question is close in meaning.')
        : course ? tr('When you ask about a topic it covers, Atlas reads the closest passages and answers from them.')
        : ref ? tr('For general questions, Atlas reads the two closest library pages and names them as its source.')
        : tr('When a question matches, Atlas reads the closest passages and answers from them.');
      return { title, what, where:[['In the brain', area], ['In Atlas', tr('Tools') + ', ' + tr('Knowledge')], ['Database', 'assistant_knowledge_sources']].concat(row.license ? [['License', row.license]] : []), how, copy:title };
    }
    function reader(p){
      const m = $('mem'), a = AREAS[p.c], c = a[3]; m.textContent = ''; m.hidden = false; stage.classList.add('reading'); $('panel').hidden = true; pn = '';
      const add = (tag, cls, text, par) => { const e = el(tag, text, par); if (cls) e.className = cls; return e; }, btn = (text, par, fn, label) => { const b = el('button', text, par); b.type = 'button'; b.onclick = fn; b.setAttribute('aria-label', label || text); return b; };
      const h = add('div', 'mh', null, m); if (hist.length) btn('←', h, () => pick(hist.pop(), true), tr('Back'));
      add('i', null, null, h).style.color = c; const who = el('span', null, h); el('b', tr(a[1]), who); who.append(' · ' + tr(a[2])); btn('⤢', h, () => m.classList.toggle('full'), tr('Full screen reading')); btn('×', h, closeMem, tr('Close'));
      const b = add('div', 'mb', null, m);
      const stats = list => { const g = add('div', 'stats', null, b); list.forEach(([k, v]) => { const d = el('div', tr(k), g); el('b', v, d); }); };
      let copyText = p.t;
      if (p.hub) {
        el('h2', tr(a[1]), b); const n = t => items.filter(it => it.k === p.k && (it.type === t || (t === 'source' && it.type === 'refpage'))).length;
        if (BR) add('p', 'note', tr(a[2]) + (a[2] ? '. ' : '') + tr('{} things here.').replace('{}', items.filter(it => it.k === p.k).length.toLocaleString()), b); else
        add('p', 'note', tr(a[2]) + '. ' + tr('Here Atlas keeps {}.').replace('{}', [[n('memory'), 'memories'], [n('skill'), 'skills'], [n('agent'), 'agents'], [n('source'), 'knowledge sources']].filter(q => q[0]).map(([v, w]) => v.toLocaleString() + ' ' + tr(w)).join(', ')), b);
      } else {
        const it = p.it, row = it.row || {}, ab = about(it);
        add('span', 'tag', tr(it.tag) + (it.group && it.type === 'skill' ? ' · ' + tr(it.group) : ''), b).style.color = c; el('br', null, b);
        const h2 = el('h2', ab.title, b); h2.setAttribute('translate', 'no'); h2.dir = 'auto'; if (ab.title.length > 70) h2.className = 'long';
        add('p', 'note', ab.what, b).dir = 'auto';
        el('h3', tr('Where it lives'), b);
        const wl = add('dl', 'where', null, b); ab.where.forEach(([k, v]) => { el('dt', tr(k), wl); const dd = el('dd', v, wl); dd.setAttribute('translate', 'no'); });
        if (ab.how) { el('h3', tr('How Atlas uses it'), b); add('p', 'how', ab.how, b); }
        if (it.type === 'memory') {
          // idea 45: whether he said it or Atlas picked it up from a chat
          const fromChat = row.source === 'chat', cf = opt.conf ? opt.conf(it) : null;
          // Dec 25 2026: how sure Atlas is about it, and where it came from
          if (cf) add('p', 'badge ' + (cf.lv === 'low' ? 'warn' : 'ok'), tr('Confidence: {}').replace('{}', tr(cf.label)) + ' · ' + tr(cf.src) + (cf.lv === 'low' ? '. ' + tr('Check it reads right.') : ''), b);
          else add('p', 'badge ' + (fromChat ? 'warn' : 'ok'), tr(fromChat ? 'Picked up from a chat. Check it reads right.' : 'Stated by you.'), b);
          const changed = row.updated_at && Date.parse(row.updated_at) - (it.saved || 0) > 120e3 ? Date.parse(row.updated_at) : 0;
          stats([['Saved', day(it.saved)], ['Last used', day(it.last)], ['Used', it.uses ? it.uses.toLocaleString() + '×' : tr('Not yet')]].concat(changed ? [['Changed', day(changed)]] : []));
          // idea 94 (Dec 24 2026): how the answers that used it were rated
          if (opt.score) Promise.resolve(opt.score(it)).then(sc => { if (sel !== p || !sc || !(sc.up + sc.down)) return; add('p', 'badge ' + (sc.down > sc.up ? 'warn' : 'ok'), tr('In answers you rated: {} liked, {} not').replace('{}', sc.up).replace('{}', sc.down), b); }).catch(() => {});
          // idea 43: the chat it came from
          if (row.chat_id && opt.act) { const cb = add('button', 'row', null, b); cb.type = 'button'; el('span', tr('Open the chat it came from'), cb); el('em', tr('Chat'), cb); cb.onclick = () => opt.act('chat', { chat_id:row.chat_id }); }
          // idea 53: people named in it
          const ppl = P.slice(NA, NM).filter(q => q !== p && q.it.type === 'memory' && q.it.row && q.it.row.kind === 'person' && (() => { const nm = /^([^:]{2,40}):/.exec(q.it.text); return nm && new RegExp('\\b' + nm[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(it.text); })());
          if (ppl.length) { el('h3', tr('People in it'), b); ppl.slice(0, 4).forEach(q => { const r = add('button', 'row', null, b); r.type = 'button'; el('span', short(q.t, 64), r); el('em', tr('Person'), r); r.onclick = () => pick(q); }); }
          // Dec 24 2026 (idea 44): the last answers that used this memory, each one opens its chat
          if (opt.usedIn) {
            el('h3', tr('Last answers that used it'), b); const box = add('div', 'used', null, b), wait = add('p', 'meta', tr('Looking…'), box);
            Promise.resolve(opt.usedIn(it)).then(l => { if (sel !== p) return; wait.remove(); if (!l || !l.length) { add('p', 'meta', tr('No saved answer has used it yet.'), box); return; }
              l.slice(0, 3).forEach(x => { const r = add('button', 'row', null, box); r.type = 'button'; const sp = el('span', short(String(x.content || '').replace(/\s+/g, ' '), 90), r); sp.dir = 'auto'; el('em', day(Date.parse(x.at)), r); r.onclick = () => opt.act && opt.act('chat', x); }); })
              .catch(() => { if (sel === p) wait.textContent = tr('Couldn’t load them. Try again in a minute.'); });
          }
        }
        if (it.type === 'memory') {
          const pu = (PAIR.get(p) || []).sort((a2, b2) => b2[1] - a2[1]).slice(0, 4);
          if (pu.length) { el('h3', tr('Often used with'), b); pu.forEach(([q, n2]) => { const r = add('button', 'row', null, b); r.type = 'button'; el('span', short(q.t, 64), r); el('em', n2 + '×', r); r.onclick = () => pick(q); }); }
          // idea 95: a person's card shows when Atlas last talked about them
          const nm = row.kind === 'person' && /^([^:]{2,40}):/.exec(it.text);
          if (nm && opt.lastTalk) { const lt = add('p', 'meta', tr('Looking for the last chat about them…'), b);
            Promise.resolve(opt.lastTalk(nm[1].trim())).then(x2 => { if (sel !== p) return; if (!x2) { lt.textContent = tr('No chat mentions them yet.'); return; } lt.textContent = tr('Last talked about: {}').replace('{}', day(Date.parse(x2.at))); if (opt.act) { const cb = add('button', 'row', null, b); cb.type = 'button'; el('span', short(String(x2.content || '').replace(/\s+/g, ' '), 80), cb); el('em', tr('Chat'), cb); cb.onclick = () => opt.act('chat', x2); } }).catch(() => { lt.remove(); }); }
          // ideas 46, 49, 60 (Dec 24 2026): an expiry date, his own tags, and the dated history of changes
          if (opt.saveMeta) {
            const today2 = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
            if (row.expires_on && row.expires_on < today2) add('p', 'badge warn', tr('Expired on {}. Atlas no longer uses it.').replace('{}', day(Date.parse(row.expires_on + 'T12:00:00'))), b);
            el('h3', tr('Tags'), b); const tw = add('div', 'tags', null, b);
            const drawTags = () => { tw.textContent = ''; (it.tags || []).forEach(t => { const c = add('button', 'tag', t + ' ×', tw); c.type = 'button'; c.title = tr('Remove tag'); c.onclick = () => saveTags((it.tags || []).filter(x2 => x2 !== t)); });
              const inp = add('input', 'ed tagin', null, tw); inp.placeholder = tr('Add a tag, like ClearPath'); inp.maxLength = 30; inp.onkeydown = e2 => { if (e2.key === 'Enter') { e2.preventDefault(); const v2 = inp.value.trim().replace(/\s+/g, ' '); if (v2 && !(it.tags || []).includes(v2)) saveTags((it.tags || []).concat(v2).slice(0, 12)); } }; };
            const saveTags = async tg => { try { await opt.saveMeta(it, { tags:tg }); it.tags = tg; row.tags = tg; p._h = null; drawTags(); } catch (_) { add('p', 'meta', tr('Couldn’t save that. Try again in a minute.'), b); } };
            drawTags();
            const er = add('div', 'mf', null, b); el('span', tr('Stop using it after'), er); const di = add('input', 'ed', null, er); di.type = 'date'; di.value = row.expires_on || ''; di.style.maxWidth = '170px';
            di.onchange = async () => { try { await opt.saveMeta(it, { expires_on:di.value || null }); row.expires_on = di.value || null; add('p', 'meta', di.value ? tr('Atlas stops using it after {}.').replace('{}', day(Date.parse(di.value + 'T12:00:00'))) : tr('No end date.'), b); } catch (_) { add('p', 'meta', tr('Couldn’t save that. Try again in a minute.'), b); } };
          }
          if (opt.history) { const hb = add('details', 'hist', null, b), sm = el('summary', tr('History'), hb);
            hb.ontoggle = () => { if (!hb.open || hb.dataset.done) return; hb.dataset.done = '1'; const w2 = add('p', 'meta', tr('Looking…'), hb);
              Promise.resolve(opt.history(it)).then(l => { w2.remove(); if (!l || !l.length) { add('p', 'meta', tr('No changes saved yet. Changes from Dec 24 2026 on show here.'), hb); return; }
                l.slice(0, 12).forEach(h => { const r = add('div', 'row', null, hb); el('em', day(Date.parse(h.changed_at)), r); el('span', tr(({ saved:'Saved', edited:'Edited', status:'Status changed', kind:'Type changed', details:'Tags or end date changed' })[h.change] || h.change) + (h.change === 'edited' && h.old_text ? ' · ' + tr('was') + ': ' + short(h.old_text, 70) : ''), r); }); })
              .catch(() => { w2.textContent = tr('Couldn’t load it. Try again in a minute.'); }); }; sm.title = tr('Every change to this memory with the date'); }
          // idea 50: move it to another area
          const mv = add('select', 'ed', null, b); mv.setAttribute('aria-label', tr('Move to area')); mv.innerHTML = '<option value="">' + esc(tr('Move to area…')) + '</option>' + AREAS.map((a2, k2) => '<option value="' + esc(a2[0]) + '"' + (k2 === p.k ? ' disabled' : '') + '>' + esc(tr(a2[1])) + '</option>').join('');
          mv.onchange = () => { if (!mv.value) return; MOVED[it.id] = mv.value; try { localStorage.setItem('ab-moved', JSON.stringify(MOVED)); } catch (_) {} add('p', 'meta', tr('Moved. It sits in {} from the next time you open the brain.').replace('{}', tr(AREAS[AI[mv.value]][1])), b); mv.disabled = true; };
        }
        else if (it.type === 'skill') {
          stats([['Used', it.uses ? String(it.uses) + '×' : tr('Not yet')], ['Last used', day(it.last)], ['Steps', String(Array.isArray(row.steps) ? row.steps.length : +row.steps || 0)]]);
          if (Array.isArray(row.steps) && row.steps.length) { el('h3', tr('Its steps'), b); const ol = add('ol', 'steps flow', null, b); row.steps.slice(0, 8).forEach(st => el('li', typeof st === 'string' ? st : String(st.text || st.step || st.name || JSON.stringify(st)), ol)); }
        } else if (it.type === 'agent') stats([['Runs', String(it.uses)], ['Last run', day(it.last)], ['Next run', row.next_run ? (Date.parse(row.next_run) < Date.now() ? tr('Overdue') : day(Date.parse(row.next_run))) : '–']]);
        else if (it.type === 'source') {
          const host = (() => { try { return row.url ? new URL(row.url).hostname.replace(/^www\./, '') : ''; } catch (_) { return ''; } })();
          stats([['Added', day(it.saved)], ['Parts', it.parts.toLocaleString()], ['Kind', tr(it.tag)]].concat(host ? [['Site', host]] : []).concat(row.retrieved_on ? [['Saved from site', day(Date.parse(row.retrieved_on))]] : []));
          const ph = el('h3', tr('First part'), b); const note = add('p', 'quote', '', b); note.dir = 'auto';
          // idea 55 (Dec 24 2026): step through the parts, so a course opens to its module and lesson
          if (opt.part && it.parts > 1) { let pi = 1; const nav = add('div', 'mf', null, b), lab2 = el('span', '', nav);
            const go = async d => { pi = Math.max(1, Math.min(it.parts, pi + d)); lab2.textContent = tr('Part {} of {}').replace('{}', pi).replace('{}', it.parts); ph.textContent = tr('Part {}').replace('{}', pi); note.textContent = tr('Loading…'); try { const t2 = await opt.part(it, pi); if (sel === p) { note.textContent = t2 || tr('No text saved for this one yet.'); const hd = /^(#+\s*)?((module|lesson|unit|chapter)\b[^\n]{0,80})/im.exec(t2 || ''); if (hd) ph.textContent = hd[2]; } } catch (_) { if (sel === p) note.textContent = tr('Couldn’t load the text. Try again in a minute.'); } };
            btn('‹ ' + tr('Previous'), nav, () => go(-1)); btn(tr('Next') + ' ›', nav, () => go(1)); lab2.textContent = tr('Part {} of {}').replace('{}', 1).replace('{}', it.parts); }
          const fill = s => { note.textContent = s || tr('No text saved for this one yet.'); copyText = ab.copy + (s ? '\n\n' + s : ''); };
          if (snipCache.has(it.id)) fill(snipCache.get(it.id));
          else if (opt.snippet) { note.textContent = tr('Loading the first part…'); Promise.resolve(opt.snippet(it)).then(s => { snipCache.set(it.id, s || ''); if (sel === p) fill(s); }).catch(() => { if (sel === p) note.textContent = tr('Couldn’t load the text. Try again in a minute.'); }); }
          else note.textContent = tr('The first part shows here in the portal.');
        } else if (it.type === 'note') { if (it.text && it.text !== it.title) { el('h3', tr('What it says'), b); const qn = add('p', 'quote', it.text, b); qn.dir = 'auto'; } if (it.facts) stats(it.facts); }
        else { const g = it.group || {}; stats([['Pages', (+g.n || 0).toLocaleString()], ['Parts', (+g.parts || 0).toLocaleString()], ['Kind', tr('Reference')]]); }
        if (it.recent) add('p', 'meta', tr('Active in the last week.'), b).classList.add('lit');
        if (copyText === p.t) copyText = ab.copy;
      }
      const list = p.hub ? P.slice(NA, NM).filter(q => q.k === p.k && q.it.type !== 'refpage').sort((m2, n) => (n.it.type === 'agent') - (m2.it.type === 'agent') || n.use - m2.use).slice(0, 8) : kin(p);
      if (list.length) { el('h3', tr(p.hub ? 'Top of this area' : 'Close by'), b);
        list.forEach(q => { const r = add('button', 'row', null, b); r.type = 'button'; const sp = el('span', short(q.t, 64), r); sp.setAttribute('translate', 'no'); el('em', tr(q.it.tag), r); r.onclick = () => pick(q); }); }
      const f = add('div', 'mf', null, m);
      if (!p.hub) { const fam = family(p), i = fam.indexOf(p);
        btn('‹', f, () => pick(fam[i - 1]), tr('Previous')).disabled = i <= 0; btn('›', f, () => pick(fam[i + 1]), tr('Next')).disabled = i < 0 || i >= fam.length - 1; }
      add('span', 'grow', null, f);
      if (opt.act && !p.hub) {
        if (p.it.type === 'memory') btn(tr('Open in Memory'), f, () => opt.act('memory', p.it));
      }
      // Dec 24 2026 (idea 41): change or forget a memory right here; a forget waits 6 seconds so Undo can take it back
      if (!p.hub && p.it.type === 'memory' && opt.edit) btn(tr('Edit'), f, () => editMem(p));
      if (!p.hub && p.it.type === 'memory' && opt.forget) btn(tr('Forget'), f, () => forgetMem(p));
      // idea 42: always use it, the way rules are used
      if (!p.hub && p.it.type === 'memory' && opt.edit && (p.it.row || {}).kind !== 'rule') btn(tr('Always use'), f, async () => { try { await opt.edit(p.it, p.it.text, 'rule'); if (p.it.row) p.it.row.kind = 'rule'; p.it.tag = 'Rule'; reader(p); } catch (_) {} }, tr('Always use it, like a rule'));
      // ideas 51, 52: Atlas rewrites it or puts it in Arabic, in a chat, so he sees the result first
      if (!p.hub && p.it.type === 'memory' && opt.act) { btn(tr('Rewrite'), f, () => opt.act('rewrite', p.it), tr('Ask Atlas to rewrite it more clearly')); btn(tr('Arabic'), f, () => opt.act('arabic', p.it), tr('Show it in Arabic')); }
      if (opt.act && !p.hub) {
        if (p.it.type === 'agent') btn(tr('Open Team'), f, () => opt.act('agent', p.it));
        if (p.it.type !== 'refpage') btn(tr('Ask Atlas'), f, () => opt.act('ask', p.it));
      }
      // idea 57: copy as a Slack line or as context for another AI
      if (!p.hub) btn(tr('Copy for AI'), f, function (){ const t = tr('Context about me (from my assistant Atlas)') + ':' + '\n- ' + copyText.split('\n')[0]; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { this.textContent = tr('Copied'); }, () => { this.textContent = tr('Can’t copy'); }); });
      const cpb = btn(tr('Copy'), f, () => { (navigator.clipboard ? navigator.clipboard.writeText(copyText) : Promise.reject()).then(() => { cpb.textContent = tr('Copied'); }, () => { cpb.textContent = tr('Can’t copy'); }); });
    }
    function add2(par, t){ const e = el('p', t, par); e.className = 'meta'; return e; }
    function editMem(p, other, preset){
      const it = p.it, b = $('mem').querySelector('.mb'); if (!b) return;
      b.textContent = '';
      el('h3', tr(other ? 'Merge these two' : 'Edit this memory'), b);
      if (other) add2(b, tr('Saving keeps this one with the text below and forgets the other one.'));
      const ta = el('textarea', null, b); ta.className = 'ed'; ta.value = preset || it.text; ta.maxLength = 600; ta.rows = 5; ta.dir = 'auto';
      const sl = el('select', null, b); sl.className = 'ed';
      [['rule', 'Rule'], ['fact', 'Fact'], ['preference', 'Preference'], ['person', 'Person']].forEach(([v, l]) => { const o = el('option', tr(l), sl); o.value = v; if ((it.row && it.row.kind) === v) o.selected = true; });
      add2(b, tr('Put each memory on its own line to split it into several.'));
      const err = el('p', '', b); err.className = 'meta bad';
      const row = el('div', null, b); row.className = 'edb';
      const save = el('button', tr('Save'), row); save.type = 'button'; const cancel = el('button', tr('Cancel'), row); cancel.type = 'button';
      cancel.onclick = () => reader(p);
      save.onclick = async () => {
        const lines = ta.value.split('\n').map(t => t.trim()).filter(Boolean), text = lines[0] || ''; if (!text) { err.textContent = tr('Write what Atlas should remember first.'); return; }
        save.disabled = true; err.textContent = '';
        if (lines.length > 1 && opt.add) { try { for (const t of lines.slice(1)) await opt.add(t, sl.value); } catch (e) { save.disabled = false; err.textContent = String(e && e.message || tr('Couldn’t save it. Try again in a minute.')); return; } }
        if (other) { try { await opt.forget(other.it); other.gone = true; dirty = true; } catch (_) {} }
        try { const r = await opt.edit(it, text, sl.value); it.text = it.title = p.t = text; if (it.row) { it.row.text = text; it.row.kind = sl.value; } it.tag = KINDLAB[sl.value] || it.tag; if (r && r.id) it.row = Object.assign(it.row || {}, r); p._h = null; reader(p); }
        catch (e) { save.disabled = false; err.textContent = String(e && e.message || tr('Couldn’t save it. Try again in a minute.')); }
      };
      ta.focus();
    }
    let forgetting = null;
    function forgetMem(p){
      if (forgetting) forgetting.commit();
      const m = $('mem'), bar = el('div', null, m); bar.className = 'undo';
      el('span', tr('Forgotten. Atlas stops using it in a few seconds.'), bar);
      const u = el('button', tr('Undo'), bar); u.type = 'button';
      p.gone = true; dirty = true;
      const f = { p, timer:0, commit(){ clearTimeout(f.timer); forgetting = null; Promise.resolve(opt.forget(p.it)).then(() => { if (sel === p) closeMem(); }, () => { p.gone = false; dirty = true; if (bar.isConnected) bar.firstChild.textContent = tr('Couldn’t forget it. Try again in a minute.'); }); } };
      f.timer = setTimeout(() => f.commit(), 6000);
      u.onclick = () => { clearTimeout(f.timer); forgetting = null; p.gone = false; dirty = true; bar.remove(); };
      forgetting = f;
    }
    // Dec 24 2026 (ideas 21, 24): light up the dots an answer used and list them on the card
    function focusOn(o){
      if (!o) return;
      const ids = new Set((o.ids || []).map(String)), names = new Set((o.names || []).map(n => String(n).toLowerCase()));
      const found = P.slice(NA, NM).filter(q => q.it && (ids.has(String(q.it.id)) || (q.it.type === 'skill' && names.has(String(q.it.title).toLowerCase()))));
      if (!found.length) return;
      shut(); home(); pop = sel = null; only = -1; offRows(); grow = 1; hits = new Set(found); dirty = true; wave(found[0]);
      card(o.title || tr('{} things this answer used').replace('{}', found.length), o.q ? '“' + o.q + '”' : o.sub || tr('Tap one to read it'), found.slice(0, 7));   /* idea 137: the question the answer came from */
    }
    function shut(){ $('mem').hidden = true; stage.classList.remove('reading'); hist.length = 0; }
    function closeMem(){ shut(); sel = null; dirty = true; card(); home(); }
    function pick(p, back){ if (!p) return; if (phone && navigator.vibrate) try { navigator.vibrate(8); } catch (_) {} /* idea 84: a small tap on phones */ tone(p.hub ? 330 : 440 + (p.k || 0) * 45); tour = null; hits = null; pop = null; if (!back && sel && sel !== p) { hist.push(sel); if (hist.length > 20) hist.shift(); } sel = p; dirty = true; card(); reader(p); wave(p); aim(p, base() * (p.hub ? .9 : .74)); idle = performance.now(); }

    // ---------- shapes, buttons, search ----------
    const tabs = $('tabs');
    function setShape(s, b){ shut(); shape = s; morph = 0; dirty = true; sel = pop = null; popT = 0; idle = performance.now(); [...tabs.children].forEach(o => o.classList.toggle('on', o === b)); home(); if (s === 'body' || s === 'picture') Z.yaw = Math.round(C.yaw / 6.2832) * 6.2832; }
    [['brain', 'brain'], ['planet', 'planet'], ['body', 'body'], ['hole', 'black hole'], ['galaxy', 'galaxy']].concat(opt.vectors ? [['meaning', 'by meaning']] : []).forEach(([s, n]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = tr(n); b.dataset.s = s; b.onclick = () => s === 'meaning' ? meaning(b) : setShape(s, b); if (s === 'brain') b.className = 'on'; tabs.appendChild(b); });
    const lab = document.createElement('label'); lab.innerHTML = '+ ' + esc(tr('picture')) + '<input type="file" accept="image/*" hidden>'; tabs.appendChild(lab);
    lab.lastChild.onchange = e => { const fl = e.target.files[0]; if (!fl) return; const url = URL.createObjectURL(fl), im = new Image();
      im.onload = () => { const cv = document.createElement('canvas'), k = 170 / Math.max(im.width, im.height); cv.width = Math.max(3, im.width * k | 0); cv.height = Math.max(3, im.height * k | 0); const g = cv.getContext('2d'); g.drawImage(im, 0, 0, cv.width, cv.height); const d = g.getImageData(0, 0, cv.width, cv.height).data, w = cv.width, Lm = (X, Y) => { const i = (Y * w + X) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 765 * d[i + 3] / 255; }, pts = [];
        for (let y = 1; y < cv.height - 1; y++) for (let X = 1; X < w - 1; X++) { const l = Lm(X, y), ed = Math.abs(Lm(X + 1, y) - Lm(X - 1, y)) + Math.abs(Lm(X, y + 1) - Lm(X, y - 1)), n = Math.round(ed * 14 + l * l * 1.6); for (let j = 0; j < n; j++) pts.push([X, y, l]); }
        URL.revokeObjectURL(url); if (!pts.length) return card(tr('That picture is too flat'), tr('Try one with clear shapes.')); const s = 2.1 / Math.max(w, cv.height); P.forEach(p => { const q = pts[Math.random() * pts.length | 0]; p.picture = [(q[0] + Math.random() - w / 2) * s, (cv.height / 2 - q[1] + Math.random()) * s, (q[2] - .5) * .3]; }); setShape('picture', lab); setTimeout(logoOffer, 4500); };
      im.onerror = () => card(tr('Couldn’t read that picture'), tr('Try a JPG or PNG.')); im.src = url; e.target.value = ''; };
    // idea 29 (Dec 24 2026): memories placed by what they mean, from Atlas's own meaning vectors (first three main directions)
    let meanDone = false, VEC = null;
    async function meaning(b){
      if (!meanDone) { card(tr('Placing memories by meaning…'), tr('Reading Atlas’s meaning vectors.'));
        let vs = null; try { vs = await opt.vectors(); } catch (_) {}
        const rows = P.slice(NA, NM).map(q => ({ q, v:vs && vs[q.it.id] })).filter(o => o.v && o.v.length);
        if (rows.length < 4) { card(tr('Not enough memories have meaning vectors yet'), tr('Atlas adds them as memories are saved.')); return; }
        const n = rows[0].v.length, mean = new Array(n).fill(0); rows.forEach(o => o.v.forEach((x2, i) => { mean[i] += x2 / rows.length; }));
        const X = rows.map(o => o.v.map((x2, i) => x2 - mean[i])), comps = [];
        for (let c = 0; c < 3; c++) { let w = Array.from({ length:n }, () => Math.random() - .5);
          for (let it2 = 0; it2 < 40; it2++) { const sc = X.map(r => r.reduce((a, x2, i) => a + x2 * w[i], 0)); const nw = new Array(n).fill(0); X.forEach((r, j) => r.forEach((x2, i) => { nw[i] += x2 * sc[j]; }));
            comps.forEach(cv => { const d2 = nw.reduce((a, x2, i) => a + x2 * cv[i], 0); nw.forEach((_, i) => { nw[i] -= d2 * cv[i]; }); }); const nn = Math.hypot(...nw) || 1; w = nw.map(x2 => x2 / nn); }
          comps.push(w); }
        const pts = X.map(r => comps.map(cv => r.reduce((a, x2, i) => a + x2 * cv[i], 0))), mx = Math.max(1e-6, ...pts.flat().map(Math.abs));
        rows.forEach((o, j) => { o.q.meaning = pts[j].map(x2 => x2 / mx * 1.25); });
        const got = new Set(rows.map(o => o.q));
        hubsP.forEach(h => { const m = rows.filter(o => o.q.k === h.k); h.meaning = m.length ? [0, 1, 2].map(i => m.reduce((a, o) => a + o.q.meaning[i], 0) / m.length * 1.15) : h.brain.map(x2 => x2 * 1.6); });
        P.forEach((q, i) => { if (q.hub || got.has(q)) return; if (i < NM) q.meaning = q.brain.map(x2 => x2 * 1.9); else { const r2 = rnd(), rr = 1.5 + R() * 1.4; q.meaning = r2.map(x2 => x2 * rr); } q.cs.meaning = q.c; });
        rows.forEach(o => { o.q.cs.meaning = o.q.k; });
        meanDone = true; card(tr('{} memories placed by meaning').replace('{}', rows.length), tr('Memories that mean similar things sit close together. Other dots wait around the edge.')); }
      setShape('meaning', b);
    }
    $('grow').onclick = () => { shut(); home(); sel = pop = hits = null; card(); grow = 0; dirty = true; };
    $('fly').onclick = () => { shut(); sel = null; hits = null; card(); dirty = true; startTour(); };
    $('recent').onclick = () => { shut(); home(); pop = sel = null; only = -1; offRows(); grow = 1; const l = P.slice(NA, NM).filter(p => p.it.recent); hits = l.length ? new Set(l) : null; dirty = true;
      const top = l.slice().sort((a, b) => (b.it.last || b.it.saved) - (a.it.last || a.it.saved)).slice(0, 6); if (top[0]) wave(top[0]);
      card(l.length ? tr('{} things used or added lately').replace('{}', l.length.toLocaleString()) : tr('Nothing used in the last week'), l.length ? tr('Tap one to read it') : tr('Dots light up here after Atlas uses them.'), top);
      // idea 26 (Dec 24 2026): just what was touched today
      const mid = new Date(); mid.setHours(0, 0, 0, 0); const td = P.slice(NA, NM).filter(p => Math.max(p.it.last || 0, p.it.saved || 0) >= +mid);
      if (td.length) { const tb = el('button', tr('Only today') + ' · ' + td.length, $('card')); tb.type = 'button'; tb.className = 'ab-today'; tb.onclick = () => { hits = new Set(td); dirty = true; card(tr('{} things touched today').replace('{}', td.length), tr('Tap one to read it'), td.slice(0, 8)); }; } };
    let pn = ''; function panel(n, h){ if (!$('mem').hidden) closeMem(); const pd = $('panel'); if (pn === n) { pd.hidden = true; pn = ''; return; } pn = n; pd.hidden = false; h(pd); }
    // Dec 24 2026 (idea 101): a 20 second video of the brain growing, made in the browser and saved as a file (nothing is uploaded)
    // idea 85: tilt to turn (on iPhone the browser asks first)
    let tiltOn = null;
    function tilt(on){
      if (tiltOn) { window.removeEventListener('deviceorientation', tiltOn); tiltOn = null; }
      if (!on) return;
      const go = () => { let g0 = null; tiltOn = e => { if (e.gamma == null) return; if (g0 == null) g0 = e.gamma; if (!ptrs.size && !sel) { Z.yaw = (e.gamma - g0) * .035; Z.pitch = Math.max(-1, Math.min(1, ((e.beta || 45) - 45) * .02)); idle = performance.now(); } }; on && window.addEventListener('deviceorientation', tiltOn); };
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then(r => { if (r === 'granted') go(); else opt2['Tilt to turn'] = false; }).catch(() => { opt2['Tilt to turn'] = false; });
      else go();
    }
    offs.push(() => tilt(false));
    // idea 89: a phone low on battery gets the light picture and no auto spin
    if (navigator.getBattery) navigator.getBattery().then(bt => { const chk = () => { if (dead) return; if (bt.level < .2 && !bt.charging) { opt2['Auto spin'] = false; if (!opt2['Light mode']) { opt2['Light mode'] = true; opt2.Trails = false; Q = .7; size(); dirty = true; } } }; chk(); bt.addEventListener('levelchange', chk); offs.push(() => bt.removeEventListener('levelchange', chk)); }).catch(() => {});
    let rec = null;
    $('video').onclick = () => {
      if (rec) return rec.stop();
      const C2 = document.createElement('canvas'), sc = Math.min(1, 1280 / W, 720 / H); C2.width = Math.round(W * sc) & ~1; C2.height = Math.round(H * sc) & ~1;
      const g = C2.getContext('2d'); if (!C2.captureStream || !window.MediaRecorder) { card(tr('This browser can’t record video'), tr('Try Chrome or Edge on a computer.')); return; }
      const types = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], type = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
      const mr = new MediaRecorder(C2.captureStream(30), type ? { mimeType:type, videoBitsPerSecond:6e6 } : undefined), parts = [];
      const vb = $('video'), dayLab = new Intl.DateTimeFormat('en-US', { month:'long', day:'numeric', year:'numeric', timeZone:'Africa/Cairo' }).format(new Date());
      const sub = [[cnt('memory'), 'memories'], [cnt('skill'), 'skills'], [cnt('agent'), 'agents'], [cnt('source'), 'knowledge sources']].map(([n, w]) => n.toLocaleString() + ' ' + tr(w)).join(' · ');
      mr.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
      mr.onstop = () => { const blob = new Blob(parts, { type:mr.mimeType || 'video/webm' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = 'atlas-brain-' + keyFmt.format(new Date()) + (/mp4/.test(mr.mimeType) ? '.mp4' : '.webm'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        vb.textContent = tr('Video'); vb.classList.remove('on'); card(tr('Video saved'), tr('It is in your downloads. It plays in Chrome, Edge and most phones.')); };
      reset(); $('panel').hidden = true; opt2['Auto spin'] = true; grow = 0; dirty = true;
      const t0 = performance.now();
      rec = { draw(){ g.fillStyle = '#000'; g.fillRect(0, 0, C2.width, C2.height); g.drawImage($('gl'), 0, 0, C2.width, C2.height); g.drawImage(ov, 0, 0, C2.width, C2.height);
          const fs = Math.round(C2.height / 24); g.fillStyle = '#eef1f6'; g.font = '700 ' + fs + 'px "Space Grotesk",Inter,sans-serif'; g.fillText(tr('Atlas’s brain'), fs, C2.height - fs * 2.1);
          g.fillStyle = '#9aa3b5'; g.font = '500 ' + Math.round(fs * .62) + 'px Inter,sans-serif'; g.fillText(dayLab + ' · ' + sub, fs, C2.height - fs * 1.1);
          const left = Math.max(0, 20 - Math.floor((performance.now() - t0) / 1000)); vb.textContent = tr('Stop') + ' · ' + left + 's'; if (left <= 0) rec.stop(); },
        stop(){ const r = rec; rec = null; if (r && mr.state !== 'inactive') mr.stop(); } };
      vb.classList.add('on'); mr.start(500); card();
    };
    $('stats').onclick = () => panel('stats', d => { const mx = Math.max(1, ...areaCount); d.innerHTML = AREAS.map((a, k) => '<div><b>' + esc(tr(a[1])) + '</b><span>' + areaCount[k].toLocaleString() + '</span></div><u><i style="width:' + Math.max(2, Math.round(Math.sqrt(areaCount[k] / mx) * 100)) + '%;background:' + a[3] + '"></i></u>').join('') + '<p>' + esc(tr('Bars use a square-root scale, so small areas still show.')) + '</p>'; });
    let drawSet = function (d){ d.innerHTML = ''; for (const k in opt2) { const r = document.createElement('div'), b = document.createElement('button'); b.type = 'button'; r.append(tr(k), b); b.textContent = tr(opt2[k] ? 'on' : 'off');
      b.onclick = () => { opt2[k] = !opt2[k]; if (k === 'Light mode') { Q = opt2[k] ? .7 : 1; if (opt2[k]) opt2.Trails = false; size(); dirty = true; } if (k === 'Tilt to turn') tilt(opt2[k]); if (k === 'Headset view') headset(opt2[k]); if (k === 'Read the tour aloud' && !opt2[k] && window.speechSynthesis) speechSynthesis.cancel(); if (k === 'One hand') stage.classList.toggle('onehand', opt2[k]); if (k === 'Wall display') wall(opt2[k]); if (k === 'Next to the chat') { root.classList.toggle('split', opt2[k]); if (opt.split) opt.split(opt2[k]); setTimeout(size, 50); } if (k === 'Sound' && opt2[k]) tone(520); drawSet(d); }; d.appendChild(r); }
      const p = document.createElement('p'); p.textContent = tr('Light mode draws fewer dots and a smaller picture, so phones stay smooth.'); d.appendChild(p); }
    $('set').onclick = () => panel('set', drawSet);
    // ideas 30, 31, 32: same thing saved twice, memories not used in 60 days, and thin areas
    const words = t => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2));
    function tidyLists(){
      const mems = P.slice(NA, NM).filter(q => q.it.type === 'memory' || q.it.type === 'skill'), ws = mems.map(q => words(q.it.text || q.t)), dup = [];
      for (let i = 0; i < mems.length; i++) for (let j = i + 1; j < mems.length; j++) { if (mems[i].it.type !== mems[j].it.type) continue; const a = ws[i], b = ws[j]; if (a.size < 3 || b.size < 3) continue; let n = 0; a.forEach(w => { if (b.has(w)) n++; }); const sc = n / (a.size + b.size - n); if (sc >= .55) dup.push([mems[i], mems[j], sc]); }
      const old = P.slice(NA, NM).filter(q => q.it.type === 'memory' && now - (q.it.last || q.it.saved || now) > 60 * 864e5);
      const thin = AREAS.map((a, k) => ({ k, n:P.slice(NA, NM).filter(q => q.k === k && (q.it.type === 'memory' || q.it.type === 'skill')).length })).filter(o => o.n < 5);
      return { dup:dup.sort((a, b) => b[2] - a[2]).slice(0, 8), old, thin };
    }
    $('tidy').onclick = () => panel('tidy', d => { const L2 = tidyLists(); d.innerHTML = '';
      const h = (t, sub) => { const e = el('h3', t, d); if (sub) el('p', sub, d); return e; }, row = (t, fn, tag) => { const b = el('button', t, el('div', null, d)); b.type = 'button'; b.className = 'trow'; if (tag) el('em', tag, b); b.onclick = fn; return b; };
      // idea 46: memories past their end date
      const td2 = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date()), exp = P.slice(NA, NM).filter(q => q.it.type === 'memory' && q.it.row && q.it.row.expires_on && q.it.row.expires_on < td2);
      if (exp.length) { h(tr('Past their end date'), tr('Atlas no longer uses these. Open one to give it a new date or forget it.')); exp.slice(0, 8).forEach(q => row(short(q.t, 56), () => pick(q))); }
      // idea 67 (Dec 24 2026): this week's new memories, to keep or open and forget
      const RK = 'ab-reviewed', seen2 = (() => { try { return new Set(JSON.parse(localStorage.getItem(RK) || '[]')); } catch (_) { return new Set(); } })();
      const wk = P.slice(NA, NM).filter(q => q.it.type === 'memory' && q.it.saved > now - 7 * 864e5 && !seen2.has(q.it.id));
      if (wk.length) { h(tr('New this week'), tr('Open one to edit or forget it, or keep them all.')); wk.slice(0, 8).forEach(q => row(short(q.t, 56), () => pick(q)));
        row(tr('Keep these'), () => { wk.forEach(q => seen2.add(q.it.id)); try { localStorage.setItem(RK, JSON.stringify([...seen2].slice(-400))); } catch (_) {} $('tidy').click(); $('tidy').click(); }, '✓'); }
      h(tr('Saved twice'), L2.dup.length ? tr('These say nearly the same thing. Open one to edit or forget it.') : tr('Nothing saved twice.'));
      L2.dup.forEach(([a, b]) => { row(short(a.t, 50), () => pick(a)); row(short(b.t, 50), () => pick(b), Math.round(L2.dup.find(x2 => x2[0] === a)[2] * 100) + '%');
        if (a.it.type === 'memory' && opt.edit && opt.forget) row(tr('Merge these two'), () => { pick(a); editMem(a, b, a.it.text.length >= b.it.text.length ? a.it.text : b.it.text); }, '⇄'); });
      h(tr('Not used in 60 days'), L2.old.length ? '' : tr('Every memory was used or saved in the last 60 days.'));
      L2.old.slice(0, 10).forEach(q => row(short(q.t, 56), () => pick(q)));
      h(tr('Thin areas'), L2.thin.length ? tr('Areas with few memories and skills. Teach Atlas about them in a chat.') : tr('Every area has at least 5 memories or skills.'));
      L2.thin.forEach(o => row(tr(AREAS[o.k][1]) + ' · ' + o.n, () => opt.act ? opt.act('teach', { area:tr(AREAS[o.k][1]) }) : null, tr('Teach me')));
      if (L2.dup.length) { hits = new Set(L2.dup.flatMap(x2 => [x2[0], x2[1]])); dirty = true; }
    });
    // idea 96 (Dec 24 2026): one tap shows everything Atlas keeps about each project
    const PROJ = [['ClearPath', /clear\s?path/i], ['Courses', /course|lesson|module|student|playbook/i], ['Hire a Team', /hire a team|outsourc|client work/i], ['My deals', /\bdeals?\b|seller|buyer|wholesal|michigan|fsbo/i], ['Portal and Atlas', /portal|atlas|amrabdelgawad\.site/i], ['SynQara clients', /synqara|imelda|\bmel\b/i]];
    $('proj').onclick = () => panel('proj', d => { d.innerHTML = ''; el('h3', tr('Projects'), d); el('p', tr('Tap one to light up everything Atlas keeps about it.'), d);
      const pts = P.slice(NA, NM).filter(q => q.it.type === 'memory' || q.it.type === 'skill');
      let any = 0; PROJ.forEach(([n, re]) => { const m = pts.filter(q => re.test((q.it.text || '') + ' ' + (q.it.title || '') + ' ' + (q.t || ''))); if (!m.length) return; any++; const b = el('button', tr(n), el('div', null, d)); b.type = 'button'; b.className = 'trow'; el('em', String(m.length), b);
        b.onclick = () => { hits = new Set(m); dirty = true; [...d.querySelectorAll('.plist')].forEach(x => x.remove()); const box = document.createElement('div'); box.className = 'plist'; box.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin:2px 0 10px 14px'; b.parentNode.after(box); m.slice(0, 8).forEach(q => { const r = el('button', short(q.t, 56), box); r.type = 'button'; r.className = 'trow'; r.onclick = () => pick(q); }); }; });
      if (!any) el('p', tr('Nothing saved about these projects yet.'), d);
    });
    // idea 23: drag back through time and watch the brain as it was
    const firstDay = Math.min(...items.map(it => it.saved || now).filter(Boolean)), span = Math.max(864e5, now - firstDay);
    $('time').onclick = () => { const sl = $('slider'); sl.hidden = !sl.hidden; $('time').classList.toggle('on', !sl.hidden); if (sl.hidden) { upTo = 0; dirty = true; } else drawTime(); };
    function drawTime(){ const v = +$('range').value, t = firstDay + span * v / 1000; upTo = v >= 1000 ? 0 : t; $('rlab').textContent = v >= 1000 ? tr('Today') : dayFmt.format(new Date(t)); dirty = true; }
    $('range').oninput = drawTime;
    // idea 36: say what to find
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) { const mb = $('mic'); mb.hidden = false; mb.onclick = () => { const r = new SR(); r.lang = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US'; r.interimResults = false; mb.classList.add('on');
      r.onresult = e => { const t = String(e.results[0][0].transcript || '').replace(/\b(show|find|open|me|my|the|please|search|for)\b/gi, ' ').replace(/\s+/g, ' ').trim(); $('q').value = t; $('chat').requestSubmit(); };
      r.onend = () => mb.classList.remove('on'); r.onerror = () => mb.classList.remove('on'); try { r.start(); } catch (_) { mb.classList.remove('on'); } }; }
    // idea 37: saved views; idea 39: a picture of the brain
    // idea 38 (Dec 25 2026): the tour can be read aloud with the browser's own voice (free); the cloned voice needs the voice PC
    function say(t){ if (!opt2['Read the tour aloud'] || !window.speechSynthesis || !t) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = 1; u.lang = document.documentElement.lang === 'ar' ? 'ar' : 'en-US'; speechSynthesis.speak(u); } catch (_) {} }
    // idea 111 (Dec 25 2026): side-by-side view for any phone headset (cardboard style), no VR set needed
    let eyeCam = null; const eyeV = new THREE.Vector2();
    function stereo(){ if (!eyeCam) eyeCam = cam.clone(); rdr.getSize(eyeV); const hw = eyeV.x / 2, hh = eyeV.y, sep = .03 * C.d, cr = [Math.cos(C.yaw), 0, -Math.sin(C.yaw)], k2 = 1.7, px0 = U.px.value, f0 = [U.focus.value, U.far.value, U.ap.value]; U.px.value = px0 * 1.2; U.focus.value = U.far.value = C.d * k2; U.ap.value = 2;
      for (const s of [-1, 1]) { eyeCam.copy(cam); eyeCam.clearViewOffset(); eyeCam.aspect = hw / hh; eyeCam.updateProjectionMatrix();
        eyeCam.position.set(C.l[0] + (cam.position.x - C.l[0]) * k2 + cr[0] * sep * s, C.l[1] + (cam.position.y - C.l[1]) * k2, C.l[2] + (cam.position.z - C.l[2]) * k2 + cr[2] * sep * s); eyeCam.lookAt(C.l[0] + cr[0] * sep * s, C.l[1], C.l[2] + cr[2] * sep * s); eyeCam.updateMatrixWorld();
        // each eye goes through the same glow as the normal view, then is drawn into its half of the screen
        rdr.setRenderTarget(rS); rdr.clear(); rdr.render(scene, eyeCam); mTrail.uniforms.a.value = rS.texture; mTrail.uniforms.b.value = rB.texture; mTrail.uniforms.k.value = 0; run(mTrail, rA);
        blur(rA, b1t, b1); blur(b1, b2t, b2); mOut.uniforms.a.value = rA.texture; mOut.uniforms.b.value = b1.texture; mOut.uniforms.c.value = b2.texture;
        const x0 = s < 0 ? 0 : hw; rdr.setRenderTarget(null); rdr.setViewport(x0, 0, hw, hh); rdr.setScissor(x0, 0, hw, hh); rdr.setScissorTest(true); run(mOut, null); rdr.setScissorTest(false); }
      U.px.value = px0; [U.focus.value, U.far.value, U.ap.value] = f0; rdr.setViewport(0, 0, eyeV.x, eyeV.y); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, W, H); }
    function headset(on){ stage.classList.toggle('headset', on); if (on) { tilt(true); opt2['Tilt to turn'] = true;  try { root.requestFullscreen && root.requestFullscreen().catch(() => {}); screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (_) {} }
      else { try { document.fullscreenElement && document.exitFullscreen(); } catch (_) {} } }
    on(root, 'click', e => { if (opt2['Headset view'] && e.target && e.target.id === 'ab-gl') { opt2['Headset view'] = false; headset(false); } });
    // idea 117 (Dec 25 2026): a large poster picture to print anywhere, with a caption
    function poster(){ const lim = 6000 / Math.max(W, H); POSTER = Math.max(1, Math.min(4, lim, (devicePixelRatio || 1) * 2)); size(); let n = 0;
      rec = { draw(){ if (++n < 3) return; rec = null; const gl2 = $('gl'), w = gl2.width, h = gl2.height, cap = Math.round(h * .09), C2 = document.createElement('canvas'); C2.width = w; C2.height = h + cap; const g = C2.getContext('2d');
        g.fillStyle = '#000'; g.fillRect(0, 0, w, h + cap); g.drawImage(gl2, 0, 0); g.drawImage(ov, 0, 0, w, h); g.fillStyle = '#fff'; g.font = '600 ' + Math.round(cap * .34) + 'px "Space Grotesk",Inter,sans-serif'; g.fillText(tr('Atlas brain'), cap * .5, h + cap * .48);
        g.fillStyle = '#9aa3b5'; g.font = '500 ' + Math.round(cap * .2) + 'px Inter,sans-serif'; g.fillText(dayFmt.format(new Date()) + ' · ' + (NM - NA).toLocaleString() + ' ' + tr('things Atlas keeps'), cap * .5, h + cap * .8);
        POSTER = 0; size();
        C2.toBlob(b => { if (!b) return card(tr('Couldn’t make the poster'), tr('Try again with Light mode off.')); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'atlas-brain-poster-' + keyFmt.format(new Date()) + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); card(tr('Poster saved'), tr('It is in your downloads, sized to print. Any print shop can print it.')); }, 'image/png'); }, stop(){} }; }
    // ideas 40 and 116 (Dec 25 2026): a read-only copy of chosen areas, saved as one file. Nothing goes online; you choose who gets the file.
    function snapshot(){ const PRIV = new Set(['you', 'life', 'work', 'deals']); const d = $('panel'); d.hidden = false; d.innerHTML = '';
      el('h3', tr('Read-only copy to share'), d); el('p', tr('Pick the areas to include. Private areas start unticked. The file opens in any browser and holds only names, no links into Atlas.'), d);
      const picks = AREAS.map((a, k) => { const r = el('label', null, d); r.className = 'trow'; const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !PRIV.has(a[0]) && areaCount[k] > 0; r.prepend(cb); r.append(' ' + tr(a[1]) + ' · ' + areaCount[k]); return cb; });
      const ti = document.createElement('input'); ti.className = 'ed'; ti.placeholder = tr('Title, for example Our sales playbook'); d.appendChild(ti);
      const go = el('button', tr('Save the copy'), el('div', null, d)); go.type = 'button'; go.className = 'trow';
      const pickData = () => AREAS.map((a, k) => picks[k].checked ? k : -1).filter(k => k >= 0).map(k => ({ n:tr(AREAS[k][1]), c:AREAS[k][3], d:tr(AREAS[k][2]), it:items.filter(it => it.k === k && it.type !== 'refpage' && it.type !== 'agent').slice(0, 120).map(it => [String(it.title || '').slice(0, 140), tr(it.tag || '')]) }));
      // Dec 26 2026: or a link that ends by itself (1 hour, 24 hours or a week); the brain stays private, only these titles go in the link
      if (opt.share) {
        const row = el('div', null, d); row.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.1)'; const hs = document.createElement('select'); hs.className = 'ed'; hs.style.margin = '0'; hs.setAttribute('aria-label', tr('How long the link works'));
        [[1, tr('Link works for 1 hour')], [24, tr('Link works for 24 hours')], [168, tr('Link works for a week')]].forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; if (v === 24) o.selected = true; hs.appendChild(o); }); row.appendChild(hs);
        const mk = el('button', tr('Make a link to share'), row); mk.type = 'button'; mk.className = 'trow';
        const out = el('div', null, d); out.style.cssText = 'display:block;margin-top:6px';
        mk.onclick = async () => { const data = pickData(); if (!data.length) return card(tr('Pick at least one area')); mk.disabled = true; mk.textContent = tr('Making the link…');
          try { const r = await opt.share({ title:ti.value.trim() || tr('Atlas brain'), hours:+hs.value, areas:data }); if (!r || !r.url) throw new Error(r && r.error || 'share');
            out.innerHTML = ''; const inp = document.createElement('input'); inp.className = 'ed'; inp.readOnly = true; inp.value = r.url; inp.style.width = '100%'; out.appendChild(inp); inp.select();
            try { await navigator.clipboard.writeText(r.url); card(tr('Link copied'), tr('It works until {}. Anyone with the link can see the titles you picked.').replace('{}', new Date(r.exp).toLocaleString())); } catch (_) { card(tr('Link ready'), tr('Copy it from the box. It works until {}.').replace('{}', new Date(r.exp).toLocaleString())); }
            listLinks(); } catch (e) { card(tr('Couldn’t make the link'), tr('Try again in a minute.')); }
          mk.disabled = false; mk.textContent = tr('Make a link to share'); };
        const lw = el('div', null, d); lw.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-top:8px';
        const listLinks = async () => { if (!opt.shares) return; let r; try { r = await opt.shares(); } catch (_) { return; } lw.innerHTML = ''; const L = (r && r.items) || []; if (!L.length) return;
          el('h4', tr('Links still open'), lw); L.forEach(x => { const li = el('div', null, lw); li.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:#c9cfdb'; li.append((x.title || tr('Atlas brain')) + ' · ' + tr('until {}').replace('{}', new Date(x.exp).toLocaleString()) + ' ');
            const sb = el('button', tr('End now'), li); sb.type = 'button'; sb.onclick = async () => { sb.disabled = true; try { await opt.stopShare(x.id); } catch (_) {} listLinks(); }; }); };
        listLinks();
      }
      go.onclick = () => { const data = pickData(); if (!data.length) return card(tr('Pick at least one area'));
        const title = ti.value.trim() || tr('Atlas brain'), esc2 = t => String(t).replace(/[&<>"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[ch]);
        const html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc2(title) + '</title><style>body{margin:0;background:#000;color:#eef1f6;font:15px/1.5 Inter,system-ui,sans-serif}canvas{display:block;width:100%;height:46vh}main{max-width:900px;margin:0 auto;padding:16px 20px 60px}h1{font-size:28px;margin:0 0 4px}.a{margin:22px 0;padding:14px 16px;border-radius:14px;background:#0b0d12;border-left:4px solid var(--c)}.a h2{margin:0;font-size:18px;color:var(--c)}.a p{margin:2px 0 10px;color:#9aa3b5}.a li{margin:3px 0}.a small{color:#8b93a5}</style></head><body><canvas id="c"></canvas><main><h1>' + esc2(title) + '</h1><p style="color:#9aa3b5">' + esc2(new Date().toLocaleDateString()) + '</p>' +
          data.map(a => '<section class="a" style="--c:' + a.c + '"><h2>' + esc2(a.n) + ' · ' + a.it.length + '</h2><p>' + esc2(a.d) + '</p><ul>' + a.it.map(x => '<li>' + esc2(x[0]) + (x[1] ? ' <small>' + esc2(x[1]) + '</small>' : '') + '</li>').join('') + '</ul></section>').join('') +
          '</main><script>const D=' + JSON.stringify(data.map(a => [a.c, a.it.length])).replace(/</g, '\\u003c') + ';const c=document.getElementById("c"),g=c.getContext("2d");let P=[];function sz(){c.width=c.clientWidth*devicePixelRatio;c.height=c.clientHeight*devicePixelRatio;P=[];D.forEach(([col,n],k)=>{const a=k/D.length*6.283;for(let i=0;i<Math.max(20,n*3);i++){const r=Math.random()*.16+.04,t=Math.random()*6.283;P.push({x:.5+Math.cos(a)*.24+Math.cos(t)*r,y:.5+Math.sin(a)*.3+Math.sin(t)*r*1.2,c:col,s:Math.random()*1.6+.4,p:Math.random()*6})}})}sz();addEventListener("resize",sz);(function f(t){g.clearRect(0,0,c.width,c.height);for(const p of P){g.globalAlpha=.5+.4*Math.sin(t/900+p.p);g.fillStyle=p.c;g.beginPath();g.arc(p.x*c.width,p.y*c.height,p.s*devicePixelRatio,0,6.283);g.fill()}requestAnimationFrame(f)})(0)<\/script></body></html>';
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type:'text/html' })); a.download = (title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'atlas-brain') + '.html'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        d.hidden = true; card(tr('Copy saved'), tr('It is in your downloads. It goes nowhere unless you send it.')); }; }
    const VKEY = 'ab-views', views = () => { try { return JSON.parse(localStorage.getItem(VKEY) || '[]'); } catch (_) { return []; } };
    function viewName(){ return [only >= 0 ? tr(AREAS[only][1]) : tr('Everything'), tr(shape), $('q').value.trim()].filter(Boolean).join(' · '); }
    function applyView(v){ reset(); const tb = [...tabs.children].find(b => b.dataset && b.dataset.s === v.shape); if (v.shape && v.shape !== 'brain' && tb) setShape(v.shape, tb); if (v.only >= 0) { only = v.only; offRows(); }
      if (v.q) { $('q').value = v.q; $('chat').requestSubmit(); } dirty = true; }
    // idea 110 (Dec 24 2026): the picture brain can become the Brain button's picture in Atlas (kept in this browser)
    function logoOffer(){ if (dead || shape !== 'picture') return; card(tr('Your picture as a brain'), tr('Use it as the picture on Atlas’s Brain button?')); const bb = el('button', tr('Use as Atlas logo'), $('card')); bb.type = 'button'; bb.className = 'ab-today';
      bb.onclick = () => { const C2 = document.createElement('canvas'); C2.width = C2.height = 96; const g = C2.getContext('2d'), gl2 = $('gl'), sq = Math.min(gl2.width, gl2.height);
        rec = { draw(){ rec = null; g.fillStyle = '#000'; g.fillRect(0, 0, 96, 96); g.drawImage(gl2, (gl2.width - sq) / 2, (gl2.height - sq) / 2, sq, sq, 0, 0, 96, 96); try { localStorage.setItem('ab-logo', C2.toDataURL('image/png')); card(tr('Saved as your Atlas logo'), tr('It shows on the Brain button.')); if (opt.onLogo) opt.onLogo(); } catch (_) { card(tr('Couldn’t save the picture'), tr('This browser is out of room for it.')); } } }; }; }
    function picture(){ const C2 = document.createElement('canvas'); C2.width = $('gl').width; C2.height = $('gl').height; const g = C2.getContext('2d');
      rec = { draw(){ g.fillStyle = '#000'; g.fillRect(0, 0, C2.width, C2.height); g.drawImage($('gl'), 0, 0, C2.width, C2.height); g.drawImage(ov, 0, 0, C2.width, C2.height); rec = null;
        C2.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'atlas-brain-' + keyFmt.format(new Date()) + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); card(tr('Picture saved'), tr('It is in your downloads.')); }, 'image/png'); }, stop(){} }; }
    const setBase = drawSet;
    drawSet = d => { setBase(d);
      el('h3', tr('Saved views'), d); const vs = views();
      vs.forEach((v, i) => { const r = el('div', null, d), b = el('button', v.name, r); b.type = 'button'; b.className = 'trow'; b.onclick = () => applyView(v); const x2 = el('button', '×', r); x2.type = 'button'; x2.setAttribute('aria-label', tr('Remove')); x2.onclick = () => { const l = views(); l.splice(i, 1); localStorage.setItem(VKEY, JSON.stringify(l)); drawSet(d); }; });
      const sv = el('button', tr('Save this view'), el('div', null, d)); sv.type = 'button'; sv.className = 'trow'; sv.onclick = () => { const l = views(); l.push({ name:viewName(), shape, only, q:$('q').value.trim() }); localStorage.setItem(VKEY, JSON.stringify(l.slice(-8))); drawSet(d); };
      const pb = el('button', tr('Save a picture'), el('div', null, d)); pb.type = 'button'; pb.className = 'trow'; pb.onclick = picture;
      const pp = el('button', tr('Save a poster to print'), el('div', null, d)); pp.type = 'button'; pp.className = 'trow'; pp.onclick = poster;
      if (!BR) { const sc = el('button', tr('Save a read-only copy to share'), el('div', null, d)); sc.type = 'button'; sc.className = 'trow'; sc.onclick = snapshot; } };
    $('chat').onsubmit = e => { e.preventDefault(); shut(); const q = $('q').value.trim().toLowerCase(); home(); pop = sel = null; only = -1; offRows(); grow = 1; dirty = true; $('q').blur(); if (!q) { hits = null; return card(); }
      const words = q.split(/\s+/).filter(Boolean);
      const found = P.slice(0, NM).filter(p => { const it = p.it, hay = p.hub ? (p.t + ' ' + tr(AREAS[p.k][2])).toLowerCase() : (p._h || (p._h = [it.title, it.text, it.tag, it.group && it.group.join ? '' : it.group || '', (it.tags || []).join(' '), AREAS[p.k][1], tr(AREAS[p.k][1])].join(' ').toLowerCase())); return words.every(w => hay.includes(w)); });
      hits = new Set(found);
      // idea 35 (Dec 24 2026): memories close in meaning to the best match light up too, from Atlas's meaning vectors
      if (opt.vectors) { const seed = found.find(m => m.it && m.it.type === 'memory'); if (seed) (VEC || (VEC = Promise.resolve(opt.vectors()).catch(() => ({})))).then(vs => { const a = vs[seed.it.id]; if (!a || dead || !hits) return; const na = Math.hypot(...a) || 1;
        const near = P.slice(NA, NM).filter(m => m !== seed && m.it.type === 'memory' && vs[m.it.id]).map(m => { const b2 = vs[m.it.id]; let d2 = 0; for (let i = 0; i < a.length; i++) d2 += a[i] * b2[i]; return [m, d2 / (na * (Math.hypot(...b2) || 1))]; }).filter(o => o[1] > .78 && !hits.has(o[0])).sort((x2, y2) => y2[1] - x2[1]).slice(0, 6);
        if (near.length) { near.forEach(o => hits.add(o[0])); dirty = true; const c = $('card'); if (!c.hidden) { el('h3', tr('Close in meaning'), c); const u = el('ul', null, c); near.forEach(([m]) => { const bb = el('button', short(m.t, 70), el('li', null, u)); bb.type = 'button'; bb.onclick = () => pick(m); }); } } }); }
      const named = found.filter((m, n, l) => !m.it || m.it.type !== 'refpage' || l.findIndex(o => o.t === m.t) === n);
      const list = named.sort((a, b) => (b.hub - a.hub) || ((a.it && a.it.type === 'refpage') - (b.it && b.it.type === 'refpage')) || b.use - a.use).slice(0, 7);
      card(found.length ? tr('{} found').replace('{}', found.length.toLocaleString()) : tr('Nothing found'), found.length ? tr('Tap one to jump to it') : tr('Try: Slack, seller, course, invoice'), list); };
    const ptrs = new Map(); let moved = 0, pinch = 0; const zoom = d => { Z.d = Math.max(.45, Math.min(base() * 2, d)); };
    ov.onpointerdown = e => { ov.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 1) moved = 0; pinch = 0; if (tour) { tour = null; Z.yaw = C.yaw; Z.pitch = C.pitch; Z.d = C.d; } };
    const rect = () => ov.getBoundingClientRect();
    const find = (X, Y, rad) => { let best = null, bd = rad; for (let i = 0; i < NM; i++) { const p = P[i]; if (p.born > grow || (only >= 0 && p.k !== only)) continue; const s = proj(p.p), d = Math.hypot(s.X - X, s.Y - Y) - (p.hub ? 10 : p.it.type === 'agent' ? 4 : 0); if (s.z && d < bd) { bd = d; best = p; } } return best; };
    let hovT = 0; ov.onpointerleave = () => { hov = null; };
    ov.onpointermove = e => { const o = ptrs.get(e.pointerId), b = rect(); if (!o) { if (e.pointerType === 'mouse' && e.timeStamp - hovT > 50) { hovT = e.timeStamp; hov = find(e.clientX - b.left, e.clientY - b.top, 12); ov.style.cursor = hov ? 'pointer' : ''; } return; } hov = null; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size > 1) { const [a, c2] = [...ptrs.values()], d = Math.hypot(a[0] - c2[0], a[1] - c2[1]); if (pinch) zoom(Z.d * pinch / d); pinch = d; moved = 99; } else { Z.yaw -= dx * .007; Z.pitch = Math.max(-1.3, Math.min(1.3, Z.pitch + dy * .007)); } };
    ov.onpointerup = ov.onpointercancel = e => { ptrs.delete(e.pointerId); pinch = 0; idle = performance.now(); if (e.type !== 'pointerup' || moved > 8) return; const b = rect();
      const best = find(e.clientX - b.left, e.clientY - b.top, e.pointerType === 'mouse' ? 14 : 24);
      if (best) pick(best); else { if (hits) { hits = null; dirty = true; } if (sel) { shut(); sel = null; dirty = true; } card(); home(); } };
    function reset(){ shut(); only = -1; hits = sel = pop = null; offRows(); card(); $('panel').hidden = true; pn = ''; $('q').value = ''; grow = 1; dirty = true; setShape('brain', tabs.firstChild); }
    $('reset').onclick = reset;
    function close(){ if (dead) return; dead = true; AREAS.forEach((a, i) => { a[1] = AREAS0[i][1]; a[2] = AREAS0[i][2]; }); cancelAnimationFrame(raf); offs.forEach(f => f()); owned.forEach(o => { try { o.dispose(); } catch (_) {} }); try { rdr.dispose(); rdr.forceContextLoss(); } catch (_) {} root.remove(); if (AB.live === api) AB.live = null; if (opt.onClose) opt.onClose(); }
    if (opt.onClose) $('back').onclick = close;
    on(window, 'keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); if (!$('mem').hidden) closeMem(); else if (sel || hits || only >= 0 || !$('panel').hidden) reset(); else if (opt.onClose) close(); } else if (e.key === '/' && document.activeElement !== $('q')) { e.preventDefault(); $('q').focus(); }
      // idea 58: arrows move between memories, E edits, F forgets
      else if (sel && !sel.hub && !$('mem').hidden && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const fam = family(sel), i = fam.indexOf(sel);
        if (e.key === 'ArrowRight' && fam[i + 1]) { e.preventDefault(); pick(fam[i + 1]); } else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); pick(fam[i - 1]); }
        else if (sel.it.type === 'memory' && opt.edit && (e.key === 'e' || e.key === 'E')) { e.preventDefault(); editMem(sel); } else if (sel.it.type === 'memory' && opt.forget && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); forgetMem(sel); } } }, true);
    on(ov, 'wheel', e => { e.preventDefault(); tour = null; idle = performance.now(); zoom(Z.d * Math.exp(e.deltaY * .0014)); }, { passive:false });
    raf = requestAnimationFrame(frame);
    // a first ripple from whatever Atlas touched most lately
    const fresh = P.slice(NA, NM).filter(p => p.it.recent).sort((a, b) => (b.it.last || b.it.saved) - (a.it.last || a.it.saved))[0]; if (fresh) setTimeout(() => { if (!dead && !sel) { pop = fresh; popT = 0; wave(fresh); } }, 1800);
    // idea 27 (Dec 24 2026): agents that ran in the last two hours flash in turn when the brain opens
    { const ran = P.slice(NA, NM).filter(q => q.it.type === 'agent' && q.it.last && Date.now() - q.it.last < 2 * 36e5); ran.slice(0, 5).forEach((q, i) => setTimeout(() => { if (!dead && !sel && !hits) { pop = q; popT = 0; wave(q); } }, 4200 + i * 1700)); }
    if (opt.focus) setTimeout(() => focusOn(opt.focus), 900);
    if (opt.area >= 0 && opt.area < NA) setTimeout(() => { only = opt.area; offRows(); dirty = true; }, 400);
    if (opt.panel === 'tidy') setTimeout(() => $('tidy').click(), 700);
    if (opt.panel === 'stats') setTimeout(() => $('stats').click(), 700);
    if (opt.pick) setTimeout(() => { const p = P.find(q => q.it && String(q.it.id) === String(opt.pick)); if (p && !dead) pick(p); }, 1500);
    // ideas 102 to 105: switch between brains, and compare a student's progress with what the course brain holds
    if ($('brains')) $('brains').onclick = () => panel('brains', d => { d.innerHTML = ''; el('h3', tr('Brains'), d); el('p', tr('Each one shows a different set of what you keep, in the same view.'), d);
      opt.brains.forEach(([id, n, sub]) => { const bb = el('button', tr(n), el('div', null, d)); bb.type = 'button'; bb.className = 'trow'; if ((BR ? BR.id : 'atlas') === id) el('em', '✓', bb); else if (sub) el('em', tr(sub), bb); bb.onclick = () => { if ((BR ? BR.id : 'atlas') !== id) opt.openBrain(id); }; }); });
    if ($('cmp')) $('cmp').onclick = () => panel('cmp', d => { d.innerHTML = ''; el('h3', tr('Compare with a student'), d); el('p', tr('Bars show what share of each course the student has opened, next to how much the course brain holds.'), d);
      if (!BR.compare.length) { el('p', tr('No student progress saved yet.'), d); return; }
      BR.compare.forEach(st => { const bb = el('button', st.name, el('div', null, d)); bb.type = 'button'; bb.className = 'trow'; el('em', st.total + '%', bb);
        bb.onclick = () => { [...d.querySelectorAll('.cmp')].forEach(x2 => x2.remove()); const box = document.createElement('div'); box.className = 'cmp'; bb.parentNode.after(box);
          AREAS.forEach((a, k) => { const c = st.by[k]; if (c == null) return; const r = el('div', null, box); el('b', a[1], r); el('span', c + '%', r); const u = el('u', null, box), i2 = el('i', null, u); i2.style.width = Math.max(2, c) + '%'; i2.style.background = a[3]; });
          hits = new Set(P.slice(NA, NM).filter(q => (st.by[q.k] || 0) > 0)); dirty = true; }; }); });
    // ---------- fun round (Dec 24 2026)
    // idea 108: a soft tone when he picks a dot (only with Sound on in Settings)
    let actx = null;
    function tone(f){ if (!opt2.Sound) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const t0 = actx.currentTime, o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.05, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .7); o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + .75); } catch (_) {} }
    offs.push(() => { try { actx && actx.close(); } catch (_) {} });
    // ideas 106, 107: wall display (only the brain, spinning, full screen) and a screensaver after 3 quiet minutes; any touch or key brings the buttons back
    let wallAt = 0;
    function wall(on){ if (dead) return; stage.classList.toggle('wall', !!on); opt2['Wall display'] = !!on;
      if (on) { wallAt = performance.now(); closeMem(); $('panel').hidden = true; pn = ''; opt2['Auto spin'] = true; idle = 0; if (!phone && root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {}); }
      else if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {}); }
    const wake = () => { if (stage.classList.contains('wall') && performance.now() - wallAt > 1200) wall(false); };
    on(window, 'pointerdown', wake, true); on(window, 'keydown', wake, true);
    const saver = setInterval(() => { if (!dead && !stage.classList.contains('wall') && document.visibilityState === 'visible' && $('mem').hidden && performance.now() - idle > 180e3 && idle > 0) wall(true); }, 15e3);
    offs.push(() => clearInterval(saver));
    if (opt.wall) setTimeout(() => wall(true), 600);
    // idea 119: after 1 AM Cairo time the brain dims, until 6 AM
    const cairoH = () => +new Intl.DateTimeFormat('en-GB', { hour:'numeric', hourCycle:'h23', timeZone:'Africa/Cairo' }).format(new Date());
    const dim = () => { const h = cairoH(); stage.style.filter = h >= 1 && h < 6 ? 'brightness(.62)' : ''; }; dim();
    const dimT = setInterval(dim, 60e3); offs.push(() => clearInterval(dimT));
    // idea 109: seasonal looks, New Year fireworks and a Ramadan crescent
    { const md = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date()), mmdd = md.slice(5);
      const ny = mmdd >= '12-31' || mmdd <= '01-02', ram = md >= '2027-02-08' && md <= '2027-03-09';
      if (ram) { const c = el('div', '☾', stage); c.id = 'ab-season'; c.title = tr('Ramadan Kareem'); }
      if (ny && !still) { const fc = el('canvas', null, stage); fc.id = 'ab-fw'; const g = fc.getContext('2d'), parts = []; let t0 = 0;
        const sz = () => { fc.width = stage.clientWidth; fc.height = stage.clientHeight; }; sz();
        const burst = () => { const cx = fc.width * (.2 + Math.random() * .6), cy = fc.height * (.15 + Math.random() * .35), col = AREAS[Math.random() * AREAS.length | 0][3]; for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 3.2; parts.push({ x:cx, y:cy, vx:Math.cos(a) * v, vy:Math.sin(a) * v, l:1, col }); } };
        const step = ts => { if (dead) return; if (!t0) t0 = ts; const el2 = ts - t0; if (el2 < 6000 && Math.random() < .05) burst(); g.clearRect(0, 0, fc.width, fc.height);
          for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vy += .035; q.l -= .011; if (q.l > 0) { g.globalAlpha = q.l; g.fillStyle = q.col; g.fillRect(q.x, q.y, 2, 2); } }
          for (let i = parts.length - 1; i >= 0; i--) if (parts[i].l <= 0) parts.splice(i, 1);
          if (el2 < 9000 || parts.length) requestAnimationFrame(step); else fc.remove(); };
        burst(); requestAnimationFrame(step); setTimeout(() => { if (!dead && !sel) card(tr('Happy New Year'), tr('Atlas starts the year with {} things in its brain.').replace('{}', (NM - NA).toLocaleString())); }, 1500); } }
    // idea 120: what changed since the last visit lights up, once
    { const KEY = 'ab-last-visit', lastV = +localStorage.getItem(KEY) || 0; try { localStorage.setItem(KEY, String(Date.now())); } catch (_) {}
      if (lastV && !opt.focus && !opt.panel && !opt.wall) { const ch = P.slice(NA, NM).filter(q => Math.max(q.it.saved || 0, q.it.row && q.it.row.updated_at ? Date.parse(q.it.row.updated_at) || 0 : 0) > lastV);
        if (ch.length) setTimeout(() => { if (dead || sel || hits) return; hits = new Set(ch); dirty = true; card(tr(ch.length === 1 ? '1 thing changed since your last visit' : '{} things changed since your last visit').replace('{}', ch.length), tr('Tap one to read it.'), ch.slice(0, 6)); tone(600); }, 2600); } }
    // idea 115: badges in Stats (100 memories, first agent report, a 7 day streak of opening the brain)
    { const DK = 'ab-days', today = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
      let days = []; try { days = JSON.parse(localStorage.getItem(DK) || '[]'); } catch (_) {} if (!days.includes(today)) days.push(today); days = days.slice(-30); try { localStorage.setItem(DK, JSON.stringify(days)); } catch (_) {}
      let streak = 0; for (let d = new Date(today + 'T12:00:00Z'); days.includes(d.toISOString().slice(0, 10)); d = new Date(d - 864e5)) streak++;
      const mems = items.filter(it => it.type === 'memory').length, ran = items.some(it => it.type === 'agent' && it.row && +it.row.runs > 0);
      const badges = [[tr('100 memories'), mems >= 100, Math.min(mems, 100) + '/100'], [tr('First agent report'), ran, ''], [tr('7 day streak'), streak >= 7, Math.min(streak, 7) + '/7']];
      const st0 = $('stats').onclick; $('stats').onclick = () => { st0(); const d = $('panel'); if (d.hidden) return; el('h3', tr('Badges'), d); badges.forEach(([n, got, prog]) => { const r = el('div', null, d); r.className = 'badge' + (got ? ' got' : ''); el('b', (got ? '✓ ' : '') + n, r); el('span', got ? tr('Earned') : prog, r); }); }; }
    // idea 135 (Dec 25 2026): ask Atlas without leaving the brain; the answer shows here and lights what it used
    if (opt.ask && $('askat')) $('askat').onclick = () => { const q = $('q').value.trim(); if (!q) { $('q').focus(); return card(tr('Ask Atlas'), tr('Type your question in the box, then press Ask Atlas.')); } $('q').blur(); hits = null; dirty = true; card(tr('Atlas is answering…'), '“' + short(q, 120) + '”'); opt.ask(q); };
    function say(title, sub, list){ if (!dead) card(title, sub, list || []); }
    const api = { close, say, focus:focusOn, pick:id => { const p = P.find(q => q.it && q.it.id === id); if (p) pick(p); }, test:{ P, items, NA, proj, pick:p => pick(p), state:() => ({ shape, sel, hits, only }), view:(yaw, pitch, d, quiet) => { opt2['Auto spin'] = false; Z.yaw = C.yaw = yaw; Z.pitch = C.pitch = pitch; Z.d = C.d = d; if (quiet) { opt2['Area labels'] = false; popT = -1e9; pop = null; } } } };
    AB.live = api;
    return api;
  };
  function esc(s){ return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]); }

  const CSS = `#abRoot{position:fixed;inset:0;z-index:2147483000;background:#000;color:#eef1f6;overflow:hidden;font:13px/1.35 Inter,system-ui,-apple-system,Segoe UI,sans-serif;-webkit-font-smoothing:antialiased;text-align:left}
#abRoot *{box-sizing:border-box;margin:0;padding:0}
#abRoot button,#abRoot input{font:inherit;color:inherit;background:none;border:0}#abRoot button{cursor:pointer}
#abRoot button:focus-visible,#abRoot input:focus-visible,#abRoot label:focus-within{outline:2px solid var(--acc,#7db7ff);outline-offset:2px}
#ab-stage{position:absolute;inset:0;overflow:hidden}
#ab-gl,#ab-ov{position:absolute;inset:0;width:100%;height:100%;display:block}
#ab-ov{touch-action:none;cursor:grab}#ab-ov:active{cursor:grabbing}
#abRoot .ab-glass{background:rgba(12,14,20,.72);border:1px solid rgba(255,255,255,.11);border-radius:12px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
#ab-head{position:absolute;left:16px;top:14px;display:flex;gap:10px;align-items:flex-start;pointer-events:none;max-width:calc(100% - 520px)}
#ab-head h1{min-width:0}#ab-head small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ab-stage.tall #ab-head{max-width:calc(100% - 20px)}
#ab-back{pointer-events:auto;width:36px;height:36px;border-radius:10px;background:rgba(255,255,255,.08)!important;font-size:22px!important;line-height:1;color:#eef1f6}
#ab-back:hover{background:rgba(255,255,255,.18)!important}
#abRoot h1{font:700 22px/1.1 'Space Grotesk',system-ui,sans-serif;letter-spacing:-.01em;margin-top:4px}
#abRoot h1 small{display:block;font:500 12px Inter,system-ui,sans-serif;color:#8b93a5;margin-top:5px;letter-spacing:0}
#ab-top{position:absolute;right:18px;top:18px;display:flex;gap:6px;padding:4px}
#ab-top button{padding:7px 12px;border-radius:8px;font-weight:500;color:#cfd5e1;white-space:nowrap}#ab-top button.on{background:rgba(255,74,74,.16);color:#ff8a7a}
#ab-top button:hover,#ab-tabs button:hover,#ab-tabs label:hover,#ab-list button:hover,#ab-card li button:hover{background:rgba(255,255,255,.08);color:#fff}
#ab-list{position:absolute;left:16px;top:80px;width:206px;max-height:calc(100% - 96px);overflow-y:auto;padding:6px;scrollbar-width:none}
#ab-list button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:5px 9px;border-radius:8px}
#ab-list i,#ab-card em{display:inline-block;flex:none;width:8px;height:8px;border-radius:50%;box-shadow:0 0 8px currentColor;background:currentColor}
#ab-list span{flex:1;font-weight:600;min-width:0}#ab-list small{display:block;font-weight:400;font-size:11px;color:#8b93a5}
#ab-list b{font:500 12px Inter,system-ui,sans-serif;color:#aab2c3;font-variant-numeric:tabular-nums}
#ab-list button.off{opacity:.35}
#ab-foot{font-size:11px;color:#8b93a5;padding:8px 9px 3px;border-top:1px solid rgba(255,255,255,.09);margin-top:5px}
#ab-dock{position:absolute;left:238px;right:18px;bottom:16px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
#ab-tabs{display:flex;gap:2px;padding:4px;max-width:100%;overflow-x:auto;scrollbar-width:none}
#ab-tabs button,#ab-tabs label{padding:7px 12px;border-radius:8px;color:#aab2c3;font-weight:500;cursor:pointer;white-space:nowrap}
#ab-chat:has(#ab-askat){max-width:470px;min-width:0}#ab-chat:has(#ab-askat) #ab-q{min-width:60px}#ab-panel label.trow{display:flex;justify-content:flex-start;gap:8px;align-items:center;cursor:pointer}#ab-chat #ab-askat{flex:none;width:auto;min-width:46px;padding:0 10px;font-size:13px;border-radius:9px;font-weight:600;white-space:nowrap;color:#0b0d12;background:var(--acc,#eef1f6);margin-inline-start:6px}#ab-tabs .on{background:#eef1f6!important;color:#0b0d12!important;font-weight:600}#abRoot[style*="--acc"] #ab-tabs .on{background:var(--acc)!important}#abRoot[style*="--acc"] #ab-q:focus{box-shadow:0 0 0 1px var(--acc)}
#ab-chat{display:flex;gap:4px;padding:4px;flex:1;min-width:230px;max-width:380px;margin-left:auto}
#ab-stage.headset>:not(#ab-gl){display:none!important}#ab-mem textarea.ed,#ab-mem select.ed{width:100%;box-sizing:border-box;margin:6px 0;padding:9px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(8,10,16,.9);color:#eef1f6;font:14px/1.5 Inter,system-ui,sans-serif}#ab-mem .edb{display:flex;gap:8px;margin-top:6px}#ab-mem .edb button,#ab-mem .undo button{padding:7px 14px;border-radius:9px;border:1px solid rgba(255,255,255,.15);background:#eef1f6;color:#0b0d12;font:600 13px Inter,sans-serif;cursor:pointer}#ab-mem .edb button+button{background:transparent;color:#cfd5e1}#ab-mem .meta.bad{color:#ff8a7a}#ab-mem .undo{display:flex;align-items:center;gap:10px;justify-content:space-between;margin:10px 14px;padding:10px 12px;border-radius:10px;background:rgba(255,106,74,.12);border:1px solid rgba(255,106,74,.35);font-size:13.5px}#ab-panel .trow{display:flex;justify-content:space-between;gap:10px;width:100%;text-align:left;padding:7px 9px;margin:2px 0;border-radius:8px;color:#dfe4ee;background:rgba(255,255,255,.04)}#ab-panel .trow:hover{background:rgba(255,255,255,.09)}#ab-panel .trow em{font-style:normal;color:#8b93a5;font-size:12px;white-space:nowrap}#ab-panel h3{margin:12px 0 4px;font-size:13px}#ab-panel div:has(>.trow+button){display:flex;gap:4px}#ab-mic{padding:0 8px;opacity:.8}#ab-mic.on{color:#ff8a7a;opacity:1}#ab-slider{position:absolute;left:50%;transform:translateX(-50%);bottom:92px;display:flex;align-items:center;gap:12px;padding:8px 14px;min-width:min(520px,80vw)}#ab-slider[hidden]{display:none}#ab-stage.tall #ab-top{overflow-x:auto;scrollbar-width:none;max-width:calc(100% - 36px)}#ab-slider input{flex:1;accent-color:#7db7ff}#ab-rlab{font-size:13px;color:#cfd5e1;white-space:nowrap;min-width:64px;text-align:right}#ab-top button.on{background:rgba(125,183,255,.16);color:#cfe3ff}#ab-top #ab-video.on{background:rgba(255,74,74,.16);color:#ff8a7a}#ab-mem .badge{display:inline-block;margin:6px 0 2px;padding:3px 9px;border-radius:99px;font-size:12px}#ab-mem .badge.ok{background:rgba(61,255,143,.1);color:#8ff0b8}#ab-mem .badge.warn{background:rgba(255,181,71,.12);color:#ffcf85}#ab-mem .steps.flow{list-style:none;margin:6px 0 0;padding:0;counter-reset:f}#ab-mem .steps.flow li{position:relative;margin:0;padding:6px 10px 10px 32px;counter-increment:f}#ab-mem .steps.flow li::before{content:counter(f);position:absolute;left:0;top:4px;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11.5px;background:rgba(125,183,255,.16);color:#cfe3ff}#ab-mem .steps.flow li::after{content:'';position:absolute;left:10.5px;top:28px;bottom:0;width:1px;background:rgba(125,183,255,.3)}#ab-mem .steps.flow li:last-child::after{display:none}#ab-mem.full{left:5vw!important;right:5vw!important;width:auto!important;max-width:none!important;z-index:5}#ab-mem.full .mb{font-size:15.5px}#ab-stage.onehand #ab-top{top:auto;bottom:190px}#ab-stage.onehand #ab-head{top:auto;bottom:240px}#ab-q{flex:1;min-width:0;padding:6px 10px;outline:0}#ab-q::placeholder{color:#737b8d}
#ab-chat button{width:34px;height:34px;border-radius:8px;background:#eef1f6;color:#0b0d12;font-size:17px;font-weight:600}
#ab-card{position:absolute;right:18px;bottom:78px;width:310px;max-height:45%;overflow:auto;padding:14px 16px}
#ab-card[hidden],#ab-panel[hidden],#ab-mem[hidden]{display:none}
#ab-card h2{font:700 15px/1.3 'Space Grotesk',system-ui,sans-serif;padding-right:26px}
#ab-card p{color:#aab2c3;font-size:12px;margin-top:4px;display:flex;gap:7px;align-items:center}
#ab-card ul{list-style:none;margin-top:10px;border-top:1px solid rgba(255,255,255,.09);padding-top:6px}
#ab-card li button{display:block;width:100%;text-align:left;padding:5px 7px;border-radius:7px;font-size:12.5px;color:#d6dbe6}
#ab-x{position:absolute;right:8px;top:8px;width:28px;height:28px;border-radius:7px;color:#8b93a5;font-size:18px}
#ab-stage.wall #ab-top,#ab-stage.wall #ab-list,#ab-stage.wall #ab-dock,#ab-stage.wall #ab-head,#ab-stage.wall #ab-card,#ab-stage.wall #ab-panel,#ab-stage.wall #ab-mem,#ab-stage.wall #ab-slider{display:none!important}#ab-stage{transition:filter 1.2s}#ab-season{position:absolute;right:26px;top:74px;font-size:30px;color:#f3d27a;text-shadow:0 0 18px rgba(243,210,122,.6);pointer-events:none}#ab-fw{position:absolute;inset:0;pointer-events:none}#ab-panel .badge{opacity:.55}#ab-panel .badge.got{opacity:1}#ab-panel .badge.got b{color:#9be7a5}
#ab-card .ab-today{margin-top:10px;padding:7px 12px;border-radius:9px;background:rgba(255,255,255,.08);font-size:12px}
#abRoot.split{left:50%;border-left:1px solid rgba(255,255,255,.12)}#abRoot.split #ab-list{display:none}#abRoot.split #ab-dock{left:18px}
#ab-mem .tags{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}#ab-mem .tag{padding:3px 9px;border-radius:999px;background:color-mix(in srgb,var(--acc,#7db7ff) 16%,transparent);font-size:12px}#ab-mem .tagin{flex:1;min-width:140px;margin:0}#ab-mem details.hist{margin:10px 0}#ab-mem details.hist summary{cursor:pointer;font-weight:600;padding:4px 0}
#ab-panel .cmp{margin:4px 0 10px 8px}#ab-panel .cmp div{display:flex;justify-content:space-between;gap:10px;font-size:12px;margin-top:6px}#ab-panel .cmp u{display:block;height:4px;border-radius:2px;background:rgba(255,255,255,.08);margin-top:3px}#ab-panel .cmp u i{display:block;height:100%;border-radius:2px}
#ab-panel{position:absolute;right:18px;top:68px;width:250px;padding:14px;font-size:12.5px;max-height:70%;overflow:auto}
#ab-panel div{display:flex;justify-content:space-between;align-items:center;padding:5px 0}#ab-panel button{padding:4px 12px;border-radius:7px;background:rgba(255,255,255,.1)}
#ab-panel u{display:block;height:3px;border-radius:3px;background:#222a38;margin-bottom:4px;text-decoration:none}#ab-panel u i{display:block;height:3px;border-radius:3px}
#ab-panel p{color:#8b93a5;font-size:11px;margin-top:8px}
#ab-stage.tall #ab-head{left:10px;top:10px}#ab-stage.tall h1{font-size:19px}#ab-stage.tall h1 small{font-size:11px;margin-top:3px}
#ab-stage.tall #ab-top{left:10px;right:10px;top:60px;gap:2px;overflow-x:auto;scrollbar-width:none}#ab-stage.tall #ab-top button{padding:7px 9px;font-size:12px}
#ab-stage.tall #ab-list{left:0;right:0;width:auto;top:auto;bottom:112px;display:flex;gap:6px;overflow-x:auto;padding:0 12px;background:none;border:0;border-radius:0;backdrop-filter:none;-webkit-backdrop-filter:none}
#ab-stage.tall #ab-list button{width:auto;flex:none;gap:7px;padding:6px 11px;border-radius:99px;background:rgba(20,23,32,.85);white-space:nowrap}
#ab-stage.tall #ab-list small,#ab-stage.tall #ab-foot{display:none}
#ab-stage.tall #ab-dock{left:10px;right:10px;bottom:10px;flex-direction:column;align-items:stretch;gap:8px}
#ab-stage.tall #ab-chat{max-width:none;min-width:0;margin-left:0}#ab-stage.tall #ab-q{font-size:16px}
#ab-stage.tall #ab-card{left:10px;right:10px;width:auto;bottom:154px;max-height:32%}
#ab-stage.tall #ab-panel{top:112px;left:10px;right:auto}
#ab-mem{position:absolute;right:14px;top:72px;bottom:14px;width:350px;display:flex;flex-direction:column;overflow:hidden;animation:abin .28s cubic-bezier(.2,.8,.2,1)}
@keyframes abin{from{opacity:0;transform:translateY(14px)}}
#ab-mem .mh{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 16px;border-bottom:1px solid rgba(255,255,255,.09);font-size:12px;color:#aab2c3}
#ab-mem .mh i{width:9px;height:9px;border-radius:50%;background:currentColor;box-shadow:0 0 10px currentColor;flex:none}
#ab-mem .mh span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ab-mem .mh b{color:#fff;font-weight:600}
#ab-mem .mh button,#ab-mem .mf button{min-width:34px;height:32px;padding:0 10px;border-radius:8px;background:rgba(255,255,255,.07);color:#eef1f6;white-space:nowrap}
#ab-mem .mh button:hover,#ab-mem .mf button:hover{background:rgba(255,255,255,.16)}#abRoot button:disabled{opacity:.3;cursor:default}
#ab-mem .mb{flex:1;overflow-y:auto;padding:16px;overscroll-behavior:contain}
#ab-mem .mb h2{font:700 20px/1.25 'Space Grotesk',system-ui,sans-serif;letter-spacing:-.01em;overflow-wrap:anywhere}#ab-mem .mb h2.long{font-size:17px;line-height:1.35}
#ab-mem .note{margin-top:10px;font-size:14px;line-height:1.6;color:#d9dee8;white-space:pre-line;overflow-wrap:anywhere}
#ab-mem .meta{margin-top:10px;font-size:12px;color:#8b93a5;line-height:1.5}#ab-mem .meta.lit{color:#cfe8ff}
#ab-mem .tag{display:inline-block;margin-bottom:9px;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600;border:1px solid currentColor}
#ab-mem .chips{margin-top:10px;display:flex;flex-wrap:wrap;gap:5px}#ab-mem .chips span{font-size:11px;padding:2px 8px;border-radius:99px;background:rgba(255,255,255,.07);color:#c5ccd8}
#ab-mem .steps{margin:4px 0 0 18px;font-size:13px;line-height:1.55;color:#d0d6e1}#ab-mem .steps li{margin-bottom:4px}
#ab-mem .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:16px}
#ab-mem .stats div{background:rgba(255,255,255,.05);border-radius:9px;padding:8px 9px;font-size:11px;color:#8b93a5}#ab-mem .stats b{display:block;color:#fff;font-size:13px;font-weight:600;margin-top:2px}
#ab-mem .mb h3{margin:18px 0 6px;font-size:12px;font-weight:600;color:#8b93a5}
#ab-mem .where{display:grid;grid-template-columns:auto 1fr;gap:5px 12px;font-size:12.5px;background:rgba(255,255,255,.04);border-radius:10px;padding:10px 12px}#ab-mem .where dt{color:#8b93a5}#ab-mem .where dd{color:#e4e8f0;overflow-wrap:anywhere}
#ab-mem .how{font-size:13.5px;line-height:1.55;color:#d0d6e1}
#ab-mem .quote{font-size:13px;line-height:1.55;color:#c5ccd8;border-left:2px solid rgba(255,255,255,.18);padding-left:10px;white-space:pre-line;overflow-wrap:anywhere}
#ab-mem .mb .row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:9px 10px;border-radius:9px;margin-bottom:4px;background:rgba(255,255,255,.04)}
#ab-mem .mb .row:hover{background:rgba(255,255,255,.11)}#ab-mem .row span{flex:1;font-size:13px;min-width:0}#ab-mem .row em{font-style:normal;font-size:11px;color:#8b93a5;white-space:nowrap}
#ab-mem .mf{display:flex;gap:6px;padding:10px;border-top:1px solid rgba(255,255,255,.09);flex-wrap:wrap}#ab-mem .mf .grow{flex:1}
@media (max-width:1000px){#ab-stage:not(.tall) #ab-card{bottom:128px}}
#ab-stage.reading #ab-card{display:none}#ab-stage.reading #ab-dock{right:378px}#ab-stage.reading #ab-chat{min-width:200px}
#ab-stage.tall #ab-mem{left:8px;right:8px;width:auto;top:auto;bottom:8px;height:64%}
#ab-stage.tall.reading #ab-list,#ab-stage.tall.reading #ab-dock{display:none}
@media (prefers-reduced-motion:reduce){#abRoot *{animation:none!important;transition:none!important}}`;
})();
