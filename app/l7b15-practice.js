// Lane 7 batch 15: teaching clips (#callclips), more ways to practise (#rpdrills/<tab>: warm-up, two reps, replay with notes),
// hard mode and the new practice scenarios for Amr to read (#rpreview, owner), and yearly module certificate renewal
// (#certrenew). Database: l7b15 migration. Needs extras-core.js, course-list.js, lt1-tools.js and l8b3-study.js first.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, pill, f, opt, table, tr, page, errText, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const sel = (name, pairs, cur) => '<select name="' + name + '" data-' + name + '>' + pairs.map(([v, l]) => opt(v, l, String(v) === String(cur))).join('') + '</select>';
  const status = '<p role="status" data-msg></p>';
  const say = (body, t) => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = t; };
  const oops = (body, r) => say(body, errText(r, 'Couldn’t save. Try again.'));
  const PARTS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Getting their number', 'Offer framing', 'Objection handling', 'Listening and talk ratio', 'Close and next step'];
  const TRACKS = { buyer:'Buyer', b2b:'B2B', ticket:'High-ticket', tenant:'Tenant', arabic:'Arabic' };
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const secs = t => { const m = String(t || '').trim().match(/^(?:(\d{1,3}):)?(\d{1,4})$/); return m ? (+m[1] || 0) * 60 + +m[2] : NaN; };

  function tabbed(el, ok, base, title, sub, tabs, pages){
    const want = location.hash.split('/')[1], cur = tabs.some(t => t[0] === want) ? want : tabs[0][0];
    const root = page(el, 'Practice', title, sub);
    root.innerHTML = '<nav class="l7-tabs">' + tabs.map(t => '<a href="#' + base + '/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div class="l7p"></div>';
    const body = root.querySelector('.l7p'), here = () => body.isConnected && (!ok || ok());
    return Promise.resolve(pages[cur](body, here)).catch(e => { console.warn(base, e); if (here()) body.innerHTML = failed(e); });
  }

  // ---------- teaching clips: a marked stretch of a call this person may already hear (library_calls) ----------
  V.callclips = { title:'Teaching clips', sec:'scoring', async open(el, ok){
    const body = page(el, 'Learning', 'Teaching clips', 'Short moments from real calls, each with what to listen for.');
    async function draw(){
      const [c, k] = await Promise.all([safe(db().rpc('library_calls')), safe(db().from('l7_call_clips').select('*').order('created_at', { ascending:false }))]);
      if (ok && !ok()) return;
      if (c.error || k.error) { body.innerHTML = failed(c.error || k.error); return; }
      const calls = c.data || [], clips = (k.data || []).filter(x => calls.some(y => y.upload_id === x.upload_id));
      const call = id => calls.find(y => y.upload_id === id);
      body.innerHTML = card('Clips', esc(plural(clips.length, 'clip')), (clips.length ? clips.map(x =>
          '<div class="l7p-item"><b dir="auto">' + esc(x.title) + '</b><small>' + esc((call(x.upload_id).rep || '') + ' · ' + mmss(x.from_s) + ' to ' + mmss(x.to_s)) + '</small>' + (x.note ? '<p dir="auto">' + esc(x.note) + '</p>' : '') +
          '<div>' + btn('Play the clip', 'data-play="' + x.id + '"') + (isOwner() ? ' ' + btn('Remove', 'data-drop="' + x.id + '"', true) : '') + '</div></div>').join('') : empty('No teaching clips yet.')) +
          '<audio controls preload="none" data-audio hidden></audio>') +
        (isOwner() ? card('Make a clip', 'only you make clips', calls.length ? '<form class="px-form" data-add>' + f('Call', sel('call', calls.map(x => [x.upload_id, (x.rep || '') + ' · ' + x.title]), ''), 'px-wide') +
          f('Starts at (minutes:seconds)', '<input name="from" placeholder="1:30" inputmode="numeric" required>') + f('Ends at', '<input name="to" placeholder="2:15" inputmode="numeric" required>') +
          f('Clip name', '<input name="title" maxlength="100" required>', 'px-wide') + f('What to listen for (optional)', '<input name="note" maxlength="400">', 'px-wide') +
          '<button class="p-btn" type="submit">Save the clip</button></form><p class="p-hint">The team sees a clip only for calls they can already hear in the call library.</p>' : empty('No call recordings yet.')) : '') + status;
      body.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.drop) { if (!confirm('Remove this clip? The call itself stays.')) return; const w = await safe(db().from('l7_call_clips').delete().eq('id', +b.dataset.drop)); return w.error ? oops(body, w) : draw(); }
        if (!b.dataset.play) return;
        const x = clips.find(y => String(y.id) === b.dataset.play), a = body.querySelector('[data-audio]');
        const url = await PX.signed(db(), call(x.upload_id).path); if (!url) return say(body, 'Couldn’t open the recording.');
        a.ontimeupdate = null; a.hidden = false;
        a.onloadedmetadata = () => { a.currentTime = x.from_s; a.ontimeupdate = () => { if (a.currentTime >= x.to_s) { a.pause(); a.ontimeupdate = null; } }; a.play().catch(() => {}); };
        a.src = url; a.load();
      };
      const form = body.querySelector('[data-add]');
      if (form) form.onsubmit = async e => {
        e.preventDefault(); const v = form.elements, from = secs(v.from.value), to = secs(v.to.value);
        if (!(to > from) || to - from > 600) return say(body, 'Type a start and a later end, up to 10 minutes apart.');
        const w = await safe(db().from('l7_call_clips').insert({ upload_id:v.call.value, from_s:from, to_s:to, title:v.title.value.trim(), note:v.note.value.trim() }));
        if (w.error) oops(body, w); else draw();
      };
    }
    await draw();
  } };

  // ---------- practice drills ----------
  const PAGES = {};
  const scenarios = async () => { const r = await safe(db().rpc('roleplay_list')); if (r.error) throw r.error; return Array.isArray(r.data) ? r.data : []; };

  // Warm-up: one easy AI call with a 3 minute mark. The roleplay page shows the call; this file only watches its clock.
  const WARM = 'l7-warm';
  const warm = v => { try { if (v === undefined) return sessionStorage.getItem(WARM); if (v) sessionStorage.setItem(WARM, v); else sessionStorage.removeItem(WARM); } catch (e) { return null; } };
  setInterval(() => {
    if (!warm()) return;
    if (!/^#roleplay/.test(location.hash)) { if (!/^#rpdrills/.test(location.hash)) warm(''); return; }
    const c = document.getElementById('rpClock'), log = document.getElementById('rpLog'); if (!c || !log) return;
    const m = c.textContent.match(/^(\d+):(\d\d)$/); if (!m || +m[1] < 3 || document.getElementById('l7WarmNote') || !document.getElementById('rpSay')) return;
    log.insertAdjacentHTML('beforebegin', '<p id="l7WarmNote" class="l7p-note" role="status">' + esc('Warm-up time is up. Ask for a next step, say goodbye and press End call.') + '</p>');
  }, 1000);

  PAGES.warmup = async (body, ok) => {
    const list = await scenarios(); if (!ok()) return;
    const easy = list.filter(x => x.level === 'easy' && !x.track);
    body.innerHTML = card('3 minute warm-up', 'before your shift', easy.length ? '<p>' + esc('Call one friendly seller for three minutes. You get a note when the time is up.') + '</p><p>' + btn('Pick a seller for me', 'data-go') + '</p><p class="p-hint">' + esc('If you score the call, it counts toward today’s practice calls.') + '</p>' : empty('No easy practice seller is switched on yet.')) +
      card('Warm up without a call', '', '<p><a class="p-btn is-ghost" href="#warmup">Script and objection cards</a></p>');
    body.onclick = e => { if (!e.target.closest('[data-go]')) return; const x = easy[Math.floor(Math.random() * easy.length)]; warm('1'); location.hash = '#roleplay/' + x.id; };
  };

  // Two reps, one screen: one plays the person, the other calls, then they swap. The listener scores the caller.
  const G = { sc:'', partner:'', round:0, scores:[], tick:null };
  PAGES.group = async (body, ok) => {
    const [list, lib, past] = await Promise.all([scenarios(), safe(db().from('library_entries').select('id,title').eq('kind', 'objection').eq('active', true).order('sort')), safe(db().from('l7_rp_group').select('*').order('created_at', { ascending:false }).limit(20))]);
    if (!ok()) return;
    if (past.error) { body.innerHTML = failed(past.error); return; }
    const objs = (lib.data || []).map(x => x.title);
    function draw(){
      clearInterval(G.tick);
      const x = list.find(y => String(y.id) === String(G.sc));
      if (!G.round || !x) {
        body.innerHTML = card('Practise in pairs', 'two reps, one screen', list.length ? '<form class="px-form" data-start>' + f('Scenario', sel('sc', list.map(y => [y.id, (y.track ? TRACKS[y.track] + ' · ' : '') + y.title]), G.sc), 'px-wide') +
            f('Your partner’s name', '<input name="partner" maxlength="60" value="' + esc(G.partner) + '" required>') + '<button class="p-btn" type="submit">Start round 1</button></form>' : empty('No practice scenario is switched on yet.')) +
          card('Past rounds', '', (past.data || []).length ? table(['Date', 'Scenario', 'Partner', 'You', 'Partner'], past.data.map(p => tr([esc(fmtDay(p.created_at)), esc(p.scenario_title), esc(p.partner), esc(p.mine + ' of 50'), esc(p.theirs + ' of 50')]))) : empty('None yet.')) + status;
        const form = body.querySelector('[data-start]');
        if (form) form.onsubmit = e => { e.preventDefault(); G.sc = form.elements.sc.value; G.partner = form.elements.partner.value.trim(); if (!G.partner) return; G.round = 1; G.scores = []; draw(); };
        return;
      }
      const caller = G.round === 1 ? 'You call' : G.partner + ' calls', other = G.round === 1 ? G.partner + ' plays the other side' : 'You play the other side';
      body.innerHTML = card('Round ' + G.round + ' of 2', '<span data-clock>0:00</span>', '<p><b dir="auto">' + esc(caller + '. ' + other + '.') + '</b></p>' +
          (x.seller ? '<p dir="auto"><b>Who you are calling:</b> ' + esc(x.seller) + '</p>' : '') + (x.know ? '<p dir="auto"><b>What you know:</b> ' + esc(x.know) + '</p>' : '') + (x.goal ? '<p dir="auto"><b>A good call ends with:</b> ' + esc(x.goal) + '</p>' : '') +
          (objs.length ? '<details><summary>Objections for the other side to use</summary><ul>' + objs.map(o => '<li dir="auto">' + esc(o) + '</li>').join('') + '</ul></details>' : '')) +
        card('Score the caller', 'the listener fills this in, 1 to 5', '<form class="px-form" data-score>' + PARTS.map((p, i) => f(p, sel('p' + i, [1, 2, 3, 4, 5].map(n => [n, n]), 3))).join('') +
          '<button class="p-btn" type="submit">' + esc(G.round === 1 ? 'Save and swap' : 'Save and finish') + '</button></form>' + btn('Stop', 'data-stop', true)) + status;
      const at = Date.now(); G.tick = setInterval(() => { const c = body.querySelector('[data-clock]'); if (c) c.textContent = mmss((Date.now() - at) / 1000); else clearInterval(G.tick); }, 1000);
      body.querySelector('[data-stop]').onclick = () => { G.round = 0; draw(); };
      body.querySelector('[data-score]').onsubmit = async e => {
        e.preventDefault(); const v = e.target.elements;
        G.scores[G.round - 1] = PARTS.reduce((a, _, i) => a + (+v['p' + i].value || 0), 0);
        if (G.round === 1) { G.round = 2; return draw(); }
        const w = await safe(db().from('l7_rp_group').insert({ partner:G.partner, scenario_title:x.title, mine:G.scores[0], theirs:G.scores[1] }));
        if (w.error) return oops(body, w);
        G.round = 0; PAGES.group(body, ok);
      };
    }
    draw();
  };

  // Replay a saved practice call line by line, with the coach's part notes and your own pinned notes.
  const R = { id:'', at:0 };
  PAGES.replay = async (body, ok) => {
    const h = await safe(db().from('roleplay_sessions').select('id,user_id,who,scenario_title,total,created_at').order('created_at', { ascending:false }).limit(50));
    if (!ok()) return;
    if (h.error) { body.innerHTML = failed(h.error); return; }
    const list = h.data || [];
    if (!list.length) { body.innerHTML = card('Replay a call', '', empty('No practice calls yet.')); return; }
    if (!list.some(x => String(x.id) === String(R.id))) { R.id = list[0].id; R.at = 0; }
    const [s, n] = await Promise.all([safe(db().from('roleplay_sessions').select('*').eq('id', R.id).maybeSingle()), safe(db().from('l7_rp_notes').select('*').eq('session_id', R.id).order('created_at'))]);
    if (!ok()) return;
    if (s.error || !s.data || n.error) { body.innerHTML = failed(s.error || n.error); return; }
    const x = s.data, lines = x.transcript || [], notes = n.data || [], info = x.notes || {}, names = info.partNames || PARTS;
    R.at = Math.min(Math.max(0, R.at), Math.max(0, lines.length - 1));
    const l = lines[R.at] || { r:'', t:'' };
    const partNote = p => '<p class="l7p-note" dir="auto"><b>' + esc(names[p]) + ' ' + esc(((x.marks || [])[p] || 0) + '/5') + '</b><br>' + esc((info.parts || [])[p] || '') + '</p>';
    body.innerHTML = '<div class="px-form">' + f('Call', sel('call', list.map(c => [c.id, (isOwner() && c.user_id !== uid() ? (c.who || '') + ' · ' : '') + c.scenario_title + ' · ' + fmtDay(c.created_at) + ' · ' + (c.total || 0) + '/50']), R.id), 'px-wide') + '</div>' +
      card('Line ' + (R.at + 1) + ' of ' + lines.length, '', '<div class="l7p-line is-' + (l.r === 'rep' ? 'rep' : 'other') + '"><b>' + (l.r === 'rep' ? 'Caller' : 'Other side') + '</b><p dir="auto">' + esc(l.t) + '</p></div>' +
        notes.filter(k => k.line === R.at).map(k => '<div class="l7p-item"><p dir="auto">' + esc(k.body) + '</p><small>' + esc(k.author === uid() ? 'Your note' : 'Note') + '</small>' + (k.part != null ? partNote(k.part) : '') + (k.author === uid() || isOwner() ? '<div>' + btn('Remove', 'data-drop="' + k.id + '"', true) + '</div>' : '') + '</div>').join('') +
        '<p>' + btn('Previous line', 'data-step="-1"', true) + ' ' + btn('Next line', 'data-step="1"') + (window.speechSynthesis ? ' ' + btn('Read it out', 'data-read', true) : '') + '</p>' +
        '<form class="px-form" data-add>' + f('Note on this line', '<input name="body" maxlength="500" required>', 'px-wide') + f('Part of the scorecard (optional)', sel('part', [['', 'None']].concat(names.map((p, i) => [i, p])), '')) + '<button class="p-btn" type="submit">Pin the note</button></form>') +
      card('Scoring notes for the whole call', '', (x.marks || []).length ? '<details><summary>Show all 10 parts</summary>' + names.map((_, i) => partNote(i)).join('') + '</details>' : empty('This call was not scored.')) + status;
    const again = () => PAGES.replay(body, ok);
    body.querySelector('[data-call]').onchange = e => { R.id = e.target.value; R.at = 0; again(); };
    body.onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      if (b.dataset.step) { R.at += +b.dataset.step; again(); }
      else if (b.hasAttribute('data-read')) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(l.t); u.lang = /[\u0600-\u06FF]/.test(l.t) ? 'ar-EG' : 'en-US'; speechSynthesis.speak(u); }
      else if (b.dataset.drop) { const w = await safe(db().from('l7_rp_notes').delete().eq('id', +b.dataset.drop)); if (w.error) oops(body, w); else again(); }
    };
    body.querySelector('[data-add]').onsubmit = async e => {
      e.preventDefault(); const v = e.target.elements;
      const w = await safe(db().from('l7_rp_notes').insert({ session_id:+R.id, line:R.at, part:v.part.value === '' ? null : +v.part.value, body:v.body.value.trim() }));
      if (w.error) oops(body, w); else again();
    };
  };

  V.rpdrills = { title:'Practice drills', sec:'roleplay', async open(el, ok){
    await tabbed(el, ok, 'rpdrills', 'Practice drills', 'Warm up, practise in pairs, and go back over a call.', [['warmup', 'Warm-up'], ['group', 'In pairs'], ['replay', 'Replay with notes']], PAGES);
  } };

  // ---------- Amr reads new scenarios before anyone can call them ----------
  const HARD = 'Hard mode: you are in a hurry. Raise a new objection in almost every turn, one right after another, before the caller finishes their thought. Cut in with short lines. Calm down only if the caller answers an objection well and asks a good question.';
  V.rpreview = { title:'Scenario review', sec:'owner', async open(el, ok){
    const body = page(el, 'Practice', 'Scenario review', 'Read each new scenario, then switch it on. Nothing new is on until you do.');
    if (!isOwner()) { body.innerHTML = card('Scenario review', '', empty('This page is Amr’s.')); return; }
    async function draw(){
      const r = await safe(db().from('roleplay_scenarios').select('*').order('created_at'));
      if (ok && !ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const all = r.data || [], fresh = all.filter(x => x.track || / \(hard mode\)$/.test(x.title)), base = all.filter(x => !/ \(hard mode\)$/.test(x.title));
      body.innerHTML = card('New scenarios and hard mode copies', esc(plural(fresh.length, 'scenario')), fresh.length ? fresh.map(x =>
          '<div class="l7p-item"><b dir="auto">' + esc(x.title) + '</b> ' + pill(x.active ? 'On' : 'Off', x.active ? 'ok' : 'plain') + (x.track ? ' ' + pill(TRACKS[x.track] || x.track, 'plain') : '') +
          '<details><summary>Read it</summary>' + [['Who they are', x.seller], ['What the caller knows', x.know], ['A good call ends with', x.goal], ['Hidden from the caller', x.hidden]].map(([h, v]) => '<p><b>' + h + ':</b> <span dir="auto">' + esc(v || '') + '</span></p>').join('') + '</details>' +
          '<div>' + btn(x.active ? 'Switch off' : 'Switch on', 'data-on="' + x.id + '" data-to="' + (x.active ? '' : '1') + '"', x.active) + '</div></div>').join('') : empty('Nothing to review.')) +
        card('Make a hard mode copy', 'saved switched off', base.length ? '<form class="px-form" data-add>' + f('Scenario', sel('base', base.map(x => [x.id, x.title]), ''), 'px-wide') + '<button class="p-btn" type="submit">Make it</button></form><p dir="auto" class="p-hint">' + esc(HARD) + '</p>' : empty('Add a practice seller first, on Call scoring.')) + status;
      body.onclick = async e => { const b = e.target.closest('[data-on]'); if (!b) return; const w = await safe(db().from('roleplay_scenarios').update({ active:!!b.dataset.to }).eq('id', b.dataset.on)); if (w.error) oops(body, w); else draw(); };
      const form = body.querySelector('[data-add]');
      if (form) form.onsubmit = async e => {
        e.preventDefault(); const x = base.find(y => String(y.id) === form.elements.base.value); if (!x) return;
        const title = x.title.slice(0, 87) + ' (hard mode)', hidden = (x.hidden || '') + ' ' + HARD;
        if (all.some(y => y.title === title)) return say(body, 'That copy already exists.');
        if (hidden.length > 1500) return say(body, 'This seller’s hidden notes are too long to add hard mode. Shorten them on Call scoring first.');
        const row = { title, kind:x.kind, level:'hard', seller:x.seller, know:x.know, goal:x.goal, hidden, active:false };
        if (x.track) row.track = x.track;
        const w = await safe(db().from('roleplay_scenarios').insert(row));
        if (w.error) oops(body, w); else draw();
      };
    }
    await draw();
  } };

  // ---------- yearly module certificate renewal ----------
  const courseName = key => { const lt = (window.LT1 && window.LT1.COURSES) || {}; const a = Object.values(lt).find(c => c.key === key) || (window.EXTRA_COURSES || []).find(c => c.key === key); return (a && (a.short || a.title)) || (window.L8K && (window.L8K.NAMES || {})[key]) || key; };
  const addMonths = (day, m) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + m); return d.toISOString().slice(0, 10); };
  const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  V.certrenew = { title:'Certificate renewal', sec:'hub', async open(el, ok){
    const body = page(el, 'Learning', 'Certificate renewal', 'Where a course asks for it, answer a short refresher once a year to keep its module certificates current.');
    async function draw(done){
      const [r, c] = await Promise.all([safe(db().from('l7_module_cert_rules').select('*')), safe(db().from('l7_module_certs').select('*').eq('user_id', uid()).order('issued_on'))]);
      if (ok && !ok()) return;
      if (r.error || c.error) { body.innerHTML = failed(r.error || c.error); return; }
      const rules = new Map((r.data || []).map(x => [x.course, x.months])), today = new Date().toISOString().slice(0, 10);
      const mine = (c.data || []).filter(x => !x.revoked_at && rules.has(x.course)).map(x => { const until = addMonths(x.renewed_on || x.issued_on, rules.get(x.course)); return Object.assign({ until, open:addMonths(until, -1) <= today }, x); });
      const all = (window.EXTRA_COURSES || []).map(x => [x.key, x.short || x.title]);
      body.innerHTML = (done ? '<p role="status">' + esc(done) + '</p>' : '') + card('My certificates that renew', esc(plural(mine.length, 'certificate')), mine.length ? table(['Certificate', 'Valid until', ''], mine.map(x => tr([esc(x.title), esc(fmtDay(x.until + 'T12:00:00Z')) + (x.until < today ? ' ' + pill('Expired', 'no') : ''), x.open ? btn('Take the refresher', 'data-take="' + x.id + '"') : '<small>Opens a month before</small>']))) : empty('None of your certificates needs renewing.')) +
        '<div data-quiz></div>' +
        (isOwner() ? card('Which courses renew', 'only you see this', '<form class="px-form" data-rule>' + f('Course', sel('course', all, '')) + f('Renew every', sel('months', [[12, '12 months'], [24, '24 months']], 12)) + '<button class="p-btn" type="submit">Turn on</button></form>' +
          ([...rules].map(([k, m]) => '<div class="p-row"><span>' + esc(courseName(k) + ', every ' + m + ' months') + '</span>' + btn('Turn off', 'data-off="' + esc(k) + '"', true) + '</div>').join('') || empty('No course asks for renewal.')) +
          '<p class="p-hint">Turning a course on also dates the certificates already given for it, counted from the day each was issued.</p>') : '') + status;
      const form = body.querySelector('[data-rule]');
      if (form) form.onsubmit = async e => { e.preventDefault(); const w = await safe(db().from('l7_module_cert_rules').upsert({ course:form.elements.course.value, months:+form.elements.months.value }, { onConflict:'course' })); if (w.error) oops(body, w); else draw(); };
      body.onclick = async e => {
        const off = e.target.closest('[data-off]');
        if (off) { const w = await safe(db().from('l7_module_cert_rules').delete().eq('course', off.dataset.off)); return w.error ? oops(body, w) : draw(); }
        const t = e.target.closest('[data-take]'); if (!t) return;
        const cert = mine.find(x => String(x.id) === t.dataset.take), box = body.querySelector('[data-quiz]');
        const C = window.L8K ? await window.L8K.content(cert.course).catch(() => null) : null;
        const m = C && C.modules && !Array.isArray(C.modules) ? window.L8K.modules(C).find(x => x.id === cert.module_id) : null;
        const qs = shuffle(((m && m.quiz) || []).filter(q => q.o && q.c && q.c.length)).slice(0, 5);
        if (!qs.length) return say(body, 'This module’s questions could not be read. Try again.');
        const need = Math.ceil(qs.length * 0.8);
        box.innerHTML = card(cert.title, esc('Get ' + need + ' of ' + qs.length + ' right'), '<form data-test>' + qs.map((q, i) => '<fieldset class="l7p-q"><legend dir="auto">' + esc((i + 1) + '. ' + q.q) + '</legend>' + q.o.map((o, k) => '<label><input type="' + (q.c.length > 1 ? 'checkbox' : 'radio') + '" name="q' + i + '" value="' + k + '"><span dir="auto">' + esc(o) + '</span></label>').join('') + '</fieldset>').join('') + '<button class="p-btn" type="submit">Send my answers</button></form>');
        const test = box.querySelector('[data-test]'); test.scrollIntoView({ block:'start' });
        test.onsubmit = async ev => {
          ev.preventDefault();
          const right = qs.filter((q, i) => { const got = [...test.querySelectorAll('[name="q' + i + '"]:checked')].map(n => +n.value); return got.length === q.c.length && got.every(v => q.c.includes(v)); }).length;
          if (right < need) return draw(right + ' of ' + qs.length + ' right. Look at the module again, then retry.');
          test.querySelector('button').disabled = true;
          const w = await safe(db().rpc('l7_module_cert_renew', { p_id:cert.id }));
          if (w.error) return oops(body, w);
          draw('Renewed.');
        };
      };
    }
    await draw();
  } };
})();
