// High-Ticket Sales course player (/app/hts/).
// 1. Checks sign-in and access: Amr, or people with "Learning Hub" plus "High-Ticket Sales course" (learn_can_open('hts')).
// 2. Downloads the module page from the private bucket course-content/hts/ (the bucket refuses anyone without access).
//    The device keeps a copy (Cache Storage) and downloads again only when the file changes, to keep Supabase egress low.
// Amr also gets "Upload a module" on the course home, to put a new or fixed module page into the bucket.
// 3. Shows the module, a full interactive page, in a frame. Its own scripts run as blob: scripts (this page's
//    security policy allows no inline scripts), and in-page links like #l3 are scrolled inside the frame.
//    The module saves progress, drills and XP on this device (keys start with "ht-m").
(function(){
  'use strict';
  const C = window.HTS_COURSE, cfg = window.TRACKER_CONFIG || {}, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const main = $('htMain'), where = $('htWhere');
  let db = null, urls = [], owner = false;

  function msg(text, link){
    document.body.classList.remove('in-lesson'); main.classList.remove('is-lesson'); where.textContent = '';
    main.innerHTML = `<div class="ht-card"><p>${esc(text)}</p>${link ? `<a class="ht-btn" href="${esc(link[0])}">${esc(link[1])}</a>` : ''}</div>`;
  }

  // ---------- the locked module file, kept on this device until it changes ----------
  async function file(name){
    const b = db.storage.from('course-content'), path = C.access + '/' + name;
    try {
      const l = await b.list(C.access, { search:name }), f = (l.data || []).find(x => x.name === name);
      if (!f) return { error:'missing' };
      const stamp = f.updated_at || (f.metadata || {}).lastModified || '';
      if (stamp && window.caches) {
        const cache = await caches.open('course-content-v1'), base = '/_course-cache/' + C.access + '/' + name + '/', key = base + encodeURIComponent(stamp);
        const hit = await cache.match(key);
        if (hit) return { text:await hit.text() };
        const x = await b.download(path);
        if (x.error || !x.data) return { error:'load' };
        const text = await x.data.text();
        try { (await cache.keys()).filter(r => r.url.includes(base)).forEach(r => cache.delete(r));
          await cache.put(key, new Response(text, { headers:{ 'Content-Type':'text/html' } })); } catch(e){}
        return { text };
      }
    } catch(e){}
    try { const x = await b.download(path); return x.error || !x.data ? { error:'load' } : { text:await x.data.text() }; }
    catch(e) { return { error:'load' }; }
  }

  // ---------- course home ----------
  function home(){
    document.body.classList.remove('in-lesson'); main.classList.remove('is-lesson'); where.textContent = '';
    document.title = 'High-Ticket Sales course';
    const ready = C.plan.filter(m => m.ready).length;
    main.innerHTML = `<section class="ht-hero"><div class="ht-kick">Course · ${C.plan.length} modules</div><h1>${esc(C.title)}</h1><p>${esc(C.sub)}</p>
      <div class="ht-chips"><span class="ht-chip">🌾 Acres to Assets</span><span class="ht-chip">💻 ShiftNest (made-up SaaS)</span><span class="ht-chip">🛠 Fieldline (made-up service)</span></div></section>
      <h2 class="ht-h2">Modules</h2>
      <ol class="ht-list">${C.plan.map((m, i) => m.ready
        ? `<li class="ht-mod ready"><span class="n">${i + 1}</span><span class="t"><b>${esc(m.t)}</b><small>Interactive lessons, drills and a quiz${m.mins ? ' · about ' + m.mins + ' min' : ''}</small></span><a class="ht-btn" href="#/${m.id}">Open</a></li>`
        : `<li class="ht-mod soon"><span class="n">${i + 1}</span><span class="t"><b>${esc(m.t)}</b><small>Coming soon</small></span></li>`).join('')}</ol>
      <p class="ht-note">${ready} of ${C.plan.length} modules open. Your progress, drill answers and quiz scores save on this device.</p>${owner ? tools() : ''}`;
    wireTools();
  }

  // ---------- owner only: upload or replace a module page (the bucket lets only Amr write) ----------
  function tools(){
    return `<section class="ht-tools"><h2 class="ht-h2">Upload a module (only you see this)</h2>
      <p class="ht-note" style="margin-top:0">Pick the module and its .html file. It replaces the old version for everyone. To open a new module to learners, it also needs <b>ready:true</b> in app/hts/course.js.</p>
      <div class="ht-up"><select id="htUpMod" aria-label="Module">${C.plan.map((m, i) => `<option value="${m.id}">Module ${i + 1}: ${esc(m.t)}</option>`).join('')}</select>
      <input type="file" id="htUpFile" accept=".html,text/html" aria-label="Module file"><button type="button" class="ht-btn" id="htUpGo">Upload</button></div>
      <p class="ht-note" id="htUpMsg" role="status"></p></section>`;
  }
  function wireTools(){
    const go = $('htUpGo'); if (!go) return;
    go.addEventListener('click', async () => {
      const f = $('htUpFile').files[0], m = C.plan.find(x => x.id === $('htUpMod').value), out = $('htUpMsg');
      if (!f) { out.textContent = 'Choose the .html file first.'; return; }
      if (f.size > 5e6) { out.textContent = 'That file is over 5 MB. Check it is the right file.'; return; }
      const text = await f.text();
      if (!/<html[\s>]/i.test(text)) { out.textContent = 'That doesn’t look like a module page (.html).'; return; }
      go.disabled = true; out.textContent = 'Uploading…';
      const name = m.file || (m.id + '.html');
      const x = await db.storage.from('course-content').upload(C.access + '/' + name, new Blob([text], { type:'text/html' }), { upsert:true, contentType:'text/html' }).then(r => r, e => ({ error:e }));
      go.disabled = false;
      if (x.error) { out.textContent = 'Couldn’t upload: ' + (x.error.message || 'try again'); return; }
      out.textContent = 'Uploaded ' + name + ' (' + Math.round(f.size / 1024) + ' KB).' + (m.ready ? ' Open the module to check it.' : ' It stays hidden until it is marked ready.');
    });
  }

  // ---------- a module ----------
  // Runs inside the module: in-page links (#l3, #quiz, the quiz review list) scroll within the frame instead of
  // resolving against this page's address.
  const LINKS = "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^=\"#\"]');if(!a)return;var id=a.getAttribute('href').slice(1);e.preventDefault();if(!id)return;var t=document.getElementById(id);if(t)t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});});";
  // What a screen reader needs inside a lesson frame. Names and roles only: nothing changes on screen.
  function forReaders(d){
    d.querySelectorAll('header').forEach(e => e.setAttribute('role', 'group'));   // the page around the frame already has one
    d.querySelectorAll('main').forEach(e => e.setAttribute('aria-label', 'Lesson text'));
    let last = 1;
    d.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(h => {
      const n = +h.tagName[1], want = Math.min(n, last + 1);
      if (want !== n) h.setAttribute('aria-level', want);
      if (h.getClientRects().length) last = want;
    });
    d.querySelectorAll('th').forEach(th => { if (!th.textContent.trim() && !th.children.length) { const td = d.createElement('td'); td.className = th.className; th.replaceWith(td); } });
    d.querySelectorAll('svg[role="img"]').forEach(s => { if (s.querySelector('[tabindex], [role="link"], [role="button"], a')) s.setAttribute('role', 'group'); });
    d.querySelectorAll('g.tl-node[aria-label]').forEach(g => g.removeAttribute('aria-label'));   // named by the words it shows
    d.querySelectorAll('button [data-g]').forEach(e => e.replaceWith(d.createTextNode(e.textContent)));   // no button inside a button
    d.querySelectorAll('.stage-pill[style]').forEach(e => {   // white text on a stage colour: darken until it can be read
      let c = (e.style.backgroundColor.match(/\d+/g) || []).slice(0, 3).map(Number);
      const lum = v => v.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }).reduce((a, x, i) => a + x * [.2126, .7152, .0722][i], 0);
      for (let n = 0; c.length === 3 && n < 12 && 1.05 / (lum(c) + .05) < 4.6; n++) c = c.map(x => Math.round(x * .9));
      if (c.length === 3) e.style.backgroundColor = 'rgb(' + c.join(',') + ')';
    });
    d.querySelectorAll('table').forEach((e, i) => { if (e.scrollWidth > e.clientWidth + 1 && !e.querySelector('[tabindex], a[href], button')) { e.tabIndex = 0; e.setAttribute('aria-label', 'Table ' + (i + 1) + ', scrolls sideways'); } });
    d.querySelectorAll('.diagram').forEach((e, i) => { if (e.querySelector('[tabindex], a[href], button')) return; e.tabIndex = 0; e.setAttribute('role', 'group'); if (!e.getAttribute('aria-label')) e.setAttribute('aria-label', 'Diagram ' + (i + 1)); });
    d.querySelectorAll('nav.rd-pn').forEach((e, i) => e.setAttribute('aria-label', 'Lessons, block ' + (i + 1)));
  }
  function show(html, m){
    urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
    const blob = code => { const u = URL.createObjectURL(new Blob([code], { type:'text/javascript' })); urls.push(u); return u; };
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('meta[http-equiv]').forEach(x => x.remove());
    doc.querySelectorAll('script:not([src])').forEach(s => { const n = doc.createElement('script'); n.src = blob(s.textContent); s.replaceWith(n); });
    const l = doc.createElement('script'); l.src = blob(LINKS); doc.body.appendChild(l);
    // Round 79 reading look (new look only): the frame gets its own copy of the text order the other courses use.
    // Round 80: the frame gets the same fonts as the other courses (Bricolage Grotesque headings, Inter text).
    const ft = doc.createElement('link'); ft.rel = 'stylesheet'; ft.href = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Inter:wght@400;500;600;700&display=swap'; doc.head.appendChild(ft);
    const rd = doc.createElement('link'); rd.rel = 'stylesheet'; rd.href = '/app/hts/hts-read.css?v=5'; doc.head.appendChild(rd);
    if (document.documentElement.classList.contains('look2')) doc.documentElement.classList.add('rd79');
    if (window.CourseWide) window.CourseWide.frame(doc);   // full-width reading look (/course-wide.js), only when it is on
    arabicSummaries(doc);
    const f = document.createElement('iframe');
    f.className = 'ht-frame'; f.title = m.t; f.setAttribute('allow', 'clipboard-write');
    f.srcdoc = '<!DOCTYPE html>' + doc.documentElement.outerHTML;
    document.body.classList.add('in-lesson'); main.classList.add('is-lesson');
    where.textContent = 'Module ' + (C.plan.indexOf(m) + 1) + ' · ' + m.t;
    document.title = 'Module ' + (C.plan.indexOf(m) + 1) + ': ' + m.t + ' | High-Ticket Sales';
    f.addEventListener('load', () => { try { setTimeout(() => forReaders(f.contentDocument), 300); if (document.documentElement.classList.contains('look2')) { leads(f.contentDocument); shell(f.contentDocument); } if (window.CourseWide) window.CourseWide.frameLoaded(f.contentDocument); } catch (e) {} });
    main.innerHTML = ''; main.appendChild(f);
    watchLook();
  }
  // Round 80: list items written as "Short lead: the explanation" get a bold lead, as in the Psychology course, when at
  // least half the items in that list follow the pattern (or are already bold). Only plain lists are looked at.
  const LEAD = /^(\s*)([A-Za-z][^:.!?\n]{1,40}?):(\s+)(?=\S)/;
  function leadOf(li){
    let n = li.firstChild; while (n && n.nodeType === 3 && !n.nodeValue.trim()) n = n.nextSibling;
    if (!n) return null;
    if (n.nodeType === 1) return /^(STRONG|B)$/.test(n.tagName) ? 'done' : null;
    if (n.nodeType !== 3) return null;
    const m = LEAD.exec(n.nodeValue);
    return m && m[2].trim().split(/\s+/).length <= 6 ? { node:n, m } : null;
  }
  function leads(d){
    if (!d) return;
    d.querySelectorAll('.card-body ul:not([class]), .card-body ol:not([class])').forEach(list => {
      if (list.hasAttribute('data-rdl')) return;
      list.setAttribute('data-rdl', '');
      const items = [...list.children].filter(x => x.tagName === 'LI');
      if (items.length < 2) return;
      const hits = items.map(leadOf);
      if (hits.filter(Boolean).length * 2 < items.length) return;
      hits.forEach(h => {
        if (!h || h === 'done') return;
        const s = d.createElement('strong'); s.className = 'rd-lead'; s.textContent = h.m[2] + ':';
        const rest = h.node.nodeValue.slice(h.m[0].length);
        h.node.nodeValue = h.m[1];
        h.node.after(s); s.after(d.createTextNode(' ' + rest));
      });
    });
  }
  // Round 81: the module page gets the same lesson look as the other courses, inside its own layout (new look only).
  //  - the lesson list on the left reads like the module rail: numbered steps, the one you are reading marked, and the
  //    sections of that lesson listed under it (the module's own scroll spy still decides which lesson is current)
  //  - a slim "Lesson 2 of 9" line with clickable segments above the lessons
  //  - named Previous / Next cards at the end of every lesson, and the left and right arrow keys move between lessons
  // Everything is built from the module's own lesson list and headings; nothing is added to its text or progress.
  function shell(d){
    if (!d || !d.body || d.body.hasAttribute('data-rd81')) return;
    const nav = d.getElementById('nav'), mainEl = d.getElementById('main');
    if (!nav || !mainEl) return;
    d.body.setAttribute('data-rd81', '');
    const mk = (tag, cls, txt) => { const e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const name = a => { const c = a.cloneNode(true); c.querySelectorAll('.check, .num').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const links = [...nav.querySelectorAll('li > a[href^="#"]')].filter(a => d.getElementById(a.getAttribute('href').slice(1)));
    const lessons = links.filter(a => a.parentElement.hasAttribute('data-l'));
    const go = a => { const t = a && d.getElementById(a.getAttribute('href').slice(1)); if (t) t.scrollIntoView({ behavior:'smooth', block:'start' }); };

    // the step line
    const step = mk('div', 'rd-step'), lab = mk('p', 'rd-step-lab'), segs = mk('div', 'rd-segs');
    step.append(lab, segs);
    lessons.forEach((a, i) => { const b = mk('button', 'rd-seg'); b.type = 'button'; b.title = 'Lesson ' + (i + 1) + ': ' + name(a); b.setAttribute('aria-label', b.title); b.addEventListener('click', () => go(a)); segs.appendChild(b); });
    mainEl.insertBefore(step, mainEl.firstChild);
    const tb = d.querySelector('.toolbar');
    const top = () => { d.documentElement.style.setProperty('--rd-tb', ((tb && getComputedStyle(tb).position === 'sticky') ? tb.offsetHeight + 5 : 0) + 'px'); };
    top(); d.defaultView.addEventListener('resize', top);

    // named Previous / Next at the end of each lesson and practice block
    links.forEach((a, i) => {
      const card = d.getElementById(a.getAttribute('href').slice(1));
      if (!card || !card.matches('article, section') || card.querySelector(':scope .rd-pn')) return;
      const pn = mk('nav', 'rd-pn'); pn.setAttribute('aria-label', 'Lessons');
      [[links[i - 1], 'Previous', 'prev'], [links[i + 1], 'Next', 'next']].forEach(([t, word, cls]) => {
        if (!t) { pn.appendChild(mk('span', 'rd-pn-gap')); return; }
        const l = mk('a', 'rd-pn-' + cls); l.href = t.getAttribute('href');
        l.append(mk('small', '', word), mk('b', '', name(t)));
        pn.appendChild(l);
      });
      (card.querySelector(':scope > .card-body') || card).appendChild(pn);
    });

    // the sections of the current lesson under it in the list
    let secsFor = null;
    function secs(li){
      nav.querySelectorAll('.rd-secs').forEach(x => x.remove());
      secsFor = li;
      if (!li) return;
      const card = d.getElementById(li.getAttribute('data-l')); if (!card) return;
      const hs = [...card.querySelectorAll(':scope > .card-body > h3')]; if (hs.length < 2) return;
      const ul = mk('ul', 'rd-secs');
      hs.forEach((h, n) => {
        if (!h.id) h.id = li.getAttribute('data-l') + '-s' + (n + 1);
        const x = mk('a', '', h.textContent.replace(/\s+/g, ' ').trim()); x.href = '#' + h.id;
        const item = mk('li'); item.appendChild(x); ul.appendChild(item);
      });
      li.appendChild(ul);
    }

    function sync(){
      const act = nav.querySelector('li > a.active'), li = act && act.parentElement, i = lessons.indexOf(act);
      lab.textContent = i >= 0 ? 'Lesson ' + (i + 1) + ' of ' + lessons.length : (act ? name(act) : lessons.length + ' lessons');
      if (i >= 0) { const t = mk('span', '', name(act)); lab.append(' ', t); }
      [...segs.children].forEach((b, n) => { b.classList.toggle('cur', n === i); b.classList.toggle('done', lessons[n].parentElement.classList.contains('done')); });
      const lessonLi = li && li.hasAttribute('data-l') ? li : null;
      if (lessonLi !== secsFor) secs(lessonLi);
    }
    new MutationObserver(sync).observe(nav, { subtree:true, attributes:true, attributeFilter:['class'] });
    sync();

    // the left and right arrow keys move between lessons, unless you are typing or using a control
    d.addEventListener('keydown', e => {
      if (!d.documentElement.classList.contains('rd79') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const t = e.target; if (t && t.closest && t.closest('input, textarea, select, button, [contenteditable], [role="slider"], [role="tablist"]')) return;
      const act = nav.querySelector('li > a.active'), i = links.indexOf(act);
      const n = links[(i < 0 ? -1 : i) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (n) { e.preventDefault(); go(n); }
    });
  }

  // Keeps the frame's reading look in step if the portal look changes while a module is open.
  let lookWatch = null;
  function watchLook(){
    if (lookWatch) return;
    lookWatch = new MutationObserver(() => {
      const fr = main.querySelector('iframe.ht-frame'), d = fr && fr.contentDocument;
      if (d && d.documentElement) { d.documentElement.classList.toggle('rd79', document.documentElement.classList.contains('look2')); if (document.documentElement.classList.contains('look2')) { leads(d); shell(d); } }
    });
    lookWatch.observe(document.documentElement, { attributes:true, attributeFilter:['class'] });
  }
  // Short Arabic summaries under the section headings, kept in hts/extras.json beside the lessons.
  let AR = {};
  function arabicSummaries(d){
    d.querySelectorAll('h2').forEach(h => {
      const t = AR[h.textContent.replace(/\s+/g, ' ').trim()]; if (!t) return;
      const box = d.createElement('details'), sum = d.createElement('summary'), p = d.createElement('p');
      box.setAttribute('dir', 'rtl'); box.setAttribute('lang', 'ar'); box.setAttribute('style', 'margin:8px 0 14px');
      sum.setAttribute('style', 'cursor:pointer;min-height:32px'); sum.textContent = 'الملخص بالعربية'; p.textContent = t;
      box.appendChild(sum); box.appendChild(p); h.after(box);
    });
  }
  async function openModule(m){
    main.classList.remove('is-lesson'); main.innerHTML = '<p class="cp-msg">Loading the lesson…</p>';
    const r = window.HTS_TEST ? { text:await (await fetch(window.HTS_TEST.content, { cache:'no-store' })).text() } : await file(m.file);
    if (r.error === 'missing') return msg(owner ? 'This module isn’t uploaded yet. Use “Upload a module” on the course page.' : 'This module isn’t uploaded yet. Ask Amr.', ['#/', 'Back to the course']);
    if (r.error || !r.text) return msg('Couldn’t load the lesson. Check your internet and reload.', ['#/', 'Back to the course']);
    AR = {};
    if (!window.HTS_TEST) { const x = await file('extras.json').catch(() => ({})); try { AR = (((JSON.parse(x.text).modules || {})[m.id]) || {}).sections || {}; } catch(e) {} }
    show(r.text, m);
  }

  function route(){
    const id = location.hash.replace(/^#\/?/, '').split('/')[0];
    const m = C.plan.find(x => x.id === id && x.ready);
    if (m) openModule(m); else home();
  }

  // ---------- start: sign-in and access ----------
  async function start(){
    if (window.HTS_TEST) owner = !!window.HTS_TEST.owner;
    if (!window.HTS_TEST) {
      if (!window.supabase || !/^https:\/\//.test(cfg.supabaseUrl || '')) return msg('Couldn’t connect. Check your internet and reload.');
      db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      const { data:{ session } } = await db.auth.getSession();
      if (!session) return msg('Sign in to the app first, then come back here.', ['/app/', 'Go to sign in']);
      let own, ok;
      try { [own, ok] = await Promise.all([db.rpc('is_tracker_admin'), db.rpc('learn_can_open', { p_course:C.access })]); }
      catch(e) { return msg('Couldn’t check your access. Check your internet and reload.'); }
      owner = own.data === true;
      if (!owner && ok.data !== true) return msg('This course isn’t open for you yet. Ask Amr to switch on “High-Ticket Sales course” for you.', ['/app/learn/', 'All courses']);
    }
    window.addEventListener('hashchange', route);
    route();
  }
  start();
})();
