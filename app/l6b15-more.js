// Lane 6 batch 15 (Dec 23 2026). Database: fee_record, status_incident, grad_alert, practice_slot, practice_times(), practice_book().
//   #fees         Amr only: affiliate payouts and placement fees (records and a printable invoice; no money moves)
//   #status       Amr only: history of outages and slow runs
//   #mockinterviews   Amr only: the practice interview times offered and who took them
//   #gradjobs     graduates: what they want to hear about, matching jobs, and booking a practice interview
// Nothing is sent to anyone.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, card, empty, failed, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const uid = () => (PX.T().user || {}).id;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const when = at => at ? new Date(at).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }) : '';
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const money = (v, cur) => cur === 'egp' ? 'EGP ' + (Number(v) || 0).toLocaleString('en-US') : '$' + (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
  const field = (label, inner) => '<label class="l6-when"><span>' + label + '</span>' + inner + '</label>';
  const delBtn = (what, id) => '<button type="button" class="p-btn is-ghost" data-l6-x="' + what + '" data-id="' + id + '">Delete</button>';

  // ---------- #fees ----------
  V.fees = { title:'Fees and payouts', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const kind = location.hash.split('/')[1] === 'placement' ? 'placement' : 'affiliate';
    const body = PX.page(el, 'Selling', 'Fees and payouts', 'Affiliate payouts you owe and placement fees owed to you. A record only: nothing is paid or charged from here.');
    let rows = [], places = [], printing = null;
    const load = async () => { const r = await q(db().from('fee_record').select('*').eq('kind', kind).order('issued_on', { ascending:false }).limit(500)); if (!r.error) rows = r.data || []; return r; };
    const [first, t] = await Promise.all([load(), kind === 'placement' ? q(db().rpc('talent_admin')) : Promise.resolve({})]);
    if (!ok()) return;
    if (first.error) { body.innerHTML = failed(first.error); return; }
    places = (t.data || {}).placements || [];
    const total = paid => ['usd', 'egp'].map(c => { const v = rows.filter(x => !!x.paid_on === paid && x.currency === c).reduce((a, x) => a + Number(x.amount || 0), 0); return v ? money(v, c) : ''; }).filter(Boolean).join(' + ') || '0';
    const invoice = x => '<section class="p-card l6-doc l6-slide" lang="en" dir="ltr"><h2>Placement fee invoice ' + x.id + '</h2><p>Date: ' + esc(day(x.issued_on)) + (x.due_on ? '<br>Due: ' + esc(day(x.due_on)) : '') + '</p><p>Billed to: <b>' + esc(x.party) + '</b></p>' +
      table(['For', 'Amount'], [tr([esc(x.about || 'Placement fee'), money(x.amount, x.currency)])]) + '<p><b>Total: ' + money(x.amount, x.currency) + '</b>' + (x.paid_on ? '<br>Paid on ' + esc(day(x.paid_on)) + '. Thank you.' : '') + '</p>' + (x.note ? '<p class="l6-pre">' + esc(x.note) + '</p>' : '') + '</section>';
    const draw = msg => {
      body.parentNode.classList.toggle('l6-clientreport', !!printing);
      if (printing) { body.innerHTML = '<div class="px-tools l6-noprint"><button type="button" class="p-btn" data-l6-print>Print or save as PDF</button><button type="button" class="p-btn is-ghost" data-l6-back>Back</button></div>' + invoice(printing); return; }
      body.innerHTML = '<nav class="l6-tabs" aria-label="Sections">' + [['affiliate', 'Affiliate payouts'], ['placement', 'Placement fees']].map(x => '<a class="p-btn' + (x[0] === kind ? '' : ' is-ghost') + '" href="#fees/' + x[0] + '"' + (x[0] === kind ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>' +
        card(kind === 'affiliate' ? 'Payouts' : 'Fees', String(rows.length), '<p><span>Still open:</span> <b>' + total(false) + '</b> · <span>Paid:</span> <b>' + total(true) + '</b></p>' +
          (rows.length ? rows.map(x => '<div class="p-row l6-row"><span class="l6-grow"><b>' + esc(x.party) + '</b> <span class="p-pill ' + (x.paid_on ? 'is-ok' : x.due_on && x.due_on < today() ? 'is-no' : 'is-plain') + '">' + (x.paid_on ? 'Paid' : x.due_on && x.due_on < today() ? 'Late' : 'Open') + '</span><br><small>' + money(x.amount, x.currency) + ' · ' + esc(day(x.issued_on)) + (x.about ? ' · ' + esc(x.about) : '') + '</small></span><span class="l6-acts">' +
            (x.paid_on ? '' : '<button type="button" class="p-btn is-ghost" data-l6-paid="' + x.id + '">Mark paid</button>') + (kind === 'placement' ? '<button type="button" class="p-btn is-ghost" data-l6-inv="' + x.id + '">Invoice</button>' : '') + delBtn('fee', x.id) + '</span></div>').join('') : empty('Nothing recorded yet.'))) +
        card('Add', '', '<form class="l6-form" data-l6-fee>' + (kind === 'placement' && places.length ? field('From a placement', '<select id="l6Place"><option value="">Type it myself</option>' + places.map(p => '<option value="' + esc(p.id) + '">' + esc((p.name || '') + ' · ' + (p.company || '')) + '</option>').join('') + '</select>') : '') +
          field(kind === 'affiliate' ? 'Affiliate' : 'Company billed', '<input name="party" maxlength="160" required>') + field('For', '<input name="about" maxlength="300">') + field('Amount', '<input name="amount" type="number" min="0.01" step="0.01" required>') +
          field('Currency', '<select name="currency"><option value="usd">USD</option><option value="egp">EGP</option></select>') + field('Date', '<input name="issued_on" type="date" value="' + today() + '">') + field('Due', '<input name="due_on" type="date">') + field('Note', '<input name="note" maxlength="1000">') + '<button class="p-btn" type="submit">Add</button></form>') +
        '<p class="p-hint" role="status" data-l6-msg>' + esc(msg || '') + '</p>';
    };
    draw();
    const say = s => { const m = body.querySelector('[data-l6-msg]'); if (m) m.textContent = ar(s); };
    body.addEventListener('change', e => {
      if (e.target.id !== 'l6Place') return;
      const p = places.find(x => String(x.id) === e.target.value); if (!p) return;
      const f = body.querySelector('[data-l6-fee]').elements;
      f.party.value = p.company || ''; f.about.value = [p.name, p.role, p.start_on ? 'started ' + day(p.start_on) : ''].filter(Boolean).join(', ');
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target.elements, row = { kind, party:f.party.value.trim(), about:f.about.value.trim() || null, amount:Number(f.amount.value), currency:f.currency.value, issued_on:f.issued_on.value || today(), due_on:f.due_on.value || null, note:f.note.value.trim() || null };
      if (!row.party || !(row.amount > 0)) return say('Fill in the form first.');
      const x = await q(db().from('fee_record').insert(row));
      if (x.error) return say('Couldn’t save it. Try again.');
      await load(); if (ok()) draw(ar('Saved.'));
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if ('l6Print' in b.dataset) return window.print();
      if ('l6Back' in b.dataset) { printing = null; return draw(); }
      if (b.dataset.l6Inv) { printing = rows.find(x => String(x.id) === b.dataset.l6Inv) || null; return draw(); }
      let x;
      if (b.dataset.l6Paid) x = await q(db().from('fee_record').update({ paid_on:today() }).eq('id', b.dataset.l6Paid));
      else if (b.dataset.l6X === 'fee') { if (!window.confirm(ar('Delete this entry?'))) return; x = await q(db().from('fee_record').delete().eq('id', b.dataset.id)); }
      else return;
      if (x.error) return say('Couldn’t save it. Try again.');
      await load(); if (ok()) draw();
    });
  } };

  // ---------- history on #status ----------
  async function history(box){
    const r = await q(db().from('status_incident').select('*').order('started_at', { ascending:false }).limit(100));
    if (!box.isConnected) return;
    if (r.error) { box.innerHTML = '<p class="p-card p-empty">The status history could not load.</p>'; return; }
    const mins = x => Math.max(1, Math.round(((x.ended_at ? new Date(x.ended_at) : new Date()) - new Date(x.started_at)) / 6e4));
    box.innerHTML = card('Outage and slowdown history', String((r.data || []).length), ((r.data || []).length ? r.data.map(x => '<div class="p-row l6-row"><span class="l6-grow"><b>' + esc(x.service) + '</b> <span class="p-pill ' + (x.kind === 'outage' ? 'is-no' : 'is-plain') + '">' + (x.kind === 'outage' ? 'Outage' : 'Slow') + '</span>' + (x.ended_at ? '' : ' <span class="p-pill is-no">Still going</span>') +
      '<br><small>' + esc(when(x.started_at)) + (x.ended_at ? ' · ' + mins(x) + ' <span>minutes until it was seen working</span>' : '') + (x.detail ? '<br>' + esc(x.detail) : '') + '</small></span></div>').join('') : empty('No outage or slowdown recorded.')) +
      '<p class="p-hint">Scheduled jobs are checked every 15 minutes. Main outside services are checked by the database on the same rhythm, and Check response times adds what your device sees.</p>');
  }
  // the response time check (l6b11) says what it saw
  document.addEventListener('l6:services', async e => {
    if (!isOwner()) return;
    const open = await q(db().from('status_incident').select('id,service,kind').eq('source', 'browser').is('ended_at', null).limit(100));
    if (open.error) return;
    for (const [service, ms] of e.detail || []) {
      const bad = ms == null ? 'outage' : ms > 2000 ? 'slow' : '';
      const mine = (open.data || []).filter(x => x.service === service);
      for (const x of mine) if (x.kind !== bad) await q(db().from('status_incident').update({ ended_at:new Date().toISOString() }).eq('id', x.id));
      if (bad && !mine.some(x => x.kind === bad)) await q(db().from('status_incident').insert({ source:'browser', service, kind:bad, detail:ms == null ? 'No answer from your device' : ms + ' ms' }));
    }
    const box = document.querySelector('.l6-history'); if (box) history(box);
  });

  // ---------- #mockinterviews (owner) ----------
  V.mockinterviews = { title:'Practice interview times', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Selling', 'Practice interview times', 'Offer times; graduates book them from their job board. Nobody is emailed, so check here.');
    async function draw(msg){
      const r = await q(db().from('practice_slot').select('*').gte('starts_at', new Date(Date.now() - 7 * 864e5).toISOString()).order('starts_at').limit(200));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const l = r.data || [];
      body.innerHTML = card('Times', String(l.length), l.length ? l.map(x => '<div class="p-row l6-row"><span class="l6-grow"><b>' + esc(when(x.starts_at)) + '</b> <span class="p-pill ' + (x.booked_name ? 'is-ok' : 'is-plain') + '">' + (x.booked_name ? 'Booked' : 'Open') + '</span><br><small>' + x.minutes + ' <span>minutes</span>' + (x.booked_name ? ' · ' + esc(x.booked_name) : '') + (x.place ? ' · ' + esc(x.place) : '') + '</small></span>' + delBtn('slot', x.id) + '</div>').join('') : empty('No times offered yet.')) +
        card('Offer a time', '', '<form class="l6-form" data-l6-slot>' + field('Starts, your time', '<input name="starts" type="datetime-local" required>') + field('Minutes', '<input name="minutes" type="number" min="10" max="180" value="30">') + field('Meeting link or place', '<input name="place" maxlength="300">') + '<button class="p-btn" type="submit">Add</button></form>') +
        '<p class="p-hint" role="status" data-l6-msg>' + esc(msg || '') + '</p>';
    }
    await draw();
    const say = s => { const m = body.querySelector('[data-l6-msg]'); if (m) m.textContent = ar(s); };
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target.elements, at = new Date(f.starts.value);
      if (!f.starts.value || at < new Date()) return say('Pick a time in the future.');
      const x = await q(db().from('practice_slot').insert({ starts_at:at.toISOString(), minutes:Number(f.minutes.value) || 30, place:f.place.value.trim() || null }));
      if (x.error) return say('Couldn’t save it. Try again.');
      draw(ar('Saved.'));
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-x="slot"]'); if (!b || !window.confirm(ar('Delete this entry?'))) return;
      const x = await q(db().from('practice_slot').delete().eq('id', b.dataset.id));
      if (x.error) return say('Couldn’t delete it.');
      draw();
    });
  } };

  // ---------- graduates, on #gradjobs ----------
  const words = s => String(s || '').toLowerCase().split(/[,،\n]+/).map(w => w.trim()).filter(Boolean);
  async function graduate(box){
    const [me, board, mine, times] = await Promise.all([q(db().rpc('talent_profile_mine')), q(db().rpc('talent_jobs_board')),
      q(db().from('grad_alert').select('words,hours').eq('user_id', uid()).maybeSingle()), q(db().rpc('practice_times'))]);
    if (!box.isConnected) return;
    if (me.error || !(me.data || {}).graduate) { box.innerHTML = ''; return; }
    const want = mine.data || { words:'', hours:'' }, w = words(want.words), h = words(want.hours);
    const jobs = ((board.data || {}).jobs || []).filter(j => {
      const text = [j.title, j.role_kind, j.about, j.location].join(' ').toLowerCase(), hours = String(j.hours || '').toLowerCase();
      return (w.length || h.length) && (!w.length || w.some(x => text.includes(x))) && (!h.length || h.some(x => hours.includes(x)));
    });
    const slots = times.error ? [] : times.data || [], booked = slots.some(x => x.mine);
    box.innerHTML = card('Jobs that match you', jobs.length ? '<span class="p-pill is-ok">' + jobs.length + '</span>' : '',
        (jobs.length ? jobs.map(j => '<p><b>' + esc(j.title) + '</b>' + ([j.company, j.pay, j.hours].filter(Boolean).length ? '<br><small>' + [j.company, j.pay, j.hours].filter(Boolean).map(esc).join(' · ') + '</small>' : '') + '</p>').join('') : empty(w.length || h.length ? 'No open job matches yet.' : 'Say what you are looking for below.')) +
        '<form class="l6-form" data-l6-alert>' + field('Niche words, separated by commas', '<input name="words" maxlength="300" value="' + esc(want.words) + '">') + field('Hours words, like part time or 20', '<input name="hours" maxlength="120" value="' + esc(want.hours) + '">') + '<button class="p-btn" type="submit">Save</button></form><p class="p-hint">Matches show here when you open this page. Nothing is emailed.</p>') +
      (times.error ? '' : card('Practice interview', '', slots.length ? slots.map(x => '<div class="p-row l6-row"><span class="l6-grow"><b>' + esc(when(x.starts_at)) + '</b> <small>' + x.minutes + ' <span>minutes</span></small>' + (x.mine ? ' <span class="p-pill is-ok">Yours</span>' + (x.place ? '<br><small>' + esc(x.place) + '</small>' : '') : '') + '</span>' +
        (x.mine ? '<button type="button" class="p-btn is-ghost" data-l6-book="' + x.id + '" data-take="0">Cancel</button>' : booked ? '' : '<button type="button" class="p-btn is-ghost" data-l6-book="' + x.id + '" data-take="1">Book</button>') + '</div>').join('') : empty('No times are open right now.'))) +
      '<p class="p-hint" role="status" data-l6-msg></p>';
    const say = s => { const m = box.querySelector('[data-l6-msg]'); if (m) m.textContent = ar(s); };
    box.onsubmit = async e => {
      e.preventDefault();
      const f = e.target.elements;
      const x = await q(db().from('grad_alert').upsert({ user_id:uid(), words:f.words.value.trim(), hours:f.hours.value.trim(), updated_at:new Date().toISOString() }));
      if (x.error) return say('Couldn’t save it. Try again.');
      graduate(box);
    };
    box.onclick = async e => {
      const b = e.target.closest('[data-l6-book]'); if (!b) return;
      b.disabled = true;
      const x = await q(db().rpc('practice_book', { p_id:+b.dataset.l6Book, p_take:b.dataset.take === '1' }));
      if (x.error) { b.disabled = false; return say('That time could not be booked. Open the page again.'); }
      graduate(box);
    };
  }

  function place(){
    const run = location.hash === '#status' && isOwner() ? [history, 'l6-history'] : location.hash === '#gradjobs' ? [graduate, 'l6-grad'] : null; if (!run) return;
    const view = document.querySelector('#pView:not([hidden]) #pViewBody'); if (!view || view.querySelector('.p-loading, .px-loading')) return;
    const wrap = view.querySelector('.p-wrap');
    if (!wrap || !wrap.children.length || wrap.querySelector('.' + run[1])) return;
    const box = document.createElement('div'); box.className = run[1]; wrap.appendChild(box); run[0](box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 600); }).observe(document.body, { childList:true, subtree:true });
})();
