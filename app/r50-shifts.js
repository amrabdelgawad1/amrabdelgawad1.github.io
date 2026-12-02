// Round 50 of the plan (Dec 1 2026): shift planning on the existing Schedule page. Hourly and commission pay and the payslip are not touched.
//   T4  Owner Schedule: a week or month view. Drag a planned shift onto another day to move it (same Cairo time, same length).
//       The Add shifts form still assigns new shifts. Moves do not notify the rep (see Build notes).
//   T5  Availability: each rep sets the hours they can work, by weekday, in Cairo time. Amr sees everyone's.
//   T7  Attendance score (Amr): completed planned shifts in the last 30, 60 or 90 days. Score = share with no late start, missed shift or early clock-out.
//   T9  Time off balance: the yearly allowance (Amr sets it), days taken, pending and left. A rep sees their own row.
//   T15 Handover notes: what the last rep left for the next one, on the Schedule page for the whole team.
// Owner-only data: attendance and the allowance (database functions check is_tracker_admin). Nothing here sends a message.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, usd, card, empty, f, opt, table, tr, page, plural, safe, errText, failed, isoDay, fmtDay, fmtTime, say } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const PA = window.PortalAdmin;
  const db = () => T().db;
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const monday = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const daysAgo = n => isoDay(new Date(Date.now() - n * 864e5));
  const people = async () => { const r = await safe(db().from('members').select('user_id,name,active,company_id,role').order('name')); return (r.data || []).filter(m => m.active); };
  const ymdCairo = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const hmCairo = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  const monthName = d => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const hm = t => String(t || '').slice(0, 5);
  const uidNow = async () => { const s = await db().auth.getSession(); return s && s.data && s.data.session ? s.data.session.user.id : null; };

  // Small style additions for the new parts (one block, once)
  if (!document.getElementById('r50-css')) {
    const st = document.createElement('style'); st.id = 'r50-css';
    st.textContent = '.r50-faded{opacity:.45}.px-day.is-over{outline:2px dashed currentColor;outline-offset:-4px}.px-slot[draggable="true"]{cursor:grab}' +
      '.r50-panels{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0;max-width:100%}.r50-panels>*{min-width:0;max-width:100%}.r50-tight{max-width:9ch}.r50-note{white-space:pre-wrap}';
    document.head.appendChild(st);
  }

  // ======================================================================
  // Owner: T4 week and month view with drag to move, plus the panels (T5, T7, T9, T15)
  // ======================================================================
  let wk = null, mo = null, mode = 'week';
  async function schedule(el, ok){
    const body = page(el, 'People', 'Schedule', 'Plan shifts in Cairo time (US Eastern shown beside). Lateness is the first clock-in against the planned start; 5 minutes of grace. Drag a shift onto another day to move it.');
    wk = wk || isoDay(monday(new Date()));
    mo = mo || isoDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const from = mode === 'month' ? monday(new Date(mo + 'T12:00')) : new Date(wk + 'T12:00');
    const n = mode === 'month' ? 42 : 7, to = addDays(from, n - 1);
    const [s, t, ppl, co] = await Promise.all([safe(db().rpc('portal_schedule', { p_from: isoDay(from), p_to: isoDay(to) })),
      safe(db().from('time_off').select('*').in('status', ['pending', 'approved']).gte('ends_on', daysAgo(1)).order('starts_on')),
      people(), safe(db().from('companies').select('id,name').order('name'))]);
    if (!ok()) return;
    if (s.error) { body.innerHTML = failed(s.error); return; }
    const rows = s.data || [], names = {}; ppl.forEach(p => names[p.user_id] = p.name);
    const cells = Array.from({ length: n }, (_, i) => addDays(from, i));
    const monthNo = new Date(mo + 'T12:00').getMonth();
    const late = rows.filter(x => x.status === 'late'), missed = rows.filter(x => x.status === 'missed');
    const pend = (t.data || []).filter(o => o.status === 'pending'), appr = (t.data || []).filter(o => o.status === 'approved');
    const cell = x => '<div class="px-slot is-' + esc(x.status) + '" draggable="true" data-sid="' + x.id + '"><b>' + esc(String(x.name || '').split(' ')[0]) + '</b><span>' + esc(fmtTime(x.starts_at, 'Africa/Cairo')) + '–' + esc(fmtTime(x.ends_at, 'Africa/Cairo')) + '</span>' +
      '<small>' + esc((PX.ST[x.status] || [x.status])[0]) + (x.status === 'late' ? ' ' + x.late_minutes + 'm' : '') + '</small><button type="button" class="px-x" data-del="' + x.id + '" aria-label="Remove this shift">×</button></div>';
    const dayHtml = (d, faded) => {
      const k = isoDay(d), list = rows.filter(x => ymdCairo(x.starts_at) === k), off = appr.filter(o => k >= o.starts_on && k <= o.ends_on);
      return '<div class="px-day' + (faded ? ' r50-faded' : '') + '" data-drop="' + k + '"><h3>' + esc(fmtDay(d, { weekday: 'short', day: 'numeric' })) + '</h3>' + list.map(cell).join('') +
        off.map(o => '<div class="px-slot is-time_off"><b>' + esc((names[o.user_id] || '').split(' ')[0]) + '</b><small>Time off</small></div>').join('') + '</div>';
    };
    const label = mode === 'month' ? monthName(new Date(mo + 'T12:00')) : fmtDay(from, { month: 'short', day: 'numeric' }) + ' to ' + fmtDay(to, { month: 'short', day: 'numeric' });
    body.innerHTML =
      '<div class="px-tools"><button class="p-btn is-ghost" type="button" data-step="-1">← ' + (mode === 'month' ? 'Month before' : 'Week before') + '</button><b>' + esc(label) + '</b>' +
        '<button class="p-btn is-ghost" type="button" data-step="1">' + (mode === 'month' ? 'Month after' : 'Week after') + ' →</button>' +
        '<span role="group" aria-label="View"><button class="p-btn' + (mode === 'week' ? '' : ' is-ghost') + '" type="button" data-mode="week" aria-pressed="' + (mode === 'week') + '">Week</button> ' +
        '<button class="p-btn' + (mode === 'month' ? '' : ' is-ghost') + '" type="button" data-mode="month" aria-pressed="' + (mode === 'month') + '">Month</button></span>' +
        '<span class="p-empty">' + plural(rows.length, 'shift') + ' · ' + plural(late.length, 'late start') + ' · ' + plural(missed.length, 'missed') + '</span></div>' +
      (pend.length ? card('Time off to decide', plural(pend.length, 'request'), pend.map(o => '<div class="p-row"><span><b>' + esc(names[o.user_id] || 'Someone') + '</b> · ' + esc(fmtDay(o.starts_on)) + (o.ends_on !== o.starts_on ? ' to ' + esc(fmtDay(o.ends_on)) : '') + (o.reason ? '<br><small>' + esc(o.reason) + '</small>' : '') + '</span>' +
        '<input type="text" class="px-note" data-tonote="' + o.id + '" maxlength="300" placeholder="Note (optional)" aria-label="Note"><button type="button" class="p-btn" data-to="' + o.id + '" data-st="approved">Approve</button><button type="button" class="p-btn is-ghost" data-to="' + o.id + '" data-st="declined">Decline</button></div>').join('')) : '') +
      '<div class="px-week' + (mode === 'month' ? ' r50-month' : '') + '">' + cells.map(d => dayHtml(d, mode === 'month' && d.getMonth() !== monthNo)).join('') + '</div>' +
      card('Add shifts', '', '<form class="px-form" id="shForm" novalidate>' + f('Who', '<select id="shWho">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') +
        f('Client', '<select id="shCo">' + opt('', '–') + (co.data || []).map(c => opt(c.id, c.name)).join('') + '</select>') +
        f('First day', '<input type="date" id="shDay" value="' + isoDay(from) + '">') + f('Start (Cairo)', '<input type="time" id="shFrom" value="16:00" step="900">') + f('End (Cairo)', '<input type="time" id="shTo" value="20:00" step="900">') +
        '<fieldset class="sc-f px-wide"><legend>Days</legend><span class="px-days">' + DAYS.map((d, i) => '<label><input type="checkbox" name="shD" value="' + i + '"' + (i < 5 ? ' checked' : '') + '><span>' + d + '</span></label>').join('') + '</span></fieldset>' +
        f('For how many weeks', '<select id="shWeeks">' + [1, 2, 3, 4, 6, 8].map(k => opt(k, plural(k, 'week'))).join('') + '</select>') + f('Note (optional)', '<input type="text" id="shNote" maxlength="200">') +
        '<p class="p-empty px-wide" id="shEt"></p><button class="p-btn" type="submit">Add to the schedule</button><p class="p-empty" id="shMsg" role="status"></p></form>') +
      '<div class="r50-panels" id="r50Owner"></div>';

    const et = () => { const d = $('shDay').value; if (!d) return; const a = PX.zonedToUtc(d, $('shFrom').value || '16:00', 'Africa/Cairo'), b = PX.zonedToUtc(d, $('shTo').value || '20:00', 'Africa/Cairo'); say('shEt', 'That is ' + fmtTime(a, 'America/New_York') + ' to ' + fmtTime(b, 'America/New_York') + ' US Eastern.'); };
    ['shDay', 'shFrom', 'shTo'].forEach(id => $(id).addEventListener('input', et)); et();
    $('shForm').addEventListener('submit', async e => {
      e.preventDefault();
      const who = $('shWho').value, day = $('shDay').value, a = $('shFrom').value, b = $('shTo').value, picks = [...document.querySelectorAll('[name=shD]:checked')].map(x => +x.value);
      if (!who || !day || !a || !b) return say('shMsg', 'Fill in who, the day and the times.');
      if (!picks.length) return say('shMsg', 'Pick at least one day of the week.');
      const start = monday(new Date(day + 'T12:00')), out = [];
      for (let w = 0; w < +$('shWeeks').value; w++) picks.forEach(i => {
        const d = isoDay(addDays(start, w * 7 + i)); if (d < day) return;
        const s1 = PX.zonedToUtc(d, a, 'Africa/Cairo'); let e1 = PX.zonedToUtc(d, b, 'Africa/Cairo'); if (e1 <= s1) e1 = new Date(e1.getTime() + 864e5);
        out.push({ user_id: who, company_id: $('shCo').value ? +$('shCo').value : null, starts_at: s1.toISOString(), ends_at: e1.toISOString(), note: $('shNote').value.trim() || null });
      });
      if (!out.length) return say('shMsg', 'Nothing to add for those days.');
      say('shMsg', 'Adding ' + plural(out.length, 'shift') + '…');
      const x = await safe(db().from('schedule_shifts').insert(out));
      if (x.error) return say('shMsg', errText(x, 'Couldn’t add them. Try again.'));
      // the notifications table takes no direct inserts (row security), so the alert goes through notify(), like the rest of the portal
      await safe(db().rpc('notify', { p_user: who, p_kind: 'schedule', p_title: 'New shifts on your schedule', p_body: plural(out.length, 'shift') + ' from ' + fmtDay(out[0].starts_at), p_link: '/app/#schedule' }));
      schedule(el, ok);
    });

    // T4: drag a planned shift onto a day. Same Cairo start time and length; the rep is not notified.
    body.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-sid]'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.sid); e.dataTransfer.effectAllowed = 'move'; });
    body.addEventListener('dragover', e => { const c = e.target.closest && e.target.closest('[data-drop]'); if (!c) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; c.classList.add('is-over'); });
    body.addEventListener('dragleave', e => { const c = e.target.closest && e.target.closest('[data-drop]'); if (c) c.classList.remove('is-over'); });
    body.addEventListener('drop', async e => {
      const c = e.target.closest && e.target.closest('[data-drop]'); if (!c) return;
      e.preventDefault(); c.classList.remove('is-over');
      const id = +e.dataTransfer.getData('text/plain'), row = rows.find(x => x.id === id); if (!row) return;
      const day = c.dataset.drop; if (ymdCairo(row.starts_at) === day) return;
      const start = PX.zonedToUtc(day, hmCairo(row.starts_at), 'Africa/Cairo');
      const end = new Date(start.getTime() + (new Date(row.ends_at) - new Date(row.starts_at)));
      const r = await safe(db().from('schedule_shifts').update({ starts_at: start.toISOString(), ends_at: end.toISOString() }).eq('id', id));
      if (r.error) return say('shMsg', errText(r, 'Couldn’t move it. Try again.'));
      schedule(el, ok);
    });

    body.addEventListener('click', async e => {
      const st = e.target.closest('[data-step]');
      if (st) { const k = +st.dataset.step; if (mode === 'month') mo = isoDay(new Date(new Date(mo + 'T12:00').getFullYear(), new Date(mo + 'T12:00').getMonth() + k, 1)); else wk = isoDay(addDays(new Date(wk + 'T12:00'), 7 * k)); return schedule(el, ok); }
      const md = e.target.closest('[data-mode]');
      if (md) { mode = md.dataset.mode; return schedule(el, ok); }
      const d = e.target.closest('[data-del]');
      if (d) {
        const id = +d.dataset.del, row = d.closest('.px-slot, tr, li') || d;
        if (window.PortalUI) { window.PortalUI.undo({ text: 'Scheduled shift removed.', hide: () => { row.hidden = true; }, restore: () => { row.hidden = false; }, commit: () => safe(db().from('schedule_shifts').delete().eq('id', id)), done: () => schedule(el, ok) }); return; }
        d.disabled = true; const x = await safe(db().from('schedule_shifts').delete().eq('id', id)); if (!x.error) schedule(el, ok); return;
      }
      const o = e.target.closest('[data-to]');
      if (o) { o.disabled = true; const note = (body.querySelector('[data-tonote="' + o.dataset.to + '"]') || {}).value || null;
        const x = await safe(db().rpc('time_off_decide', { p_id: +o.dataset.to, p_status: o.dataset.st, p_note: note })); if (!x.error) schedule(el, ok); else o.disabled = false; }
    });

    if (ok()) ownerPanels($('r50Owner'), ok, ppl, names);
  }
  if (PA) PA.schedule = schedule;

  // ----------------------------------------------------------------------
  // Owner panels: attendance (T7), time off balance (T9), availability (T5), handover notes (T15)
  // ----------------------------------------------------------------------
  async function ownerPanels(host, ok, ppl, names){
    if (!host) return;
    const year = new Date().getFullYear();
    let att = 30;
    async function drawAttendance(){
      const r = await safe(db().rpc('portal_attendance', { p_from: daysAgo(att), p_to: isoDay(new Date()) }));
      if (!ok() || !host.isConnected) return;
      const sec = host.querySelector('[data-r50att]');
      if (!sec) return;
      if (r.error) { sec.innerHTML = failed(r.error); return; }
      const list = r.data || [];
      sec.innerHTML = '<div class="px-tools"><label>Last <select data-r50attdays>' + [30, 60, 90].map(k => opt(k, k + ' days', k === att)).join('') + '</select></label></div>' +
        (list.length ? table(['Rep', 'Planned', 'On time', 'Late', 'Late minutes', 'Missed', 'Early clock-out', 'Score'],
          list.map(x => tr([esc(x.att_name), x.att_planned, x.att_on_time, x.att_late, x.att_late_min, x.att_missed, x.att_early, x.att_score == null ? '–' : x.att_score + '%'])))
          : empty('No completed planned shifts in these dates.')) +
        '<p class="p-hint">Score = share of completed planned shifts with no late start (more than 5 minutes), no missed shift and no early clock-out (more than 10 minutes before the planned end). Time off is left out.</p>';
    }
    async function drawBalance(){
      const r = await safe(db().rpc('portal_time_off_balance', { p_year: year }));
      const al = await safe(db().from('time_off_allowance').select('user_id,days').eq('year', year));
      if (!ok() || !host.isConnected) return;
      const sec = host.querySelector('[data-r50bal]'); if (!sec) return;
      if (r.error) { sec.innerHTML = failed(r.error); return; }
      const allow = {}; (al.data || []).forEach(x => allow[x.user_id] = x.days);
      const list = r.data || [];
      sec.innerHTML = list.length ? table(['Rep', 'Allowance ' + year + ' (days)', 'Taken', 'Pending', 'Left'],
        list.map(x => tr([esc(x.bal_name), '<input type="number" class="r50-tight" min="0" max="365" step="0.5" value="' + (allow[x.bal_user] != null ? allow[x.bal_user] : x.bal_allowance) + '" data-r50allow="' + x.bal_user + '" aria-label="Allowance for ' + esc(x.bal_name) + '">',
          Number(x.bal_taken), Number(x.bal_pending), '<b>' + Number(x.bal_left) + '</b>']))) : empty('No reps yet.');
    }
    async function drawAvailability(){
      const r = await safe(db().from('shift_availability').select('*').order('weekday').order('from_time'));
      if (!ok() || !host.isConnected) return;
      const sec = host.querySelector('[data-r50avail]'); if (!sec) return;
      if (r.error) { sec.innerHTML = failed(r.error); return; }
      const byUser = {}; (r.data || []).forEach(x => { (byUser[x.user_id] = byUser[x.user_id] || {}); (byUser[x.user_id][x.weekday] = byUser[x.user_id][x.weekday] || []).push(hm(x.from_time) + '–' + hm(x.to_time)); });
      const ids = Object.keys(byUser);
      sec.innerHTML = ids.length ? table(['Rep'].concat(DAYS), ids.map(u => tr([esc(names[u] || 'Someone')].concat(DAYS.map((_, i) => esc((byUser[u][i] || []).join(', ') || '–')))))) :
        empty('Nobody has sent their hours yet. Reps add them on their Schedule page.');
    }
    async function drawNotes(){
      const r = await safe(db().from('shift_handover_notes').select('id,shift_on,author_id,body,created_at').order('created_at', { ascending: false }).limit(30));
      if (!ok() || !host.isConnected) return;
      const sec = host.querySelector('[data-r50notes]'); if (!sec) return;
      if (r.error) { sec.innerHTML = failed(r.error); return; }
      const list = r.data || [];
      sec.innerHTML = list.length ? list.map(x => '<div class="p-row"><span><b>' + esc(names[x.author_id] || 'Someone') + '</b> · ' + esc(fmtDay(x.shift_on)) + ' · ' + esc(fmtTime(x.created_at, 'Africa/Cairo')) + ' Cairo<br><small class="r50-note">' + esc(x.body) + '</small></span>' +
        '<button type="button" class="p-btn is-ghost" data-r50hdel="' + x.id + '">Delete</button></div>').join('') : empty('No handover notes yet.');
    }

    host.innerHTML =
      card('Attendance score', 'completed shifts', '<div data-r50att>' + '' + '</div>') +
      card('Time off balance', 'Allowance ' + year, '<div data-r50bal></div>') +
      card('Availability', 'hours each rep can work, Cairo time', '<div data-r50avail></div>') +
      card('Handover notes', 'what the last rep left for the next', '<div data-r50notes></div>') +
      '<p class="p-empty" id="r50Msg" role="status"></p>';

    host.addEventListener('change', async e => {
      if (e.target.matches('[data-r50attdays]')) { att = +e.target.value; drawAttendance(); return; }
      if (e.target.matches('[data-r50allow]')) {
        const v = e.target.value === '' ? 0 : Math.max(0, Math.min(365, Math.round(+e.target.value * 2) / 2));
        const r = await safe(db().from('time_off_allowance').upsert({ user_id: e.target.dataset.r50allow, year, days: v, updated_at: new Date().toISOString() }, { onConflict: 'user_id,year' }));
        if (r.error) { say('r50Msg', errText(r, 'Couldn’t save the allowance.')); return; }
        drawBalance(); return;
      }
    });
    host.addEventListener('click', async e => {
      const d = e.target.closest('[data-r50hdel]'); if (!d) return;
      d.disabled = true; const r = await safe(db().from('shift_handover_notes').delete().eq('id', +d.dataset.r50hdel));
      if (r.error) { d.disabled = false; return; } drawNotes();
    });
    drawAttendance(); drawBalance(); drawAvailability(); drawNotes();
  }

  // ======================================================================
  // Member: T5 availability, T9 own time off balance, T15 handover notes. Added under My schedule.
  // ======================================================================
  async function memberPanels(host, el, ok){
    const uid = await uidNow();
    const year = new Date().getFullYear();
    const who = await people();
    const names = {}; who.forEach(p => names[p.user_id] = p.name);
    host.innerHTML = '<div class="r50-panels">' +
      card('My hours', 'when you can work, Cairo time', '<form class="px-form" id="r50AvForm" novalidate>' +
        f('Day', '<select name="weekday">' + DAYS.map((d, i) => opt(i, d)).join('') + '</select>') + f('From (Cairo)', '<input type="time" name="from" value="09:00" step="900" required>') +
        f('To (Cairo)', '<input type="time" name="to" value="17:00" step="900" required>') + f('Note (optional)', '<input type="text" name="note" maxlength="200">') +
        '<button class="p-btn" type="submit">Add these hours</button><p class="p-empty" id="r50AvMsg" role="status"></p></form><div data-r50myav></div>') +
      card('My time off balance ' + year, 'days this year', '<div data-r50mybal></div>') +
      card('Handover', 'leave a note for the next rep', '<form class="px-form" id="r50HoForm" novalidate>' +
        f('What the next rep needs to know', '<textarea name="body" rows="3" maxlength="1000" required></textarea>', 'px-wide') +
        '<button class="p-btn" type="submit">Save the note</button><p class="p-empty" id="r50HoMsg" role="status"></p></form><div data-r50notes></div>') + '</div>';

    async function drawMine(){
      const r = await safe(db().from('shift_availability').select('*').eq('user_id', uid).order('weekday').order('from_time'));
      if (!ok() || !host.isConnected) return;
      const sec = host.querySelector('[data-r50myav]'); if (!sec) return;
      if (r.error) { sec.innerHTML = failed(r.error); return; }
      sec.innerHTML = (r.data || []).length ? (r.data || []).map(x => '<div class="p-row"><span>' + esc(DAYS[x.weekday]) + ' · ' + esc(hm(x.from_time)) + '–' + esc(hm(x.to_time)) + (x.note ? '<br><small>' + esc(x.note) + '</small>' : '') + '</span>' +
        '<button type="button" class="p-btn is-ghost" data-r50avdel="' + x.id + '">Remove</button></div>').join('') : empty('No hours sent yet.');
    }
    async function drawBal(){
      const r = await safe(db().rpc('portal_time_off_balance', { p_year: year }));
      if (!ok() || !host.isConnected) return;
      const sec = host.querySelector('[data-r50mybal]'); if (!sec) return;
      if (r.error) { sec.innerHTML = failed(r.error); return; }
      const mine = (r.data || []).find(x => x.bal_user === uid);
      sec.innerHTML = mine ? table(['Allowance', 'Taken', 'Pending', 'Left'], [tr([Number(mine.bal_allowance), Number(mine.bal_taken), Number(mine.bal_pending), '<b>' + Number(mine.bal_left) + '</b>'])]) :
        empty('Amr has not set your allowance for ' + year + ' yet.');
    }
    async function drawNotes(){
      const r = await safe(db().from('shift_handover_notes').select('id,shift_on,author_id,body,created_at').order('created_at', { ascending: false }).limit(15));
      if (!ok() || !host.isConnected) return;
      const sec = host.querySelector('[data-r50notes]'); if (!sec) return;
      if (r.error) { sec.innerHTML = failed(r.error); return; }
      const list = r.data || [];
      sec.innerHTML = list.length ? list.map(x => '<div class="p-row"><span><b>' + esc(names[x.author_id] || 'Someone') + '</b> · ' + esc(fmtDay(x.shift_on)) + ' · ' + esc(fmtTime(x.created_at, 'Africa/Cairo')) + ' Cairo<br><small class="r50-note">' + esc(x.body) + '</small></span></div>').join('') : empty('No notes yet.');
    }

    host.querySelector('#r50AvForm').addEventListener('submit', async e => {
      e.preventDefault();
      const fm = e.target, wd = +fm.weekday.value, a = fm.from.value, b = fm.to.value;
      if (!a || !b) return say('r50AvMsg', 'Pick the start and the end.');
      if (b <= a) return say('r50AvMsg', 'The end is before the start.');
      const r = await safe(db().from('shift_availability').insert({ user_id: uid, weekday: wd, from_time: a, to_time: b, note: fm.note.value.trim() || '' }));
      if (r.error) return say('r50AvMsg', errText(r, 'Couldn’t save those hours.'));
      fm.note.value = ''; drawMine();
    });
    host.addEventListener('click', async e => {
      const d = e.target.closest('[data-r50avdel]'); if (!d) return;
      d.disabled = true; const r = await safe(db().from('shift_availability').delete().eq('id', +d.dataset.r50avdel));
      if (r.error) { d.disabled = false; return; } drawMine();
    });
    host.querySelector('#r50HoForm').addEventListener('submit', async e => {
      e.preventDefault();
      const fm = e.target, text = fm.body.value.trim();
      if (!text) return say('r50HoMsg', 'Write the note first.');
      const r = await safe(db().from('shift_handover_notes').insert({ author_id: uid, body: text, shift_on: ymdCairo(new Date()) }));
      if (r.error) return say('r50HoMsg', errText(r, 'Couldn’t save the note.'));
      fm.body.value = ''; say('r50HoMsg', 'Saved.'); drawNotes();
    });
    drawMine(); drawBal(); drawNotes();
  }

  // Member Schedule page (extras-core) keeps its own content; the Round 50 panels go under it.
  const orig = V.schedule && V.schedule.open;
  if (V.schedule && orig) {
    V.schedule.open = async function(el, ok){
      await orig.call(this, el, ok);
      if (PX.isOwner()) return;   // Amr's page is drawn by PortalAdmin.schedule above
      if (!ok()) return;
      const host = el.querySelector('.px-body'); if (!host) return;
      const wrap = document.createElement('div'); wrap.className = 'r50-member'; host.appendChild(wrap);
      await memberPanels(wrap, el, ok);
    };
  }
  window.R50 = { schedule, memberPanels, ownerPanels };
})();
