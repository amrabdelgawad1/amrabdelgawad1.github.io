// Round 52 (Dec 2 2026): the applicant's own page, /join/#s=<status token>. The token comes back from apply_for_job() and
// is shown right after the form; Amr can also copy it from the applicant's card. No sign-in: the long random token is
// the key, and it only opens this one application.
//   R4  the short knowledge and English quiz, scored on submit (hire_quiz_submit). One go.
//   R6  booking a call: Amr's free times in Cairo and New York time (hire_status / hire_book_slot). Booking emails a
//       confirmation to the applicant's own address and rings Amr's bell. They can change the time here too.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const cfg = window.TRACKER_CONFIG || {};
  const db = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth:{ persistSession:false } }) : null;
  const box = $('jStatus'); if (!box) return;
  const TOKEN = /^#s=([0-9a-f-]{36})$/i;
  const STAGE = { applied:['Received', 'I have your application and I read every one myself.'], screened:['In review', 'Your application passed the first look.'],
    voice_test:['In review', 'I am listening to your voice test.'], roleplay:['Roleplay', 'Next is a short practice call with me.'],
    offer:['Offer', 'You are at the offer stage. Watch your email and WhatsApp.'], hired:['Hired', 'Welcome to the team. Your sign-in link comes from me.'],
    rejected:['Closed', 'Thank you for applying. I am not moving forward with this application, and I wish you the best.'] };
  let token = null, data = null, picks = [], booking = false;

  function show(on){
    document.querySelectorAll('.wrap > *').forEach(el => { if (el !== box && !el.classList.contains('top') && !el.classList.contains('foot')) el.classList.toggle('st-off', on); });
    box.hidden = !on;
  }
  async function route(){
    const m = (location.hash || '').match(TOKEN);
    if (!m) { if (token) { token = null; show(false); } return; }
    token = m[1].toLowerCase(); show(true); window.scrollTo(0, 0);
    box.innerHTML = '<p class="fine">Loading your application…</p>';
    await load();
  }
  async function load(){
    if (!db) { box.innerHTML = '<p class="msg err">This page couldn’t load. Refresh it, or email me at amr@amrabdelgawad.site.</p>'; return; }
    const r = await db.rpc('hire_status', { p_token:token });
    if (r.error) { box.innerHTML = '<p class="eyebrow">Your application</p><h1>Link not found</h1><p class="lede">' + esc(r.error.code === 'P0001' ? r.error.message : 'Something went wrong. Try again in a minute.') + '</p>'; return; }
    data = r.data; picks = (data.quiz.questions || []).map(() => null); draw();
  }
  function draw(){
    const d = data, st = STAGE[d.stage] || ['Received', ''], q = d.quiz, b = d.booking;
    box.innerHTML = '<p class="eyebrow">Your application</p><h1>Hi ' + esc(d.first) + '</h1>' +
      '<p class="lede">' + esc(d.job ? d.job + '. ' : '') + '<b class="st-pill">' + esc(st[0]) + '</b> ' + esc(st[1]) + '</p>' +
      '<p class="fine st-keep">Keep this page’s link. It is how you take the quiz and book or change your call. <button type="button" class="st-link" id="stCopy">Copy the link</button></p>' +
      quizHtml(q) + bookHtml(b) +
      '<p class="msg" id="stMsg" role="status"></p>';
  }
  function quizHtml(q){
    if (!q.on && !q.taken) return '';
    if (q.taken) return '<section class="st-card"><h2 class="sub">The quiz</h2><p>Done, thank you. Your score: <b>' + esc(q.score) + '%</b>' + (q.passed ? '. That passes.' : '. That is below the pass mark this time, and I still look at every part of your application.') + '</p></section>';
    if (!q.questions) return '';
    return '<section class="st-card"><h2 class="sub">A short quiz</h2><p class="fine">' + q.questions.length + ' questions about the job and about English. About 3 minutes. You get one go, so take your time. It is scored as soon as you send it.</p>' +
      '<form id="stQuiz" novalidate>' + q.questions.map((x, i) => '<fieldset class="st-q"><legend><span>' + (i + 1) + '.</span> ' + esc(x.q) + '</legend>' +
        x.opts.map((o, j) => '<label class="st-opt"><input type="radio" name="stq' + i + '" value="' + j + '"' + (picks[i] === j ? ' checked' : '') + '> <span>' + esc(o) + '</span></label>').join('') + '</fieldset>').join('') +
      '<p><button class="btn" type="submit" id="stQGo">Send my answers</button></p><p class="msg err" id="stQMsg" role="alert" hidden></p></form></section>';
  }
  function bookHtml(b){
    if (b.booked && !booking) return '<section class="st-card"><h2 class="sub">Your call with me</h2><p><b>' + esc(b.booked.cairo) + '</b> Cairo time<br><span class="fine">' + esc(b.booked.ny) + ' New York time · ' + esc(b.booked.minutes) + ' minutes</span></p>' +
      '<p class="fine">I will call you on the phone or WhatsApp number you gave. A confirmation went to your email.</p>' + (b.can ? '<p><button type="button" class="btn2" id="stChange">Pick another time</button></p>' : '') + '</section>';
    if (!b.can) return data.stage === 'hired' || data.stage === 'rejected' ? '' : '<section class="st-card"><h2 class="sub">Your call with me</h2><p class="fine">Booking a call opens here once I have looked at your application. Check this page again in a few days.</p></section>';
    const slots = b.slots || [];
    const days = {}; slots.forEach(s => { const k = s.cairo.split(',').slice(0, 2).join(','); (days[k] = days[k] || []).push(s); });
    return '<section class="st-card"><h2 class="sub">' + (b.booked ? 'Pick another time' : 'Book your call with me') + '</h2><p class="fine">' + (slots.length ? 'Pick the time that suits you. Times show in Cairo time, with New York time under each.' : 'There are no free times right now. Check this page again in a day or two.') + '</p>' +
      Object.keys(days).map(k => '<h3 class="st-day">' + esc(k) + '</h3><div class="st-slots">' + days[k].map(s => '<button type="button" class="st-slot" data-slot="' + s.id + '"><b>' + esc(s.cairo.split(', ').pop()) + '</b><small>' + esc(s.ny.split(', ').pop()) + ' New York</small></button>').join('') + '</div>').join('') +
      (b.booked ? '<p><button type="button" class="btn2" id="stKeep">Keep my current time</button></p>' : '') + '</section>';
  }
  const msg = (t, err) => { const m = $('stMsg'); if (m) { m.textContent = t; m.classList.toggle('err', !!err); } };

  box.addEventListener('change', e => { const m = (e.target.name || '').match(/^stq(\d+)$/); if (m) picks[+m[1]] = +e.target.value; });
  box.addEventListener('submit', async e => {
    if (e.target.id !== 'stQuiz') return; e.preventDefault();
    const miss = picks.findIndex(p => p == null), qm = $('stQMsg');
    if (miss >= 0) { qm.textContent = 'Please answer question ' + (miss + 1) + '.'; qm.hidden = false; const r = box.querySelector('[name=stq' + miss + ']'); if (r) r.focus(); return; }
    const go = $('stQGo'); go.disabled = true; go.textContent = 'Sending…';
    const r = await db.rpc('hire_quiz_submit', { p_token:token, p_answers:picks });
    if (r.error) { go.disabled = false; go.textContent = 'Send my answers'; qm.textContent = r.error.code === 'P0001' ? r.error.message : 'It didn’t send. Check your connection and try again.'; qm.hidden = false; return; }
    if (window.countEvent) window.countEvent('apply-quiz', 'Took the applicant quiz');
    await load(); msg('Your answers are in. Score: ' + r.data.score + '%.');
  });
  box.addEventListener('click', async e => {
    if (e.target.id === 'stCopy') { try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Copied'; } catch(er) { window.prompt('Your link', location.href); } return; }
    if (e.target.id === 'stChange') { booking = true; draw(); return; }
    if (e.target.id === 'stKeep') { booking = false; draw(); return; }
    const s = e.target.closest('[data-slot]'); if (!s) return;
    box.querySelectorAll('[data-slot]').forEach(x => x.disabled = true); s.classList.add('on');
    const r = await db.rpc('hire_book_slot', { p_token:token, p_slot:+s.dataset.slot });
    if (r.error) { await load(); msg(r.error.code === 'P0001' ? r.error.message : 'It didn’t book. Check your connection and try again.', true); return; }
    if (window.countEvent) window.countEvent('apply-book', 'Booked a call');
    booking = false; await load(); msg('Booked: ' + r.data.cairo + ' Cairo time. A confirmation is on its way to your email.');
    const h = box.querySelector('h2.sub'); if (h) h.scrollIntoView({ behavior:'smooth', block:'start' });
  });
  addEventListener('hashchange', route);
  route();
})();
