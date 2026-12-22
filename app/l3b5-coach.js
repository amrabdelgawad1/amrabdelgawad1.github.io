// Lane 3 batch 5: coaching and updates.
//   #coachhub (Amr)     4-week coaching plans with before and after scores, session times, note templates, peer pairs,
//                       announcements for later and in Arabic too.
//   #mycoaching (rep)   own plan, booking, peer partner, course term of the day, spoken briefing on clock-in.
//   #sendmail           gets email templates with merge fields.
// Announcements with an Arabic version show it when the portal is in Arabic.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, errText, isoDay, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;
  const CAIRO = 'Africa/Cairo';
  const arabic = () => (window.AppLang && window.AppLang.lang === 'ar') || document.documentElement.lang === 'ar';

  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:CAIRO }).format(new Date());
  const day = d => new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  const stamp = at => new Intl.DateTimeFormat('en-US', { timeZone:CAIRO, weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }).format(new Date(at));

  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const area = (name, v, rows, max) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="' + max + '" dir="auto">' + esc(v || '') + '</textarea>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const msg = '<p class="p-empty px-wide" data-msg role="status"></p>';
  const form = (name, inner, id) => '<form class="px-form" data-form="' + name + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + ' novalidate>' + inner + msg + '</form>';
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
  const item = html => '<div class="l3c-item">' + html + '</div>';
  async function get(c, wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    if (!c.ok()) return null;
    const bad = res.find(r => r.error);
    if (bad) { c.host.innerHTML = failed(bad.error); return null; }
    return res.map(r => r.data || []);
  }
  const qMembers = () => db().from('members').select('user_id,name,role,active').eq('active', true).neq('role', 'owner').order('name');
  const needPeople = () => empty('No team members yet. Invite them in Invite and access.');
  const nameIn = ppl => id => (ppl.find(p => p.user_id === id) || {}).name || 'Former teammate';
  const bell = (who, title, link) => safe(db().rpc('notify', { p_user:who, p_kind:'system', p_title:title, p_body:null, p_link:link }));

  // ---------- plans and before/after ----------
  const SKILLS = ['Opener', 'Discovery', 'Price', 'Close'];
  const STARTER = {
    Opener:['Listen to two of your own openings and note where the seller interrupts', 'Practise the opening line aloud ten times before each shift', 'Use the new opening on every call and mark how many stay past 30 seconds', 'Send your best opening recording for review'],
    Discovery:['Write your questions for property, motivation, timeline and price', 'Ask two follow-up questions before moving on', 'Keep the seller talking more than you on five calls', 'Send your best discovery recording for review'],
    Price:['Learn how to ask for their number without offering one', 'Practise three answers to “what will you pay”', 'Let the seller name a number first on every call', 'Send a recording with a price talk for review'],
    Close:['Write the one next step you want from each call', 'Ask for a day and time, not “sometime”', 'Confirm the appointment back to the seller every time', 'Send your best close for review'] };
  const avg = l => l.length ? Math.round(l.reduce((a, x) => a + Number(x.total), 0) / l.length * 10) / 10 : null;
  function chart(scores, from){
    const start = zonedToUtc(from, '00:00', CAIRO);
    const before = scores.filter(s => new Date(s.at) < start).slice(0, 10), after = scores.filter(s => new Date(s.at) >= start);
    const bar = (label, list) => { const a = avg(list); return '<div class="l3c-row"><span>' + esc(label) + '</span><b>' + (a == null ? '–' : a + ' / 50') + '</b></div><div class="l3c-bar" role="img" aria-label="' + esc(a == null ? '–' : a + ' / 50') + '"><i style="width:' + (a || 0) * 2 + '%"></i></div>'; };
    return bar('Before the plan', before) + bar('Since the plan started', after) + '<small><span>Scored calls:</span> ' + before.length + ' + ' + after.length + '</small>';
  }
  const planHtml = (p, steps, scores, name, owner) => {
    const mine = steps.filter(s => s.plan_id === p.id).sort((a, b) => a.week - b.week || a.id - b.id);
    return item('<div class="l3c-row"><b dir="auto">' + esc(p.title) + (name ? ' · ' + esc(name) : '') + '</b><span>' + pill(p.skill, 'plain') + ' ' + mine.filter(s => s.done_at).length + ' / ' + mine.length + '</span></div><small><span>Started</span> ' + esc(day(p.started_on)) + '</small>' +
      [1, 2, 3, 4].map(w => { const l = mine.filter(s => s.week === w); return l.length ? '<p><b><span>Week</span> ' + w + '</b></p>' + l.map(s => '<label class="px-check"><input type="checkbox" data-step="' + s.id + '"' + (s.done_at ? ' checked' : '') + '> <span dir="auto">' + esc(s.body) + '</span></label>').join('') : ''; }).join('') +
      chart(scores, p.started_on) + (owner ? btn('Delete plan', 'data-delplan="' + p.id + '"', true) : ''));
  };
  async function plansTab(c){
    const d = await get(c, [db().from('coach_plans').select('*').order('created_at', { ascending:false }).limit(40), db().from('coach_plan_steps').select('*').limit(2000), qMembers()]); if (!d) return;
    const [plans, steps, ppl] = d;
    const ids = [...new Set(plans.map(p => p.user_id))];
    const sc = await get(c, ids.map(u => db().rpc('coach_scores', { p_user:u }))); if (!sc) return;
    c.host.innerHTML = card('New 4-week plan', '', ppl.length ? form('plan', f('Person', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') +
        f('Skill', '<select name="skill">' + SKILLS.map(s => opt(s, s)).join('') + '</select>') + f('Name', input('title', 'text', '', 'maxlength="120"'), 'px-wide') +
        [1, 2, 3, 4].map(w => f('Week ' + w, area('w' + w, STARTER.Opener[w - 1], 2, 300), 'px-wide')).join('') + submit('Start the plan')) : needPeople()) +
      card('Plans', String(plans.length), plans.length ? plans.map(p => planHtml(p, steps, sc[ids.indexOf(p.user_id)], nameIn(ppl)(p.user_id), true)).join('') : empty('No coaching plans yet.'));
    const fm = c.host.querySelector('form');
    if (fm) fm.elements.skill.addEventListener('change', () => [1, 2, 3, 4].forEach(w => { fm.elements['w' + w].value = STARTER[fm.elements.skill.value][w - 1]; }));
    onForm(c.host, 'plan', async f2 => {
      const title = val(f2, 'title'), lines = [1, 2, 3, 4].map(w => ({ week:w, body:val(f2, 'w' + w) })).filter(x => x.body.length >= 2);
      if (title.length < 2 || !lines.length) return say(f2, 'Give the plan a name and at least one step.');
      const p = await safe(db().from('coach_plans').insert({ user_id:val(f2, 'who'), skill:val(f2, 'skill'), title, started_on:today() }).select('id').single());
      if (p.error) return say(f2, errText(p, 'Couldn’t save. Try again.'));
      if (await run(f2, db().from('coach_plan_steps').insert(lines.map(l => Object.assign({ plan_id:p.data.id }, l))), c.reload)) bell(val(f2, 'who'), 'You have a new coaching plan', '/app/#mycoaching');
    });
    onClick(c.host, 'step', (id, b) => safe(db().from('coach_plan_steps').update({ done_at:b.checked ? new Date().toISOString() : null }).eq('id', +id)));
    onSure(c.host, 'delplan', id => run(c.host, db().from('coach_plans').delete().eq('id', +id), c.reload));
  }

  // ---------- sessions ----------
  async function sessionsTab(c){
    const d = await get(c, [db().from('coach_slots').select('*').gte('starts_at', new Date(Date.now() - 864e5).toISOString()).order('starts_at').limit(100), qMembers()]); if (!d) return;
    const [slots, ppl] = d;
    c.host.innerHTML = card('Add free times', 'Cairo time', form('slot', f('Date', input('d', 'date', '', 'min="' + today() + '"')) + f('Start', input('t', 'time', '18:00')) + f('Minutes', input('m', 'number', 30, 'min="10" max="180"')) +
        f('How many in a row', input('n', 'number', 1, 'min="1" max="8"')) + submit('Add'))) +
      card('Sessions', String(slots.length), slots.length ? slots.map(s => item('<div class="l3c-row"><span><b>' + esc(stamp(s.starts_at)) + '</b> · ' + s.minutes + ' min<br><small>' + (s.booked_by ? esc(nameIn(ppl)(s.booked_by)) + (s.topic ? ' · ' + esc(s.topic) : '') : '<span>Free</span>') + '</small></span>' + btn('Delete', 'data-del="' + s.id + '"', true) + '</div>')).join('') : empty('No times added yet.'));
    onForm(c.host, 'slot', fm => {
      const m = +val(fm, 'm') || 30, n = Math.min(8, Math.max(1, +val(fm, 'n') || 1));
      if (!val(fm, 'd') || !val(fm, 't') || m < 10 || m > 180) return say(fm, 'Pick a date, a start and a length.');
      const first = zonedToUtc(val(fm, 'd'), val(fm, 't'), CAIRO);
      if (first < new Date()) return say(fm, 'That time has passed.');
      return run(fm, db().from('coach_slots').upsert(Array.from({ length:n }, (_, i) => ({ starts_at:new Date(+first + i * m * 6e4).toISOString(), minutes:m })), { onConflict:'starts_at', ignoreDuplicates:true }), c.reload);
    });
    onSure(c.host, 'del', (id, b) => { const s = slots.find(x => x.id === +id); run(c.host, db().from('coach_slots').delete().eq('id', +id), () => { if (s.booked_by) bell(s.booked_by, 'A coaching session was cancelled', '/app/#mycoaching'); c.reload(); }); });
  }

  // ---------- note templates ----------
  async function notesTab(c){
    const d = await get(c, [db().from('coach_templates').select('*').order('skill').order('id'), qMembers()]); if (!d) return;
    const [tpl, ppl] = d;
    c.host.innerHTML = card('Notes by skill', String(tpl.length), tpl.length ? tpl.map(t => item(form('send', '<b class="px-wide">' + esc(t.skill) + '</b>' + f('Note', area('body', t.body, 5, 2000), 'px-wide') +
        f('For', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') + submit('Post to them') + btn('Save template', 'data-save="' + t.id + '"', true) + btn('Delete', 'data-del="' + t.id + '"', true), t.id))).join('') : empty('No templates yet.')) +
      card('New template', '', form('tpl', f('Skill', input('skill', 'text', '', 'maxlength="40"')) + f('Note', area('body', '', 4, 2000), 'px-wide') + submit('Add')));
    onForm(c.host, 'tpl', fm => { if (!val(fm, 'skill') || val(fm, 'body').length < 2) return say(fm, 'Name the skill and write the note.');
      return run(fm, db().from('coach_templates').insert({ skill:val(fm, 'skill'), body:val(fm, 'body') }), c.reload); });
    onForm(c.host, 'send', (fm, id) => { const t = tpl.find(x => x.id === +id); if (!val(fm, 'who') || !val(fm, 'body')) return say(fm, 'Pick a person and write the note.');
      return run(fm, db().rpc('coaching_post', { p_body:val(fm, 'body'), p_kind:'improve', p_user:val(fm, 'who'), p_title:t.skill, p_pinned:false }), () => say(fm, 'Posted to their Coaching page.')); });
    onClick(c.host, 'save', (id, b) => { const fm = b.closest('form'); run(fm, db().from('coach_templates').update({ body:val(fm, 'body') }).eq('id', +id)); });
    onSure(c.host, 'del', (id, b) => run(b.closest('form'), db().from('coach_templates').delete().eq('id', +id), c.reload));
  }

  // ---------- peer pairs (both sides) ----------
  async function pairsTab(c){
    const d = await get(c, [db().from('coach_pairs').select('*').order('created_at', { ascending:false }).limit(60), db().from('coach_pair_notes').select('*').order('created_at').limit(500), c.owner ? qMembers() : Promise.resolve({ data:[] })]); if (!d) return;
    const [all, notes, ppl] = d;
    const pairs = c.owner ? all : all.filter(p => p.a === me() || p.b === me());
    const who = (p, u) => u === p.a ? p.a_name : u === p.b ? p.b_name : 'Amr';
    const one = p => item('<div class="l3c-row"><b>' + esc(p.a_name) + ' + ' + esc(p.b_name) + '</b>' + (p.ended_on ? pill('Ended', 'plain') : pill('Active', 'ok')) + '</div><p dir="auto">' + esc(p.focus) + '</p>' +
      notes.filter(n => n.pair_id === p.id).map(n => '<p class="px-pre" dir="auto"><b>' + esc(who(p, n.author)) + '</b> ' + esc(n.body) + '<br><small>' + esc(stamp(n.created_at)) + '</small></p>').join('') +
      (p.ended_on ? '' : form('note', f('Add a note', area('body', '', 2, 1000), 'px-wide') + submit('Add') + (c.owner ? btn('End pairing', 'data-end="' + p.id + '"', true) : ''), p.id)));
    c.host.innerHTML = (c.owner ? card('New pair', '', ppl.length > 1 ? form('pair', f('First', '<select name="a">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') + f('Second', '<select name="b">' + ppl.map((p, i) => opt(p.user_id, p.name, i === 1)).join('') + '</select>') +
        f('What they work on together', input('focus', 'text', '', 'maxlength="200"'), 'px-wide') + submit('Pair them')) : empty('You need two team members to make a pair.')) : '') +
      card(c.owner ? 'Peer pairs' : 'My coaching partner', String(pairs.length), pairs.length ? pairs.map(one).join('') : empty('No pairing yet.'));
    onForm(c.host, 'pair', async fm => { const a = val(fm, 'a'), b = val(fm, 'b'), focus = val(fm, 'focus');
      if (a === b || focus.length < 2) return say(fm, 'Pick two different people and say what they work on.');
      if (await run(fm, db().from('coach_pairs').insert({ a, b, a_name:nameIn(ppl)(a), b_name:nameIn(ppl)(b), focus }), c.reload)) [a, b].forEach(u => bell(u, 'You have a coaching partner', '/app/#mycoaching/partner')); });
    onForm(c.host, 'note', (fm, id) => { if (val(fm, 'body').length < 2) return say(fm, 'Write the note first.'); return run(fm, db().from('coach_pair_notes').insert({ pair_id:+id, author:me(), body:val(fm, 'body') }), c.reload); });
    onSure(c.host, 'end', (id, b) => run(b.closest('form'), db().from('coach_pairs').update({ ended_on:today() }).eq('id', +id), c.reload));
  }

  // ---------- announcements later and in Arabic ----------
  async function announceTab(c){
    const d = await get(c, [db().from('announcement_later').select('*').is('posted_at', null).order('send_at').limit(50), qMembers()]); if (!d) return;
    const [later, ppl] = d;
    c.host.innerHTML = card('New announcement', 'English and Arabic', form('ann', f('For', '<select name="who">' + opt('', 'The whole team') + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') +
        f('Title', input('title', 'text', '', 'maxlength="120"'), 'px-wide') + f('Message (optional)', area('body', '', 3, 2000), 'px-wide') +
        f('Title in Arabic (optional)', input('title_ar', 'text', '', 'maxlength="120" dir="rtl"'), 'px-wide') + f('Message in Arabic (optional)', '<textarea name="body_ar" rows="3" maxlength="2000" dir="rtl"></textarea>', 'px-wide') +
        f('Date to post (empty means now)', input('d', 'date', '', 'min="' + today() + '"')) + f('Time (Cairo)', input('t', 'time', '09:00')) + f('Show until (optional)', input('until', 'date', '', 'min="' + today() + '"')) +
        '<label class="px-check"><input type="checkbox" name="pin"> Pin it to the top</label>' + submit('Post or schedule'))) +
      card('Waiting to post', String(later.length), later.length ? later.map(a => item('<div class="l3c-row"><span><b dir="auto">' + esc(a.title) + '</b><br><small>' + esc(stamp(a.send_at)) + ' · ' + esc(a.user_id ? nameIn(ppl)(a.user_id) : 'The whole team') + '</small></span>' + btn('Delete', 'data-del="' + a.id + '"', true) + '</div>')).join('') : empty('Nothing is scheduled.')) +
      '<p class="p-hint">Scheduled posts go out within 10 minutes of their time. People using the portal in Arabic see the Arabic text.</p>';
    onForm(c.host, 'ann', async fm => {
      const v = n => val(fm, n) || null, title = val(fm, 'title'), who = v('who'), pin = fm.elements.pin.checked;
      if (!title) return say(fm, 'Give it a title.');
      if (val(fm, 'body_ar') && !val(fm, 'title_ar')) return say(fm, 'Add the Arabic title too.');
      if (val(fm, 'd')) {
        const at = zonedToUtc(val(fm, 'd'), val(fm, 't') || '09:00', CAIRO);
        if (at < new Date()) return say(fm, 'That time has passed.');
        return run(fm, db().from('announcement_later').insert({ send_at:at.toISOString(), title, body:v('body'), title_ar:v('title_ar'), body_ar:v('body_ar'), user_id:who, pinned:pin, expires_on:v('until') }), c.reload);
      }
      say(fm, 'Posting…');
      const x = await safe(db().rpc('announcement_post', { p_title:title, p_body:v('body'), p_user:who, p_kind:'news', p_amount:null, p_currency:'USD', p_pinned:pin, p_expires:v('until') }));
      if (x.error) return say(fm, errText(x, 'Couldn’t post it. Try again.'));
      if (val(fm, 'title_ar')) {
        const a = await safe(db().from('announcement_ar').insert({ announcement_id:x.data, title:val(fm, 'title_ar'), body:v('body_ar') }));
        if (a.error) return say(fm, 'Posted in English. The Arabic text could not be saved.');
      }
      fm.reset(); say(fm, 'Posted.');
    });
    onSure(c.host, 'del', id => run(c.host, db().from('announcement_later').delete().eq('id', +id), c.reload));
  }

  // ---------- rep: plan, booking, term of the day, voice ----------
  async function myPlanTab(c){
    const d = await get(c, [db().from('coach_plans').select('*').eq('user_id', me()).order('created_at', { ascending:false }).limit(10), db().from('coach_plan_steps').select('*').limit(500), db().rpc('coach_scores', { p_user:null })]); if (!d) return;
    const [plans, steps, scores] = d;
    c.host.innerHTML = card('My coaching plan', '', plans.length ? plans.map(p => planHtml(p, steps, scores, '', false)).join('') : empty('No plan yet. Amr will set one up when there is something to work on.'));
    onClick(c.host, 'step', async (id, b) => { const r = await safe(db().rpc('coach_step_done', { p_step:+id, p_done:b.checked })); if (r.error) b.checked = !b.checked; });
  }
  async function bookTab(c){
    const d = await get(c, [db().from('coach_slots').select('*').gte('starts_at', new Date().toISOString()).order('starts_at').limit(60)]); if (!d) return;
    const mine = d[0].filter(s => s.booked_by === me()), free = d[0].filter(s => !s.booked_by);
    c.host.innerHTML = card('My sessions', '', mine.length ? mine.map(s => item('<div class="l3c-row"><span><b>' + esc(stamp(s.starts_at)) + '</b> · ' + s.minutes + ' min' + (s.topic ? '<br><small dir="auto">' + esc(s.topic) + '</small>' : '') + '</span>' + btn('Cancel', 'data-cancel="' + s.id + '"', true) + '</div>')).join('') : empty('Nothing booked.')) +
      card('Free times', 'Cairo time', free.length ? form('book', f('Time', '<select name="slot">' + free.map(s => opt(s.id, stamp(s.starts_at) + ' · ' + s.minutes + ' min')).join('') + '</select>') + f('What do you want help with? (optional)', input('topic', 'text', '', 'maxlength="200"'), 'px-wide') + submit('Book it')) : empty('No free times right now.'));
    onForm(c.host, 'book', fm => run(fm, db().rpc('coach_book', { p_slot:+val(fm, 'slot'), p_topic:val(fm, 'topic') || null }), c.reload));
    onSure(c.host, 'cancel', id => run(c.host, db().rpc('coach_cancel', { p_slot:+id }), c.reload));
  }
  // A term from the course, a different one each day (only people with course access can read the glossary)
  async function termTab(c){
    const d = await get(c, [db().from('learn_glossary').select('key,course,term,def,term_ar,def_ar').order('course').order('key').limit(1000)]); if (!d) return;
    const list = d[0], n = list.length ? Math.floor(Date.parse(today() + 'T12:00:00Z') / 864e5) % list.length : 0, t = list[n], ar = arabic();
    c.host.innerHTML = card('Tip of the day', 'From the course', t ? '<h3 dir="auto">' + esc(ar && t.term_ar || t.term) + '</h3><p dir="auto">' + esc(ar && t.def_ar || t.def) + '</p><p class="p-hint">Try to use it on one call today.</p>' : empty('The course glossary is open to people with course access.'));
  }

  const VOICE = 'l3b5-voice';
  const voiceOn = () => { try { return localStorage.getItem(VOICE) === '1'; } catch (e) { return false; } };
  // Only the person's own things: today's shift, unread announcements, tasks due and the latest coaching note.
  async function briefingText(){
    const t = today(), ar = arabic();
    const [s, a, k, p] = await Promise.all([safe(db().rpc('portal_schedule', { p_from:t, p_to:t })), safe(db().rpc('portal_announcements', { p_limit:10 })),
      safe(db().from('portal_tasks').select('id').eq('assigned_to', me()).is('done_at', null).lte('due_on', t)), safe(db().rpc('portal_coaching', { p_limit:1 }))]);
    const shift = (s.data || []).find(x => x.user_id === me()), unread = (a.data || []).filter(x => !x.is_read), tasks = (k.data || []).length, tip = (p.data || [])[0];
    const time = at => new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-US', { timeZone:CAIRO, hour:'numeric', minute:'2-digit' }).format(new Date(at));
    return [ar ? 'ملخص بداية الوردية.' : 'Your shift briefing.',
      shift ? (ar ? 'ورديتك اليوم من ' + time(shift.starts_at) + ' إلى ' + time(shift.ends_at) + '.' : 'Today you are on from ' + time(shift.starts_at) + ' to ' + time(shift.ends_at) + '.') : '',
      tasks ? (ar ? 'المهام المستحقة: ' + tasks + '.' : 'Tasks due: ' + tasks + '.') : (ar ? 'لا توجد مهام مستحقة.' : 'No tasks are due.'),
      unread.length ? (ar ? 'إعلانات جديدة: ' : 'New announcements: ') + unread.slice(0, 3).map(x => x.title).join('. ') + '.' : '',
      tip ? (ar ? 'ملاحظة التدريب: ' : 'Coaching note: ') + String(tip.body).slice(0, 300) : ''].filter(Boolean).join(' ');
  }
  function speak(text){
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = /[؀-ۿ]/.test(text.slice(0, 20)) ? 'ar-EG' : 'en-US';
    speechSynthesis.speak(u);
  }
  // A silent line spoken inside the tap lets phones play the real one after the data arrives.
  const unlock = () => { if (window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance('')); };
  async function voiceTab(c){
    c.host.innerHTML = card('Spoken briefing', voiceOn() ? pill('On', 'ok') : pill('Off', 'plain'), '<p>Hear your shift, tasks, new announcements and latest coaching note when you press Run to start a shift. The setting is kept on this device.</p>' +
      btn(voiceOn() ? 'Switch off' : 'Switch on', 'data-flip') + ' ' + btn('Play it now', 'data-play', true) + ' ' + btn('Stop', 'data-stop', true) + '<p class="p-hint" data-said></p>');
    onClick(c.host, 'flip', () => { try { localStorage.setItem(VOICE, voiceOn() ? '0' : '1'); } catch (e) {} c.reload(); });
    onClick(c.host, 'play', async () => { unlock(); const text = await briefingText(); c.host.querySelector('[data-said]').textContent = text; speak(text); });
    onClick(c.host, 'stop', () => { if (window.speechSynthesis) speechSynthesis.cancel(); });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.ctl[data-m="run"]'); if (!b || !voiceOn() || !T() || T().role !== 'member') return;
    const s = document.getElementById('tStatus');
    if (s && s.classList.contains('s-off') && !b.disabled) { unlock(); briefingText().then(speak, () => {}); }
  }, true);

  // ---------- pages ----------
  function pageFor(hash, title, sec, tabs, owner, sub){
    V[hash] = { title, sec, async open(el, ok){
      const cur = location.hash.split('/')[1], tab = tabs.find(t => t[0] === cur) || tabs[0];
      const box = PX.page(el, 'Learning', title, sub);
      const body = document.createElement('div');
      body.innerHTML = '<nav class="l3c-tabs">' + tabs.map(t => '<a href="#' + hash + '/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
      box.replaceChildren(body);
      await tab[2]({ host:body.lastChild, ok, owner, reload:() => V[hash].open(el, ok) });
    }};
  }
  pageFor('coachhub', 'Coaching plans', 'owner', [['plans', 'Plans', plansTab], ['sessions', 'Sessions', sessionsTab], ['notes', 'Note templates', notesTab], ['pairs', 'Peer pairs', pairsTab], ['announce', 'Schedule and Arabic', announceTab]], true,
    'Plans, sessions, notes and pairs, and announcements for later.');
  pageFor('mycoaching', 'My coaching', 'member', [['plan', 'My plan', myPlanTab], ['book', 'Book a session', bookTab], ['partner', 'Partner', pairsTab], ['tip', 'Tip of the day', termTab], ['voice', 'Spoken briefing', voiceTab]], false,
    'Your plan, your sessions and a tip a day.');

  // ---------- email templates and merge fields on Send an email ----------
  const send = V.sendmail;
  if (send) {
    const orig = send.open;
    send.open = async function(el, ok){
      await orig.call(this, el, ok);
      if (!ok() || el.querySelector('[data-l3c="mail"]')) return;
      const main = el.querySelector('#r6Mail'); if (!main) return;
      const r = await safe(db().from('team_mail_templates').select('*').order('name'));
      if (r.error || !ok() || el.querySelector('[data-l3c="mail"]')) return;
      const tpl = r.data || [];
      const host = document.createElement('div'); host.dataset.l3c = 'mail';
      host.innerHTML = card('Templates and merge fields', '', form('mail', f('Saved template', '<select name="pick">' + opt('', 'Pick one') + tpl.map(t => opt(t.id, t.name)).join('') + '</select>') +
        '<p class="p-hint px-wide">Write <code dir="ltr">{first_name}</code>, <code dir="ltr">{name}</code>, <code dir="ltr">{client}</code> or <code dir="ltr">{today}</code> in the subject or message above, then send with the button below. No greeting is added, so start with your own.</p>' +
        f('Template name', input('name', 'text', '', 'maxlength="80"')) + btn('Save the email above as a template', 'data-save', true) + btn('Delete template', 'data-del', true) +
        '<p class="px-pre px-wide" data-preview></p>' + submit('Send with merge fields')));
      main.closest('section').parentNode.insertBefore(host, main.closest('section').nextSibling);
      const fm = host.querySelector('form'), subj = () => el.querySelector('#r6Subj'), text = () => el.querySelector('#r6Body'), to = () => el.querySelector('#r6To').value;
      const preview = () => { const s = el.querySelector('#r6Who'), name = to() === 'person' && s.selectedOptions[0] ? s.selectedOptions[0].textContent : 'Sample Person';
        const fill = v => v.replace(/\{first_name\}/g, name.split(' ')[0]).replace(/\{name\}/g, name).replace(/\{client\}/g, '[client]').replace(/\{today\}/g, day(today()));
        host.querySelector('[data-preview]').textContent = text().value ? fill(subj().value) + '\n\n' + fill(text().value) : ''; };
      main.addEventListener('input', preview); main.addEventListener('change', preview);
      fm.elements.pick.addEventListener('change', () => { const t = tpl.find(x => x.id === +fm.elements.pick.value); if (!t) return; subj().value = t.subject; text().value = t.body; fm.elements.name.value = t.name; preview(); });
      onClick(host, 'save', () => { const name = val(fm, 'name'), subject = subj().value.trim(), body = text().value.trim();
        if (!name || !subject || !body) return say(fm, 'Give a template name, a subject and a message.');
        run(fm, db().from('team_mail_templates').upsert({ name, subject, body }, { onConflict:'name' }), () => say(fm, 'Template saved.')); });
      onSure(host, 'del', (_, b) => { const id = +fm.elements.pick.value; b.disabled = false; if (!id) return say(fm, 'Pick a saved template first.');
        run(fm, db().from('team_mail_templates').delete().eq('id', id), () => send.open(el, ok)); });
      let armed = false;
      fm.addEventListener('submit', async e => {
        e.preventDefault();
        const b = fm.querySelector('[type=submit]'), subject = subj().value.trim(), body = text().value.trim(), aud = to();
        if (!subject || !body) return say(fm, 'Write a subject and a message first.');
        if (!armed) { armed = true; b.textContent = 'Sure? Send now'; return; }
        b.disabled = true; say(fm, 'Sending…');
        const sel = el.querySelector(aud === 'person' ? '#r6Who' : '#r6To');
        const x = await safe(db().rpc('team_merge_send', { p_subject:subject, p_body:body, p_audience:aud, p_user:aud === 'person' ? sel.value : null, p_label:sel.selectedOptions[0].textContent }));
        armed = false; b.disabled = false; b.textContent = 'Send with merge fields';
        say(fm, x.error ? errText(x, 'Couldn’t send it. Try again.') : 'Sent.');
      });
    };
  }

  // ---------- Arabic text on announcements that have it ----------
  let arRows = null, arAt = 0, busy = false;
  async function toArabic(){
    if (busy || !arabic() || !T() || !T().user) return;
    const todo = [...document.querySelectorAll('[data-ann]:not([data-ar])')]; if (!todo.length) return;
    busy = true;
    if (!arRows || Date.now() - arAt > 6e4) { const r = await safe(db().from('announcement_ar').select('*').order('announcement_id', { ascending:false }).limit(300)); arRows = r.data || []; arAt = Date.now(); }
    todo.forEach(n => {
      n.dataset.ar = '1';
      const x = arRows.find(a => a.announcement_id === +n.dataset.ann); if (!x) return;
      const h = n.querySelector('h3'), p = n.querySelector('.px-pre');
      // The title is the first text in the heading; a pay amount after it stays
      if (h && h.firstChild) { h.firstChild.textContent = x.title + ' '; h.dir = 'rtl'; h.setAttribute('translate', 'no'); }
      if (p && x.body) { p.textContent = x.body; p.dir = 'rtl'; p.setAttribute('translate', 'no'); }
    });
    busy = false;
  }
  let wait = 0;
  new MutationObserver(() => { if (!wait) wait = setTimeout(() => { wait = 0; toArabic(); }, 300); }).observe(document.body, { childList:true, subtree:true });
})();
