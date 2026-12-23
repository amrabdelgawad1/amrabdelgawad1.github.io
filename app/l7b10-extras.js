// Lane 7 batch 10: Learning extras (#learnextra/<tab>) and Team call review (#callteam/<tab>).
//   lessons   lessons Amr asked a rep to finish, with a due date    projects  one final project per course, Amr reviews
//   faq       answered lesson questions, course by course           wins      wins wall and learner of the month
//   seats     progress only, for someone who bought several seats   grants    (Amr) free seats and limited plans
//   feedback  (Amr) difficulty, ratings, questions, video drop-off  notes     (Amr, managers) comments on lessons
//   vote      team vote for the call of the week                    calib     everyone scores one call, then compare
// Needs extras-core.js, lt1-tools.js and l8b3-study.js first. Tables and functions: l7b10 migration.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, pill, f, opt, table, tr, page, errText, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const role = () => (T().me || {}).role;
  const isTeam = () => isOwner() || ['agent', 'manager'].includes(role());
  const isReviewer = () => isOwner() || role() === 'manager';
  const COURSES = () => (window.LT1 && window.LT1.COURSES) || {};
  const cname = id => (COURSES()[id] || {}).short || id;
  const cairo = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const monday = () => { const d = new Date(cairo() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
  const day = s => fmtDay(String(s).slice(0, 10) + 'T12:00:00Z');
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const sel = (name, pairs, cur, attrs) => '<select name="' + name + '" ' + (attrs || '') + '>' + pairs.map(([v, l]) => opt(v, l, String(v) === String(cur))).join('') + '</select>';
  const item = (head, sub, actions) => '<div class="l7x-item"><div><b dir="auto">' + head + '</b>' + (sub ? '<p dir="auto">' + sub + '</p>' : '') + '</div>' + (actions ? '<div class="l7x-acts">' + actions + '</div>' : '') + '</div>';
  const status = '<p role="status" data-msg></p>';
  const say = (body, r) => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = typeof r === 'string' ? r : errText(r, 'Couldn’t save. Try again.'); };
  const S = { course:'', who:'' };

  async function openCourses(){
    const ids = Object.keys(COURSES());
    if (isOwner()) return ids;
    const got = await Promise.all(ids.map(id => safe(id === 'acq' ? db().rpc('course_has_access') : db().rpc('learn_can_open', { p_course:COURSES()[id].key }))));
    return ids.filter((_, i) => got[i].data === true);
  }
  async function members(){
    const r = await safe(db().from('members').select('user_id,name,role,active').eq('active', true).order('name'));
    return (r.data || []).filter(m => m.user_id);
  }
  // lessons of a course, where the player has a link for each one; other courses are picked whole
  async function lessonsOf(id){
    const c = COURSES()[id]; if (!c) return [];
    const whole = [{ key:'', title:'The whole course', href:c.href }];
    if (!c.player || !window.L8K) return whole;
    const C = await window.L8K.content(id).catch(() => null);
    const list = C && C.modules && !Array.isArray(C.modules) ? window.L8K.lessons(C) : [];
    return list.length ? list.map(l => ({ key:l.key, title:l.label + ' ' + l.title, href:c.href + '#/' + l.mid + '/' + (l.i + 1) })) : whole;
  }
  const lessonFields = (course, ids, list) => f('Course', sel('course', ids.map(id => [id, cname(id)]), course, 'data-course')) + f('Lesson', sel('lesson', list.map(l => [l.key, l.title]), ''), 'px-wide');
  const PAGES = {};

  PAGES.lessons = async (body, ok) => {
    const [a, people] = await Promise.all([safe(db().from('l7_lesson_assign').select('*').order('due_on').limit(300)), isOwner() ? members() : []]);
    const ids = Object.keys(COURSES()); if (!ids.includes(S.course)) S.course = ids[0];
    const list = isOwner() ? await lessonsOf(S.course) : [];
    if (!ok()) return;
    if (a.error) { body.innerHTML = failed(a.error); return; }
    const today = cairo(), name = u => (people.find(m => m.user_id === u) || {}).name || '';
    const state = x => x.done_at ? pill('Done', 'ok') : x.due_on < today ? pill('Late', 'no') : pill('To do', 'plain');
    const rows = (a.data || []).map(x => item('<a href="' + esc(x.href) + '">' + esc(x.title) + '</a>',
      esc((isOwner() ? name(x.user_id) + ' · ' : '') + cname(x.course) + ' · due ' + day(x.due_on)) + ' ' + state(x),
      isOwner() ? btn('Remove', 'data-drop="' + x.id + '"', true) : btn(x.done_at ? 'Not done yet' : 'Mark done', 'data-done="' + x.id + '"', !!x.done_at)));
    body.innerHTML = (isOwner() ? card('Assign a lesson', 'they get a portal notification', '<form class="px-form" data-assign>' + f('Person', sel('who', people.filter(m => m.user_id !== uid()).map(m => [m.user_id, m.name]), S.who)) +
        lessonFields(S.course, ids, list) + f('Due', '<input type="date" name="due" required min="' + today + '">') + '<button class="p-btn" type="submit">Assign</button></form>') : '') +
      card(isOwner() ? 'Assigned lessons' : 'My assigned lessons', esc(plural(rows.length, 'lesson')), rows.join('') || empty('Nothing assigned.')) + status;
    body.onchange = e => {
      if (e.target.name === 'who') S.who = e.target.value;
      if (e.target.matches('[data-course]')) { S.course = e.target.value; PAGES.lessons(body, ok); }
    };
    body.onsubmit = async e => {
      e.preventDefault();
      const el = e.target.elements, l = list.find(x => x.key === el.lesson.value);
      if (!el.who.value || !l) return say(body, 'Pick a person and a lesson.');
      const w = await safe(db().from('l7_lesson_assign').insert({ user_id:el.who.value, course:S.course, lesson:l.key, title:(l.key ? l.title : cname(S.course)).slice(0, 200), href:l.href, due_on:el.due.value }));
      if (w.error) say(body, w); else PAGES.lessons(body, ok);
    };
    body.onclick = async e => {
      const t = e.target.closest('button[data-done],button[data-drop]'); if (!t) return;
      const q = db().from('l7_lesson_assign');
      const w = await safe(t.dataset.drop ? q.delete().eq('id', t.dataset.drop) : q.update({ done_at:(a.data.find(x => String(x.id) === t.dataset.done) || {}).done_at ? null : new Date().toISOString() }).eq('id', t.dataset.done));
      if (w.error) say(body, w); else PAGES.lessons(body, ok);
    };
  };

  PAGES.projects = async (body, ok) => {
    const [r, ids, people] = await Promise.all([safe(db().from('l7_capstones').select('*').order('submitted_at', { ascending:false }).limit(200)), openCourses(), isOwner() ? members() : []]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const all = r.data || [], name = u => (people.find(m => m.user_id === u) || {}).name || 'Learner';
    const label = x => x.status === 'approved' ? pill('Approved', 'ok') : x.status === 'changes' ? pill('Needs changes', 'no') : pill('Waiting', 'plain');
    const show = x => '<p dir="auto" class="l7x-text">' + esc(x.body) + '</p>' + (/^https:\/\//i.test(x.link || '') ? '<p><a href="' + esc(x.link) + '" target="_blank" rel="noopener">Open the link</a></p>' : '') + (x.comment ? '<p dir="auto"><b>Amr:</b> ' + esc(x.comment) + '</p>' : '');
    if (isOwner()) {
      body.innerHTML = all.map(x => card(x.title, label(x), '<p class="p-hint">' + esc(name(x.user_id) + ' · ' + cname(x.course) + ' · ' + day(x.submitted_at)) + '</p>' + show(x) +
        '<div class="px-form">' + f('Your comment', '<textarea rows="2" maxlength="2000" data-comment="' + x.id + '"></textarea>', 'px-wide') + btn('Approve', 'data-review="' + x.id + '" data-ok="1"') + btn('Ask for changes', 'data-review="' + x.id + '" data-ok=""', true) + '</div>')).join('') || card('Projects', '', empty('No projects yet.'));
      body.innerHTML += status;
    } else {
      if (!ids.length) { body.innerHTML = card('Projects', '', empty('Open a course first.')); return; }
      if (!ids.includes(S.course)) S.course = ids[0];
      const mine = all.find(x => x.course === S.course && x.user_id === uid());
      body.innerHTML = '<div class="px-form">' + f('Course', sel('course', ids.map(id => [id, cname(id)]), S.course, 'data-course')) + '</div>' +
        card('My project', mine ? label(mine) : '', (mine ? show(mine) : '<p>Show what you learned: a plan, a script you wrote, or a deal you worked through. Amr reads it and answers.</p>') +
        (mine && mine.status === 'approved' ? '' : '<form class="px-form" data-project>' + f('Title', '<input name="title" maxlength="120" required value="' + esc(mine ? mine.title : '') + '">', 'px-wide') +
          f('Your work (20 characters or more)', '<textarea name="body" rows="8" maxlength="6000" required>' + esc(mine ? mine.body : '') + '</textarea>', 'px-wide') +
          f('Link to a file (optional, https)', '<input name="link" type="url" maxlength="500" value="' + esc(mine ? mine.link || '' : '') + '">', 'px-wide') + '<button class="p-btn" type="submit">' + esc(mine ? 'Send again' : 'Send for review') + '</button></form>')) + status;
      body.onsubmit = async e => {
        e.preventDefault();
        const el = e.target.elements, row = { title:el.title.value.trim(), body:el.body.value.trim(), link:el.link.value.trim() || null };
        if (row.title.length < 2 || row.body.length < 20 || (row.link && !/^https:\/\//i.test(row.link))) return say(body, 'Add a title, at least 20 characters, and an https link if you use one.');
        const w = await safe(mine ? db().from('l7_capstones').update(Object.assign(row, { status:'submitted', submitted_at:new Date().toISOString() })).eq('id', mine.id) : db().from('l7_capstones').insert(Object.assign(row, { course:S.course })));
        if (w.error) say(body, w); else PAGES.projects(body, ok);
      };
    }
    body.onchange = e => { if (e.target.matches('[data-course]')) { S.course = e.target.value; PAGES.projects(body, ok); } };
    body.onclick = async e => {
      const t = e.target.closest('button[data-review]'); if (!t) return;
      const c = body.querySelector('[data-comment="' + t.dataset.review + '"]').value.trim();
      if (!t.dataset.ok && !c) return say(body, 'Write what should change first.');
      const w = await safe(db().rpc('l7_capstone_review', { p_id:+t.dataset.review, p_approve:!!t.dataset.ok, p_comment:c || null }));
      if (w.error) say(body, w); else PAGES.projects(body, ok);
    };
  };

  PAGES.faq = async (body, ok) => {
    const ids = await openCourses(); if (!ok()) return;
    if (!ids.length) { body.innerHTML = card('Course FAQ', '', empty('Open a course first.')); return; }
    if (!ids.includes(S.course)) S.course = ids[0];
    const r = await safe(db().from('lesson_questions').select('id,body,answer,lesson_title,lesson_link').eq('course', S.course).eq('hidden', false).not('answer', 'is', null).order('lesson_title').limit(300));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const link = x => /^\/[^/]/.test(x.lesson_link || '') ? '<p><a href="' + esc(x.lesson_link) + '">' + esc(x.lesson_title || 'Open the lesson') + '</a></p>' : '';
    body.innerHTML = '<div class="px-form">' + f('Course', sel('course', ids.map(id => [id, cname(id)]), S.course, 'data-course')) + '</div>' +
      card('Course FAQ', esc(plural((r.data || []).length, 'question')), (r.data || []).map(x => '<details class="l7x-faq"><summary dir="auto">' + esc(x.body) + '</summary><p dir="auto" class="l7x-text">' + esc(x.answer) + '</p>' + link(x) + '</details>').join('') || empty('No answered questions yet. Ask under any lesson.'));
    body.onchange = e => { if (e.target.matches('[data-course]')) { S.course = e.target.value; PAGES.faq(body, ok); } };
  };

  PAGES.wins = async (body, ok) => {
    const [w, s, can] = await Promise.all([safe(db().from('l7_wins').select('*').order('created_at', { ascending:false }).limit(200)), safe(db().from('l7_stars').select('*').order('month', { ascending:false }).limit(12)), safe(db().rpc('l7_has_certificate'))]);
    if (!ok()) return;
    if (w.error || s.error) { body.innerHTML = failed(w.error || s.error); return; }
    const month = v => new Date(v + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone:'UTC', month:'long', year:'numeric' });
    const rows = (w.data || []).map(x => item(esc(x.name), esc(x.body) + (x.status !== 'shown' ? ' ' + pill(x.status === 'waiting' ? 'Waiting' : 'Hidden', 'plain') : ''),
      (isOwner() ? (x.status === 'shown' ? btn('Hide', 'data-set="' + x.id + '" data-to="hidden"', true) : btn('Show', 'data-set="' + x.id + '" data-to="shown"')) : '') + (x.user_id === uid() ? btn('Remove', 'data-drop="' + x.id + '"', true) : '')));
    body.innerHTML = card('Learner of the month', '', (s.data || []).map(x => item(esc(x.name), esc(month(x.month) + (x.why ? ' · ' + x.why : '')))).join('') || empty('Not picked yet.')) +
      (isOwner() ? card('Pick the learner of the month', 'everyone signed in sees it', '<form class="px-form" data-star>' + f('Month', '<input type="month" name="month" required value="' + cairo().slice(0, 7) + '">') + f('Name', '<input name="name" maxlength="60" required>') + f('Why (optional)', '<input name="why" maxlength="500">', 'px-wide') + '<button class="p-btn" type="submit">Save</button></form>') : '') +
      card('Wins wall', esc(plural(rows.length, 'win')), rows.join('') || empty('No wins yet.')) +
      (can.data === true ? card('Share a win', 'Amr checks it before it shows', '<form class="px-form" data-win>' + f('Name to show', '<input name="name" maxlength="60" required>') + f('Your win', '<textarea name="body" rows="3" maxlength="600" required></textarea>', 'px-wide') + '<button class="p-btn" type="submit">Send</button></form>') : isOwner() ? '' : card('Share a win', '', empty('You can share a win once you hold a certificate.'))) + status;
    const again = async q => { const r = await safe(q); if (r.error) say(body, r); else PAGES.wins(body, ok); };
    body.onsubmit = e => {
      e.preventDefault();
      const el = e.target.elements;
      if (e.target.matches('[data-star]')) return again(db().from('l7_stars').upsert({ month:el.month.value + '-01', name:el.name.value.trim(), why:el.why.value.trim() || null }));
      if (el.name.value.trim().length < 2 || el.body.value.trim().length < 10) return say(body, 'Add your name and at least 10 characters.');
      again(db().from('l7_wins').insert({ name:el.name.value.trim(), body:el.body.value.trim() }));
    };
    body.onclick = e => {
      const t = e.target.closest('button[data-set],button[data-drop]'); if (!t) return;
      again(t.dataset.drop ? db().from('l7_wins').delete().eq('id', t.dataset.drop) : db().from('l7_wins').update({ status:t.dataset.to }).eq('id', t.dataset.set));
    };
  };

  PAGES.seats = async (body, ok) => {
    const r = await safe(db().rpc('l7_seat_progress')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const list = r.data || [];
    if (!list.length) { body.innerHTML = card('Team seats', '', empty('Progress shows here when you buy several seats and they are invited.')); return; }
    const active = list.filter(x => x.minutes_30 > 0).length;
    body.innerHTML = card('Use of your seats', esc(active + ' of ' + list.length + ' studied in the last 30 days'), '<p class="p-hint">Progress only, for the courses on your purchase. Notes, answers and scores are never shown.</p>' +
      table(['Name', 'Signed up', 'Minutes, 30 days', 'Last studied', 'Lessons done', 'Certificates'], list.map(x => tr([esc(x.name), x.joined ? pill('Yes', 'ok') : pill('Not yet', 'plain'), esc(x.minutes_30), esc(x.last_day ? day(x.last_day) : '–'), esc(x.lessons), esc(x.certificates)]))) +
      btn('Download as CSV', 'data-csv', true));
    body.onclick = e => {
      if (!e.target.closest('[data-csv]')) return;
      // a leading = + - or @ would run as a formula in a spreadsheet
      const cell = v => { let t = String(v == null ? '' : v); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
      const csv = [['Name', 'Signed up', 'Minutes 30 days', 'Last studied', 'Lessons done', 'Certificates']].concat(list.map(x => [x.name, x.joined ? 'yes' : 'no', x.minutes_30, x.last_day || '', x.lessons, x.certificates])).map(a => a.map(cell).join(',')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type:'text/csv' })); a.download = 'seat-progress.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
  };

  PAGES.grants = async (body, ok) => {
    const r = await safe(db().from('l7_grants').select('*').order('created_at', { ascending:false }).limit(500)); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const all = r.data || [], today = cairo(), soon = new Date(Date.parse(today) + 14 * 864e5).toISOString().slice(0, 10);
    const state = x => x.closed_at ? pill('Closed', 'plain') : !x.ends_on ? pill('Open', 'ok') : x.ends_on < today ? pill('Ended', 'no') : x.ends_on <= soon ? pill('Ends soon', 'no') : pill('Open', 'ok');
    body.innerHTML = card('Add a free seat or a limited plan', 'a tracker only, change access in Access', '<form class="px-form" data-grant>' + f('Email', '<input name="email" type="email" maxlength="200" required>') +
        f('Course', sel('course', Object.keys(COURSES()).map(id => [id, cname(id)]), '')) + f('Kind', sel('kind', [['scholarship', 'Free seat (scholarship)'], ['limited', 'Limited plan']], 'scholarship')) + f('Ends (optional)', '<input type="date" name="ends">') +
        f('Note (optional)', '<input name="note" maxlength="300">', 'px-wide') + '<button class="p-btn" type="submit">Save</button></form>') +
      card('Free seats and limited plans', esc(all.filter(x => x.kind === 'scholarship' && !x.closed_at).length + ' free seats open · ' + all.filter(x => !x.closed_at && x.ends_on && x.ends_on <= soon).length + ' ending or ended'),
        all.map(x => item(esc(x.email), esc(cname(x.course) + ' · ' + (x.kind === 'scholarship' ? 'Free seat' : 'Limited plan') + (x.ends_on ? ' · ends ' + day(x.ends_on) : '') + (x.note ? ' · ' + x.note : '')) + ' ' + state(x), x.closed_at ? '' : btn('Close', 'data-close="' + x.id + '"', true))).join('') || empty('Nothing tracked yet.')) + status;
    body.onsubmit = async e => {
      e.preventDefault();
      const el = e.target.elements;
      const w = await safe(db().from('l7_grants').insert({ email:el.email.value.trim().toLowerCase(), course:el.course.value, kind:el.kind.value, ends_on:el.ends.value || null, note:el.note.value.trim() || null }));
      if (w.error) say(body, w); else PAGES.grants(body, ok);
    };
    body.onclick = async e => {
      const t = e.target.closest('button[data-close]'); if (!t) return;
      const w = await safe(db().from('l7_grants').update({ closed_at:new Date().toISOString() }).eq('id', t.dataset.close));
      if (w.error) say(body, w); else PAGES.grants(body, ok);
    };
  };

  PAGES.feedback = async (body, ok) => {
    const ids = Object.keys(COURSES()); if (!ids.includes(S.course)) S.course = ids[0];
    const [r, list] = await Promise.all([safe(db().rpc('l7_lesson_feedback', { p_course:S.course })), lessonsOf(S.course)]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const d = r.data || {}, C = window.L8K ? await window.L8K.content(S.course).catch(() => null) : null; if (!ok()) return;
    const lname = (m, i) => { const l = C && C.modules && !Array.isArray(C.modules) && window.L8K.lessons(C).find(x => x.mid === m && String(x.i + 1) === String(i)); return l ? l.label + ' ' + l.title : m + ' · ' + i; };
    const pct = (n, of) => Math.round(100 * n / (of || 1)) + '%';
    body.innerHTML = '<div class="px-form">' + f('Course', sel('course', ids.map(id => [id, cname(id)]), S.course, 'data-course')) + '</div>' +
      card('Where videos lose people', esc(plural((d.video || []).length, 'video')), (d.video || []).length ? table(['Lesson', 'Viewers', 'Reached 25%', 'Half', '75%', 'End', 'Finished'], d.video.map(x => tr([esc(lname(x.module_id, x.item_id)), esc(x.viewers), pct(x.q1, x.viewers), pct(x.q2, x.viewers), pct(x.q3, x.viewers), pct(x.q4, x.viewers), pct(x.finished, x.viewers)]))) : empty('No video views yet.')) +
      card('Hardest lessons', 'learners rate 1 to 3', (d.difficulty || []).length ? table(['Lesson', 'Difficulty', 'Votes'], d.difficulty.map(x => tr([esc(x.title || x.lesson), esc(x.level), esc(x.n)]))) : empty('No difficulty votes yet.')) +
      card('Most asked about', '', (d.questions || []).length ? table(['Lesson', 'Questions', 'Unanswered'], d.questions.map(x => tr([esc(x.title || x.module_id + ' · ' + x.item_id), esc(x.n), esc(x.open)]))) : empty('No questions yet.')) +
      card('Module ratings and comments', esc(plural((d.ratings || []).length, 'rating')), (d.ratings || []).map(x => item(esc('Module ' + x.module_no + ' · ' + x.stars + ' of 5'), esc(x.comment || ''))).join('') || empty('No ratings yet.'));
    body.onchange = e => { if (e.target.matches('[data-course]')) { S.course = e.target.value; PAGES.feedback(body, ok); } };
  };

  PAGES.notes = async (body, ok) => {
    const ids = Object.keys(COURSES()); if (!ids.includes(S.course)) S.course = ids[0];
    const [r, list] = await Promise.all([safe(db().from('l7_lesson_comments').select('*').eq('course', S.course).order('created_at', { ascending:false }).limit(300)), lessonsOf(S.course)]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const all = r.data || [];
    body.innerHTML = card('Comment on a lesson', 'reviewers only', '<form class="px-form" data-note>' + lessonFields(S.course, ids, list) + f('Comment', '<textarea name="body" rows="3" maxlength="2000" required></textarea>', 'px-wide') + '<button class="p-btn" type="submit">Add</button></form>') +
      card('Comments', esc(all.filter(x => !x.done).length + ' open'), all.map(x => item('<a href="' + esc((list.find(l => l.key === x.lesson) || {}).href || (COURSES()[x.course] || {}).href || '#') + '">' + esc(x.title) + '</a>', esc(x.body) + '<br><small>' + esc(x.author_name + ' · ' + day(x.created_at)) + '</small> ' + (x.done ? pill('Done', 'ok') : ''),
        btn(x.done ? 'Reopen' : 'Mark done', 'data-done="' + x.id + '" data-to="' + (x.done ? '' : '1') + '"', true))).join('') || empty('No comments on this course.')) + status;
    const again = async q => { const w = await safe(q); if (w.error) say(body, w); else PAGES.notes(body, ok); };
    body.onchange = e => { if (e.target.matches('[data-course]')) { S.course = e.target.value; PAGES.notes(body, ok); } };
    body.onsubmit = e => {
      e.preventDefault();
      const el = e.target.elements, l = list.find(x => x.key === el.lesson.value);
      if (!l || el.body.value.trim().length < 2) return say(body, 'Write a comment first.');
      again(db().from('l7_lesson_comments').insert({ course:S.course, lesson:l.key, title:(l.key ? l.title : cname(S.course)).slice(0, 200), body:el.body.value.trim(), author_name:String((T().me || {}).name || 'Amr').slice(0, 80) }));
    };
    body.onclick = e => { const t = e.target.closest('button[data-done]'); if (t) again(db().from('l7_lesson_comments').update({ done:!!t.dataset.to }).eq('id', t.dataset.done)); };
  };

  // ---------- team call review: only calls this person may already hear (library_calls) ----------
  const callName = x => (x.rep ? x.rep + ' · ' : '') + x.title;
  async function play(body, calls, id){
    const x = calls.find(y => y.upload_id === id), url = x && await PX.signed(db(), x.path), a = body.querySelector('[data-audio]');
    if (url && a) { a.src = url; a.hidden = false; a.play().catch(() => {}); } else say(body, 'Couldn’t open the recording.');
  }

  PAGES.vote = async (body, ok) => {
    const [c, m, t] = await Promise.all([safe(db().rpc('library_calls')), safe(db().from('l7_cotw_votes').select('upload_id').eq('week', monday()).eq('user_id', uid())), safe(db().rpc('l7_cotw_tally'))]);
    if (!ok()) return;
    if (c.error || m.error || t.error) { body.innerHTML = failed(c.error || m.error || t.error); return; }
    const calls = c.data || [], mine = ((m.data || [])[0] || {}).upload_id, votes = id => ((t.data || []).find(x => x.upload_id === id) || {}).votes || 0;
    body.innerHTML = card('Call of the week: team vote', 'one vote a week, you can change it', '<audio controls hidden data-audio></audio>' +
      (calls.slice().sort((a, b) => votes(b.upload_id) - votes(a.upload_id)).slice(0, 40).map(x => item(esc(callName(x)), esc(plural(votes(x.upload_id), 'vote') + (x.total != null ? ' · ' + x.total + ' of 50' : '')) + (mine === x.upload_id ? ' ' + pill('Your vote', 'ok') : ''),
        btn('Play', 'data-play="' + x.upload_id + '"', true) + btn('Vote', 'data-vote="' + x.upload_id + '"'))).join('') || empty('No calls in the library yet.')) +
      (isOwner() ? '<p class="p-hint">The vote is advice. You still set the call of the week yourself.</p>' : '')) + status;
    body.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.play) return play(body, calls, b.dataset.play);
      if (!b.dataset.vote) return;
      const w = await safe(db().from('l7_cotw_votes').upsert({ week:monday(), user_id:uid(), upload_id:b.dataset.vote }, { onConflict:'week,user_id' }));
      if (w.error) say(body, w); else PAGES.vote(body, ok);
    };
  };

  const PARTS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Getting their number', 'Offer framing', 'Objection handling', 'Listening and talk ratio', 'Close and next step'];
  PAGES.calib = async (body, ok) => {
    const [s, c, mine] = await Promise.all([safe(db().from('l7_calib').select('*').order('created_at', { ascending:false }).limit(30)), safe(db().rpc('library_calls')), safe(db().from('l7_calib_scores').select('session_id').eq('user_id', uid()))]);
    if (!ok()) return;
    if (s.error || c.error) { body.innerHTML = failed(s.error || c.error); return; }
    const calls = c.data || [], done = new Set((mine.data || []).map(x => x.session_id)), sessions = s.data || [];
    const results = await Promise.all(sessions.map(x => done.has(x.id) || isOwner() ? safe(db().rpc('l7_calib_result', { p_id:x.id })) : { data:[] }));
    if (!ok()) return;
    body.innerHTML = '<audio controls hidden data-audio></audio>' + (isOwner() ? card('New calibration', 'everyone scores it without seeing the others', '<form class="px-form" data-new>' + f('Call', sel('call', calls.map(x => [x.upload_id, callName(x)]), ''), 'px-wide') + f('Title', '<input name="title" maxlength="120" required>', 'px-wide') + '<button class="p-btn" type="submit">Start</button></form>') : '') +
      (sessions.map((x, n) => {
        const res = results[n].data || [], heard = calls.some(y => y.upload_id === x.upload_id);
        return card(x.title, x.open ? pill('Open', 'ok') : pill('Closed', 'plain'), (heard ? btn('Play the call', 'data-play="' + x.upload_id + '"', true) : '<p class="p-hint">This recording is not in your call library.</p>') +
          (x.open && !done.has(x.id) ? '<form class="px-form" data-score="' + x.id + '">' + PARTS.map((p, i) => f(p, sel('p' + i, [['', '–'], [0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5]], ''))).join('') + '<button class="p-btn" type="submit">Send my scores</button></form>' : '') +
          (res.length ? table(['Skill', 'Team average', 'Lowest', 'Highest', 'Scorers'], res.map(r => tr([esc(PARTS[r.part - 1]), esc(r.avg), esc(r.low), esc(r.high) + (r.high - r.low >= 2 ? ' ' + pill('Talk about it', 'no') : ''), esc(r.n)]))) : done.has(x.id) || isOwner() ? empty('No scores yet.') : '') +
          (isOwner() ? btn(x.open ? 'Close scoring' : 'Reopen', 'data-open="' + x.id + '" data-to="' + (x.open ? '' : '1') + '"', true) : ''));
      }).join('') || card('Calibration', '', empty('No calibration call yet.'))) + status;
    const again = async q => { const w = await safe(q); if (w.error) say(body, w); else PAGES.calib(body, ok); };
    body.onsubmit = e => {
      e.preventDefault();
      const el = e.target.elements;
      if (e.target.matches('[data-new]')) return el.call.value && el.title.value.trim().length >= 2 ? again(db().from('l7_calib').insert({ upload_id:el.call.value, title:el.title.value.trim() })) : say(body, 'Pick a call and add a title.');
      const cats = PARTS.map((_, i) => el['p' + i].value);
      if (cats.includes('')) return say(body, 'Score all ten skills.');
      again(db().from('l7_calib_scores').insert({ session_id:+e.target.dataset.score, cats:cats.map(Number) }));
    };
    body.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.play) play(body, calls, b.dataset.play);
      else if (b.dataset.open) again(db().from('l7_calib').update({ open:!!b.dataset.to }).eq('id', b.dataset.open));
    };
  };

  function hub(name, title, sec, kick, sub, tabs){
    V[name] = { title, sec, async open(el, ok){
      const want = location.hash.split('/')[1], mine = tabs.filter(t => !t[2] || t[2]()), cur = mine.some(t => t[0] === want) ? want : mine[0] && mine[0][0];
      const root = page(el, kick, title, sub);
      if (!cur) { root.innerHTML = card(title, '', empty('This page is for the team.')); return; }
      root.innerHTML = '<nav class="l7-tabs">' + mine.map(t => '<a href="#' + name + '/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div class="l7x"></div>';
      const body = root.querySelector('.l7x'), here = () => body.isConnected && (!ok || ok()) && location.hash.indexOf('#' + name) === 0 && (location.hash.split('/')[1] || mine[0][0]) === (want || mine[0][0]);
      body.innerHTML = '<p class="p-loading">Loading…</p>';
      try { await PAGES[cur](body, here); }
      catch (e) { console.warn(name, e); if (here()) body.innerHTML = failed(e); }
    } };
  }
  hub('learnextra', 'Learning extras', 'hub', 'Learning', 'Assigned lessons, final projects, course questions, wins and team seats.',
    [['lessons', 'Assigned lessons'], ['projects', 'Projects'], ['faq', 'Course FAQ'], ['wins', 'Wins'], ['seats', 'Team seats'], ['grants', 'Free and limited seats', isOwner], ['feedback', 'Lesson feedback', isOwner], ['notes', 'Review comments', isReviewer]]);
  hub('callteam', 'Team call review', 'roleplay', 'Practice', 'Vote for the call of the week and score calls together.',
    [['vote', 'Vote', isTeam], ['calib', 'Calibration', isTeam]]);
})();
