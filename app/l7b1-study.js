// Lane 7 batch 1: My study plan (#studyplan/<tab>).
//   week        daily study goal with an in-portal reminder, hours per week, course suggestions
//   paths       a learning path for each job, with a path certificate when every course in it is done
//   search      one search across lessons, glossary and saved transcripts
//   highlights  review highlights with spaced repetition, export notes to Word
//   rooms       study rooms on a shared timer
//   forum       a forum per course, with Amr's answers pinned
// Also adds the newer team courses to the Study tools lists (window.LT1.COURSES).
(function(){
  'use strict';
  const PX = window.PX;
  if (!PX) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, pill, table, tr, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const LT = window.LT1 || { COURSES:{} };
  const COURSES = LT.COURSES;
  (window.EXTRA_COURSES || []).forEach(x => { if (!COURSES[x.key]) COURSES[x.key] = { name:x.title, short:x.short, href:x.path, key:x.key, player:true }; });
  const cname = id => (COURSES[id] || {}).short || id;

  const TABS = [['week', 'This week'], ['paths', 'Job paths'], ['search', 'Search courses'], ['highlights', 'Highlights review'], ['rooms', 'Study rooms'], ['forum', 'Course forums']];
  const PAGES = {};
  let timer = null;

  V.studyplan = { title:'My study plan', sec:'hub', async open(el, ok){
    clearInterval(timer);
    const parts = location.hash.split('/'), cur = TABS.some(t => t[0] === parts[1]) ? parts[1] : 'week';
    const body = page(el, 'Learning', 'My study plan', 'Your goal, your path and your study tools in one place.');
    const nav = document.createElement('nav');
    nav.className = 'l7-tabs'; nav.setAttribute('aria-label', 'My study plan');
    nav.innerHTML = TABS.map(t => '<a href="#studyplan/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('');
    body.before(nav);
    try { await PAGES[cur](body, ok, parts[2]); }
    catch(e) { console.warn('studyplan', e); if (ok()) body.innerHTML = failed(e); }
  } };

  // ---------- helpers ----------
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const cairoDay = t => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(t || new Date());
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const shortDay = s => new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone:'UTC', month:'short', day:'numeric' });
  const stamp = s => new Date(s).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const hm = m => { m = Math.round(+m || 0); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; };
  const clock = v => { const [h, m] = v.split(':').map(Number); return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
  async function toolNote(tool){
    const r = await safe(db().from('learn_notes').select('data').eq('user_id', uid()).eq('course', 'tools').eq('tool', tool).maybeSingle());
    const d = r.data && r.data.data; return (d && d.v) || {};
  }
  const saveToolNote = (tool, v) => safe(db().from('learn_notes').upsert({ user_id:uid(), course:'tools', tool, data:{ v, at:Date.now() }, updated_at:new Date().toISOString() }));
  const access = {};
  async function canOpen(id){
    if (isOwner()) return true;
    if (!(id in access)) access[id] = safe(db().rpc('l7_course_access', { p_course:id })).then(r => r.data === true);
    return access[id];
  }
  async function openList(){ const ids = Object.keys(COURSES), ok = await Promise.all(ids.map(canOpen)); return ids.filter((_, i) => ok[i]); }

  // ======================================================================
  // This week: goal, reminder, hours per week, suggestions
  // ======================================================================
  const JOBS = { va:'Real Estate Virtual Assistant', caller:'Cold Caller', lead:'Lead Manager', acq:'Acquisitions Rep', closer:'Closer', dispo:'Dispositions', owner:'Business Owner' };
  const PLACE = { call:'caller', lead:'lead', acq:'acq', close:'closer', dispo:'dispo', own:'owner', mkt:'owner' };
  const jobOf = (goal, st) => (goal && goal.job) || PLACE[st.placement] || (/virtual|assistant|\bva\b/i.test(st.role || '') ? 'va' : /lead/i.test(st.role || '') ? 'lead' : /acq/i.test(st.role || '') ? 'acq' : /dispo/i.test(st.role || '') ? 'dispo' : /clos/i.test(st.role || '') ? 'closer' : /call/i.test(st.role || '') ? 'caller' : isOwner() ? 'owner' : 'caller');

  // Next courses for this job first, then one course that follows something already finished.
  function suggest(st, job, open){
    const out = [], seen = new Set(), all = {};
    (st.paths || []).forEach(p => p.steps.forEach(s => { all[s.course] = s; }));
    const add = (course, why) => { if (out.length < 3 && !seen.has(course) && open.includes(course) && !(all[course] || {}).done) { seen.add(course); out.push({ course, why }); } };
    const path = (st.paths || []).find(p => p.key === job);
    if (path) path.steps.forEach(s => add(s.course, s.passed ? 'You started it and it is on your job path' : 'Next on your job path'));
    const AFTER = { cold:'lead', lead:'acq', acq:'comps', comps:'close', close:'objx', objx:'spsy', dsp:'tc', own:'mkt', reva:'crm', crm:'skip', skip:'cold', tcpa:'cold', tc:'cfin', mkt:'b2b', b2b:'upwork', rent:'pm', land:'comps', psy:'psyx' };
    Object.values(all).filter(s => s.done).forEach(s => { if (AFTER[s.course]) add(AFTER[s.course], 'Follows a course you finished'); });
    Object.keys(AFTER).forEach(k => add(k, 'Open to you and not finished'));
    return out;
  }

  PAGES.week = async (body, ok) => {
    const from = addDays(cairoDay(), -83);
    const [g, t, s, open] = await Promise.all([
      safe(db().from('learn_goals').select('*').eq('user_id', uid()).maybeSingle()),
      safe(db().from('learn_study_time').select('day,course,minutes').eq('user_id', uid()).gte('day', from)),
      safe(db().rpc('learn_path_state')), openList()]);
    if (!ok()) return;
    if (g.error || t.error || s.error) { body.innerHTML = failed(g.error || t.error || s.error); return; }
    const goal = g.data || null, st = s.data || {}, today = cairoDay(), byDay = {};
    (t.data || []).forEach(r => { byDay[r.day] = (byDay[r.day] || 0) + (+r.minutes || 0); });
    const done = byDay[today] || 0, want = goal ? goal.daily_minutes : 20;
    // weeks start on Sunday
    const sunday = addDays(today, -new Date(today + 'T12:00:00Z').getUTCDay());
    const weeks = Array.from({ length:8 }, (_, i) => { const a = addDays(sunday, -7 * i); let m = 0, met = 0; for (let k = 0; k < 7; k++) { const d = byDay[addDays(a, k)] || 0; m += d; if (d >= want) met++; } return { a, m, met }; });
    const max = Math.max(60, ...weeks.map(w => w.m));
    const times = []; for (let h = 0; h < 24; h++) ['00', '30'].forEach(m => times.push(String(h).padStart(2, '0') + ':' + m));
    const at = goal && goal.remind_at ? String(goal.remind_at).slice(0, 5) : '';
    const job = jobOf(goal, st), next = suggest(st, job, open);
    body.innerHTML =
      card('Today', done >= want ? 'Goal met' : '', '<p class="l7-big">' + esc(done + ' of ' + want + ' minutes') + '</p><div class="l7-bar"><i data-w="' + Math.min(100, Math.round(done / want * 100)) + '"></i></div>' +
        '<form class="px-form" id="l7Goal"><label class="sc-f"><span>Minutes a day</span><input type="number" id="l7Min" min="5" max="600" step="5" value="' + want + '"></label>' +
        '<label class="sc-f"><span>Remind me at</span><select id="l7At"><option value="">No reminder</option>' + times.map(v => '<option value="' + v + '"' + (v === at ? ' selected' : '') + '>' + clock(v) + '</option>').join('') + '</select></label>' +
        '<label class="sc-f"><span>Job I am working toward</span><select id="l7Job">' + Object.entries(JOBS).map(([k, v]) => '<option value="' + k + '"' + (k === job ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></label>' +
        '<button class="p-btn" type="submit">Save</button><p class="p-empty" id="l7GMsg" role="status"></p></form>' +
        '<p class="p-empty">The reminder is a portal notification, sent only on days you have not reached your goal. It uses this device’s time zone.</p>') +
      card('Hours per week', '8 weeks', table(['Week of', 'Studied', 'Days on goal', ''], weeks.map(w => tr([esc(shortDay(w.a)), esc(hm(w.m)), esc(w.met + ' of 7'), '<div class="l7-bar l7-mini"><i data-w="' + Math.round(w.m / max * 100) + '"></i></div>'])))) +
      card('Suggested for you', JOBS[job], next.length ? next.map(n => '<div class="p-row"><span><b>' + esc((COURSES[n.course] || {}).name || n.course) + '</b><br><small>' + esc(n.why) + '</small></span><a class="p-btn is-ghost" href="' + esc((COURSES[n.course] || {}).href || '/app/learn/') + '">Open</a></div>').join('') : empty('Nothing to suggest yet. Ask Amr to open a course for you.'));
    body.querySelectorAll('.l7-bar i').forEach(i => { i.style.width = i.dataset.w + '%'; });
    body.querySelector('#l7Goal').addEventListener('submit', async e => {
      e.preventDefault();
      const msg = body.querySelector('#l7GMsg'), m = Math.round(+body.querySelector('#l7Min').value);
      if (!(m >= 5 && m <= 600)) { msg.textContent = 'Pick between 5 and 600 minutes.'; return; }
      let tz = 'Africa/Cairo'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch(err) {}
      msg.textContent = 'Saving…';
      const r = await safe(db().from('learn_goals').upsert({ user_id:uid(), daily_minutes:m, remind_at:body.querySelector('#l7At').value || null, tz, job:body.querySelector('#l7Job').value, updated_at:new Date().toISOString() }));
      if (r.error) { msg.textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      PAGES.week(body, ok);
    });
  };

  // ======================================================================
  // Job paths and path certificates
  // ======================================================================
  PAGES.paths = async (body, ok) => {
    const [s, g, me, open] = await Promise.all([safe(db().rpc('learn_path_state')), safe(db().from('learn_goals').select('job').eq('user_id', uid()).maybeSingle()),
      safe(db().from('members').select('name').eq('user_id', uid()).maybeSingle()), openList()]);
    if (!ok()) return;
    if (s.error) { body.innerHTML = failed(s.error); return; }
    const st = s.data || {}, job = jobOf(g.data, st), certs = {};
    (st.certs || []).forEach(c => { certs[c.path] = c; });
    const name = (me.data && me.data.name) || (isOwner() ? 'Amr Abdelgawad' : '');
    const paths = (st.paths || []).slice().sort((a, b) => (b.key === job) - (a.key === job));
    body.innerHTML = paths.map(p => {
      const c = certs[p.key], all = p.steps.every(x => x.done), n = p.steps.filter(x => x.done).length;
      return card(p.title, p.key === job ? 'Your job path' : n + ' of ' + p.steps.length + ' courses done',
        '<ol class="l7-path">' + p.steps.map(x => {
          const K = COURSES[x.course] || {};
          return '<li class="' + (x.done ? 'is-done' : '') + '"><span><b>' + esc(K.name || x.course) + '</b><br><small>' + esc((x.passed || 0) + ' of ' + (x.total || 0) + ' modules passed' + (x.needs_cert && !x.done ? ' · certificate needed' : '')) + '</small></span>' +
            (x.done ? pill('Done', 'ok') : open.includes(x.course) ? '<a class="p-btn is-ghost" href="' + esc(K.href || '/app/learn/') + '">Open</a>' : pill('Locked')) + '</li>';
        }).join('') + '</ol>' +
        (c ? (c.revoked ? '<p class="p-empty">This path certificate was withdrawn.</p>' : '<p><a class="p-btn" href="/cert/?c=' + encodeURIComponent(c.code) + '">See your path certificate</a></p>')
          : all ? '<form class="px-form" data-claim="' + esc(p.key) + '"><label class="sc-f"><span>Name on the certificate</span><input type="text" maxlength="80" value="' + esc(name) + '" required></label><button class="p-btn" type="submit">Get path certificate</button><p class="p-empty" role="status"></p></form>' : ''));
    }).join('') + (st.all_certs ? card('Path certificates issued', 'only you see this', st.all_certs.length ? st.all_certs.map(c => '<div class="p-row"><span><b>' + esc(c.name) + '</b><br><small>' + esc(c.title + ' · ' + c.code + ' · ' + shortDay(c.issued_on)) + '</small></span>' +
      btn(c.revoked ? 'Restore' : 'Withdraw', 'data-rev="' + c.id + '" data-on="' + (c.revoked ? '' : '1') + '"', true) + '</div>').join('') : empty('None yet.')) : '');
    body.onsubmit = async e => {
      const f = e.target.closest('[data-claim]'); if (!f) return;
      e.preventDefault();
      const msg = f.querySelector('[role=status]'); msg.textContent = 'Saving…';
      const r = await safe(db().rpc('learn_path_claim', { p_path:f.dataset.claim, p_name:f.querySelector('input').value }));
      if (r.error) { msg.textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      PAGES.paths(body, ok);
    };
    body.onclick = async e => {
      const b = e.target.closest('[data-rev]'); if (!b) return;
      b.disabled = true;
      const r = await safe(db().from('learn_path_certs').update({ revoked_at:b.dataset.on ? new Date().toISOString() : null }).eq('id', +b.dataset.rev));
      if (r.error) { b.disabled = false; return; }
      PAGES.paths(body, ok);
    };
  };

  // ======================================================================
  // Search across courses
  // ======================================================================
  const strip = h => String(h || '').replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[*_#|]/g, ' ').replace(/\s+/g, ' ').trim();
  const strings = (o, out) => { if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(v => strings(v, out)); return out; };
  const en = v => (v && typeof v === 'object') ? (v.en || v.ar || '') : (v || '');
  let index = null;
  async function buildIndex(){
    if (index) return index;
    const open = await openList(), out = [];
    const jobs = [];
    // Player courses: English from the shared Study tools index, plus their Arabic where a course has it
    jobs.push(async () => { if (LT.searchItems) (await LT.searchItems()).forEach(x => out.push(x)); });
    jobs.push(async () => {
      for (const id of open.filter(i => (COURSES[i] || {}).player)) {
        const C = LT.content && await LT.content(id), A = (C && C.ar && C.ar.modules) || {};
        Object.entries(A).forEach(([mid, m]) => (m.parts || []).forEach((p, i) => out.push({ kind:'Lesson', title:p.t || mid, sub:cname(id) + ' · ' + mid.replace(/^m0?/, 'Module '), text:strip(strings(p, []).join(' ')), href:COURSES[id].href + '#/' + mid + '/' + (i + 1) })));
      }
    });
    if (open.includes('acq')) jobs.push(async () => {
      const r = await safe(db().rpc('course_state', { p_content:true }));
      ((r.data || {}).modules || []).forEach(m => (m.items || []).forEach(it => { if (it.bodyMarkdown) out.push({ kind:'Lesson', title:it.title, sub:cname('acq') + ' · Module ' + m.number, text:strip(it.bodyMarkdown), href:'/course/#/m/' + m.id + '/l/' + it.id }); }));
    });
    if (open.includes('psy')) jobs.push(async () => {
      const files = window.AmrCourseFiles ? window.AmrCourseFiles(db()) : db().storage.from('course-content');
      const f = await files.download('psy/content.json'); if (!f || f.error || !f.data) return;
      const C = JSON.parse(await f.data.text());
      (C.modules || []).forEach(m => (m.items || []).forEach(it => out.push({ kind:'Lesson', title:en(it.title), sub:cname('psy') + ' · Module ' + m.num, text:strip(strings(it, []).join(' ')), href:'/app/psychology/#/' + m.id + '/' + it.id })));
    });
    if (open.includes('hts')) jobs.push(async () => {
      const f = await db().storage.from('course-content').download('hts/m01.html'); if (!f || f.error || !f.data) return;
      out.push({ kind:'Lesson', title:'Mindset and the Role of a Closer', sub:cname('hts') + ' · Module 1', text:strip(await f.data.text()), href:'/app/hts/' });
    });
    jobs.push(async () => { if (LT.glossary) (await LT.glossary()).forEach(x => out.push({ kind:'Glossary', title:x.term + (x.term_ar ? ' · ' + x.term_ar : ''), sub:cname(x.course) + ' · ' + x.where, text:x.def + ' ' + x.def_ar, href:x.href })); });
    for (const j of jobs) { try { await j(); } catch(e) { console.warn('course search', e); } }
    return (index = out);
  }
  function snippet(text, q){
    const i = text.toLowerCase().indexOf(q), a = Math.max(0, i - 60);
    return i < 0 ? esc(text.slice(0, 140)) : (a ? '…' : '') + esc(text.slice(a, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length, i + q.length + 90)) + '…';
  }
  PAGES.search = async (body, ok) => {
    body.innerHTML = '<form class="px-form" id="l7S" role="search"><label class="sc-f px-wide"><span>Search lessons, glossary and your transcripts</span><input type="search" id="l7Q" autocomplete="off"></label><button class="p-btn" type="submit">Search</button></form><div id="l7R">' + empty('Type at least two letters.') + '</div>';
    let run = 0;
    body.querySelector('#l7S').addEventListener('submit', async e => {
      e.preventDefault();
      const q = body.querySelector('#l7Q').value.trim().toLowerCase(), box = body.querySelector('#l7R'), mine = ++run;
      if (q.length < 2) { box.innerHTML = empty('Type at least two letters.'); return; }
      box.innerHTML = PX.loading;
      const [all, tx] = await Promise.all([buildIndex(), safe(db().from('transcripts').select('id,title,text').ilike('text', '%' + q.replace(/[%_\\]/g, '\\$&') + '%').limit(20))]);
      if (!ok() || mine !== run) return;
      const hits = all.map(x => ({ x, score:(x.title.toLowerCase().includes(q) ? 2 : 0) + (x.text.toLowerCase().includes(q) ? 1 : 0) })).filter(h => h.score).sort((a, b) => b.score - a.score).map(h => h.x)
        .concat((tx.data || []).filter(r => String(r.text || '').toLowerCase().includes(q)).map(r => ({ kind:'Transcript', title:r.title, sub:'Your transcripts', text:r.text, href:'#transcripts' })));
      box.innerHTML = card(plural(hits.length, 'result'), hits.length > 60 ? 'first 60' : '', hits.length ? hits.slice(0, 60).map(x => '<a class="p-row l7-hit" href="' + esc(x.href) + '"><span><b>' + esc(x.title) + '</b> ' + pill(x.kind, 'plain') + '<br><small>' + esc(x.sub) + '</small><br><span class="l7-snip">' + snippet(x.text, q) + '</span></span></a>').join('') : empty('Nothing found.'));
    });
  };

  // ======================================================================
  // Highlights: review with spaced repetition, export to Word
  // ======================================================================
  const BOX_DAYS = [0, 1, 3, 7, 14, 30];
  async function highlights(){
    const [n, b] = await Promise.all([safe(db().from('learn_notes').select('course,data').eq('user_id', uid()).eq('tool', 'hl')),
      safe(db().from('learn_bookmarks').select('course,title,note').eq('user_id', uid()))]);
    const list = [];
    (n.data || []).forEach(r => { const d = (r.data && 'v' in r.data ? r.data.v : r.data) || {}; Object.entries(d).forEach(([k, l]) => (Array.isArray(l) ? l : []).forEach(h => list.push({ id:r.course + '|' + k + '|' + (h.at || h.t), course:r.course, where:h.w || k, t:h.t, n:h.n || '' }))); });
    return { list, saved:b.data || [], error:n.error };
  }
  // Hide every longer third word so there is something to recall
  const blank = s => { let n = 0; return String(s).split(' ').map(w => w.length > 3 && ++n % 3 === 0 ? '_____' : w).join(' '); };
  function wordFile(list, saved){
    const by = {}; list.forEach(h => (by[h.course] = by[h.course] || []).push(h));
    const html = '<html><head><meta charset="utf-8"><title>Course notes</title></head><body><h1>Course notes</h1>' +
      Object.entries(by).map(([c, l]) => '<h2>' + esc((COURSES[c] || {}).name || c) + '</h2>' + l.map(h => '<h3 dir="auto">' + esc(h.where) + '</h3><p dir="auto">' + esc(h.t) + '</p>' + (h.n ? '<p dir="auto"><i>' + esc(h.n) + '</i></p>' : '')).join('')).join('') +
      (saved.length ? '<h2>Saved lesson parts</h2><ul>' + saved.map(x => '<li dir="auto">' + esc(cname(x.course) + ': ' + x.title + (x.note ? ' (' + x.note + ')' : '')) + '</li>').join('') + '</ul>' : '') + '</body></html>';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + html], { type:'application/msword' })); a.download = 'course-notes.doc';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  PAGES.highlights = async (body, ok) => {
    const [{ list, saved, error }, st] = await Promise.all([highlights(), toolNote('hlrev')]);
    if (!ok()) return;
    if (error) { body.innerHTML = failed(error); return; }
    let queue = list.filter(h => !st[h.id] || st[h.id].d <= Date.now()).sort((a, b) => ((st[a.id] || {}).b || 0) - ((st[b.id] || {}).b || 0));
    let shown = false;
    const draw = () => {
      const h = queue[0];
      body.innerHTML = '<div class="px-tools">' + btn('Export notes to Word', 'id="l7Word"', true) + '<span class="p-empty">' + esc(plural(list.length, 'highlight') + ' · ' + queue.length + ' due now') + '</span></div>' +
        (h ? card(cname(h.course), esc(h.where), '<p class="l7-big" dir="auto">' + esc(shown ? h.t : blank(h.t)) + '</p>' + (h.n ? '<p dir="auto"><small>' + esc(h.n) + '</small></p>' : '') +
            '<div class="px-tools">' + (shown ? btn('I remembered it', 'data-k="1"') + btn('Not yet', 'data-k="0"', true) : btn('Show it', 'data-show')) + '</div>')
          : card('Highlights review', '', empty(list.length ? 'All done for now. Come back tomorrow.' : 'No highlights yet. Select text in a lesson and tap Highlight.')));
    };
    body.onclick = e => {
      if (e.target.closest('#l7Word')) return wordFile(list, saved);
      if (e.target.closest('[data-show]')) { shown = true; return draw(); }
      const k = e.target.closest('[data-k]'); if (!k) return;
      const h = queue.shift(), s = st[h.id] || { b:0 };
      s.b = k.dataset.k === '1' ? Math.min(5, s.b + 1) : 0;
      s.d = Date.now() + (s.b ? BOX_DAYS[s.b] * 864e5 : 10 * 6e4);
      st[h.id] = s; shown = false; saveToolNote('hlrev', st); draw();
    };
    draw();
  };

  // ======================================================================
  // Study rooms: one shared clock per room, so everyone works and breaks together
  // ======================================================================
  const ROOMS = [['focus25', 'Focus room', 25, 5], ['deep50', 'Deep work room', 50, 10], ['sprint15', 'Sprint room', 15, 3]];
  const phase = (work, rest) => { const len = (work + rest) * 60, p = Math.floor(Date.now() / 1000) % len; return p < work * 60 ? ['Studying', work * 60 - p] : ['Break', len - p]; };
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  PAGES.rooms = async (body, ok) => {
    let mine = null, note = '', people = [], tick = 0;
    const first = await safe(db().rpc('learn_room_ping', {}));
    if (!ok()) return;
    if (first.error) { body.innerHTML = failed(first.error); return; }
    people = first.data || [];
    const who = id => { const l = people.filter(p => p.room === id); return l.length ? l.map(p => '<span class="l7-who">' + esc(p.name) + (p.note ? ': ' + esc(p.note) : '') + '</span>').join('') : '<span class="p-empty">Nobody here yet.</span>'; };
    body.innerHTML = '<label class="sc-f"><span>What are you working on? (optional, others in the room see it)</span><input type="text" id="l7Note" maxlength="80"></label>' +
      ROOMS.map(([id, name, w, r]) => card(name, w + ' min study, ' + r + ' min break', '<p class="l7-clock"><b data-ph="' + id + '"></b> <span data-left="' + id + '"></span></p><div class="l7-people" data-who="' + id + '"></div><div class="px-tools">' + btn('Join', 'data-join="' + id + '"') + '</div>')).join('');
    const paint = () => ROOMS.forEach(([id, , w, r]) => {
      const [p, left] = phase(w, r), ph = body.querySelector('[data-ph="' + id + '"]');
      if (!ph) return;
      if (ph.textContent !== p) ph.textContent = p;
      body.querySelector('[data-left="' + id + '"]').textContent = mmss(left);
    });
    const paintWho = () => ROOMS.forEach(([id]) => {
      const box = body.querySelector('[data-who="' + id + '"]'), b = body.querySelector('[data-join="' + id + '"]');
      if (!box) return;
      box.innerHTML = who(id); b.textContent = mine === id ? 'Leave' : 'Join'; b.classList.toggle('is-ghost', mine === id);
    });
    const ping = async room => { const r = await safe(db().rpc('learn_room_ping', room ? { p_room:room, p_note:note } : {})); if (!r.error && ok()) { people = r.data || []; paintWho(); } };
    body.onclick = e => {
      const j = e.target.closest('[data-join]'); if (!j) return;
      note = body.querySelector('#l7Note').value.trim();
      mine = mine === j.dataset.join ? null : j.dataset.join; paintWho(); ping(mine || 'leave');
    };
    paint(); paintWho();
    timer = setInterval(() => {
      if (!ok() || !body.isConnected || !location.hash.startsWith('#studyplan/rooms')) { clearInterval(timer); if (mine) safe(db().rpc('learn_room_ping', { p_room:'leave' })); return; }
      paint();
      if (++tick % 30 === 0) ping(mine);
    }, 1000);
  };

  // ======================================================================
  // Course forums
  // ======================================================================
  PAGES.forum = async (body, ok, course) => {
    const open = await openList(); if (!ok()) return;
    if (!open.length) { body.innerHTML = card('Course forums', '', empty('No courses are open to you yet.')); return; }
    const cur = open.includes(course) ? course : open[0];
    const r = await safe(db().from('learn_forum_posts').select('*').eq('course', cur).order('created_at', { ascending:false }).limit(300));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const all = r.data || [], tops = all.filter(p => !p.parent_id).sort((a, b) => (b.pinned - a.pinned) || String(b.created_at).localeCompare(String(a.created_at)));
    const replies = id => all.filter(p => p.parent_id === id).sort((a, b) => (b.pinned - a.pinned) || String(a.created_at).localeCompare(String(b.created_at)));
    const acts = p => (isOwner() ? btn(p.pinned ? 'Unpin' : 'Pin', 'data-pin="' + p.id + '"', true) + btn(p.hidden ? 'Show' : 'Hide', 'data-hide="' + p.id + '"', true) : '') +
      (isOwner() || p.author === uid() ? btn('Delete', 'data-del="' + p.id + '"', true) : '');
    const one = p => '<div class="l7-post' + (p.by_owner ? ' is-owner' : '') + '"><small>' + esc(p.author_name) + ' · ' + esc(stamp(p.created_at)) + '</small> ' + (p.pinned ? pill('Pinned', 'ok') : '') + (p.hidden ? pill('Hidden', 'no') : '') +
      (p.title ? '<h3 dir="auto">' + esc(p.title) + '</h3>' : '') + '<p class="px-pre" dir="auto">' + esc(p.body) + '</p><div class="l7-acts">' + acts(p) + '</div></div>';
    body.innerHTML = '<label class="sc-f"><span>Course</span><select id="l7Fc">' + open.map(c => '<option value="' + c + '"' + (c === cur ? ' selected' : '') + '>' + esc((COURSES[c] || {}).name || c) + '</option>').join('') + '</select></label>' +
      card('Start a topic', '', '<form class="px-form" data-post=""><label class="sc-f px-wide"><span>Title</span><input type="text" name="title" maxlength="160" required></label><label class="sc-f px-wide"><span>Your question or tip</span><textarea name="body" rows="3" maxlength="2000" required></textarea></label><button class="p-btn" type="submit">Post</button><p class="p-empty" role="status"></p></form>') +
      (tops.length ? tops.map(p => '<section class="p-card l7-thread">' + one(p) + '<div class="l7-replies">' + replies(p.id).map(one).join('') + '</div><form class="px-form" data-post="' + p.id + '"><label class="sc-f px-wide"><span>Reply</span><textarea name="body" rows="2" maxlength="2000" required></textarea></label><button class="p-btn is-ghost" type="submit">Reply</button><p class="p-empty" role="status"></p></form></section>').join('')
        : card('Topics', '', empty('No topics yet. Start the first one.')));
    body.onchange = e => { if (e.target.id === 'l7Fc') location.hash = '#studyplan/forum/' + e.target.value; };
    body.onsubmit = async e => {
      const f = e.target.closest('[data-post]'); if (!f) return;
      e.preventDefault();
      const msg = f.querySelector('[role=status]'), text = f.elements.body.value.trim();
      if (text.length < 3) { msg.textContent = 'Write a little more.'; return; }
      const b = f.querySelector('button'); b.disabled = true;
      const row = { course:cur, body:text, parent_id:f.dataset.post ? +f.dataset.post : null, title:f.elements.title ? f.elements.title.value.trim() || null : null };
      const w = await safe(db().from('learn_forum_posts').insert(row));
      if (w.error) { b.disabled = false; msg.textContent = errText(w, 'Couldn’t post it. Try again.'); return; }
      PAGES.forum(body, ok, cur);
    };
    body.onclick = async e => {
      const t = e.target.closest('[data-pin],[data-hide],[data-del]'); if (!t) return;
      const id = +(t.dataset.pin || t.dataset.hide || t.dataset.del), p = all.find(x => +x.id === id); if (!p) return;
      if (t.dataset.del && !t.dataset.sure) { t.dataset.sure = '1'; t.textContent = 'Tap again to delete'; return; }
      t.disabled = true;
      const q = db().from('learn_forum_posts');
      const w = await safe(t.dataset.del ? q.delete().eq('id', id) : q.update(t.dataset.pin ? { pinned:!p.pinned } : { hidden:!p.hidden }).eq('id', id));
      if (w.error) { t.disabled = false; return; }
      PAGES.forum(body, ok, cur);
    };
  };
})();
