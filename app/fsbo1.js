// FSBO1 (Dec 18 2026): FSBO call tracker, #fsbo (Deals section, right under Deal CRM).
//   Today:     follow-ups due or overdue and new sellers not called yet, callable states first (CallHours),
//              a tel: link to call from your own phone, then one tap to log what happened.
//   Log call:  outcome, note, the call guide's four pillars (1 to 3, same as the Deal CRM), next follow-up
//              (suggested from the outcome or the pillar total), optional callback time in the seller's zone.
//   Leads:     every FSBO seller with filters, call history and edits; add one, or paste several at once.
//   Deal CRM:  "Send to Deal CRM" puts the seller in the CRM's seller-leads inbox (source FSBO call). The CRM's
//              Add to board makes the encrypted deal and links it back here; calls logged later touch that deal.
// No dialer (calls happen outside the portal) and nothing here texts or emails anyone.
// Who: Amr and team members with Deal tools. Each person sees their own leads; Amr sees all.
// Database: fsbo_leads, fsbo_calls, fsbo_log_call, fsbo_send_to_crm (migration fsbo1_call_tracker).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isoDay, fmtDay, fmtTime, usd, plural, card, empty, failed, pill, f, opt, errText, STATE_TZ, STATES, ZONES, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const myId = () => ((T().user || {}).id) || '';

  const OUTCOMES = [
    ['No answer', 'plain'], ['Left voicemail', 'plain'], ['Call back', 'warn'], ['Interested', 'ok'], ['Appointment set', 'ok'],
    ['Not interested', 'plain'], ['Listed with an agent', 'plain'], ['Sold already', 'plain'], ['Wrong number', 'no'], ['Do not call', 'no']
  ];
  const SOURCES = ['Zillow FSBO', 'FSBO.com', 'Craigslist', 'Facebook', 'Yard sign', 'Other'];
  const STATUS = { new:['New', 'plain'], calling:['Calling', 'plain'], follow_up:['Follow-up', 'warn'], sent_to_crm:['In CRM inbox', 'ok'], in_crm:['In Deal CRM', 'ok'], dead:['Closed', ''], dnc:['Do not call', 'no'] };
  // Same four pillars and plan as the Deal CRM's call notes (crm-build r26.js), so scores mean the same thing in both
  const PILLARS = [
    ['c', 'Condition', ['Updated', 'Dated, light work', 'Needs real work']],
    ['m', 'Motivation', ['Just curious', 'A reason, no pressure', 'A real problem']],
    ['t', 'Timeline', ['No date, someday', '2 to 6 months', 'Under 60 days']],
    ['p', 'Price', ['Retail or higher, firm', 'Above as-is, will listen', 'Flexible or near as-is']]
  ];
  const plan = tot => tot >= 10 ? { name:'Hot', todo:'Set the appointment today', days:0 } : tot >= 7 ? { name:'Warm', todo:'Appointment, or follow up within a week', days:3 }
    : tot >= 5 ? { name:'Nurture', todo:'Monthly, with a reason', days:30 } : { name:'Dead for now', todo:'90-day check-in', days:90 };

  const phoneNorm = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 && d[0] === '1' ? d.slice(1) : d; };
  const phoneShow = p => { const d = phoneNorm(p); return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : (p || ''); };
  const telOf = p => 'tel:+1' + phoneNorm(p);
  const today = () => isoDay(new Date());
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
  const zoneName = tz => (ZONES.find(z => z[0] === tz) || [, ''])[1];
  const money = n => n == null || n === '' ? '' : usd(n).replace(/\.00$/, '');

  // Follow-up the outcome suggests (days from today), or null for "close it unless you pick a date"
  function suggest(outcome, attempts, tot){
    if (outcome === 'No answer') return attempts >= 3 ? 3 : 1;
    if (outcome === 'Left voicemail') return 2;
    if (outcome === 'Call back') return 1;
    if (outcome === 'Interested' || outcome === 'Appointment set') return tot ? plan(tot).days : 1;
    return null;
  }
  const noFollow = o => o === 'Wrong number' || o === 'Do not call';

  V.fsbo = { title:'FSBO calls', sec:'deals', async open(el, ok){
    const body = PX.page(el, 'Deals', 'FSBO calls', 'Your call list for sellers listing on their own. Call from your phone, then log what happened here. Promising sellers go to the Deal CRM.');
    el.querySelector('.p-wrap').classList.add('fs1');
    const S = { tab:'today', rows:[], err:'', open:null, log:null, calls:{}, filter:'open', q:'', admin:PX.isOwner() };
    async function load(){
      const r = await safe(db().from('fsbo_leads').select('*').order('created_at', { ascending:false }).limit(2000));
      S.rows = r.data || []; S.err = r.error ? r.error : '';
    }
    if (window.R28Calls) await safe(window.R28Calls.load());   // calling rules for CallHours, consent states
    await load();
    if (!ok()) return;
    if (S.err) { body.innerHTML = failed(S.err); return; }

    const hours = st => (window.CallHours && st && STATE_TZ[st]) ? window.CallHours.check(st, new Date()) : null;
    const isOpen = l => !l.dnc && l.status !== 'in_crm' && l.status !== 'sent_to_crm';
    function todayList(){
      const t = today();
      const due = S.rows.filter(l => isOpen(l) && l.next_follow_up && l.next_follow_up <= t);
      const fresh = S.rows.filter(l => isOpen(l) && l.status === 'new' && !l.attempts && !l.next_follow_up);
      const rank = l => { const h = hours(l.state); return (h && h.ok === false ? 2 : 0) + (l.next_follow_up && l.next_follow_up < t ? -1 : 0); };
      const byTime = (a, b) => rank(a) - rank(b) || String(a.follow_up_at || a.next_follow_up || '').localeCompare(String(b.follow_up_at || b.next_follow_up || '')) || a.id - b.id;
      return { due:due.sort(byTime), fresh:fresh.sort((a, b) => rank(a) - rank(b) || a.id - b.id) };
    }

    // ---- pieces ----
    function timeBox(l){
      const st = l.state, tz = STATE_TZ[st], h = hours(st);
      if (!tz) return '<span class="fs1-time">Add the state to see their local time</span>';
      return '<span class="fs1-time ' + (h && h.ok ? 'is-ok' : 'is-no') + '">' + esc(st) + ' · ' + esc(fmtTime(new Date(), tz)) + ' ' + esc(zoneName(tz)) + ' · ' +
        (h ? (h.ok ? 'OK to call. ' : 'Not now. ') + esc(h.why) : '') + '</span>';
    }
    function dueText(l){
      if (l.follow_up_at) { const tz = STATE_TZ[l.state]; return 'Call back ' + fmtDay(l.follow_up_at) + ', ' + fmtTime(l.follow_up_at, tz || undefined) + (tz ? ' ' + zoneName(tz) : ''); }
      if (!l.next_follow_up) return '';
      const t = today();
      return l.next_follow_up < t ? 'Overdue since ' + fmtDay(l.next_follow_up) : l.next_follow_up === t ? 'Due today' : 'Next: ' + fmtDay(l.next_follow_up);
    }
    function leadCard(l, withLog){
      const st = STATUS[l.status] || ['', ''], mine = l.owner === myId();
      const where = [l.city, [l.state, l.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      const facts = [l.kind === 'land' ? 'Land' : 'House', l.source, l.asking != null ? 'Asking ' + money(l.asking) : '', l.attempts ? plural(l.attempts, 'call') : 'Not called yet',
        l.last_outcome ? 'Last: ' + l.last_outcome : '', l.pillars && l.pillars.tot ? l.pillars.tot + ' of 12 · ' + (l.pillars.plan || '') : ''].filter(Boolean);
      const due = dueText(l), overdue = l.next_follow_up && l.next_follow_up < today();
      return '<article class="fs1-lead" data-fs1lead="' + l.id + '">' +
        '<div class="fs1-lh"><div><h3>' + esc(l.address) + '</h3><p>' + esc(where) + (l.seller_name ? ' · ' + esc(l.seller_name) : '') + '</p></div>' +
          '<div class="fs1-pills">' + pill(st[0], st[1]) + (due ? pill(due, overdue ? 'no' : 'warn') : '') + (S.admin && !mine ? pill('Teammate’s lead', 'plain') : '') + '</div></div>' +
        '<div class="fs1-facts">' + facts.map(x => '<span>' + esc(x) + '</span>').join('') + '</div>' +
        (l.dnc ? '<p class="fs1-warn">This number is on the do-not-call list. Don’t call it.</p>' : timeBox(l)) +
        (l.status === 'sent_to_crm' ? '<p class="p-hint">Waiting in the Deal CRM inbox. Open the Deal CRM and tap Add to board.</p>' : '') +
        (l.status === 'in_crm' ? '<p class="p-hint">This seller is a deal in the Deal CRM. Calls you log here are added to the deal’s last touch.</p>' : '') +
        '<div class="px-tools fs1-acts">' +
          (!l.dnc ? '<a class="p-btn fs1-call" href="' + esc(telOf(l.phone)) + '">Call ' + esc(phoneShow(l.phone)) + '</a>' : '') +
          (!l.dnc ? '<button type="button" class="p-btn is-ghost" data-fs1log="' + l.id + '">Log a call</button>' : '') +
          (!l.dnc && l.status !== 'in_crm' && l.status !== 'sent_to_crm' ? '<button type="button" class="p-btn is-ghost" data-fs1crm="' + l.id + '">Send to Deal CRM</button>' : '') +
          (l.status === 'in_crm' || l.status === 'sent_to_crm' ? '<a class="p-btn is-ghost" href="/app/deals/">Open Deal CRM</a>' : '') +
          (l.listing_url ? '<a class="p-btn is-ghost" href="' + esc(l.listing_url) + '" target="_blank" rel="noopener noreferrer">Listing</a>' : '') +
          '<button type="button" class="p-btn is-ghost" data-fs1open="' + l.id + '" aria-expanded="' + (S.open === l.id) + '">' + (S.open === l.id ? 'Hide details' : 'Details') + '</button>' +
        '</div>' +
        (withLog && S.log && S.log.id === l.id ? logForm(l) : '') +
        (S.open === l.id ? details(l) : '') +
        '</article>';
    }
    function pillarRows(p){
      p = p || {};
      return '<div class="fs1-pl">' + PILLARS.map(([id, name, lv]) => {
        const v = p[id] || {};
        return '<div class="fs1-pr"><b>' + esc(name) + '</b><div class="fs1-sc" role="group" aria-label="' + esc(name) + '">' +
          [1, 2, 3].map(n => '<button type="button" class="' + (v.s === n ? 'on' : '') + '" aria-pressed="' + (v.s === n) + '" data-fs1p="' + id + ':' + n + '" title="' + esc(lv[n - 1]) + '">' + n + '</button>').join('') + '</div>' +
          '<small>' + esc(v.s ? lv[v.s - 1] : lv.join(' / ')) + '</small>' +
          '<input type="text" maxlength="200" data-fs1pt="' + id + '" value="' + esc(v.t || '') + '" placeholder="' + esc(name === 'Price' ? 'Their number, and how they got it' : 'What they said') + '" aria-label="' + esc(name) + ' note"></div>';
      }).join('') + '</div>';
    }
    function pillarTotal(p){ let tot = 0; for (const [id] of PILLARS) { if (!(p[id] && p[id].s)) return 0; tot += p[id].s; } return tot; }
    function logForm(l){
      const g = S.log, tot = pillarTotal(g.p), tz = STATE_TZ[l.state];
      const showFollow = g.outcome && !noFollow(g.outcome);
      return '<form class="fs1-log" data-fs1form="' + l.id + '" novalidate><p class="fs1-h">What happened on the call?</p>' +
        '<div class="fs1-outs" role="group" aria-label="Outcome">' + OUTCOMES.map(([o, k]) => '<button type="button" class="fs1-out is-' + k + (g.outcome === o ? ' on' : '') + '" aria-pressed="' + (g.outcome === o) + '" data-fs1out="' + esc(o) + '">' + esc(o) + '</button>').join('') + '</div>' +
        (g.outcome === 'Do not call' ? '<p class="fs1-warn">Saving adds this number to your do-not-call list. It leaves your call list for good.</p>' : '') +
        (g.outcome === 'Wrong number' ? '<p class="p-hint">Saving closes the lead and adds the number to the do-not-call list as a wrong number.</p>' : '') +
        f('Note', '<textarea name="note" rows="2" maxlength="1000" placeholder="What they said, in a line or two">' + esc(g.note || '') + '</textarea>') +
        '<details class="fs1-pd"' + (g.pillarsOpen || ['Interested', 'Appointment set', 'Call back'].includes(g.outcome) ? ' open' : '') + '><summary>Score the four pillars <span class="p-hint">1 to 3 each, same as the Deal CRM</span></summary>' + pillarRows(g.p) +
          '<p class="p-hint" data-fs1tot>' + (tot ? '<b>' + tot + ' of 12: ' + esc(plan(tot).name) + '.</b> ' + esc(plan(tot).todo) + '.' : 'Score all four to see what to do next.') + '</p></details>' +
        (showFollow ? '<div class="fs1-fu">' + f('Next follow-up', '<input type="date" name="follow" value="' + esc(g.follow || '') + '" min="' + today() + '">') +
          (tz ? f('Callback time, their time (' + zoneName(tz) + ')', '<input type="time" name="at" value="' + esc(g.at || '') + '">') : '') +
          (['Not interested', 'Listed with an agent', 'Sold already'].includes(g.outcome) ? '<p class="p-hint">Leave the date empty to close the lead, or pick one to check back.</p>' : '') + '</div>' : '') +
        '<div class="px-tools"><button type="submit" class="p-btn"' + (g.outcome ? '' : ' disabled') + '>Save call</button><button type="button" class="p-btn is-ghost" data-fs1cancel>Cancel</button><span class="p-hint" role="status" data-fs1msg></span></div>' +
        '</form>';
    }
    function details(l){
      const calls = S.calls[l.id];
      return '<div class="fs1-det">' +
        '<h4>Calls</h4>' + (!calls ? '<p class="p-loading">Loading…</p>' : !calls.length ? empty('No calls logged yet.') :
          '<ol class="fs1-hist">' + calls.map(c => '<li><b>' + esc(c.outcome) + '</b> <span class="p-hint">' + esc(fmtDay(c.at)) + ', ' + esc(fmtTime(c.at)) + '</span>' +
            (c.pillars && c.pillars.tot ? ' ' + pill(c.pillars.tot + ' of 12 · ' + (c.pillars.plan || ''), c.pillars.tot >= 10 ? 'ok' : c.pillars.tot >= 7 ? 'warn' : 'plain') : '') +
            (c.note ? '<p>' + esc(c.note) + '</p>' : '') + '</li>').join('') + '</ol>') +
        '<h4>Details</h4><form class="px-form fs1-edit" data-fs1edit="' + l.id + '" novalidate>' + leadFields(l) +
          '<div class="px-tools"><button type="submit" class="p-btn">Save changes</button><button type="button" class="p-btn is-ghost" data-fs1del="' + l.id + '">Delete lead</button><span class="p-hint" role="status" data-fs1emsg></span></div></form>' +
        '</div>';
    }
    function leadFields(l){
      l = l || {};
      return f('Seller name', '<input type="text" name="seller_name" maxlength="80" value="' + esc(l.seller_name || '') + '" autocomplete="off">') +
        f('Phone', '<input type="tel" name="phone" inputmode="tel" required value="' + esc(l.phone ? phoneShow(l.phone) : '') + '" autocomplete="off">') +
        f('Property address', '<input type="text" name="address" maxlength="160" required value="' + esc(l.address || '') + '" autocomplete="off">') +
        f('City', '<input type="text" name="city" maxlength="60" value="' + esc(l.city || '') + '">') +
        f('State', '<select name="state">' + opt('', 'Pick', !l.state) + STATES.map(s => opt(s, s, l.state === s)).join('') + '</select>') +
        f('ZIP', '<input type="text" name="zip" inputmode="numeric" maxlength="5" value="' + esc(l.zip || '') + '">') +
        f('Type', '<select name="kind">' + opt('house', 'House', l.kind !== 'land') + opt('land', 'Land', l.kind === 'land') + '</select>') +
        f('Asking price ($)', '<input type="number" name="asking" inputmode="decimal" min="0" step="any" value="' + esc(l.asking == null ? '' : l.asking) + '">') +
        f('Where you found it', '<select name="source">' + SOURCES.map(s => opt(s, s, (l.source || 'Zillow FSBO') === s)).join('') + '</select>') +
        f('Listing link', '<input type="url" name="listing_url" maxlength="400" placeholder="https://" value="' + esc(l.listing_url || '') + '">') +
        f('Listed on', '<input type="date" name="listed_on" value="' + esc(l.listed_on || '') + '">') +
        (l.id ? f('Next follow-up', '<input type="date" name="next_follow_up" value="' + esc(l.next_follow_up || '') + '">') : '') +
        f('Notes', '<textarea name="notes" rows="2" maxlength="1000">' + esc(l.notes || '') + '</textarea>', 'fs1-wide');
    }
    function readLead(form){
      const fd = new FormData(form), g = k => String(fd.get(k) == null ? '' : fd.get(k)).trim();
      const row = { seller_name:g('seller_name') || null, phone:phoneNorm(g('phone')), address:g('address'), city:g('city') || null, state:g('state') || null,
        zip:g('zip') || null, kind:g('kind') === 'land' ? 'land' : 'house', asking:g('asking') === '' ? null : Math.round(+g('asking')), source:g('source') || 'Other',
        listing_url:g('listing_url') || null, listed_on:g('listed_on') || null, notes:g('notes') || null };
      if (form.elements.next_follow_up) row.next_follow_up = g('next_follow_up') || null;
      const bad = row.phone.length !== 10 ? 'Enter a 10-digit US phone number.' : row.address.length < 4 ? 'Enter the property address.'
        : row.zip && !/^[0-9]{5}$/.test(row.zip) ? 'Enter a five-digit ZIP, or leave it empty.' : row.listing_url && !/^https?:\/\//i.test(row.listing_url) ? 'The listing link has to start with https://' : '';
      return { row, bad };
    }

    // ---- views ----
    function tiles(){
      const t = today(), L = todayList();
      const callsToday = S.rows.filter(l => l.last_call_at && isoDay(new Date(l.last_call_at)) === t).length;
      const inCrm = S.rows.filter(l => l.status === 'sent_to_crm' || l.status === 'in_crm').length;
      const tile = (v, l) => '<div class="px-tile"><b>' + v + '</b><span>' + esc(l) + '</span></div>';
      return '<div class="px-tiles">' + tile(L.due.length, 'follow-ups due') + tile(L.fresh.length, 'new to call') + tile(callsToday, 'leads called today') + tile(inCrm, 'sent to the Deal CRM') + '</div>';
    }
    function viewToday(){
      const L = todayList();
      return tiles() +
        card('Follow-ups due', L.due.length ? plural(L.due.length, 'seller') : '', L.due.length ? '<div class="fs1-list">' + L.due.map(l => leadCard(l, true)).join('') + '</div>' : empty('No follow-ups due today.')) +
        card('New sellers to call', L.fresh.length ? plural(L.fresh.length, 'seller') : '', L.fresh.length ? '<div class="fs1-list">' + L.fresh.map(l => leadCard(l, true)).join('') + '</div>' : empty('Nobody new to call. Add sellers in the Add sellers tab.')) +
        '<p class="p-hint">States you can call right now come first. Calling hours follow the rules on the Calling hours page.</p>';
    }
    function viewLeads(){
      const q = S.q.toLowerCase(), F = { open:l => isOpen(l) && l.status !== 'dead', crm:l => l.status === 'sent_to_crm' || l.status === 'in_crm', dead:l => l.status === 'dead' || l.dnc, all:() => true };
      const list = S.rows.filter(F[S.filter] || F.all).filter(l => !q || [l.address, l.seller_name, l.city, l.zip, l.phone].some(x => String(x || '').toLowerCase().includes(q)));
      return '<div class="px-tools fs1-filt"><label class="sc-f">Show<select data-fs1filter>' + opt('open', 'Still working', S.filter === 'open') + opt('crm', 'In the Deal CRM', S.filter === 'crm') + opt('dead', 'Closed or do not call', S.filter === 'dead') + opt('all', 'All', S.filter === 'all') + '</select></label>' +
        '<label class="sc-f">Search<input type="search" data-fs1q value="' + esc(S.q) + '" placeholder="Address, name, ZIP or phone"></label></div>' +
        card('Sellers', plural(list.length, 'seller'), list.length ? '<div class="fs1-list">' + list.slice(0, 300).map(l => leadCard(l, true)).join('') + '</div>' : empty('Nothing matches.'));
    }
    function viewAdd(){
      return card('Add a seller', '', '<form class="px-form fs1-add" data-fs1add novalidate>' + leadFields(null) +
          '<div class="px-tools"><button type="submit" class="p-btn">Add seller</button><span class="p-hint" role="status" data-fs1amsg></span></div></form>') +
        card('Paste several', 'one seller per line', '<form data-fs1paste novalidate><p class="p-hint">Paste lines in this order, with commas: name, phone, address, city, state, ZIP, asking price. Only phone and address are needed. Rows with a phone already in your list are skipped.</p>' +
          '<textarea name="lines" rows="6" class="fs1-paste" placeholder="Jane Smith, 517-555-0142, 123 Oak St, Lansing, MI, 48906, 145000"></textarea>' +
          f('Where you found them', '<select name="source">' + SOURCES.map(s => opt(s, s)).join('') + '</select>') +
          '<div class="px-tools"><button type="submit" class="p-btn">Add them</button><span class="p-hint" role="status" data-fs1pmsg></span></div></form>');
    }
    function draw(){
      const tabs = [['today', 'Today'], ['leads', 'All sellers'], ['add', 'Add sellers']];
      body.innerHTML = '<div class="lp-tabs" role="tablist" aria-label="FSBO calls">' + tabs.map(([k, t]) => '<button type="button" role="tab" class="wk-seg' + (S.tab === k ? ' on' : '') + '" aria-selected="' + (S.tab === k) + '" data-fs1tab="' + k + '">' + esc(t) + '</button>').join('') + '</div>' +
        (S.tab === 'today' ? viewToday() : S.tab === 'leads' ? viewLeads() : viewAdd());
    }
    const byId = id => S.rows.find(l => String(l.id) === String(id));
    const put = l => { const i = S.rows.findIndex(x => x.id === l.id); if (i >= 0) S.rows[i] = l; else S.rows.unshift(l); };
    async function loadCalls(id){
      const r = await safe(db().from('fsbo_calls').select('*').eq('lead_id', id).order('at', { ascending:false }).limit(100));
      S.calls[id] = r.data || [];
    }
    function redrawLog(){ const l = S.log && byId(S.log.id); const fm = l && body.querySelector('[data-fs1form="' + l.id + '"]'); if (fm) { fm.outerHTML = logForm(l); } }
    function keepLogInputs(){
      const fm = S.log && body.querySelector('[data-fs1form="' + S.log.id + '"]'); if (!fm) return;
      const g = S.log, e = fm.elements;
      if (e.note) g.note = e.note.value; if (e.follow) g.follow = e.follow.value; if (e.at) g.at = e.at.value;
      fm.querySelectorAll('[data-fs1pt]').forEach(i => { const id = i.dataset.fs1pt; g.p[id] = Object.assign({}, g.p[id], { t:i.value }); });
      const d = fm.querySelector('.fs1-pd'); g.pillarsOpen = !!(d && d.open);
    }
    async function sendToCrm(id, btn){
      if (btn) btn.disabled = true;
      const r = await db().rpc('fsbo_send_to_crm', { p_lead:+id });
      if (r.error) { if (btn) btn.disabled = false; alert(errText(r, 'Couldn’t send it. Try again.')); return; }
      await load(); draw();
      const msg = r.data && r.data.status === 'in_crm' ? 'Already a deal in the Deal CRM. Its last touch is updated.' : 'Sent. It’s in the Deal CRM inbox under New seller leads; tap Add to board there.';
      const h = body.querySelector('[data-fs1lead="' + id + '"] .fs1-acts'); if (h) h.insertAdjacentHTML('afterend', '<p class="p-hint fs1-done" role="status">' + esc(msg) + '</p>'); else if (window.PortalUI && window.PortalUI.toast) window.PortalUI.toast(msg);
    }

    draw();

    body.addEventListener('click', async e => {
      const t = e.target.closest('button,a'); if (!t || !body.contains(t)) return;
      const ds = t.dataset;
      if (ds.fs1tab) { S.tab = ds.fs1tab; S.log = null; draw(); return; }
      if (ds.fs1log) { const l = byId(ds.fs1log); if (!l) return; S.log = { id:l.id, outcome:'', note:'', p:JSON.parse(JSON.stringify(l.pillars || {})), follow:'', at:'' }; delete S.log.p.tot; delete S.log.p.plan; draw();
        const fm = body.querySelector('[data-fs1form="' + l.id + '"]'); if (fm) fm.scrollIntoView({ block:'nearest' }); return; }
      if ('fs1cancel' in ds) { S.log = null; draw(); return; }
      if (ds.fs1out) {
        keepLogInputs(); const l = byId(S.log.id); S.log.outcome = ds.fs1out;
        const days = suggest(ds.fs1out, (l.attempts || 0) + 1, pillarTotal(S.log.p));
        S.log.follow = days == null ? '' : addDays(days); if (ds.fs1out !== 'Call back') S.log.at = '';
        redrawLog(); return;
      }
      if (ds.fs1p) {
        keepLogInputs(); const [id, n] = ds.fs1p.split(':'); const cur = S.log.p[id] || {};
        S.log.p[id] = Object.assign({}, cur, { s:cur.s === +n ? 0 : +n }); S.log.pillarsOpen = true;
        const tot = pillarTotal(S.log.p); if (tot && ['Interested', 'Appointment set'].includes(S.log.outcome)) S.log.follow = addDays(plan(tot).days);
        redrawLog(); return;
      }
      if (ds.fs1crm) { await sendToCrm(ds.fs1crm, t); return; }
      if (ds.fs1open) { const id = +ds.fs1open; S.open = S.open === id ? null : id; draw(); if (S.open) { await loadCalls(id); if (S.open === id) draw(); } return; }
      if (ds.fs1del) {
        if (t.dataset.armed !== '1') { t.dataset.armed = '1'; t.textContent = 'Sure? Delete it and its calls'; t.classList.add('is-danger'); return; }
        const r = await db().from('fsbo_leads').delete().eq('id', +ds.fs1del);
        if (r.error) { alert(errText(r, 'Couldn’t delete it. Try again.')); return; }
        S.rows = S.rows.filter(l => l.id !== +ds.fs1del); S.open = null; draw(); return;
      }
    });
    body.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('.fs1-pd') && S.log) S.log.pillarsOpen = e.target.open; }, true);
    body.addEventListener('change', e => {
      if (e.target.matches('[data-fs1filter]')) { S.filter = e.target.value; draw(); }
    });
    let qT = 0;
    body.addEventListener('input', e => {
      if (e.target.matches('[data-fs1q]')) { clearTimeout(qT); const v = e.target.value; qT = setTimeout(() => { S.q = v; draw(); const i = body.querySelector('[data-fs1q]'); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } }, 250); }
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const fm = e.target;
      // Save a call
      if (fm.matches('[data-fs1form]')) {
        keepLogInputs();
        const l = byId(fm.dataset.fs1form), g = S.log, msg = fm.querySelector('[data-fs1msg]'); if (!l || !g || !g.outcome) return;
        const tot = pillarTotal(g.p), pills = {}; PILLARS.forEach(([id]) => { const v = g.p[id]; if (v && (v.s || (v.t || '').trim())) pills[id] = { s:v.s || 0, t:(v.t || '').trim() }; });
        if (tot) { pills.tot = tot; pills.plan = plan(tot).name; }
        const tz = STATE_TZ[l.state]; let at = null;
        if (!noFollow(g.outcome) && g.at && g.follow && tz) at = zonedToUtc(g.follow, g.at, tz).toISOString();
        if (!noFollow(g.outcome) && g.at && !g.follow) { msg.textContent = 'Pick the day for the callback time.'; return; }
        const btn = fm.querySelector('[type="submit"]'); btn.disabled = true; msg.textContent = 'Saving…';
        const r = await db().rpc('fsbo_log_call', { p_lead:l.id, p_outcome:g.outcome, p_note:g.note || null, p_pillars:Object.keys(pills).length ? pills : null,
          p_follow_up:noFollow(g.outcome) ? null : (g.follow || null), p_follow_up_at:at });
        if (r.error) { btn.disabled = false; msg.textContent = errText(r, 'Couldn’t save the call. Try again.'); return; }
        const nl = Array.isArray(r.data) ? r.data[0] : r.data; if (nl) put(nl);
        const promising = ['Interested', 'Appointment set'].includes(g.outcome) || tot >= 7;
        S.log = null; delete S.calls[l.id]; draw();
        const card2 = body.querySelector('[data-fs1lead="' + l.id + '"] .fs1-acts');
        const note = nl && nl.status === 'in_crm' ? 'Saved. The deal in the Deal CRM shows this call as its last touch.'
          : promising && nl && !nl.dnc && nl.status !== 'sent_to_crm' ? 'Saved. This seller sounds promising. Send them to the Deal CRM when you’re ready.' : 'Saved.';
        if (card2) card2.insertAdjacentHTML('afterend', '<p class="p-hint fs1-done" role="status">' + esc(note) + '</p>');
        return;
      }
      // Edit a lead
      if (fm.matches('[data-fs1edit]')) {
        const id = +fm.dataset.fs1edit, msg = fm.querySelector('[data-fs1emsg]'), { row, bad } = readLead(fm);
        if (bad) { msg.textContent = bad; return; }
        row.updated_at = new Date().toISOString();
        const r = await db().from('fsbo_leads').update(row).eq('id', id).select().single();
        if (r.error) { msg.textContent = /duplicate|unique/i.test(r.error.message || '') ? 'Another seller in your list has that phone number.' : errText(r, 'Couldn’t save. Try again.'); return; }
        put(r.data); draw(); const m2 = body.querySelector('[data-fs1edit="' + id + '"] [data-fs1emsg]'); if (m2) m2.textContent = 'Saved.';
        return;
      }
      // Add one
      if (fm.matches('[data-fs1add]')) {
        const msg = fm.querySelector('[data-fs1amsg]'), { row, bad } = readLead(fm);
        if (bad) { msg.textContent = bad; return; }
        if (S.rows.some(l => l.phone === row.phone && l.owner === myId())) { msg.textContent = 'That phone number is already in your list.'; return; }
        const d = await safe(db().rpc('dnc_check', { p_phone:row.phone }));
        row.dnc = d.data === true;
        const r = await db().from('fsbo_leads').insert(row).select().single();
        if (r.error) { msg.textContent = /duplicate|unique/i.test(r.error.message || '') ? 'That phone number is already in your list.' : errText(r, 'Couldn’t add it. Try again.'); return; }
        put(r.data); fm.reset();
        msg.textContent = row.dnc ? 'Added, but this number is on the do-not-call list, so it stays off your call list.' : 'Added. It’s on today’s list under New sellers to call.';
        return;
      }
      // Paste several
      if (fm.matches('[data-fs1paste]')) {
        const msg = fm.querySelector('[data-fs1pmsg]'), src = fm.elements.source.value;
        const have = new Set(S.rows.filter(l => l.owner === myId()).map(l => l.phone)), rows = [], skipped = [];
        String(fm.elements.lines.value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach((line, i) => {
          const c = line.split(/\t|,/).map(s => s.trim()), ph = c.findIndex(x => phoneNorm(x).length === 10);
          if (ph < 0) { skipped.push(i + 1); return; }
          const name = ph > 0 ? c.slice(0, ph).join(' ') : '', rest = c.slice(ph + 1), phone = phoneNorm(c[ph]);
          const st = (rest[2] || '').toUpperCase(), zip = (rest[3] || '').replace(/\D/g, ''), ask = (rest[4] || '').replace(/[^0-9.]/g, '');
          if (!rest[0] || rest[0].length < 4 || have.has(phone)) { skipped.push(i + 1); return; }
          have.add(phone);
          rows.push({ seller_name:name.slice(0, 80) || null, phone, address:rest[0].slice(0, 160), city:(rest[1] || '').slice(0, 60) || null, state:STATE_TZ[st] ? st : null,
            zip:zip.length === 5 ? zip : null, asking:ask ? Math.round(+ask) : null, source:src, kind:'house' });
        });
        if (!rows.length) { msg.textContent = 'No new sellers to add.' + (skipped.length ? ' Skipped lines: ' + skipped.join(', ') + '.' : ''); return; }
        msg.textContent = 'Checking the do-not-call list…';
        const d = await safe(db().rpc('dnc_check_many', { p_phones:rows.map(r => r.phone) }));
        const hit = new Set(Array.isArray(d.data) ? d.data.map(x => typeof x === 'string' ? phoneNorm(x) : phoneNorm(x.phone || x.p || '')).filter(Boolean) : []);
        rows.forEach(r => { r.dnc = hit.has(r.phone); });
        const r = await db().from('fsbo_leads').insert(rows).select();
        if (r.error) { msg.textContent = errText(r, 'Couldn’t add them. Check the lines and try again.'); return; }
        (r.data || []).forEach(put); fm.reset();
        const nd = rows.filter(x => x.dnc).length;
        msg.textContent = 'Added ' + plural(rows.length, 'seller') + '.' + (nd ? ' ' + plural(nd, 'number') + ' on the do-not-call list stay off your call list.' : '') + (skipped.length ? ' Skipped lines: ' + skipped.join(', ') + '.' : '');
      }
    });
  }};
})();
