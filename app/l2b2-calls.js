// Lane 2 batch 2: calling. On the queue (through window.L2Queue, called by r28-calls.js): heat score, best time to call,
// call history across reps, script A/B opening, talk and hold time, spoken notes, do-not-call reason.
// Also: #callstats (answers by hour, streaks and bests, script test results, do-not-call report), a callback calendar
// on #callbacks and a state map for now and the next hour on #callhours.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, fmtTime, num, plural, card, empty, failed, pill, f, opt, table, tr, errText, STATE_TZ } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (T().toast) T().toast(t); };
  const CAIRO = 'Africa/Cairo';
  const TALKED = ['Callback', 'Not interested', 'Interested', 'Appointment set'];
  const REASONS = { asked:'Asked not to be called', wrong_number:'Wrong number', registry:'On the registry', attorney:'From an attorney', other:'Other' };
  const hourName = h => (h % 12 || 12) + ' ' + (h < 12 ? 'AM' : 'PM');
  const hourIn = (tz, at) => +new Intl.DateTimeFormat('en-US', { timeZone:tz, hour:'numeric', hourCycle:'h23' }).format(at) % 24;
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const secs = v => { const m = /^\s*(\d{1,4})(?::([0-5]?\d))?\s*$/.exec(v || ''); return m ? Math.min(86400, m[2] === undefined ? +m[1] * 60 : +m[1] * 60 + +m[2]) : null; };
  const when = at => fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at);

  // ---- the queue ----
  const Q = { lead:null, st:'', note:'', talk:'', hold:'', start:0, holdAt:0, held:0, reason:'asked', variant:null, test:null, testAt:0 };
  const reset = lead => Object.assign(Q, { lead, note:'', talk:'', hold:'', start:0, holdAt:0, held:0, reason:'asked' });
  async function activeTest(){
    if (Date.now() - Q.testAt < 120000) return Q.test;
    const r = await safe(db().from('portal_script_tests').select('*').eq('active', true).limit(1));
    Q.test = (r.data || [])[0] || null; Q.testAt = Date.now();
    return Q.test;
  }
  function heat(r, stacks){
    let score = 0; const why = [];
    if (r.outcome === 'Interested') { score += 3; why.push('showed interest'); }
    if (r.outcome === 'Callback') { score += 3; why.push('asked for a callback'); }
    if (r.outcome === 'Appointment set') { score += 2; why.push('booked before'); }
    if (stacks > 1) { score += 2; why.push('on more than one list'); }
    if (!r.outcome) { score += 1; why.push('never called'); }
    if (r.no_answers >= 3) { score -= 1; why.push('several no-answers'); }
    if (r.outcome === 'Not interested') { score -= 2; why.push('said no last time'); }
    return { level:score >= 3 ? 'Hot' : score >= 1 ? 'Warm' : 'Cold', why };
  }
  // best hour in the seller's own time, from answered calls in the same state (needs a few calls first)
  function bestHour(rows, tz){
    const by = {};
    (rows || []).forEach(x => {
      const d = new Date(); d.setUTCHours(x.utc_hour, 30, 0, 0);
      const h = hourIn(tz, d); if (h < 8 || h >= 21) return;
      const e = by[h] || (by[h] = { calls:0, answered:0 }); e.calls += x.calls; e.answered += x.answered;
    });
    const ok = Object.entries(by).filter(([, e]) => e.calls >= 3 && e.answered).sort((a, b) => b[1].answered / b[1].calls - a[1].answered / a[1].calls);
    return ok.length ? { h:+ok[0][0], rate:Math.round(ok[0][1].answered / ok[0][1].calls * 100), calls:ok[0][1].calls } : null;
  }
  // talk time runs from the tap on Call until you come back to log it (or end a hold), minus time on hold
  function clockTimes(){
    const held = Q.held + (Q.holdAt ? Date.now() - Q.holdAt : 0);
    Q.talk = mmss(Math.max(0, Math.round((Date.now() - Q.start - held) / 1000))); Q.hold = held ? mmss(Math.round(held / 1000)) : '';
    const t = document.querySelector('[data-l2q="talk"]'), h = document.querySelector('[data-l2q="hold"]');
    if (t) t.value = Q.talk; if (h) h.value = Q.hold;
  }
  const holdBtn = () => '<button type="button" class="p-btn is-ghost l2c-hold" data-l2hold aria-pressed="' + !!Q.holdAt + '">' + (Q.holdAt ? 'Back from hold' : 'On hold') + '</button>';
  async function after(body, r, S){
    const box = body.querySelector('.r28-lead'); if (!box || !r) return;
    if (Q.lead !== r.id) reset(r.id);
    const st = String(r.state || (S.list && S.list.state) || '').toUpperCase(), tz = STATE_TZ[st];
    const extra = document.createElement('div'); extra.className = 'l2c-extra';
    const calls = box.querySelector('.r28-calls'); if (calls) calls.before(extra); else box.appendChild(extra);
    const h = heat(r, S.stack && S.stack[r.id]);
    extra.innerHTML = '<p>' + pill({ Hot:'Hot lead', Warm:'Warm lead', Cold:'Cold lead' }[h.level], h.level === 'Hot' ? 'ok' : h.level === 'Cold' ? 'plain' : '') + (h.why.length ? ' <small class="p-hint">' + h.why.map(esc).join(' · ') + '</small>' : '') + '</p>';
    if (Q.start && calls) calls.insertAdjacentHTML('afterend', holdBtn());
    const out = box.querySelector('.r28-out');
    if (out) outcomeExtras(out);
    const [test, hist, hours] = await Promise.all([activeTest(), safe(db().rpc('l2_lead_history', { p_lead:r.id })), tz ? safe(db().rpc('l2_answer_hours', { p_state:st })) : Promise.resolve({})]);
    if (!extra.isConnected) return;
    const best = tz && bestHour(hours.data, tz);
    if (best) extra.insertAdjacentHTML('beforeend', '<p class="p-hint">Best time to call: around ' + hourName(best.h) + ' their time. ' + best.rate + '% of ' + plural(best.calls, 'call') + ' were answered at that hour.</p>');
    Q.variant = test ? (r.id % 2 ? 'a' : 'b') : null;
    if (test) extra.insertAdjacentHTML('beforeend', '<div class="l2c-script"><b>Opening to use (' + Q.variant.toUpperCase() + ')</b><p>' + esc(test[Q.variant + '_body']) + '</p></div>');
    const past = hist.data || [];
    if (past.length) extra.insertAdjacentHTML('beforeend', '<details class="l2c-hist"><summary>' + plural(past.length, 'earlier call') + '</summary><ul>' + past.map(x => '<li><b>' + esc(x.outcome) + '</b> <small>' + esc(x.who + ' · ' + when(x.at)) + (x.talk_sec ? ' · ' + mmss(x.talk_sec) : '') + '</small>' + (x.note ? '<span>' + esc(x.note) + '</span>' : '') + '</li>').join('') + '</ul></details>');
  }
  function outcomeExtras(out){
    if (Q.start && !Q.talk) clockTimes();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const wrap = document.createElement('div'); wrap.className = 'l2c-after';
    wrap.innerHTML = '<div class="l2c-row">' + f('Talk time (min:sec)', '<input type="text" inputmode="numeric" data-l2q="talk" maxlength="8" value="' + esc(Q.talk) + '">') + f('Hold time (min:sec)', '<input type="text" inputmode="numeric" data-l2q="hold" maxlength="8" value="' + esc(Q.hold) + '">') + '</div>' +
      f('Call notes', '<textarea data-l2q="note" rows="3" maxlength="2000">' + esc(Q.note) + '</textarea>') +
      (SR ? '<button type="button" class="p-btn is-ghost" data-l2mic aria-pressed="false">Speak the note</button>' : '') +
      f('Reason, if you tap Do not call', '<select data-l2q="reason">' + ['asked', 'attorney', 'other'].map(k => opt(k, REASONS[k], Q.reason === k)).join('') + '</select>');
    out.querySelector('.r28-outgrid').before(wrap);
  }
  document.addEventListener('input', e => { const x = e.target.closest('[data-l2q]'); if (x) Q[x.dataset.l2q] = x.value; });
  let sr = null;
  document.addEventListener('click', e => {
    const call = e.target.closest('[data-r28call]');
    if (call) { Q.start = Date.now(); Q.held = 0; Q.holdAt = 0; Q.talk = ''; Q.hold = ''; const box = call.closest('.r28-calls');
      if (box && !box.parentNode.querySelector('[data-l2hold]')) box.insertAdjacentHTML('afterend', holdBtn());
      return; }
    const hold = e.target.closest('[data-l2hold]');
    if (hold) { if (Q.holdAt) { Q.held += Date.now() - Q.holdAt; Q.holdAt = 0; } else Q.holdAt = Date.now(); hold.setAttribute('aria-pressed', String(!!Q.holdAt)); hold.textContent = Q.holdAt ? 'Back from hold' : 'On hold'; if (!Q.holdAt && Q.start) clockTimes(); return; }
    const mic = e.target.closest('[data-l2mic]'); if (!mic) return;
    if (sr) { sr.stop(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    try {
      sr = new SR(); sr.continuous = true; sr.interimResults = false; sr.lang = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US';
      sr.onresult = ev => { const ta = document.querySelector('[data-l2q="note"]'); if (!ta) return; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) ta.value = (ta.value ? ta.value + ' ' : '') + ev.results[i][0].transcript.trim(); Q.note = ta.value.slice(0, 2000); };
      sr.onerror = () => toast('Allow the microphone to speak a note.');
      sr.onend = () => { sr = null; const b = document.querySelector('[data-l2mic]'); if (b) { b.textContent = 'Speak the note'; b.setAttribute('aria-pressed', 'false'); } };
      sr.start(); mic.textContent = 'Stop listening'; mic.setAttribute('aria-pressed', 'true');
    } catch(x) { sr = null; }
  });
  // after the outcome is saved: put the details on the history row that the database just made
  async function saved(r, outcome){
    if (sr) sr.stop();
    const patch = {};
    if (Q.lead === r.id) {
      const t = secs(Q.talk), h = secs(Q.hold);
      if (t != null) patch.talk_sec = t;
      if (h != null) patch.hold_sec = h;
      if (Q.note.trim()) patch.note = Q.note.trim().slice(0, 2000);
      if (Q.variant && Q.test) { patch.variant = Q.variant; patch.test_id = Q.test.id; }
    }
    const reason = Q.reason;
    if (outcome === 'Do not call' && r.phone && reason !== 'asked') await safe(db().rpc('dnc_add', { p_phone:r.phone, p_reason:reason, p_note:'From the calling queue' }));
    if (Object.keys(patch).length) {
      const row = await safe(db().from('portal_call_log').select('id').eq('lead_record_id', r.id).eq('user_id', uid()).order('at', { ascending:false }).limit(1));
      const id = ((row.data || [])[0] || {}).id;
      const x = id ? await safe(db().from('portal_call_log').update(patch).eq('id', id)) : { error:true };
      if (x.error && (patch.note || patch.talk_sec != null)) toast('The outcome is saved, but the note and times were not.');
    }
    reset(null);
  }
  window.L2Queue = { after, saved, heat, bestHour };

  // ---- #callstats ----
  V.callstats = { title:'Call insights', sec:'everyone', async open(el, ok){
    const owner = isOwner();
    const body = PX.page(el, 'Calls', 'Call insights', owner ? 'When sellers answer, how the team’s calling streaks look, which opening works better and why numbers went on the do-not-call list.' : 'When sellers answer your calls, your calling streak and your personal bests.');
    const S = { days:90 };
    async function load(){
      const since = new Date(Date.now() - S.days * 864e5).toISOString();
      const [log, shifts, tests, dnc] = await Promise.all([
        safe(db().from('portal_call_log').select('user_id,at,outcome,talk_sec,hold_sec,test_id,variant').gte('at', since).order('at', { ascending:false }).limit(5000)),
        safe(db().from('shifts').select('shift_date,dials,conversations,appointments').eq('user_id', uid()).order('shift_date', { ascending:false }).limit(1000)),
        owner ? safe(db().from('portal_script_tests').select('*').order('created_at', { ascending:false }).limit(20)) : Promise.resolve({}),
        owner ? safe(db().rpc('l2_dnc_report')) : Promise.resolve({})]);
      if (!ok()) return;
      if (log.error) { body.innerHTML = failed(log.error); return; }
      draw(log.data || [], shifts.data || [], tests.data || [], dnc.data || []);
    }
    const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '0%';
    function draw(log, shifts, tests, dnc){
      const hours = {};
      log.forEach(x => { const h = hourIn(CAIRO, new Date(x.at)); const e = hours[h] || (hours[h] = { n:0, ans:0, appt:0, na:0 }); e.n++; if (TALKED.includes(x.outcome)) e.ans++; if (x.outcome === 'Appointment set') e.appt++; if (x.outcome === 'No answer') e.na++; });
      const keys = Object.keys(hours).map(Number).sort((a, b) => a - b);
      const talked = log.filter(x => x.talk_sec), avg = talked.length ? Math.round(talked.reduce((a, x) => a + x.talk_sec, 0) / talked.length) : 0, held = log.reduce((a, x) => a + (x.hold_sec || 0), 0);
      let out = '<div class="px-tools">' + f('Period', '<select data-l2days>' + [[30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 12 months']].map(x => opt(x[0], x[1], x[0] === S.days)).join('') + '</select>') + '</div>';
      out += card('Answers by hour', 'Cairo time', keys.length ? table(['Hour', 'Calls', 'Answered', 'Answer rate', 'No answer', 'Appointments'], keys.map(h => tr([hourName(h), num(hours[h].n), num(hours[h].ans), pct(hours[h].ans, hours[h].n), num(hours[h].na), num(hours[h].appt)]))) +
        '<p class="p-hint">' + (talked.length ? 'Average talk time: ' + mmss(avg) + ' over ' + plural(talked.length, 'call') + '. Total hold time: ' + mmss(held) + '.' : 'Talk time shows here once you log it on the queue.') + '</p>' : empty('No calls logged yet. Save outcomes on the calling queue or your lead lists and they show here.'));
      // streaks and bests come from saved shifts
      const days = {};
      shifts.forEach(s => { const d = days[s.shift_date] || (days[s.shift_date] = { dials:0, conv:0, appt:0 }); d.dials += +s.dials || 0; d.conv += +s.conversations || 0; d.appt += +s.appointments || 0; });
      const called = Object.keys(days).filter(d => days[d].dials > 0).sort();
      let run = 0, longest = 0, prev = null;
      called.forEach(d => { run = prev && (new Date(d + 'T12:00') - new Date(prev + 'T12:00')) / 864e5 <= 3 ? run + 1 : 1; longest = Math.max(longest, run); prev = d; });
      const current = prev && (Date.now() - new Date(prev + 'T12:00')) / 864e5 <= 3.5 ? run : 0;
      const best = k => called.reduce((a, d) => days[d][k] > (a ? days[a][k] : 0) ? d : a, null);
      const tile = (v, label, sub) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + esc(label) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
      const bestTile = (k, label) => { const d = best(k); return tile(d ? num(days[d][k]) : '0', label, d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : ''); };
      out += card('Your streak and bests', '', '<div class="p-tiles">' + tile(current, 'Calling days in a row') + tile(longest, 'Longest streak') + bestTile('dials', 'Most dials in a day') + bestTile('conv', 'Most conversations in a day') + bestTile('appt', 'Most appointments in a day') + '</div><p class="p-hint">From your saved shifts. A gap of more than 3 days starts the streak again.</p>');
      if (owner) {
        const live = tests.find(t => t.active);
        out += card('Script test', live ? 'Running' : 'None running', (tests.length ? tests.map(t => {
          const side = v => { const r = log.filter(x => x.test_id === t.id && x.variant === v); const ans = r.filter(x => TALKED.includes(x.outcome)).length, appt = r.filter(x => x.outcome === 'Appointment set').length; return tr([v.toUpperCase(), esc(t[v + '_body'].slice(0, 160)), num(r.length), pct(ans, r.length), pct(appt, ans)]); };
          return '<h3>' + esc(t.name) + ' ' + (t.active ? pill('Running', 'ok') : '') + '</h3>' + table(['Side', 'Opening', 'Calls', 'Answer rate', 'Appointments from answers'], [side('a'), side('b')]) + (t.active ? '<button type="button" class="p-btn is-ghost" data-l2stop="' + t.id + '">Stop this test</button>' : '');
        }).join('') : '') + (live ? '' : '<form class="px-form" data-l2test novalidate>' + f('Test name', '<input type="text" name="name" maxlength="120">') + f('Opening A', '<textarea name="a" rows="3" maxlength="4000"></textarea>', 'px-wide') + f('Opening B', '<textarea name="b" rows="3" maxlength="4000"></textarea>', 'px-wide') +
          '<button type="submit" class="p-btn">Start the test</button></form>') + '<p class="p-hint">Half of the leads get opening A and half get B on the calling queue. The same lead always gets the same one.</p>');
        const months = [...new Set(dnc.map(x => x.month))];
        out += card('Do not call by reason', plural(dnc.reduce((a, x) => a + x.n, 0), 'number'), months.length ? table(['Month'].concat(Object.values(REASONS)), months.slice(0, 12).map(m => tr([esc(fmtDay(m + '-15', { month:'long', year:'numeric' }))].concat(Object.keys(REASONS).map(k => num((dnc.find(x => x.month === m && x.reason === k) || {}).n || 0)))))) : empty('No numbers on the list yet.'));
      }
      body.innerHTML = out;
    }
    body.addEventListener('change', e => { const d = e.target.closest('[data-l2days]'); if (d) { S.days = +d.value; load(); } });
    body.addEventListener('click', async e => { const b = e.target.closest('[data-l2stop]'); if (!b) return; b.disabled = true; const x = await safe(db().from('portal_script_tests').update({ active:false }).eq('id', +b.dataset.l2stop)); if (x.error) toast('Couldn’t save that. Try again.'); Q.testAt = 0; load(); });
    body.addEventListener('submit', async e => {
      const fm = e.target.closest('[data-l2test]'); if (!fm) return; e.preventDefault();
      const row = { name:fm.elements.name.value.trim(), a_body:fm.elements.a.value.trim(), b_body:fm.elements.b.value.trim() };
      if (!row.name || !row.a_body || !row.b_body) return toast('Fill in the name and both openings.');
      const x = await safe(db().from('portal_script_tests').insert(row));
      if (x.error) return toast(errText(x, 'Couldn’t save that. Try again.'));
      Q.testAt = 0; load();
    });
    await load();
  } };

  // ---- callback calendar on #callbacks ----
  async function calendar(el, ok){
    const wrap = el.querySelector('.p-wrap'); if (!wrap) return;
    const old = wrap.querySelector(':scope > .l2c-cal'); if (old) old.remove();
    const box = document.createElement('div'); box.className = 'l2c-cal'; wrap.appendChild(box);
    const r = await safe(db().from('callbacks').select('id,label,due_at,tz,note,user_id').is('done_at', null).order('due_at').limit(500));
    if (!ok() || !box.isConnected || r.error) return;
    const by = {};
    (r.data || []).forEach(c => { const d = isoDay(new Date(c.due_at)); (by[d] = by[d] || []).push(c); });
    const start = new Date(); start.setHours(12, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const days = Array.from({ length:28 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return isoDay(d); });
    const today = isoDay(new Date());
    let pick = by[today] ? today : days.find(d => d >= today && by[d]) || today;
    const late = (r.data || []).filter(c => isoDay(new Date(c.due_at)) < days[0]).length;
    const draw = () => {
      box.innerHTML = card('Callback calendar', 'Four weeks', '<div class="l2c-grid">' + days.map(d => '<button type="button" class="l2c-day' + (d === pick ? ' is-pick' : '') + (d === today ? ' is-today' : '') + (d < today ? ' is-past' : '') + '" data-l2day="' + d + '" aria-pressed="' + (d === pick) + '" aria-label="' + esc(fmtDay(d, { weekday:'long', month:'long', day:'numeric' })) + ', ' + plural((by[d] || []).length, 'callback') + '">' +
        '<small>' + esc(fmtDay(d, { weekday:'short' })) + '</small><span>' + +d.slice(8) + '</span>' + (by[d] ? '<b>' + by[d].length + '</b>' : '') + '</button>').join('') + '</div>' +
        '<h3>' + esc(fmtDay(pick, { weekday:'long', month:'long', day:'numeric' })) + '</h3>' + (by[pick] ? '<ul class="l2c-list">' + by[pick].map(c => '<li><b>' + esc(c.label) + '</b><small>' + esc(fmtTime(c.due_at) + ' your time · ' + fmtTime(c.due_at, c.tz) + ' their time') + (c.note ? ' · ' + esc(c.note) : '') + '</small></li>').join('') + '</ul>' : empty('No callbacks on this day.')) +
        (late ? '<p class="p-hint">' + plural(late, 'older callback') + ' still open in the list above.</p>' : ''));
    };
    box.addEventListener('click', e => { const b = e.target.closest('[data-l2day]'); if (b) { pick = b.dataset.l2day; draw(); } });
    draw();
  }

  // ---- state map on #callhours ----
  // tile positions: [column, row] on an 11 by 8 grid
  const MAP = { AK:[1,1], ME:[11,1], VT:[10,2], NH:[11,2], WA:[1,3], ID:[2,3], MT:[3,3], ND:[4,3], MN:[5,3], IL:[6,3], WI:[7,3], MI:[8,3], NY:[9,3], RI:[10,3], MA:[11,3],
    OR:[1,4], NV:[2,4], WY:[3,4], SD:[4,4], IA:[5,4], IN:[6,4], OH:[7,4], PA:[8,4], NJ:[9,4], CT:[10,4], CA:[1,5], UT:[2,5], CO:[3,5], NE:[4,5], MO:[5,5], KY:[6,5], WV:[7,5], VA:[8,5], MD:[9,5], DE:[10,5],
    AZ:[2,6], NM:[3,6], KS:[4,6], AR:[5,6], TN:[6,6], NC:[7,6], SC:[8,6], DC:[9,6], OK:[4,7], LA:[5,7], MS:[6,7], AL:[7,7], GA:[8,7], HI:[1,8], TX:[4,8], FL:[9,8] };
  async function map(el, ok){
    const wrap = el.querySelector('.p-wrap'); if (!wrap || !window.CallHours) return;
    const old = wrap.querySelector(':scope > .l2c-mapbox'); if (old) old.remove();
    const box = document.createElement('div'); box.className = 'l2c-mapbox'; const at = wrap.querySelector('.px-body'); wrap.insertBefore(box, at);
    const mine = {};
    const rec = await safe(db().from('lead_records').select('state').is('outcome', null).eq('dnc', false).eq('dup', false).is('recycle_on', null).limit(5000));
    (rec.data || []).forEach(x => { const s = String(x.state || '').toUpperCase(); if (s) mine[s] = (mine[s] || 0) + 1; });
    if (!ok() || !box.isConnected) return;
    let later = 0;
    const draw = () => {
      const t = new Date(Date.now() + later * 36e5);
      let open = 0, leads = 0;
      const tiles = Object.entries(MAP).map(([s, [c, r]]) => {
        const x = window.CallHours.check(s, t); if (!x) return '';
        if (x.ok) { open++; leads += mine[s] || 0; }
        return '<div class="l2c-st ' + (x.ok ? 'is-ok' : 'is-no') + '" data-c="' + c + '" data-r="' + r + '" title="' + esc(s + ' · ' + x.time + ' · ' + x.why) + '"><b>' + s + '</b><small>' + (x.ok ? 'Open' : 'Closed') + '</small>' + (mine[s] ? '<span>' + mine[s] + '</span>' : '') + '</div>';
      }).join('');
      box.innerHTML = card('Map of who you can call', plural(open, 'state') + ' open', '<div class="px-tools"><button type="button" class="p-btn' + (later ? ' is-ghost' : '') + '" data-l2later="0" aria-pressed="' + !later + '">Now</button><button type="button" class="p-btn' + (later ? '' : ' is-ghost') + '" data-l2later="1" aria-pressed="' + !!later + '">In 1 hour</button></div>' +
        '<div class="l2c-map" dir="ltr">' + tiles + '</div><p class="p-hint">The small number is how many of your leads in that state have not been called. ' + plural(leads, 'lead') + ' can be called ' + (later ? 'in an hour' : 'now') + '.</p>');
      box.querySelectorAll('.l2c-st').forEach(n => { n.style.gridColumn = n.dataset.c; n.style.gridRow = n.dataset.r; });
    };
    box.addEventListener('click', e => { const b = e.target.closest('[data-l2later]'); if (b) { later = +b.dataset.l2later; draw(); } });
    draw();
    const timer = setInterval(() => { if (!box.isConnected || !ok()) return clearInterval(timer); draw(); }, 60000);
  }
  // add the calendar and the map to their pages, leaving those pages as they are
  const wrapView = (name, extra) => {
    const v = V[name]; if (!v) return;
    V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) extra(el, ok || (() => true)); } });
  };
  wrapView('callbacks', calendar);
  wrapView('callhours', map);
})();
