// Lane 7 batch 11: Printables (#workbook). A workbook for a whole course, or a one page cheat sheet per module,
// to print or save as PDF. Built from the course text the person can already open; quiz answers are left out.
// Needs extras-core.js, course-list.js, lt1-tools.js and l8b3-study.js first.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { T, esc, safe, isOwner, plural, card, empty, f, opt, page } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const S = { course:'', kind:'sheet', module:'' };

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
  const text = html => K.blocks(html).map(b => b[1]).join(' ');
  const cut = (s, n) => s.length > n ? s.slice(0, s.lastIndexOf(' ', n) || n) + '…' : s;
  const lines = n => '<div class="l7w-lines">' + '<i></i>'.repeat(n) + '</div>';

  // one page: each lesson's section headings, the first sentence under each, and its key terms
  function sheet(m){
    const tight = m.parts.length > 3;
    return '<article class="l7w-page"><h2>' + esc(m.n + '. ' + m.t) + '</h2>' + m.parts.map((p, i) => '<section><h3>' + esc(m.n + '.' + (i + 1) + ' ' + p.t) + '</h3><ul>' +
      (p.s || []).slice(0, tight ? 3 : 5).map(s => '<li><b>' + esc(s.h) + '</b> ' + esc(cut((text(s.b).match(/^.*?[.!?](\s|$)/) || [text(s.b)])[0].trim(), tight ? 90 : 150)) + '</li>').join('') + '</ul>' +
      ((p.terms || []).length ? '<p class="l7w-terms">' + p.terms.slice(0, tight ? 4 : 8).map(t => '<b>' + esc(t[0]) + '</b>: ' + esc(cut(String(t[1]), tight ? 60 : 100))).join(' · ') + '</p>' : '') + '</section>').join('') + '</article>';
  }
  function workbook(m){
    return '<article class="l7w-page"><h2>' + esc(m.n + '. ' + m.t) + '</h2>' + m.parts.map((p, i) => '<section><h3>' + esc(m.n + '.' + (i + 1) + ' ' + p.t) + '</h3>' +
      (p.s || []).map(s => '<h4>' + esc(s.h) + '</h4><p class="l7w-ask">In your own words</p>' + lines(2)).join('') +
      (p.q || []).map((q, n) => '<div class="l7w-q"><p>' + esc((n + 1) + '. ' + q.q) + '</p><ul>' + (q.o || []).map(o => '<li>' + esc(o) + '</li>').join('') + '</ul></div>').join('') +
      '<h4>One thing I will use on my next call</h4>' + lines(3) + '</section>').join('') + '</article>';
  }
  function print(html){
    const el = document.createElement('div'); el.id = 'l7Book'; el.innerHTML = html;
    document.body.appendChild(el); document.body.classList.add('l7-booking');
    const done = () => { el.remove(); document.body.classList.remove('l7-booking'); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    window.print();
  }

  V.workbook = { title:'Printables', sec:'hub', async open(el, ok){
    const body = page(el, 'Learning', 'Printables', 'A workbook for a course, or a one page cheat sheet for each module.');
    const courses = await mine(); if (ok && !ok()) return;
    if (!courses.length) { body.innerHTML = card('Printables', '', empty('Open a course first.')); return; }
    let turn = 0;
    async function show(){
      const now = ++turn;
      if (!courses.some(c => c.id === S.course)) S.course = courses[0].id;
      body.innerHTML = '<p class="p-loading">Loading…</p>';
      const C = await K.content(S.course).catch(() => null);
      if (now !== turn || !body.isConnected) return;
      const mods = C && C.modules && !Array.isArray(C.modules) ? K.modules(C) : [];
      if (!mods.some(m => m.id === S.module)) S.module = '';
      const picked = S.module ? mods.filter(m => m.id === S.module) : mods;
      const html = picked.map(S.kind === 'sheet' ? sheet : workbook).join('');
      body.innerHTML = '<div class="px-form">' + f('Course', '<select data-course>' + courses.map(c => opt(c.id, c.name, c.id === S.course)).join('') + '</select>') +
        f('Make', '<select data-kind>' + opt('sheet', 'Cheat sheet, one page per module', S.kind === 'sheet') + opt('book', 'Workbook with questions', S.kind === 'book') + '</select>') +
        f('Module', '<select data-module>' + opt('', 'All modules', !S.module) + mods.map(m => opt(m.id, m.n + '. ' + m.t, m.id === S.module)).join('') + '</select>') + '</div>' +
        card('Preview', esc(plural(picked.length, 'module')), mods.length ? '<button type="button" class="p-btn" data-print>Print or save as PDF</button><div class="l7w" dir="auto">' + html + '</div>' : empty('This course could not be read. Try again.'));
      body.onclick = e => { if (e.target.closest('[data-print]')) print(html); };
    }
    body.onchange = e => {
      if (e.target.matches('[data-course]')) { S.course = e.target.value; S.module = ''; }
      else if (e.target.matches('[data-kind]')) S.kind = e.target.value;
      else if (e.target.matches('[data-module]')) S.module = e.target.value;
      else return;
      show();
    };
    await show();
  } };
})();
