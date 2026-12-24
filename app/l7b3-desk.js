// Lane 7 batch 3: Study desk (#studydesk/<tab>).
//   week     what to finish this week (group due dates) and the date you are on track to finish each course
//   missed   missed quiz questions from every player course in one review queue
//   news     announcements per course
//   top      forum questions waiting for Amr, upvoted by learners
//   help     support requests
//   survey   starting survey, and the pause survey after time away
//   report   (Amr) course funnel and who has gone quiet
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
  const cname = id => (COURSES[id] || {}).short || id;
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const shortDay = s => new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone:'UTC', month:'short', day:'numeric' });
  const stamp = s => new Date(s).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const access = {};
  async function canOpen(id){
    if (isOwner()) return true;
    if (!(id in access)) access[id] = safe(db().rpc('l7_course_access', { p_course:id })).then(r => r.data === true);
    return access[id];
  }
  async function openList(){ const ids = Object.keys(COURSES), ok = await Promise.all(ids.map(canOpen)); return ids.filter((_, i) => ok[i]); }
  const courseOpts = (ids, sel) => ids.map(c => '<option value="' + c + '"' + (c === sel ? ' selected' : '') + '>' + esc((COURSES[c] || {}).name || c) + '</option>').join('');
  // learn_progress rows are named after the course ("cold1", "mkt2")
  const PROG = { mkt:'mkt2', psy:'psy', dsp:'dsp1' };
  const progId = c => PROG[c] || c + '1';

  const TABS = [['week', 'This week'], ['missed', 'Missed questions'], ['news', 'Announcements'], ['top', 'Top questions'], ['help', 'Get help'], ['survey', 'Short surveys'], ['report', 'Course report', true]];
  const PAGES = {};

  V.studydesk = { title:'Study desk', sec:'hub', async open(el, ok){
    const want = location.hash.split('/')[1], tabs = TABS.filter(t => !t[2] || isOwner()), cur = tabs.some(t => t[0] === want) ? want : 'week';
    const body = page(el, 'Learning', 'Study desk', 'What to study next, news about your courses, and help when you need it.');
    const nav = document.createElement('nav');
    nav.className = 'l7-tabs'; nav.setAttribute('aria-label', 'Study desk');
    nav.innerHTML = tabs.map(t => '<a href="#studydesk/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('');
    body.before(nav);
    try { await PAGES[cur](body, ok); }
    catch(e) { console.warn('studydesk', e); if (ok()) body.innerHTML = failed(e); }
  } };

  // ---------- this week and finish dates ----------
  const MODS = { acq:20, mkt:16, psy:30, dsp:10, hts:10, own:15, cold:8, lead:6, tcpa:4 };
  const MINS = { mkt:75, psy:60, dsp:60, own:60, cold:50, lead:50, hts:90, acq:45 };
  PAGES.week = async (body, ok) => {
    const from = addDays(today(), -27);
    const [x, t, s, groups] = await Promise.all([safe(db().rpc('learn_my_extras')),
      safe(db().from('learn_study_time').select('day,course,minutes').eq('user_id', uid()).gte('day', from)),
      safe(db().from('learn_surveys').select('kind').eq('user_id', uid())),
      isOwner() ? safe(db().from('learn_cohorts').select('id,name,course')) : Promise.resolve({ data:[] })]);
    if (!ok()) return;
    if (x.error || t.error) { body.innerHTML = failed(x.error || t.error); return; }
    const X = x.data || {}, now = X.today || today(), end = addDays(now, 7);
    const passed = {}; (X.passed || []).forEach(p => (passed[p.course] = passed[p.course] || new Set()).add(+p.module));
    const due = [];
    (X.cohorts || []).forEach(g => (g.due || []).forEach(d => { if (d.due_on <= end && !(passed[g.course] || new Set()).has(+d.module)) due.push({ course:g.course, module:d.module, on:d.due_on, group:g.name }); }));
    due.sort((a, b) => a.on.localeCompare(b.on));
    const mins = {}; (t.data || []).forEach(r => { mins[r.course] = (mins[r.course] || 0) + (+r.minutes || 0); });
    const ids = [...new Set(Object.keys(passed).concat(Object.keys(mins)))].filter(c => COURSES[c]);
    // the real number of modules, where the course has a content file
    const totals = {};
    await Promise.all(ids.filter(c => COURSES[c].player && LT.content).map(async c => { const C = await LT.content(c).catch(() => null); const n = C && C.modules && Object.keys(C.modules).length; if (n) totals[c] = n; }));
    if (!ok()) return;
    const rows = ids.filter(c => totals[c] || MODS[c]).map(c => {
      const total = totals[c] || MODS[c], done = (passed[c] || new Set()).size, left = Math.max(0, total - done), week = (mins[c] || 0) / 4;
      let date = 'Finished';
      if (left) date = week >= 1 ? (() => { const d = Math.ceil(left * (MINS[c] || 50) / week * 7); return d > 730 ? 'More than two years' : shortDay(addDays(now, d)) + (d > 330 ? ' ' + addDays(now, d).slice(0, 4) : ''); })() : 'Study this course to get a date';
      return tr([esc(cname(c)), esc(done + ' of ' + total), esc(Math.round(week) + ' min'), esc(date)]);
    });
    let team = '';
    if (isOwner() && (groups.data || []).length) {
      const detail = await Promise.all(groups.data.map(g => Promise.all([safe(db().rpc('learn_cohort_progress', { p_cohort:g.id })), safe(db().from('learn_cohort_due').select('module_no,due_on').eq('cohort_id', g.id).lte('due_on', end).order('module_no'))])));
      if (!ok()) return;
      team = card('Each group this week', 'only you see this', groups.data.map((g, i) => {
        const d = (detail[i][1].data || []), last = d[d.length - 1];
        return '<div class="p-row"><span><b>' + esc(g.name) + '</b><br><small>' + esc(cname(g.course) + ' · ' + (last ? 'up to Module ' + last.module_no + ' due by ' + shortDay(end) : 'nothing due yet')) + '</small></span><a class="p-btn is-ghost" href="#cohorts">Open</a></div>';
      }).join(''));
    }
    const started = (s.data || []).some(r => r.kind === 'start');
    body.innerHTML = (started ? '' : '<p class="p-card">New here? <a href="#studydesk/survey">Tell us your goal in one minute</a>.</p>') +
      card('Finish this week', esc(plural(due.length, 'module')), due.length ? due.map(d => '<div class="p-row"><span><b>' + esc(cname(d.course)) + ' · Module ' + esc(d.module) + '</b><br><small>' + esc(d.group + ' · due ' + shortDay(d.on)) + '</small></span>' + (d.on < now ? pill('Overdue', 'no') : '<a class="p-btn is-ghost" href="' + esc((COURSES[d.course] || {}).href || '/app/learn/') + '">Open</a>') + '</div>').join('')
        : empty('No group deadlines in the next 7 days.')) +
      card('Finish dates', 'estimate', rows.length ? table(['Course', 'Modules', 'Per week', 'On track to finish'], rows) + '<p class="p-empty">From your study time in the last 4 weeks and a typical length per module.</p>' : empty('Start a lesson and your finish date appears here.')) + team;
  };

  // ---------- missed questions ----------
  const GAPS = [1, 3, 7, 14, 30];
  PAGES.missed = async (body, ok) => {
    const ids = (await openList()).filter(c => COURSES[c].player && c !== 'mkt');
    const [pr, note] = await Promise.all([safe(db().from('learn_progress').select('course,data').eq('user_id', uid())),
      safe(db().from('learn_notes').select('data').eq('user_id', uid()).eq('course', 'tools').eq('tool', 'missq').maybeSingle())]);
    if (!ok()) return;
    if (pr.error) { body.innerHTML = failed(pr.error); return; }
    const st = (note.data && note.data.data && note.data.data.v) || {}, queue = [];
    let total = 0;
    for (const id of ids) {
      const data = (((pr.data || []).find(r => r.course === progId(id)) || {}).data) || {};
      const miss = {};
      Object.entries(data.m || {}).forEach(([mid, s]) => (((s.quiz || {}).last || {}).ok || []).forEach((good, i) => { if (good === false) (miss[mid] = miss[mid] || new Set()).add(i); }));
      Object.entries(data.miss || {}).forEach(([mid, o]) => Object.keys(o || {}).forEach(i => (miss[mid] = miss[mid] || new Set()).add(+i)));
      if (!Object.keys(miss).length) continue;
      const C = await LT.content(id); if (!ok()) return;
      Object.entries(miss).forEach(([mid, set]) => set.forEach(i => {
        const m = C && C.modules && C.modules[mid], q = m && (m.quiz || [])[i]; if (!q) return;
        total++;
        const key = id + '|' + mid + '|' + i;
        if (!st[key] || st[key].d <= Date.now()) queue.push({ key, id, m, q });
      }));
    }
    queue.sort(() => Math.random() - 0.5);
    let pick = [], shown = false;
    const draw = () => {
      const x = queue[0];
      if (!x) {
        body.innerHTML = card('Missed questions', '', empty(total ? 'All done for now. They come back later.' : 'Nothing missed yet in these courses.')) + '<p class="p-empty">Acquisitions, Marketing and Psychology are in <a href="#daily">Daily review</a>.</p>';
        return;
      }
      const q = x.q, right = new Set(q.c), multi = q.c.length > 1, good = shown && pick.length === q.c.length && pick.every(v => right.has(v));
      // some courses never show the right option at a checkpoint: keep that rule here
      const hide = !!((window.EXTRA_COURSE_CFG || {})[x.id] || {}).hideRight;
      body.innerHTML = '<p class="p-empty">' + esc(plural(queue.length, 'question') + ' due') + '</p>' + card(cname(x.id), esc('Module ' + x.m.n), '<p class="l7-big" dir="auto">' + esc(q.q) + '</p>' + (multi ? '<p class="p-empty">Pick all that apply.</p>' : '') +
        '<div class="l7-answers">' + q.o.map((o, j) => '<button type="button" class="l7-tile' + (pick.includes(j) ? ' is-pick' : '') + '" aria-pressed="' + pick.includes(j) + '" data-o="' + j + '"' + (shown ? ' disabled' : '') + '>' + esc(o) + '</button>').join('') + '</div>' +
        (shown ? '<p><b>' + (good ? 'Right.' : 'Not quite.') + '</b> <span dir="auto">' + esc(good || !hide ? (good ? '' : 'Right answer: ' + q.c.map(c => q.o[c]).join(' + ') + '. ') + (q.why || '') : '') + '</span></p>' : '') +
        '<div class="px-tools">' + (shown ? btn('Next', 'data-next') : btn('Check', 'data-check')) + '</div>');
    };
    body.onclick = e => {
      const x = queue[0]; if (!x) return;
      const o = e.target.closest('[data-o]');
      if (o && !shown) { const v = +o.dataset.o; pick = x.q.c.length > 1 ? (pick.includes(v) ? pick.filter(a => a !== v) : pick.concat(v)) : [v]; return draw(); }
      if (e.target.closest('[data-check]')) {
        if (!pick.length) return;
        shown = true;
        const good = pick.length === x.q.c.length && pick.every(v => x.q.c.includes(v)), s = st[x.key] || { b:0 };
        s.b = good ? Math.min(GAPS.length, s.b + 1) : 0;
        s.d = Date.now() + (s.b ? GAPS[s.b - 1] * 864e5 : 10 * 6e4);
        st[x.key] = s;
        safe(db().from('learn_notes').upsert({ user_id:uid(), course:'tools', tool:'missq', data:{ v:st, at:Date.now() }, updated_at:new Date().toISOString() }));
        return draw();
      }
      if (e.target.closest('[data-next]')) { queue.shift(); pick = []; shown = false; draw(); }
    };
    draw();
  };

  // ---------- announcements ----------
  PAGES.news = async (body, ok) => {
    const [r, open] = await Promise.all([safe(db().from('learn_announcements').select('*').order('created_at', { ascending:false }).limit(50)), isOwner() ? openList() : Promise.resolve([])]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const rows = r.data || [];
    body.innerHTML = (isOwner() ? card('New announcement', '', '<form class="px-form" id="l7News"><label class="sc-f">Course<select name="course">' + courseOpts(open) + '</select></label><label class="sc-f px-wide">Title<input type="text" name="title" maxlength="160" required></label><label class="sc-f px-wide">Message<textarea name="body" rows="3" maxlength="3000" required></textarea></label><button class="p-btn" type="submit">Post</button><p class="p-empty" role="status"></p></form>') : '') +
      (rows.length ? rows.map(n => card(n.title, esc(cname(n.course) + ' · ' + shortDay(n.created_at)), '<p class="px-pre" dir="auto">' + esc(n.body) + '</p>' + (isOwner() ? btn('Delete', 'data-del="' + n.id + '"', true) : ''))).join('') : card('Announcements', '', empty('No announcements yet.')));
    body.onsubmit = async e => {
      e.preventDefault();
      const f = e.target, msg = f.querySelector('[role=status]'), title = f.elements.title.value.trim(), text = f.elements.body.value.trim();
      if (title.length < 2 || !text) { msg.textContent = 'Write a title and a message.'; return; }
      const w = await safe(db().from('learn_announcements').insert({ course:f.elements.course.value, title, body:text }));
      if (w.error) { msg.textContent = errText(w, 'Couldn’t post it. Try again.'); return; }
      PAGES.news(body, ok);
    };
    body.onclick = async e => {
      const d = e.target.closest('[data-del]'); if (!d) return;
      if (!d.dataset.sure) { d.dataset.sure = '1'; d.textContent = 'Tap again to delete'; return; }
      const w = await safe(db().from('learn_announcements').delete().eq('id', +d.dataset.del));
      if (!w.error) PAGES.news(body, ok);
    };
  };

  // ---------- top questions ----------
  PAGES.top = async (body, ok) => {
    const r = await safe(db().rpc('learn_top_questions')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const rows = r.data || [];
    body.innerHTML = '<p class="p-empty">Upvote the questions you also want answered. Amr answers the top ones first. <a href="#studyplan/forum">Ask a question in a course forum</a></p>' +
      card('Waiting for an answer', esc(plural(rows.length, 'question')), rows.length ? rows.map(q => '<div class="p-row l7-qrow"><span><b dir="auto">' + esc(q.title || q.body) + '</b><br><small>' + esc(cname(q.course) + ' · ' + q.by) + '</small></span>' +
        (q.mine || isOwner() ? '<span>' + esc(plural(q.votes, 'vote')) + ' <a class="p-btn is-ghost" href="#studyplan/forum/' + esc(q.course) + '">Open</a></span>'
          : '<button type="button" class="p-btn' + (q.voted ? '' : ' is-ghost') + '" aria-pressed="' + !!q.voted + '" data-vote="' + q.id + '" data-on="' + (q.voted ? '' : '1') + '">' + esc('▲ ' + q.votes) + '</button>') + '</div>').join('') : empty('Every question has an answer.'));
    body.onclick = async e => {
      const v = e.target.closest('[data-vote]'); if (!v) return;
      v.disabled = true;
      const w = await safe(db().rpc('learn_forum_vote', { p_post:+v.dataset.vote, p_on:!!v.dataset.on }));
      if (w.error) { v.disabled = false; return; }
      PAGES.top(body, ok);
    };
  };

  // ---------- support requests ----------
  PAGES.help = async (body, ok) => {
    const [t, m, p, g] = await Promise.all([safe(db().from('learn_tickets').select('*').order('updated_at', { ascending:false }).limit(100)),
      safe(db().from('learn_ticket_msgs').select('*').order('created_at', { ascending:true }).limit(1000)),
      isOwner() ? safe(db().from('members').select('user_id,name')) : Promise.resolve({ data:[] }),
      isOwner() ? safe(db().from('l7_reply_goal').select('hours').maybeSingle()) : Promise.resolve({ data:null })]);
    if (!ok()) return;
    // reply time goal (Amr only): how long an open request has waited since the learner last wrote
    const goal = g && g.data ? g.data.hours : 24;
    const waited = k => { const last = (m.data || []).filter(x => +x.ticket_id === +k.id).pop(); const h = Math.floor((Date.now() - Date.parse(last ? last.created_at : k.updated_at)) / 3600000); return isOwner() && k.status === 'open' && h >= 0 ? '<p>' + pill('Waiting ' + h + ' h, goal ' + goal + ' h', h > goal ? 'no' : 'plain') + '</p>' : ''; };
    if (t.error) { body.innerHTML = failed(t.error); return; }
    const names = {}; (p.data || []).forEach(x => { names[x.user_id] = x.name; });
    const who = a => a === uid() ? 'You' : isOwner() ? (names[a] || 'Learner') : 'Amr';
    const rows = t.data || [], msgs = m.data || [];
    const one = k => '<section class="p-card l7-thread"><div class="p-card-head"><h2 dir="auto">' + esc(k.subject) + '</h2><span>' + pill(k.status === 'open' ? 'Open' : k.status === 'answered' ? 'Answered' : 'Closed', k.status === 'open' ? 'no' : k.status === 'answered' ? 'ok' : 'plain') + '</span></div>' +
      waited(k) +
      msgs.filter(x => +x.ticket_id === +k.id).map(x => '<div class="l7-post"><small>' + esc(who(x.author) + ' · ' + stamp(x.created_at)) + '</small><p class="px-pre" dir="auto">' + esc(x.body) + '</p></div>').join('') +
      (k.status === 'closed' ? '' : '<form class="px-form" data-reply="' + k.id + '"><label class="sc-f px-wide">Reply<textarea name="body" rows="2" maxlength="2000" required></textarea></label><button class="p-btn is-ghost" type="submit">Reply</button><p class="p-empty" role="status"></p></form>' + btn('Close this request', 'data-close="' + k.id + '"', true)) + '</section>';
    body.innerHTML = (isOwner() ? card('Reply time goal', 'only you see this', '<form class="px-form" data-goal><label class="sc-f">Hours<input type="number" name="hours" min="1" max="240" value="' + goal + '"></label><button class="p-btn is-ghost" type="submit">Save</button></form>') : card('Ask for help', '', '<form class="px-form" data-new="1"><label class="sc-f px-wide">What is it about?<input type="text" name="subject" maxlength="160" required></label><label class="sc-f px-wide">Tell us what happened<textarea name="body" rows="3" maxlength="2000" required></textarea></label><button class="p-btn" type="submit">Send to Amr</button><p class="p-empty" role="status"></p></form>')) +
      (rows.length ? rows.map(one).join('') : card('Support requests', '', empty('No requests yet.')));
    body.onsubmit = async e => {
      e.preventDefault();
      if (e.target.hasAttribute('data-goal')) { const w = await safe(db().from('l7_reply_goal').upsert({ id:true, hours:+e.target.elements.hours.value }, { onConflict:'id' })); if (!w.error) PAGES.help(body, ok); return; }
      const f = e.target, msg = f.querySelector('[role=status]'), b = f.querySelector('button'), text = f.elements.body.value.trim();
      let id = +f.dataset.reply;
      if (!text || (f.dataset.new && f.elements.subject.value.trim().length < 3)) { msg.textContent = 'Write a little more.'; return; }
      b.disabled = true;
      if (f.dataset.new) {
        const w = await safe(db().from('learn_tickets').insert({ subject:f.elements.subject.value.trim() }).select('id').single());
        if (w.error || !w.data) { b.disabled = false; msg.textContent = errText(w, 'Couldn’t send it. Try again.'); return; }
        id = w.data.id;
      }
      const w2 = await safe(db().from('learn_ticket_msgs').insert({ ticket_id:id, body:text }));
      if (w2.error) { b.disabled = false; msg.textContent = errText(w2, 'Couldn’t send it. Try again.'); return; }
      PAGES.help(body, ok);
    };
    body.onclick = async e => {
      const c = e.target.closest('[data-close]'); if (!c) return;
      c.disabled = true;
      const w = await safe(db().from('learn_tickets').update({ status:'closed' }).eq('id', +c.dataset.close));
      if (w.error) { c.disabled = false; return; }
      PAGES.help(body, ok);
    };
  };

  // ---------- surveys ----------
  const Q = {
    start:{ title:'Getting started', q:[['goal', 'What do you want from these courses?', ['A job as a caller', 'A job in acquisitions or dispositions', 'Do my own deals', 'Get better at my current job', 'Something else']],
      ['experience', 'How much experience do you have?', ['None yet', 'Under 6 months', '6 months to 2 years', 'More than 2 years']], ['hours', 'How many hours a week can you study?', ['1 to 2', '3 to 5', '6 to 10', 'More than 10']]] },
    pause:{ title:'Why did you pause?', q:[['why', 'What got in the way?', ['No time', 'Too hard', 'Not what I expected', 'Found a job', 'Money or internet problems', 'Something else']],
      ['back', 'Do you plan to come back?', ['Yes, soon', 'Maybe later', 'No']]] }
  };
  PAGES.survey = async (body, ok) => {
    const [r, x, set] = await Promise.all([safe(db().from('learn_surveys').select('*').eq('user_id', uid())), safe(db().rpc('learn_my_extras')),
      isOwner() ? safe(db().from('learn_care_settings').select('exit_nudge').eq('id', 1).maybeSingle()) : Promise.resolve({ data:null })]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const have = {}; (r.data || []).forEach(s => { have[s.kind] = s.answers || {}; });
    const X = x.data || {}, days = X.days || [], away = days.length && days[days.length - 1] <= addDays(X.today || today(), -14);
    const form = kind => card(Q[kind].title, have[kind] ? 'answered' : '', '<form class="px-form" data-survey="' + kind + '">' + Q[kind].q.map(([k, label, opts]) => '<label class="sc-f px-wide">' + esc(label) + '<select name="' + k + '" required><option value="">Choose</option>' + opts.map(o => '<option' + ((have[kind] || {})[k] === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></label>').join('') +
      '<label class="sc-f px-wide">Anything else? (optional)<textarea name="note" rows="2" maxlength="500">' + esc((have[kind] || {}).note || '') + '</textarea></label><button class="p-btn" type="submit">Save</button><p class="p-empty" role="status"></p></form>');
    body.innerHTML = form('start') + (away || have.pause ? form('pause') : '') +
      (isOwner() ? form('pause') + card('Ask people who pause', 'only you see this', '<label class="l7-check"><input type="checkbox" id="l7Exit"' + (set.data && set.data.exit_nudge ? ' checked' : '') + '> <span>After 14 days without study, send one portal notification with the pause survey</span></label><p class="p-empty" role="status" id="l7ExitMsg"></p>') : '');
    body.onchange = async e => {
      if (e.target.id !== 'l7Exit') return;
      const w = await safe(db().from('learn_care_settings').update({ exit_nudge:e.target.checked }).eq('id', 1));
      body.querySelector('#l7ExitMsg').textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.';
    };
    body.onsubmit = async e => {
      e.preventDefault();
      const f = e.target, kind = f.dataset.survey, msg = f.querySelector('[role=status]'), a = { note:f.elements.note.value.trim() };
      for (const [k] of Q[kind].q) { a[k] = f.elements[k].value; if (!a[k]) { msg.textContent = 'Answer every question first.'; return; } }
      const w = await safe(db().from('learn_surveys').upsert({ user_id:uid(), kind, answers:a, at:new Date().toISOString() }));
      msg.textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Thank you. Saved.';
    };
  };

  // ---------- owner report: funnel and quiet learners ----------
  PAGES.report = async (body, ok) => {
    const r = await safe(db().rpc('learn_care_report')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const R = r.data || {}, f = R.funnel || [], quiet = R.quiet || [], sv = R.surveys || [];
    const share = (n, of) => of ? n + ' (' + Math.round(n / of * 100) + '%)' : String(n);
    const answers = a => a ? Object.values(a).filter(Boolean).join(' · ') : '';
    body.innerHTML =
      card('Course funnel', esc(plural(+R.total || 0, 'learner')), f.length ? table(['Course', 'Have access', 'First lesson', 'Module 1 passed', 'Certificate'], f.map(x => tr([esc(cname(x.course)), String(x.access), esc(share(x.started, x.access)), esc(share(x.module1, x.access)), esc(share(x.cert, x.access))]))) : empty('No learners yet.')) +
      card('Learner churn', esc((+R.active7 || 0) + ' active in the last 7 days'), '<p class="p-empty">' + esc(quiet.length + ' quiet for 14 days or more · ' + (+R.never || 0) + ' never started') + '</p>' +
        (quiet.length ? table(['Name', 'Last study', 'What they said'], quiet.map(q => tr([esc(q.name), esc(shortDay(q.last)), esc(answers(q.why))]))) : '')) +
      card('Survey answers', '', sv.length ? table(['Name', 'Survey', 'Answers'], sv.map(s => tr([esc(s.name), esc(s.kind === 'start' ? 'Getting started' : 'Why did you pause?'), '<span dir="auto">' + esc(answers(s.answers)) + '</span>']))) : empty('No answers yet.'));
  };
})();
