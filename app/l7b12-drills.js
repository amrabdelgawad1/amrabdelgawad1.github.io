// Lane 7 batch 12: Course drills (#coursedrills/<tab>).
//   check    a short skills check before a course: two questions a module, then where to start (nothing is saved)
//   order    put the steps of a lesson back in order (drag, or the arrow buttons)
//   gaps     fill the missing words in the team's scripts and objection answers
//   export   (Amr) a course as a SCORM 1.2 package for a client's learning system
// Needs extras-core.js, course-list.js, lt1-tools.js and l8b3-study.js first.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, f, opt, page } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const S = { course:'', module:'', lesson:'' };
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const sel = (name, pairs, cur) => '<select name="' + name + '" data-' + name + '>' + pairs.map(([v, l]) => opt(v, l, v === cur)).join('') + '</select>';
  const shuffle = a => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

  function all(){
    const lt = (window.LT1 && window.LT1.COURSES) || {};
    const base = Object.keys(lt).filter(id => lt[id].player && id !== 'psy').map(id => ({ id, key:lt[id].key, name:lt[id].short }));
    return base.concat((window.EXTRA_COURSES || []).filter(c => !base.some(b => b.key === c.key)).map(c => ({ id:c.key, key:c.key, name:c.short || c.title })));
  }
  async function mine(){
    const list = all();
    if (isOwner()) return list;
    const got = await Promise.all(list.map(c => safe(db().rpc('learn_can_open', { p_course:c.key }))));
    return list.filter((_, i) => got[i].data === true);
  }
  // the course picker above a tab; draws again when the course changes
  async function withCourse(body, ok, draw){
    const courses = await mine(); if (!ok()) return;
    if (!courses.length) { body.innerHTML = card('Course drills', '', empty('Open a course first.')); return; }
    if (!courses.some(c => c.id === S.course)) S.course = courses[0].id;
    const want = S.course, C = await K.content(want).catch(() => null);
    if (!ok() || want !== S.course) return;
    const mods = C && C.modules && !Array.isArray(C.modules) ? K.modules(C) : [];
    body.innerHTML = '<div class="px-form">' + f('Course', sel('course', courses.map(c => [c.id, c.name]), S.course)) + '</div><div data-in></div>';
    body.querySelector('[data-course]').onchange = e => { S.course = e.target.value; S.module = S.lesson = ''; withCourse(body, ok, draw); };
    const inner = body.querySelector('[data-in]');
    if (!mods.length) inner.innerHTML = card('Course drills', '', empty('This course could not be read. Try again.'));
    else draw(inner, mods, courses.find(c => c.id === S.course));
  }
  const PAGES = {};

  PAGES.check = (body, ok) => withCourse(body, ok, (el, mods) => {
    const asked = mods.map(m => ({ m, qs:shuffle((m.quiz && m.quiz.length ? m.quiz : m.parts.flatMap(p => p.q || [])).filter(q => q.o && q.c && q.c.length)).slice(0, 2) })).filter(x => x.qs.length);
    if (!asked.length) { el.innerHTML = card('Skills check', '', empty('This course has no questions yet.')); return; }
    el.innerHTML = card('Skills check', esc(plural(asked.reduce((n, x) => n + x.qs.length, 0), 'question')), '<p>Answer what you can. Guessing is not needed: leave a question empty if you do not know it.</p><form data-check>' +
      asked.map((x, i) => x.qs.map((q, j) => '<fieldset class="l7d-q"><legend dir="auto">' + esc(q.q) + '</legend>' + q.o.map((o, k) => '<label><input type="' + (q.c.length > 1 ? 'checkbox' : 'radio') + '" name="q' + i + '_' + j + '" value="' + k + '"><span dir="auto">' + esc(o) + '</span></label>').join('') + '</fieldset>').join('')).join('') +
      '<button class="p-btn" type="submit">Show where to start</button></form><div data-result role="status"></div>');
    el.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const know = asked.map((x, i) => x.qs.every((q, j) => {
        const got = [...e.target.querySelectorAll('[name="q' + i + '_' + j + '"]:checked')].map(n => +n.value);
        return got.length === q.c.length && got.every(v => q.c.includes(v));
      }));
      const first = know.indexOf(false), out = el.querySelector('[data-result]');
      out.innerHTML = '<h3>' + (first < 0 ? 'You know the basics of every module. Try the last module and its checkpoint.' : 'Start here') + '</h3>' + (first < 0 ? '' : '<p dir="auto"><b>' + esc(asked[first].m.n + '. ' + asked[first].m.t) + '</b></p>') +
        '<ul>' + asked.map((x, i) => '<li dir="auto">' + esc(x.m.n + '. ' + x.m.t) + ': <b>' + (know[i] ? 'Known' : 'To study') + '</b></li>').join('') + '</ul>';
      out.scrollIntoView({ block:'nearest' });
    };
  });

  PAGES.order = (body, ok) => withCourse(body, ok, (el, mods) => {
    const lessons = mods.flatMap(m => m.parts.map((p, i) => ({ key:m.id + '.' + i, label:m.n + '.' + (i + 1) + ' ' + p.t, steps:(p.s || []).map(s => s.h).filter(Boolean) }))).filter(l => l.steps.length >= 3);
    if (!lessons.length) { el.innerHTML = card('Put in order', '', empty('This course has no lesson with enough steps.')); return; }
    if (!lessons.some(l => l.key === S.lesson)) S.lesson = lessons[0].key;
    const l = lessons.find(x => x.key === S.lesson);
    let order = l.steps.map((_, i) => i);
    while (order.every((v, i) => v === i)) order = shuffle(order);
    el.innerHTML = '<div class="px-form">' + f('Lesson', sel('lesson', lessons.map(x => [x.key, x.label]), S.lesson), 'px-wide') + '</div>' +
      card('Put the steps in order', '', '<ol class="l7d-order"></ol>' + btn('Check', 'data-go') + ' ' + btn('Start again', 'data-again', true) + '<p role="status" data-msg></p>');
    const list = el.querySelector('ol'), msg = el.querySelector('[data-msg]');
    let held = null;
    function paint(mark){
      list.innerHTML = order.map((v, i) => '<li draggable="true" data-i="' + i + '" class="' + (mark ? (v === i ? 'ok' : 'no') : '') + '"><span dir="auto">' + esc(l.steps[v]) + '</span><span class="l7d-acts">' +
        '<button type="button" data-up="' + i + '" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button><button type="button" data-down="' + i + '" aria-label="Move down"' + (i < order.length - 1 ? '' : ' disabled') + '>↓</button></span></li>').join('');
    }
    function move(from, to){ const [x] = order.splice(from, 1); order.splice(to, 0, x); msg.textContent = ''; paint(); }
    list.ondragstart = e => { const li = e.target.closest('li'); held = li ? +li.dataset.i : null; if (li) e.dataTransfer.setData('text/plain', li.dataset.i); };
    list.ondragover = e => e.preventDefault();
    list.ondrop = e => { e.preventDefault(); const li = e.target.closest('li'); if (li && held != null) move(held, +li.dataset.i); held = null; };
    list.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.up) move(+b.dataset.up, +b.dataset.up - 1); else move(+b.dataset.down, +b.dataset.down + 1);
    };
    el.querySelector('[data-go]').onclick = () => { paint(true); const right = order.filter((v, i) => v === i).length; msg.textContent = right === order.length ? 'All in order.' : right + ' / ' + order.length; };
    el.querySelector('[data-again]').onclick = () => PAGES.order(body, ok);
    el.querySelector('[data-lesson]').onchange = e => { S.lesson = e.target.value; PAGES.order(body, ok); };
    paint();
  });

  // every fourth or so longer word of the first few sentences becomes a gap
  function gapsOf(text){
    const parts = String(text).slice(0, 600).split(/([A-Za-z\u0600-\u06FF’']+)/), answers = [];
    let seen = 0;
    const html = parts.map((w, i) => {
      if (i % 2 && w.length >= 4 && ++seen % 4 === 0 && answers.length < 8) { answers.push(w); return '<input data-gap="' + (answers.length - 1) + '" size="' + Math.max(4, Math.min(14, w.length)) + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Missing word ' + answers.length + '">'; }
      return esc(w);
    }).join('');
    return { html, answers };
  }
  const plain = s => String(s).toLowerCase().replace(/[’']/g, '').trim();
  PAGES.gaps = async (body, ok) => {
    const r = await safe(db().from('library_entries').select('id,kind,title,body').eq('active', true).order('sort').order('id'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const list = (r.data || []).filter(x => gapsOf(x.body || '').answers.length >= 2);
    if (!list.length) { body.innerHTML = card('Fill the gap', '', empty('Scripts and objection answers for the team show here.')); return; }
    let at = Math.floor(Math.random() * list.length);
    function draw(){
      const x = list[at], g = gapsOf(x.body);
      body.innerHTML = '<div class="px-form">' + f('Script or answer', '<select data-pick>' + list.map((y, i) => opt(i, y.title, i === at)).join('') + '</select>', 'px-wide') + '</div>' +
        card(x.title, '', '<p class="l7d-gaps" dir="auto">' + g.html + '</p>' + btn('Check', 'data-go') + ' ' + btn('Show the words', 'data-show', true) + ' ' + btn('Next', 'data-next', true) + '<p role="status" data-msg></p>');
      const boxes = [...body.querySelectorAll('[data-gap]')];
      body.querySelector('[data-pick]').onchange = e => { at = +e.target.value; draw(); };
      body.querySelector('[data-go]').onclick = () => {
        let right = 0;
        boxes.forEach((b, i) => { const yes = plain(b.value) === plain(g.answers[i]); right += yes ? 1 : 0; b.className = yes ? 'ok' : 'no'; b.setAttribute('aria-invalid', String(!yes)); });
        body.querySelector('[data-msg]').textContent = right + ' / ' + boxes.length;
      };
      body.querySelector('[data-show]').onclick = () => boxes.forEach((b, i) => { b.value = g.answers[i]; b.className = ''; });
      body.querySelector('[data-next]').onclick = () => { at = (at + 1) % list.length; draw(); };
    }
    draw();
  };

  // ---------- SCORM 1.2 package, made in the browser ----------
  const xml = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' }[c]));
  const CRC = Array.from({ length:256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files){
    const enc = new TextEncoder(), out = [], dir = [];
    let at = 0;
    const head = (size, fill) => { const b = new Uint8Array(size), v = new DataView(b.buffer); fill((o, n) => v.setUint16(o, n, true), (o, n) => v.setUint32(o, n, true)); return b; };
    files.forEach(([name, text]) => {
      const n = enc.encode(name), d = enc.encode(text), c = crc(d);
      const local = head(30, (s, l) => { l(0, 0x04034b50); s(4, 20); s(6, 0x800); s(12, 0x21); l(14, c); l(18, d.length); l(22, d.length); s(26, n.length); });
      dir.push(head(46, (s, l) => { l(0, 0x02014b50); s(4, 20); s(6, 20); s(8, 0x800); s(14, 0x21); l(16, c); l(20, d.length); l(24, d.length); s(28, n.length); l(42, at); }), n);
      out.push(local, n, d); at += 30 + n.length + d.length;
    });
    const size = dir.reduce((t, b) => t + b.length, 0);
    return new Blob(out.concat(dir, head(22, (s, l) => { l(0, 0x06054b50); s(8, files.length); s(10, files.length); l(12, size); l(16, at); })), { type:'application/zip' });
  }
  // runs inside the client's learning system: finds its API, reports the score and that the module was finished
  const RUNTIME = "var api=null;(function(){var w=window,i=0;while(w&&i++<10){try{if(w.API){api=w.API;return}}catch(e){}if(w.parent&&w.parent!==w)w=w.parent;else w=w.opener}})();\n" +
    "function set(k,v){if(api)api.LMSSetValue(k,String(v))}\nif(api){api.LMSInitialize('');var s=api.LMSGetValue('cmi.core.lesson_status');if(!s||s==='not attempted')set('cmi.core.lesson_status','incomplete')}\n" +
    "var ended=false;function end(){if(api&&!ended){ended=true;api.LMSCommit('');api.LMSFinish('')}}window.addEventListener('pagehide',end);\n" +
    "function mark(pass){var qs=document.querySelectorAll('fieldset'),right=0;qs.forEach(function(q){var want=q.getAttribute('data-c'),got=[].slice.call(q.querySelectorAll('input:checked')).map(function(n){return n.value}).join(',');if(got===want)right++});\n" +
    "var score=qs.length?Math.round(100*right/qs.length):100,ok=score>=pass;set('cmi.core.score.min',0);set('cmi.core.score.max',100);set('cmi.core.score.raw',score);set('cmi.core.lesson_status',ok?'passed':'failed');if(api)api.LMSCommit('');\n" +
    "document.getElementById('out').textContent=score+'%, '+(ok?'passed':'not passed yet')}\n";
  function modulePage(m, pass){
    const body = m.parts.map((p, i) => '<h2>' + xml(m.n + '.' + (i + 1) + ' ' + p.t) + '</h2>' + K.blocks(K.partHtml(p)).map(([tag, t]) => tag === 'h' ? '<h3>' + xml(t) + '</h3>' : tag === 'li' ? '<li>' + xml(t) + '</li>' : '<p>' + xml(t) + '</p>').join('') +
      ((p.terms || []).length ? '<h3>Key terms</h3><dl>' + p.terms.map(([a, b]) => '<dt>' + xml(a) + '</dt><dd>' + xml(b) + '</dd>').join('') + '</dl>' : '')).join('');
    const qs = (m.quiz || []).filter(q => q.o && q.c && q.c.length);
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + xml(m.t) + '</title>' +
      '<style>body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px;overflow-wrap:anywhere}fieldset{margin:12px 0}label{display:block;padding:4px 0}button{font:inherit;padding:8px 18px}</style></head><body><h1>' + xml(m.n + '. ' + m.t) + '</h1>' + body +
      (qs.length ? '<h2>Quiz</h2>' + qs.map((q, n) => '<fieldset data-c="' + q.c.slice().sort((a, b) => a - b).join(',') + '"><legend>' + xml((n + 1) + '. ' + q.q) + '</legend>' + q.o.map((o, k) => '<label><input type="' + (q.c.length > 1 ? 'checkbox' : 'radio') + '" name="q' + n + '" value="' + k + '"> ' + xml(o) + '</label>').join('') + '</fieldset>').join('') : '') +
      '<p><button type="button" onclick="mark(' + pass + ')">' + (qs.length ? 'Check my answers' : 'Mark as done') + '</button> <b id="out" role="status"></b></p><script src="scorm.js"></scr' + 'ipt></body></html>';
  }
  function scorm(name, mods, pass){
    const file = m => 'module-' + m.n + '.html';
    const manifest = '<?xml version="1.0" encoding="UTF-8"?>\n<manifest identifier="course" version="1.0" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2">' +
      '<metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata><organizations default="org"><organization identifier="org"><title>' + xml(name) + '</title>' +
      mods.map(m => '<item identifier="i' + m.n + '" identifierref="r' + m.n + '"><title>' + xml(m.n + '. ' + m.t) + '</title><adlcp:masteryscore>' + pass + '</adlcp:masteryscore></item>').join('') +
      '</organization></organizations><resources>' + mods.map(m => '<resource identifier="r' + m.n + '" type="webcontent" adlcp:scormtype="sco" href="' + file(m) + '"><file href="' + file(m) + '"/><file href="scorm.js"/></resource>').join('') + '</resources></manifest>';
    return zip([['imsmanifest.xml', manifest], ['scorm.js', RUNTIME]].concat(mods.map(m => [file(m), modulePage(m, pass)])));
  }
  PAGES.export = (body, ok) => withCourse(body, ok, (el, mods, course) => {
    const pass = course.id === 'mkt' ? 80 : 85;
    el.innerHTML = card('SCORM package', esc(plural(mods.length, 'module')), '<p>A zip a client can upload to their learning system (SCORM 1.2): lesson text, key terms and each module quiz. No videos or audio. The answer key is inside the package, as SCORM marks on the learner’s computer.</p>' + btn('Download SCORM package', 'data-go') + '<p role="status" data-msg></p>');
    el.querySelector('[data-go]').onclick = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(scorm(course.name, mods, pass)); a.download = course.id + '-scorm.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      el.querySelector('[data-msg]').textContent = 'Downloaded.';
    };
  });

  V.coursedrills = { title:'Course drills', sec:'hub', async open(el, ok){
    const want = location.hash.split('/')[1];
    const tabs = [['check', 'Skills check'], ['order', 'Put in order'], ['gaps', 'Fill the gap']].concat(isOwner() ? [['export', 'SCORM export']] : []);
    const cur = tabs.some(t => t[0] === want) ? want : 'check';
    const root = page(el, 'Learning', 'Course drills', 'Find where to start, and practise the steps and the words.');
    root.innerHTML = '<nav class="l7-tabs">' + tabs.map(t => '<a href="#coursedrills/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div class="l7d"></div>';
    const body = root.querySelector('.l7d'), here = () => body.isConnected && (!ok || ok());
    body.innerHTML = '<p class="p-loading">Loading…</p>';
    try { await PAGES[cur](body, here); }
    catch (e) { console.warn('coursedrills', e); if (here()) body.innerHTML = failed(e); }
  } };
})();
