// Atlas daily life helpers and agent mode (Dec 18 2026), ideas 15 to 20. Amr only, plugged into assistant-helpers2.js
//   after part 4. Gym and sleep tracker (the Routine tile, upgraded), habit streaks with the ones Atlas tracks on its own,
//   inbox triage (read only, waits for the Google sign-in) and agent mode (a goal Atlas works through on its own, then
//   lists every portal change for one Confirm). The money check's "what changed" lines come from the Atlas server.
//   Every save waits for Confirm. Nothing here sends, posts or pays. Kept in its own file so other Atlas work stays apart.
(function(){
  'use strict';
  const X = window.AtlasHelpers2; if (!X) return;
  let A = null, C = null, H = null;
  const L = { out:{}, busy:{}, err:{}, edits:{}, loaded:{}, agent:{ open:null, list:null, poll:null, pick:{} } };
  const e = s => C.esc(s), t = s => C.tr(s);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const notLive = msg => /^which helper\??$/i.test(String(msg || '').trim()) ? t('This one isn’t switched on yet on the Atlas server. It starts working once the server update goes live.') : msg;
  const confirmHere = ref => H.confirm && H.confirm.kind === 'life' && H.confirm.ref === ref ? A.confirmBox() : '';
  const btn = (k, v, label, cls) => A.b('data-hx-l' + k + '="' + e(v) + '"', label, cls || 'as-link');
  const busy = id => L.busy[id] ? '<p class="as-none">' + e(t('Loading…')) + '</p>' : '';
  const errNote = id => L.err[id] ? A.failNote(L.err[id]) : '';
  const fmtDay = d => { try { return new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US', { timeZone:'UTC', weekday:'short', month:'short', day:'numeric' }).format(new Date(d + 'T12:00:00Z')); } catch (_) { return d; } };
  async function ask(id, input, helper){
    L.busy[id] = true; L.err[id] = ''; A.redraw();
    try { L.out[id] = await A.call('/helper', { id:helper || id, input:input || {} }); } catch (er) { L.err[id] = notLive(er.message); }
    L.busy[id] = false; A.redraw();
    return L.out[id];
  }
  function once(id, input){ if (L.loaded[id]) return; L.loaded[id] = true; setTimeout(() => ask(id, input), 0); }

  // ---------- small look of its own (grid, streak chips)
  if (!document.getElementById('al-css')) {
    const st = document.createElement('style'); st.id = 'al-css';
    st.textContent = '.al-grid{width:100%;border-collapse:collapse;font-size:.85em;margin:.4em 0}.al-grid th,.al-grid td{padding:.3em .25em;text-align:center;border-bottom:1px solid rgba(127,127,127,.25)}' +
      '.al-grid th{font-weight:600;opacity:.8}.al-ok{color:#2e9d5b;font-weight:600}.al-miss{color:#d1495b}.al-plan{opacity:.6}.al-chips{display:flex;flex-wrap:wrap;gap:.35em;margin:.4em 0}' +
      '.al-chip{border:1px solid rgba(127,127,127,.35);border-radius:999px;padding:.2em .6em;font-size:.85em}.al-chip b{margin-inline-end:.25em}.al-acts li{display:flex;gap:.5em;align-items:flex-start}' +
      '.al-mail a{text-decoration:none}.al-st{font-size:.8em;opacity:.75}';
    document.head.appendChild(st);
  }

  // ---------- plug in: tiles and labels
  const LAB = { routine:'Gym and sleep tracker', habits:'Habit streaks', inbox:'Inbox triage', agent:'Agent mode' };
  for (const g of X.GROUPS) for (const h of g[2]) if (h[0] === 'routine') h[1] = 'Gym and sleep';
  const day = X.GROUPS.find(g => g[0] === 'day');
  if (day) { if (!day[2].some(h => h[0] === 'agent')) day[2].unshift(['agent', 'Agent mode']); if (!day[2].some(h => h[0] === 'inbox')) day[2].splice(2, 0, ['inbox', 'Inbox']); }
  else X.GROUPS.splice(1, 0, ['day', 'My day', [['agent', 'Agent mode'], ['inbox', 'Inbox']]]);
  const you = X.GROUPS.find(g => g[0] === 'you');
  if (you) { const i = you[2].findIndex(h => h[0] === 'routine'); if (i > 0) { const [r] = you[2].splice(i, 1); you[2].splice(Math.max(0, you[2].findIndex(h => h[0] === 'habits')), 0, r); } }
  Object.assign(X.LAB, LAB);

  const base = { init:X.init, submit:X.submit, click:X.click, input:X.input, confirm:X.confirm, settingsHtml:X.settingsHtml, settingsBody:X.settingsBody, leave:X.leave || (() => {}) };
  X.init = function(api){
    base.init(api); A = api; C = api.C; H = api.H;
    window.addEventListener('online', () => drainVoice());
    setTimeout(() => { drainVoice(); openFromLink(); }, 2000);
  };

  // ---------- phone app: voice notes recorded on atlas-note.html wait in this device's IndexedDB ("atlas-voice").
  //   Here Atlas writes each one out (/stt) and adds the words to his Library as a note. A clip that fails stays on the
  //   device and is tried again next time; it is never deleted unless it went to the Library.
  const VDB = 'atlas-voice', VST = 'clips';
  const vdb = () => new Promise((ok, no) => { const r = indexedDB.open(VDB, 1); r.onupgradeneeded = () => r.result.createObjectStore(VST, { keyPath:'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const vreq = (d, mode, fn) => new Promise((ok, no) => { const tx = d.transaction(VST, mode); const r = fn(tx.objectStore(VST)); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => no(tx.error); });
  let draining = false;
  async function drainVoice(){
    if (draining || !A || !navigator.onLine || !window.indexedDB) return;
    draining = true; let sent = 0;
    try {
      const d = await vdb();
      const clips = (await vreq(d, 'readonly', st => st.getAll())) || [];
      for (const c of clips.sort((a, b) => String(a.at).localeCompare(String(b.at)))) {
        if (!navigator.onLine || (c.tries || 0) >= 5 || !c.blob) continue;
        try {
          const r = await A.call('/stt', c.blob, true, { 'Content-Type':'application/octet-stream' });
          const words = String((r && r.text) || '').trim();
          if (!words) { await vreq(d, 'readwrite', st => st.put(Object.assign({}, c, { tries:(c.tries || 0) + 1, err:'heard nothing' }))); continue; }
          const when = new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }).format(new Date(c.at));
          const title = String(c.title || ('Voice note ' + when)).slice(0, 190);
          await A.call('/knowledge', { title, text:words.slice(0, 20000) + '\n\n(Voice note, ' + when + ')', kind:'text', tags:['note', 'voice'] });
          await vreq(d, 'readwrite', st => st.delete(c.id)); sent++;
        } catch (er) {
          await vreq(d, 'readwrite', st => st.put(Object.assign({}, c, { tries:(c.tries || 0) + 1, err:String(er.message || er).slice(0, 200) }))).catch(() => {});
          if (/sign-in ended|stopped/i.test(String(er.message))) break;
        }
      }
    } catch (_) { /* no storage here: nothing waits */ }
    finally { draining = false; }
    if (sent && H) { H.note = sent + ' ' + t(sent === 1 ? 'voice note went to your Library.' : 'voice notes went to your Library.'); if (A.redraw) A.redraw(); }
  }

  // ---------- phone app: home screen shortcuts open a helper straight away (?open=agent etc., see atlas.webmanifest)
  const OPENABLE = ['agent', 'inbox', 'routine', 'habits', 'notes'];
  function openFromLink(){
    let id = '';
    try { id = new URLSearchParams(location.search).get('open') || ''; } catch (_) {}
    if (!OPENABLE.includes(id)) return;
    try { const u = new URL(location.href); u.searchParams.delete('open'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (_) {}
    let n = 0;
    const go = () => {
      const box = document.getElementById('asSugs');
      if (!box) { if (++n < 40) setTimeout(go, 300); return; }
      const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.hopen = id;
      box.appendChild(b); b.click(); b.remove();
    };
    go();
  }
  X.input = function(el){ if (el.dataset.hxLkeep) { L.edits[el.dataset.hxLkeep] = el.type === 'checkbox' ? el.checked : el.value; return; } return base.input(el); };
  X.leave = function(){ base.leave(); stopPoll(); stopListen(); };

  // ---------- speak instead of typing, added to the box in place
  let rec = null, listening = null;
  function stopListen(){ try { rec && rec.stop(); } catch (_) {} rec = null; listening = null; }
  function toggleListen(target, el){
    if (!SR) return;
    if (listening === target) { stopListen(); if (el) el.textContent = t('Speak'); return; }
    stopListen();
    const box = document.getElementById(target); if (!box) return;
    rec = new SR(); rec.lang = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US'; rec.interimResults = false; rec.continuous = true;
    rec.onresult = ev => { const said = Array.from(ev.results).slice(ev.resultIndex).map(r => r[0].transcript).join(' ').trim(); const b = document.getElementById(target); if (b && said) { b.value = (b.value ? b.value + ' ' : '') + said; L.edits[target] = b.value; } };
    rec.onerror = () => { stopListen(); H.note = t('The microphone didn’t work. Allow it for this site, or type instead.'); A.redraw(); };
    rec.onend = () => { if (listening === target) listening = null; const b = document.querySelector('[data-hx-lmic="' + target + '"]'); if (b) b.textContent = t('Speak'); };
    try { rec.start(); listening = target; if (el) el.textContent = t('Stop listening'); } catch (_) { listening = null; }
  }
  const mic = target => SR ? btn('mic', target, listening === target ? 'Stop listening' : 'Speak') : '';
  const kept = k => e(L.edits[k] || '');

  // ======================================================================
  // 16. Gym and sleep tracker
  function grid(s){
    const cell = (v, cls) => '<td' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</td>';
    return '<table class="al-grid" translate="no"><thead><tr><th></th>' + s.grid.map(g => '<th>' + e(t(g.dow)) + '</th>').join('') + '</tr></thead><tbody>' +
      '<tr><th>' + e(t('Sleep')) + '</th>' + s.grid.map(g => g.sleep_hrs == null ? cell('·') : cell(e(g.sleep_hrs) + 'h', g.on_goal ? 'al-ok' : 'al-miss')).join('') + '</tr>' +
      '<tr><th>' + e(t('Bed')) + '</th>' + s.grid.map(g => g.bed == null ? cell('·') : cell(e(g.bed.replace(/:00 /, ' ').replace(' AM', 'a').replace(' PM', 'p')), g.late > 30 ? 'al-miss' : 'al-ok')).join('') + '</tr>' +
      '<tr><th>' + e(t('Gym')) + '</th>' + s.grid.map(g => g.gym_min ? cell(e(g.gym_min) + 'm', 'al-ok') : g.planned ? cell(g.day < today() ? '✕' : '○', g.day < today() ? 'al-miss' : 'al-plan') : cell('·')).join('') + '</tr></tbody></table>';
  }
  function chips(list){ return '<div class="al-chips">' + list.filter(Boolean).map(c => '<span class="al-chip"><b>' + e(c[0]) + '</b>' + e(t(c[1])) + '</span>').join('') + '</div>'; }
  X.views.routine = () => {
    once('routine', {});
    const r = L.out.routine, s = r && r.stats, q = L.out.parse;
    const nowLocal = () => { const p = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(new Date()); const g = k => p.find(x => x.type === k).value; return g('year') + '-' + g('month') + '-' + g('day') + 'T' + g('hour') + ':' + g('minute'); };
    return A.hint('Your sleep against your goal and bed time, and the gym against the days you planned, for the last 7 days. Type or say a line to log, like "slept 2:30 to 10:15, gym 50 min legs". Goals and gym days are in Settings.') +
      busy('routine') + errNote('routine') +
      (s && s.grid ? grid(s) + chips([
        s.sleep_streak > 1 ? [s.sleep_streak, 'nights on sleep goal'] : null,
        s.bed_streak > 1 ? [s.bed_streak, 'nights in bed on time'] : null,
        [s.gym_week + '/' + s.gym_target, 'gym this week'],
        s.gym_streak_weeks > 1 ? [s.gym_streak_weeks, 'weeks on gym goal'] : null,
        s.sleep_avg != null ? [s.sleep_avg + 'h', 'average sleep'] : null]) +
        (r.next ? '<p class="am-hint"><b>' + e(t('Next workout')) + ':</b> <span translate="no">' + e(r.next.focus + ', ' + r.next.minutes + ' min: ' + r.next.moves.join('; ') + '; ' + r.next.cardio) + '</span></p>' : '') +
        (s.planned_today && !s.gym_today ? '<p class="am-hint">' + e(t('Today is a gym day.')) + '</p>' : '') : '') +
      '<form class="as-add as-iform" data-h-form="l:quick">' + A.field('Log with one line', '<input class="am-in" id="l-quick" name="line" maxlength="400" data-hx-lkeep="l-quick" value="' + kept('l-quick') + '" placeholder="' + e(t('slept 2:30 to 10:15, gym 50 min legs')) + '">') +
      '<div class="as-addrow">' + mic('l-quick') + '<button type="submit" class="as-btn"' + (L.busy.parse ? ' disabled' : '') + '>' + e(t('Read it')) + '</button></div></form>' + errNote('parse') +
      (q && !(q.items || []).length ? '<p class="am-hint">' + e(q.body) + '</p>' : '') + confirmHere('track') +
      '<details class="am-hint"><summary>' + e(t('Log with times instead')) + '</summary>' +
        '<form class="as-add as-iform" data-h-form="l:sleep">' + A.field('Went to sleep (Cairo time)', '<input class="am-in" type="datetime-local" name="slept_at" required>') +
        A.field('Woke up (Cairo time)', '<input class="am-in" type="datetime-local" name="woke_at" required value="' + nowLocal() + '">') + '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Log sleep')) + '</button></div></form>' +
        '<form class="as-add as-iform" data-h-form="l:gym">' + A.field('Workout day', '<input class="am-in" type="date" name="day" value="' + today() + '" max="' + today() + '">') +
        A.field('Minutes', '<input class="am-in" type="number" name="minutes" min="1" max="600" value="60">') + A.field('Note (optional)', '<input class="am-in" name="note" maxlength="300">') +
        '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Log workout')) + '</button></div></form></details>' +
      '<div class="as-itm">' + btn('run', 'routine', 'Refresh') + btn('rsave', '1', 'Save as a draft') + '</div>' + A.recent('routine', 2);
  };
  const cairoIso = local => A.cairoToIso(local);

  // ======================================================================
  // 17. Habit streaks
  X.views.habits = () => {
    once('habits', {});
    const r = L.out.habits;
    const own = r && (r.habits || []).length ? '<ul class="am-list">' + r.habits.map(x => '<li><div class="am-reph"><b translate="no">' + (x.today ? '✓ ' : '') + e(x.name) + '</b><span>' + e(x.week) + ' / ' + e(x.of) + ' · ' + e(t('streak')) + ' ' + e(x.streak) + '</span></div>' +
      (!x.today ? '<div class="as-itm">' + btn('hdone', x.id, 'Done today') + '</div>' : '') + confirmHere('habit:' + x.id) + '</li>').join('') + '</ul>' : '';
    const auto = r && (r.auto || []).length ? '<h4 class="am-hint"><b>' + e(t('Tracked on their own')) + '</b></h4><ul class="am-list">' + r.auto.map(a => '<li><div class="am-reph"><b translate="no">' + (a.today ? '✓ ' : '') + e(t(a.name)) + '</b><span>' +
      e(a.streak ? a.streak + ' ' + t(a.unit === 'weeks' ? (a.streak === 1 ? 'week' : 'weeks') : (a.streak === 1 ? 'day' : 'days')) : t('not today yet')) + (a.best > a.streak ? ' · ' + t('best') + ' ' + a.best : '') + '</span></div></li>').join('') + '</ul>' +
      '<p class="am-hint">' + e(t('These come from what you already log: the pronunciation drill, study time, your sleep log, gym sessions and call goals.')) + '</p>' : '';
    return A.hint('Your habits with streaks, plus the ones Atlas tracks by itself. Tick one done for today and press Confirm. An evening nudge for what is left can be turned on in Settings.') +
      busy('habits') + errNote('habits') + (r ? (r.week != null ? '<p class="am-hint">' + e(t('Weekly score')) + ': ' + e(r.week + '%') + '</p>' : '') + own + (!own && r.body && !(r.habits || []).length ? '<p class="am-hint">' + e(t('You have no habits of your own yet. Add one below.')) + '</p>' : '') + auto : '') +
      '<details class="am-hint"' + (r && !(r.habits || []).length ? ' open' : '') + '><summary>' + e(t('Add a habit')) + '</summary><form class="as-add as-iform" data-h-form="l:hadd">' +
        A.field('Habit', '<input class="am-in" name="name" maxlength="80" required placeholder="' + e(t('Pronunciation practice 10 minutes')) + '">') +
        '<div class="am-chkrow">' + DAYS.map((d, i) => '<label class="am-chk"><input type="checkbox" name="days" value="' + i + '" checked> ' + e(t(d)) + '</label>').join(' ') + '</div>' +
        A.field('Or times a week (optional)', '<input class="am-in" type="number" name="per_week" min="1" max="7">') +
        '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Add it')) + '</button></div></form>' + confirmHere('hadd') + '</details>' +
      '<div class="as-itm">' + btn('run', 'habits', 'Refresh') + '</div>';
  };

  // ======================================================================
  // 18. Inbox triage
  const okMail = u => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === 'mail.google.com' ? x.href : ''; } catch (_) { return ''; } };
  X.views.inbox = () => {
    once('inbox', {});
    const r = L.out.inbox, g = r && r.groups;
    const list = (head, xs) => xs && xs.length ? '<h4 class="am-hint"><b>' + e(t(head)) + '</b> (' + xs.length + ')</h4><ul class="am-list al-mail">' + xs.map(x => '<li><div class="am-reph"><b translate="no">' + e(x.from) + '</b>' +
      (okMail(x.link) ? '<a class="as-link" href="' + e(okMail(x.link)) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open')) + '</a>' : '') + '</div><p class="am-hint" translate="no">' + e(x.subject) + (x.why ? ' · ' + e(x.why) : '') + '</p></li>').join('') + '</ul>' : '';
    return A.hint('Your inbox from the last two days, sorted into needs you, can wait and just for your information. It only reads: nothing is sent, labeled, archived or deleted. It runs by itself each afternoon too (see Settings).') +
      busy('inbox') + errNote('inbox') +
      (r ? r.ready === false ? '<p class="am-hint">' + e(r.body) + '</p>' : '<p class="am-hint">' + e((r.body || '').split('\n')[0]) + '</p>' + (g ? list('Needs you', g.now) + list('Can wait', g.later) + list('Just for your information', g.fyi) : '') +
        (r.ignored ? '<p class="am-hint">' + e(t('Some emails had text telling an assistant what to do. Atlas ignored it.')) + '</p>' : '') : '') +
      '<div class="as-itm">' + btn('run', 'inbox', 'Check again') + (r && r.ready ? btn('isave', '1', 'Save as a draft') : '') + '</div>';
  };

  // ======================================================================
  // 20. Agent mode
  const ST = { queued:'Waiting to start', running:'Working on it', waiting:'Ready for your Confirm', done:'Done', failed:'Stopped with an error', stopped:'Stopped' };
  function stopPoll(){ if (L.agent.poll) { clearInterval(L.agent.poll); L.agent.poll = null; } }
  function startPoll(id){
    stopPoll();
    L.agent.poll = setInterval(async () => {
      if (H.tab !== 'agent' || H.mode !== 'helper') return stopPoll();
      try { const r = await A.call('/helper', { id:'agent', input:{ id } }); L.agent.job = r.job; if (!/^(queued|running)$/.test(r.job.status)) { stopPoll(); loadJobs(); } A.redraw(); } catch (_) {}
    }, 6000);
  }
  async function loadJobs(){ try { const r = await A.call('/helper', { id:'agent', input:{} }); L.agent.list = r.jobs || []; L.err.agent = ''; } catch (er) { L.err.agent = notLive(er.message); L.agent.list = []; } A.redraw(); }
  async function openJob(id){
    L.agent.open = id; L.agent.pick = {}; A.redraw();
    try { const r = await A.call('/helper', { id:'agent', input:{ id } }); L.agent.job = r.job; (r.job.actions || []).forEach((_, i) => { L.agent.pick[i] = true; }); if (/^(queued|running)$/.test(r.job.status)) startPoll(id); } catch (er) { L.err.agent = notLive(er.message); }
    A.redraw();
  }
  const actLine = a => a.kind === 'task' ? t('Task') + ': ' + a.title + (a.due ? ', ' + fmtDay(a.due) : '') + (a.priority === 'high' ? ', ' + t('high priority') : '')
    : a.kind === 'reminder' ? t('Reminder') + ': ' + a.text + ', ' + fmtDay(a.at.slice(0, 10)) + ' ' + a.at.slice(11)
    : t('Planner block') + ': ' + a.title + ', ' + fmtDay(a.day) + ' ' + a.start + ' to ' + a.end;
  X.views.agent = () => {
    if (!L.loaded.agent) { L.loaded.agent = true; setTimeout(loadJobs, 0); }
    const j = L.agent.open && L.agent.job && L.agent.job.id === L.agent.open ? L.agent.job : null;
    const jobHtml = j ? '<section class="am-test"><div class="am-reph"><b translate="no">' + e(j.goal.slice(0, 140)) + '</b><span class="al-st">' + e(t(ST[j.status] || j.status)) + '</span></div>' +
      (/^(queued|running)$/.test(j.status) ? '<p class="as-none">' + e(t('Atlas is working through it. You can leave this page: it carries on and rings the bell when it is done.')) + '</p>' + btn('astop', j.id, 'Stop it') : '') +
      (j.result ? '<div translate="no">' + C.md(j.result) + '</div>' : '') + (j.check && j.check !== 'OK' ? '<p class="am-hint">' + e(t('Self-check')) + ': <span translate="no">' + e(j.check) + '</span></p>' : '') +
      ((j.actions || []).length ? '<h4 class="am-hint"><b>' + e(t(j.applied ? 'Changes saved' : 'Changes Atlas suggests')) + '</b></h4><ul class="am-list al-acts">' + j.actions.map((a, i) => '<li>' +
        (j.applied ? '<span>' + ((j.applied.pick || []).includes(i) ? '✓' : '·') + '</span>' : '<input type="checkbox" data-hx-lpick="' + i + '"' + (L.agent.pick[i] ? ' checked' : '') + ' aria-label="' + e(t('Include')) + '">') +
        '<span translate="no">' + e(actLine(a)) + '</span></li>').join('') + '</ul>' + (j.applied ? '' : btn('aapply', j.id, 'Save the ticked changes', 'as-btn') + confirmHere('agent:' + j.id)) : '') +
      '<div class="as-itm">' + btn('aback', '1', 'All jobs') + '</div></section>' : '';
    const list = L.agent.list;
    return A.hint('Give Atlas a goal. It plans, reads your portal and files, works through the steps on its own and checks its own work. It only asks at the end: its questions, and any tasks, reminders or planner blocks it suggests, which save only after you tick them and press Confirm. It never sends, posts or pays.') + errNote('agent') +
      (j ? jobHtml : '<form class="as-add as-iform" data-h-form="l:agent">' + A.field('Goal', '<textarea name="goal" id="l-agent" data-hx-lkeep="l-agent" rows="4" maxlength="2000" required placeholder="' + e(t('Plan my study week for module 4 around my shifts and add the sessions')) + '">' + kept('l-agent') + '</textarea>') +
        '<div class="as-addrow">' + mic('l-agent') + '<button type="submit" class="as-go"' + (L.busy.agent ? ' disabled' : '') + '>' + e(t(L.busy.agent ? 'Starting…' : 'Start')) + '</button></div></form>' +
        (list == null ? '<p class="as-none">' + e(t('Loading…')) + '</p>' : list.length ? '<h4 class="am-hint"><b>' + e(t('Recent jobs')) + '</b></h4><ul class="am-list">' + list.map(x => '<li><div class="am-reph"><b translate="no">' + e(x.goal.slice(0, 100)) + '</b><span class="al-st">' + e(t(ST[x.status] || x.status)) + ' · ' + e(A.when(x.started)) + '</span></div><div class="as-itm">' + btn('aopen', x.id, 'Open') + '</div></li>').join('') + '</ul>' : ''));
  };

  // ======================================================================
  // events
  X.submit = async function(id, fd, val){
    if (!/^l:/.test(id)) return base.submit(id, fd, val);
    switch (id.slice(2)) {
      case 'quick': {
        const line = val('line'); if (!line) return;
        const r = await ask('parse', { parse:line }, 'routine'), items = (r && r.items) || [];
        if (!items.length) return;
        H.confirm = { kind:'life', ref:'track', id:'routine', head:'Log these?', lines:items.map(x => x.label + (x.day !== today() ? ', ' + fmtDay(x.day) : '')), input:trackInput(items), after:() => { L.edits['l-quick'] = ''; L.out.parse = null; } };
        return A.redraw();
      }
      case 'sleep': {
        const s = cairoIso(val('slept_at')), w = cairoIso(val('woke_at'));
        if (!s || !w || w <= s) { H.note = t('Check the times: wake up must be after sleep.'); return A.redraw(); }
        const day = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date(w)), hrs = Math.round((Date.parse(w) - Date.parse(s)) / 36e5 * 10) / 10;
        H.confirm = { kind:'life', ref:'track', id:'routine', head:'Log this sleep?', lines:[C.fmtTime(new Date(s), 'Africa/Cairo') + ' ' + t('to') + ' ' + C.fmtTime(new Date(w), 'Africa/Cairo') + ' (' + hrs + ' ' + t('hours') + ')'], input:{ log_sleep:true, day, slept_at:s, woke_at:w } };
        return A.redraw();
      }
      case 'gym': {
        const g = { day:val('day') || today(), minutes:+val('minutes') || 60, note:val('note') };
        H.confirm = { kind:'life', ref:'track', id:'routine', head:'Log this workout?', lines:[fmtDay(g.day) + ', ' + g.minutes + ' ' + t('minutes') + (g.note ? ', ' + g.note : '')], input:{ log_gym:g } };
        return A.redraw();
      }
      case 'hadd': {
        const a = { name:val('name'), days:fd.getAll('days').map(Number), per_week:val('per_week') ? +val('per_week') : null };
        if (!a.name) return;
        H.confirm = { kind:'life', ref:'hadd', id:'habits', head:'Add this habit?', lines:[a.name + ', ' + (a.per_week ? a.per_week + ' ' + t('times a week') : a.days.length === 7 ? t('every day') : a.days.map(d => t(DAYS[d])).join(', '))], input:{ add:a } };
        return A.redraw();
      }
      case 'agent': {
        const goal = val('goal'); if (goal.length < 8) { H.note = t('Write the goal in a sentence or two.'); return A.redraw(); }
        L.busy.agent = true; L.err.agent = ''; A.redraw();
        try {
          const r = await A.call('/helper', { id:'agent', input:{ start:{ goal }, lang:document.documentElement.lang === 'ar' ? 'ar' : 'en' } });
          L.edits['l-agent'] = ''; L.busy.agent = false;
          A.call('/helper', { id:'agent', input:{ run:r.id } }).then(x => { if (L.agent.open === r.id) { L.agent.job = x.job; (x.job.actions || []).forEach((_, i) => { L.agent.pick[i] = true; }); stopPoll(); A.redraw(); } loadJobs(); }).catch(() => {});
          await openJob(r.id);
        } catch (er) { L.busy.agent = false; L.err.agent = notLive(er.message); A.redraw(); }
        return;
      }
    }
  };
  function trackInput(items){
    const o = {}, s = items.find(x => x.kind === 'sleep'), g = items.find(x => x.kind === 'gym');
    if (s) Object.assign(o, { log_sleep:true, day:s.day, slept_at:s.slept_at, woke_at:s.woke_at });
    if (g) o.log_gym = { day:g.day, minutes:g.minutes, note:g.note };
    return o;
  }
  X.click = async function(k, v, el){
    if (!/^hxL/.test(k)) return base.click(k, v, el);
    switch (k) {
      case 'hxLrun': return ask(v, {});
      case 'hxLrsave': return ask('routine', { save:true }).then(() => { H.note = t('Saved to Drafts.'); A.loadDrafts(); A.redraw(); });
      case 'hxLisave': return ask('inbox', { save:true }).then(() => { H.note = t('Saved to Drafts.'); A.loadDrafts(); A.redraw(); });
      case 'hxLmic': return toggleListen(v, el);
      case 'hxLhdone': {
        const h = ((L.out.habits && L.out.habits.habits) || []).find(x => x.id === v);
        H.confirm = { kind:'life', ref:'habit:' + v, id:'habits', head:'Mark this done for today?', lines:[h ? h.name : ''], input:{ check:{ id:v, day:today(), done:true } } };
        return A.redraw();
      }
      case 'hxLaopen': return openJob(v);
      case 'hxLaback': stopPoll(); L.agent.open = null; L.agent.job = null; loadJobs(); return A.redraw();
      case 'hxLastop': try { await A.call('/helper', { id:'agent', input:{ stop:v } }); } catch (er) { H.note = er.message; } return openJob(v);
      case 'hxLaapply': {
        const j = L.agent.job; if (!j) return;
        const pick = Object.keys(L.agent.pick).filter(i => L.agent.pick[i]).map(Number);
        if (!pick.length) { H.note = t('Tick at least one change.'); return A.redraw(); }
        H.confirm = { kind:'life', ref:'agent:' + j.id, id:'agent', head:'Save these changes?', lines:pick.map(i => actLine(j.actions[i])), input:{ apply:{ id:j.id, pick } }, after:r => { L.agent.job = r.job; loadJobs(); } };
        return A.redraw();
      }
    }
  };
  const inputBase2 = X.input;
  X.input = function(el){ if (el.dataset.hxLpick != null) { L.agent.pick[+el.dataset.hxLpick] = el.checked; return; } return inputBase2(el); };
  X.confirm = async function(c){
    if (c.kind !== 'life') return base.confirm(c);
    const r = await A.call('/helper', { id:c.id, input:Object.assign({}, c.input, { confirmed:true }) });
    if (c.id !== 'agent') L.out[c.id] = r;
    if (c.after) c.after(r);
    H.note = c.id === 'agent' ? r.body : t('Saved.');
    A.loadDrafts();
  };

  // ---------- settings
  X.settingsHtml = s => {
    let h = base.settingsHtml(s);
    if (s.gym_goal === 'fat loss') h = h.replace('<option value="fat_loss">', '<option value="fat_loss" selected>');
    const chk = (n, v, label) => '<label class="am-chk"><input type="checkbox" name="' + n + '"' + (v ? ' checked' : '') + '> ' + e(t(label)) + '</label>';
    const gd = s.gym_days || [];
    return h + '<h3 class="am-hint"><b>' + e(t('Gym, sleep and habits')) + '</b></h3>' +
      '<p class="am-hint">' + e(t('Gym days')) + '</p><div class="am-chkrow">' + DAYS.map(d => '<label class="am-chk"><input type="checkbox" name="gym_days" value="' + d + '"' + (gd.includes(d) ? ' checked' : '') + '> ' + e(t(d)) + '</label>').join(' ') + '</div>' +
      A.field('Study minutes that count for the study streak', '<input class="am-in" type="number" name="study_min" min="5" max="600" value="' + e(s.study_min || 20) + '">') +
      chk('habits_nudge_on', s.habits_nudge_on === true, 'Evening nudge for habits still open') + A.field('Nudge time', '<input class="am-in" type="time" name="habits_nudge_time" value="' + e(s.habits_nudge_time || '23:00') + '">') +
      '<h3 class="am-hint"><b>' + e(t('Inbox triage')) + '</b></h3>' + chk('inbox_on', s.inbox_on !== false, 'Sort my inbox every afternoon (starts once Google is connected)') + A.field('Inbox time', '<input class="am-in" type="time" name="inbox_time" value="' + e(s.inbox_time || '15:40') + '">');
  };
  X.settingsBody = (fd, val, body) => {
    base.settingsBody(fd, val, body);
    body.gym_days = fd.getAll('gym_days').map(String);
    body.habits_nudge_on = !!fd.get('habits_nudge_on'); body.inbox_on = !!fd.get('inbox_on');
    for (const k of ['habits_nudge_time', 'inbox_time']) if (val(k)) body[k] = val(k);
    if (val('study_min') !== '') body.study_min = +val('study_min');
  };
})();
