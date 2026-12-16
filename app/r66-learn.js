// Round 66 of the Portal Master Feature Plan (Dec 8 2026): learning extras, Amr's side.
//   E10  #cohorts  groups of learners taking one course together, with a due date per module. Each member sees their next
//                  due module on their Learning Hub card. Dec 11 2026: optional reminders per group (off by default). When the
//                  owner turns them on, private.cohort_due_reminders() (cron talents-cohort-due, 06:35 UTC = 8:35 AM Cairo) sends
//                  a bell and an email 2 days before each due date and on the day, only for modules the member has not passed.
//   E19  #learnstats gets "Module ratings": average stars per module and every comment.
//   E9   #learnstats gets "Study streaks": each learner's current streak and days studied in the last 30.
//   I20  #learnstats: every card gets a "Download CSV" button (opens in Excel or Google Sheets).
// Database: learn_cohorts, learn_cohort_members, learn_cohort_due (owner RLS), learn_cohort_progress(), learn_ratings_summary(),
// learn_activity_days.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, num, plural, card, empty, failed, pill, f, opt, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const COURSES = { acq:'Real Estate Acquisitions', mkt:'Marketing', psy:'Psychology and Therapy', dsp:'Real Estate Dispositions', hts:'High-Ticket Sales', own:'Wholesaling Your Own Deals', cold:'The Cold Calling Playbook', lead:'The Lead Management Playbook' };
  const KEY = { acq:'course', mkt:'mkt', psy:'psy', dsp:'dsp', hts:'hts', own:'own', cold:'cold', lead:'lead' };
  (window.EXTRA_COURSES || []).forEach(c => { COURSES[c.key] = c.title; KEY[c.key] = c.key; });   // Dec 2026 team courses (course-list.js)
  const cairoToday = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date()); } catch(e) { return new Date().toISOString().slice(0, 10); } };
  const fmt = s => { if (!s) return '–'; try { return new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' }); } catch(e) { return s; } };
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  // ======================================================================
  // I20: CSV from any card on the page
  // ======================================================================
  function csvOf(sec){
    const rows = [], cell = el => (el.textContent || '').replace(/\s+/g, ' ').trim();
    const t = sec.querySelector('table');
    if (t) t.querySelectorAll('tr').forEach(r => rows.push([...r.children].map(cell)));
    else sec.querySelectorAll('.r17-frow').forEach((r, i) => { const n = r.querySelector('.r17-fnum').cloneNode(true), pill = n && n.querySelector('[class*="pill"]'), note = pill ? cell(pill) : ''; if (!i) rows.push(['Module', 'Started and finished', 'Note']); if (pill) pill.remove(); rows.push([cell(r.querySelector('.r17-fname')), cell(n), note]); });
    return rows.length > 1 ? rows : null;
  }
  function download(rows, name){
    const q = v => /[",\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
    const blob = new Blob(['﻿' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type:'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function addCsv(body){
    body.querySelectorAll('section.p-card').forEach(sec => {
      const head = sec.querySelector('.p-card-head'); if (!head || head.querySelector('[data-csv]') || !csvOf(sec)) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'p-btn is-ghost r66-csv'; b.dataset.csv = '1'; b.textContent = 'Download CSV';
      head.appendChild(b);
    });
    if (!body.dataset.r66csv) { body.dataset.r66csv = '1'; body.addEventListener('click', e => {
      const b = e.target.closest('[data-csv]'); if (!b) return;
      const sec = b.closest('section.p-card'), rows = csvOf(sec); if (!rows) return toast('Nothing to download yet.');
      const title = (sec.querySelector('.p-card-head h2') || {}).textContent || 'learners', sub = (sec.querySelector('.p-card-head > span') || {}).textContent || '';
      download(rows, ('learner-analytics-' + title + (/per (lesson|person)/.test(sub) ? '-' + sub : '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '') + '-' + cairoToday() + '.csv');
    }); }
  }

  // ======================================================================
  // #learnstats additions: ratings and streaks
  // ======================================================================
  const base = V.learnstats;
  if (base) {
    const open0 = base.open;
    base.open = async function(el, ok){
      await open0.call(this, el, ok);
      if (!ok()) return;
      const body = el.querySelector('.p-card') ? el.querySelector('.p-card').parentElement : el;
      const [r, a, m] = await Promise.all([safe(db().rpc('learn_ratings_summary')), safe(db().from('learn_activity_days').select('user_id,day').gte('day', addDays(cairoToday(), -400))), safe(db().from('members').select('user_id,name'))]);
      if (!ok()) return;
      const names = {}; (m.data || []).forEach(x => names[x.user_id] = x.name);
      const me = (T().user || {}).id, nm = id => names[id] || (id === me ? 'You' : 'A learner');
      // streaks
      const by = {}; (a.data || []).forEach(x => (by[x.user_id] = by[x.user_id] || new Set()).add(String(x.day).slice(0, 10)));
      const today = cairoToday();
      const rowsS = Object.entries(by).map(([id, s]) => {
        let cur = 0, d = s.has(today) ? today : addDays(today, -1); while (s.has(d)) { cur++; d = addDays(d, -1); }
        let best = 0, run = 0, prev = null; [...s].sort().forEach(x => { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; });
        const last = [...s].sort().pop(), d30 = [...s].filter(x => x > addDays(today, -30)).length;
        return { id, cur, best, last, d30 };
      }).sort((x, y) => y.cur - x.cur || y.d30 - x.d30);
      const streakCard = card('Study streaks', 'days in a row with any lesson, quiz or video (Cairo days)', rowsS.length ? table(['Learner', 'Streak now', 'Best streak', 'Days studied, last 30', 'Last studied'], rowsS.map(x =>
        tr([esc(nm(x.id)), x.cur ? '<b>' + esc(plural(x.cur, 'day')) + '</b>' : '–', esc(plural(x.best, 'day')), num(x.d30), esc(fmt(x.last)) + (x.last && x.last < addDays(today, -7) ? ' ' + pill('Quiet a week+', 'warn') : '')]))) : empty('No study days yet.'));
      // ratings
      const list = r.error ? null : (r.data || []);
      const stars = n => '<span class="r66-st" aria-label="' + esc(n) + ' of 5">' + '★'.repeat(Math.round(+n || 0)) + '<i>' + '★'.repeat(5 - Math.round(+n || 0)) + '</i></span>';
      const comments = (list || []).reduce((acc, x) => acc.concat((x.comments || []).map(c => Object.assign({ course:x.course, module:x.module }, c))), []).sort((x, y) => String(y.at).localeCompare(String(x.at)));
      const rateCard = card('Module ratings', 'what learners give each module they finished', list == null ? failed(r.error) : list.length ? table(['Course', 'Module', 'Average', 'Ratings', 'Comments'], list.map(x =>
          tr([esc(COURSES[x.course] || x.course), 'M' + esc(x.module), stars(x.avg) + ' <b>' + esc(x.avg) + '</b>', num(x.count), num((x.comments || []).length)]))) : empty('No ratings yet. Learners rate modules from the Learning Hub after they pass them.')) +
        (comments.length ? card('Rating comments', plural(comments.length, 'comment'), table(['Learner', 'Course', 'Module', 'Stars', 'Comment', 'When'], comments.slice(0, 100).map(c =>
          tr([esc(c.name || 'A learner'), esc(COURSES[c.course] || c.course), 'M' + esc(c.module), num(c.stars), esc(c.text), esc(window.PortalUI ? window.PortalUI.when(c.at, { zone:false }) : fmt(c.at))])))) : '');
      const hint = body.querySelector('.p-hint');
      const wrap = document.createElement('div'); wrap.innerHTML = rateCard + streakCard;
      [...wrap.children].forEach(n => hint ? body.insertBefore(n, hint) : body.appendChild(n));
      addCsv(body);
    };
  }

  // ======================================================================
  // E10: #cohorts
  // ======================================================================
  const C = { list:[], sel:null, people:[], members:[], prog:[], due:[] };
  V.cohorts = { title:'Cohorts', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Learning', 'Cohorts and deadlines', 'Put learners in a group for one course and give each module a due date. Members see their next due module on their Learning Hub card. Reminders are off unless you turn them on for a group.');
    C.body = body; C.ok = ok; C.sel = (location.hash.split('/')[1] || '') || null;
    body.innerHTML = PX.loading;
    await loadList(); if (!ok()) return;
    draw();
    body.onclick = onClick; body.onsubmit = onSubmit;
  }};
  async function loadList(){
    const [c, m, p] = await Promise.all([safe(db().from('learn_cohorts').select('*').order('created_at', { ascending:false })), safe(db().from('learn_cohort_members').select('cohort_id,user_id')), safe(db().rpc('portal_people'))]);
    if (c.error) { C.err = c.error; return; }
    C.err = null; C.list = c.data || []; C.allMembers = m.data || []; C.people = (p.data || []).filter(x => x.active);
    if (C.sel && !C.list.find(x => x.id === C.sel)) C.sel = null;
    if (C.sel) await loadOne();
  }
  async function loadOne(){
    const [pr, d, sent] = await Promise.all([safe(db().rpc('learn_cohort_progress', { p_cohort:C.sel })), safe(db().from('learn_cohort_due').select('module_no,due_on').eq('cohort_id', C.sel).order('module_no')),
      safe(db().from('learn_cohort_reminders').select('cohort_id', { count:'exact', head:true }).eq('cohort_id', C.sel))]);
    C.prog = pr.data || []; C.due = d.data || []; C.progErr = pr.error || null; C.sent = sent.error ? null : (sent.count || 0);
  }
  const canOpen = (p, course) => { const k = p.keys || p.access || []; return p.role === 'owner' || (k.includes(KEY[course]) && (course === 'acq' || k.includes('learn'))); };
  function draw(){
    const b = C.body; if (C.err) { b.innerHTML = failed(C.err); return; }
    const count = id => C.allMembers.filter(x => x.cohort_id === id).length;
    const cur = C.list.find(x => x.id === C.sel);
    b.innerHTML = '<div class="r66-co">' +
      card('Groups', plural(C.list.length, 'group'), (C.list.length ? '<ul class="r66-colist">' + C.list.map(c => '<li><a href="#cohorts/' + esc(c.id) + '"' + (c.id === C.sel ? ' aria-current="page"' : '') + ' data-cosel="' + esc(c.id) + '"><b>' + esc(c.name) + '</b><small>' + esc(COURSES[c.course] || c.course) + ' · ' + esc(plural(count(c.id), 'member')) + (c.starts_on ? ' · starts ' + esc(fmt(c.starts_on)) : '') + '</small></a></li>').join('') + '</ul>' : empty('No groups yet.')) +
        '<form class="px-form r66-coform" data-coform="new" novalidate><h3 class="cb-h3">New group</h3>' + f('Name', '<input type="text" name="name" maxlength="80" required placeholder="January Acquisitions group">') +
        f('Course', '<select name="course">' + Object.entries(COURSES).map(([k, v]) => opt(k, v)).join('') + '</select>') + f('Starts on (optional)', '<input type="date" name="starts">') +
        '<button class="p-btn" type="submit">Add group</button></form>') +
      (cur ? oneHtml(cur) : '<section class="p-card"><p class="p-empty">Pick a group, or add one, to set its members and due dates.</p></section>') + '</div>';
  }
  function oneHtml(c){
    const today = cairoToday(), due = C.due, memberIds = new Set(C.prog.map(x => x.user_id));
    const candidates = C.people.filter(p => !memberIds.has(p.user_id) && canOpen(p, c.course));
    const status = m => {
      const passed = new Set(m.passed || []), next = due.find(d => !passed.has(d.module_no));
      if (!due.length) return pill('No due dates yet', 'plain');
      if (!next) return pill('All due modules passed', 'ok');
      return next.due_on < today ? pill('Behind: Module ' + next.module_no + ' was due ' + fmt(next.due_on), 'no') : next.due_on <= addDays(today, 3) ? pill('Module ' + next.module_no + ' due ' + fmt(next.due_on), 'warn') : pill('On track: Module ' + next.module_no + ' due ' + fmt(next.due_on), 'ok');
    };
    return '<div class="r66-coone">' +
      card(c.name, esc(COURSES[c.course] || c.course) + (c.starts_on ? ' · starts ' + esc(fmt(c.starts_on)) : ''),
        (C.progErr ? failed(C.progErr) : C.prog.length ? table(['Member', 'Modules passed', 'Status', 'Last studied', 'Days studied, last 30', ''], C.prog.map(m =>
          tr([esc(m.name || 'A learner'), (m.passed || []).length ? esc((m.passed || []).map(n => 'M' + n).join(', ')) : '–', status(m), esc(fmt(m.last_day)), num(m.days_30),
            '<button type="button" class="p-btn is-ghost" data-codel="' + esc(m.user_id) + '">Remove</button>']))) : empty('No members yet.')) +
        '<form class="px-form r66-coadd" data-coform="add" novalidate>' + (candidates.length ? f('Add a member', '<select name="user">' + candidates.map(p => opt(p.user_id, p.name || p.email)).join('') + '</select>') + '<button class="p-btn" type="submit">Add</button>'
          : '<p class="p-empty">Everyone who can open ' + esc(COURSES[c.course]) + ' is in this group. Open more people’s access in Invite and access.</p>') + '</form>') +
      remindHtml(c) +
      card('Due dates', 'one per module, shown on each member’s Learning Hub card', '<form class="px-form" data-coform="due" novalidate><div class="r66-due-rows">' +
          due.map((d, i) => dueRow(d.module_no, d.due_on, i)).join('') + dueRow('', '', due.length) + '</div>' +
          '<div class="cb-row"><button type="button" class="p-btn is-ghost" data-coaddrow="1">Add another module</button><button type="button" class="p-btn is-ghost" data-cospread="1">Fill one module a week</button><button class="p-btn" type="submit">Save due dates</button></div>' +
          '<p class="p-hint">Leave a row empty to remove it. Dates are Cairo days.</p></form>') +
      '<section class="p-card"><div class="cb-row"><button type="button" class="p-btn is-ghost" data-codelgroup="1">Delete this group</button><span class="p-empty">Members keep their own progress; only the group and its due dates go.</span></div></section></div>';
  }
  // Reminders: off until the owner turns them on for this group.
  function remindHtml(c){
    const on = !!c.remind;
    return card('Reminders', on ? 'turned on for this group' : 'off for this group',
      '<div class="cb-row">' + (on ? pill('On', 'ok') + '<span>' + esc(C.sent == null ? 'Reminders are on.' : 'On. Reminders sent so far: ' + C.sent + '.') + '</span>'
        : pill('Off', 'plain') + '<span>Members only see their due dates on their Learning Hub card.</span>') + '</div>' +
      '<div class="cb-row"><button type="button" class="p-btn' + (on ? ' is-ghost' : '') + '" data-coremind="' + (on ? '0' : '1') + '">' + (on ? 'Turn off reminders' : 'Turn on reminders') + '</button></div>' +
      '<p class="p-hint">When on, each member gets a bell and an email 2 days before each due date and again on the day, only for modules they have not passed. Members can turn the emails off in Settings › Notifications. They go out at 8:35 AM Cairo time.</p>');
  }
  const dueRow = (n, d, i) => '<div class="r66-due-row">' + f('Module', '<input type="number" min="0" max="99" inputmode="numeric" name="m' + i + '" value="' + esc(n) + '">') + f('Due on', '<input type="date" name="d' + i + '" value="' + esc(d) + '">') + '</div>';
  async function refresh(){ await loadList(); if (C.ok()) draw(); }
  async function onClick(e){
    const t = e.target.closest('[data-cosel],[data-codel],[data-coaddrow],[data-cospread],[data-codelgroup],[data-coremind]'); if (!t) return;
    if (t.dataset.coremind) {
      const on = t.dataset.coremind === '1'; t.disabled = true;
      const r = await safe(db().from('learn_cohorts').update({ remind:on }).eq('id', C.sel).select('id'));
      if (r.error || !(r.data || []).length) { t.disabled = false; return toast('Not changed: ' + (r.error ? r.error.message : 'only the owner can change this')); }
      toast(on ? 'Reminders turned on for this group.' : 'Reminders turned off for this group.'); return refresh();
    }
    if (t.dataset.cosel) { e.preventDefault(); C.sel = t.dataset.cosel; history.replaceState(null, '', '#cohorts/' + C.sel); C.body.innerHTML = PX.loading; await loadOne(); return draw(); }
    if (t.dataset.codel) { t.disabled = true; const r = await safe(db().from('learn_cohort_members').delete().eq('cohort_id', C.sel).eq('user_id', t.dataset.codel)); if (r.error) { t.disabled = false; return toast('Not removed: ' + r.error.message); } toast('Removed from the group.'); return refresh(); }
    if (t.dataset.coaddrow) { const box = C.body.querySelector('.r66-due-rows'); box.insertAdjacentHTML('beforeend', dueRow('', '', box.children.length)); return; }
    if (t.dataset.cospread) {
      const c = C.list.find(x => x.id === C.sel), start = (c && c.starts_on) || cairoToday(), rows = [...C.body.querySelectorAll('.r66-due-row')];
      const firstMod = c && c.course === 'psy' ? 0 : 1, total = { acq:15, mkt:16, psy:30, dsp:10, hts:10, own:15, cold:8, lead:6 }[c.course] || ((window.EXTRA_COURSES || []).find(x => x.key === c.course) || {}).modules || 10, box = C.body.querySelector('.r66-due-rows');
      box.innerHTML = Array.from({ length:total }, (_, i) => dueRow(firstMod + i, addDays(start, 7 * (i + 1)), i)).join('');
      return toast('Filled one module a week from ' + fmt(start) + '. Check, then save.');
    }
    if (t.dataset.codelgroup) {
      if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Sure? Delete the group'; return; }
      const r = await safe(db().from('learn_cohorts').delete().eq('id', C.sel)); if (r.error) return toast('Not deleted: ' + r.error.message);
      C.sel = null; history.replaceState(null, '', '#cohorts'); toast('Group deleted.'); return refresh();
    }
  }
  async function onSubmit(e){
    const form = e.target.closest('[data-coform]'); if (!form) return; e.preventDefault();
    const fd = new FormData(form), kind = form.dataset.coform, btn = form.querySelector('[type="submit"]'); if (btn) btn.disabled = true;
    try {
      if (kind === 'new') {
        const name = String(fd.get('name') || '').trim(); if (!name) { toast('Give the group a name.'); return; }
        const r = await safe(db().from('learn_cohorts').insert({ name, course:fd.get('course'), starts_on:fd.get('starts') || null }).select('id').single());
        if (r.error) return toast('Not added: ' + r.error.message);
        C.sel = r.data.id; history.replaceState(null, '', '#cohorts/' + C.sel); toast('Group added. Now add members and due dates.'); return refresh();
      }
      if (kind === 'add') {
        const r = await safe(db().from('learn_cohort_members').insert({ cohort_id:C.sel, user_id:fd.get('user') }));
        if (r.error) return toast('Not added: ' + r.error.message);
        toast('Added to the group.'); return refresh();
      }
      if (kind === 'due') {
        const rows = {}; let bad = 0;
        [...form.querySelectorAll('.r66-due-row')].forEach(row => { const [m, d] = row.querySelectorAll('input'); if (m.value === '' && !d.value) return; if (m.value === '' || !d.value || +m.value < 0 || +m.value > 99) { bad++; return; } rows[+m.value] = d.value; });
        if (bad) return toast('Each row needs a module number (0 to 99) and a date.');
        const keep = Object.entries(rows).map(([m, d]) => ({ cohort_id:C.sel, module_no:+m, due_on:d }));
        const gone = C.due.filter(d => !(d.module_no in rows)).map(d => d.module_no);
        if (gone.length) { const r = await safe(db().from('learn_cohort_due').delete().eq('cohort_id', C.sel).in('module_no', gone)); if (r.error) return toast('Not saved: ' + r.error.message); }
        if (keep.length) { const r = await safe(db().from('learn_cohort_due').upsert(keep)); if (r.error) return toast('Not saved: ' + r.error.message); }
        toast('Due dates saved.'); return refresh();
      }
    } finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
  }
})();
