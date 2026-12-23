// Lane 3 batch 10: team room (for the team) and team office (for Amr).
//   #teamroom   my numbers over time, client feedback Amr shared, ideas and votes, quizzes, shift preference, my contacts
//               and the outage plan
//   #teamoffice everyone's trends, preferences, private warning and improvement plans, ideas, quizzes, contacts,
//               equipment budget, sharing client feedback with a rep
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, errText, plural, usd } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const day = d => new Intl.DateTimeFormat('en-US', { timeZone:'UTC', month:'short', day:'numeric', year:'numeric' }).format(new Date(String(d).slice(0, 10) + 'T12:00:00Z'));
  const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const item = html => '<div class="l3x-item">' + html + '</div>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const area = (name, v, max, rows) => '<textarea name="' + name + '" rows="' + (rows || 3) + '" maxlength="' + max + '" dir="auto">' + esc(v || '') + '</textarea>';
  const sel = (name, pairs, cur, attrs) => '<select name="' + name + '" ' + (attrs || '') + '>' + pairs.map(([v, l]) => opt(v, l, String(v) === String(cur))).join('') + '</select>';
  const form = (name, inner, id) => '<form class="px-form" data-form="' + name + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + ' novalidate>' + inner + '<p class="p-empty px-wide" data-msg role="status"></p></form>';
  const val = (fm, n) => String((fm.elements[n] || {}).value || '').trim();
  const say = (at, t) => { const m = at && at.querySelector('[data-msg]'); if (m) m.textContent = t; };
  async function run(at, work, done){
    say(at, 'Saving…');
    const r = await safe(work);
    if (r.error) { say(at, errText(r, 'Couldn’t save. Try again.')); return false; }
    if (done) done(r); else say(at, 'Saved.');
    return true;
  }
  const onForm = (host, name, fn) => host.querySelectorAll('form[data-form="' + name + '"]').forEach(fm => fm.addEventListener('submit', async e => {
    e.preventDefault(); const b = fm.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; await fn(fm, fm.dataset.id); b.disabled = false; }));
  const onClick = (host, name, fn) => host.querySelectorAll('[data-' + name + ']').forEach(b => b.addEventListener('click', () => fn(b.getAttribute('data-' + name), b)));
  const onSure = (host, name, fn) => onClick(host, name, (id, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; } b.disabled = true; fn(id, b); });
  async function get(c, wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    if (!c.ok()) return null;
    const bad = res.find(r => r.error);
    if (bad) { c.host.innerHTML = failed(bad.error); return null; }
    return res.map(r => r.data || []);
  }
  const qMembers = () => db().from('members').select('user_id,name,role,active').eq('active', true).order('name');
  const reps = ppl => ppl.filter(p => p.role !== 'owner');
  const nameIn = ppl => id => (ppl.find(p => p.user_id === id) || {}).name || 'Former teammate';
  const needPeople = () => empty('No team members yet. Invite them in Invite and access.');

  // ---------- numbers over time, from what reps type at clock-out ----------
  const METRICS = [['dials', 'Dials'], ['conversations', 'Conversations'], ['offers', 'Offers'], ['appointments', 'Appointments']];
  async function trends(c, uid){
    const end = today(), from = plus(end, -29);
    const d = await get(c, [db().from('shifts').select('shift_date,dials,conversations,offers,appointments').eq('user_id', uid).gte('shift_date', from).limit(500)]); if (!d) return null;
    const days = Array.from({ length:30 }, (_, i) => plus(from, i));
    return METRICS.map(([k, label]) => {
      const v = days.map(x => d[0].filter(s => s.shift_date === x).reduce((t, s) => t + (+s[k] || 0), 0));
      const max = Math.max(...v), sum = a => a.reduce((t, x) => t + x, 0), last = sum(v.slice(-7)), prev = sum(v.slice(-14, -7));
      return card(label, String(sum(v)), '<div class="l3x-bars" role="img" aria-label="' + esc(label + ': ' + v.join(', ')) + '">' + v.map((n, i) => '<i style="height:' + (max ? Math.round(n / max * 100) : 0) + '%" title="' + esc(day(days[i]) + ': ' + n) + '"></i>').join('') + '</div>' +
        '<p><span>Last 7 days:</span> <b>' + last + '</b> · <span>the 7 before:</span> ' + prev + '</p>');
    }).join('') + '<p class="p-hint">Last 30 days, from the end-of-day numbers typed at clock-out.</p>';
  }

  // ---------- team room ----------
  async function numbersTab(c){
    const html = await trends(c, me()); if (html == null) return;
    const d = await get(c, [db().from('rep_client_notes').select('*').eq('user_id', me()).order('shared_at', { ascending:false }).limit(20)]); if (!d) return;
    c.host.innerHTML = html + card('What clients said', String(d[0].length), d[0].length ? d[0].map(n => item('<b>' + esc(n.client) + '</b> · <small>' + esc(day(n.shared_at)) + '</small><br><span dir="auto">' + esc(n.body) + '</span>')).join('') : empty('Nothing shared yet.'));
  }
  const STATUS = { open:'Open', planned:'Planned', done:'Done', no:'Not now' };
  async function ideasTab(c){
    const d = await get(c, [db().rpc('team_ideas_list')]); if (!d) return;
    const list = Array.isArray(d[0]) ? d[0] : [];
    c.host.innerHTML = card('New idea', '', form('idea', f('Your idea', input('title', 'text', '', 'maxlength="140"'), 'px-wide') + f('More (optional)', area('body', '', 1500), 'px-wide') + submit('Add idea'))) +
      card('Ideas', String(list.length), list.length ? list.map(i => item('<b dir="auto">' + esc(i.title) + '</b> ' + pill(STATUS[i.status] || i.status, i.status === 'done' ? 'ok' : 'plain') + '<br><small>' + esc(i.name || '') + '</small>' + (i.body ? '<br><span dir="auto">' + esc(i.body) + '</span>' : '') +
        (i.reply ? '<br><b>Amr’s reply:</b> <span dir="auto">' + esc(i.reply) + '</span>' : '') + '<br>' + btn(i.mine ? 'Remove my vote' : 'Vote', 'data-vote="' + i.id + '" aria-pressed="' + !!i.mine + '"', !i.mine) + ' <span>' + i.votes + '</span>')).join('') : empty('No ideas yet. Add the first one.'));
    onForm(c.host, 'idea', fm => val(fm, 'title').length < 3 ? say(fm, 'Write the idea first.') : run(fm, db().from('team_ideas').insert({ title:val(fm, 'title'), body:val(fm, 'body') || null }), c.reload));
    onClick(c.host, 'vote', (id, b) => { b.disabled = true; const mine = b.getAttribute('aria-pressed') === 'true';
      run(c.host, mine ? db().from('team_idea_votes').delete().eq('idea_id', +id).eq('user_id', me()) : db().from('team_idea_votes').insert({ idea_id:+id }), c.reload); });
  }
  const KIND = { weekly:'Quiz of the week', sop:'Procedure check' };
  async function quizTab(c){
    const d = await get(c, [db().rpc('team_quiz_list')]); if (!d) return;
    const list = Array.isArray(d[0]) ? d[0] : [];
    c.host.innerHTML = list.length ? list.map(q => card(q.title, KIND[q.kind] || '', q.score != null ? '<p><span>Your score:</span> <b>' + esc(q.score) + '%</b></p>' :
      form('quiz', q.questions.map((x, i) => '<fieldset class="l3x-q px-wide"><legend dir="auto">' + (i + 1) + '. ' + esc(x.q) + '</legend>' + x.opts.map((o, j) => '<label class="px-check"><input type="radio" name="q' + i + '" value="' + j + '"> <span dir="auto">' + esc(o) + '</span></label>').join('') + '</fieldset>').join('') + submit('Send answers'), q.id))).join('') : empty('No quizzes right now.');
    onForm(c.host, 'quiz', (fm, id) => {
      const sets = [...fm.querySelectorAll('fieldset')].map(x => x.querySelector('input:checked'));
      if (sets.some(x => !x)) return say(fm, 'Answer every question first.');
      return run(fm, db().rpc('team_quiz_submit', { p_quiz:+id, p_answers:sets.map(x => +x.value) }), c.reload);
    });
  }
  const SLOTS = [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'], ['night', 'Night']];
  async function detailsTab(c){
    const d = await get(c, [db().from('shift_prefs').select('*').eq('user_id', me()), db().from('rep_contacts').select('*').eq('user_id', me()), db().from('team_outage_plan').select('*')]); if (!d) return;
    const p = d[0][0] || {}, k = d[1][0] || {}, plan = d[2][0], rank = p.ranking || SLOTS.map(s => s[0]);
    c.host.innerHTML = card('If your internet or power goes out', '', plan ? '<p dir="auto" style="white-space:pre-wrap">' + esc(plan.body) + '</p>' : empty('Amr has not written the plan yet.')) +
      card('Which shifts you prefer', '', form('prefs', ['First choice', 'Second', 'Third', 'Last'].map((l, i) => f(l, sel('r' + i, SLOTS, rank[i]))).join('') + f('Anything to add (optional)', input('note', 'text', p.note, 'maxlength="500"'), 'px-wide') + submit('Save preference'))) +
      card('Emergency and backup contacts', 'only you and Amr', form('contacts', f('Emergency contact name', input('en', 'text', k.emergency_name, 'maxlength="120"')) + f('Relation', input('er', 'text', k.emergency_relation, 'maxlength="60"')) +
        f('Their phone', input('ep', 'tel', k.emergency_phone, 'maxlength="40" dir="ltr"')) + f('Your backup internet or power', area('bi', k.backup_internet, 300, 2), 'px-wide') + f('Another way to reach you', input('bc', 'text', k.backup_contact, 'maxlength="200"'), 'px-wide') + submit('Save contacts')));
    onForm(c.host, 'prefs', fm => { const r = [0, 1, 2, 3].map(i => val(fm, 'r' + i)); if (new Set(r).size !== 4) return say(fm, 'Use each time of day once.');
      return run(fm, db().from('shift_prefs').upsert({ user_id:me(), ranking:r, note:val(fm, 'note') || null, updated_at:new Date().toISOString() }, { onConflict:'user_id' })); });
    onForm(c.host, 'contacts', fm => run(fm, db().from('rep_contacts').upsert({ user_id:me(), emergency_name:val(fm, 'en') || null, emergency_relation:val(fm, 'er') || null, emergency_phone:val(fm, 'ep') || null, backup_internet:val(fm, 'bi') || null, backup_contact:val(fm, 'bc') || null, updated_at:new Date().toISOString() }, { onConflict:'user_id' })));
  }

  // ---------- team office ----------
  let who = null;
  async function pickPerson(c){
    const d = await get(c, [qMembers()]); if (!d) return null;
    const ppl = reps(d[0]);
    if (!ppl.length) { c.host.innerHTML = needPeople(); return null; }
    const p = ppl.find(x => x.user_id === who) || ppl[0]; who = p.user_id;
    return { p, ppl, card:card('Team member', '', f('Pick one', sel('l3xWho', ppl.map(x => [x.user_id, x.name]), p.user_id))) };
  }
  const wirePick = c => { const s = c.host.querySelector('[name=l3xWho]'); if (s) s.addEventListener('change', () => { who = s.value; c.reload(); }); };
  async function trendsTab(c){
    const w = await pickPerson(c); if (!w) return;
    const html = await trends(c, w.p.user_id); if (html == null) return;
    c.host.innerHTML = w.card + html; wirePick(c);
  }
  async function peopleTab(c){
    const d = await get(c, [qMembers(), db().from('shift_prefs').select('*'), db().from('rep_contacts').select('*'), db().from('team_outage_plan').select('*')]); if (!d) return;
    const [all, prefs, contacts, plan] = d, ppl = reps(all), label = k => (SLOTS.find(s => s[0] === k) || [k, k])[1];
    c.host.innerHTML = card('Outage plan the team sees', '', form('plan', f('What to do when internet or power goes out', area('body', (plan[0] || {}).body, 4000, 6), 'px-wide') + submit('Save plan'))) +
      card('Preferences and contacts', String(ppl.length), ppl.length ? ppl.map(p => { const s = prefs.find(x => x.user_id === p.user_id), k = contacts.find(x => x.user_id === p.user_id) || {};
        const line = (l, v) => v ? '<br><span>' + l + '</span> <span dir="auto">' + esc(v) + '</span>' : '';
        return item('<b>' + esc(p.name) + '</b>' + (s ? '<br><span>Prefers:</span> ' + s.ranking.map(x => '<span>' + esc(label(x)) + '</span>').join(', ') : '') + line('Note:', s && s.note) +
          line('Emergency:', [k.emergency_name, k.emergency_relation, k.emergency_phone].filter(Boolean).join(' · ')) + line('Backup:', k.backup_internet) + line('Also reach at:', k.backup_contact) + (!s && !k.user_id ? '<br><small>Nothing filled in yet.</small>' : '')); }).join('') : needPeople());
    onForm(c.host, 'plan', fm => val(fm, 'body') ? run(fm, db().from('team_outage_plan').upsert({ id:1, body:val(fm, 'body'), updated_at:new Date().toISOString() })) : say(fm, 'Write the plan first.'));
  }
  const WKIND = [['note', 'Private note'], ['warning', 'Warning'], ['plan', 'Improvement plan']], WSTAT = [['open', 'Open'], ['met', 'Met'], ['closed', 'Closed']];
  async function warningsTab(c){
    const w = await pickPerson(c); if (!w) return;
    const d = await get(c, [db().from('rep_warnings').select('*').eq('user_id', w.p.user_id).order('given_on', { ascending:false })]); if (!d) return;
    c.host.innerHTML = w.card + card('Add', 'only you see this', form('warn', f('Kind', sel('kind', WKIND, 'note')) + f('Date', input('on', 'date', today())) + f('What happened', area('what', '', 2000), 'px-wide') + f('What is expected (optional)', area('expected', '', 2000), 'px-wide') + f('Review on (optional)', input('review', 'date', '')) + submit('Save'))) +
      card('History', String(d[0].length), d[0].length ? d[0].map(x => item('<b>' + esc((WKIND.find(k => k[0] === x.kind) || ['', x.kind])[1]) + '</b> · ' + esc(day(x.given_on)) + ' ' + pill((WSTAT.find(k => k[0] === x.status) || ['', x.status])[1], x.status === 'open' ? 'no' : 'ok') +
        (x.review_on && x.status === 'open' ? '<br><small><span>Review on</span> ' + esc(day(x.review_on)) + '</small>' : '') + '<br><span dir="auto">' + esc(x.what) + '</span>' + (x.expected ? '<br><span>Expected:</span> <span dir="auto">' + esc(x.expected) + '</span>' : '') +
        form('wupd', f('Status', sel('status', WSTAT, x.status)) + f('How it went (optional)', input('outcome', 'text', x.outcome, 'maxlength="1000"'), 'px-wide') + submit('Update'), x.id))).join('') : empty('Nothing recorded.'));
    wirePick(c);
    onForm(c.host, 'warn', fm => val(fm, 'what').length < 3 || !val(fm, 'on') ? say(fm, 'Add the date and what happened.') : run(fm, db().from('rep_warnings').insert({ user_id:w.p.user_id, kind:val(fm, 'kind'), given_on:val(fm, 'on'), what:val(fm, 'what'), expected:val(fm, 'expected') || null, review_on:val(fm, 'review') || null }), c.reload));
    onForm(c.host, 'wupd', (fm, id) => run(fm, db().from('rep_warnings').update({ status:val(fm, 'status'), outcome:val(fm, 'outcome') || null }).eq('id', +id), c.reload));
  }
  async function ideasOffice(c){
    const d = await get(c, [db().rpc('team_ideas_list')]); if (!d) return;
    const list = Array.isArray(d[0]) ? d[0] : [];
    c.host.innerHTML = card('Ideas, most votes first', String(list.length), list.length ? list.map(i => item('<b dir="auto">' + esc(i.title) + '</b> · <span>Votes:</span> ' + i.votes + '<br><small>' + esc(i.name || '') + '</small>' + (i.body ? '<br><span dir="auto">' + esc(i.body) + '</span>' : '') +
      form('iupd', f('Status', sel('status', Object.entries(STATUS), i.status)) + f('Your reply', input('reply', 'text', i.reply, 'maxlength="800"'), 'px-wide') + submit('Save') + btn('Delete', 'data-idel="' + i.id + '"', true), i.id))).join('') : empty('No ideas yet.'));
    onForm(c.host, 'iupd', (fm, id) => run(fm, db().from('team_ideas').update({ status:val(fm, 'status'), reply:val(fm, 'reply') || null }).eq('id', +id)));
    onSure(c.host, 'idel', id => run(c.host, db().from('team_ideas').delete().eq('id', +id), c.reload));
  }
  // "Question | right answer | wrong | wrong", one per line
  const parseQ = text => text.split('\n').map(l => l.split('|').map(s => s.trim()).filter(Boolean)).filter(p => p.length >= 3).slice(0, 20).map(p => {
    const opts = p.slice(1, 6), right = opts.shift(), a = Math.floor(Math.random() * (opts.length + 1)); opts.splice(a, 0, right); return { q:p[0], opts, a }; });
  async function quizOffice(c){
    const d = await get(c, [db().from('team_quizzes').select('*').order('created_at', { ascending:false }).limit(40), db().from('team_quiz_results').select('*').limit(2000), qMembers(), db().from('handbook_pages').select('title,updated_at')]); if (!d) return;
    const [quizzes, results, ppl, pages] = d, name = nameIn(ppl);
    // a procedure needs a new check when it changed after the newest check with its name, in the last 90 days
    const stale = pages.filter(p => p.updated_at && Date.now() - new Date(p.updated_at) < 90 * 864e5 && !quizzes.some(q => q.kind === 'sop' && q.title === p.title && q.created_at > p.updated_at));
    c.host.innerHTML = (stale.length ? card('Changed procedures with no check yet', String(stale.length), stale.map(p => item('<b dir="auto">' + esc(p.title) + '</b> · <small><span>Changed</span> ' + esc(day(p.updated_at)) + '</small><br>' + btn('Write its check', 'data-sop="' + esc(p.title) + '"', true))).join('')) : '') +
      card('New quiz', '', form('quiz', f('Kind', sel('kind', Object.entries(KIND), 'weekly')) + f('Name', input('title', 'text', '', 'maxlength="160"')) + f('One question per line: Question | right answer | wrong | wrong', area('lines', '', 6000, 6), 'px-wide') + submit('Publish'))) +
      card('Quizzes', String(quizzes.length), quizzes.length ? quizzes.map(q => item('<b dir="auto">' + esc(q.title) + '</b> · <span>' + esc(KIND[q.kind] || q.kind) + '</span> ' + pill(q.active ? 'Open' : 'Closed', q.active ? 'ok' : 'plain') + '<br>' +
        (results.filter(r => r.quiz_id === q.id).map(r => '<span>' + esc(name(r.user_id)) + ': ' + r.score + '%</span>').join(', ') || '<small>No answers yet.</small>') + '<br>' + btn(q.active ? 'Close' : 'Open again', 'data-flip="' + q.id + '"', true) + ' ' + btn('Delete', 'data-qdel="' + q.id + '"', true))).join('') : empty('No quizzes yet.'));
    onClick(c.host, 'sop', t => { const fm = c.host.querySelector('[data-form=quiz]'); fm.elements.kind.value = 'sop'; fm.elements.title.value = t; fm.elements.lines.focus(); });
    onForm(c.host, 'quiz', fm => { const q = parseQ(val(fm, 'lines')); if (val(fm, 'title').length < 2 || !q.length) return say(fm, 'Add a name and at least one question with two answers.');
      return run(fm, db().from('team_quizzes').insert({ kind:val(fm, 'kind'), title:val(fm, 'title'), questions:q }), c.reload); });
    onClick(c.host, 'flip', id => run(c.host, db().from('team_quizzes').update({ active:!quizzes.find(q => q.id === +id).active }).eq('id', +id), c.reload));
    onSure(c.host, 'qdel', id => run(c.host, db().from('team_quizzes').delete().eq('id', +id), c.reload));
  }
  async function budgetTab(c){
    const d = await get(c, [db().from('rep_equipment').select('id,user_id,item,given_on').order('given_on', { ascending:false }), db().from('equipment_costs').select('*'), db().from('equipment_budget').select('*'), qMembers()]); if (!d) return;
    const [gear, costs, budgets, ppl] = d, year = +today().slice(0, 4), name = nameIn(ppl);
    const budget = budgets.find(b => b.year === year), spent = costs.filter(x => String(x.bought_on).slice(0, 4) === String(year)).reduce((s, x) => s + +x.cost, 0);
    c.host.innerHTML = card('Budget for ' + year, '', (budget ? '<p><span>Spent:</span> <b>' + esc(usd(spent)) + '</b> · <span>Budget:</span> ' + esc(usd(budget.amount)) + ' · <span>Left:</span> <b>' + esc(usd(budget.amount - spent)) + '</b> ' + (spent > budget.amount ? pill('Over budget', 'no') : pill('Within budget', 'ok')) + '</p>' : '<p><span>Spent:</span> <b>' + esc(usd(spent)) + '</b></p>') +
        form('budget', f('Yearly budget ($)', input('amount', 'number', budget ? budget.amount : '', 'min="0"')) + submit('Save budget'))) +
      card('What each item cost', String(gear.length), gear.length ? gear.map(g => { const x = costs.find(y => y.equipment_id === g.id) || {}; return item('<b>' + esc(g.item) + '</b> · ' + esc(name(g.user_id)) +
        form('cost', f('Cost ($)', input('cost', 'number', x.cost, 'min="0" step="0.01"')) + f('Bought on', input('on', 'date', x.bought_on || g.given_on || today())) + submit('Save'), g.id)); }).join('') : empty('No equipment yet. Add it in Team records.'));
    onForm(c.host, 'budget', fm => val(fm, 'amount') === '' || +val(fm, 'amount') < 0 ? say(fm, 'Type an amount.') : run(fm, db().from('equipment_budget').upsert({ year, amount:+val(fm, 'amount') }, { onConflict:'year' }), c.reload));
    onForm(c.host, 'cost', (fm, id) => val(fm, 'cost') === '' || +val(fm, 'cost') < 0 || !val(fm, 'on') ? say(fm, 'Add the cost and the date.') : run(fm, db().from('equipment_costs').upsert({ equipment_id:+id, cost:+val(fm, 'cost'), bought_on:val(fm, 'on') }, { onConflict:'equipment_id' }), c.reload));
  }
  async function feedbackTab(c){
    const w = await pickPerson(c); if (!w) return;
    const d = await get(c, [db().from('client_feedback').select('*').order('submitted_at', { ascending:false }).limit(30), db().from('companies').select('id,name'), db().from('rep_client_notes').select('*').eq('user_id', w.p.user_id).order('shared_at', { ascending:false })]); if (!d) return;
    const [fb, cos, notes] = d, co = id => (cos.find(x => x.id === id) || {}).name || 'Client';
    c.host.innerHTML = w.card + card('Share feedback with them', 'they see only what you send here', (fb.length ? '<details><summary>Client feedback you received</summary>' + fb.map(x => { const text = [x.liked, x.improve].filter(Boolean).join(' / '); return item('<b>' + esc(co(x.company_id)) + '</b><br><span dir="auto">' + esc(text) + '</span>' + (text ? '<br>' + btn('Use this', 'data-use="' + esc(text) + '" data-co="' + esc(co(x.company_id)) + '"', true) : '')); }).join('') + '</details>' : '') +
        form('share', f('Client', input('client', 'text', '', 'maxlength="160"')) + f('What they will see', area('body', '', 1500), 'px-wide') + submit('Share with them'))) +
      card('Already shared', String(notes.length), notes.length ? notes.map(n => item('<b>' + esc(n.client) + '</b><br><span dir="auto">' + esc(n.body) + '</span><br>' + btn('Take back', 'data-nd="' + n.id + '"', true))).join('') : empty('Nothing shared yet.'));
    wirePick(c);
    onClick(c.host, 'use', (text, b) => { const fm = c.host.querySelector('[data-form=share]'); fm.elements.client.value = b.dataset.co; fm.elements.body.value = text; fm.elements.body.focus(); });
    onForm(c.host, 'share', fm => !val(fm, 'client') || val(fm, 'body').length < 3 ? say(fm, 'Add the client and the words to share.') : run(fm, db().from('rep_client_notes').insert({ user_id:w.p.user_id, client:val(fm, 'client'), body:val(fm, 'body') }), c.reload));
    onSure(c.host, 'nd', id => run(c.host, db().from('rep_client_notes').delete().eq('id', +id), c.reload));
  }

  function pageWith(name, sec, title, group, sub, tabs){
    V[name] = { title, sec, async open(el, ok){
      const cur = location.hash.split('/')[1], tab = tabs.find(t => t[0] === cur) || tabs[0];
      const box = PX.page(el, group, title, sub);
      const body = document.createElement('div');
      body.innerHTML = '<nav class="l3x-tabs">' + tabs.map(t => '<a href="#' + name + '/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
      box.replaceChildren(body);
      await tab[2]({ host:body.lastChild, ok, reload:() => V[name].open(el, ok) });
    }};
  }
  pageWith('teamroom', 'member', 'Team room', 'You', 'Your numbers, ideas, quizzes and details.',
    [['numbers', 'My numbers', numbersTab], ['ideas', 'Ideas', ideasTab], ['quiz', 'Quizzes', quizTab], ['details', 'My details', detailsTab]]);
  pageWith('teamoffice', 'owner', 'Team office', 'People', 'Trends, plans, ideas, quizzes and budgets.',
    [['trends', 'Trends', trendsTab], ['people', 'Preferences and contacts', peopleTab], ['warnings', 'Warnings and plans', warningsTab], ['ideas', 'Ideas', ideasOffice], ['quiz', 'Quizzes', quizOffice], ['budget', 'Equipment budget', budgetTab], ['feedback', 'Client feedback', feedbackTab]]);
})();
