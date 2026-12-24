// Lane 6 batch 16 (Dec 23 2026). Database: client_winback, client_message, client_ticket, client_appointment, client_nps, proposal_link.
//   #winback       Amr only: paused and past clients and the offer to bring each one back (copied by hand)
//   #clientinbox   Amr only: client messages, support tickets, appointment list and quarterly survey answers
//   #proposals     adds a private link for the open proposal, with opens and read time
// Nothing is sent or notified.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty, failed } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const day = d => d ? new Date(String(d).length === 10 ? d + 'T12:00' : d).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : '';
  const when = at => at ? new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }) : '';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const field = (label, inner) => '<label class="l6-when"><span>' + label + '</span>' + inner + '</label>';
  const options = (list, on) => list.map(([v, t]) => '<option value="' + v + '"' + (v === on ? ' selected' : '') + '>' + t + '</option>').join('');
  const notOwner = el => { if (isOwner()) return false; el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return true; };
  const say = (root, s) => { const m = root.querySelector('[data-l6-msg]'); if (m) m.textContent = ar(s); };
  const msgLine = '<p class="p-hint" role="status" data-l6-msg></p>';
  async function copy(root, text){
    try { await navigator.clipboard.writeText(text); say(root, 'Copied.'); } catch(e) { say(root, 'Couldn’t copy. Select the text and copy it yourself.'); }
  }

  // ---------- #winback ----------
  const WB = [['to_offer', 'To offer'], ['offered', 'Offered'], ['won_back', 'Won back'], ['no', 'Not interested']];
  const draft = (name, company) => 'Hi ' + (String(name || '').split(' ')[0] || 'there') + ',\n\nIt has been a while since we worked together at ' + company + '. I have room to take on calling work again and would be glad to restart. If it helps, I can send a short proposal with current hours and price.\n\nAmr';
  V.winback = { title:'Client reactivation', sec:'owner', async open(el, ok){
    if (notOwner(el)) return;
    const body = PX.page(el, 'Clients', 'Client reactivation', 'Paused and past clients, with an offer to bring each one back. You copy it and send it yourself; nothing is sent from here.');
    let list = [];
    const load = async () => {
      const [c, d, w] = await Promise.all([safe(db().from('companies').select('id,name').order('name')),
        safe(db().from('client_details').select('company_id,status,end_date,contact_name,email')), safe(db().from('client_winback').select('*'))]);
      const bad = [c, d, w].find(x => x.error); if (bad) return bad;
      list = (d.data || []).filter(x => x.status === 'past' || x.status === 'paused').map(x => {
        const co = (c.data || []).find(y => y.id === x.company_id), saved = (w.data || []).find(y => y.company_id === x.company_id) || {};
        return co && { id:x.company_id, name:co.name, status:x.status, end:x.end_date, contact:x.contact_name, email:x.email, state:saved.state || 'to_offer', offered:saved.offered_on, next:saved.next_on, offer:saved.offer || draft(x.contact_name, co.name) };
      }).filter(Boolean).sort((a, b) => String(a.end || '').localeCompare(String(b.end || '')));
      return {};
    };
    const draw = () => {
      body.innerHTML = (list.length ? list.map(x => card(esc(x.name), '<span class="p-pill">' + (x.status === 'past' ? 'Past client' : 'Paused') + '</span>',
        '<form class="l6-form" data-l6-wb="' + x.id + '"><p class="p-hint l6-full">' + [x.contact ? esc(x.contact) : '', x.email ? esc(x.email) : '', x.end ? '<span>Ended</span> ' + esc(day(x.end)) : '', x.offered ? '<span>Offered</span> ' + esc(day(x.offered)) : ''].filter(Boolean).join(' · ') + '</p>' +
        '<label class="l6-when l6-full"><span>Offer message</span><textarea name="offer" rows="6" maxlength="4000" dir="auto">' + esc(x.offer) + '</textarea></label>' +
        field('Status', '<select name="state">' + options(WB, x.state) + '</select>') + field('Try again on', '<input type="date" name="next_on" value="' + esc(x.next || '') + '">') +
        '<button type="submit" class="p-btn">Save</button><button type="button" class="p-btn is-ghost" data-l6-copy>Copy offer</button></form>')).join('') : card('Client reactivation', '', empty('No paused or past clients.'))) + msgLine;
    };
    const first = await load(); if (!ok()) return;
    if (first.error) { body.innerHTML = failed(first.error); return; }
    draw();
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target, f = form.elements, x = list.find(y => String(y.id) === form.dataset.l6Wb); if (!x) return;
      const row = { company_id:x.id, offer:f.offer.value.trim(), state:f.state.value, next_on:f.next_on.value || null, offered_on:f.state.value === 'offered' && !x.offered ? today() : x.offered || null, updated_at:new Date().toISOString() };
      const r = await safe(db().from('client_winback').upsert(row, { onConflict:'company_id' }));
      if (r.error) return say(body, 'Couldn’t save it. Try again.');
      await load(); if (ok()) { draw(); say(body, 'Saved.'); }
    });
    body.addEventListener('click', e => { if (e.target.closest('[data-l6-copy]')) copy(body, e.target.closest('form').elements.offer.value); });
  } };

  // ---------- #clientinbox ----------
  const TS = [['open', 'Waiting for reply'], ['answered', 'Answered'], ['closed', 'Closed']];
  const OUT = [['booked', 'Booked'], ['held', 'Took place'], ['no_show', 'No show'], ['rescheduled', 'Rescheduled'], ['cancelled', 'Cancelled'], ['deal', 'Became a deal']];
  const TABS = [['messages', 'Messages'], ['tickets', 'Support tickets'], ['appointments', 'Appointments'], ['survey', 'Survey']];
  const S = { co:null };
  V.clientinbox = { title:'Client inbox', sec:'owner', async open(el, ok){
    if (notOwner(el)) return;
    const tab = (TABS.find(t => t[0] === location.hash.split('/')[1]) || TABS[0])[0];
    const body = PX.page(el, 'Clients', 'Client inbox', 'What clients write and see in their portal. Nobody is emailed or notified on either side, so check here.');
    let cos = [], rows = [], unread = {}, open = {};
    const table = { messages:'client_message', tickets:'client_ticket', appointments:'client_appointment', survey:'client_nps' }[tab];
    const order = { messages:'created_at', tickets:'created_at', appointments:'at', survey:'created_at' }[tab];
    const load = async () => {
      const [c, u, t] = await Promise.all([safe(db().from('companies').select('id,name').order('name')),
        safe(db().from('client_message').select('company_id,from_client,read_at').eq('from_client', true).limit(1000)),
        safe(db().from('client_ticket').select('company_id,status').eq('status', 'open').limit(1000))]);
      if (c.error) return c;
      cos = c.data || []; unread = {}; open = {};
      (u.data || []).filter(m => m.from_client && !m.read_at).forEach(m => unread[m.company_id] = (unread[m.company_id] || 0) + 1);
      (t.data || []).filter(m => m.status === 'open').forEach(m => open[m.company_id] = (open[m.company_id] || 0) + 1);
      if (!cos.some(x => x.id === S.co)) S.co = (cos.find(x => unread[x.id] || open[x.id]) || cos[0] || {}).id;
      if (!S.co) return {};
      const r = await safe(db().from(table).select('*').eq('company_id', S.co).order(order, { ascending:false }).limit(300));
      rows = r.data || []; return r;
    };
    const panes = {
      messages:() => card('Messages', '', (rows.length ? rows.slice(0, 100).reverse().map(m => '<div class="l6-bubble' + (m.from_client ? ' is-them' : '') + '"><small>' + (m.from_client ? '<bdi data-no-ar>' + esc(m.author || '') + '</bdi>' : 'You') + ' · ' + esc(when(m.created_at)) + '</small><p class="l6-pre" dir="auto" data-no-ar>' + esc(m.body) + '</p></div>').join('') : empty('No messages yet.')) +
        '<form class="l6-form" data-l6-send><label class="l6-when l6-full"><span>Message</span><textarea name="body" rows="3" maxlength="4000" dir="auto" required></textarea></label><button type="submit" class="p-btn">Post to their portal</button></form>'),
      tickets:() => card('Support tickets', '', rows.length ? rows.map(t => '<form class="l6-form l6-ticket" data-l6-ticket="' + t.id + '"><p class="l6-full"><b data-no-ar dir="auto">' + esc(t.subject) + '</b><br><small>' + (t.author ? '<bdi data-no-ar>' + esc(t.author) + '</bdi> · ' : '') + esc(when(t.created_at)) + '</small></p><p class="l6-full l6-pre" dir="auto" data-no-ar>' + esc(t.body) + '</p>' +
        '<label class="l6-when l6-full"><span>Reply they can read</span><textarea name="reply" rows="3" maxlength="4000" dir="auto">' + esc(t.reply || '') + '</textarea></label>' + field('Status', '<select name="status">' + options(TS, t.status) + '</select>') + '<button type="submit" class="p-btn">Save</button></form>').join('') : empty('No tickets yet.')),
      appointments:() => card('Add an appointment', '', '<form class="l6-form" data-l6-appt>' + field('Date and time, your time', '<input type="datetime-local" name="at" required>') + field('Who or what property', '<input name="label" maxlength="200" required dir="auto">') + field('Outcome', '<select name="outcome">' + options(OUT, 'booked') + '</select>') + field('Note they can read', '<input name="note" maxlength="1000" dir="auto">') + '<button type="submit" class="p-btn">Add</button></form>') +
        card('Appointments', rows.length ? '<span class="p-pill">' + rows.length + '</span>' : '', rows.length ? rows.map(a => '<div class="p-row l6-row"><span class="l6-grow"><b data-no-ar dir="auto">' + esc(a.label) + '</b><br><small>' + esc(when(a.at)) + (a.note ? ' · <bdi data-no-ar>' + esc(a.note) + '</bdi>' : '') + '</small></span><select data-l6-out="' + a.id + '" aria-label="Outcome">' + options(OUT, a.outcome) + '</select><button type="button" class="p-btn is-ghost" data-l6-del="' + a.id + '">Delete</button></div>').join('') : empty('No appointments listed yet.')),
      survey:() => { const n = rows.length, score = n ? Math.round(100 * (rows.filter(r => r.score >= 9).length - rows.filter(r => r.score <= 6).length) / n) : 0;
        return card('Survey answers', n ? '<span class="p-pill">NPS ' + score + '</span>' : '', n ? rows.map(r => '<div class="p-row l6-row"><span class="l6-grow"><b>' + r.score + ' <span>out of 10</span></b><br><small>' + esc(day(r.quarter)) + '</small>' + (r.comment ? '<br><span data-no-ar dir="auto">' + esc(r.comment) + '</span>' : '') + '</span></div>').join('') : empty('No answers yet. Each client login is asked once a quarter in their portal.')); }
    };
    const draw = () => {
      if (!S.co) { body.innerHTML = card('Client inbox', '', empty('Add a client in Clients first.')); return; }
      body.innerHTML = '<nav class="l6-tabs" aria-label="Sections">' + TABS.map(x => '<a class="p-btn' + (x[0] === tab ? '' : ' is-ghost') + '" href="#clientinbox/' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>' +
        '<div class="l6-form">' + field('Client', '<select data-l6-co>' + cos.map(c => '<option data-no-ar value="' + c.id + '"' + (c.id === S.co ? ' selected' : '') + '>' + esc(c.name) + (unread[c.id] || open[c.id] ? ' (' + ((unread[c.id] || 0) + (open[c.id] || 0)) + ')' : '') + '</option>').join('') + '</select>') + '</div>' + panes[tab]() + msgLine;
      if (tab === 'messages' && rows.some(m => m.from_client && !m.read_at)) safe(db().from('client_message').update({ read_at:new Date().toISOString() }).eq('company_id', S.co).eq('from_client', true).is('read_at', null));
    };
    const reload = async done => { const r = await load(); if (!ok()) return; if (r.error) { body.innerHTML = failed(r.error); return; } draw(); if (done) say(body, done); };
    const write = async (p, done) => { const r = await safe(p); if (r.error) return say(body, 'Couldn’t save it. Try again.'); reload(done); };
    body.addEventListener('change', e => {
      if (e.target.matches('[data-l6-co]')) { S.co = +e.target.value; reload(); }
      else if (e.target.dataset.l6Out) write(db().from('client_appointment').update({ outcome:e.target.value }).eq('id', e.target.dataset.l6Out), 'Saved.');
    });
    body.addEventListener('submit', e => {
      e.preventDefault();
      const form = e.target, f = form.elements;
      if ('l6Send' in form.dataset) { if (f.body.value.trim()) write(db().from('client_message').insert({ company_id:S.co, from_client:false, body:f.body.value.trim() }), 'Posted.'); }
      else if (form.dataset.l6Ticket) write(db().from('client_ticket').update({ reply:f.reply.value.trim() || null, status:f.status.value, updated_at:new Date().toISOString() }).eq('id', form.dataset.l6Ticket), 'Saved.');
      else if ('l6Appt' in form.dataset && f.at.value && f.label.value.trim()) write(db().from('client_appointment').insert({ company_id:S.co, at:new Date(f.at.value).toISOString(), label:f.label.value.trim(), outcome:f.outcome.value, note:f.note.value.trim() || null }), 'Saved.');
    });
    body.addEventListener('click', e => {
      const b = e.target.closest('[data-l6-del]'); if (!b || !window.confirm(ar('Delete this entry?'))) return;
      write(db().from('client_appointment').delete().eq('id', b.dataset.l6Del));
    });
    reload();
  } };

  // ---------- link for the open proposal, on #proposals ----------
  const readTime = s => s < 60 ? s + ' <span>seconds</span>' : Math.floor(s / 60) + ' <span>min</span> ' + (s % 60) + ' <span>sec</span>';
  async function linkCard(box, id){
    const r = await safe(db().from('proposal_link').select('*').eq('proposal_id', id).order('created_at', { ascending:false }).limit(20));
    if (!box.isConnected) return;
    if (r.error) { box.innerHTML = ''; return; }
    const rows = (r.data || []).filter(x => String(x.proposal_id) === id);
    const live = x => !x.revoked_at && new Date(x.expires_at) > new Date();
    const url = x => location.origin + '/proposal/#t=' + x.token;
    box.innerHTML = card('Link with view tracking', '', '<p class="p-hint">Anyone with the link can read this proposal. You see when it was opened and about how long it stayed on screen; the page says so. A PDF you attach is not tracked.</p>' +
      rows.map(x => '<div class="p-row l6-row"><span class="l6-grow">' + (live(x) ? '<input class="field" readonly aria-label="Proposal link" value="' + esc(url(x)) + '">' : '<span class="p-pill">Switched off or expired</span>') +
        '<small>' + (x.opens ? '<span>Opened</span> ' + x.opens + ' · <span>first</span> ' + esc(when(x.first_opened)) + ' · <span>last</span> ' + esc(when(x.last_opened)) + ' · <span>on screen</span> ' + readTime(x.read_seconds || 0) : '<span>Not opened yet</span>') + (live(x) ? ' · <span>works until</span> ' + esc(day(x.expires_at)) : '') + '</small></span>' +
        (live(x) ? '<button type="button" class="p-btn is-ghost" data-l6-copy="' + esc(url(x)) + '">Copy link</button><button type="button" class="p-btn is-ghost" data-l6-off="' + esc(x.token) + '">Switch off</button>' : '') + '</div>').join('') +
      (rows.some(live) ? '' : '<button type="button" class="p-btn" data-l6-make>Make a link</button>') + msgLine);
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.l6Copy) return copy(box, b.dataset.l6Copy);
      let x;
      if ('l6Make' in b.dataset) x = await safe(db().from('proposal_link').insert({ proposal_id:id }));
      else if (b.dataset.l6Off) x = await safe(db().from('proposal_link').update({ revoked_at:new Date().toISOString() }).eq('token', b.dataset.l6Off));
      else return;
      if (x.error) return say(box, 'Couldn’t save it. Try again.');
      linkCard(box, id);
    };
  }
  function place(){
    const m = /^#proposals\/(\d+|[0-9a-f-]{36})$/.exec(location.hash); if (!m || !isOwner()) return;
    const paper = document.querySelector('#pView:not([hidden]) #p20Paper'); if (!paper) return;
    let box = paper.parentNode.querySelector(':scope > .l6-proplink');
    if (box && box.dataset.id === m[1]) return;
    if (box) box.remove();
    box = document.createElement('div'); box.className = 'l6-proplink l6-noprint'; box.dataset.id = m[1]; paper.after(box); linkCard(box, m[1]);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 500); }).observe(document.body, { childList:true, subtree:true });
})();
