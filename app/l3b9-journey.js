// Lane 3 batch 9: the first 60 days, talent pool and access.
//   #newstarters (Amr)  buddies and check-ins, day 60 review, talent pool, access requests and quarterly review
//   #journey (team)     my buddy, my day 7/14/30 check-ins, my review once Amr shares it
//   #askaccess (team)   ask for access, with a reason. Approving records the answer; Amr gives the access in Invite and access.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, errText, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const day = d => new Intl.DateTimeFormat('en-US', { timeZone:'UTC', month:'short', day:'numeric', year:'numeric' }).format(new Date(String(d).slice(0, 10) + 'T12:00:00Z'));
  const plus = (d, n) => new Date(Date.parse(String(d).slice(0, 10) + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const item = html => '<div class="l3j-item">' + html + '</div>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const area = (name, v, max) => '<textarea name="' + name + '" rows="3" maxlength="' + max + '" dir="auto">' + esc(v || '') + '</textarea>';
  const form = (name, inner, id) => '<form class="px-form" data-form="' + name + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + ' novalidate>' + inner + '<p class="p-empty px-wide" data-msg role="status"></p></form>';
  const val = (fm, n) => String((fm.elements[n] || {}).value || '').trim();
  const say = (at, t) => { const m = at && at.querySelector('[data-msg]'); if (m) m.textContent = t; };
  async function run(at, work, done){
    say(at, 'Saving…');
    const r = await safe(work);
    if (r.error) { say(at, errText(r, 'Couldn’t save. Try again.')); return false; }
    if (done) done(); else say(at, 'Saved.');
    return true;
  }
  const onForm = (host, name, fn) => host.querySelectorAll('form[data-form="' + name + '"]').forEach(fm => fm.addEventListener('submit', async e => {
    e.preventDefault(); const b = fm.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; await fn(fm, fm.dataset.id); b.disabled = false; }));
  const onSure = (host, name, fn) => host.querySelectorAll('[data-' + name + ']').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; } b.disabled = true; fn(b.getAttribute('data-' + name), b); }));
  async function get(c, wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    if (!c.ok()) return null;
    const bad = res.find(r => r.error);
    if (bad) { c.host.innerHTML = failed(bad.error); return null; }
    return res.map(r => r.data || []);
  }
  const qMembers = () => db().from('members').select('user_id,name,role,active').order('name');
  const reps = ppl => ppl.filter(p => p.role !== 'owner' && p.active);
  const nameIn = ppl => id => (ppl.find(p => p.user_id === id) || {}).name || 'Former teammate';
  const FEEL = { 1:'Very hard', 2:'Hard', 3:'Okay', 4:'Good', 5:'Great' };
  const PARTS = ['Attendance', 'Call quality', 'Follow-up', 'Attitude', 'Learning speed'];
  const OUTCOME = { pass:'Passed', extend:'Probation extended', end:'Not continuing' };
  const answers = x => (x.well ? '<br><span>Going well:</span> <span dir="auto">' + esc(x.well) + '</span>' : '') + (x.hard ? '<br><span>Hard:</span> <span dir="auto">' + esc(x.hard) + '</span>' : '') +
    (x.need ? '<br><span>Needs:</span> <span dir="auto">' + esc(x.need) + '</span>' : '');

  // ---------- buddies and check-ins ----------
  async function startTab(c){
    const d = await get(c, [qMembers(), db().from('rep_people').select('user_id,started_on'), db().from('hire_buddies').select('*'), db().from('rep_checkins').select('*').order('day')]); if (!d) return;
    const [all, people, buddies, checks] = d, ppl = reps(all), name = nameIn(all), now = today();
    const startOf = id => (people.find(p => p.user_id === id) || {}).started_on;
    const starters = ppl.filter(p => startOf(p.user_id) && now <= plus(startOf(p.user_id), 90));
    c.host.innerHTML = card('First 90 days', String(starters.length), starters.length ? starters.map(p => {
        const s = startOf(p.user_id);
        return item('<b>' + esc(p.name) + '</b><br><small><span>Started</span> ' + esc(day(s)) + '</small>' + [7, 14, 30].map(n => {
          const x = checks.find(k => k.user_id === p.user_id && k.day === n);
          if (!x) return '<p><span>Day ' + n + '</span> ' + (now >= plus(s, n) ? pill('Waiting', 'no') : '<small><span>Opens</span> ' + esc(day(plus(s, n))) + '</small>') + '</p>';
          return '<p><b><span>Day ' + n + '</span></b> ' + pill(FEEL[x.feeling], x.feeling >= 3 ? 'ok' : 'no') + answers(x) + '</p>' +
            form('reply', f('Your reply (they see it)', area('reply', x.reply, 1000), 'px-wide') + submit('Save reply'), p.user_id + '|' + n);
        }).join(''));
      }).join('') : empty('No one with a start date in the last 90 days. Set start dates in Team records.')) +
      card('Onboarding buddy', String(buddies.length), buddies.map(b => item('<b>' + esc(name(b.user_id)) + '</b> · <span>Buddy:</span> ' + esc(name(b.buddy_id)) + (b.note ? '<br><small dir="auto">' + esc(b.note) + '</small>' : '') + '<br>' + btn('Remove', 'data-unbuddy="' + b.user_id + '"', true))).join('') +
        (ppl.length > 1 ? form('buddy', f('New person', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') + f('Their buddy', '<select name="buddy">' + ppl.map((p, i) => opt(p.user_id, p.name, i === 1)).join('') + '</select>') +
          f('What to help with (optional)', input('note', 'text', '', 'maxlength="500"'), 'px-wide') + submit('Assign')) : empty('You need two team members to pair them.')));
    onForm(c.host, 'reply', (fm, id) => { const [uid, n] = id.split('|'); return run(fm, db().from('rep_checkins').update({ reply:val(fm, 'reply') || null }).eq('user_id', uid).eq('day', +n)); });
    onForm(c.host, 'buddy', fm => val(fm, 'who') === val(fm, 'buddy') ? say(fm, 'Pick two different people.') : run(fm, db().from('hire_buddies').upsert({ user_id:val(fm, 'who'), buddy_id:val(fm, 'buddy'), note:val(fm, 'note') || null }, { onConflict:'user_id' }), c.reload));
    onSure(c.host, 'unbuddy', id => run(c.host, db().from('hire_buddies').delete().eq('user_id', id), c.reload));
  }

  // ---------- day 60 review ----------
  let pick = null;
  async function reviewTab(c){
    const d = await get(c, [qMembers(), db().from('rep_people').select('user_id,started_on'), db().from('rep_probation').select('*')]); if (!d) return;
    const [all, people, revs] = d, ppl = reps(all), now = today();
    if (!ppl.length) { c.host.innerHTML = empty('No team members yet. Invite them in Invite and access.'); return; }
    const startOf = id => (people.find(p => p.user_id === id) || {}).started_on;
    const due = ppl.filter(p => startOf(p.user_id) && now >= plus(startOf(p.user_id), 60) && !revs.some(r => r.user_id === p.user_id));
    const p = ppl.find(x => x.user_id === pick) || due[0] || ppl[0]; pick = p.user_id;
    const r = revs.find(x => x.user_id === p.user_id) || {}, s = startOf(p.user_id);
    c.host.innerHTML = (due.length ? card('Reviews due', String(due.length), due.map(x => item('<b>' + esc(x.name) + '</b> · <span>Day 60 was</span> ' + esc(day(plus(startOf(x.user_id), 60))))).join('')) : '') +
      card('Probation review', r.shared ? 'Shared' : '', f('Pick one', '<select id="l3jWho">' + ppl.map(x => opt(x.user_id, x.name, x.user_id === p.user_id)).join('') + '</select>') +
        (s ? '<p class="p-hint"><span>Started</span> ' + esc(day(s)) + '</p>' : '<p class="p-hint">No start date yet. Set it in Team records.</p>') +
        form('review', f('Review date', input('on', 'date', r.review_on || (s ? plus(s, 60) : now))) +
          PARTS.map((part, i) => f(part, '<select name="r' + i + '">' + opt('', '–') + [1, 2, 3, 4, 5].map(n => opt(n, n, (r.ratings || {})[part] === n)).join('') + '</select>')).join('') +
          f('Strengths', area('strengths', r.strengths, 2000), 'px-wide') + f('To improve', area('improve', r.improve, 2000), 'px-wide') +
          f('Outcome', '<select name="outcome">' + opt('', 'Not decided') + Object.entries(OUTCOME).map(([k, v]) => opt(k, v, r.outcome === k)).join('') + '</select>') +
          f('Private note (only you)', area('private', r.private_note, 2000), 'px-wide') +
          '<label class="px-check px-wide"><input type="checkbox" name="shared"' + (r.shared ? ' checked' : '') + '> <span>Show this review to them (the private note stays with you)</span></label>' + submit('Save review')));
    c.host.querySelector('#l3jWho').addEventListener('change', e => { pick = e.target.value; c.reload(); });
    onForm(c.host, 'review', fm => {
      if (!val(fm, 'on')) return say(fm, 'Pick the review date.');
      const ratings = {}; PARTS.forEach((part, i) => { const n = +val(fm, 'r' + i); if (n) ratings[part] = n; });
      return run(fm, db().from('rep_probation').upsert({ user_id:p.user_id, review_on:val(fm, 'on'), ratings, strengths:val(fm, 'strengths') || null, improve:val(fm, 'improve') || null,
        outcome:val(fm, 'outcome') || null, private_note:val(fm, 'private') || null, shared:fm.elements.shared.checked, updated_at:new Date().toISOString() }, { onConflict:'user_id' }), c.reload);
    });
  }

  // ---------- talent pool ----------
  async function poolTab(c){
    const d = await get(c, [db().from('hire_pool').select('*').order('revisit_on', { ascending:true, nullsFirst:false }), db().from('job_applications').select('id,name,email,stage').order('created_at', { ascending:false }).limit(1000)]); if (!d) return;
    const [pool, apps] = d, app = id => apps.find(a => a.id === id) || {}, free = apps.filter(a => a.stage !== 'hired' && !pool.some(x => x.app_id === a.id));
    c.host.innerHTML = card('Kept for later', String(pool.length), pool.length ? pool.map(x => item('<b>' + esc(app(x.app_id).name || 'Applicant') + '</b> · ' + esc(x.for_role) +
        (x.revisit_on ? ' ' + pill(x.revisit_on <= today() ? 'Look again now' : 'Later', x.revisit_on <= today() ? 'no' : 'plain') + '<br><small><span>Look again on</span> ' + esc(day(x.revisit_on)) + '</small>' : '') +
        (app(x.app_id).email ? '<br><small dir="ltr">' + esc(app(x.app_id).email) + '</small>' : '') + (x.note ? '<br><span dir="auto">' + esc(x.note) + '</span>' : '') + '<br>' + btn('Remove', 'data-unpool="' + x.app_id + '"', true))).join('') : empty('Nobody saved yet.')) +
      card('Save an applicant', '', free.length ? form('pool', f('Applicant', '<select name="app">' + free.map(a => opt(a.id, a.name + ' · ' + a.stage)).join('') + '</select>') + f('Future role', input('role', 'text', '', 'maxlength="120"')) +
        f('Look again on (optional)', input('on', 'date', '')) + f('Note (optional)', area('note', '', 1000), 'px-wide') + submit('Save to the pool')) : empty('No applicants left to save.'));
    onForm(c.host, 'pool', fm => val(fm, 'role').length < 2 ? say(fm, 'Name the future role.') : run(fm, db().from('hire_pool').insert({ app_id:+val(fm, 'app'), for_role:val(fm, 'role'), revisit_on:val(fm, 'on') || null, note:val(fm, 'note') || null }), c.reload));
    onSure(c.host, 'unpool', id => run(c.host, db().from('hire_pool').delete().eq('app_id', +id), c.reload));
  }

  // ---------- access ----------
  const quarterOf = d => d.slice(0, 4) + '-' + String(Math.floor((+d.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0') + '-01';
  async function accessTab(c){
    const d = await get(c, [qMembers(), db().from('access_requests').select('*').order('created_at', { ascending:false }).limit(100), db().from('access_reviews').select('*').order('quarter', { ascending:false }).limit(8)]); if (!d) return;
    const [all, reqs, reviews] = d, name = nameIn(all), q = quarterOf(today()), done = reviews.find(r => r.quarter === q);
    const open = reqs.filter(r => r.status === 'pending'), past = reqs.filter(r => r.status !== 'pending');
    c.host.innerHTML = card('Requests waiting', String(open.length), open.length ? open.map(r => item('<b>' + esc(name(r.user_id)) + '</b> · <span dir="auto">' + esc(r.what) + '</span><br><span dir="auto">' + esc(r.reason) + '</span>' +
          form('decide', f('Answer (they see it)', input('answer', 'text', '', 'maxlength="500"'), 'px-wide') + f('Decision', '<select name="status">' + opt('approved', 'Approve') + opt('declined', 'Decline') + '</select>') + submit('Send answer'), r.id))).join('') +
          '<p class="p-hint">Approving only records your answer. Give the access in <a href="#people">Invite and access</a>.</p>' : empty('No requests waiting.')) +
      card('Quarterly access review', done ? 'Done' : 'Due', '<p><span>Quarter starting</span> ' + esc(day(q)) + '</p>' +
        all.filter(p => p.role !== 'owner').map(p => item('<b>' + esc(p.name) + '</b> · <span>' + esc(p.role === 'manager' ? 'Manager' : 'Team member') + '</span> ' + pill(p.active ? 'Active' : 'Switched off', p.active ? 'ok' : 'plain'))).join('') +
        '<p><a href="#people">Check and change access</a></p>' +
        (done ? '<p><span>Reviewed on</span> ' + esc(day(done.done_at)) + (done.note ? '<br><span dir="auto">' + esc(done.note) + '</span>' : '') + '</p>'
              : form('review', f('Note (optional)', input('note', 'text', '', 'maxlength="1000"'), 'px-wide') + submit('I have reviewed everyone')))) +
      (past.length ? card('Answered', String(past.length), past.slice(0, 20).map(r => item('<b>' + esc(name(r.user_id)) + '</b> · <span dir="auto">' + esc(r.what) + '</span> ' + pill(r.status === 'approved' ? 'Approved' : 'Declined', r.status === 'approved' ? 'ok' : 'no'))).join('')) : '');
    onForm(c.host, 'decide', (fm, id) => run(fm, db().from('access_requests').update({ status:val(fm, 'status'), answer:val(fm, 'answer') || null, decided_at:new Date().toISOString() }).eq('id', +id), c.reload));
    onForm(c.host, 'review', fm => run(fm, db().from('access_reviews').insert({ quarter:q, note:val(fm, 'note') || null }), c.reload));
  }

  const TABS = [['start', 'Buddies and check-ins', startTab], ['review', 'Day 60 review', reviewTab], ['pool', 'Talent pool', poolTab], ['access', 'Access', accessTab]];
  V.newstarters = { title:'New starters and access', sec:'owner', async open(el, ok){
    const cur = location.hash.split('/')[1], tab = TABS.find(t => t[0] === cur) || TABS[0];
    const box = PX.page(el, 'People', 'New starters and access', 'The first 60 days, people to keep in mind, and who can see what.');
    const body = document.createElement('div');
    body.innerHTML = '<nav class="l3j-tabs">' + TABS.map(t => '<a href="#newstarters/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
    box.replaceChildren(body);
    await tab[2]({ host:body.lastChild, ok, reload:() => V.newstarters.open(el, ok) });
  }};

  V.journey = { title:'My first 60 days', sec:'member', async open(el, ok){
    const body = PX.page(el, 'You', 'My first 60 days', 'Your buddy, your check-ins and your review.');
    const r = await safe(db().rpc('my_journey'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const d = r.data || {}, s = d.started_on, now = today(), checks = d.checkins || [], rev = d.review;
    body.innerHTML = card('Your buddy', '', d.buddy ? '<p><b>' + esc(d.buddy.name) + '</b></p>' + (d.buddy.note ? '<p dir="auto">' + esc(d.buddy.note) + '</p>' : '') : empty('No buddy assigned yet.')) +
      ((d.buddying || []).length ? card('You are the buddy for', String(d.buddying.length), d.buddying.map(n => item('<b>' + esc(n) + '</b>')).join('')) : '') +
      card('Check-ins', '', !s ? empty('Your start date is not set yet.') : [7, 14, 30].map(n => {
        const x = checks.find(k => k.day === n);
        if (x) return item('<b><span>Day ' + n + '</span></b> ' + pill(FEEL[x.feeling], 'plain') + answers(x) + (x.reply ? '<br><b>Amr’s reply:</b> <span dir="auto">' + esc(x.reply) + '</span>' : ''));
        if (now < plus(s, n)) return item('<b><span>Day ' + n + '</span></b><br><small><span>Opens</span> ' + esc(day(plus(s, n))) + '</small>');
        return item('<b><span>Day ' + n + '</span></b>' + form('check', f('How is it going?', '<select name="feeling">' + [5, 4, 3, 2, 1].map(v => opt(v, FEEL[v])).join('') + '</select>') +
          f('What is going well?', area('well', '', 1000), 'px-wide') + f('What is hard?', area('hard', '', 1000), 'px-wide') + f('What do you need?', area('need', '', 1000), 'px-wide') + submit('Send check-in'), n));
      }).join('')) +
      (rev ? card('Your day 60 review', OUTCOME[rev.outcome] || '', '<p>' + esc(day(rev.review_on)) + '</p>' + Object.entries(rev.ratings || {}).map(([k, v]) => item('<span>' + esc(k) + '</span> · <b>' + esc(v) + ' / 5</b>')).join('') +
        (rev.strengths ? '<p><b>Strengths</b><br><span dir="auto">' + esc(rev.strengths) + '</span></p>' : '') + (rev.improve ? '<p><b>To improve</b><br><span dir="auto">' + esc(rev.improve) + '</span></p>' : '')) : '');
    onForm(body, 'check', (fm, n) => run(fm, db().rpc('rep_checkin_save', { p_day:+n, p_feeling:+val(fm, 'feeling'), p_well:val(fm, 'well'), p_hard:val(fm, 'hard'), p_need:val(fm, 'need') }), () => V.journey.open(el, ok)));
  }};

  V.askaccess = { title:'Ask for access', sec:'member', async open(el, ok){
    const body = PX.page(el, 'You', 'Ask for access', 'Say what you need and why. Amr answers here.');
    const r = await safe(db().from('access_requests').select('*').eq('user_id', me()).order('created_at', { ascending:false }).limit(30));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const list = r.data || [];
    body.innerHTML = card('New request', '', form('ask', f('What do you need?', input('what', 'text', '', 'maxlength="160"'), 'px-wide') + f('Why?', area('reason', '', 1000), 'px-wide') + submit('Send request'))) +
      card('Your requests', String(list.length), list.length ? list.map(x => item('<b dir="auto">' + esc(x.what) + '</b> ' + pill(x.status === 'approved' ? 'Approved' : x.status === 'declined' ? 'Declined' : 'Waiting', x.status === 'approved' ? 'ok' : x.status === 'declined' ? 'no' : 'plain') +
        '<br><small>' + esc(day(x.created_at)) + '</small>' + (x.answer ? '<br><span dir="auto">' + esc(x.answer) + '</span>' : ''))).join('') : empty('No requests yet.'));
    onForm(body, 'ask', fm => val(fm, 'what').length < 2 || val(fm, 'reason').length < 5 ? say(fm, 'Say what you need and why.') : run(fm, db().from('access_requests').insert({ what:val(fm, 'what'), reason:val(fm, 'reason') }), () => V.askaccess.open(el, ok)));
  }};
})();
