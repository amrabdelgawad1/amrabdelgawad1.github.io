// Lane 2 batch 3, calling: caller number by area code, voicemail drops (#voicemails), text drafts after a call,
// missed callback cadence (#callbacks), team sprint (#sprint), script practice (#warmup), calling rules quiz (#rulesquiz).
// Load after l2b2-calls.js: it extends window.L2Queue.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, fmtTime, num, plural, card, empty, failed, pill, f, opt, table, tr, errText, STATE_TZ } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (T().toast) T().toast(t); };
  const oops = () => toast('Couldn’t save that. Try again.');
  const lead = () => isOwner() || ((T().me || {}).role === 'manager');
  const digits = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 && d[0] === '1' ? d.slice(1) : d; };
  const show = p => { const d = digits(p); return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : d; };
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e) { return null; } };
  const when = at => fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at);
  const TALKED = ['Callback', 'Not interested', 'Interested', 'Appointment set'];
  const recType = () => window.MediaRecorder && navigator.mediaDevices;

  async function playFile(path, host){
    const r = await db().storage.from('voicemails').createSignedUrl(path, 3600);
    if (r.error) return toast('Couldn’t open the file.');
    const a = document.createElement('audio'); a.controls = true; a.autoplay = true; a.src = r.data.signedUrl; host.replaceWith(a);
  }

  // ---- queue: number used, voicemail left, text draft ----
  const Q = { from:store('l2-from') || '', vm:'', text:null, at:0, numbers:[], vms:[], best:null };
  async function queueData(){
    if (Date.now() - Q.at < 120000) return;
    Q.at = Date.now();
    const [n, v, log] = await Promise.all([safe(db().from('portal_caller_numbers').select('*').eq('user_id', uid()).order('created_at')),
      safe(db().from('portal_voicemails').select('*').eq('active', true).order('created_at')),
      safe(db().from('portal_call_log').select('from_number,area_code,outcome').not('from_number', 'is', null).limit(5000))]);
    Q.numbers = n.data || []; Q.vms = v.data || []; Q.best = byArea(log.data || []);
  }
  // for each area code, the number with the best answer rate (at least 3 calls)
  function byArea(rows){
    const m = {};
    rows.forEach(x => { if (!x.area_code || !x.from_number) return; const a = m[x.area_code] || (m[x.area_code] = {}); const e = a[x.from_number] || (a[x.from_number] = { n:0, ans:0 }); e.n++; if (TALKED.includes(x.outcome)) e.ans++; });
    const out = {};
    Object.entries(m).forEach(([code, a]) => { const ok = Object.entries(a).filter(([, e]) => e.n >= 3).sort((x, y) => y[1].ans / y[1].n - x[1].ans / x[1].n); if (ok.length) out[code] = { number:ok[0][0], n:ok[0][1].n, rate:Math.round(ok[0][1].ans / ok[0][1].n * 100) }; });
    return out;
  }
  const DRAFTS = {
    'No answer':'Hi {name}, this is {me}. I tried to reach you about {address}. Is there a good time to talk? Reply STOP to opt out',
    'Left voicemail':'Hi {name}, this is {me}. I just left you a voicemail about {address}. Call or text me back when you can. Reply STOP to opt out',
    'Callback':'Hi {name}, this is {me}. Thanks for your time. I will call you back about {address} at the time we agreed. Reply STOP to opt out',
    'Interested':'Hi {name}, this is {me}. Good talking with you about {address}. I will send the next step shortly. Reply STOP to opt out',
    'Appointment set':'Hi {name}, this is {me}. Confirming our appointment about {address}. Reply STOP to opt out' };
  const base = window.L2Queue;
  if (base) window.L2Queue = Object.assign({}, base, {
    async after(body, r, S){
      const done = base.after(body, r, S);
      if (Q.text && !body.querySelector('.l2d-text')) textCard(body);
      if (!r) return done;
      await Promise.all([done, queueData()]);
      const box = body.querySelector('.r28-lead'); if (!box || !box.isConnected || box.querySelector('.l2d-q')) return;
      const calls = box.querySelector('.r28-calls'), code = digits(r.phone).slice(0, 3), best = Q.best && Q.best[code];
      const wrap = document.createElement('div'); wrap.className = 'l2d-q'; if (calls) calls.before(wrap); else box.appendChild(wrap);
      wrap.innerHTML = (Q.numbers.length ? f('I’m calling from', '<select data-l2from>' + opt('', 'Not saying', !Q.from) + Q.numbers.map(n => opt(n.number, (n.label ? n.label + ' ' : '') + show(n.number), Q.from === n.number)).join('') + '</select>') : '<p class="p-hint"><a href="#voicemails">Add the numbers you call from</a> to see which one gets answered in each area code.</p>') +
        (best ? '<p class="p-hint">For area ' + esc(code) + ', ' + esc(show(best.number)) + ' answered best: ' + best.rate + '% of ' + plural(best.n, 'call') + '.</p>' : '') +
        (Q.vms.length ? f('Voicemail drop left', '<select data-l2vm>' + opt('', 'None', true) + Q.vms.map(v => opt(v.id, v.title)).join('') + '</select>') + '<div data-l2vmbox></div>' : '');
    },
    async saved(r, outcome){
      await base.saved(r, outcome);
      const patch = {}, code = digits(r.phone).slice(0, 3);
      if (Q.from) patch.from_number = Q.from;
      if (code.length === 3) patch.area_code = code;
      if (Q.vm) patch.voicemail_id = +Q.vm;
      if (patch.from_number || patch.voicemail_id) {
        const row = await safe(db().from('portal_call_log').select('id').eq('lead_record_id', r.id).eq('user_id', uid()).order('at', { ascending:false }).limit(1));
        const id = ((row.data || [])[0] || {}).id;
        if (id) await safe(db().from('portal_call_log').update(patch).eq('id', id));
      }
      Q.vm = ''; Q.text = null;
      const phone = digits(r.phone), st = String(r.state || '').toUpperCase();
      if (DRAFTS[outcome] && phone.length === 10) {
        const me = String(((T().profile || {}).name || ((T().user || {}).user_metadata || {}).name || '')).split(' ')[0] || 'Amr';
        Q.text = { phone, st, who:r.owner_name || 'this lead', body:DRAFTS[outcome].replace('{name}', String(r.owner_name || 'there').split(/[\s,]+/)[0]).replace('{me}', me).replace('{address}', r.address || 'your property') };
      }
    } });
  function textCard(body){
    const t = Q.text, legal = window.CallHours && STATE_TZ[t.st] ? window.CallHours.check(t.st, new Date()) : null;
    const box = document.createElement('div'); box.className = 'l2d-text';
    box.innerHTML = card('Text follow-up draft', 'Not sent', '<p class="p-hint">To ' + esc(t.who) + ', ' + esc(show(t.phone)) + '. Change what you like. Nothing is sent from the portal.</p><textarea data-l2text rows="4" maxlength="600" aria-label="Text message">' + esc(t.body) + '</textarea>' +
      (legal && !legal.ok ? '<p class="p-hint">It is outside legal calling hours there now. Send it later.</p>' : '') +
      '<label class="r17-check"><input type="checkbox" data-l2ok' + (legal && !legal.ok ? ' disabled' : '') + '> I read it and this person may be texted</label><div class="px-tools"><button type="button" class="p-btn" data-l2sms disabled>Open in my phone’s messages</button><button type="button" class="p-btn is-ghost" data-l2nosms>Skip</button></div>');
    body.prepend(box);
    box.addEventListener('change', e => { if (e.target.matches('[data-l2ok]')) box.querySelector('[data-l2sms]').disabled = !e.target.checked; });
    box.addEventListener('input', e => { if (e.target.matches('[data-l2text]')) t.body = e.target.value; });
    box.addEventListener('click', async e => {
      if (e.target.closest('[data-l2nosms]')) { Q.text = null; box.remove(); return; }
      if (!e.target.closest('[data-l2sms]')) return;
      // check the do-not-call list right before the message app opens
      const d = await safe(db().rpc('dnc_check', { p_phone:t.phone }));
      if (d.error) return toast('Couldn’t check the do-not-call list. Try again.');
      if (d.data === true) return toast('This number is on the do-not-call list.');
      location.href = 'sms:+1' + t.phone + '?&body=' + encodeURIComponent(t.body);
      Q.text = null; box.remove();
    });
  }
  document.addEventListener('change', e => {
    if (e.target.matches('[data-l2from]')) { Q.from = e.target.value; store('l2-from', Q.from); }
    if (e.target.matches('[data-l2vm]')) {
      Q.vm = e.target.value;
      const host = e.target.closest('.l2d-q').querySelector('[data-l2vmbox]'), v = Q.vms.find(x => String(x.id) === Q.vm);
      host.innerHTML = !v ? '' : (v.script ? '<p class="l2d-pre">' + esc(v.script) + '</p>' : '') + (v.file_path ? '<button type="button" class="p-btn is-ghost" data-l2play="' + v.id + '">Play the recording</button>' : '');
    }
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-l2play]'); if (!b) return;
    const v = Q.vms.find(x => String(x.id) === b.dataset.l2play) || (PAGE.vms || []).find(x => String(x.id) === b.dataset.l2play); if (!v) return;
    await safe(db().from('portal_voicemail_plays').insert({ voicemail_id:v.id, user_id:uid() }));
    await playFile(v.file_path, b);
  });

  // ---- #voicemails: drops, their numbers, and the caller numbers ----
  const PAGE = { vms:[] };
  V.voicemails = { title:'Voicemail drops', sec:'everyone', async open(el, ok){
    const owner = isOwner();
    const body = PX.page(el, 'Calls', 'Voicemail drops', 'Voicemails to play or read after the beep, how often each was used and how many sellers were reached afterwards. Your calling numbers are here too.');
    let blob = null, rec = null;
    async function load(){
      const [v, s, n, log] = await Promise.all([safe(db().from('portal_voicemails').select('*').eq('active', true).order('created_at')), safe(db().rpc('l2_voicemail_stats')),
        safe(db().from('portal_caller_numbers').select('*').eq('user_id', uid()).order('created_at')), safe(db().from('portal_call_log').select('from_number,area_code,outcome').not('from_number', 'is', null).limit(5000))]);
      if (!ok()) return;
      if (v.error) { body.innerHTML = failed(v.error); return; }
      PAGE.vms = v.data || []; Q.at = 0; blob = null;
      const stats = s.data || [], nums = n.data || [], best = byArea(log.data || []);
      body.innerHTML = card('Library', plural(PAGE.vms.length, 'voicemail'), PAGE.vms.length ? PAGE.vms.map(x => { const t = stats.find(y => y.voicemail_id === x.id) || { plays:0, left_count:0, called_back:0 };
          return '<article class="l2d-vm"><h3>' + esc(x.title) + '</h3>' + (x.script ? '<p class="l2d-pre">' + esc(x.script) + '</p>' : '') +
            '<p class="p-hint">' + plural(t.plays, 'play') + ' · left ' + num(t.left_count) + ' · reached later ' + num(t.called_back) + (t.left_count ? ' (' + Math.round(t.called_back / t.left_count * 100) + '%)' : '') + '</p>' +
            (x.file_path ? '<button type="button" class="p-btn is-ghost" data-l2play="' + x.id + '">Play the recording</button> ' : '') + (owner ? '<button type="button" class="p-btn is-ghost" data-l2hide="' + x.id + '">Remove</button>' : '') + '</article>'; }).join('') : empty(owner ? 'No voicemails yet. Add the first one below.' : 'No voicemails yet.')) +
        (owner ? card('Add a voicemail', '', '<form class="px-form" data-l2vmform novalidate>' + f('Title', '<input type="text" name="title" maxlength="120">') + f('What it says', '<textarea name="script" rows="3" maxlength="2000"></textarea>', 'px-wide') +
          '<div class="px-wide px-tools">' + (recType() ? '<button type="button" class="p-btn is-ghost" data-l2rec>Record it</button>' : '') + '<label class="sc-f">Or pick an audio file<input type="file" name="file" accept="audio/*"></label></div><div class="px-wide" data-l2preview></div><button type="submit" class="p-btn">Save voicemail</button></form>') : '') +
        card('Numbers I call from', plural(nums.length, 'number'), (nums.length ? '<ul class="l2d-list">' + nums.map(x => '<li><span>' + esc((x.label ? x.label + ' ' : '') + show(x.number)) + '</span><button type="button" class="p-btn is-ghost" data-l2num="' + x.id + '">Remove</button></li>').join('') + '</ul>' : '') +
          '<form class="px-form" data-l2numform novalidate>' + f('Phone number', '<input type="tel" name="number" maxlength="20">') + f('Name for it (optional)', '<input type="text" name="label" maxlength="60">') + '<button type="submit" class="p-btn is-ghost">Add number</button></form>') +
        card('Best number by area code', owner ? 'Whole team' : 'Your calls', Object.keys(best).length ? table(['Area code', 'Number', 'Calls', 'Answer rate'], Object.entries(best).sort().map(([c, b]) => tr([esc(c), esc(show(b.number)), num(b.n), b.rate + '%']))) : empty('Pick the number you call from on the calling queue. After 3 calls to an area code it shows here.'));
    }
    body.addEventListener('click', async e => {
      const h = e.target.closest('[data-l2hide]'); if (h) { const x = await safe(db().from('portal_voicemails').update({ active:false }).eq('id', +h.dataset.l2hide)); if (x.error) return oops(); return load(); }
      const n = e.target.closest('[data-l2num]'); if (n) { const x = await safe(db().from('portal_caller_numbers').delete().eq('id', +n.dataset.l2num)); if (x.error) return oops(); return load(); }
      const r = e.target.closest('[data-l2rec]'); if (!r) return;
      if (rec) return rec.stop();
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio:true }); } catch(x) { return toast('Allow the microphone to record.'); }
      const chunks = [], m = new MediaRecorder(stream);
      m.ondataavailable = ev => chunks.push(ev.data);
      m.onstop = () => { stream.getTracks().forEach(t => t.stop()); rec = null; r.textContent = 'Record it';
        const type = (m.mimeType || 'audio/webm').split(';')[0]; blob = new File(chunks, 'vm.' + (type.includes('mp4') ? 'm4a' : 'webm'), { type });
        const p = body.querySelector('[data-l2preview]'); if (p) { p.innerHTML = '<audio controls></audio>'; p.firstChild.src = URL.createObjectURL(blob); } };
      m.start(); rec = m; r.textContent = 'Stop recording';
      setTimeout(() => { if (rec === m) m.stop(); }, 90000);
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const nf = e.target.closest('[data-l2numform]');
      if (nf) { const number = digits(nf.elements.number.value); if (number.length < 10) return toast('Type the full phone number.');
        const x = await safe(db().from('portal_caller_numbers').insert({ number, label:nf.elements.label.value.trim() || null })); if (x.error) return toast(errText(x, 'Couldn’t add it.')); return load(); }
      const vf = e.target.closest('[data-l2vmform]'); if (!vf) return;
      const title = vf.elements.title.value.trim(), script = vf.elements.script.value.trim() || null, file = blob || vf.elements.file.files[0];
      if (!title || (!script && !file)) return toast('Add a title and either the words or a recording.');
      let file_path = null;
      if (file) { if (file.size > 5 * 1024 * 1024) return toast('That file is over 5 MB.');
        file_path = Date.now().toString(36) + (file.name.match(/\.[A-Za-z0-9]{1,8}$/) || [''])[0].toLowerCase();
        const u = await db().storage.from('voicemails').upload(file_path, file, { contentType:file.type || 'audio/webm' }); if (u.error) return toast('Couldn’t upload the file. Try again.'); }
      const x = await safe(db().from('portal_voicemails').insert({ title, script, file_path })); if (x.error) return oops(); load();
    });
    await load();
  } };

  // ---- missed callbacks on #callbacks ----
  const DEFAULT_STEPS = [2, 24, 72, 168];
  async function steps(){
    const r = await safe(db().from('call_settings').select('value').eq('key', 'noshow_cadence').maybeSingle());
    const s = String((r.data || {}).value || '').split(',').map(Number).filter(n => n > 0 && n <= 2000);
    return s.length ? s : DEFAULT_STEPS;
  }
  const gap = h => h < 24 ? plural(h, 'hour') : plural(Math.round(h / 24), 'day');
  // move forward an hour at a time until it is legal to call there
  function legalFrom(at, st){
    let t = at;
    if (window.CallHours && STATE_TZ[st]) for (let i = 0; i < 96 && !window.CallHours.check(st, t).ok; i++) t = new Date(t.getTime() + 36e5);
    return t;
  }
  async function missed(el, ok){
    const wrap = el.querySelector('.p-wrap'); if (!wrap) return;
    const old = wrap.querySelector(':scope > .l2d-missed'); if (old) old.remove();
    const box = document.createElement('div'); box.className = 'l2d-missed'; wrap.appendChild(box);
    const [r, list] = await Promise.all([safe(db().from('callbacks').select('*').is('done_at', null).lt('due_at', new Date().toISOString()).order('due_at').limit(100)), steps()]);
    if (!ok() || !box.isConnected || r.error) return;
    const rows = r.data || [];
    box.innerHTML = card('Missed or unanswered', plural(rows.length, 'callback'), (rows.length ? '<ul class="l2d-list">' + rows.map(c => { const n = c.noshow_step || 0;
      return '<li><span><b>' + esc(c.label) + '</b><small>Was due ' + esc(when(c.due_at)) + (n ? ' · ' + plural(n, 'missed try', 'missed tries') : '') + '</small></span><button type="button" class="p-btn is-ghost" data-l2noshow="' + c.id + '">' + (n < list.length ? 'No answer, try again in ' + gap(list[n]) : 'No answer, close it') + '</button></li>'; }).join('') + '</ul>' : empty('Nothing is overdue.')) +
      '<p class="p-hint">Next tries: ' + list.map(gap).join(', ') + '. A try that lands outside legal calling hours moves to the next legal hour.</p>' +
      (isOwner() ? '<form class="px-form" data-l2steps novalidate>' + f('Hours between tries (comma between them)', '<input type="text" name="v" maxlength="80" value="' + esc(list.join(', ')) + '">') + '<button type="submit" class="p-btn is-ghost">Save</button></form>' : ''));
    box.onclick = async e => {
      const b = e.target.closest('[data-l2noshow]'); if (!b) return;
      const c = rows.find(x => x.id === +b.dataset.l2noshow); if (!c) return; b.disabled = true;
      const n = c.noshow_step || 0;
      if (n < list.length) {
        const due = legalFrom(new Date(Date.now() + list[n] * 36e5), c.state);
        const x = await safe(db().from('callbacks').insert({ user_id:c.user_id, label:c.label, state:c.state, tz:c.tz, due_at:due.toISOString(), note:c.note, lead_list_id:c.lead_list_id, lead_record_id:c.lead_record_id, noshow_step:n + 1 }));
        if (x.error) { b.disabled = false; return oops(); }
        toast('Next try booked for ' + when(due) + '.');
      }
      const y = await safe(db().from('callbacks').update({ done_at:new Date().toISOString() }).eq('id', c.id));
      if (y.error) return oops();
      V.callbacks.open(el, ok);
    };
    box.onsubmit = async e => {
      e.preventDefault();
      const value = e.target.elements.v.value.split(',').map(x => Math.round(+x)).filter(x => x > 0 && x <= 2000).slice(0, 10).join(',');
      if (!value) return toast('Type the hours, like 2, 24, 72.');
      const x = await safe(db().from('call_settings').upsert({ key:'noshow_cadence', value, updated_at:new Date().toISOString() }, { onConflict:'key' }));
      if (x.error) return oops(); toast('Saved.'); missed(el, ok);
    };
  }
  if (V.callbacks) { const v = V.callbacks; V.callbacks = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) missed(el, ok || (() => true)); } }); }

  // ---- #sprint ----
  V.sprint = { title:'Calling sprint', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Calls', 'Calling sprint', 'One hour where everyone calls at once, with a live board. Dials count from the queue, your lead lists and the tap counter.');
    let cur = null, board = [], last = [];
    async function load(){
      const r = await safe(db().from('portal_sprints').select('*').order('started_at', { ascending:false }).limit(6));
      if (r.error) { body.innerHTML = failed(r.error); return; }
      last = r.data || []; cur = last[0] || null;
      const b = cur ? await safe(db().rpc('l2_sprint_board', { p_id:cur.id })) : {};
      board = b.data || [];
      if (ok() && body.isConnected) draw();
    }
    const left = () => cur ? Math.max(0, Math.round((new Date(cur.ends_at) - Date.now()) / 1000)) : 0;
    const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    function draw(){
      const on = left() > 0, total = board.reduce((a, x) => a + x.dials, 0);
      body.innerHTML = (on ? '<div class="l2d-clock" role="timer"><b data-l2clock>' + clock(left()) + '</b><span>left in this sprint</span></div>' + (cur.goal ? '<p>' + num(total) + ' of ' + num(cur.goal) + ' team dials</p><progress max="' + cur.goal + '" value="' + Math.min(total, cur.goal) + '"></progress>' : '') + '<p><a class="p-btn" href="#queue">Open the calling queue</a></p>' : '') +
        card(on ? 'Live board' : cur ? 'Last sprint' : 'No sprints yet', cur ? esc(when(cur.started_at)) : '', board.length ? table(['Person', 'Dials', 'Conversations', 'Appointments'], board.map(x => tr([esc(x.name) + (x.me ? ' ' + pill('You', 'ok') : ''), num(x.dials), num(x.talks), num(x.appts)]))) : empty(on ? 'No calls logged yet. Go.' : 'No calls were logged.')) +
        (lead() ? card(on ? 'Running' : 'Start a sprint', '', on ? '<button type="button" class="p-btn is-ghost" data-l2stop>End it now</button>' : '<div class="px-tools">' + f('Team dial goal (optional)', '<input type="number" data-l2goal min="1" max="10000">') + '<button type="button" class="p-btn" data-l2start>Start one hour</button></div>') : '');
    }
    body.addEventListener('click', async e => {
      const s = e.target.closest('[data-l2start]');
      if (s) { s.disabled = true; const g = Math.round(+body.querySelector('[data-l2goal]').value) || null; const x = await safe(db().from('portal_sprints').insert({ goal:g })); if (x.error) { s.disabled = false; return oops(); } return load(); }
      if (e.target.closest('[data-l2stop]')) { const x = await safe(db().from('portal_sprints').update({ ends_at:new Date(Math.max(Date.now(), new Date(cur.started_at).getTime() + 1000)).toISOString() }).eq('id', cur.id)); if (x.error) return oops(); load(); }
    });
    await load();
    let n = 0;
    const timer = setInterval(() => {
      if (!ok() || !body.isConnected) return clearInterval(timer);
      const c = body.querySelector('[data-l2clock]');
      if (c) { c.textContent = clock(left()); if (!left()) return load(); }
      if (++n % 15 === 0 && !document.hidden && !body.contains(document.activeElement)) load();
    }, 1000);
  } };

  // ---- #warmup: practice the script and answers before the shift ----
  V.warmup = { title:'Script practice', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Calls', 'Script practice', 'A short warm-up before your shift. Read the moment, say your line out loud, then show the answer and mark yourself.');
    const [lib, reb] = await Promise.all([safe(db().from('library_entries').select('kind,section,title,body,sort').eq('active', true).order('sort')), safe(db().rpc('call_rebuttals'))]);
    if (!ok()) return;
    const cards = [], bare = s => s.split('*').join('');
    (lib.data || []).forEach(x => { if (x.kind === 'script' || x.kind === 'objection') cards.push({ q:(x.kind === 'script' ? (x.section ? x.section + ': ' : '') : '') + x.title, a:x.body, kind:x.kind }); });
    (Array.isArray(reb.data) ? reb.data : []).forEach(row => String(row.body || '').split('\n').forEach(line => {
      const m = line.match(/^- \*\*(.+?)\*\*\s*\*Say this:\*\s*(.+)$/) || line.match(/^\|\s*(\u0022.+?)\s*\|\s*(.+?)\s*\|\s*$/);
      if (m && !/^Objection$/i.test(m[1])) cards.push({ q:bare(m[1]), a:bare(m[2]), kind:'objection' });
    }));
    let deck = [], i = 0, got = 0, open = false;
    const start = kind => { deck = cards.filter(c => !kind || c.kind === kind).map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 10); i = 0; got = 0; open = false; draw(); };
    function draw(){
      const done = store('l2-warm') === isoDay(new Date());
      if (!cards.length) { body.innerHTML = empty('No scripts or answers to practice yet.'); return; }
      const c = deck[i];
      body.innerHTML = !deck.length ? card('Pick a warm-up', done ? 'Done today' : '10 cards', '<div class="px-tools"><button type="button" class="p-btn" data-l2go="">Mix</button><button type="button" class="p-btn is-ghost" data-l2go="script">Script</button><button type="button" class="p-btn is-ghost" data-l2go="objection">Objections</button></div>')
        : !c ? card('Finished', '', '<p>' + got + ' of ' + deck.length + ' came out right.</p><button type="button" class="p-btn" data-l2again>Practice again</button>')
        : card('Card ' + (i + 1) + ' of ' + deck.length, '', '<p class="l2d-big" dir="auto">' + esc(c.q) + '</p>' + (open ? '<p class="l2d-pre" dir="auto">' + esc(c.a) + '</p><div class="px-tools"><button type="button" class="p-btn" data-l2mark="1">I had it</button><button type="button" class="p-btn is-ghost" data-l2mark="0">Practice again later</button></div>' : '<button type="button" class="p-btn" data-l2show>Show the answer</button>'));
    }
    body.addEventListener('click', e => {
      const g = e.target.closest('[data-l2go]'); if (g) return start(g.dataset.l2go);
      if (e.target.closest('[data-l2again]')) { deck = []; return draw(); }
      if (e.target.closest('[data-l2show]')) { open = true; return draw(); }
      const m = e.target.closest('[data-l2mark]'); if (!m) return;
      if (m.dataset.l2mark === '1') got++; else if (deck.length < 20) deck.push(deck[i]);
      i++; open = false; if (i >= deck.length) store('l2-warm', isoDay(new Date())); draw();
    });
    draw();
  } };

  // ---- #rulesquiz ----
  const hm = t => { const [h, m] = String(t).split(':').map(Number); return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  function questions(rules, consent){
    const out = [
      { q:'By federal law, what is the earliest you can call, in the seller’s time?', a:'8 AM', o:['7 AM', '9 AM', '8 AM', '10 AM'] },
      { q:'By federal law, what is the latest you can call, in the seller’s time?', a:'9 PM', o:['8 PM', '9 PM', '10 PM', '7 PM'] },
      { q:'Whose time zone decides whether you can call?', a:'The seller’s', o:['Yours', 'The seller’s', 'The company’s', 'Eastern time'] },
      { q:'A seller says “do not call me”. What do you do?', a:'Add the number to the do-not-call list right away', o:['Add the number to the do-not-call list right away', 'Try once more next week', 'Call from another number', 'Send a text instead'] }];
    rules.forEach(r => {
      if (r.wk_to && String(r.wk_to).slice(0, 5) !== '21:00') out.push({ q:'On a weekday in {st}, what is the latest you can call?', st:r.state, a:hm(r.wk_to), o:mix([hm(r.wk_to), '9 PM', hm(r.wk_to) === '8 PM' ? '7 PM' : '8 PM', '10 PM']) });
      if (r.wk_from && String(r.wk_from).slice(0, 5) !== '08:00') out.push({ q:'On a weekday in {st}, what is the earliest you can call?', st:r.state, a:hm(r.wk_from), o:mix([hm(r.wk_from), '8 AM', hm(r.wk_from) === '9 AM' ? '10 AM' : '9 AM', '7 AM']) });
      if (r.sun_ok === false) out.push({ q:'Can you cold call {st} on a Sunday?', st:r.state, a:'No', o:['Yes', 'No'] });
    });
    consent.filter(c => c.all_party).forEach(c => out.push({ q:'You record your calls. What must you do on a call to {st}?', st:c.state, a:'Tell them and get their consent first', o:mix(['Tell them and get their consent first', 'Nothing, one side’s consent is enough', 'Tell them after the call']) }));
    return out;
  }
  V.rulesquiz = { title:'Calling rules quiz', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Calls', 'Calling rules quiz', 'Ten questions on when and how you may call. Pass with 8 right. The questions follow the rules on the Calling hours page.');
    const [r, c] = await Promise.all([safe(db().from('calling_rules').select('*')), safe(db().from('consent_states').select('state,all_party'))]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    let qs = [], marks = null;
    const fresh = () => { const all = questions(r.data || [], c.data || []); qs = mix(all.slice(0, 4)).concat(mix(all.slice(4))).slice(0, 10); marks = null; };
    async function results(){
      const x = await safe(db().from('portal_rule_quiz').select('*').order('at', { ascending:false }).limit(200));
      const rows = x.data || []; let people = [];
      if (lead()) { const p = await safe(db().rpc('mention_people')); people = p.data || []; }
      const name = id => id === uid() ? 'You' : (people.find(p => p.user_id === id) || {}).name || 'Team member';
      const box = body.querySelector('[data-l2res]'); if (!box) return;
      box.innerHTML = rows.length ? card('Results', plural(rows.length, 'try', 'tries'), table(['Person', 'Score', 'When', 'Result'], rows.slice(0, 40).map(y => tr([esc(name(y.user_id)), y.score + ' / ' + y.total, esc(when(y.at)), pill(y.score / y.total >= 0.8 ? 'Passed' : 'Not yet', y.score / y.total >= 0.8 ? 'ok' : 'no')])))) : '';
    }
    const draw = () => {
      const score = marks ? marks.filter(Boolean).length : 0;
      body.innerHTML = (marks ? card(score / qs.length >= 0.8 ? 'Passed' : 'Not yet', score + ' / ' + qs.length, '<button type="button" class="p-btn" data-l2again>Take it again</button>') : '') +
        '<form data-l2quiz novalidate>' + qs.map((q, i) => card('Question ' + (i + 1), marks ? pill(marks[i] ? 'Right' : 'Wrong', marks[i] ? 'ok' : 'no') : '', '<fieldset class="l2d-qz"><legend>' + esc(q.q.replace('{st}', q.st || '')) + '</legend>' +
          q.o.map(o => '<label><input type="radio" name="q' + i + '" value="' + esc(o) + '"' + (marks ? ' disabled' : '') + (q.pick === o ? ' checked' : '') + '> ' + esc(o) + '</label>').join('') + '</fieldset>' + (marks && !marks[i] ? '<p class="p-hint">Right answer: ' + esc(q.a) + '</p>' : ''))).join('') +
        (marks ? '' : '<button type="submit" class="p-btn">Check my answers</button>') + '</form><div data-l2res></div>';
      results();
    };
    body.addEventListener('submit', async e => {
      e.preventDefault();
      qs.forEach((q, i) => { const c2 = body.querySelector('input[name=q' + i + ']:checked'); q.pick = c2 ? c2.value : ''; });
      if (qs.some(q => !q.pick)) return toast('Answer every question first.');
      marks = qs.map(q => q.pick === q.a);
      const x = await safe(db().from('portal_rule_quiz').insert({ score:marks.filter(Boolean).length, total:qs.length })); if (x.error) oops();
      draw(); window.scrollTo(0, 0);
    });
    body.addEventListener('click', e => { if (e.target.closest('[data-l2again]')) { fresh(); draw(); } });
    fresh(); draw();
  } };
})();
