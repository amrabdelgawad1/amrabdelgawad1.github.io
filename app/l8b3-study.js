// Lane 8, batch 3: Study kit (#studykit), for learners and Amr. Idea bank 76, 78, 87, 93. Also the small shared
// course reader (window.L8K) that Course care (l8b3-care.js) uses.
//   sheets   a one page summary of any lesson you can open, to print or save as PDF
//   drill    one objection at a time against a timer, with a streak (saved in learn_notes, course "tools")
//   retakes  every quiz you have tried, your best score and which ones to take again
//   sides    the Psychology course with English and Arabic next to each other
// Course text is read the same way the course players read it, so nobody sees a course or a locked module here that they
// cannot open there. Lesson HTML is turned into plain text blocks before it is shown.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, num, card, empty, failed, pill, f, opt, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;

  const NAMES = { mkt:'Marketing', cold:'Cold Calling', lead:'Lead Management', dsp:'Dispositions', own:'Own Deals', psy:'Psychology', acq:'Acquisitions' };
  const PASS = { mkt:80 };   // the other player courses pass at 85

  // HTML or markdown as [tag, text] blocks. DOMParser builds an inert document: nothing in it runs or loads.
  function parse(html){ return new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html'); }
  function blocks(html){
    const out = [], doc = parse(html);
    doc.body.querySelectorAll('script,style').forEach(n => n.remove());
    const walk = node => {
      node.childNodes.forEach(c => {
        if (c.nodeType === 3) { const t = c.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(['p', t]); return; }
        if (c.nodeType !== 1) return;
        const tag = c.tagName.toLowerCase();
        if (/^(h[1-6]|p|li|dt|dd|summary|figcaption|td|th|blockquote|label|button)$/.test(tag)) {
          const t = c.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push([/^h/.test(tag) ? 'h' : tag === 'li' ? 'li' : 'p', t]); return;
        }
        walk(c);
      });
    };
    walk(doc.body);
    return out;
  }
  const words = s => (String(s || '').trim().match(/\S+/g) || []).length;

  const mem = {};
  async function content(id){
    if (mem[id]) return mem[id];
    let data = null;
    if (window.LT1 && window.LT1.content && id !== 'psy') data = await window.LT1.content(id);
    if (!data) {
      const bucket = window.AmrCourseFiles ? window.AmrCourseFiles(db()) : db().storage.from('course-content');   // the psychology text files live in R2
      const x = await safe(bucket.download(id + '/content.json'));
      if (!x.error && x.data && x.data.text) { try { data = JSON.parse(await x.data.text()); } catch (_) {} }
    }
    if (data) mem[id] = data;
    return data;
  }
  const can = {};
  async function canOpen(id){
    if (isOwner()) return true;
    if (!(id in can)) can[id] = (await safe(id === 'acq' ? db().rpc('course_has_access') : db().rpc('learn_can_open', { p_course:id }))).data === true;
    return can[id];
  }
  async function openCourses(ids){ const ok = await Promise.all(ids.map(canOpen)); return ids.filter((_, i) => ok[i]); }
  async function myProgress(){
    const r = await safe(db().from('learn_progress').select('course,data').eq('user_id', uid()));
    const by = {}; (r.data || []).forEach(x => by[String(x.course).replace(/\d+$/, '')] = x.data || {});
    return by;
  }
  const modules = C => Object.values((C && C.modules) || {}).filter(m => m && m.parts).sort((a, b) => a.n - b.n);
  const partHtml = p => (p.s || []).map(s => '<h3>' + esc(s.h) + '</h3>' + (s.b || '')).join('') + (p.ex || '') + (p.b2b || '');
  // every lesson of a player course, with its Arabic where the module has it
  function lessons(C){
    const out = [];
    modules(C).forEach(m => {
      const a = C.ar && C.ar.modules && C.ar.modules[m.id];
      m.parts.forEach((p, i) => { const x = a && a.parts && a.parts[i];
        out.push({ mid:m.id, mn:m.n, mt:m.t, i, key:m.id + '.' + i, label:m.n + '.' + (i + 1), title:p.t, part:p,
          ar:x ? { title:x.t, part:Object.assign({}, p, x, { s:(p.s || []).map((s, j) => Object.assign({}, s, (x.s || [])[j])), q:(p.q || []).map((q, j) => Object.assign({}, q, (x.q || [])[j])) }) } : null });
      });
    });
    return out;
  }
  // a learner's modules open one at a time: the next one after the quiz of the one before is passed
  function openModules(id, C, data){
    const list = modules(C), pass = C.pass || PASS[id] || 85;
    return new Set(list.filter((m, i) => isOwner() || i === 0 || (((((data || {}).m || {})[list[i - 1].id] || {}).quiz || {}).best || 0) >= pass).map(m => m.id));
  }
  function printIt(node){
    document.body.classList.add('l8k-printing'); node.classList.add('l8k-sheet');
    const done = () => { document.body.classList.remove('l8k-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); window.print();
  }
  window.L8K = { NAMES, parse, blocks, words, content, lessons, modules, partHtml, printIt };

  // ====================================================================== the page
  const TABS = [['sheets', 'Summary sheets'], ['drill', 'Objection drill'], ['retakes', 'Quiz retakes'], ['sides', 'English and Arabic']];
  const S = { tab:'sheets', course:'', lesson:'', ar:false, secs:30, drill:null, mod:'', item:'' };
  const PLAYERS = ['mkt', 'cold', 'lead', 'dsp', 'own'];
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; };

  V.studykit = { title:'Study kit', sec:'hub', async open(el, ok){
    const body = PX.page(el, 'Learning', 'Study kit', 'Summary sheets, a timed objection drill, the quizzes to take again and two languages side by side.');
    stop(); S.drill = null; body.classList.add('l8k');
    wire(body); draw(body, ok);
  }};

  function draw(body, ok){
    stop();
    body.innerHTML = '<div class="l8k-tabs" role="tablist">' + TABS.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (S.tab === k) + '" class="p-btn' + (S.tab === k ? '' : ' is-ghost') + '" data-ktab="' + k + '">' + esc(l) + '</button>').join('') + '</div><div data-kpane><p class="p-loading">Loading…</p></div>';
    const pane = body.querySelector('[data-kpane]');
    ({ sheets, drill, retakes, sides })[S.tab](pane, ok || (() => pane.isConnected)).catch(e => { pane.innerHTML = failed(e); });
  }

  async function sheets(pane){
    const ids = await openCourses(PLAYERS); if (!pane.isConnected) return;
    if (!ids.length) { pane.innerHTML = card('Summary sheets', '', empty('No course is open to you yet.')); return; }
    if (!ids.includes(S.course)) S.course = ids[0];
    const [C, prog] = await Promise.all([content(S.course), myProgress()]); if (!pane.isConnected) return;
    if (!C) { pane.innerHTML = card('Summary sheets', '', empty('This course could not be loaded. Try again in a moment.')); return; }
    const open = openModules(S.course, C, prog[S.course]), all = lessons(C).filter(l => open.has(l.mid));
    if (!all.some(l => l.key === S.lesson)) S.lesson = all.length ? all[0].key : '';
    const l = all.find(x => x.key === S.lesson);
    let sheet = empty('No lessons to show yet.');
    if (l) {
      const use = S.ar && l.ar ? l.ar : l, p = use.part, rtl = S.ar && l.ar;
      const rec = !rtl && C.modules[l.mid].recap, ideas = rec && rec.ideas && rec.ideas[l.i] ? rec.ideas[l.i].map(x => x[0]) : [];
      const heads = (p.s || []).map(s => { const first = blocks(s.b).find(b => b[0] !== 'h'); return [s.h, ideas.length ? '' : first ? first[1] : '']; });
      sheet = '<article class="p-card l8k-doc" dir="' + (rtl ? 'rtl' : 'ltr') + '"><h2>' + esc(l.label + ' ' + use.title) + '</h2>' +
        (ideas.length ? '<ul>' + ideas.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
        heads.map(h => '<h3>' + esc(h[0]) + '</h3>' + (h[1] ? '<p>' + esc(h[1]) + '</p>' : '')).join('') +
        ((p.terms || []).length ? '<dl>' + p.terms.map(([a, b]) => '<dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd>').join('') + '</dl>' : '') + '</article>';
    }
    pane.innerHTML = card('Summary sheets', 'One page for each lesson',
      '<div class="px-form">' + f('Course', '<select data-kcourse>' + ids.map(id => opt(id, NAMES[id], id === S.course)).join('') + '</select>') + f('Lesson', '<select data-klesson>' + all.map(x => opt(x.key, x.label + ' ' + x.title, x.key === S.lesson)).join('') + '</select>') + '</div>' +
      '<div class="l8k-acts">' + (l && l.ar ? '<button type="button" class="p-btn is-ghost" data-klang>' + (S.ar ? 'Show English' : 'Show Arabic') + '</button>' : '') + '<button type="button" class="p-btn" data-kprint' + (l ? '' : ' disabled') + '>Print or save as PDF</button></div>') + sheet;
  }

  async function drill(pane){
    const [r, saved] = await Promise.all([safe(db().rpc('lt_scripts')), safe(db().from('learn_notes').select('data').eq('user_id', uid()).eq('course', 'tools').eq('tool', 'drill').maybeSingle())]);
    if (!pane.isConnected) return;
    if (r.error) { pane.innerHTML = failed(r.error); return; }
    const list = (r.data || []).filter(x => x.kind === 'objection');
    if (!list.length) { pane.innerHTML = card('Objection drill', '', empty('No objections yet. They come from Scripts and objections.')); return; }
    const best = (saved.data && saved.data.data) || { best:0, done:0 };
    S.drill = { list:list.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), i:0, streak:0, best:+best.best || 0, done:+best.done || 0, on:false };
    drawDrill(pane);
  }
  function drawDrill(pane){
    const d = S.drill, x = d.list[d.i % d.list.length];
    pane.innerHTML = card('Objection drill', 'Answer out loud before the time ends',
      '<p class="p-hint">' + pill('Streak ' + d.streak, d.streak ? 'ok' : 'plain') + ' ' + pill('Best ' + d.best, 'plain') + ' ' + pill('Drilled ' + d.done, 'plain') + '</p>' +
      (d.on ? '<p class="l8k-big" dir="auto">' + esc(x.title) + '</p><p class="l8k-clock" data-kclock role="timer">' + d.left + '</p>' +
        (d.shown ? '<div class="l8k-say" dir="auto">' + esc(x.body) + (x.why ? '<small>' + esc(x.why) + '</small>' : '') + '</div><div class="l8k-acts"><button type="button" class="p-btn" data-kgot="1">I had it</button><button type="button" class="p-btn is-ghost" data-kgot="0">Not yet</button></div>'
          : '<div class="l8k-acts"><button type="button" class="p-btn" data-kshow>Show an answer</button></div>')
        : '<div class="px-form">' + f('Seconds for each', '<select data-ksecs>' + [15, 30, 60].map(n => opt(String(n), String(n), n === S.secs)).join('') + '</select>') + '</div><div class="l8k-acts"><button type="button" class="p-btn" data-kstart>Start</button></div>'));
  }
  function tick(pane){
    stop(); const d = S.drill; d.left = S.secs; d.shown = false; d.on = true; drawDrill(pane);
    timer = setInterval(() => {
      if (!pane.isConnected) return stop();
      d.left -= 1; const c = pane.querySelector('[data-kclock]'); if (c) c.textContent = d.left;
      if (d.left <= 0) { stop(); d.shown = true; drawDrill(pane); }
    }, 1000);
  }

  async function retakes(pane){
    const ids = await openCourses(PLAYERS.concat('acq')); if (!pane.isConnected) return;
    const [prog, att] = await Promise.all([myProgress(), safe(db().from('course_attempts').select('module_id,item_id,score,pass_mark,passed,finished_at').eq('user_id', uid()).eq('abandoned', false).order('finished_at', { ascending:false }).limit(1000))]);
    const rows = [];
    for (const id of ids.filter(x => x !== 'acq' && prog[x])) {
      const C = await content(id), pass = (C && C.pass) || PASS[id] || 85;
      Object.entries(prog[id].m || {}).forEach(([mid, v]) => {
        const q = v && v.quiz; if (!q || !q.tries) return;
        const m = C && C.modules && C.modules[mid];
        rows.push({ course:NAMES[id], name:m ? 'Module ' + m.n + ' · ' + m.t : mid, tries:q.tries, best:q.best || 0, pass, ok:(q.best || 0) >= pass, href:'/app/' + ({ mkt:'course', dsp:'dispo' }[id] || id) + '/#/' + mid + '/quiz' });
      });
    }
    const acq = {};
    (att.data || []).filter(a => a.finished_at).forEach(a => {
      const k = a.module_id + '|' + a.item_id, x = acq[k] || (acq[k] = { course:'Acquisitions', name:a.module_id.replace(/^m/, 'Module ') + ' · ' + a.item_id, tries:0, best:0, pass:a.pass_mark, ok:false, href:'/course/' });
      x.tries++; x.best = Math.max(x.best, +a.score || 0); if (a.passed) x.ok = true;
    });
    if (!pane.isConnected) return;
    const list = rows.concat(Object.values(acq)).sort((a, b) => (a.ok - b.ok) || (a.best - b.best));
    const again = list.filter(x => !x.ok).length;
    pane.innerHTML = card('Quiz retakes', 'To take again: ' + again,
      list.length ? table(['Course', 'Quiz', 'Tries', 'Best', 'Pass mark', 'Result'], list.map(x => tr([esc(x.course), '<a href="' + esc(x.href) + '">' + esc(x.name) + '</a>', num(x.tries), esc(x.best + '%'), x.pass ? esc(x.pass + '%') : '–', x.ok ? pill('Passed', 'ok') : pill('Take again', 'no')])))
        : empty('No quizzes taken yet.'));
  }

  async function sides(pane){
    if (!(await canOpen('psy'))) { pane.innerHTML = card('English and Arabic', '', empty('The Psychology course is not open to you yet.')); return; }
    const [C, prog] = await Promise.all([content('psy'), myProgress()]); if (!pane.isConnected) return;
    if (!C || !Array.isArray(C.modules)) { pane.innerHTML = card('English and Arabic', '', empty('This course could not be loaded. Try again in a moment.')); return; }
    const kv = (prog.psy && prog.psy.kv) || {};
    const passed = m => (m.items || []).some(it => it.type === 'exam' && it.exam && (+kv['exam:' + m.id] || 0) >= it.exam.pass);
    const mods = C.modules.filter((m, i) => isOwner() || i === 0 || passed(C.modules[i - 1]));
    if (!mods.some(m => m.id === S.mod)) S.mod = mods.length ? mods[0].id : '';
    const m = mods.find(x => x.id === S.mod), items = m ? (m.items || []).filter(it => it.html && it.html.en) : [];
    if (!items.some(it => it.id === S.item)) S.item = items.length ? items[0].id : '';
    const it = items.find(x => x.id === S.item), L = (o, k) => !o ? '' : typeof o === 'string' ? o : o[k] || '';
    const col = (lang, dir) => '<div class="l8k-col" dir="' + dir + '" lang="' + lang + '"><h3>' + esc(L(it.title, lang)) + '</h3>' + blocks(L(it.html, lang)).map(([t, x]) => t === 'h' ? '<h4>' + esc(x) + '</h4>' : '<p>' + (t === 'li' ? '• ' : '') + esc(x) + '</p>').join('') + '</div>';
    pane.innerHTML = card('English and Arabic', 'Psychology and Therapy',
      '<div class="px-form">' + f('Module', '<select data-kmod>' + mods.map(x => opt(x.id, (x.num || '') + ' ' + L(x.title, 'en'), x.id === S.mod)).join('') + '</select>') + f('Section', '<select data-kitem>' + items.map(x => opt(x.id, L(x.title, 'en'), x.id === S.item)).join('') + '</select>') + '</div>') +
      (it ? '<div class="p-card l8k-two">' + col('en', 'ltr') + col('ar', 'rtl') + '</div>' : card('', '', empty('No reading sections in this module.')));
  }

  function wire(body){
    const pane = () => body.querySelector('[data-kpane]');
    body.addEventListener('change', ev => {
      const t = ev.target, d = t.dataset;
      if (d.kcourse != null) { S.course = t.value; S.lesson = ''; draw(body); }
      else if (d.klesson != null) { S.lesson = t.value; draw(body); }
      else if (d.kmod != null) { S.mod = t.value; S.item = ''; draw(body); }
      else if (d.kitem != null) { S.item = t.value; draw(body); }
      else if (d.ksecs != null) S.secs = +t.value;
    });
    body.addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.ktab) { S.tab = d.ktab; return draw(body); }
      if (d.klang != null) { S.ar = !S.ar; return draw(body); }
      if (d.kprint != null) return printIt(body.querySelector('.l8k-doc'));
      if (d.kstart != null) return tick(pane());
      if (d.kshow != null) { stop(); S.drill.shown = true; return drawDrill(pane()); }
      if (d.kgot != null) {
        const x = S.drill; x.done++; x.streak = d.kgot === '1' ? x.streak + 1 : 0; x.best = Math.max(x.best, x.streak); x.i++;
        safe(db().from('learn_notes').upsert({ user_id:uid(), course:'tools', tool:'drill', data:{ best:x.best, done:x.done }, updated_at:new Date().toISOString() }, { onConflict:'user_id,course,tool' }));
        return tick(pane());
      }
    });
  }
})();
