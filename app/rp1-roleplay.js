// Round RP1 (Dec 13 2026): AI roleplay. A rep practices an acquisition call against an AI seller and gets scored.
//   #roleplay  'roleplay' section (Deal tools, the Acquisitions, Cold Calling or Lead Management course, and Amr). Opened by portal-home.js.
//   #roleplay/ID opens the page on one scenario (the "Practice this" button at the end of each Cold Calling and Lead Management module).
//   Rep:   pick one of Amr's practice scenarios (roleplay_scenarios, the same ones as #scoring), talk to the AI seller
//          by typing or, where the browser allows it, by voice (Web Speech API, free, nothing leaves but the text),
//          press End call, then Score it. The AI coach scores the call on the same 10 parts and 50 points as Call
//          scoring, with notes for each part, two strengths, up to three fixes and the next drill. Past calls below.
//   Amr:   every rep's practice calls with the transcript and scorecard, and the daily limits.
// Worker: amr-roleplay (portal-backups/cloudflare/roleplay), Cloudflare Workers AI free units. The seller's hidden
//   motivation never comes to the page. Each call is checked with the person's own sign-in token.
// Database (rp1_ai_roleplay, rp2_server_scores): roleplay_sessions, roleplay_usage, roleplay_settings, roleplay_status(),
//   roleplay_list(), roleplay_settings_set(). Round RP2 (Dec 14 2026): the Worker keeps the call's transcript on the server
//   (roleplay_calls) and saves the score with the Supabase secret key. The page only sends the rep's next line and a call id,
//   so a rep can't write or change a transcript or a score: practice scores count as a grade.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, isOwner, plural, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const API = 'https://amr-roleplay.amrabdelgawad423.workers.dev';
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const PARTS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Getting their number', 'Offer framing', 'Objection handling', 'Listening and talk ratio', 'Close and next step'];
  const band = t => t >= 45 ? 'Ready for live leads' : t >= 38 ? 'Solid. Sharpen one or two areas' : t >= 30 ? 'Keep drilling the stages' : 'Back to the script daily';
  const TRACK = { buyer:'Buyer', b2b:'B2B', ticket:'High-ticket', tenant:'Tenant', arabic:'Arabic' };
  const speech = () => S.cur && S.cur.track === 'arabic' ? 'ar-EG' : 'en-US';
  const LEVEL = { easy:['Easy', 'ok'], medium:['Medium', ''], hard:['Hard', 'no'] };
  const ENDED = { agreed:'The seller agreed to a next step', hung_up:'The seller hung up', rep:'You ended the call' };
  const when = at => window.PortalUI ? window.PortalUI.when(at, { zone:false }) : new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const clock = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canSpeak = !!window.speechSynthesis;
  const S = { scen:[], st:null, cur:null, callId:null, focus:null, lines:[], busy:false, ended:'', started:0, units:0, voice:false, rec:null, listening:false, result:null, tick:null, body:null };

  async function token(){
    const r = await safe(db().auth.getSession());
    return r && r.data && r.data.session && r.data.session.access_token;
  }
  async function call(path, payload){
    const tk = await token();
    if (!tk) return { error:'Sign in again to practice.' };
    try {
      const r = await fetch(API + path, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { error:j.message || j.error || 'Something went wrong. Try again.', code:j.error };
      return j;
    } catch (e) { return { error:'Couldn’t reach the practice service. Check your connection and try again.' }; }
  }

  // ---------- voice (optional, browser only) ----------
  function say(text){
    if (!S.voice || !canSpeak || !text) return;
    try { speechSynthesis.cancel(); const u = S.saying = new SpeechSynthesisUtterance(text); u.lang = speech(); u.rate = 1;
      // hands-free: when the seller stops talking, the microphone opens by itself
      u.onend = () => { if (S.hands && S.saying === u && !S.ended && !S.busy && !S.listening && document.getElementById('rpSay')) listen(); };
      speechSynthesis.speak(u); } catch (e) {}
  }
  function listen(){
    if (!Rec || S.busy || S.ended) return;
    if (S.listening && S.rec) { try { S.rec.stop(); } catch (e) {} return; }
    S.saying = null; try { speechSynthesis.cancel(); } catch (e) {}
    const r = S.rec = new Rec(); let cut = false; r.lang = speech(); r.interimResults = true; r.continuous = false;
    const box = document.getElementById('rpIn'); let got = '';
    r.onresult = ev => { got = Array.from(ev.results).map(x => x[0].transcript).join(' '); if (box) box.value = got;
      // hands-free: a real seller cuts in when the caller talks too long
      if (S.hands && !cut && got.trim().split(/\s+/).length >= 45) { cut = true; try { r.stop(); } catch (e) {} say(speech() === 'ar-EG' ? 'لحظة، اسمح لي أن أقاطعك.' : 'Hang on, let me stop you there.'); toast('The seller cut in. Keep your turns short.'); }
    };
    r.onend = () => { S.listening = false; drawMic(); if (got.trim()) send(); };
    r.onerror = ev => { S.listening = false; drawMic(); if (ev.error === 'not-allowed') toast('Allow the microphone for this site to talk by voice.'); };
    S.listening = true; drawMic(); r.start();
  }
  function drawMic(){
    const b = document.getElementById('rpMic'); if (!b) return;
    b.setAttribute('aria-pressed', String(S.listening)); b.textContent = S.listening ? 'Listening… tap to stop' : 'Talk';
  }

  // ---------- pages ----------
  // Level unlock (l7_rp_unlock, off unless Amr turns it on): a seller waits until one of the level below is passed,
  // and only where that level exists for the same kind of property.
  function locked(x){
    const u = S.unlock, below = { medium:'easy', hard:'medium' }[x.level];
    const group = y => y.track || y.kind;
    if (!u || isOwner() || !below || !S.scen.some(y => group(y) === group(x) && y.level === below)) return false;
    return !S.scen.some(y => group(y) === group(x) && y.level === below && u.passed.has(y.id));
  }
  async function readUnlock(){
    const r = await safe(db().from('l7_rp_unlock').select('on_,pass').maybeSingle());
    if (!r.data || !r.data.on_) return null;
    const h = await safe(db().from('roleplay_sessions').select('scenario_id').eq('user_id', (T().user || {}).id).gte('total', r.data.pass).limit(1000));
    return h.error ? null : { passed:new Set((h.data || []).map(y => y.scenario_id)) };
  }
  function scenCard(x){
    const lv = LEVEL[x.level] || ['', ''];
    return '<article class="p-card sc-card rp-scen' + (S.focus && String(S.focus) === String(x.id) ? ' is-focus" id="rpFocus' : '') + '"><div class="sc-head">' + pill(TRACK[x.track] || (x.kind === 'house' ? 'House' : 'Land'), 'plain') + (lv[0] ? pill(lv[0], lv[1]) : '') + '</div>' +
      '<h3 dir="auto">' + esc(x.title) + '</h3>' +
      (x.seller ? '<p><b>Who you’re calling:</b> ' + esc(x.seller) + '</p>' : '') + (x.know ? '<p><b>What you know:</b> ' + esc(x.know) + '</p>' : '') +
      (x.goal ? '<p><b>A good call ends with:</b> ' + esc(x.goal) + '</p>' : '') +
      (locked(x) ? '<p class="p-hint">' + esc(x.level === 'hard' ? 'Pass a medium call first to unlock this one.' : 'Pass an easy call first to unlock this one.') + '</p></article>'
        : '<div class="sc-acts"><button type="button" class="p-btn" data-rpstart="' + x.id + '">Start the call</button></div></article>');
  }
  function limitsLine(){
    const st = S.st || {};
    if (!st.cap) return '';
    const left = Math.max(0, (+st.cap || 0) - (+st.units || 0));
    return '<p class="p-hint rp-limit">' + (left > 0 ? (st.owner ? 'Free AI units left for practice today: ' + Math.round(left) + ' of ' + st.cap + '.' : 'Scored practice calls today: ' + (st.mine || 0) + ' of ' + st.per_person + '.') : 'Practice is resting for today. It starts again at 2:00 AM Cairo time.') + '</p>';
  }
  async function drawPick(){
    const body = S.body; S.cur = null; S.result = null; S.view = 'pick';
    const h = await safe(db().from('roleplay_sessions').select('id,scenario_title,total,turns,seconds,voice,ended_by,created_at,who,user_id').order('created_at', { ascending:false }).limit(isOwner() ? 200 : 30));
    const mine = (h.data || []).filter(x => !isOwner() || x.user_id === (T().user || {}).id);
    const team = isOwner() ? (h.data || []).filter(x => x.user_id !== (T().user || {}).id) : [];
    body.innerHTML =
      (isOwner() ? teamCard(team) + settingsCard() : '') +
      card('Pick a seller to call', plural(S.scen.length, 'scenario'),
        '<p class="p-hint">' + ['The AI plays the seller. It knows things you don’t, so ask good questions.', Rec ? 'Type your lines, or press Talk and say them.' : 'Type your lines.', 'When you’re done, press End call, then Score it.'].map(t => '<span>' + t + '</span>').join(' ') + '</p>' + limitsLine()) +
      (S.scen.length ? '<div class="sc-grid rp-grid">' + focusFirst(S.scen).map(scenCard).join('') + '</div>' : card('No scenarios yet', '', empty(isOwner() ? 'Add practice scenarios in Call scoring first.' : 'Amr hasn’t added practice scenarios yet.'))) +
      card('My practice calls', mine.length ? plural(mine.length, 'call') : '', mine.length ? histList(mine) : empty('No practice calls yet. Your scored calls show here.'));
  }
  // the scenario a course module pointed to (#roleplay/ID) goes first, marked
  const focusFirst = list => { const f = list.find(x => String(x.id) === String(S.focus)); return f ? [f].concat(list.filter(x => x !== f)) : list; };
  const histRow = (x, who) => '<button type="button" class="rp-hrow" data-rpopen="' + x.id + '"><span><b>' + esc(x.scenario_title || 'Practice call') + '</b>' +
    '<small>' + (who ? esc(x.who || '') + ' · ' : '') + esc(when(x.created_at)) + ' · ' + plural(x.turns || 0, 'line') + (x.voice ? ' · Voice' : '') + '</small></span>' +
    '<span class="rp-total' + ((+x.total || 0) >= 38 ? ' is-ok' : (+x.total || 0) < 30 ? ' is-no' : '') + '">' + (x.total || 0) + '<small>/50</small></span></button>';
  const histList = (list, who) => '<div class="rp-hist">' + list.map(x => histRow(x, who)).join('') + '</div>';
  function teamCard(list){
    const byWho = {}; list.forEach(x => { const k = x.who || 'Someone'; (byWho[k] = byWho[k] || []).push(x); });
    const avg = l => Math.round(l.reduce((a, x) => a + (+x.total || 0), 0) / l.length);
    const sum = Object.keys(byWho).map(k => '<div class="p-row"><span><b>' + esc(k) + '</b><br><small>' + plural(byWho[k].length, 'practice call') + ', average ' + avg(byWho[k]) + ' of 50</small></span></div>').join('');
    return card('Team practice', list.length ? plural(list.length, 'call') : '', list.length ? sum + histList(list.slice(0, 40), true) : empty('No one on the team has practiced with the AI seller yet.'));
  }
  function settingsCard(){
    const st = S.st || {}, used = Math.round(+st.units || 0), cap = st.cap || 0;
    return card('Practice limits', 'Only you see this',
      '<p class="p-hint">The AI runs on Cloudflare’s free daily units, shared with Atlas and the Arabic translation. A practice call uses about 70 to 300 units. Practice stops for the day when it reaches its share, and starts again at 2:00 AM Cairo time.</p>' +
      '<p class="rp-used"><span>' + 'Used today: ' + used + ' of ' + cap + ' units' + '</span> · <span>' + plural(+st.sessions_today || 0, 'scored call') + '</span></p>' +
      '<form class="px-form rp-set" id="rpSet" novalidate>' +
        PX.f('Daily share of free units for practice', '<input type="number" id="rpCap" min="0" max="9500" step="100" value="' + (st.cap || 3500) + '">') +
        PX.f('Scored calls a day for each person', '<input type="number" id="rpPer" min="0" max="100" step="1" value="' + (st.per_person == null ? 8 : st.per_person) + '">') +
        '<button type="submit" class="p-btn">Save limits</button></form>');
  }

  function drawCall(){
    const sc = S.cur, body = S.body; S.view = 'call';
    body.innerHTML = '<section class="p-card rp-call"><div class="p-card-head"><h2>' + esc(sc.title) + '</h2><span id="rpClock">' + clock((Date.now() - S.started) / 1000) + '</span></div>' +
      (sc.seller ? '<p class="p-hint"><b>Who you’re calling:</b> ' + esc(sc.seller) + (sc.goal ? '. <b>A good call ends with:</b> ' + esc(sc.goal) : '') + '</p>' : '') +
      '<div class="rp-log" id="rpLog" aria-live="polite">' + lines() + '</div>' +
      (S.ended ? '<p class="rp-ended">' + esc(ENDED[S.ended] || 'Call ended') + '</p>' : '') +
      (S.ended ? '' : '<form class="rp-say" id="rpSay" novalidate><label class="rp-sr" for="rpIn">What you say</label><textarea id="rpIn" rows="2" maxlength="600" placeholder="Type what you say to the seller"></textarea>' +
        '<div class="rp-btns">' + (Rec ? '<button type="button" class="p-btn is-ghost" id="rpMic" aria-pressed="false">Talk</button>' : '') +
        '<button type="submit" class="p-btn" id="rpSend"' + (S.busy ? ' disabled' : '') + '>Send</button></div></form>') +
      '<div class="rp-acts">' +
        (canSpeak ? '<label class="rp-chk"><input type="checkbox" id="rpVoice"' + (S.voice ? ' checked' : '') + '> Read the seller’s lines out loud</label>' : '') +
        (canSpeak && Rec && !S.ended ? '<label class="rp-chk"><input type="checkbox" id="rpHands"' + (S.hands ? ' checked' : '') + '> Hands-free call: the microphone opens after the seller, and the seller cuts in if you talk too long</label>' : '') +
        (S.ended ? '<button type="button" class="p-btn" id="rpScore">Score it</button>' : '<button type="button" class="p-btn is-ghost" id="rpEnd">End call</button>') +
        '<button type="button" class="p-btn is-ghost" id="rpBack">Leave without scoring</button></div></section>';
    const log = document.getElementById('rpLog'); if (log) log.scrollTop = log.scrollHeight;
    const inp = document.getElementById('rpIn'); if (inp && !S.busy) inp.focus();
  }
  const lines = () => S.lines.map(x => '<div class="rp-line is-' + x.r + '"><b>' + (x.r === 'rep' ? 'You' : 'Seller') + '</b><p dir="auto">' + esc(x.t) + '</p></div>').join('') +
    (S.busy ? '<div class="rp-line is-seller is-typing"><b>Seller</b><p>…</p></div>' : '');
  const redrawLog = () => { const l = document.getElementById('rpLog'); if (l) { l.innerHTML = lines(); l.scrollTop = l.scrollHeight; } const b = document.getElementById('rpSend'); if (b) b.disabled = S.busy; };

  // The server keeps the call: the first turn starts it (the seller picks up), later turns send only the rep's new line.
  async function seller(text){
    S.busy = true; redrawLog();
    const r = await call('/turn', S.callId ? { call_id:S.callId, text, voice:S.voice } : { scenario_id:S.cur.id, voice:S.voice });
    S.busy = false;
    if (r.call_id && !S.callId && !r.error) S.callId = r.call_id;
    if (r.error) { redrawLog(); toast(r.error); if (r.code === 'limit' || r.code === 'mine' || r.code === 'gone' || r.code === 'ended') { S.ended = S.ended || 'rep'; drawCall(); } return; }
    S.units += +r.units || 0;
    if (S.st && r.today != null) S.st.units = r.today;
    S.lines.push({ r:'seller', t:r.text }); say(r.text);
    if (r.end) { S.ended = r.end; drawCall(); } else redrawLog();
  }
  async function send(){
    const inp = document.getElementById('rpIn'); const t = inp ? inp.value.trim() : '';
    if (!t || S.busy || S.ended) return;
    if (!S.callId) { toast('The call didn’t start. Go back and start it again.'); return; }
    inp.value = ''; S.lines.push({ r:'rep', t:t.slice(0, 600) }); await seller(t.slice(0, 600));
  }
  async function start(id){
    const sc = S.scen.find(x => String(x.id) === String(id)); if (!sc) return;
    Object.assign(S, { cur:sc, callId:null, lines:[], ended:'', units:0, started:Date.now(), result:null });
    clearInterval(S.tick); S.tick = setInterval(() => { const c = document.getElementById('rpClock'); if (c && !S.ended) c.textContent = clock((Date.now() - S.started) / 1000); else if (!c) clearInterval(S.tick); }, 1000);
    drawCall(); await seller();   // the seller picks up first
  }
  async function score(){
    const b = document.getElementById('rpScore'); if (b) { b.disabled = true; b.textContent = 'Scoring…'; }
    if (!S.callId) { toast('This call wasn’t saved, so it can’t be scored. Start a new one.'); return; }
    const r = await call('/score', { call_id:S.callId, voice:S.voice });
    if (r.error) { toast(r.error); if (b) { b.disabled = false; b.textContent = 'Score it'; } return; }
    clearInterval(S.tick); S.callId = null;
    drawResult({ id:r.id, total:r.total, marks:r.marks, notes:r.notes, scenario_title:S.cur.title, transcript:r.transcript || S.lines, created_at:new Date().toISOString(), fresh:true, server:true });
    refreshStatus();
  }

  function drawResult(x){
    const marks = x.marks || [], n = x.notes || {}, parts = n.parts || [], names = n.partNames || PARTS;
    S.view = 'result';
    const total = +x.total || marks.reduce((a, m) => a + (+m || 0), 0);
    S.body.innerHTML =
      '<section class="p-card rp-result"><div class="p-card-head"><h2>' + esc(x.scenario_title || 'Practice call') + '</h2><span>' + esc(when(x.created_at)) + (x.who && isOwner() ? ' · ' + esc(x.who) : '') + '</span></div>' +
        '<div class="rp-score"><b>' + total + '</b><span>of 50</span><em>' + esc(band(total)) + '</em></div>' +
        (n.summary ? '<p class="rp-sum">' + esc(n.summary) + '</p>' : '') +
        '<ol class="rp-parts">' + names.map((p, i) => '<li><span class="rp-pn"><b>' + esc(p) + '</b>' + (parts[i] ? '<small>' + esc(parts[i]) + '</small>' : '') + '</span><span class="rp-mark is-' + (+marks[i] >= 4 ? 'ok' : +marks[i] <= 2 ? 'no' : 'mid') + '">' + (+marks[i] || 0) + '/5</span></li>').join('') + '</ol>' +
        ((n.strengths || []).length ? '<h3>What went well</h3><ul class="rp-ul">' + n.strengths.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '') +
        ((n.fix || []).length ? '<h3>Fix next time</h3><ul class="rp-ul">' + n.fix.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '') +
        (n.next ? '<p class="rp-next"><b>Next drill:</b> ' + esc(n.next) + '</p>' : '') +
        '<details class="rp-tr"><summary>Read the call</summary><div class="rp-log">' + (x.transcript || []).map(l => '<div class="rp-line is-' + (l.r === 'rep' ? 'rep' : 'seller') + '"><b>' + (l.r === 'rep' ? (isOwner() && !x.fresh && x.who ? esc(x.who) : 'You') : 'Seller') + '</b><p>' + esc(l.t) + '</p></div>').join('') + '</div></details>' +
        '<p class="p-hint">' + (x.server ? 'The AI coach scores on the same 10 parts as Call scoring. The system saved this score, so it counts as your practice grade.' : 'The AI coach scores on the same 10 parts as Call scoring. This call was saved before scores were locked, so it doesn’t count as a grade.') + '</p>' +
        '<div class="rp-acts">' + (x.scenario_id || (S.cur && x.fresh) ? '<button type="button" class="p-btn" data-rpstart="' + (x.scenario_id || S.cur.id) + '">Call this seller again</button>' : '') +
        '<button type="button" class="p-btn is-ghost" id="rpBack">Back to practice</button>' +
        (isOwner() && !x.fresh ? '<button type="button" class="p-btn is-ghost" data-rpdel="' + x.id + '">Delete this call</button>' : '') + '</div></section>';
    window.scrollTo(0, 0);
  }
  async function openPast(id){
    const r = await safe(db().from('roleplay_sessions').select('*').eq('id', id).maybeSingle());
    if (r.error || !r.data) { toast('Couldn’t open that call. Try again.'); return; }
    drawResult(r.data);
  }

  async function refreshStatus(){
    const r = await safe(db().rpc('roleplay_status'));
    S.st = r.error ? null : r.data;
    return r;
  }
  function wire(el){
    el.addEventListener('click', async ev => {
      const t = ev.target.closest('button'); if (!t || !el.contains(t)) return;
      if (t.dataset.rpstart) start(t.dataset.rpstart);
      else if (t.dataset.rpopen) openPast(t.dataset.rpopen);
      else if (t.dataset.rpdel) {
        if (!confirm('Delete this practice call? This can’t be undone.')) return;
        const r = await safe(db().from('roleplay_sessions').delete().eq('id', t.dataset.rpdel));
        toast(r.error ? 'Couldn’t delete it. Try again.' : 'Practice call deleted.'); if (!r.error) drawPick();
      }
      else if (t.id === 'rpMic') listen();
      else if (t.id === 'rpEnd') { if (!S.lines.some(x => x.r === 'rep')) { drawPick(); return; } S.ended = 'rep'; try { speechSynthesis.cancel(); } catch (e) {} drawCall(); }
      else if (t.id === 'rpScore') score();
      else if (t.id === 'rpBack') { if (S.view === 'call' && S.lines.some(x => x.r === 'rep') && !confirm('Leave this call? It won’t be scored or saved.')) return; clearInterval(S.tick); try { speechSynthesis.cancel(); } catch (e) {} await refreshStatus(); drawPick(); }
    });
    el.addEventListener('change', ev => {
      if (ev.target.id === 'rpVoice') { S.voice = ev.target.checked; if (!S.voice) { S.hands = false; const h = document.getElementById('rpHands'); if (h) h.checked = false; try { speechSynthesis.cancel(); } catch (e) {} } }
      else if (ev.target.id === 'rpHands') { S.hands = ev.target.checked; if (S.hands) { S.voice = true; const v = document.getElementById('rpVoice'); if (v) v.checked = true; listen(); } else if (S.listening && S.rec) try { S.rec.abort(); } catch (e) {} }
    });
    el.addEventListener('keydown', ev => { if (ev.target.id === 'rpIn' && ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); send(); } });
    el.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (ev.target.id === 'rpSay') send();
      else if (ev.target.id === 'rpSet') {
        const cap = Math.round(+document.getElementById('rpCap').value), per = Math.round(+document.getElementById('rpPer').value);
        if (!(cap >= 0 && cap <= 9500) || !(per >= 0 && per <= 100)) { toast('Use 0 to 9,500 units and 0 to 100 calls.'); return; }
        const r = await safe(db().rpc('roleplay_settings_set', { p_daily:cap, p_per_person:per }));
        toast(r.error ? 'Couldn’t save the limits. Try again.' : 'Limits saved.'); if (!r.error) { await refreshStatus(); drawPick(); }
      }
    });
  }

  V.roleplay = {
    title:'AI roleplay', sec:'roleplay',
    async open(el){
      const body = S.body = PX.page(el, 'Practice', 'AI roleplay', 'Call an AI seller, then get scored on the 10 parts of a good call.');
      clearInterval(S.tick); S.cur = null; S.callId = null;
      S.focus = (location.hash.match(/^#roleplay\/(\d+)/) || [])[1] || null;
      const [st, sc] = await Promise.all([refreshStatus(), safe(db().rpc('roleplay_list'))]);
      if (st.error || sc.error) { body.innerHTML = failed(st.error || sc.error); return; }
      if (S.st && !S.st.can) { body.innerHTML = card('Not open for you yet', '', empty('AI roleplay is for people with Deal tools or the Acquisitions, Cold Calling or Lead Management course. Ask Amr to turn one on.')); return; }
      S.scen = Array.isArray(sc.data) ? sc.data : [];
      S.unlock = await readUnlock();
      if (!el.dataset.rpWired) { wire(el); el.dataset.rpWired = '1'; }
      await drawPick();
      const f = document.getElementById('rpFocus');
      if (f) { f.insertAdjacentHTML('afterbegin', '<p class="rp-focus-note">Picked for the module you just finished</p>'); f.scrollIntoView({ block:'center' }); }
      else if (S.focus) toast('That practice seller isn’t available right now. Pick another one below.');
    }
  };
})();
