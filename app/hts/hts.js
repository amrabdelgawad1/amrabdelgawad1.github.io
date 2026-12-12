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
    const rd = doc.createElement('link'); rd.rel = 'stylesheet'; rd.href = '/app/hts/hts-read.css?v=3'; doc.head.appendChild(rd);
    if (document.documentElement.classList.contains('look2')) doc.documentElement.classList.add('rd79');
    const f = document.createElement('iframe');
    f.className = 'ht-frame'; f.title = m.t; f.setAttribute('allow', 'clipboard-write');
    f.srcdoc = '<!DOCTYPE html>' + doc.documentElement.outerHTML;
    document.body.classList.add('in-lesson'); main.classList.add('is-lesson');
    where.textContent = 'Module ' + (C.plan.indexOf(m) + 1) + ' · ' + m.t;
    document.title = 'Module ' + (C.plan.indexOf(m) + 1) + ': ' + m.t + ' | High-Ticket Sales';
    f.addEventListener('load', () => { try { if (document.documentElement.classList.contains('look2')) leads(f.contentDocument); } catch (e) {} });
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
  // Keeps the frame's reading look in step if the portal look changes while a module is open.
  let lookWatch = null;
  function watchLook(){
    if (lookWatch) return;
    lookWatch = new MutationObserver(() => {
      const fr = main.querySelector('iframe.ht-frame'), d = fr && fr.contentDocument;
      if (d && d.documentElement) { d.documentElement.classList.toggle('rd79', document.documentElement.classList.contains('look2')); if (document.documentElement.classList.contains('look2')) leads(d); }
    });
    lookWatch.observe(document.documentElement, { attributes:true, attributeFilter:['class'] });
  }
  async function openModule(m){
    main.classList.remove('is-lesson'); main.innerHTML = '<p class="cp-msg">Loading the lesson…</p>';
    const r = window.HTS_TEST ? { text:await (await fetch(window.HTS_TEST.content, { cache:'no-store' })).text() } : await file(m.file);
    if (r.error === 'missing') return msg(owner ? 'This module isn’t uploaded yet. Use “Upload a module” on the course page.' : 'This module isn’t uploaded yet. Ask Amr.', ['#/', 'Back to the course']);
    if (r.error || !r.text) return msg('Couldn’t load the lesson. Check your internet and reload.', ['#/', 'Back to the course']);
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
