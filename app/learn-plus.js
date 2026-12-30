// Round 13 (plan round 4): one course home for all three courses, and Daily review for Marketing and Psychology too.
//   #coursehome/<acq|mkt|psy|dsp>  the same course home for every course: progress, Continue, and the outline
//   #daily                     Daily review now mixes Acquisitions (checked by the database) with Marketing and
//                              Psychology questions you missed (checked here, from the course content you can already open)
// Course content for Marketing and Psychology is downloaded once and kept on this device until it changes.
(function(){
  'use strict';
  const PX = window.PX;
  if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, plural, card, empty, failed, pill, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const page = PX.page;
  const today = () => isoDay(new Date());
  const en = v => v && typeof v === 'object' ? (v.en || Object.values(v)[0] || '') : (v || '');
  const COURSES = {
    acq:{ name:'Acquisitions Playbook', sub:'From the first call to a signed contract.', href:'/course/', key:'course' },
    mkt:{ name:'Marketing', sub:'From the first idea to running a full growth system.', href:'/app/course/', key:'mkt' },
    psy:{ name:'Psychology and Therapy', sub:'Foundations, therapy models, crisis skills, ethics and coaching practice.', href:'/app/psychology/', key:'psy' },
    dsp:{ name:'Dispositions Playbook', sub:'From the signed contract to a funded closing.', href:'/app/dispo/', key:'dsp' },
    own:{ name:'Wholesaling Your Own Deals', sub:'Run your own wholesaling company from Egypt, from setup to a funded closing.', href:'/app/own/', key:'own' },
    cold:{ name:'The Cold Calling Playbook', sub:'Call motivated sellers the right way, from the opener to a clean handoff.', href:'/app/cold/', key:'cold' },
    hts:{ name:'High-Ticket Sales', tab:'High-Ticket', sub:'Close big purchases honestly, from the first question to a clear decision.', href:'/app/hts/', key:'hts' },
    lead:{ name:'The Lead Management Playbook', sub:'Work every lead from the first call to a booked offer and a clean pipeline.', href:'/app/lead/', key:'lead' }
  };
  const EXTRA = {}; (window.EXTRA_COURSES || []).forEach(c => { EXTRA[c.key] = c; COURSES[c.key] = { name:c.title, tab:c.short, sub:c.sub, href:c.path, key:c.key }; });   // Dec 2026 team courses (course-list.js)

  // ---------- course content, kept on this device until it changes ----------
  // The course home and Daily review only need module titles, section ids and quiz questions. Those are kept in a
  // small outline.json next to content.json (Psychology content is about 10 MB). The Course builder writes it when
  // a course is published; if it is missing, Amr's device writes it the first time he opens the course home.
  const mem = {};
  function makeOutline(c){
    if (!c || typeof c !== 'object') return null;
    if (Array.isArray(c.modules)) return { outline:true, modules:c.modules.map(m => ({ id:m.id, num:m.num, code:m.code, title:m.title, desc:m.desc,
      items:(m.items || []).map(i => { const o = { id:i.id, type:i.type }; if (i.exam && i.exam.q) o.exam = { q:{ en:i.exam.q.en || [] } }; return o; }) })) };
    if (c.modules && typeof c.modules === 'object') { const out = {}; Object.keys(c.modules).forEach(k => { const m = c.modules[k] || {}; out[k] = { id:m.id, title:m.title || m.t, quiz:Array.isArray(m.quiz) ? m.quiz : undefined }; }); return { outline:true, modules:out }; }
    return null;
  }
  window.LearnOutline = { make:makeOutline };
  async function fileStamp(bucket, course, name){
    try { const l = await bucket.list(course, { search:name }); const fl = (l.data || []).find(x => x.name === name); return fl ? (fl.updated_at || (fl.metadata || {}).lastModified || '') : ''; } catch(e) { return ''; }
  }
  async function cached(bucket, course, name){
    const stamp = await fileStamp(bucket, course, name);
    if (!stamp) return null;
    const key = '/_course-cache/' + course + '/' + name + '/' + encodeURIComponent(stamp);
    let cache = null; try { cache = await caches.open('course-content-v1'); } catch(e) {}
    if (cache) { try { const hit = await cache.match(key); if (hit) return await hit.json(); } catch(e) {} }
    const x = await bucket.download(course + '/' + name);
    if (x.error || !x.data) return null;
    const text = await x.data.text(), json = JSON.parse(text);
    if (cache) { try { (await cache.keys()).filter(r => r.url.includes('/_course-cache/' + course + '/' + name + '/')).forEach(r => cache.delete(r)); await cache.put(key, new Response(text, { headers:{ 'Content-Type':'application/json' } })); } catch(e) {} }
    return json;
  }
  async function content(course){
    if (mem[course]) return mem[course];
    const bucket = window.AmrCourseFiles ? window.AmrCourseFiles(db()) : db().storage.from('course-content');   // Psychology: R2
    // an outline older than the content (content published some other way) is ignored and written again
    const [os, cs] = await Promise.all([fileStamp(bucket, course, 'outline.json'), fileStamp(bucket, course, 'content.json')]);
    const small = os && (!cs || os >= cs) ? await cached(bucket, course, 'outline.json').catch(() => null) : null;
    if (small) return (mem[course] = small);
    const full = await cached(bucket, course, 'content.json');
    if (!full) throw new Error('no content');
    const o = makeOutline(full);
    if (o && isOwner()) bucket.upload(course + '/outline.json', new Blob([JSON.stringify(o)], { type:'application/json' }), { upsert:true, contentType:'application/json' }).catch(() => {});
    return (mem[course] = o || full);
  }
  async function canOpen(course){
    if (isOwner()) return true;
    const r = course === 'acq' ? await safe(db().rpc('course_has_access')) : await safe(db().rpc('learn_can_open', { p_course:course }));
    return r.data === true;
  }
  async function progress(course){
    const r = await safe(db().from('learn_progress').select('data').eq('user_id', uid()).eq('course', course === 'mkt' ? 'mkt2' : course === 'dsp' ? 'dsp1' : course === 'own' ? 'own1' : course === 'cold' ? 'cold1' : course === 'lead' ? 'lead1' : EXTRA[course] ? EXTRA[course].id : course).maybeSingle());
    return (r.data && r.data.data) || {};
  }

  // ======================================================================
  // One course home
  // ======================================================================
  V.coursehome = { title:'Course home', sec:'hub', async open(el, ok){
    const id = location.hash.split('/')[1] || 'acq', c = COURSES[id] || COURSES.acq;
    const N = window.CourseNav, key = COURSES[id] ? id : 'acq', nm = N.meta(key);
    frame(key);
    el.innerHTML = '<div class="p-wrap px cn-page"><div class="px-body">' + PX.loading + '</div></div>';
    const body = el.querySelector('.px-body');
    if (!await canOpen(id)) { if (ok()) body.innerHTML = card(c.name, '', empty('This course isn’t open for you yet. Ask Amr to switch it on.')); return; }
    let mods = [], groups = null;
    try {
      if (id === 'acq') {
        const [st, cn] = await Promise.all([safe(db().rpc('course_state', { p_content:false })), safe(db().rpc('portal_course_item_counts'))]);
        const s = st.data || {}, quiz = s.quizzes || {}, counts = cn.data || {};
        // done is one key per finished step, "m3/3.2" or "m3/3.2.s4" (a section inside lesson 3.2): count lessons touched
        const doneKeys = Object.keys(s.done || {});
        mods = (s.modules || []).map(m => {
          const lessons = new Set(doneKeys.filter(k => k.startsWith(m.id + '/')).map(k => k.slice(m.id.length + 1).replace(/\.s\d+$/, ''))).size;
          const total = +counts[m.id] || 0, passed = Object.keys(quiz).filter(k => k.startsWith(m.id + '/') && quiz[k].passed).length;
          const done = lessons ? (total ? Math.min(lessons, total) + ' of ' + total + ' lessons' : plural(lessons, 'lesson')) + (passed ? ' · ' + passed + ' quiz' + (passed > 1 ? 'zes' : '') + ' passed' : '') : passed ? passed + ' quiz' + (passed > 1 ? 'zes' : '') + ' passed' : '';
          return { id:m.id, n:m.number, title:m.title, desc:m.description, locked:!m.open, done, complete:!!total && lessons >= total, href:'/course/#/m/' + m.id }; });
      } else if (id !== 'psy') {
        const C = await N.config(id), p = (await progress(id)).m || {};
        const pass = C.pass || (id === 'mkt' ? 80 : 85), passed = id === 'mkt' ? 'Quiz passed · ' : 'Checkpoint passed · ';
        groups = C.stages || null;
        mods = (C.plan || []).map((m, i) => { const s = p[m.id] || {}, best = (s.quiz || {}).best || 0;
          return { id:m.id, n:i + 1, group:m.stage, title:m.t, locked:id === 'mkt' ? m.ready === false : !m.ready, complete:best >= pass, done:best >= pass ? passed + best + '%' : s.seen ? 'Started' + (best ? ' · best ' + best + '%' : '') : '', href:COURSES[id].href + '#/' + m.id }; });
      } else {
        const [k, pr] = await Promise.all([content('psy'), progress('psy')]);
        const kv = pr.kv || {};
        mods = (k.modules || []).map(m => { const items = (m.items || []).filter(i => i.type === 'section'), d = items.filter(i => kv['done:' + m.id + ':' + i.id]).length;
          return { id:m.id, n:m.num, code:m.code, title:en(m.title), desc:en(m.desc), complete:items.length && d === items.length, done:d ? d + ' of ' + items.length + ' sections' : '', href:'/app/psychology/#/' + m.id }; });
      }
    } catch(e) { if (ok()) body.innerHTML = failed(e); return; }
    if (!ok()) return;
    await render(body, key, c, mods, groups);
  }};

  // ---------- the course page: its own colors, the cover, the path, and modules that open to their lessons ----------
  // While it is open the portal menu stays closed (the button at the top opens it).
  function frame(key){
    const root = document.body, m = window.CourseNav.meta(key);
    root.classList.add('cn-course');
    root.style.setProperty('--cn-bg', m.bg); root.style.setProperty('--cn-accent', m.accent); root.style.setProperty('--cn-text', m.text);
    const top = document.querySelector('header.app-bar');
    window.CourseNav.placeMood(top);
    const title = $('title');
    if (title) setTimeout(() => { if (location.hash.startsWith('#coursehome/')) title.innerHTML = '<a href="/app/learn/" class="cn-crumb">Learning Hub</a> / ' + esc(m.short); }, 0);
  }
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#coursehome/')) document.body.classList.remove('cn-course'); });
  // a click beside the opened menu closes it again
  document.addEventListener('click', e => { const b = document.body; if (b.classList.contains('cn-course') && b.classList.contains('menu-open') && !e.target.closest('#drawer, #burger')) b.classList.remove('menu-open'); });

  async function render(body, id, c, mods, groups){
    const N = window.CourseNav, A = window.CourseArt, nm = N.meta(id);
    const open = {};
    const path = N.PATHS.find(p => p.keys.includes(id));
    const keys = [...new Set([id].concat(path ? path.keys : []))];
    await Promise.all(keys.map(async k => { open[k] = k === id || await canOpen(k).catch(() => false); }));
    const cover = (k, n) => N.meta(k) ? A.art({ id:k, title:N.meta(k).title }, !open[k], n || 0) : '';
    await (document.fonts ? document.fonts.load('400 92px Anton').catch(() => {}) : null);
    const look = await N.lookOf(id, A.emblem(id));
    if (!location.hash.startsWith('#coursehome/')) return;
    const total = mods.length, complete = mods.filter(m => m.complete).length, next = mods.find(m => !m.complete && !m.locked) || mods[0];
    const pct = total ? Math.round(complete / total * 100) : 0;
    const switcher = '<details class="cn-switch"><summary>Switch course</summary><div>' + N.TOPICS.map(t => { const list = t.keys.filter(k => COURSES[k] && N.meta(k));
      return list.length ? '<p>' + esc(t.name) + '</p>' + list.map(k => '<a href="#coursehome/' + k + '"' + (k === id ? ' aria-current="page"' : '') + '>' + esc(N.meta(k).title) + '</a>').join('') : ''; }).join('') + '</div></details>';
    const row = m => {
      const thumb = '<span class="cn-thumb">' + N.thumb(look, m.n, m.title) + '</span>';
      const text = '<span class="cn-mt"><b>' + esc(m.n + '. ' + m.title) + '</b><small>' + (m.complete ? '✓ ' : '') + esc(m.locked ? 'Locked' : (m.done || 'Not started')) + '</small></span>' + (m === next ? '<em class="cn-next">Next</em>' : '');
      return m.locked ? '<div class="cn-mod is-locked">' + thumb + text + '</div>'
        : '<details class="cn-mod" data-mod="' + esc(m.id) + '"><summary>' + thumb + text + '<i class="cn-chev" aria-hidden="true"></i></summary><div class="cn-inner"></div></details>';
    };
    const list = arr => '<div class="cn-mods">' + arr.map(row).join('') + '</div>';
    body.innerHTML = switcher +
      '<section class="cn-hero">' + cover(id, total) + '<div><h1>' + esc(c.name) + '</h1><p>' + esc(c.sub) + '</p>' +
        '<div class="cn-prog"><span><i style="width:' + pct + '%"></i></span><b>' + complete + ' of ' + total + ' modules · ' + pct + '%</b></div>' +
        (next ? '<a class="cn-go" href="' + esc(next.href) + '">' + (complete || next.done ? 'Continue: ' : 'Start: ') + esc(next.title) + '</a>' : '') + '</div></section>' +
      (path ? N.pathHtml(path, id, k => cover(k)) : '') +
      (groups ? groups.map((g, gi) => { const l = mods.filter(m => m.group === gi); return l.length ? '<h2 class="cn-h">' + esc(g) + '</h2>' + list(l) : ''; }).join('')
        : '<h2 class="cn-h">Modules</h2>' + list(mods));
    // lessons load when a module is first opened
    body.querySelectorAll('details.cn-mod').forEach(d => d.addEventListener('toggle', async () => {
      const box = d.querySelector('.cn-inner');
      if (!d.open || box.dataset.done) return;
      box.innerHTML = '<p class="cn-note">Loading the lessons…</p>';
      const m = mods.find(x => String(x.id) === d.dataset.mod);
      try {
        const md = (await N.modules(db(), id)).find(x => String(x.id) === d.dataset.mod);
        box.innerHTML = '<div class="cn-lessons">' + N.lessonsHtml(md || { lessons:[], href:m.href }) +
          (md && md.lessons.length && !['acq', 'psy', 'hts'].includes(id) ? '<a href="' + esc(m.href) + '/qa"><span>Questions and answers</span></a>' : '') + '</div>';
        box.dataset.done = '1';
      } catch(e) {
        box.innerHTML = '<p class="cn-note">Couldn’t load the lessons. <a href="' + esc(m.href) + '">Open the module</a></p>';
      }
    }));
    const first = next && body.querySelector('details.cn-mod[data-mod="' + next.id + '"]');
    if (first) first.open = true;
  }
  function loadScript(src){ return new Promise((res, rej) => { if (document.querySelector('script[data-src="' + src + '"]')) return res(); const s = document.createElement('script'); s.src = src; s.dataset.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

  // ======================================================================
  // Daily review across all three courses
  // ======================================================================
  const GAPS = [1, 3, 7, 14, 30, 60];
  async function localCards(){
    const out = [], want = [], loaded = {};   // loaded: courses whose questions and progress were read in full this time
    const [mOk, pOk] = await Promise.all([canOpen('mkt'), canOpen('psy')]);
    const rc = await safe(db().from('review_cards').select('*').eq('user_id', uid()).or('module_id.like.mkt:%,module_id.like.psy:%'));
    const have = {}; (rc.data || []).forEach(r => have[r.card] = r);
    if (mOk) {
      try {
        const [k, p] = await Promise.all([content('mkt'), progress('mkt')]);
        const mods = k.modules || {};
        Object.entries((p.m || {})).forEach(([mid, s]) => { const last = (s.quiz || {}).last; const m = mods[mid]; if (!last || !m || !Array.isArray(m.quiz)) return;
          (last.ok || []).forEach((good, i) => { const q = m.quiz[i]; if (good === false && q) want.push({ id:'mkt:' + mid + ':' + i, module_id:'mkt:' + mid, src:'Marketing ' + mid.replace(/^m0?/, 'module '),
            prompt:q.q, options:q.o.map((t, j) => ({ id:String(j), text:t })), correct:(q.c || []).map(String), multi:(q.c || []).length > 1, explain:q.why, missed:last.at }); }); });
        loaded.mkt = true;
      } catch(e) {}
    }
    if (pOk) {
      try {
        const [k, p] = await Promise.all([content('psy'), progress('psy')]);
        const kv = p.kv || {}, byId = {}; (k.modules || []).forEach(m => byId[m.id] = m);
        Object.keys(kv).filter(x => x.startsWith('qs:')).forEach(key => {
          const [, mid, qid, idx] = key.split(':'), v = String(kv[key]).split('|'); if (v[v.length - 1] !== '0') return;
          const m = byId[mid], it = m && (m.items || []).find(i => i.id === qid), list = it && it.exam && it.exam.q ? (it.exam.q.en || []) : [], q = list[+idx];
          if (q) want.push({ id:'psy:' + mid + ':' + qid + ':' + idx, module_id:'psy:' + mid, src:'Psychology ' + (m.code || mid), prompt:q.stem, options:q.opts.map((t, j) => ({ id:String(j), text:t })), correct:[String(q.ans)], multi:false, explain:q.fb, missed:+v[3] || null });
        });
        loaded.psy = true;
      } catch(e) {}
    }
    const add = want.filter(w => !have[w.id]).map(w => ({ user_id:uid(), card:w.id, module_id:w.module_id, due_on:today(), missed_at:w.missed ? new Date(w.missed).toISOString() : null }));
    if (add.length) { await safe(db().from('review_cards').insert(add)); add.forEach(a => have[a.card] = a); }
    // A due card whose question was since answered right in the course quiz is no longer shown here. Move it on as a right answer,
    // so the Learning Hub's count of due cards (it counts these rows) matches the cards on this page.
    const wanted = new Set(want.map(w => w.id));
    const stale = Object.values(have).filter(h => !wanted.has(h.card) && h.due_on <= today() && loaded[String(h.card).split(':')[0]]);
    await Promise.all(stale.map(h => { const box = Math.min((h.box || 0) + 1, 6), due = new Date(); due.setDate(due.getDate() + GAPS[box - 1]);
      return safe(db().from('review_cards').update({ box, due_on:isoDay(due), last_at:new Date().toISOString() }).eq('user_id', uid()).eq('card', h.card)); }));
    want.forEach(w => { const h = have[w.id]; if (h && h.due_on <= today()) out.push(Object.assign(w, { box:h.box || 0 })); });
    return { cards:out.slice(0, 20), total:Object.keys(have).length };
  }
  V.daily = { title:'Daily review', sec:'hub', async open(el, ok){
    const body = page(el, 'Learning', 'Daily review', 'Questions you missed in any course come back here. Get one right and it comes back later; miss it and it comes back tomorrow. A few minutes a day is enough.');
    const [r, loc] = await Promise.all([safe(db().rpc('portal_review_today')), localCards().catch(() => ({ cards:[], total:0 }))]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const d = r.data || {};
    const acq = (d.cards || []).map(c => ({ id:c.id, srv:true, src:'Acquisitions ' + String(c.module || '').replace(/^m/, 'module '), prompt:c.prompt, options:c.options || [], multi:c.type === 'multiple' || c.type === 'multi', missed:c.missed }));
    const cards = acq.concat(loc.cards);
    let i = 0, right = 0;
    const tiles = () => '<div class="px-tiles"><div class="px-tile"><b>' + (d.streak || 0) + (d.streak === 1 ? ' day' : ' days') + '</b>streak</div><div class="px-tile"><b>' + cards.length + '</b>cards today</div><div class="px-tile"><b>' + ((+d.total || 0) + (loc.total || 0)) + '</b>cards in total</div></div>';
    function show(){
      if (!cards.length) { body.innerHTML = tiles() + card('All done', '', empty(((+d.total || 0) + loc.total ? 'Nothing due today. ' : 'No cards yet. ') + 'Questions you miss in any course quiz are added here on their own.') + '<a class="p-btn is-ghost" href="/app/learn/">Back to the Learning Hub</a>'); return; }
      if (i >= cards.length) { body.innerHTML = tiles() + card('Done for today', right + ' of ' + cards.length + ' right', '<p class="wk-big">Nice work. The ones you missed come back tomorrow.</p><a class="p-btn" href="/app/learn/">Back to the Learning Hub</a>'); return; }
      const c = cards[i];
      body.innerHTML = tiles() + '<section class="p-card wk-rv"><p class="wk-rv-k">Card ' + (i + 1) + ' of ' + cards.length + (c.missed ? ' · missed on ' + esc(fmtDay(c.missed, { month:'short', day:'numeric' })) : '') + ' · ' + esc(c.src) + '</p>' +
        '<h2 class="wk-rv-q">' + esc(c.prompt) + '</h2>' + (c.multi ? '<p class="wk-rv-k">Pick every answer that is right.</p>' : '') +
        '<div class="wk-rv-opts" id="rvOpts">' + c.options.map(o => '<label class="wk-opt"><input type="' + (c.multi ? 'checkbox' : 'radio') + '" name="rv" value="' + esc(o.id) + '"><span>' + esc(o.text) + '</span></label>').join('') + '</div>' +
        '<div class="wk-row"><button class="p-btn" type="button" id="rvCheck">Check</button></div><div id="rvOut" role="status"></div></section>';
      $('rvCheck').addEventListener('click', async () => {
        const picks = [...body.querySelectorAll('#rvOpts input:checked')].map(x => x.value);
        if (!picks.length) return say('rvOut', 'Pick an answer first.');
        $('rvCheck').disabled = true;
        let a;
        if (c.srv) {
          const x = await safe(db().rpc('portal_review_answer', { p_card:c.id, p_picks:picks }));
          if (x.error) { $('rvCheck').disabled = false; return say('rvOut', errText(x, 'Couldn’t check it. Try again.')); }
          a = x.data || {};
        } else {
          const good = picks.length === c.correct.length && picks.every(p => c.correct.includes(p));
          a = { right:good, correct:c.correct, explain:c.explain };
          const box = good ? Math.min((c.box || 0) + 1, 6) : 0, due = new Date(); due.setDate(due.getDate() + (good ? GAPS[box - 1] : 1));
          await safe(db().from('review_cards').update({ box, due_on:isoDay(due), last_at:new Date().toISOString() }).eq('user_id', uid()).eq('card', c.id));
        }
        if (a.right) right++;
        body.querySelectorAll('#rvOpts label').forEach(l => { const v = l.querySelector('input').value; l.classList.toggle('is-right', (a.correct || []).includes(v)); l.classList.toggle('is-wrong', picks.includes(v) && !(a.correct || []).includes(v)); l.querySelector('input').disabled = true; });
        $('rvOut').innerHTML = '<p class="wk-rv-res ' + (a.right ? 'ok' : 'no') + '"><b>' + (a.right ? 'Right.' : 'Not this time.') + '</b> ' + (a.right ? 'This card comes back later.' : 'It comes back tomorrow.') + '</p>' +
          (a.explain && typeof a.explain === 'string' ? '<p class="wk-rv-why">' + esc(a.explain) + '</p>' : '') + '<button class="p-btn" type="button" id="rvNext">' + (i + 1 < cards.length ? 'Next card' : 'Finish') + '</button>';
        $('rvNext').addEventListener('click', () => { i++; show(); });
        $('rvNext').focus();
      });
    }
    show();
  }};
})();
