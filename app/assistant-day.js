// Atlas "My day" helpers (Dec 16 2026). Amr only, plugged into assistant-helpers2.js after part 3.
//   The Worker-side usefulness ideas 21 to 30: morning plan (read aloud), end-of-day wrap, promises from his chats,
//   deal to-do chain, meeting notes, study planner, goal check, ask my files and page watch.
//   Anything that saves (reminders, tasks, study blocks, a watched page) waits for Confirm. Nothing here sends,
//   posts or pays. Kept in its own file so the page changes from the other Atlas work stay apart.
(function(){
  'use strict';
  const X = window.AtlasHelpers2; if (!X) return;
  let A = null, C = null, H = null;
  const S = { loaded:{}, edits:{} };
  const e = s => C.esc(s), t = s => C.tr(s);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const out = id => H.out[id] || null;

  const LAB = { plan:'Morning plan', wrap:'Day wrap', promises:'Promises from chats', dealsteps:'Deal to-do chain', meeting:'Meeting notes', study:'Study planner',
    goalcheck:'Goal check', askfiles:'Ask my files', watch:'Page watch' };
  const HINT = {
    plan:'Your day from your tasks, reminders, shift, study blocks, deal follow-ups and goals. Say "plan my day" in chat or voice for the same thing. Your Google Calendar joins in once you set up the Google sign-in.',
    wrap:'What you got done today and what is waiting tomorrow, from your portal. Say "wrap up my day" in chat for the same thing.',
    promises:'Things you said you would do in your chats this past week ("I\'ll send it Friday"). Tick the ones you want a reminder for and press Confirm. A bell also rings on the day they are due.',
    dealsteps:'Pick a deal and Atlas lays out its next steps with dates for its stage. Tick the steps you want and press Confirm to add them to your Tasks page.',
    meeting:'Paste your meeting notes or upload a recording. Atlas writes the summary, the decisions, the actions and a follow-up for you to send yourself. Tick actions to add them as tasks.',
    study:'List the modules or lessons, one per line. Atlas spreads them over the days you pick, then adds them to your study planner when you press Confirm.',
    goalcheck:'Your goals checked against your Goals steps and Cash goals. It runs on its own every week too (see Settings).',
    askfiles:'Answers only from your own notes, courses, scripts and call transcripts, with the file each part came from.',
    watch:'Atlas checks a public page on a schedule and rings the portal bell when it changes. Bank, payment and password sites are never opened.',
  };
  const AUTO = { promises:{}, dealsteps:{}, goalcheck:{}, watch:{} };

  // ---------- plug in
  const g = X.GROUPS.findIndex(x => x[0] === 'day');
  const GROUP = ['day', 'My day', [['plan', 'Plan'], ['wrap', 'Wrap'], ['promises', 'Promises'], ['meeting', 'Meeting'], ['dealsteps', 'Deal steps'], ['study', 'Study plan'], ['goalcheck', 'Goals'], ['askfiles', 'Ask files'], ['watch', 'Page watch']]];
  if (g >= 0) X.GROUPS[g] = GROUP; else X.GROUPS.splice(1, 0, GROUP);
  Object.assign(X.LAB, LAB);
  const base = { init:X.init, submit:X.submit, click:X.click, confirm:X.confirm, settingsHtml:X.settingsHtml, settingsBody:X.settingsBody, leave:X.leave || (() => {}) };
  X.init = function(api){ base.init(api); A = api; C = api.C; H = api.H; };
  const baseInput = X.input;
  X.input = function(el){ if (el.dataset.hxYkeep) { S.edits[el.dataset.hxYkeep] = el.value; return; } return baseInput(el); };
  X.leave = function(){ base.leave(); stopListen(); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (_) {} };

  // ---------- small pieces
  const btn = (k, v, label, cls) => A.b('data-hx-y' + k + '="' + e(v) + '"', label, cls || 'as-link');
  const busyNote = id => H.busy[id] ? '<p class="as-none">' + e(t('Loading…')) + '</p>' : '';
  const confirmHere = ref => H.confirm && H.confirm.kind === 'hday' && H.confirm.ref === ref ? A.confirmBox() : '';
  const plain = (id, r) => '<div class="am-reph"><b translate="no">' + e(r.title || '') + '</b>' + A.copyBtn('out:' + id) + '</div>' + A.pre(r.body || '') + (r.note ? '<p class="am-hint">' + e(r.note) + '</p>' : '');
  const safe = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch (_) { return ''; } };
  const kept = k => e(S.edits[k] || '');
  const area = (name, rows, max, id, req) => '<textarea name="' + name + '" id="' + id + '" data-hx-ykeep="' + id + '" rows="' + rows + '" maxlength="' + max + '"' + (req ? ' required' : '') + '>' + kept(id) + '</textarea>' + (SR ? '<div class="as-itm">' + btn('mic', id, S.listening === id ? 'Stop listening' : 'Speak') + '</div>' : '');
  const sel = (name, opts, cur) => '<select class="as-sel" name="' + name + '">' + opts.map(o => '<option value="' + e(o[0]) + '"' + (String(cur == null ? '' : cur) === String(o[0]) ? ' selected' : '') + '>' + e(t(o[1])) + '</option>').join('') + '</select>';
  function autoRun(id){ if (!AUTO[id] || S.loaded[id]) return; S.loaded[id] = true; setTimeout(() => A.run(id, Object.assign({}, AUTO[id])), 0); }
  const hm12 = hm => { const [h, m] = String(hm).split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const fmtDay = d => { try { return new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US', { timeZone:'UTC', weekday:'short', month:'short', day:'numeric' }).format(new Date(d + 'T12:00:00Z')); } catch (_) { return d; } };

  // ---------- views
  X.views.plan = () => A.hint(HINT.plan) + '<form class="as-add as-iform" data-h-form="y:plan">' + A.go('Plan my day', 'plan') + '</form>' + A.resultBox('plan') + A.recent('plan', 3);
  X.extra.plan = r => plain('plan', r) + (window.speechSynthesis && (r.speech || r.body) ? '<div class="as-itm">' + btn('say', 'plan', 'Read it aloud') + btn('hush', '1', 'Stop') + '</div>' : '');
  X.views.wrap = () => A.hint(HINT.wrap) + '<form class="as-add as-iform" data-h-form="y:wrap">' + A.go('Wrap my day', 'wrap') + '</form>' + A.resultBox('wrap') + A.recent('wrap', 3);
  X.extra.wrap = r => plain('wrap', r) + (window.speechSynthesis ? '<div class="as-itm">' + btn('say', 'wrap', 'Read it aloud') + '</div>' : '');

  X.views.promises = () => { autoRun('promises'); return A.hint(HINT.promises) + busyNote('promises') + A.resultBox('promises') + '<div class="as-itm">' + btn('run', 'promises', 'Look again') + '</div>'; };
  X.extra.promises = r => {
    if (r.done || r.skipped) return A.pre(r.body);
    const list = r.list || [];
    if (!list.length) return A.pre(r.body);
    return '<form class="as-add as-iform" data-h-form="y:promises"><p class="am-hint">' + e(t('Tick the ones to remind you about.')) + '</p><ul class="am-list">' + list.map(p =>
      '<li><label class="am-chk"><input type="checkbox" name="pick" value="' + e(p.key) + '"' + (p.due ? ' checked' : '') + '> <span translate="no">' + e(p.text) + '</span></label>' +
      '<p class="am-hint">' + e(t('Said')) + ' ' + e(fmtDay(p.said)) + ' · ' + (p.due ? e(t(p.late ? 'was due' : 'due')) + ' ' + e(fmtDay(p.due)) : e(t('no day given'))) + '</p>' +
      '<div class="as-itm">' + btn('skip', p.key, 'Not a promise, skip it') + '</div></li>').join('') + '</ul><div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Remind me')) + '</button></div></form>' + confirmHere('promises');
  };

  X.views.dealsteps = () => {
    autoRun('dealsteps');
    if (out('dealsteps') && out('dealsteps').deals) S.deals = out('dealsteps').deals;
    const list = S.deals || null;
    return A.hint(HINT.dealsteps) + (list ? (list.length ? '<form class="as-add as-iform" data-h-form="y:dealpick">' + A.field('Deal', sel('deal_id', list.map(d => [d.id, d.label + ' (' + d.stage + ')']), S.dealId)) + A.go('Show the steps', 'dealsteps') + '</form>'
      : '<p class="as-none">' + e(t('Your Deal CRM has no open deals.')) + '</p>') : busyNote('dealsteps')) + (out('dealsteps') && out('dealsteps').deals ? (H.err.dealsteps ? A.failNote(H.err.dealsteps) : '') : A.resultBox('dealsteps'));
  };
  X.extra.dealsteps = r => {
    if (r.saved || !(r.steps || []).length) return A.pre(r.body);
    return '<form class="as-add as-iform" data-h-form="y:dealadd"><b translate="no">' + e(r.deal.label) + '</b> <span class="am-hint">' + e(t(r.deal.stage)) + '</span><ul class="am-list">' + r.steps.map((s, i) =>
      '<li><label class="am-chk"><input type="checkbox" name="pick" value="' + i + '" checked> ' + e(t(s.title)) + '</label> <span class="am-hint">' + e(fmtDay(s.due)) + '</span></li>').join('') + '</ul>' +
      '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Add to my Tasks')) + '</button></div></form>' + confirmHere('dealsteps');
  };

  X.views.meeting = () => A.hint(HINT.meeting) + '<form class="as-add as-iform" data-h-form="y:meeting">' + A.field('Meeting notes', area('notes', 8, 20000, 'y-meeting-notes')) +
    A.field('Or a recording (optional)', '<input type="file" name="file" accept="audio/*,video/mp4,video/webm,.m4a,.mp3,.wav,.ogg,.webm,.mp4">') + A.go('Read the notes', 'meeting') + '</form>' + A.resultBox('meeting') + A.recent('meeting', 3);
  X.extra.meeting = r => {
    if (r.saved) return A.pre(r.body);
    const acts = r.actions || [];
    return plain('meeting', r) + (acts.length ? '<form class="as-add as-iform" data-h-form="y:meetadd"><b class="am-hint">' + e(t('Add actions to your Tasks')) + '</b><ul class="am-list">' + acts.map((a, i) =>
      '<li><label class="am-chk"><input type="checkbox" name="pick" value="' + i + '"' + (/^(me|i|amr|kyle)$/i.test(a.who) ? ' checked' : '') + '> <span translate="no">' + e(a.what) + '</span></label> <span class="am-hint" translate="no">' + e(a.who) + (a.due ? ' · ' + e(fmtDay(a.due)) : '') + '</span></li>').join('') +
      '</ul><div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Add to my Tasks')) + '</button></div></form>' + confirmHere('meeting') : '');
  };

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  X.views.study = () => A.hint(HINT.study) + '<form class="as-add as-iform" data-h-form="y:study">' + A.field('Subject', '<input class="am-in" name="subject" maxlength="40" value="' + e(S.subject || 'Acquisitions') + '">') +
    A.field('Modules or lessons (one per line)', '<textarea name="modules" rows="7" maxlength="12000" required data-hx-ykeep="y-study-modules">' + kept('y-study-modules') + '</textarea>') + A.field('Start on', '<input class="am-in" type="date" name="from" min="' + today() + '" value="' + today() + '">') +
    A.field('Minutes a session (blank uses your weekly target)', '<input class="am-in" type="number" name="minutes" min="10" max="300" step="5">') + A.field('Start time (optional)', '<input class="am-in" type="time" name="starts">') +
    '<p class="am-hint">' + e(t('Days off')) + '</p><div class="as-itm">' + DAYS.map(d => '<label class="am-chk"><input type="checkbox" name="skip" value="' + d + '"> ' + e(t(d)) + '</label>').join('') + '</div>' +
    A.go('Make the plan', 'study') + '</form>' + A.resultBox('study') + A.recent('study', 3);
  X.extra.study = r => r.saved ? A.pre(r.body) : plain('study', r) + ((r.slots || []).length ? '<div class="as-itm">' + btn('studyadd', '1', 'Add to my study planner', 'as-btn') + '</div>' + confirmHere('study') : '');

  X.views.goalcheck = () => { autoRun('goalcheck'); return A.hint(HINT.goalcheck) + busyNote('goalcheck') + A.resultBox('goalcheck') + '<div class="as-itm">' + btn('run', 'goalcheck', 'Check again') + btn('save', 'goalcheck', 'Save as a draft') + '</div>'; };

  X.views.askfiles = () => A.hint(HINT.askfiles) + '<form class="as-add as-iform" data-h-form="y:askfiles">' + A.field('Your question', area('q', 3, 1500, 'y-askfiles-q', true)) + A.go('Ask my files', 'askfiles') + '</form>' + A.resultBox('askfiles');
  X.extra.askfiles = r => plain('askfiles', r) + ((r.sources || []).length ? '<p class="am-hint"><b>' + e(t('From')) + '</b></p><ul class="am-list">' + r.sources.map(s => '<li translate="no">[' + e(s.n) + '] ' + e(s.title) + (safe(s.url) ? ' <a href="' + e(safe(s.url)) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open')) + '</a>' : '') + '</li>').join('') + '</ul>' : '') +
    (r.how === 'words' ? '<p class="am-hint">' + e(t('Found by matching words, since the meaning search isn\'t available right now.')) + '</p>' : '');

  X.views.watch = () => {
    autoRun('watch');
    const r = out('watch'), ws = (r && r.watches) || null;
    return A.hint(HINT.watch) + '<form class="as-add as-iform" data-h-form="y:watchadd">' + A.field('Page address', '<input class="am-in" type="url" name="url" required placeholder="https://" maxlength="1000">') +
      A.field('Name (optional)', '<input class="am-in" name="label" maxlength="120">') + A.field('Check every', sel('every_hours', [['1', '1 hour'], ['3', '3 hours'], ['6', '6 hours'], ['12', '12 hours'], ['24', '1 day'], ['168', '1 week']], '6')) +
      A.field('Tell me when it shows (optional)', '<input class="am-in" name="look_for" maxlength="200">') + '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Watch this page')) + '</button></div></form>' + confirmHere('watchadd') +
      (H.err.watch ? A.failNote(H.err.watch) : '') + (r && r.body ? '<p class="am-out">' + e(r.body) + '</p>' : '') + (r && r.check ? '<p class="am-out">' + e(r.check.error ? t('Couldn\'t read the page: ') + r.check.error : r.check.changed ? t('It changed since the last check.') : t('No change since the last check.')) + '</p>' : '') +
      (ws ? (ws.length ? '<section class="as-grp"><h3>' + e(t('Watched pages')) + '</h3><ul class="am-list">' + ws.map(w => '<li><div class="am-reph"><b translate="no">' + e(w.label) + '</b><span>' + e(t(w.active ? 'every' : 'paused')) + (w.active ? ' ' + e(w.every_hours) + ' ' + e(t('h')) : '') + '</span></div>' +
        (safe(w.url) ? '<p class="am-code"><a href="' + e(safe(w.url)) + '" target="_blank" rel="noopener noreferrer" translate="no">' + e(w.url) + '</a></p>' : '') +
        (w.look_for ? '<p class="am-hint">' + e(t('Looking for')) + ' "' + e(w.look_for) + '"</p>' : '') + (w.last_error ? '<p class="am-need">' + e(w.last_error) + '</p>' : '') +
        '<p class="am-hint">' + e(t('Last checked')) + ' ' + e(w.last_checked ? A.when(w.last_checked) : t('not yet')) + (w.last_change ? ' · ' + e(t('last change')) + ' ' + e(A.when(w.last_change)) : '') + '</p>' +
        '<div class="as-itm">' + btn('wcheck', w.id, 'Check now') + btn('wpause', w.id + ':' + (w.active ? '0' : '1'), w.active ? 'Pause' : 'Resume') + btn('wdel', w.id, 'Stop watching') + '</div>' + confirmHere('wdel:' + w.id) + '</li>').join('') + '</ul></section>'
        : '<p class="as-none">' + e(t('No pages watched yet.')) + '</p>') : busyNote('watch'));
  };

  // ---------- forms
  X.submit = async function(id, fd, val){
    if (!/^y:/.test(id)) return base.submit(id, fd, val);
    const k = id.slice(2);
    switch (k) {
      case 'plan': return A.run('plan', {});
      case 'wrap': return A.run('wrap', {});
      case 'askfiles': return A.run('askfiles', { q:String(fd.get('q') || '').trim() });
      case 'promises': {
        const keys = fd.getAll('pick'), list = (out('promises') && out('promises').list) || [], chosen = list.filter(p => keys.includes(p.key));
        if (!chosen.length) { H.note = t('Tick at least one first.'); return A.redraw(); }
        const hour = (H.settings && H.settings.remind_hour) || '15:00';
        H.confirm = { kind:'hday', ref:'promises', id:'promises', input:{ pick:keys }, head:'Set these reminders?', lines:chosen.map(p => p.text + ' (' + fmtDay(p.due && p.due >= today() ? p.due : today()) + ', ' + hm12(hour) + ')') };
        return A.redraw();
      }
      case 'dealpick': S.dealId = val('deal_id'); return A.run('dealsteps', { deal_id:val('deal_id') });
      case 'dealadd': {
        const r = out('dealsteps'), pick = fd.getAll('pick').map(Number); if (!r || !pick.length) { H.note = t('Tick at least one step.'); return A.redraw(); }
        H.confirm = { kind:'hday', ref:'dealsteps', id:'dealsteps', input:{ deal_id:r.deal.id, pick }, head:'Add these to your Tasks page?', lines:pick.map(i => r.steps[i] ? r.deal.label + ': ' + r.steps[i].title + ', ' + fmtDay(r.steps[i].due) : '').filter(Boolean) };
        return A.redraw();
      }
      case 'meeting': {
        const file = fd.get('file'); let notes = String(fd.get('notes') || '').trim();
        if (file && file.size) {
          if (file.size > 25e6) { H.err.meeting = t('Recordings can be 25 MB at most. Paste the notes instead, or send a shorter file.'); return A.redraw(); }
          H.busy.meeting = true; H.err.meeting = ''; H.note = t('Writing down the meeting…'); A.redraw();
          try { const tr = await A.call('/helpers/transcribe', file, true, { 'Content-Type':'application/octet-stream', 'x-file-name':encodeURIComponent(file.name || 'meeting.mp3'), 'x-file-type':file.type || 'audio/mpeg' }); notes = ((notes ? notes + '\n\n' : '') + (tr.text || '')).trim(); }
          catch (er) { H.busy.meeting = false; H.note = ''; H.err.meeting = er.message; return A.redraw(); }
          H.busy.meeting = false; H.note = '';
        }
        return A.run('meeting', { notes });
      }
      case 'meetadd': {
        const r = out('meeting'), pick = fd.getAll('pick').map(Number), tasks = pick.map(i => r && r.actions[i]).filter(Boolean).map(a => ({ what:a.what, due:a.due }));
        if (!tasks.length) { H.note = t('Tick at least one action.'); return A.redraw(); }
        H.confirm = { kind:'hday', ref:'meeting', id:'meeting', input:{ tasks }, head:'Add these to your Tasks page?', lines:tasks.map(x => x.what + (x.due ? ', ' + fmtDay(x.due) : '')) };
        return A.redraw();
      }
      case 'study': {
        S.subject = val('subject');
        const o = { subject:val('subject'), modules:String(fd.get('modules') || ''), from:val('from'), skip_days:fd.getAll('skip') };
        if (val('minutes')) o.minutes = +val('minutes'); if (val('starts')) o.starts = val('starts');
        S.studyIn = o; return A.run('study', o);
      }
      case 'watchadd': {
        const o = { op:'add', url:val('url'), label:val('label'), every_hours:+val('every_hours') || 6, look_for:val('look_for') };
        if (!safe(o.url)) { H.note = t('Type a full public address, starting with https://.'); return A.redraw(); }
        H.confirm = { kind:'hday', ref:'watchadd', id:'watch', input:o, head:'Watch this page?', lines:[o.label || o.url, t('Every') + ' ' + o.every_hours + ' ' + t('hours') + (o.look_for ? ', ' + t('looking for') + ' "' + o.look_for + '"' : '')] };
        return A.redraw();
      }
    }
    return false;
  };

  // ---------- buttons
  X.click = async function(k, v, el){
    if (!/^hxY/.test(k)) return base.click(k, v, el);
    switch (k) {
      case 'hxYrun': S.loaded[v] = true; return A.run(v, Object.assign({}, AUTO[v] || {}));
      case 'hxYsave': return A.run(v, Object.assign({}, AUTO[v] || {}, { save:true }));
      case 'hxYsay': { const r = out(v); if (r) say(r.speech || r.say || r.body); return; }
      case 'hxYhush': try { speechSynthesis.cancel(); } catch (_) {} return;
      case 'hxYmic': return toggleListen(v);
      case 'hxYskip': {
        try { await A.call('/helper', { id:'promises', input:{ op:'skip', key:v } }); } catch (er) { H.note = er.message; return A.redraw(); }
        return A.run('promises', {});
      }
      case 'hxYstudyadd': {
        const r = out('study'); if (!r || !(r.slots || []).length) return;
        H.confirm = { kind:'hday', ref:'study', id:'study', input:{ subject:r.subject, slots:r.slots }, head:'Add these study sessions to your planner?', lines:[r.subject + ': ' + r.slots.length + ' ' + t('sessions') + ', ' + fmtDay(r.slots[0].day) + ' ' + t('to') + ' ' + fmtDay(r.slots[r.slots.length - 1].day)] };
        return A.redraw();
      }
      case 'hxYwcheck': return watchOp({ op:'check', id:v });
      case 'hxYwpause': { const [id, on] = v.split(':'); return watchOp({ op:'pause', id, active:on === '1' }); }
      case 'hxYwdel': {
        const w = ((out('watch') && out('watch').watches) || []).find(x => x.id === v);
        H.confirm = { kind:'hday', ref:'wdel:' + v, id:'watch', input:{ op:'remove', id:v }, head:'Stop watching this page?', lines:[w ? w.label : ''] };
        return A.redraw();
      }
    }
  };
  async function watchOp(input){
    try { H.out.watch = await A.call('/helper', { id:'watch', input }); H.err.watch = ''; } catch (er) { H.err.watch = er.message; }
    A.redraw();
  }

  // ---------- Confirm
  X.confirm = async function(c){
    if (c.kind !== 'hday') return base.confirm(c);
    const r = await A.call('/helper', { id:c.id, input:Object.assign({}, c.input, { confirmed:true }) });
    H.out[c.id] = r;
    if (c.id === 'meeting' || c.id === 'study') S.edits[c.id === 'meeting' ? 'y-meeting-notes' : 'y-study-modules'] = '';
    if (!r.body) H.note = t('Saved.');
    A.loadDrafts();
  };

  // ---------- voice
  let rec = null;
  function say(text){
    try { if (!window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(text || '').slice(0, 2500)); u.lang = /[؀-ۿ]/.test(text) ? 'ar-EG' : 'en-US';
      const vv = speechSynthesis.getVoices().find(x => x.lang === u.lang); if (vv) u.voice = vv; speechSynthesis.speak(u); } catch (_) {}
  }
  function stopListen(){ try { rec && rec.stop(); } catch (_) {} rec = null; S.listening = null; }
  function toggleListen(target){
    if (!SR) return;
    if (S.listening === target) { stopListen(); return A.redraw(); }
    stopListen();
    const box = document.getElementById(target); if (!box) return;
    rec = new SR(); rec.lang = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US'; rec.interimResults = false; rec.continuous = true;
    rec.onresult = ev => { const said = Array.from(ev.results).slice(ev.resultIndex).map(r => r[0].transcript).join(' ').trim(); const b = document.getElementById(target); if (b && said) { b.value = (b.value ? b.value + ' ' : '') + said; S.edits[target] = b.value; } };
    rec.onerror = () => { stopListen(); H.note = t('The microphone didn’t work. Allow it for this site, or type instead.'); A.redraw(); };
    rec.onend = () => { if (S.listening === target) { S.listening = null; } };
    try { rec.start(); S.listening = target; } catch (_) { S.listening = null; }
    const b = document.querySelector('[data-hx-ymic="' + target + '"]'); if (b) b.textContent = t(S.listening ? 'Stop listening' : 'Speak');
  }

  // ---------- settings
  X.settingsHtml = s => {
    const chk = (n, v, label) => '<label class="am-chk"><input type="checkbox" name="' + n + '"' + (v ? ' checked' : '') + '> ' + e(t(label)) + '</label>';
    const tm = (n, label, def) => A.field(label, '<input class="am-in" type="time" name="' + n + '" value="' + e(s[n] || def) + '">');
    return base.settingsHtml(s) + '<h3 class="am-hint"><b>' + e(t('My day')) + '</b></h3>' +
      chk('plan_on', s.plan_on === true, 'Morning plan on its own (your 3:30 PM briefing already covers the day)') + tm('plan_time', 'Morning plan time', '15:30') +
      chk('wrap_on', s.wrap_on === true, 'End-of-day wrap on its own') + tm('wrap_time', 'Wrap time', '01:15') +
      chk('promises_on', s.promises_on !== false, 'Bell when something you said you\'d do is due') + tm('promises_time', 'Promise check time', '15:45') + tm('remind_hour', 'Reminder time for promises', '15:00') +
      chk('goalcheck_on', s.goalcheck_on !== false, 'Weekly goal check') + A.field('Goal check day', sel('goalcheck_dow', DAYS.map(d => [d, d]), s.goalcheck_dow || 'Sun')) + tm('goalcheck_time', 'Goal check time', '20:30');
  };
  X.settingsBody = (fd, val, body) => {
    base.settingsBody(fd, val, body);
    for (const k of ['plan_on', 'wrap_on', 'promises_on', 'goalcheck_on']) body[k] = !!fd.get(k);
    for (const k of ['plan_time', 'wrap_time', 'promises_time', 'remind_hour', 'goalcheck_time', 'goalcheck_dow']) if (val(k)) body[k] = val(k);
  };
})();
