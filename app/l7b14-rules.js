// Lane 7 batch 14: Learning rules (#learnrules/<tab>, Amr), Fast track test (#fasttrack), Scores by role (#rolescores),
// the "lesson behind this" link on procedures, and page gates. Load this file after the other page files, so the
// gates can reach their pages. Everything is off until Amr sets it. Table set: l7b14 migration.
// Needs extras-core.js, course-list.js, lt1-tools.js and l8b3-study.js first.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, pill, f, opt, table, tr, page, errText, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const sel = (name, pairs, cur) => '<select name="' + name + '" data-' + name + '>' + pairs.map(([v, l]) => opt(v, l, String(v) === String(cur))).join('') + '</select>';
  const status = '<p role="status" data-msg></p>';
  const say = (body, t) => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = t; };
  const PARTS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Getting their number', 'Offer framing', 'Objection handling', 'Listening and talk ratio', 'Close and next step'];
  const ROLES = [['caller', 'Cold caller'], ['lead', 'Lead manager'], ['closer', 'Closer']];
  const S = { course:'cold', role:'caller', who:'' };

  function courses(){
    const lt = (window.LT1 && window.LT1.COURSES) || {};
    const base = Object.keys(lt).filter(id => lt[id].player && id !== 'psy').map(id => [lt[id].key, lt[id].short]);
    return base.concat((window.EXTRA_COURSES || []).filter(c => !base.some(b => b[0] === c.key)).map(c => [c.key, c.short || c.title]));
  }
  const cname = key => (courses().find(c => c[0] === key) || [key, key])[1];
  const content = key => window.L8K ? window.L8K.content(key).catch(() => null) : Promise.resolve(null);
  // the learner's saved progress for one course: the player's own row
  async function progress(key){
    const r = await safe(db().from('learn_progress').select('course,data').eq('user_id', uid()));
    if (r.error) throw r.error;
    return (r.data || []).find(x => String(x.course).replace(/\d+$/, '') === key.replace(/\d+$/, '')) || null;
  }
  const best = (row, module) => +((((row || {}).data || {}).m || {})[module] || { quiz:{} }).quiz.best || 0;
  const passMark = (C, key) => +(C && C.pass) || (key === 'mkt' ? 80 : 85);
  const modNum = id => +String(id).slice(1);

  // ---------- page gates: a page opens for the team once a module quiz is passed (never for Amr) ----------
  const NEVER = /^(home|help|account|settings|security|me|notifications|fasttrack|learnrules)$/;
  const gateable = () => Object.keys(V).filter(k => V[k] && V[k].open && V[k].sec !== 'owner' && V[k].sec !== 'hub' && !NEVER.test(k));
  let gates = null;
  const readGates = () => gates || (gates = safe(db().from('l7_page_gates').select('page,course,module_id')).then(r => { if (r.error) { gates = null; return []; } return r.data || []; }));
  async function blocked(name){
    if (!T().db || isOwner()) return null;
    const g = (await readGates()).find(x => x.page === name); if (!g) return null;
    try {
      const [row, C] = await Promise.all([progress(g.course), content(g.course)]);
      return best(row, g.module_id) >= passMark(C, g.course) ? null : g;
    } catch (e) { return null; }   // if progress can't be read, the page opens as usual
  }
  Object.keys(V).forEach(name => {
    const view = V[name];
    if (!view || !view.open || view.sec === 'owner' || view.sec === 'hub' || NEVER.test(name)) return;
    const open = view.open;
    view.open = async function(el, ok){
      const g = await blocked(name);
      if (!g) return open.apply(this, arguments);
      if (ok && !ok()) return;
      const body = page(el, 'Learning', view.title || name, 'This page opens after one lesson module.');
      body.innerHTML = card('Finish the lesson first', '', '<p>' + esc('Pass the quiz of module ' + modNum(g.module_id) + ' in ' + cname(g.course) + '.') + '</p><p><a class="p-btn" href="/app/' + esc(g.course === 'mkt' ? 'course' : g.course === 'dsp' ? 'dispo' : g.course) + '/#/' + esc(g.module_id) + '">Open the course</a></p>');
    };
  });

  // ---------- lesson behind a procedure ----------
  let sopLinks = null, sopBusy = false;
  async function sops(){
    if (sopBusy || !T().db) return;
    const fresh = [...document.querySelectorAll('article.w1-sop:not([data-l7s])')]; if (!fresh.length) return;
    sopBusy = true;
    try {
      if (!sopLinks) { const r = await safe(db().from('l7_sop_lessons').select('sop_id,title,href')); if (r.error) return; sopLinks = new Map((r.data || []).map(x => [String(x.sop_id), x])); }
      fresh.forEach(a => {
        a.dataset.l7s = '1';
        const c = a.querySelector('[data-sop]'), x = c && sopLinks.get(c.dataset.sop); if (!x || !/^\/[^/]/.test(x.href)) return;
        const p = document.createElement('p'), link = document.createElement('a');
        p.textContent = 'Lesson behind this: '; link.href = x.href; link.textContent = x.title; link.dir = 'auto'; p.appendChild(link); a.appendChild(p);
      });
    } finally { sopBusy = false; }
  }
  new MutationObserver(sops).observe(document.body, { childList:true, subtree:true });
  addEventListener('hashchange', () => { sopLinks = null; });

  // ---------- fast track: pass a module's quiz to skip it ----------
  V.fasttrack = { title:'Fast track test', sec:'hub', async open(el, ok){
    const body = page(el, 'Learning', 'Fast track test', 'Already know a module? Pass its quiz and move to the next one.');
    const on = await safe(db().from('l7_fast_track_courses').select('course'));
    if (ok && !ok()) return;
    if (on.error) { body.innerHTML = failed(on.error); return; }
    const can = await Promise.all((on.data || []).map(x => isOwner() ? true : safe(db().rpc('learn_can_open', { p_course:x.course })).then(r => r.data === true)));
    const list = (on.data || []).filter((_, i) => can[i]).map(x => [x.course, cname(x.course)]);
    if (!list.length) { body.innerHTML = card('Fast track test', '', empty('No course of yours offers a fast track test.')); return; }
    let turn = 0;
    async function draw(done){
      const now = ++turn;
      if (!list.some(c => c[0] === S.course)) S.course = list[0][0];
      const key = S.course, C = await content(key);
      let row = null;
      try { row = await progress(key); } catch (e) { body.innerHTML = failed(e); return; }
      if (now !== turn || !body.isConnected) return;
      const mods = C && C.modules && !Array.isArray(C.modules) ? window.L8K.modules(C) : [], pass = passMark(C, key);
      const m = mods.find(x => best(row, x.id) < pass), qs = m ? (m.quiz || []).filter(q => q.o && q.c && q.c.length) : [];
      const tried = m ? (() => { try { return localStorage.getItem('l7-ft-' + key + '-' + m.id) === new Date().toDateString(); } catch (e) { return false; } })() : false;
      body.innerHTML = '<div class="px-form">' + f('Course', sel('course', list, key)) + '</div>' + (done ? '<p role="status">' + esc(done) + '</p>' : '') +
        (!mods.length ? card('Fast track test', '', empty('This course could not be read. Try again.')) : !m ? card('Fast track test', '', empty('You passed every module of this course.')) :
          card(m.n + '. ' + m.t, esc(plural(qs.length, 'question') + ' · ' + pass + '% to pass'), !qs.length ? empty('This module has no quiz.') : tried ? empty('One try a day. Come back tomorrow, or study the module.') :
            '<form data-test>' + qs.map((q, i) => '<fieldset class="l7r-q"><legend dir="auto">' + esc((i + 1) + '. ' + q.q) + '</legend>' + q.o.map((o, k) => '<label><input type="' + (q.c.length > 1 ? 'checkbox' : 'radio') + '" name="q' + i + '" value="' + k + '"><span dir="auto">' + esc(o) + '</span></label>').join('') + '</fieldset>').join('') +
            '<button class="p-btn" type="submit">Send my answers</button></form>')) + status;
      const form = body.querySelector('[data-test]');
      if (form) form.onsubmit = async e => {
        e.preventDefault();
        const right = qs.filter((q, i) => { const got = [...form.querySelectorAll('[name="q' + i + '"]:checked')].map(n => +n.value); return got.length === q.c.length && got.every(v => q.c.includes(v)); }).length;
        const score = Math.round(100 * right / qs.length);
        try { localStorage.setItem('l7-ft-' + key + '-' + m.id, new Date().toDateString()); } catch (_) {}
        if (score < pass) return draw(score + '%. Not passed. Study this module in the course.');
        form.querySelector('button').disabled = true;
        // read again just before writing, so nothing the course saved meanwhile is lost
        let now2;
        try { now2 = await progress(key); } catch (_) { return say(body, 'Couldn’t save. Try again.'); }
        const data = (now2 && now2.data) || {}; data.m = data.m || {};
        const mm = data.m[m.id] = data.m[m.id] || { parts:{}, asg:{ ans:{} }, quiz:{ tries:0 } };
        mm.quiz = Object.assign({ tries:0 }, mm.quiz, { best:Math.max(score, +((mm.quiz || {}).best) || 0), fast:true });
        data.at = Date.now();
        const w = await safe(db().from('learn_progress').upsert({ user_id:uid(), course:(now2 && now2.course) || (C.id || key), data, updated_at:new Date().toISOString() }));
        if (w.error) return say(body, 'Couldn’t save. Try again.');
        draw(score + '%. Passed. The next module is open.');
      };
      body.querySelector('[data-course]').onchange = e => { S.course = e.target.value; draw(); };
    }
    await draw();
  } };

  // ---------- the same scores, weighted for a role ----------
  V.rolescores = { title:'Scores by role', sec:'roleplay', async open(el, ok){
    const body = page(el, 'Practice', 'Scores by role', 'The same call scores, counted by what matters most in each job.');
    const [r, m] = await Promise.all([safe(db().from('l7_rubrics').select('role,weights')), isOwner() ? safe(db().from('members').select('user_id,name').eq('active', true).order('name')) : { data:[] }]);
    if (ok && !ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const set = new Map((r.data || []).map(x => [x.role, x.weights]));
    async function draw(){
      const who = isOwner() && S.who ? S.who : uid(), w = set.get(S.role);
      const [a, b] = await Promise.all([safe(db().from('roleplay_sessions').select('scenario_title,total,marks,created_at').eq('user_id', who).order('created_at', { ascending:false }).limit(30)),
        safe(db().from('hub_uploads').select('title,score,created_at').eq('course', 'calls').eq('user_id', who).not('score', 'is', null).order('created_at', { ascending:false }).limit(30))]);
      if (!body.isConnected) return;
      const calls = (a.data || []).map(x => ({ at:x.created_at, t:x.scenario_title || 'Practice call', m:x.marks })).concat((b.data || []).map(x => ({ at:x.created_at, t:x.title || 'Recording', m:x.score && x.score.cats })))
        .filter(x => Array.isArray(x.m) && x.m.length === 10).sort((x, y) => String(y.at).localeCompare(String(x.at)));
      const weighted = marks => w && w.some(Boolean) ? Math.round(50 * w.reduce((t, n, i) => t + n * (+marks[i] || 0), 0) / (5 * w.reduce((t, n) => t + n, 0))) : null;
      body.innerHTML = '<div class="px-form">' + f('Role', sel('role', ROLES, S.role)) + (isOwner() ? f('Person', sel('who', [['', 'Me']].concat((m.data || []).map(x => [x.user_id, x.name])), S.who)) : '') + '</div>' +
        card('Calls', esc(plural(calls.length, 'scored call')), !w ? empty('Amr has not set this role’s weights yet.') : !calls.length ? empty('No scored calls yet.') :
          table(['Call', 'Date', 'Usual score', 'For this role'], calls.map(x => tr([esc(x.t), esc(fmtDay(x.at)), esc(x.m.reduce((t, n) => t + (+n || 0), 0)), '<b>' + esc(weighted(x.m)) + '</b>'])))) +
        (w ? card('What counts most', '', '<ul>' + PARTS.map((p, i) => ({ p, n:w[i] })).filter(x => x.n).sort((x, y) => y.n - x.n).map(x => '<li>' + esc(x.p) + ' <b>×' + x.n + '</b></li>').join('') + '</ul>') : '');
      body.querySelector('[data-role]').onchange = e => { S.role = e.target.value; draw(); };
      const p = body.querySelector('[data-who]'); if (p) p.onchange = e => { S.who = e.target.value; draw(); };
    }
    await draw();
  } };

  // ---------- Amr's settings ----------
  const PAGES = {};
  const remove = (body, again) => async e => {
    const b = e.target.closest('[data-drop]'); if (!b) return;
    const [t, col, v] = b.dataset.drop.split('|');
    const w = await safe(db().from(t).delete().eq(col, v));
    if (w.error) say(body, errText(w, 'Couldn’t save. Try again.')); else again();
  };
  const save = async (body, q, again) => { const w = await safe(q); if (w.error) say(body, errText(w, 'Couldn’t save. Try again.')); else again(); };

  PAGES.gates = async (body, ok) => {
    const r = await safe(db().from('l7_page_gates').select('*').order('page')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const pages = gateable().sort((a, b) => String(V[a].title || a).localeCompare(String(V[b].title || b)));
    body.innerHTML = card('Lock a page until a lesson is passed', 'the team only, never you', '<form class="px-form" data-add>' + f('Page', sel('page', pages.map(k => [k, V[k].title || k]), '')) + f('Course', sel('course', courses(), S.course)) +
        f('Module number', '<input name="num" type="number" min="1" max="999" required>') + '<button class="p-btn" type="submit">Lock</button></form><p class="p-hint">This hides the page on screen. It is a nudge to study, not a security lock.</p>') +
      card('Locked pages', esc(plural((r.data || []).length, 'page')), (r.data || []).length ? table(['Page', 'Opens after', ''], r.data.map(x => tr([esc((V[x.page] || {}).title || x.page), esc(cname(x.course) + ', module ' + modNum(x.module_id)), btn('Unlock', 'data-drop="l7_page_gates|page|' + x.page + '"', true)]))) : empty('No page is locked.')) + status;
    const again = () => { gates = null; PAGES.gates(body, ok); };
    body.onsubmit = e => { e.preventDefault(); const el = e.target.elements; S.course = el.course.value; save(body, db().from('l7_page_gates').upsert({ page:el.page.value, course:el.course.value, module_id:'m' + String(+el.num.value).padStart(2, '0') }), again); };
    body.onclick = remove(body, again);
  };

  PAGES.fast = async (body, ok) => {
    const [r, u] = await Promise.all([safe(db().from('l7_fast_track_courses').select('course').order('course')), safe(db().from('l7_rp_unlock').select('on_,pass').maybeSingle())]);
    if (!ok()) return;
    if (r.error || u.error) { body.innerHTML = failed(r.error || u.error); return; }
    const rule = u.data || { on_:false, pass:38 };
    body.innerHTML = card('Fast track test', 'learners pass a module quiz to skip it', '<form class="px-form" data-add>' + f('Course', sel('course', courses(), S.course)) + '<button class="p-btn" type="submit">Offer it</button></form>' +
        ((r.data || []).length ? table(['Course', ''], r.data.map(x => tr([esc(cname(x.course)), btn('Stop offering', 'data-drop="l7_fast_track_courses|course|' + x.course + '"', true)]))) : empty('Not offered on any course.')) +
        '<p class="p-hint">A module skipped this way counts as a passed quiz, also when a certificate is checked. Lessons and written drills stay unticked.</p>') +
      card('Roleplay levels', '', '<form class="px-form" data-rule>' + f('Reps unlock medium after passing an easy call, and hard after a medium one', '<input type="checkbox" name="on"' + (rule.on_ ? ' checked' : '') + '>', 'px-wide') + f('Score to pass, out of 50', '<input name="pass" type="number" min="1" max="50" required value="' + esc(rule.pass) + '">') + '<button class="p-btn" type="submit">Save</button></form>') + status;
    const again = () => PAGES.fast(body, ok);
    body.onsubmit = e => {
      e.preventDefault(); const el = e.target.elements;
      if (e.target.matches('[data-add]')) { S.course = el.course.value; save(body, db().from('l7_fast_track_courses').upsert({ course:el.course.value }), again); }
      else save(body, db().from('l7_rp_unlock').upsert({ id:true, on_:el.on.checked, pass:+el.pass.value }), again);
    };
    body.onclick = remove(body, again);
  };

  PAGES.rubric = async (body, ok) => {
    const r = await safe(db().from('l7_rubrics').select('role,weights')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const w = ((r.data || []).find(x => x.role === S.role) || {}).weights || PARTS.map(() => 1);
    body.innerHTML = '<div class="px-form">' + f('Role', sel('role', ROLES, S.role)) + '</div>' + card('How much each skill counts', '0 is not counted, 3 counts most', '<form class="px-form" data-w>' + PARTS.map((p, i) => f(p, sel('w' + i, [[0, '0'], [1, '1'], [2, '2'], [3, '3']], w[i]))).join('') + '<button class="p-btn" type="submit">Save</button></form>') + status;
    body.onchange = e => { if (e.target.matches('[data-role]')) { S.role = e.target.value; PAGES.rubric(body, ok); } };
    body.onsubmit = e => {
      e.preventDefault(); const weights = PARTS.map((_, i) => +e.target.elements['w' + i].value);
      if (!weights.some(Boolean)) return say(body, 'Count at least one skill.');
      save(body, db().from('l7_rubrics').upsert({ role:S.role, weights, updated_at:new Date().toISOString() }), () => say(body, 'Saved.'));
    };
  };

  PAGES.sops = async (body, ok) => {
    const [s, l] = await Promise.all([safe(db().from('w1_sops').select('id,title').eq('active', true).order('sort')), safe(db().from('l7_sop_lessons').select('*'))]);
    const C = await content(S.course);
    if (!ok()) return;
    if (s.error || l.error) { body.innerHTML = failed(s.error || l.error); return; }
    const home = '/app/' + (S.course === 'mkt' ? 'course' : S.course === 'dsp' ? 'dispo' : S.course) + '/';
    const lessons = C && C.modules && !Array.isArray(C.modules) ? window.L8K.lessons(C).map(x => ({ key:x.key, title:x.label + ' ' + x.title, href:home + '#/' + x.mid + '/' + (x.i + 1) })) : [];
    const have = new Map((l.data || []).map(x => [String(x.sop_id), x]));
    body.innerHTML = card('Link a procedure to its lesson', '', (s.data || []).length && lessons.length ? '<form class="px-form" data-add>' + f('Procedure', sel('sop', s.data.map(x => [x.id, x.title]), '')) + f('Course', sel('course', courses(), S.course)) + f('Lesson', sel('lesson', lessons.map(x => [x.key, x.title]), ''), 'px-wide') + '<button class="p-btn" type="submit">Link</button></form>' : '<div class="px-form">' + f('Course', sel('course', courses(), S.course)) + '</div>' + empty((s.data || []).length ? 'This course could not be read. Try again.' : 'No procedures yet.')) +
      card('Linked', esc(plural(have.size, 'procedure')), have.size ? table(['Procedure', 'Lesson', ''], (s.data || []).filter(x => have.has(String(x.id))).map(x => tr([esc(x.title), '<a href="' + esc(have.get(String(x.id)).href) + '">' + esc(have.get(String(x.id)).title) + '</a>', btn('Remove', 'data-drop="l7_sop_lessons|sop_id|' + x.id + '"', true)]))) : empty('Nothing linked yet.')) + status;
    const again = () => { sopLinks = null; PAGES.sops(body, ok); };
    body.onchange = e => { if (e.target.matches('[data-course]')) { S.course = e.target.value; PAGES.sops(body, ok); } };
    body.onsubmit = e => {
      e.preventDefault(); const el = e.target.elements, x = lessons.find(y => y.key === el.lesson.value); if (!x) return;
      save(body, db().from('l7_sop_lessons').upsert({ sop_id:+el.sop.value, title:x.title.slice(0, 200), href:x.href, updated_at:new Date().toISOString() }), again);
    };
    body.onclick = remove(body, again);
  };

  const MOODS = { angry:['Angry', 'Today you are angry: a buyer wasted your time last month. You answer sharply at first and calm down only if the caller stays respectful and listens.'],
    rushed:['Rushed', 'Today you are in a hurry and have about two minutes. You give short answers and ask the caller to get to the point.'],
    curious:['Curious', 'Today you are curious. You ask many questions about who the caller is, how it works and what happens next before you share anything.'],
    grieving:['Grieving', 'You lost a close family member recently and the property is tied to them. You go quiet or drift into memories, and you need patience before any talk of price.'] };
  PAGES.moods = async (body, ok) => {
    const r = await safe(db().from('roleplay_scenarios').select('*').order('created_at')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const all = r.data || [], base = all.filter(x => !/ \((Angry|Rushed|Curious|Grieving)\)$/.test(x.title));
    const made = all.filter(x => !base.includes(x));
    body.innerHTML = card('Make a mood version of a seller', 'saved switched off, for you to read first', base.length ? '<form class="px-form" data-add>' + f('Seller', sel('base', base.map(x => [x.id, x.title]), ''), 'px-wide') + f('Mood', sel('mood', Object.keys(MOODS).map(k => [k, MOODS[k][0]]), 'angry')) + '<button class="p-btn" type="submit">Make it</button></form>' : empty('Add a practice seller first, on Call scoring.')) +
      card('Mood versions', esc(plural(made.length, 'seller')), made.length ? made.map(x => '<div class="l7r-item"><b dir="auto">' + esc(x.title) + '</b> ' + (x.active ? pill('On', 'ok') : pill('Off', 'plain')) + '<p dir="auto">' + esc(x.hidden || '') + '</p>' + btn(x.active ? 'Switch off' : 'Switch on', 'data-on="' + x.id + '" data-to="' + (x.active ? '' : '1') + '"', true) + '</div>').join('') : empty('None yet.')) + status;
    const again = () => PAGES.moods(body, ok);
    body.onsubmit = e => {
      e.preventDefault(); const el = e.target.elements, x = base.find(y => String(y.id) === el.base.value), mood = MOODS[el.mood.value]; if (!x) return;
      const title = x.title + ' (' + mood[0] + ')';
      if (all.some(y => y.title === title)) return say(body, 'That version already exists.');
      // the mood goes into the seller's hidden side, which reps never see
      save(body, db().from('roleplay_scenarios').insert({ title, kind:x.kind, level:x.level, seller:x.seller, know:x.know, goal:x.goal, hidden:((x.hidden || '') + ' ' + mood[1]).trim(), active:false, ...(x.track ? { track:x.track } : {}) }), again);
    };
    body.onclick = e => { const b = e.target.closest('[data-on]'); if (b) save(body, db().from('roleplay_scenarios').update({ active:!!b.dataset.to }).eq('id', b.dataset.on), again); };
  };

  V.learnrules = { title:'Learning rules', sec:'owner', async open(el, ok){
    const tabs = [['gates', 'Page locks'], ['fast', 'Fast track and levels'], ['rubric', 'Role scoring'], ['sops', 'Procedure lessons'], ['moods', 'Seller moods']];
    const want = location.hash.split('/')[1], cur = tabs.some(t => t[0] === want) ? want : 'gates';
    const root = page(el, 'Learning', 'Learning rules', 'What learning unlocks, and how practice is scored. All off until you set it.');
    if (!isOwner()) { root.innerHTML = card('Learning rules', '', empty('This page is Amr’s.')); return; }
    root.innerHTML = '<nav class="l7-tabs">' + tabs.map(t => '<a href="#learnrules/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div class="l7r"></div>';
    const body = root.querySelector('.l7r'), here = () => body.isConnected && (!ok || ok());
    try { await PAGES[cur](body, here); }
    catch (e) { console.warn('learnrules', e); if (here()) body.innerHTML = failed(e); }
  } };
})();
