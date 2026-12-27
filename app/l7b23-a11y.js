// Lane 7 batch 23: #a11ycheck (Amr). Reads every lesson of a course and lists what a screen reader would trip on.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { esc, isOwner, card, empty, f, opt, table, tr, page, plural, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const S = { course:'' };
  const VAGUE = /^(click here|here|read more|more|link|this|this link|اضغط هنا|هنا|المزيد|الرابط)$/i;
  // the list of problems in one lesson's HTML; parsed in an inert document, so nothing in it loads or runs
  function check(html){
    const d = new DOMParser().parseFromString(String(html || ''), 'text/html'), out = [];
    const named = e => !!(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.getAttribute('title'));
    const hidden = e => !!e.closest('[aria-hidden="true"]');
    d.body.querySelectorAll('img').forEach(e => { if (!e.hasAttribute('alt') && !named(e) && !hidden(e)) out.push('Picture with no description'); });
    d.body.querySelectorAll('svg').forEach(e => { if (!hidden(e) && !named(e) && !e.querySelector('title') && !e.closest('a,button,figure')) out.push('Drawing with no description'); });
    d.body.querySelectorAll('iframe').forEach(e => { if (!e.getAttribute('title')) out.push('Frame with no title'); });
    d.body.querySelectorAll('a[href],button').forEach(e => {
      const t = e.textContent.trim();
      if (!t && !named(e) && !e.querySelector('img[alt]:not([alt=""]),svg title')) out.push('Link or button with no name');
      else if (VAGUE.test(t) && !named(e)) out.push('Link text that says nothing on its own');
    });
    d.body.querySelectorAll('video').forEach(e => { if (!e.querySelector('track[kind="captions"],track[kind="subtitles"]') && !hidden(e)) out.push('Video with no captions'); });   // Dec 27 2026
    d.body.querySelectorAll('table').forEach(e => { if (!e.querySelector('th')) out.push('Table with no header cells'); });
    let last = 0;
    d.body.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(e => { const n = +e.tagName[1]; if (last && n > last + 1) out.push('Heading level skipped'); last = n; });
    return out;
  }
  window.L7B23 = { check };
  function courses(){
    const lt = (window.LT1 && window.LT1.COURSES) || {};
    const base = Object.keys(lt).filter(id => lt[id].player && id !== 'psy').map(id => ({ id, name:lt[id].short }));
    return base.concat((window.EXTRA_COURSES || []).filter(c => !base.some(b => b.id === c.key)).map(c => ({ id:c.key, name:c.short || c.title })))
      .concat([{ id:'acq', name:'Acquisitions' }, { id:'psy', name:'Psychology' }, { id:'hts', name:'High-Ticket Sales' }]
      .filter(c => !base.some(b => b.id === c.id) && !(window.EXTRA_COURSES || []).some(x => x.key === c.id)));
  }
  // [label, title, language, html, raw Markdown] for every lesson of a course; null when it could not be read
  async function lessonList(course){
    if (course === 'hts') {   // one HTML page per module in the private bucket, read with the owner's own sign-in
      const out = [];
      for (let n = 1; n <= 10; n++) {
        const id = 'm' + String(n).padStart(2, '0'), x = await PX.safe(PX.T().db.storage.from('course-content').download('hts/' + id + '.html'));
        if (!x.error && x.data) out.push([id, 'Module ' + n, 'English', new DOMParser().parseFromString(await x.data.text(), 'text/html').body.innerHTML]);
      }
      return out.length ? out : null;
    }
    if (course === 'acq') {
      const md = window.CourseMarkdown; if (!md) return null;
      const r = await PX.safe(PX.T().db.from('course_modules').select('number,content').order('number'));
      if (r.error || !r.data) return null;
      const out = [];
      r.data.forEach(m => ((m.content || {}).items || []).forEach(it => { if (it.type === 'lesson') out.push([String(it.id), it.title || '', 'English and Arabic', md.render(it.bodyMarkdown || ''), it.bodyMarkdown || '']); }));
      return out;
    }
    const C = await K.content(course).catch(() => null);
    if (!C || !C.modules) return null;
    const out = [];
    if (course === 'psy') {
      C.modules.forEach(m => (m.items || []).forEach(it => {
        const t = it.title && typeof it.title === 'object' ? it.title.en : it.title;
        [['English', it.html && it.html.en], ['Arabic', it.html && it.html.ar]].forEach(([lang, h]) => { if (h) out.push([m.id + ' ' + it.id, t || '', lang, h]); });
      }));
      return out;
    }
    if (Array.isArray(C.modules)) return null;
    K.lessons(C).forEach(l => [['English', l.part], ['Arabic', l.ar && l.ar.part]].forEach(([lang, part]) => { if (part) out.push([l.label, l.title, lang, K.partHtml(part)]); }));
    return out;
  }
  V.a11ycheck = { title:'Lesson access check', sec:'owner', async open(el, ok){
    const body = page(el, 'Learning', 'Lesson access check', 'Finds pictures, links, tables and headings a screen reader would trip on, lesson by lesson.');
    if (!isOwner()) { body.innerHTML = card('Lesson access check', '', empty('This page is Amr’s.')); return; }
    const list = courses();
    if (!list.some(c => c.id === S.course)) S.course = (list[0] || {}).id;
    body.innerHTML = '<div class="px-form">' + f('Course', '<select data-course>' + list.map(c => opt(c.id, c.name, c.id === S.course)).join('') + '</select>') + '</div><div data-out><p class="p-loading">Loading…</p></div>';
    body.querySelector('[data-course]').onchange = e => { S.course = e.target.value; V.a11ycheck.open(el, ok); };
    const out = body.querySelector('[data-out]'), want = S.course;
    const list2 = await lessonList(want).catch(() => null);
    if ((ok && !ok()) || want !== S.course || !out.isConnected) return;
    if (!list2) { out.innerHTML = card('Lesson access check', '', empty('This course could not be read. Try again.')); return; }
    const rows = [], seen = new Set();
    list2.forEach(([label, title, lang, html, raw]) => {
      seen.add(label);
      const found = {}; check(html).forEach(x => found[x] = (found[x] || 0) + 1);
      const bare = (String(raw || '').match(/!\[\s*\]\(/g) || []).length; if (bare) found['Picture with no description'] = (found['Picture with no description'] || 0) + bare;
      Object.keys(found).forEach(x => rows.push([label, title, lang, x, found[x]]));
    });
    const total = seen.size;
    out.innerHTML = card('Results', plural(total, 'lesson') + ' checked', rows.length
      ? '<div style="overflow-wrap:anywhere">' + table(['Lesson', 'Title', 'Language', 'Problem', 'Count'], rows.map(r => tr(r.map(x => esc(x))))) + '</div>'
      : '<p>' + pill('No problems found', 'ok') + '</p>') + '<p class="p-hint">This checks the lesson text only. Videos are not included, and it does not replace a test with a real screen reader.</p>';
  } };
})();
