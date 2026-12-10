// Round 52 of the Portal Master Feature Plan (Dec 2 2026): hiring part 2. Builds on Round 34 (r34-hire.js).
//   R4  Auto-scored quiz: a short knowledge and English quiz. The applicant takes it right after the /join form or from
//       their status link (/join/#s=<token>, join/status.js). Scored on submit by hire_quiz_submit(); the score shows on
//       the board card. Amr sets the questions, the pass mark and whether it is on in #hiresetup.
//   R5  Roleplay score: the same 10-part, 50-point scorecard as Call scoring (Lesson 1.8, scoring.js), stored on the
//       applicant (job_applications.roleplay / roleplay_total) and shown on the card. Moving a card to Roleplay opens it.
//   R6  Interview booking: #interviews is where Amr sets his free slots (Cairo and New York side by side). The applicant
//       picks one from the status link (hire_book_slot): it lands on the board card, rings Amr's bell (kind interview) and
//       emails a confirmation to the applicant's own address only.
//   R7  Offer letter maker: fills a Word file with fill-in boxes, the same way as Contracts (docx-fill.js). Boxes: {name},
//       {rate}, {pay_type}, {start_date}, {client}, plus {job} and {today}. Amr uploads his own Word file in #hiresetup;
//       without one a plain letter is used. The letter is saved in the private people-docs bucket; once the person is
//       hired it is in their Person files (trigger r52_offer_to_person adds the person_docs row).
//   R10 Certification gates: a card in Invite and access picks the course modules to pass. Until then a rep's My lists and
//       Calling queue show a clear locked message; the database enforces it too (cert_gate_ok() in my_lead_lists(),
//       lead_record_outcome() and the lead_records read policy). Progress comes from course_module_progress().
//   R12 Bench (#bench): hired or approved people with no client in Works for. Filter by niche, hours and scores;
//       "Place with client" sets Works for (members.company_id).
// Nothing here messages an applicant by itself except the booking confirmation the applicant asks for by booking.
// Database: hire_settings, interview_slots, bench_info, job_applications (+ status_token, quiz_*, roleplay*, interview_at,
// offer*); functions hire_status, hire_quiz_submit, hire_book_slot, hire_slot_cancel, cert_gate_status, cert_gate_ok.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, plural, card, empty, failed, pill, f, opt, say, errText, table, tr, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); else if (window.PortalUI) window.PortalUI.toast(t); };
  const first = n => String(n || '').trim().split(/\s+/)[0] || 'them';
  const sure = (b, t) => { if (b.dataset.sure === '1') return true; const o = b.textContent; b.dataset.sure = '1'; b.textContent = t; setTimeout(() => { if (b.isConnected && b.dataset.sure === '1') { b.dataset.sure = ''; b.textContent = o; } }, 4000); return false; };
  const val = id => { const el = $(id); return el ? el.value.trim() : ''; };
  const CAIRO = 'Africa/Cairo', NY = 'America/New_York';
  const fmtZ = (at, tz, o) => { try { return new Intl.DateTimeFormat('en-US', Object.assign({ timeZone:tz, weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }, o || {})).format(new Date(at)); } catch(e) { return ''; } };
  const statusLink = a => 'https://amrabdelgawad.site/join/#s=' + a.status_token;
  // The same 10 parts as the Call scoring scorecard (scoring.js, Lesson 1.8): 1 to 5 each, 50 in all
  const CATS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Getting their number', 'Offer framing', 'Objection handling', 'Listening and talk ratio', 'Close and next step'];
  const band = t => t >= 45 ? 'Ready for live leads' : t >= 38 ? 'Solid. Sharpen one or two areas' : t >= 30 ? 'Keep drilling the stages' : 'Back to the script daily';
  const STAGES = [['applied', 'Applied'], ['screened', 'Screened'], ['voice_test', 'Voice test'], ['roleplay', 'Roleplay']];
  const PAY_TYPES = ['Hourly', 'Hourly plus commission', 'Per appointment', 'Monthly', 'Commission only'];

  let settingsCache = null;
  async function settings(fresh){
    if (settingsCache && !fresh) return settingsCache;
    const r = await safe(db().from('hire_settings').select('*').eq('id', 1).maybeSingle());
    settingsCache = r.data || { quiz:[], quiz_on:false, quiz_pass:70, book_from:'screened', gate_modules:[], gate_exempt:[] };
    return settingsCache;
  }
  let modsCache = null;
  async function modules(){
    if (modsCache) return modsCache;
    const r = await safe(db().rpc('hire_module_list'));   // course_modules has no read policy
    modsCache = r.data || []; return modsCache;
  }
  const companyName = id => ((T().companies || []).find(c => c.id === id) || {}).name || '';

  // ======================================================================
  // Word offer letter (R7)
  // ======================================================================
  const OFFER_TEXT = [
    'OFFER LETTER',
    '{today}',
    'Dear {name},',
    'Thank you for the time you gave to the hiring steps. I am happy to offer you the role of {job}.',
    'PAY',
    'Rate: {rate}',
    'Pay type: {pay_type}',
    'START',
    'Start date: {start_date}',
    'You will work on calls for: {client}',
    'You work as an independent contractor, remotely, on the shifts we agree in the portal. Training comes first: the course modules on your onboarding plan, then roleplay, then live calls.',
    'To accept, sign below and send this letter back to me.',
    'Amr Abdelgawad',
    'Signature: {sign_name}',
    'Date signed: {sign_date}'
  ].join('\n');
  let docxLoading = null;
  const needDocx = () => window.DocxFill ? Promise.resolve(window.DocxFill) : (docxLoading = docxLoading || new Promise((ok1, bad) => {
    const sc = document.createElement('script'); sc.src = '/app/docx-fill.js?v=2'; sc.onload = () => window.DocxFill ? ok1(window.DocxFill) : bad(new Error('Couldn’t load the Word filler. Refresh the page and try again.'));
    sc.onerror = () => { docxLoading = null; bad(new Error('Couldn’t load the Word filler. Check your connection and try again.')); }; document.head.appendChild(sc); }));
  const isSign = k => /^(sign_|initial_)|signature/.test(k);
  async function offerDoc(){
    const D = await needDocx(), s = await settings();
    if (s.offer_path) {
      const r = await db().storage.from('people-docs').download(s.offer_path);
      if (r.error || !r.data) throw new Error('Couldn’t download your offer letter Word file. Try again.');
      return D.read(await r.data.arrayBuffer());
    }
    return D.fromText(OFFER_TEXT);
  }
  function saveBlob(blob, name){
    const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  const fileSafe = s => String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

  // ======================================================================
  // Board hooks (called from r34-hire.js): extra lines on a card, extra sections in the open applicant
  // ======================================================================
  function cardBits(a){
    const b = [];
    if (a.quiz_at) b.push('<span class="r52-b ' + (a.quiz_passed ? 'is-ok' : 'is-no') + '">Quiz ' + esc(a.quiz_score) + '%</span>');
    if (a.interview_at) b.push('<span class="r52-b' + (new Date(a.interview_at) < new Date() ? '' : ' is-due') + '">Call ' + esc(fmtZ(a.interview_at, CAIRO, { weekday:undefined })) + '</span>');
    if (a.roleplay_total != null) b.push('<span class="r52-b">Roleplay ' + esc(a.roleplay_total) + '/50</span>');
    if (a.offer_path) b.push('<span class="r52-b">Offer letter</span>');
    return b.length ? '<small class="r52-bits">' + b.join('') + '</small>' : '';
  }

  async function panel(a, box, ctx){
    if (!box) return;
    const s = await settings();
    if (!box.isConnected) return;
    const rp = a.roleplay || {}, sc = Array.isArray(rp.s) ? rp.s : [];
    const off = a.offer || {};
    const quiz = a.quiz_answers || null;
    box.innerHTML = '<div class="r52-grid">' +
      // status link
      '<section class="r52-sec"><h3 class="r20-h">Status link</h3><p class="p-hint">Their own page: the quiz and, from ' + esc((STAGES.find(x => x[0] === s.book_from) || [, 'Screened'])[1]) + ' on, booking a call. Nothing is sent from here.</p>' +
        '<div class="wk-row"><button type="button" class="p-btn is-ghost" data-r52copy="' + esc(statusLink(a)) + '">Copy status link</button><a class="p-btn is-ghost" href="' + esc(statusLink(a)) + '" target="_blank" rel="noopener">Open it</a></div></section>' +
      // quiz
      '<section class="r52-sec"><h3 class="r20-h">Quiz</h3>' + (a.quiz_at ?
        '<p><b>' + esc(a.quiz_score) + '%</b> ' + pill(a.quiz_passed ? 'Passed' : 'Below the pass mark', a.quiz_passed ? 'ok' : 'no') + ' <small class="p-hint">' + esc((quiz ? quiz.right + ' of ' + quiz.total + ' right · ' : '') + fmtDay(a.quiz_at, { month:'short', day:'numeric' })) + '</small></p>' +
        (quiz && Array.isArray(quiz.quiz) ? '<details class="r52-qd"><summary>See their answers</summary><ol>' + quiz.quiz.map((q, i) => { const p = (quiz.picks || [])[i], okk = p === q.a;
          return '<li class="' + (okk ? 'is-ok' : 'is-no') + '"><b>' + esc(q.q) + '</b><br><small>' + (okk ? 'Right: ' : 'Picked: ' + esc((q.opts || [])[p] || '–') + ' · Right: ') + esc((q.opts || [])[q.a] || '') + '</small></li>'; }).join('') + '</ol></details>' : '')
        : '<p class="p-hint">' + (s.quiz_on ? 'Not taken yet. They can take it from their status link.' : 'The quiz is off. Turn it on in Quiz and offer letter.') + '</p>') + '</section>' +
      // interview
      '<section class="r52-sec"><h3 class="r20-h">Call with you</h3>' + (a.interview_at ?
        '<p><b>' + esc(fmtZ(a.interview_at, CAIRO)) + '</b> Cairo<br><small>' + esc(fmtZ(a.interview_at, NY)) + ' New York</small></p><div class="wk-row"><button type="button" class="p-btn is-ghost" data-r52free="' + a.id + '">Free this time</button><a class="p-btn is-ghost" href="#interviews">Interview slots</a></div><p class="p-hint" id="r52fMsg" role="status"></p>'
        : '<p class="p-hint">No call booked. They pick one of your free slots from their status link. <a href="#interviews">Interview slots</a></p>') + '</section>' +
      '</div>' +
      // roleplay
      '<section class="r52-sec r52-wide" id="r52Rp"><h3 class="r20-h">Roleplay score <small>(50-point scorecard, Lesson 1.8)</small></h3>' +
        '<form class="px-form r52-rp" id="r52RpForm" data-id="' + a.id + '" novalidate>' +
        CATS.map((c, i) => f(c, '<select data-r52rp="' + i + '">' + opt('', '–') + [1, 2, 3, 4, 5].map(n => opt(n, String(n), sc[i] === n)).join('') + '</select>')).join('') +
        f('Notes (only you)', '<textarea id="r52RpNote" rows="2" maxlength="1000">' + esc(rp.note || '') + '</textarea>', 'px-wide') +
        '<div class="wk-row px-wide"><button class="p-btn" type="submit">Save roleplay score</button><span class="p-hint" id="r52RpTot" role="status">' + esc(totalText(sc)) + '</span></div></form>' +
        (a.roleplay_at ? '<p class="p-hint">Saved ' + esc(fmtDay(a.roleplay_at, { month:'short', day:'numeric' })) + ': <b>' + esc(a.roleplay_total) + ' of 50</b>, ' + esc(band(a.roleplay_total)) + '.</p>' : '') + '</section>' +
      // offer letter
      '<section class="r52-sec r52-wide" id="r52Of"><h3 class="r20-h">Offer letter</h3>' +
        '<form class="px-form" id="r52OfForm" data-id="' + a.id + '" novalidate>' +
          f('Name', '<input type="text" id="r52oName" maxlength="80" value="' + esc(off.name || a.name || '') + '">') +
          f('Rate', '<input type="text" id="r52oRate" maxlength="60" value="' + esc(off.rate || '') + '" placeholder="$3.50 an hour">') +
          f('Pay type', '<select id="r52oType">' + PAY_TYPES.map(p => opt(p, p, (off.pay_type || 'Hourly') === p)).join('') + '</select>') +
          f('Start date', '<input type="date" id="r52oStart" value="' + esc(off.start_date || isoDay(new Date(Date.now() + 7 * 864e5))) + '">') +
          f('Client', '<select id="r52oClient">' + opt('', 'Pick later (prints a blank line)') + (T().companies || []).map(c => opt(c.id, c.name, +off.client_id === c.id)).join('') + '</select>') +
          '<div class="wk-row px-wide"><button class="p-btn" type="submit">Make the offer letter</button>' + (a.offer_path ? '<button type="button" class="p-btn is-ghost" data-r52odl="' + esc(a.offer_path) + '">Download the saved one</button>' : '') + '</div>' +
          '<p class="p-hint px-wide">' + (s.offer_path ? 'Fills your Word file ' + esc(s.offer_name || '') + '.' : 'Uses the plain letter. Upload your own Word file in Quiz and offer letter.') + ' It downloads and is saved ' + (a.hired_user ? 'in ' + esc(first(a.name)) + '’s Person files.' : 'with the applicant, and goes into their Person files when you hire them.') + ' Nothing is sent to them.</p>' +
          '<p class="p-hint px-wide" id="r52oMsg" role="status"></p></form></section>';
    box.onclick = async e => {
      const cp = e.target.closest('[data-r52copy]');
      if (cp) { try { await navigator.clipboard.writeText(cp.dataset.r52copy); toast('Status link copied'); } catch(er) { window.prompt('Status link', cp.dataset.r52copy); } return; }
      const fr = e.target.closest('[data-r52free]');
      if (fr) {
        if (!sure(fr, 'Sure? Free it')) return;
        fr.disabled = true;
        const sl = await safe(db().from('interview_slots').select('id').eq('app_id', a.id).maybeSingle());
        const x = sl.data ? await safe(db().rpc('hire_slot_cancel', { p_slot:sl.data.id })) : await safe(db().from('job_applications').update({ interview_at:null }).eq('id', a.id));
        if (x.error) { fr.disabled = false; say('r52fMsg', errText(x, 'Couldn’t free it. Try again.')); return; }
        toast('The time is free again. Nothing was sent to ' + first(a.name) + '.'); await ctx.reload(); return;
      }
      const dl = e.target.closest('[data-r52odl]');
      if (dl) {
        dl.disabled = true; const r = await db().storage.from('people-docs').download(dl.dataset.r52odl); dl.disabled = false;
        if (r.error || !r.data) { say('r52oMsg', 'Couldn’t download it. Try again.'); return; }
        saveBlob(r.data, 'Offer letter - ' + fileSafe(a.name) + '.docx'); return;
      }
    };
    box.onchange = e => { if (e.target.dataset.r52rp != null) say('r52RpTot', totalText(rpVals())); };
    box.onsubmit = async e => {
      e.preventDefault();
      if (e.target.id === 'r52RpForm') {
        const v = rpVals(), n = v.filter(Boolean).length;
        if (n < CATS.length) { say('r52RpTot', 'Score all 10 parts first (' + n + ' of 10 done).'); return; }
        const tot = v.reduce((t, x) => t + x, 0);
        const x = await safe(db().from('job_applications').update({ roleplay:{ s:v, note:val('r52RpNote') || null }, roleplay_total:tot, roleplay_at:new Date().toISOString() }).eq('id', a.id));
        if (x.error) { say('r52RpTot', errText(x, 'Couldn’t save it. Try again.')); return; }
        toast('Roleplay score saved: ' + tot + ' of 50.'); await ctx.reload(); return;
      }
      if (e.target.id === 'r52OfForm') {
        const btn = e.target.querySelector('[type=submit]');
        const o = { name:val('r52oName'), rate:val('r52oRate'), pay_type:val('r52oType'), start_date:val('r52oStart'), client_id:+val('r52oClient') || null };
        if (o.name.length < 2) { say('r52oMsg', 'Add their name.'); return; }
        if (!o.rate) { say('r52oMsg', 'Add the rate.'); $('r52oRate').focus(); return; }
        if (!o.start_date) { say('r52oMsg', 'Pick the start date.'); return; }
        btn.disabled = true; say('r52oMsg', 'Filling the Word file…');
        try {
          const post = a.post_id ? await safe(db().from('job_posts').select('title').eq('id', a.post_id).maybeSingle()) : { data:null };
          const values = { name:o.name, rate:o.rate, pay_type:o.pay_type, start_date:fmtDay(o.start_date, { month:'long', day:'numeric', year:'numeric' }),
            client:o.client_id ? companyName(o.client_id) : '', job:(post.data && post.data.title) || 'Calling rep', today:fmtDay(isoDay(new Date()), { month:'long', day:'numeric', year:'numeric' }) };
          const D = await needDocx(), doc = await offerDoc();
          const blob = await D.fill(doc, k => isSign(k) ? '____________________' : (values[k] ? values[k] : '________'));
          const path = 'applicants/' + a.id + '/offer-' + isoDay(new Date()) + '-' + Date.now().toString(36) + '.docx';
          say('r52oMsg', 'Saving it…');
          const up = await db().storage.from('people-docs').upload(path, blob, { contentType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document', upsert:false });
          if (up.error) throw new Error('Couldn’t save the letter (' + (up.error.message || 'network') + '). Try again.');
          const x = await safe(db().from('job_applications').update({ offer:o, offer_path:path, offer_at:new Date().toISOString() }).eq('id', a.id));
          if (x.error) { await db().storage.from('people-docs').remove([path]); throw new Error(errText(x, 'Couldn’t save the letter. Try again.')); }
          saveBlob(blob, 'Offer letter - ' + fileSafe(o.name) + ' - ' + isoDay(new Date()) + '.docx');
          toast('Offer letter made and saved.'); await ctx.reload();
        } catch(er) { btn.disabled = false; say('r52oMsg', er.message || 'Couldn’t make the letter. Try again.'); }
      }
    };
    if (ctx.focus === 'roleplay') { const r = $('r52Rp'); if (r) { r.scrollIntoView({ behavior:'smooth', block:'start' }); const s0 = r.querySelector('select'); if (s0) s0.focus({ preventScroll:true }); } }
  }
  const rpVals = () => CATS.map((c, i) => { const el = document.querySelector('[data-r52rp="' + i + '"]'); return el && el.value ? +el.value : 0; });
  function totalText(v){ const n = v.filter(Boolean).length, t = v.reduce((a, b) => a + (b || 0), 0); return n === CATS.length ? 'Total: ' + t + ' of 50 · ' + band(t) : n + ' of 10 scored'; }
  window.R52 = { cardBits, panel };

  // ======================================================================
  // R6  Interview slots (owner)
  // ======================================================================
  V.interviews = { title:'Interview slots', sec:'owner', app:'people', async open(el, ok){
    const body = PX.page(el, 'People', 'Interview slots', 'Your free times for a call with an applicant. Each one shows in Cairo and New York time. Applicants pick one from their status link; the booking lands on the Applicant board and rings your bell.');
    let slots = [], apps = [];
    const S = { zone:CAIRO, showPast:false };
    async function load(){
      const since = new Date(Date.now() - 14 * 864e5).toISOString();
      const r = await safe(db().from('interview_slots').select('*').gte('starts_at', since).order('starts_at').limit(500));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      slots = r.data || [];
      const ids = slots.filter(x => x.app_id).map(x => x.app_id);
      apps = ids.length ? ((await safe(db().from('job_applications').select('id,name,stage').in('id', ids))).data || []) : [];
      draw();
    }
    function draw(){
      const now = Date.now(), list = slots.filter(x => S.showPast || new Date(x.starts_at).getTime() > now - 3600e3);
      const past = slots.filter(x => new Date(x.starts_at).getTime() <= now - 3600e3 && !x.app_id).length;
      body.innerHTML = card('Add free times', '', '<form class="px-form r52-form" id="r52sForm" novalidate>' +
          f('Times typed in', '<select id="r52sZone">' + opt(CAIRO, 'Cairo time', S.zone === CAIRO) + opt(NY, 'New York time', S.zone === NY) + '</select>') +
          f('Day', '<input type="date" id="r52sDay" value="' + esc(isoDay(new Date(Date.now() + 864e5))) + '">') +
          f('First call starts', '<input type="time" id="r52sFrom" value="15:00">') +
          f('How many calls in a row', '<input type="number" id="r52sN" min="1" max="16" value="3">') +
          f('Each call (minutes)', '<input type="number" id="r52sMin" min="5" max="180" value="20">') +
          f('Break between calls (minutes)', '<input type="number" id="r52sGap" min="0" max="120" value="10">') +
          '<div class="wk-row px-wide"><button class="p-btn" type="submit">Add these times</button><span class="p-hint" id="r52sMsg" role="status"></span></div>' +
          '<p class="p-hint px-wide" id="r52sPrev"></p></form>') +
        card('Your times', plural(list.filter(x => !x.app_id && new Date(x.starts_at) > new Date()).length, 'free time'),
          (list.length ? table(['Cairo', 'New York', 'Length', 'Booked by', ''], list.map(x => { const a = apps.find(y => y.id === x.app_id), past = new Date(x.starts_at) < new Date();
            return tr(['<b>' + esc(fmtZ(x.starts_at, CAIRO)) + '</b>', esc(fmtZ(x.starts_at, NY)), esc(x.minutes + ' min'),
              a ? '<a href="#hiring/' + a.id + '">' + esc(a.name) + '</a>' + (x.booked_at ? '<br><small>booked ' + esc(fmtDay(x.booked_at, { month:'short', day:'numeric' })) + '</small>' : '') : (past ? '<span class="p-hint">Not booked</span>' : pill('Free', 'ok')),
              a ? '<button type="button" class="p-btn is-ghost" data-r52sfree="' + x.id + '">Free it</button>' : '<button type="button" class="p-btn is-ghost r34-no" data-r52sdel="' + x.id + '">Delete</button>']); }))
            : empty('No times yet. Add a few above so applicants can book a call.')) +
          '<div class="wk-row"><label class="p20-chk"><input type="checkbox" id="r52sPast"' + (S.showPast ? ' checked' : '') + '> Show past times (last 14 days)</label>' +
            (past ? '<button type="button" class="p-btn is-ghost" id="r52sClear">Delete ' + plural(past, 'past free time') + '</button>' : '') + '</div>' +
          '<p class="p-hint">Freeing or deleting a time sends nothing. Applicants only see free times at least 2 hours ahead, up to 30 days out.</p><p class="p-hint" id="r52sTop" role="status"></p>');
      preview();
    }
    function times(){
      const day = val('r52sDay'), from = val('r52sFrom'), n = Math.min(16, Math.max(1, +val('r52sN') || 1)), min = Math.min(180, Math.max(5, +val('r52sMin') || 20)), gap = Math.min(120, Math.max(0, +val('r52sGap') || 0));
      if (!day || !from) return [];
      const t0 = zonedToUtc(day, from, S.zone).getTime();
      return Array.from({ length:n }, (_, i) => ({ starts_at:new Date(t0 + i * (min + gap) * 60e3).toISOString(), minutes:min }));
    }
    function preview(){
      const p = $('r52sPrev'); if (!p) return;
      const t = times();
      p.textContent = t.length ? 'Adds: ' + t.map(x => fmtZ(x.starts_at, CAIRO, { weekday:undefined, month:undefined, day:undefined }) + ' Cairo (' + fmtZ(x.starts_at, NY, { weekday:undefined, month:undefined, day:undefined }) + ' New York)').join(', ') : '';
    }
    await load();
    body.addEventListener('input', e => { if (e.target.closest('#r52sForm')) { if (e.target.id === 'r52sZone') S.zone = e.target.value; preview(); } });
    body.addEventListener('change', e => { if (e.target.id === 'r52sZone') { S.zone = e.target.value; preview(); } if (e.target.id === 'r52sPast') { S.showPast = e.target.checked; draw(); } });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'r52sForm') return; e.preventDefault();
      const t = times().filter(x => new Date(x.starts_at) > new Date());
      if (!t.length) { say('r52sMsg', 'Pick a day and time in the future.'); return; }
      const clash = t.filter(x => slots.some(s => Math.abs(new Date(s.starts_at) - new Date(x.starts_at)) < Math.max(s.minutes, x.minutes) * 60e3));
      const add = t.filter(x => !clash.includes(x));
      if (!add.length) { say('r52sMsg', 'Those times overlap times you already have.'); return; }
      say('r52sMsg', 'Adding…');
      const x = await safe(db().from('interview_slots').insert(add));
      if (x.error) { say('r52sMsg', errText(x, 'Couldn’t add them. Try again.')); return; }
      await load(); say('r52sTop', 'Added ' + plural(add.length, 'time') + (clash.length ? '. Skipped ' + clash.length + ' that overlap times you already have.' : '.'));
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.r52sdel) { b.disabled = true; const x = await safe(db().from('interview_slots').delete().eq('id', +b.dataset.r52sdel).is('app_id', null)); if (x.error) { b.disabled = false; say('r52sTop', errText(x, 'Couldn’t delete it.')); return; } await load(); return; }
      if (b.dataset.r52sfree) { if (!sure(b, 'Sure? Free it')) return; b.disabled = true; const x = await safe(db().rpc('hire_slot_cancel', { p_slot:+b.dataset.r52sfree })); if (x.error) { b.disabled = false; say('r52sTop', errText(x, 'Couldn’t free it.')); return; } await load(); say('r52sTop', 'Freed. Nothing was sent to the applicant.'); return; }
      if (b.id === 'r52sClear') { b.disabled = true; await safe(db().from('interview_slots').delete().is('app_id', null).lt('starts_at', new Date(Date.now() - 3600e3).toISOString())); await load(); }
    });
  }};

  // ======================================================================
  // R4 + R7  Quiz and offer letter settings (owner)
  // ======================================================================
  V.hiresetup = { title:'Quiz and offer letter', sec:'owner', app:'people', async open(el, ok){
    const body = PX.page(el, 'People', 'Quiz and offer letter', 'The short quiz applicants take after the Join form or from their status link, when booking a call opens, and the Word file the offer letter fills.');
    let s = await settings(true);
    if (!ok()) return;
    let Q = JSON.parse(JSON.stringify(s.quiz || []));
    function qHtml(q, i){
      return '<fieldset class="r52-q" data-i="' + i + '"><legend>Question ' + (i + 1) + '</legend>' +
        f('Kind', '<select data-k="kind">' + opt('knowledge', 'Knowledge', q.kind !== 'english') + opt('english', 'English', q.kind === 'english') + '</select>') +
        f('Question', '<input type="text" data-k="q" maxlength="300" value="' + esc(q.q || '') + '">', 'px-wide') +
        [0, 1, 2, 3].map(j => '<label class="r52-opt"><input type="radio" name="r52a' + i + '" value="' + j + '"' + (q.a === j ? ' checked' : '') + ' aria-label="Answer ' + (j + 1) + ' is right"><input type="text" data-o="' + j + '" maxlength="200" value="' + esc((q.opts || [])[j] || '') + '" placeholder="Answer ' + (j + 1) + '" aria-label="Answer ' + (j + 1) + '"></label>').join('') +
        '<div class="wk-row px-wide"><small class="p-hint">Tick the right answer.</small><button type="button" class="p-btn is-ghost r34-no" data-r52qdel="' + i + '">Remove</button></div></fieldset>';
    }
    function read(){
      body.querySelectorAll('.r52-q').forEach(fs => {
        const i = +fs.dataset.i, q = Q[i]; if (!q) return;
        q.kind = fs.querySelector('[data-k=kind]').value; q.q = fs.querySelector('[data-k=q]').value.trim();
        q.opts = [0, 1, 2, 3].map(j => fs.querySelector('[data-o="' + j + '"]').value.trim()).filter((x, j, arr) => x || arr.slice(j).some(Boolean));
        const r = fs.querySelector('input[type=radio]:checked'); q.a = r ? +r.value : null;
      });
    }
    function draw(){
      body.innerHTML = card('Quiz', plural(Q.length, 'question'), '<form class="px-form r52-form" id="r52qForm" novalidate>' +
          '<label class="p20-chk px-wide"><input type="checkbox" id="r52qOn"' + (s.quiz_on ? ' checked' : '') + '> Quiz is on (applicants see it after applying and on their status link)</label>' +
          f('Pass mark (%)', '<input type="number" id="r52qPass" min="0" max="100" value="' + esc(s.quiz_pass) + '">') +
          f('Booking a call opens at', '<select id="r52qBook">' + STAGES.map(([k, v]) => opt(k, v, s.book_from === k)).join('') + '</select>') +
          '<p class="p-hint px-wide">Booking opens when you move their card to this stage (or later). Hired and Rejected never see booking.</p>' +
          '<div class="px-wide" id="r52qList">' + Q.map(qHtml).join('') + '</div>' +
          '<div class="wk-row px-wide"><button type="button" class="p-btn is-ghost" id="r52qAdd">+ Add a question</button><button class="p-btn" type="submit">Save quiz</button><span class="p-hint" id="r52qMsg" role="status"></span></div>' +
          '<p class="p-hint px-wide">Changing questions doesn’t change scores already given. Each saved answer keeps the questions it was scored on.</p></form>') +
        card('Offer letter Word file', s.offer_path ? esc(s.offer_name || 'Your Word file') : 'Plain letter',
          '<p>The offer letter fills these boxes: <code>{name}</code> <code>{rate}</code> <code>{pay_type}</code> <code>{start_date}</code> <code>{client}</code>, and also <code>{job}</code> and <code>{today}</code>. Signature boxes such as <code>{sign_name}</code> stay blank lines, the same as Contracts.</p>' +
          (s.offer_path ? '<p class="p-hint">Using <b>' + esc(s.offer_name || 'your Word file') + '</b>' + (s.offer_fields && s.offer_fields.length ? ', boxes found: ' + esc(s.offer_fields.join(', ')) : '') + '.</p>' : '<p class="p-hint">No Word file yet, so a plain letter is used. Download it, change it in Word, and upload it back.</p>') +
          '<div class="wk-row"><button type="button" class="p-btn is-ghost" id="r52oPlain">Download the plain letter as Word</button>' +
            (s.offer_path ? '<button type="button" class="p-btn is-ghost" id="r52oCur">Download your Word file</button><button type="button" class="p-btn is-ghost r34-no" id="r52oDrop">Go back to the plain letter</button>' : '') + '</div>' +
          '<label class="sc-f">Upload a Word file (.docx)<input type="file" id="r52oFile" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label>' +
          '<p class="p-hint" id="r52oSet" role="status"></p>');
    }
    draw();
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'r52qAdd') { read(); Q.push({ kind:'knowledge', q:'', opts:['', '', '', ''], a:0 }); draw(); const l = body.querySelectorAll('.r52-q'); l[l.length - 1].querySelector('[data-k=q]').focus(); return; }
      if (b.dataset.r52qdel != null) { read(); Q.splice(+b.dataset.r52qdel, 1); draw(); return; }
      if (b.id === 'r52oPlain') { const D = await needDocx(); saveBlob(await D.fill(D.fromText(OFFER_TEXT), k => '{' + k + '}'), 'Offer letter template.docx'); return; }
      if (b.id === 'r52oCur') { const r = await db().storage.from('people-docs').download(s.offer_path); if (r.data) saveBlob(r.data, s.offer_name || 'Offer letter.docx'); return; }
      if (b.id === 'r52oDrop') {
        if (!sure(b, 'Sure? Use the plain letter')) return;
        const old = s.offer_path;
        const x = await safe(db().from('hire_settings').update({ offer_path:null, offer_name:null, offer_fields:[], updated_at:new Date().toISOString() }).eq('id', 1));
        if (x.error) { say('r52oSet', errText(x, 'Couldn’t change it.')); return; }
        if (old) await db().storage.from('people-docs').remove([old]);
        s = await settings(true); draw(); say('r52oSet', 'Back to the plain letter.');
      }
    });
    body.addEventListener('change', async e => {
      if (e.target.id !== 'r52oFile') return;
      const file = e.target.files[0]; if (!file) return;
      if (!/\.docx$/i.test(file.name)) { say('r52oSet', 'That isn’t a Word file. Save it as .docx and pick it again.'); return; }
      say('r52oSet', 'Reading it…');
      let fields;
      try { const D = await needDocx(); fields = D.fields(await D.read(await file.arrayBuffer())).fields; }
      catch(er) { say('r52oSet', 'Couldn’t read it: ' + (er.message || 'not a Word file') + '. Save it as .docx again and pick it again.'); return; }
      const need = ['name', 'rate', 'pay_type', 'start_date', 'client'].filter(k => !fields.includes(k));
      const path = 'templates/offer-letter-' + Date.now().toString(36) + '.docx', old = s.offer_path;
      const up = await db().storage.from('people-docs').upload(path, file, { contentType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document', upsert:false });
      if (up.error) { say('r52oSet', 'Couldn’t upload it: ' + (up.error.message || 'try again.')); return; }
      const x = await safe(db().from('hire_settings').update({ offer_path:path, offer_name:file.name.slice(0, 120), offer_fields:fields, updated_at:new Date().toISOString() }).eq('id', 1));
      if (x.error) { await db().storage.from('people-docs').remove([path]); say('r52oSet', errText(x, 'Couldn’t save it.')); return; }
      if (old) await db().storage.from('people-docs').remove([old]);
      s = await settings(true); draw();
      say('r52oSet', 'Saved. ' + (need.length ? 'It has no box for: ' + need.join(', ') + '. Those just won’t print.' : 'All five boxes are there.'));
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'r52qForm') return; e.preventDefault();
      read();
      const bad = Q.findIndex(q => !q.q || (q.opts || []).filter(Boolean).length < 2 || q.a == null || !(q.opts || [])[q.a]);
      if (bad >= 0) { say('r52qMsg', 'Question ' + (bad + 1) + ' needs the question, at least two answers and the right one ticked.'); return; }
      const pass = Math.min(100, Math.max(0, Math.round(+val('r52qPass') || 0)));
      const row = { quiz_on:$('r52qOn').checked, quiz_pass:pass, book_from:val('r52qBook'), quiz:Q.map(q => ({ kind:q.kind, q:q.q, opts:q.opts.filter(Boolean), a:q.a })), updated_at:new Date().toISOString() };
      const x = await safe(db().from('hire_settings').update(row).eq('id', 1));
      if (x.error) { say('r52qMsg', errText(x, 'Couldn’t save it. Try again.')); return; }
      s = await settings(true); Q = JSON.parse(JSON.stringify(s.quiz || [])); draw(); say('r52qMsg', 'Saved.');
    });
  }};

  // ======================================================================
  // R12  Bench (owner)
  // ======================================================================
  V.bench = { title:'Bench', sec:'owner', app:'people', async open(el, ok){
    const body = PX.page(el, 'People', 'Bench', 'Hired or approved people with no client in Works for yet, ready for the next client. Approved means their card is at Offer on the Applicant board.');
    const S = { niche:'', hours:'', quiz:0, rp:0, edit:null };
    let rows = [];
    async function load(){
      const [m, a, b, p] = await Promise.all([safe(db().from('members').select('user_id,name,email,role,company_id,active,created_at').eq('active', true)),
        safe(db().from('job_applications').select('id,name,email,hours,stage,post_id,quiz_score,quiz_passed,roleplay_total,hired_user,created_at').in('stage', ['offer', 'hired']).order('created_at', { ascending:false }).limit(1000)),
        safe(db().from('bench_info').select('*')), safe(db().from('job_posts').select('id,kind,title'))]);
      if (!ok()) return;
      if (m.error) { body.innerHTML = failed(m.error); return; }
      const me = (T().user || {}).id, apps = a.data || [], info = b.data || [], posts = p.data || [];
      const kindOf = ap => { const po = ap && posts.find(x => x.id === ap.post_id); return po ? (po.kind || po.title || '') : ''; };
      const appOf = u => apps.find(x => x.hired_user === u.user_id) || apps.find(x => x.email && u.email && x.email.toLowerCase() === u.email.toLowerCase());
      rows = (m.data || []).filter(u => u.user_id !== me && !u.company_id && ['agent', 'manager'].includes(u.role)).map(u => {
        const ap = appOf(u), bi = info.find(x => x.user_id === u.user_id) || {};
        return { kind:'member', id:u.user_id, name:u.name, niche:bi.niche || kindOf(ap), hours:bi.hours || (ap && ap.hours) || '', note:bi.note || '', quiz:ap ? ap.quiz_score : null, rp:ap ? ap.roleplay_total : null, app:ap ? ap.id : null, since:u.created_at };
      });
      apps.filter(x => x.stage === 'offer' && !(m.data || []).some(u => u.user_id === x.hired_user || (u.email && x.email && u.email.toLowerCase() === x.email.toLowerCase())))
        .forEach(ap => rows.push({ kind:'applicant', id:'a' + ap.id, name:ap.name, niche:kindOf(ap), hours:ap.hours || '', note:'', quiz:ap.quiz_score, rp:ap.roleplay_total, app:ap.id, since:ap.created_at }));
      draw();
    }
    const shown = () => rows.filter(r => (!S.niche || r.niche === S.niche) && (!S.hours || r.hours === S.hours) && (!S.quiz || (r.quiz || 0) >= S.quiz) && (!S.rp || (r.rp || 0) >= S.rp));
    function draw(){
      const niches = [...new Set(rows.map(r => r.niche).filter(Boolean))].sort(), hours = [...new Set(rows.map(r => r.hours).filter(Boolean))].sort();
      const list = shown(), cos = T().companies || [];
      body.innerHTML = '<div class="px-tools r34-tools"><label class="sc-f">Niche<select id="r52bN">' + opt('', 'All') + niches.map(n => opt(n, n, S.niche === n)).join('') + '</select></label>' +
          '<label class="sc-f">Hours<select id="r52bH">' + opt('', 'All') + hours.map(n => opt(n, n, S.hours === n)).join('') + '</select></label>' +
          '<label class="sc-f">Quiz at least<select id="r52bQ">' + [0, 50, 60, 70, 80, 90].map(n => opt(n, n ? n + '%' : 'Any', S.quiz === n)).join('') + '</select></label>' +
          '<label class="sc-f">Roleplay at least<select id="r52bR">' + [0, 30, 38, 45].map(n => opt(n, n ? n + ' of 50' : 'Any', S.rp === n)).join('') + '</select></label>' +
          '<a class="p-btn is-ghost" href="#hiring">Applicant board</a><span class="p-hint" id="r52bMsg" role="status"></span></div>' +
        card('On the bench', plural(list.length, 'person', 'people'), list.length ? table(['Person', 'Niche', 'Hours', 'Quiz', 'Roleplay', 'Place with client'], list.map(r => tr([
          '<b>' + esc(r.name) + '</b><br><small>' + (r.kind === 'member' ? 'Team member' : 'Approved, not hired yet') + (r.app ? ' · <a href="#hiring/' + r.app + '">card</a>' : '') + '</small>' + (r.note ? '<br><small>' + esc(r.note) + '</small>' : ''),
          S.edit === r.id ? '<input type="text" class="r52-in" id="r52eN" maxlength="60" value="' + esc(r.niche) + '" aria-label="Niche">' : esc(r.niche || '–'),
          S.edit === r.id ? '<input type="text" class="r52-in" id="r52eH" maxlength="60" value="' + esc(r.hours) + '" aria-label="Hours"><br><input type="text" class="r52-in" id="r52eNote" maxlength="500" value="' + esc(r.note) + '" placeholder="Note" aria-label="Note">' : esc(r.hours || '–'),
          r.quiz != null ? esc(r.quiz + '%') : '–', r.rp != null ? esc(r.rp + '/50') : '–',
          r.kind === 'member' ? (S.edit === r.id ? '<button type="button" class="p-btn" data-r52bsave="' + esc(r.id) + '">Save</button><button type="button" class="p-btn is-ghost" data-r52bx>Cancel</button>'
            : '<div class="wk-row"><select data-r52bco="' + esc(r.id) + '" aria-label="Client for ' + esc(r.name) + '">' + opt('', 'Pick a client') + cos.map(c => opt(c.id, c.name)).join('') + '</select><button type="button" class="p-btn" data-r52bplace="' + esc(r.id) + '">Place with client</button><button type="button" class="p-btn is-ghost" data-r52bedit="' + esc(r.id) + '">Edit</button></div>')
            : '<a class="p-btn is-ghost" href="#hiring/' + r.app + '">Hire first</a>'
        ]))) : empty(rows.length ? 'Nobody matches these filters.' : 'Nobody on the bench. Everyone hired has a client in Works for.')) +
        '<p class="p-hint">Niche starts from the job they applied for and hours from their application. Edit changes them here only.</p>';
    }
    await load();
    body.addEventListener('change', e => {
      const m = { r52bN:'niche', r52bH:'hours', r52bQ:'quiz', r52bR:'rp' }[e.target.id]; if (!m) return;
      S[m] = m === 'quiz' || m === 'rp' ? +e.target.value : e.target.value; draw();
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.r52bedit) { S.edit = b.dataset.r52bedit; draw(); $('r52eN').focus(); return; }
      if (b.hasAttribute('data-r52bx')) { S.edit = null; draw(); return; }
      if (b.dataset.r52bsave) {
        const x = await safe(db().from('bench_info').upsert({ user_id:b.dataset.r52bsave, niche:val('r52eN') || null, hours:val('r52eH') || null, note:val('r52eNote') || null, updated_at:new Date().toISOString() }));
        if (x.error) { say('r52bMsg', errText(x, 'Couldn’t save.')); return; }
        S.edit = null; await load(); say('r52bMsg', 'Saved.'); return;
      }
      if (b.dataset.r52bplace) {
        const uid = b.dataset.r52bplace, sel = body.querySelector('[data-r52bco="' + uid + '"]'), co = +(sel && sel.value);
        if (!co) { say('r52bMsg', 'Pick a client first.'); if (sel) sel.focus(); return; }
        b.disabled = true;
        const x = await safe(db().from('members').update({ company_id:co }).eq('user_id', uid));
        if (x.error) { b.disabled = false; say('r52bMsg', errText(x, 'Couldn’t place them. Try again.')); return; }
        const r = rows.find(y => y.id === uid);
        await load(); say('r52bMsg', (r ? r.name : 'They') + ' now works for ' + companyName(co) + '.');
      }
    });
  }};

  // ======================================================================
  // R10  Certification gates: the card in Invite and access (owner)
  // ======================================================================
  async function gateCard(){
    const host = document.querySelector('#pPeople .pp'); if (!host) return;
    let box = $('r52Gate');
    if (!box) { box = document.createElement('section'); box.id = 'r52Gate'; box.className = 'p-card r52-gate'; const inv = $('ppInvite'); (inv || host.firstElementChild).insertAdjacentElement('afterend', box); }
    if (box.dataset.busy) return; box.dataset.busy = '1';
    const [s, mods, ppl] = await Promise.all([settings(true), modules(), safe(db().from('members').select('user_id,name,role,active').eq('active', true).order('name'))]);
    const me = (T().user || {}).id, people = (ppl.data || []).filter(p => p.user_id !== me);
    const need = new Set(s.gate_modules || []), exempt = new Set(s.gate_exempt || []);
    const open = box.dataset.open === '1';
    box.innerHTML = '<div class="p-card-head"><h2>Certification gates</h2><span><button type="button" class="p-btn is-ghost" id="r52gT" aria-expanded="' + open + '">' + (open ? 'Hide' : need.size ? plural(need.size, 'module') + ' to pass' : 'Off') + '</button></span></div>' +
      '<div id="r52gBody"' + (open ? '' : ' hidden') + '><p class="p-hint">Reps can open My lists and the Calling queue only after they pass these Acquisitions course modules (every lesson, quiz and assignment done). With none ticked, nothing is locked.</p>' +
      '<form id="r52gForm" class="px-form" novalidate><fieldset class="r34-fs px-wide"><legend>Modules to pass</legend><div class="r34-mods">' +
        mods.map(m => '<label class="p20-chk"><input type="checkbox" name="r52gM" value="' + esc(m.id) + '"' + (need.has(m.id) ? ' checked' : '') + '> ' + esc(m.number + '. ' + (m.title || m.id)) + '</label>').join('') + '</div></fieldset>' +
        '<fieldset class="r34-fs px-wide"><legend>Let through without the modules</legend><div class="r34-mods">' +
        (people.length ? people.map(p => '<label class="p20-chk"><input type="checkbox" name="r52gX" value="' + esc(p.user_id) + '"' + (exempt.has(p.user_id) ? ' checked' : '') + '> ' + esc(p.name) + '</label>').join('') : '<p class="p-hint">Nobody on the team yet.</p>') +
        '</div><p class="p-hint">Tick people who already call for you, so a new gate doesn’t lock them out.</p></fieldset>' +
        '<div class="wk-row px-wide"><button class="p-btn" type="submit">Save gates</button><span class="p-hint" id="r52gMsg" role="status"></span></div></form>' +
      '<div id="r52gWho"></div></div>';
    delete box.dataset.busy;
    if (open && need.size) whoStands(people);
  }
  async function whoStands(people){
    const w = $('r52gWho'); if (!w) return;
    w.innerHTML = '<p class="p-loading">Checking who has passed…</p>';
    const res = await Promise.all(people.map(p => safe(db().rpc('cert_gate_status', { p_user:p.user_id })).then(r => [p, r.data || {}])));
    if (!w.isConnected) return;
    w.innerHTML = table(['Person', 'Status', 'Modules'], res.map(([p, g]) => tr(['<a href="#people/' + esc(p.user_id) + '">' + esc(p.name) + '</a>',
      g.exempt ? pill('Let through', 'plain') : g.ok ? pill('Open', 'ok') : pill('Locked', 'no'),
      (g.modules || []).map(m => esc('M' + m.number + ' ' + m.done + '/' + m.total) + (m.passed ? ' ✓' : '')).join(', ') || '–'])));
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('#r52gT'); if (!t) return;
    const box = $('r52Gate'); box.dataset.open = box.dataset.open === '1' ? '' : '1'; gateCard();
  });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'r52gForm') return; e.preventDefault();
    const mods = [...e.target.querySelectorAll('input[name=r52gM]:checked')].map(c => c.value), ex = [...e.target.querySelectorAll('input[name=r52gX]:checked')].map(c => c.value);
    say('r52gMsg', 'Saving…');
    const x = await safe(db().from('hire_settings').update({ gate_modules:mods, gate_exempt:ex, updated_at:new Date().toISOString() }).eq('id', 1));
    if (x.error) { say('r52gMsg', errText(x, 'Couldn’t save. Try again.')); return; }
    await gateCard(); toast(mods.length ? 'Gates saved: ' + plural(mods.length, 'module') + ' to pass.' : 'Gates off: nothing is locked.');
  });
  const PP = window.PortalPeople;
  if (PP && !PP.r52) {
    const open0 = PP.open;
    PP.r52 = true;
    PP.open = async function(id){ const r = await open0.call(this, id); if (isOwner()) gateCard(); return r; };
  }

  // ======================================================================
  // R10  The rep's side: My lists and Calling queue stay locked until the modules are passed
  // ======================================================================
  function locked(el, title, g){
    const body = PX.page(el, 'Calls', title, '');
    const mods = (g.modules || []).filter(m => !m.passed);
    body.innerHTML = '<section class="p-card r52-lock" role="status"><div class="p-card-head"><h2>Locked until you pass your training</h2><span>' + pill('Locked', 'no') + '</span></div>' +
      '<p>Your lead lists open as soon as you pass ' + (mods.length === 1 ? 'this module' : 'these modules') + ' in the Acquisitions course. Finish every lesson, quiz and assignment in ' + (mods.length === 1 ? 'it' : 'each') + '.</p>' +
      mods.map(m => '<a class="p-row r34-mod" href="/course/"><span><b>' + esc('Module ' + m.number + ': ' + (m.title || '')) + '</b><small>' + esc(m.done + ' of ' + m.total + ' done') + '</small></span><span class="p-pill is-plain">Open</span></a>').join('') +
      '<div class="wk-row"><a class="p-btn" href="/app/learn/">Go to Learning</a></div></section>';
  }
  ['mylists', 'queue'].forEach(k => {
    const v = V[k]; if (!v || v.r52) return;
    const open0 = v.open;
    V[k] = Object.assign({}, v, { r52:true, async open(el, ok){
      if (!isOwner()) {
        const g = await safe(db().rpc('cert_gate_status'));
        if (!ok()) return;
        if (g.data && g.data.ok === false) { locked(el, v.title, g.data); return; }
      }
      return open0.call(this, el, ok);
    }});
  });
})();
