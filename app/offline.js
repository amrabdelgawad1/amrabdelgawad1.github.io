// H12 Offline reading (Dec 2026): the handbook and lessons you save here open with no internet in the installed app.
// Copies live in this browser only (IndexedDB 'talents-offline') and are removed on sign-out.
// Nothing new is unlocked: the database gives the same pages and lessons it shows you online, and in courses
// only the modules you have already reached are saved. Answer keys and questions are not stored.
(function(){
  'use strict';
  const COURSES = [
    ['acq', 'Acquisitions Playbook'], ['mkt', 'Marketing', 'mkt2', 80], ['own', 'Wholesaling Your Own Deals', 'own1'], ['lead', 'The Lead Management Playbook', 'lead1'],
    ['cold', 'The Cold Calling Playbook', 'cold1'], ['dsp', 'The Dispositions Playbook', 'dsp1'], ['close', 'The Phone Closer Playbook', 'close1'],
    ['objx', 'Objection Handling Mastery', 'objx1'], ['cfin', 'Creative Finance Deals', 'cfin1'], ['comps', 'Underwriting and Comps', 'comps1'],
    ['b2b', 'B2B Appointment Setting', 'b2b1'], ['hts', 'High-Ticket Sales', 'hts1'], ['spsy', 'Sales Psychology', 'spsy1'], ['psy', 'Psychology and Therapy', 'psy'],
    ['crm', 'GHL and CRM Setup', 'crm1'], ['land', 'Land Investing A to Z', 'land1'], ['pm', 'Property Management Basics', 'pm1'],
    ['rent', 'Buy-and-Hold and Section 8 Rentals', 'rent1'], ['reva', 'Virtual Assistant for Real Estate Investors', 'reva1'], ['skip', 'Skip Tracing and List Building', 'skip1'],
    ['tc', 'Transaction Coordination', 'tc1'], ['tcpa', 'TCPA and Calling Rules', 'tcpa1'], ['upwork', 'Freelancing on Upwork from Egypt', 'upwork1']
  ];
  let ar = false; try { ar = localStorage.getItem('appLang') === 'ar'; } catch(e){}
  const AR = { 'Offline library':'مكتبة بدون إنترنت', 'Back to the portal':'العودة إلى البوابة', 'Online':'متصل', 'No internet':'لا يوجد إنترنت',
    'Saved on this device':'المحفوظ على هذا الجهاز', 'Nothing is saved yet. Save pages while you have internet, then read them anywhere.':'لا يوجد شيء محفوظ بعد. احفظ الصفحات وأنت متصل ثم اقرأها في أي مكان.',
    'Save for offline':'حفظ بدون إنترنت', 'Handbook':'الدليل', 'Courses':'الكورسات', 'Save':'حفظ', 'Update':'تحديث', 'Remove':'إزالة', 'Saving…':'جارٍ الحفظ…',
    'Saved':'تم الحفظ', 'Sign in to the portal first, then come back here to save.':'سجّل الدخول إلى البوابة أولًا ثم عد هنا للحفظ.',
    'Could not save. Check your internet and try again.':'تعذر الحفظ. تحقق من الإنترنت وحاول مرة أخرى.', 'Previous':'السابق', 'Next':'التالي', 'Contents':'المحتويات',
    'This page is not saved on this device.':'هذه الصفحة غير محفوظة على هذا الجهاز.', 'Courses save only the modules you have reached.':'تُحفظ من الكورسات الوحدات التي وصلت إليها فقط.',
    'Open this page with internet once every 7 days to keep your saved copies.':'افتح هذه الصفحة مع وجود الإنترنت مرة كل 7 أيام للاحتفاظ بالنسخ المحفوظة.',
    'Key terms':'المصطلحات الأساسية', 'Example':'مثال', 'Loading…':'جارٍ التحميل…' };
  const t = s => (ar && AR[s]) || s;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const md = s => window.CourseMarkdown ? window.CourseMarkdown.render(s) : '<p>' + esc(s) + '</p>';
  if (ar) { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; }

  // Lesson HTML comes from the course files; drop anything that could run or load a frame before showing it.
  function clean(html){
    const d = new DOMParser().parseFromString('<body>' + (html || ''), 'text/html');
    d.querySelectorAll('script,style,iframe,object,embed,form,link,meta,base,button,input,textarea,select').forEach(n => n.remove());
    d.body.querySelectorAll('*').forEach(n => [...n.attributes].forEach(a => { if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) n.removeAttribute(a.name); }));
    return d.body.innerHTML;
  }

  // ---------- device store ----------
  const open = () => new Promise((res, rej) => { const r = indexedDB.open('talents-offline', 1); r.onupgradeneeded = () => r.result.createObjectStore('books', { keyPath:'key' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function tx(mode, fn){ const d = await open(); return new Promise((res, rej) => { const q = d.transaction('books', mode), out = fn(q.objectStore('books')); q.oncomplete = () => { d.close(); res(out && out.result); }; q.onerror = () => { d.close(); rej(q.error); }; }); }
  // Access can end, so a copy does not last for ever: it is removed once the database says you can no longer open it,
  // and everyone but the owner must go online at least once every 7 days to keep it.
  const KEEP = 7 * 86400000;
  async function books(){
    const all = await tx('readonly', s => s.getAll()) || [], old = all.filter(b => !b.owner && Date.now() - (b.checked || b.at) > KEEP);
    for (const b of old) await del(b.key);
    return all.filter(b => !old.includes(b));
  }
  async function recheck(){
    for (const b of await tx('readonly', s => s.getAll()) || []) {
      let r;
      try {
        r = b.key === 'handbook' ? await db.rpc('portal_is_member') : b.key === 'acq' ? await db.rpc('course_state', { p_content:false }) : await db.rpc('learn_can_open', { p_course:b.key });
      } catch(e) { continue; }
      // acq refuses with an error when the course is closed to you; any other failure leaves the copy (it still expires)
      if (b.key === 'acq' ? /^(42501|P0001|28000)$/.test((r.error || {}).code || '') || (!r.error && !r.data) : !r.error && r.data !== true) await del(b.key);
      else if (!r.error) await put(Object.assign(b, { checked:Date.now(), owner }));
    }
  }
  const put = b => tx('readwrite', s => s.put(b));
  const del = k => tx('readwrite', s => s.delete(k));
  const clearAll = () => tx('readwrite', s => s.clear());

  // ---------- online side (loaded only when there is internet) ----------
  let db = null, me = null, owner = false;
  const script = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  async function connect(){
    if (db || !navigator.onLine) return !!me;
    try {
      await script('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js');
      await script('../tracker/config.js?v=4');
      const cfg = window.TRACKER_CONFIG || window.TRACKER || {};
      db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      const { data } = await db.auth.getSession();
      me = data.session && data.session.user;
      if (!me) return false;
      const a = await db.rpc('is_tracker_admin'); owner = a.data === true;
      // another person signed in on this device: the earlier person's copies go
      const all = await tx('readonly', s => s.getAll()) || []; if (all.some(b => b.uid !== me.id)) await clearAll();
      await recheck();
      return true;
    } catch(e) { db = null; return false; }
  }
  const must = r => { if (r.error) throw r.error; return r.data; };

  async function fetchHandbook(){
    const pages = must(await db.from('handbook_pages').select('id,title,body,sort').order('sort').order('id')) || [];
    return pages.map(p => ({ t:p.title, html:clean(md(p.body)) }));
  }
  async function fetchAcq(){
    const s = must(await db.rpc('course_state', { p_content:true }));
    const out = [];
    (s.modules || []).filter(m => m.open).forEach(m => (m.items || []).forEach(it => {
      const body = it.bodyMarkdown || it.instructions;
      if (body) out.push({ group:m.number + '. ' + (m.title || ''), t:it.id + ' ' + (it.title || it.shortTitle || ''), html:clean(md(body)) });
    }));
    return out;
  }
  async function fetchCourse(c){
    const [access, , courseId, pass = 85] = c;
    const file = must(await db.storage.from('course-content').download(access + '/content.json'));
    const body = JSON.parse(await file.text());
    let prog = {};
    if (!owner) { const r = await db.from('learn_progress').select('data').eq('user_id', me.id).eq('course', courseId).maybeSingle(); prog = (r.data && r.data.data && r.data.data.m) || {}; }
    const ids = Object.keys(body.modules || {}).sort(), out = [];
    const passed = id => (((prog[id] || {}).quiz || {}).best || 0) >= pass;
    for (let i = 0; i < ids.length; i++) {
      if (!owner && i > 0 && !passed(ids[i - 1])) break;
      let m = body.modules[ids[i]];
      const a = ar && body.ar && body.ar.modules && body.ar.modules[ids[i]];
      (m.parts || []).forEach((p, j) => {
        const x = (a && a.parts && a.parts[j]) || p;
        const sec = (x.s || []).map((s, k) => '<h3>' + esc(s.h) + '</h3>' + (s.b || ((p.s || [])[k] || {}).b || '')).join('');
        const box = (h, b) => b ? '<h3>' + esc(t(h)) + '</h3>' + b : '';
        const terms = (x.terms || p.terms || []).map(v => '<dt>' + esc(v[0]) + '</dt><dd>' + esc(v[1]) + '</dd>').join('');
        out.push({ group:(m.n || i + 1) + '. ' + ((a && a.t) || m.t || ''), t:(m.n || i + 1) + '.' + (j + 1) + ' ' + (x.t || p.t || ''),
          html:clean(sec + box('Example', x.ex || p.ex) + (terms ? '<h3>' + esc(t('Key terms')) + '</h3><dl>' + terms + '</dl>' : '')) });
      });
    }
    return out;
  }
  // Which courses this person can open: the storage and course rules answer, so nothing is guessed here.
  async function available(){
    const out = [['handbook', 'Handbook']];
    await Promise.all(COURSES.map(async c => {
      try {
        if (c[0] === 'acq') { const r = await db.rpc('course_state', { p_content:false }); if (!r.error && r.data) out.push(c); return; }
        const r = await db.storage.from('course-content').list(c[0], { search:'content.json' });
        if ((r.data || []).some(f => f.name === 'content.json')) out.push(c);
      } catch(e){}
    }));
    const order = ['handbook'].concat(COURSES.map(c => c[0]));
    return out.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }
  async function save(key){
    const c = COURSES.find(x => x[0] === key);
    const items = key === 'handbook' ? await fetchHandbook() : key === 'acq' ? await fetchAcq() : await fetchCourse(c);
    await put({ key, uid:me.id, title:key === 'handbook' ? 'Handbook' : c[1], items, at:Date.now(), checked:Date.now(), owner });
  }

  // ---------- screens ----------
  const when = ms => new Date(ms).toLocaleString(ar ? 'ar-EG' : 'en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  function net(){ $('ofNet').textContent = t(navigator.onLine ? 'Online' : 'No internet'); }
  async function home(){
    if (navigator.onLine) await connect();
    const saved = await books();
    let html = '<section class="of-card"><h2>' + t('Saved on this device') + '</h2>' + (saved.length ? '<ul class="of-list">' + saved.map(b =>
      '<li><span><a href="#/' + b.key + '">' + esc(t(b.title)) + '</a><br><span class="of-note">' + esc(when(b.at)) + ' · ' + b.items.length + '</span></span><button class="of-btn ghost" data-del="' + b.key + '">' + t('Remove') + '</button></li>').join('') + '</ul>'
      : '<p class="of-note">' + t('Nothing is saved yet. Save pages while you have internet, then read them anywhere.') + '</p>') + '</section>';
    $('ofMain').innerHTML = html + '<div id="ofSave"></div>';
    if (!navigator.onLine) return;
    const ok = await connect();
    const box = $('ofSave'); if (!box) return;
    if (!ok) { box.innerHTML = '<p class="of-note">' + t('Sign in to the portal first, then come back here to save.') + '</p>'; return; }
    const list = await available();
    const have = new Set((await books()).map(b => b.key));
    box.innerHTML = '<section class="of-card"><h2>' + t('Save for offline') + '</h2><p class="of-note">' + t('Courses save only the modules you have reached.') + (owner ? '' : ' ' + t('Open this page with internet once every 7 days to keep your saved copies.')) + '</p><p class="of-note" id="ofErr" role="alert"></p><ul class="of-list">' +
      list.map(c => '<li><span>' + esc(t(c[1])) + '</span><button class="of-btn' + (have.has(c[0]) ? ' ghost' : '') + '" data-save="' + c[0] + '">' + t(have.has(c[0]) ? 'Update' : 'Save') + '</button></li>').join('') + '</ul></section>';
  }
  async function read(key, n){
    const b = (await books()).find(x => x.key === key);
    if (!b || !b.items.length) { $('ofMain').innerHTML = '<p class="of-note">' + t('This page is not saved on this device.') + '</p><p><a class="of-crumb" href="#/">' + t('Offline library') + '</a></p>'; return; }
    if (n == null) {
      let last = null, li = '';
      b.items.forEach((it, i) => { if (it.group && it.group !== last) { li += '<li><strong>' + esc(it.group) + '</strong></li>'; last = it.group; } li += '<li><a href="#/' + key + '/' + i + '">' + esc(it.t) + '</a></li>'; });
      $('ofMain').innerHTML = '<p><a class="of-crumb" href="#/">' + t('Offline library') + '</a></p><section class="of-card"><h2>' + esc(t(b.title)) + '</h2><ul class="of-list">' + li + '</ul></section>';
      return;
    }
    const it = b.items[n] || b.items[0];
    $('ofMain').innerHTML = '<p><a class="of-crumb" href="#/' + key + '">' + esc(t(b.title)) + ' · ' + t('Contents') + '</a></p><article class="of-card of-read" dir="auto"><h2>' + esc(it.t) + '</h2>' + clean(it.html) + '</article>' +
      '<div class="of-nav">' + (n > 0 ? '<a class="of-btn ghost" href="#/' + key + '/' + (n - 1) + '">' + t('Previous') + '</a>' : '<span></span>') + (n < b.items.length - 1 ? '<a class="of-btn" href="#/' + key + '/' + (n + 1) + '">' + t('Next') + '</a>' : '') + '</div>';
    window.scrollTo(0, 0);
  }
  function route(){
    const [, key, n] = (location.hash || '#/').split('/');
    return key ? read(key, n == null ? null : +n) : home();
  }
  document.addEventListener('click', async e => {
    const s = e.target.closest('[data-save]'), d = e.target.closest('[data-del]');
    if (d) { await del(d.dataset.del); home(); return; }
    if (!s) return;
    s.disabled = true; s.textContent = t('Saving…');
    try { await save(s.dataset.save); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch(x){} home(); }
    catch(err) { s.disabled = false; s.textContent = t('Save'); const p = $('ofErr'); if (p) p.textContent = t('Could not save. Check your internet and try again.'); }
  });
  $('ofTitle').textContent = t('Offline library'); $('ofBack').textContent = t('Back to the portal');
  addEventListener('online', () => { net(); route(); }); addEventListener('offline', () => { net(); route(); });
  addEventListener('hashchange', route);
  net(); route();
})();
