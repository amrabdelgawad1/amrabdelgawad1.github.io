// Lane 3 batch 3: shift planning and pay dates.
//   #shiftplanner (Amr)  templates by client, auto schedule draft, coverage gaps, weekly cost forecast, overtime rules,
//                        holidays per country, timesheet PDF per client, clock-in photos.
//   #paycal (everyone)   every pay day of the year; a rep also sees their payout method and coming holidays.
//   #payroll             gets a payout method card. My hours gets an optional check-in photo when Amr switches it on.
// Nothing here moves money or sends a message outside the portal.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, pill, f, opt, table, errText, isoDay, zonedToUtc, usd } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;
  const CAIRO = 'Africa/Cairo';
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const cairoDay = at => new Intl.DateTimeFormat('en-CA', { timeZone:CAIRO }).format(new Date(at || Date.now()));
  const noon = d => new Date(String(d).slice(0, 10) + 'T12:00:00');
  const addDays = (d, n) => { const x = noon(d); x.setDate(x.getDate() + n); return isoDay(x); };
  const mondayOf = d => addDays(d, -((noon(d).getDay() + 6) % 7));
  const day = (d, o) => noon(d).toLocaleDateString('en-US', o || { weekday:'short', month:'short', day:'numeric' });
  const clock = at => new Intl.DateTimeFormat('en-US', { timeZone:CAIRO, hour:'numeric', minute:'2-digit' }).format(new Date(at));
  const wallClock = t => new Date('2000-01-01T' + String(t).slice(0, 5) + ':00').toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' });
  const h1 = n => Math.round(n * 10) / 10;
  const hours = s => (new Date(s.ends_at) - new Date(s.starts_at)) / 36e5;
  // A day and two wall times in Cairo, as real moments; an end at or before the start is the next morning.
  const span = (d, from, to) => { const a = zonedToUtc(d, String(from).slice(0, 5), CAIRO); let b = zonedToUtc(d, String(to).slice(0, 5), CAIRO); if (b <= a) b = zonedToUtc(addDays(d, 1), String(to).slice(0, 5), CAIRO); return { a, b }; };

  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const msg = '<p class="p-empty" data-msg role="status"></p>';
  const val = (form, n) => String((form.elements[n] || {}).value || '').trim();
  const say = (at, t) => { const m = at && at.querySelector('[data-msg]'); if (m) m.textContent = t; };
  async function run(at, work, done){
    say(at, 'Saving…');
    const r = await safe(work);
    if (r.error) { say(at, errText(r, 'Couldn’t save. Try again.')); return false; }
    if (done) done(); else say(at, 'Saved.');
    return true;
  }
  const onForm = (host, name, fn) => host.querySelectorAll('form[data-form="' + name + '"]').forEach(form => form.addEventListener('submit', e => { e.preventDefault(); fn(form, form.dataset.id); }));
  const onClick = (host, name, fn) => host.querySelectorAll('[data-' + name + ']').forEach(b => b.addEventListener('click', () => fn(b.getAttribute('data-' + name), b)));
  const onDelete = (host, name, fn) => onClick(host, name, (id, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; } fn(id, b); });
  const item = html => '<div class="l3s-item">' + html + '</div>';
  async function load(wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    const bad = res.find(r => r.error);
    return { err:bad && bad.error, data:res.map(r => r.data || []) };
  }
  const qMembers = () => db().from('members').select('user_id,name,company_id,role,active').eq('active', true).order('name');
  const qCompanies = () => db().from('companies').select('id,name,bill_rate').order('name');
  const qShifts = (from, to) => db().from('schedule_shifts').select('id,user_id,company_id,starts_at,ends_at').gte('starts_at', zonedToUtc(from, '00:00', CAIRO).toISOString()).lt('starts_at', zonedToUtc(to, '00:00', CAIRO).toISOString()).order('starts_at').limit(2000);
  const qRules = () => db().from('shift_rules').select('*').eq('id', 1);
  const rulesOf = rows => Object.assign({ day_hours:8, week_hours:40, selfie_on:false }, rows[0] || {});
  const needPeople = () => empty('No team members yet. Invite them in Invite and access.');

  // The week picker shared by coverage and the auto draft (next week to begin with).
  let week = null;
  const weekNow = () => week || (week = addDays(mondayOf(cairoDay()), 7));
  const weekPick = () => card('Week', '', f('Any day in the week', '<input type="date" id="l3sWeek" value="' + weekNow() + '">'));
  const wireWeek = c => c.host.querySelector('#l3sWeek').addEventListener('change', e => { if (e.target.value) { week = mondayOf(e.target.value); c.reload(); } });

  // ---------- 1. Templates ----------
  async function templatesTab(c){
    const { err, data:[tpl, cos, ppl] } = await load([db().from('shift_templates').select('*').order('company_id'), qCompanies(), qMembers()]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const co = id => (cos.find(x => x.id === id) || {}).name || '';
    c.host.innerHTML = card('Shift templates', '', tpl.length ? tpl.map(t => item('<div class="l3s-head"><span><b>' + esc(t.name) + '</b> · ' + esc(co(t.company_id)) + '<br><small>' + t.days.slice().sort().map(d => '<span>' + DAYS[d] + '</span>').join(', ') + ' · ' + esc(wallClock(t.from_time) + ' - ' + wallClock(t.to_time)) + ' · <span>Reps needed:</span> ' + t.reps + '</small></span></div>' +
        '<form class="px-form" data-form="apply" data-id="' + t.id + '" novalidate>' + f('Put this rep on it', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name, p.company_id === t.company_id)).join('') + '</select>') + f('Week of', input('wk', 'date', weekNow())) + submit('Add the week') + btn('Delete template', 'data-del="' + t.id + '"', true) + msg + '</form>')).join('') : empty('No templates yet.')) +
      card('New template', 'Times are Cairo time', cos.length ? '<form class="px-form" data-form="new" novalidate>' + f('Client', '<select name="co">' + cos.map(x => opt(x.id, x.name)).join('') + '</select>') + f('Name', input('name', 'text', '', 'maxlength="80"')) +
        f('Start', input('from', 'time', '16:00')) + f('End', input('to', 'time', '20:00')) + f('Reps needed', input('reps', 'number', 1, 'min="1" max="20"')) +
        '<fieldset class="sc-f px-wide l3s-days"><legend>Days</legend>' + DAYS.map((d, i) => '<label><input type="checkbox" name="d" value="' + i + '"' + (i < 5 ? ' checked' : '') + '> <span>' + d + '</span></label>').join('') + '</fieldset>' + submit('Save template') + msg + '</form>' : empty('Add a client first.'));
    onForm(c.host, 'new', fm => { const days = [...fm.querySelectorAll('[name=d]:checked')].map(x => +x.value);
      if (!val(fm, 'name') || !days.length || !val(fm, 'from') || !val(fm, 'to')) return say(fm, 'Give it a name, days and times.');
      run(fm, db().from('shift_templates').insert({ company_id:+val(fm, 'co'), name:val(fm, 'name'), days, from_time:val(fm, 'from'), to_time:val(fm, 'to'), reps:Math.min(20, Math.max(1, +val(fm, 'reps') || 1)) }), c.reload); });
    onForm(c.host, 'apply', async (fm, id) => {
      const t = tpl.find(x => x.id === +id), who = val(fm, 'who');
      if (!who || !val(fm, 'wk')) return say(fm, 'Pick a rep and a week.');
      const mon = mondayOf(val(fm, 'wk')), ex = await safe(qShifts(mon, addDays(mon, 8)));
      if (ex.error) return say(fm, errText(ex, 'Couldn’t load the schedule.'));
      const rows = t.days.map(d => span(addDays(mon, d), t.from_time, t.to_time)).filter(x => x.a > new Date() && !(ex.data || []).some(s => s.user_id === who && new Date(s.starts_at) < x.b && new Date(s.ends_at) > x.a))
        .map(x => ({ user_id:who, company_id:t.company_id, starts_at:x.a.toISOString(), ends_at:x.b.toISOString(), note:t.name }));
      if (!rows.length) return say(fm, 'Nothing to add: those times have passed or are already taken.');
      if (await run(fm, db().from('schedule_shifts').insert(rows), () => say(fm, 'Added to the schedule.'))) bell(who, rows);
    });
    onDelete(c.host, 'del', (id, b) => run(b.closest('form'), db().from('shift_templates').delete().eq('id', +id), c.reload));
  }
  const bell = (who, rows) => safe(db().rpc('notify', { p_user:who, p_kind:'schedule', p_title:'New shifts on your schedule', p_body:'Added from ' + day(cairoDay(rows[0].starts_at)) + '.', p_link:'/app/#schedule' }));

  // ---------- needs for one week, shared by the draft and the gaps view ----------
  function slotsFor(mon, tpl){
    const out = [];
    tpl.forEach(t => t.days.forEach(d => { const date = addDays(mon, d), x = span(date, t.from_time, t.to_time); out.push({ t, date, a:x.a, b:x.b }); }));
    return out.sort((x, y) => x.a - y.a);
  }
  const covers = (s, slot) => s.company_id === slot.t.company_id && new Date(s.starts_at) <= new Date(+slot.a + 3e5) && new Date(s.ends_at) >= new Date(slot.b - 3e5);
  async function weekData(mon){
    const d = await load([db().from('shift_templates').select('*'), qShifts(mon, addDays(mon, 7)), qMembers(), qCompanies(),
      db().from('client_details').select('company_id,hours_week,status'), db().from('shift_availability').select('user_id,weekday,from_time,to_time'),
      db().from('time_off').select('user_id,starts_on,ends_on').eq('status', 'approved').gte('ends_on', mon),
      db().from('team_holidays').select('country,day,name').gte('day', mon).lt('day', addDays(mon, 7)), db().from('rep_people').select('user_id,country'), qRules()]);
    const [tpl, shifts, ppl, cos, det, avail, off, hols, places, rules] = d.data;
    const holidayOf = (uid, date) => { const c = String((places.find(p => p.user_id === uid) || {}).country || '').toLowerCase(); return c ? hols.find(h => h.day === date && h.country.toLowerCase() === c) : null; };
    const isOff = (uid, date) => off.some(o => o.user_id === uid && date >= o.starts_on && date <= o.ends_on);
    return { err:d.err, tpl, shifts, ppl, cos, det, avail, hols, rules:rulesOf(rules), holidayOf, isOff };
  }

  // ---------- 2. Auto schedule draft ----------
  function draft(w, mon){
    const rows = [], unfilled = [], all = () => w.shifts.concat(rows);
    const weekH = u => all().filter(s => s.user_id === u).reduce((t, s) => t + hours(s), 0);
    const dayH = (u, date) => all().filter(s => s.user_id === u && cairoDay(s.starts_at) === date).reduce((t, s) => t + hours(s), 0);
    const busy = (u, a, b) => all().some(s => s.user_id === u && new Date(s.starts_at) < b && new Date(s.ends_at) > a);
    const windows = (u, date) => w.avail.filter(x => x.user_id === u && x.weekday === (noon(date).getDay() + 6) % 7).map(x => span(date, x.from_time, x.to_time));
    const fits = (p, date, a, b) => a > new Date() && !w.isOff(p.user_id, date) && !w.holidayOf(p.user_id, date) && !busy(p.user_id, a, b) &&
      dayH(p.user_id, date) + (b - a) / 36e5 <= Number(w.rules.day_hours) && weekH(p.user_id) + (b - a) / 36e5 <= Number(w.rules.week_hours);
    const teamOf = co => w.ppl.filter(p => p.company_id === co).sort((x, y) => weekH(x.user_id) - weekH(y.user_id));
    const push = (p, co, a, b) => rows.push({ user_id:p.user_id, company_id:co, starts_at:a.toISOString(), ends_at:b.toISOString(), note:'Draft' });
    // Clients with templates: fill each open place in each slot
    slotsFor(mon, w.tpl).forEach(slot => {
      let open = slot.t.reps - all().filter(s => covers(s, slot)).length;
      while (open > 0) {
        const p = teamOf(slot.t.company_id).find(p => windows(p.user_id, slot.date).some(x => x.a <= slot.a && x.b >= slot.b) && fits(p, slot.date, slot.a, slot.b));
        if (!p) break;
        push(p, slot.t.company_id, slot.a, slot.b); open--;
      }
      if (open > 0 && slot.a > new Date()) unfilled.push({ co:slot.t.company_id, text:day(slot.date) + ' ' + clock(slot.a) + ' - ' + clock(slot.b), n:open });
    });
    // Clients with only weekly hours: fill from availability, a day at a time
    w.det.filter(d => Number(d.hours_week) > 0 && d.status !== 'ended' && !w.tpl.some(t => t.company_id === d.company_id)).forEach(d => {
      let left = Number(d.hours_week) - all().filter(s => s.company_id === d.company_id).reduce((t, s) => t + hours(s), 0);
      for (let i = 0; i < 7 && left >= 1; i++) {
        const date = addDays(mon, i);
        teamOf(d.company_id).forEach(p => {
          if (left < 1) return;
          const win = windows(p.user_id, date)[0]; if (!win) return;
          const len = Math.min((win.b - win.a) / 36e5, Number(w.rules.day_hours), left, Number(w.rules.week_hours) - weekH(p.user_id));
          if (len < 1) return;
          const b = new Date(+win.a + len * 36e5);
          if (fits(p, date, win.a, b)) { push(p, d.company_id, win.a, b); left -= len; }
        });
      }
      if (left >= 1) unfilled.push({ co:d.company_id, text:h1(left) + ' h' });
    });
    rows.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    return { rows, unfilled };
  }
  async function draftTab(c){
    const mon = weekNow(), w = await weekData(mon);
    if (!c.ok()) return;
    if (w.err) { c.host.innerHTML = failed(w.err); return; }
    const d = draft(w, mon), name = id => (w.ppl.find(p => p.user_id === id) || {}).name || '', co = id => (w.cos.find(x => x.id === id) || {}).name || '';
    c.host.innerHTML = weekPick() +
      card('Suggested shifts', String(d.rows.length), d.rows.length ? '<form data-form="add" novalidate>' + d.rows.map((s, i) => item('<label class="px-check"><input type="checkbox" name="s" value="' + i + '" checked> <b>' + esc(name(s.user_id)) + '</b> · ' + esc(co(s.company_id)) + ' · ' + esc(day(cairoDay(s.starts_at)) + ' ' + clock(s.starts_at) + ' - ' + clock(s.ends_at)) + '</label>')).join('') + submit('Add the ticked shifts') + msg + '</form>' : empty('Nothing to add for this week.')) +
      (d.unfilled.length ? card('Could not fill', '', d.unfilled.map(u => '<div class="l3s-gap"><b>' + esc(co(u.co)) + '</b> · ' + esc(u.text) + (u.n ? ' · <span>Reps missing:</span> ' + u.n : '') + '</div>').join('')) : '') +
      '<p class="p-hint">The draft uses each rep’s availability, who they work for, approved time off, holidays in their country and your day and week limits. Client needs come from templates, or weekly hours on the client. Nothing is saved until you press the button.</p>';
    wireWeek(c);
    onForm(c.host, 'add', async fm => {
      const rows = [...fm.querySelectorAll('[name=s]:checked')].map(x => Object.assign({}, d.rows[+x.value], { note:null }));
      if (!rows.length) return say(fm, 'Tick at least one shift.');
      if (await run(fm, db().from('schedule_shifts').insert(rows), c.reload)) [...new Set(rows.map(r => r.user_id))].forEach(u => bell(u, rows.filter(r => r.user_id === u)));
    });
  }

  // ---------- 3. Coverage gaps ----------
  async function coverageTab(c){
    const mon = weekNow(), w = await weekData(mon);
    if (!c.ok()) return;
    if (w.err) { c.host.innerHTML = failed(w.err); return; }
    const co = id => (w.cos.find(x => x.id === id) || {}).name || '';
    const gaps = slotsFor(mon, w.tpl).map(s => ({ s, have:w.shifts.filter(x => covers(x, s)).length })).filter(x => x.have < x.s.t.reps);
    const short = w.det.filter(d => Number(d.hours_week) > 0 && d.status !== 'ended').map(d => ({ d, have:w.shifts.filter(s => s.company_id === d.company_id).reduce((t, s) => t + hours(s), 0) })).filter(x => x.have + 0.05 < Number(x.d.hours_week));
    const onHoliday = w.shifts.map(s => ({ s, h:w.holidayOf(s.user_id, cairoDay(s.starts_at)) })).filter(x => x.h);
    c.host.innerHTML = weekPick() +
      card('Open slots', String(gaps.length), gaps.length ? gaps.map(x => '<div class="l3s-gap"><b>' + esc(day(x.s.date) + ' ' + clock(x.s.a) + ' - ' + clock(x.s.b)) + '</b><br>' + esc(co(x.s.t.company_id)) + ' · ' + esc(x.s.t.name) + ' · <span>Covered:</span> ' + x.have + ' / ' + x.s.t.reps + '</div>').join('') : empty(w.tpl.length ? 'Every template slot is covered.' : 'Add shift templates to see open slots.')) +
      card('Short on weekly hours', String(short.length), short.length ? short.map(x => '<div class="l3s-gap"><b>' + esc(co(x.d.company_id)) + '</b> · <span>Scheduled:</span> ' + h1(x.have) + ' / ' + Number(x.d.hours_week) + ' h</div>').join('') : empty('No client is short this week.')) +
      (onHoliday.length ? card('Shifts on a holiday', String(onHoliday.length), onHoliday.map(x => '<div class="l3s-gap"><b>' + esc((w.ppl.find(p => p.user_id === x.s.user_id) || {}).name || '') + '</b> · ' + esc(day(cairoDay(x.s.starts_at))) + ' · ' + esc(x.h.name) + '</div>').join('')) : '');
    wireWeek(c);
  }

  // ---------- 4. Cost forecast ----------
  async function costTab(c){
    const mon = mondayOf(cairoDay());
    const { err, data:[shifts, cos, past, settings] } = await load([qShifts(mon, addDays(mon, 42)), qCompanies(),
      db().from('shifts').select('user_id,pay_rate,shift_date').eq('owner', false).order('shift_date', { ascending:false }).limit(1000),
      db().from('tracker_settings').select('key,value').in('key', ['hourly_rate', 'bill_rate'])]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const set = k => Number((settings.find(x => x.key === k) || {}).value) || 0;
    const rate = u => { const x = past.find(s => s.user_id === u && s.pay_rate != null); return x ? Number(x.pay_rate) : set('hourly_rate') || 2.5; };
    const bill = id => { const x = cos.find(x => x.id === id); return x && x.bill_rate != null ? Number(x.bill_rate) : id ? set('bill_rate') : 0; };
    const weeks = Array.from({ length:6 }, (_, i) => { const from = addDays(mon, i * 7), list = shifts.filter(s => mondayOf(cairoDay(s.starts_at)) === from);
      return { from, h:list.reduce((t, s) => t + hours(s), 0), pay:list.reduce((t, s) => t + hours(s) * rate(s.user_id), 0), bill:list.reduce((t, s) => t + hours(s) * bill(s.company_id), 0) }; });
    c.host.innerHTML = card('Shift cost forecast', 'Next 6 weeks', table(['Week of', 'Hours', 'Pay', 'Billed', 'Left over'], weeks.map(w => '<tr><td>' + esc(day(w.from, { month:'short', day:'numeric' })) + '</td><td>' + h1(w.h) + '</td><td>' + usd(w.pay) + '</td><td>' + usd(w.bill) + '</td><td>' + usd(w.bill - w.pay) + '</td></tr>'))) +
      '<p class="p-hint">From the planned schedule: each rep’s latest hourly rate against each client’s bill rate. Commission shifts, bonuses and unplanned hours are not in it.</p>';
  }

  // ---------- 5. Overtime ----------
  async function overtimeTab(c){
    const mon = mondayOf(cairoDay());
    const { err, data:[rulesRows, ppl, worked, planned] } = await load([qRules(), qMembers(),
      db().from('shifts').select('user_id,shift_date,work_seconds').eq('owner', false).gte('shift_date', mon).limit(2000), qShifts(mon, addDays(mon, 7))]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const r = rulesOf(rulesRows);
    const list = ppl.map(p => { const mine = worked.filter(s => s.user_id === p.user_id), byDay = {};
      mine.forEach(s => { byDay[s.shift_date] = (byDay[s.shift_date] || 0) + s.work_seconds / 3600; });
      return { p, done:mine.reduce((t, s) => t + s.work_seconds / 3600, 0), plan:planned.filter(s => s.user_id === p.user_id).reduce((t, s) => t + hours(s), 0), long:Object.keys(byDay).filter(d => byDay[d] > Number(r.day_hours)).sort() }; });
    c.host.innerHTML = card('Overtime rules', '', '<form class="px-form" data-form="rules" novalidate>' + f('Most hours in a day', input('d', 'number', r.day_hours, 'min="1" max="24" step="0.5"')) + f('Most hours in a week', input('w', 'number', r.week_hours, 'min="1" max="168" step="0.5"')) + submit('Save rules') + msg + '</form>') +
      card('This week', '', list.length ? list.map(x => { const over = x.done > Number(r.week_hours), plan = x.plan > Number(r.week_hours);
        return item('<div class="l3s-head"><span><b>' + esc(x.p.name) + '</b><br><small><span>Worked:</span> ' + h1(x.done) + ' h · <span>Scheduled:</span> ' + h1(x.plan) + ' h' + (x.long.length ? ' · <span>Long days:</span> ' + x.long.map(d => esc(day(d))).join(', ') : '') + '</small></span><span>' +
          (over ? pill('Over the week limit', 'no') : plan ? pill('Schedule goes over', 'no') : x.long.length ? pill('Long day', 'no') : pill('Within limits', 'ok')) + '</span></div>'); }).join('') : needPeople()) +
      '<p class="p-hint">You get a bell when saved shifts pass either limit. This only alerts you; pay is not changed.</p>';
    onForm(c.host, 'rules', fm => { const d = +val(fm, 'd'), w = +val(fm, 'w'); if (!(d >= 1 && d <= 24 && w >= 1 && w <= 168)) return say(fm, 'Check the two numbers.');
      run(fm, db().from('shift_rules').upsert({ id:1, day_hours:d, week_hours:w, updated_at:new Date().toISOString() }, { onConflict:'id' }), c.reload); });
  }

  // ---------- 6. Holidays ----------
  // Fixed dates and, for the United States, the weekday rules. Holidays that move with the moon are added by hand.
  const FIXED = {
    'Egypt':[['01-07', 'Coptic Christmas'], ['01-25', 'Revolution Day'], ['04-25', 'Sinai Liberation Day'], ['05-01', 'Labor Day'], ['06-30', 'June 30 Revolution'], ['07-23', 'July 23 Revolution'], ['10-06', 'Armed Forces Day']],
    'United States':[['01-01', 'New Year’s Day'], ['06-19', 'Juneteenth'], ['07-04', 'Independence Day'], ['11-11', 'Veterans Day'], ['12-25', 'Christmas Day']],
    'Philippines':[['01-01', 'New Year’s Day'], ['04-09', 'Day of Valor'], ['05-01', 'Labor Day'], ['06-12', 'Independence Day'], ['11-30', 'Bonifacio Day'], ['12-25', 'Christmas Day'], ['12-30', 'Rizal Day']]
  };
  // nth weekday of a month (n = 0 means the last one); months are 1 to 12, Sunday is 0
  function nth(y, m, wd, n){
    if (!n) { const d = new Date(y, m, 0, 12); d.setDate(d.getDate() - (d.getDay() - wd + 7) % 7); return isoDay(d); }
    const d = new Date(y, m - 1, 1, 12); d.setDate(1 + (wd - d.getDay() + 7) % 7 + (n - 1) * 7); return isoDay(d);
  }
  const listFor = (country, y) => (FIXED[country] || []).map(h => ({ country, day:y + '-' + h[0], name:h[1] })).concat(country !== 'United States' ? [] :
    [['Martin Luther King Jr. Day', 1, 1, 3], ['Presidents Day', 2, 1, 3], ['Memorial Day', 5, 1, 0], ['Labor Day', 9, 1, 1], ['Columbus Day', 10, 1, 2], ['Thanksgiving Day', 11, 4, 4]].map(h => ({ country, day:nth(y, h[1], h[2], h[3]), name:h[0] })));
  async function holidaysTab(c){
    const { err, data:[hols, places] } = await load([db().from('team_holidays').select('*').gte('day', addDays(cairoDay(), -7)).order('day').limit(500), db().from('rep_people').select('country')]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const countries = [...new Set(Object.keys(FIXED).concat(places.map(p => p.country).filter(Boolean), hols.map(h => h.country)))].sort();
    const year = +cairoDay().slice(0, 4);
    c.host.innerHTML = card('Add a year of holidays', '', '<form class="px-form" data-form="year" novalidate>' + f('Country', '<select name="c">' + Object.keys(FIXED).map(x => opt(x, x)).join('') + '</select>') +
        f('Year', '<select name="y">' + [year, year + 1].map(y => opt(y, y, y === year + 1)).join('') + '</select>') + submit('Add them') + msg + '</form><p class="p-hint">Fixed dates and the United States weekday holidays only. Add moving holidays such as Eid by hand and check the official list each year.</p>') +
      card('Add one holiday', '', '<form class="px-form" data-form="one" novalidate>' + f('Country', input('c', 'text', '', 'maxlength="60" list="l3sC"')) + '<datalist id="l3sC">' + countries.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' +
        f('Date', input('d', 'date', '')) + f('Name', input('n', 'text', '', 'maxlength="100"')) + submit('Add') + msg + '</form>') +
      card('Coming holidays', '', hols.length ? hols.map(h => item('<div class="l3s-head"><span><b>' + esc(h.name) + '</b><br><small>' + esc(h.country) + ' · ' + esc(day(h.day, { weekday:'short', month:'short', day:'numeric', year:'numeric' })) + '</small></span>' + btn('Delete', 'data-del="' + h.id + '"', true) + '</div>')).join('') : empty('No holidays listed yet.')) +
      '<p class="p-hint">A rep’s country is set on the Team map. The draft skips their holidays and Coverage flags shifts that fall on one.</p>';
    onForm(c.host, 'year', fm => run(fm, db().from('team_holidays').upsert(listFor(val(fm, 'c'), +val(fm, 'y')), { onConflict:'country,day,name', ignoreDuplicates:true }), c.reload));
    onForm(c.host, 'one', fm => { if (val(fm, 'c').length < 2 || !val(fm, 'd') || !val(fm, 'n')) return say(fm, 'Fill in the country, date and name.');
      run(fm, db().from('team_holidays').insert({ country:val(fm, 'c'), day:val(fm, 'd'), name:val(fm, 'n') }), c.reload); });
    onDelete(c.host, 'del', (id, b) => run(c.host, db().from('team_holidays').delete().eq('id', +id), c.reload));
  }

  // ---------- 7. Timesheet PDF ----------
  const script = (src, global) => new Promise((ok, no) => { if (window[global]) return ok(window[global]); const s = document.createElement('script'); s.src = src; s.onload = () => ok(window[global]); s.onerror = no; document.head.appendChild(s); });
  // The PDF's built-in font holds Latin letters only; anything else prints as "?".
  const latin = s => String(s == null ? '' : s).replace(/[‘’]/g, "'").replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
  async function pdfOf(client, from, to, rows){
    const L = await script('pdf-lib.min.js', 'PDFLib'), pdf = await L.PDFDocument.create();
    const font = await pdf.embedFont(L.StandardFonts.Helvetica), bold = await pdf.embedFont(L.StandardFonts.HelveticaBold);
    const cols = [50, 130, 310, 380, 450, 510];
    let page, y;
    const text = (t, x, size, fn) => page.drawText(latin(t), { x, y, size:size || 10, font:fn || font });
    const head = () => { page = pdf.addPage([595, 842]); y = 790; text('Timesheet: ' + client, 50, 16, bold); y -= 20; text(day(from, { month:'short', day:'numeric', year:'numeric' }) + ' to ' + day(to, { month:'short', day:'numeric', year:'numeric' }) + '  (times are Cairo time)', 50); y -= 28;
      ['Date', 'Name', 'Start', 'End', 'Break', 'Hours'].forEach((h, i) => text(h, cols[i], 10, bold)); y -= 18; };
    head();
    rows.forEach(r => { if (y < 70) head(); [day(r.shift_date, { month:'short', day:'numeric' }), String(r.name || '').slice(0, 30), r.started_at ? clock(r.started_at) : '-', r.ended_at ? clock(r.ended_at) : '-', Math.round((r.break_seconds || 0) / 60) + ' min', (r.work_seconds / 3600).toFixed(2)].forEach((v, i) => text(v, cols[i])); y -= 16; });
    if (y < 70) head();
    y -= 8; text('Total hours: ' + (rows.reduce((t, r) => t + r.work_seconds, 0) / 3600).toFixed(2), 50, 12, bold);
    return pdf.save();
  }
  let sheet = null;
  async function sheetTab(c){
    const { err, data:[cos] } = await load([qCompanies()]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const today = cairoDay(), q = sheet || { co:cos[0] && cos[0].id, from:today.slice(0, 8) + '01', to:today };
    c.host.innerHTML = card('Timesheet per client', '', cos.length ? '<form class="px-form" data-form="sheet" novalidate>' + f('Client', '<select name="co">' + cos.map(x => opt(x.id, x.name, x.id === q.co)).join('') + '</select>') + f('From', input('from', 'date', q.from)) + f('To', input('to', 'date', q.to)) + submit('Show') + msg + '</form><div data-out></div>' : empty('Add a client first.'));
    onForm(c.host, 'sheet', async fm => {
      const out = c.host.querySelector('[data-out]'), from = val(fm, 'from'), to = val(fm, 'to'), co = +val(fm, 'co');
      if (!from || !to || to < from) return say(fm, 'Check the two dates.');
      sheet = { co, from, to };
      say(fm, 'Loading…');
      const r = await safe(db().from('shifts').select('name,shift_date,started_at,ended_at,work_seconds,break_seconds').eq('company_id', co).eq('owner', false).gte('shift_date', from).lte('shift_date', to).order('shift_date').limit(2000));
      if (r.error) return say(fm, errText(r, 'Couldn’t load. Try again.'));
      say(fm, '');
      const rows = r.data || [];
      out.innerHTML = rows.length ? table(['Date', 'Name', 'Start', 'End', 'Break', 'Hours'], rows.map(x => '<tr><td>' + esc(day(x.shift_date)) + '</td><td>' + esc(x.name) + '</td><td>' + (x.started_at ? esc(clock(x.started_at)) : '–') + '</td><td>' + (x.ended_at ? esc(clock(x.ended_at)) : '–') + '</td><td>' + Math.round((x.break_seconds || 0) / 60) + ' min</td><td>' + (x.work_seconds / 3600).toFixed(2) + '</td></tr>')) +
        '<p><span>Total hours:</span> <b>' + (rows.reduce((t, x) => t + x.work_seconds, 0) / 3600).toFixed(2) + '</b></p>' + btn('Download PDF', 'data-pdf') : empty('No saved shifts for this client in those dates.');
      const b = out.querySelector('[data-pdf]');
      if (b) b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          const client = (cos.find(x => x.id === co) || {}).name || 'Client', bytes = await pdfOf(client, from, to, rows);
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type:'application/pdf' })); a.download = 'timesheet-' + latin(client).replace(/[^A-Za-z0-9]+/g, '-') + '-' + from + '-to-' + to + '.pdf';
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        } catch(e) { say(fm, 'Couldn’t make the PDF. Try again.'); }
        b.disabled = false;
      });
    });
  }

  // ---------- 8. Clock-in photos (Amr) ----------
  async function photosTab(c){
    const old = new Date(Date.now() - 30 * 864e5).toISOString();
    // Photos are kept 30 days; older ones are removed when this tab is opened.
    const gone = await safe(db().from('clock_selfies').select('id,path').lt('taken_at', old).limit(200));
    if ((gone.data || []).length) {
      const x = await safe(db().storage.from('clock-selfies').remove(gone.data.map(g => g.path)));
      if (!x.error) await safe(db().from('clock_selfies').delete().in('id', gone.data.map(g => g.id)));
    }
    const { err, data:[rulesRows, rows, ppl] } = await load([qRules(), db().from('clock_selfies').select('*').gte('taken_at', old).order('taken_at', { ascending:false }).limit(60), qMembers()]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const r = rulesOf(rulesRows), name = id => (ppl.find(p => p.user_id === id) || {}).name || 'Former teammate';
    const urls = {};
    await Promise.all(rows.map(async x => { const s = await safe(db().storage.from('clock-selfies').createSignedUrl(x.path, 600)); if (s.data) urls[x.id] = s.data.signedUrl; }));
    if (!c.ok()) return;
    c.host.innerHTML = card('Check-in photo', r.selfie_on ? pill('On', 'ok') : pill('Off', 'plain'), '<p>When it is on, a rep who starts a shift on My hours is asked for a photo. It is optional and the clock starts either way.</p>' + btn(r.selfie_on ? 'Switch off' : 'Switch on', 'data-flip') + msg) +
      card('Last 30 days', String(rows.length), rows.length ? rows.map(x => item('<div class="l3s-head"><span><b>' + esc(name(x.user_id)) + '</b><br><small>' + esc(day(cairoDay(x.taken_at)) + ' ' + clock(x.taken_at)) + '</small></span>' + (urls[x.id] ? '<a href="' + esc(urls[x.id]) + '" target="_blank" rel="noopener"><img class="l3s-photo" alt="Check-in photo" src="' + esc(urls[x.id]) + '"></a>' : '') + '</div>')).join('') : empty('No photos yet.'));
    onClick(c.host, 'flip', (_, b) => run(b.parentNode, db().from('shift_rules').upsert({ id:1, selfie_on:!r.selfie_on, updated_at:new Date().toISOString() }, { onConflict:'id' }), c.reload));
  }

  const TABS = [['templates', 'Templates', templatesTab], ['draft', 'Auto draft', draftTab], ['coverage', 'Coverage', coverageTab], ['cost', 'Cost forecast', costTab],
    ['overtime', 'Overtime', overtimeTab], ['holidays', 'Holidays', holidaysTab], ['timesheets', 'Timesheets', sheetTab], ['photos', 'Check-in photos', photosTab]];
  V.shiftplanner = { title:'Shift planner', sec:'owner', async open(el, ok){
    const cur = location.hash.split('/')[1], tab = TABS.find(t => t[0] === cur) || TABS[0];
    const box = PX.page(el, 'Team', 'Shift planner', 'Plan the week, find the gaps and see what it will cost.');
    const body = document.createElement('div');
    body.innerHTML = '<nav class="l3s-tabs" aria-label="Shift planner">' + TABS.map(t => '<a href="#shiftplanner/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
    box.replaceChildren(body);
    await tab[2]({ host:body.lastChild, ok, reload:() => V.shiftplanner.open(el, ok) });
  }};

  // ---------- pay calendar ----------
  // "1,16" days of the month, "fri" every week, "fri/2026-11-21" every two weeks; empty means the payroll cycle (every other Friday).
  function payDays(setting, year){
    const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    let s = String(setting || '').trim().toLowerCase() || 'fri/2026-10-09';
    const first = year + '-01-01', last = year + '-12-31', out = [];
    const two = s.match(/^([a-z]{3})\/(\d{4}-\d{2}-\d{2})$/);
    if (two && WD.includes(two[1])) {
      let d = two[2];
      while (d > first) d = addDays(d, -14);
      while (d < first) d = addDays(d, 14);
      for (; d <= last; d = addDays(d, 14)) out.push(d);
    } else if (WD.includes(s)) {
      for (let d = first; d <= last; d = addDays(d, 1)) if (noon(d).getDay() === WD.indexOf(s)) out.push(d);
    } else {
      const days = [...new Set(s.split(/[,\s]+/).map(Number).filter(n => n >= 1 && n <= 31))].sort((a, b) => a - b);
      for (let m = 0; m < 12; m++) days.forEach(n => out.push(isoDay(new Date(year, m, Math.min(n, new Date(year, m + 1, 0).getDate()), 12))));
    }
    return [...new Set(out)];
  }
  let payYear = null;
  V.paycal = { title:'Pay calendar', sec:'everyone', async open(el, ok){
    const admin = isOwner(), today = cairoDay(), year = payYear || +today.slice(0, 4);
    const body = PX.page(el, 'Team', 'Pay calendar', 'Every pay day of the year.');
    const [set, mine, place, hols] = await Promise.all([
      safe(admin ? db().from('tracker_settings').select('value').eq('key', 'pay_days') : db().rpc('portal_earnings', { p_month:today.slice(0, 8) + '01', p_user:null })),
      safe(admin ? Promise.resolve({ data:[] }) : db().from('rep_payout').select('method,ref_note').eq('user_id', me())),
      safe(admin ? Promise.resolve({ data:[] }) : db().from('rep_people').select('country').eq('user_id', me())),
      safe(admin ? Promise.resolve({ data:[] }) : db().from('team_holidays').select('country,day,name').gte('day', today).order('day').limit(100))]);
    if (!ok()) return;
    if (set.error) { body.innerHTML = failed(set.error); return; }
    const setting = admin ? ((set.data || [])[0] || {}).value : (set.data || {}).pay_days;
    const all = payDays(setting, year), next = payDays(setting, +today.slice(0, 4)).concat(payDays(setting, +today.slice(0, 4) + 1)).find(d => d >= today);
    const months = Array.from({ length:12 }, (_, m) => ({ m, days:all.filter(d => +d.slice(5, 7) === m + 1) }));
    const country = String((((place.data || [])[0]) || {}).country || '').toLowerCase();
    const myHols = (hols.data || []).filter(h => h.country.toLowerCase() === country).slice(0, 6);
    const pay = ((mine.data || [])[0]);
    body.innerHTML = '<div class="px-tiles"><div class="px-tile"><b>' + esc(next ? day(next) : '–') + '</b><span>Next pay day</span></div></div>' +
      card('Year', '', f('Year', '<select id="l3sYear">' + [-1, 0, 1].map(k => { const y = +today.slice(0, 4) + k; return opt(y, y, y === year); }).join('') + '</select>') +
        '<div class="l3s-year">' + months.map(x => '<div class="l3s-month"><h4>' + esc(new Date(year, x.m, 1).toLocaleDateString('en-US', { month:'long' })) + '</h4>' + x.days.map(d => '<div class="' + (d === next ? 'l3s-next' : '') + '">' + esc(day(d)) + '</div>').join('') + '</div>').join('') + '</div>') +
      (admin ? '<p class="p-hint">Change the pay days on the Earnings page.</p>' :
        card('How you are paid', '', pay ? '<p><b>' + esc(pay.method) + '</b></p>' + (pay.ref_note ? '<p class="px-pre">' + esc(pay.ref_note) + '</p>' : '') : empty('Amr has not noted a payout method for you yet.')) +
        (myHols.length ? card('Coming holidays', '', myHols.map(h => item('<b>' + esc(h.name) + '</b><br><small>' + esc(day(h.day)) + '</small>')).join('')) : ''));
    body.querySelector('#l3sYear').addEventListener('change', e => { payYear = +e.target.value; V.paycal.open(el, ok); });
  }};

  // ---------- payout method per rep, on the Payroll page ----------
  const payroll = V.payroll;
  if (payroll) {
    const orig = payroll.open;
    payroll.open = async function(el, ok){
      await orig.call(this, el, ok);
      if (!ok()) return;
      const body = el.querySelector('.px-body') || el;
      const { err, data:[ppl, rows] } = await load([qMembers(), db().from('rep_payout').select('*')]);
      if (err || !ok() || !ppl.length || el.querySelector('[data-l3s="payout"]')) return;
      const host = document.createElement('div'); host.dataset.l3s = 'payout';
      host.innerHTML = card('Payout method per rep', '', '<details><summary>Show and edit</summary>' + ppl.map(p => { const x = rows.find(r => r.user_id === p.user_id) || {};
        return item('<form class="px-form" data-form="payout" data-id="' + p.user_id + '" novalidate><b class="px-wide">' + esc(p.name) + '</b>' + f('Paid by', input('method', 'text', x.method, 'maxlength="60" placeholder="InstaPay, wallet, bank transfer"')) +
          f('Reference note', input('note', 'text', x.ref_note, 'maxlength="300"'), 'px-wide') + submit('Save') + msg + '</form>'); }).join('') + '<p class="p-hint">Do not put card or bank account numbers here. The rep can read their own line.</p></details>');
      // Beside the page body, not inside it, so the payroll's own redraws leave it in place.
      body.parentNode.appendChild(host);
      onForm(host, 'payout', (fm, id) => { if (!val(fm, 'method')) return say(fm, 'Say how they are paid.');
        if (/(\d[ -]?){12,}/.test(val(fm, 'method') + ' | ' + val(fm, 'note'))) return say(fm, 'Leave card and account numbers out.');
        run(fm, db().from('rep_payout').upsert({ user_id:id, method:val(fm, 'method'), ref_note:val(fm, 'note') || null, updated_at:new Date().toISOString() }, { onConflict:'user_id' })); });
    };
  }

  // ---------- optional check-in photo when a shift starts (My hours) ----------
  async function askPhoto(){
    const host = document.getElementById('pTrack');
    if (!host || host.querySelector('.l3s-selfie') || !T() || T().role !== 'member') return;
    const r = await safe(qRules());
    if (r.error || !rulesOf(r.data || []).selfie_on) return;
    const box = document.createElement('section'); box.className = 'card'; box.classList.add('l3s-selfie');
    box.innerHTML = '<h2>Check-in photo</h2><p>Optional. Only you and Amr can see it. It is kept for about 30 days.</p><label class="btn">Take photo<input type="file" accept="image/*" capture="user" hidden></label><button type="button" class="btn ghost" data-skip>Skip</button><p class="note" role="status" data-msg></p>';
    host.insertBefore(box, host.firstChild);
    box.querySelector('[data-skip]').addEventListener('click', () => box.remove());
    box.querySelector('input').addEventListener('change', async e => {
      const file = e.target.files[0]; if (!file) return;
      say(box, 'Saving…');
      try {
        const img = await createImageBitmap(file), k = Math.min(1, 640 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.8));
        const path = me() + '/' + Date.now() + '.jpg';
        const up = await db().storage.from('clock-selfies').upload(path, blob, { contentType:'image/jpeg' });
        if (up.error) throw up.error;
        const x = await safe(db().from('clock_selfies').insert({ user_id:me(), path }));
        if (x.error) throw x.error;
        box.innerHTML = '<p>Photo saved. Have a good shift.</p>';
        setTimeout(() => box.remove(), 4000);
      } catch(err) { say(box, 'Couldn’t save the photo. You can skip it.'); }
    });
  }
  // Capture phase, so the status is read before the clock changes: only a new shift asks, not a resume.
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.ctl[data-m="run"]'); if (!b) return;
    const s = document.getElementById('tStatus');
    if (s && s.classList.contains('s-off') && !b.disabled) setTimeout(askPhoto, 300);
  }, true);
})();
