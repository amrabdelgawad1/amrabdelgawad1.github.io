// Lane 8, batch 4: Client desk (#clientdesk), Amr only. Idea bank 104, 105, 107, 108, 111, 119, 121, 123, 125.
//   times    one call time in Cairo and in every US time zone      offers   job offers side by side
//   terms    what to ask about before signing a job offer          quotes   testimonial requests and what came back
//   folio    a portfolio page from your scored calls               money    US dollars and Egyptian pounds
//   prices   your price list                                       tax      tax notes for your company
//   hiring   the plan for your first helper or caller
// Nothing is sent, paid or published: messages are copied and pages are downloaded by you. Saved work is in solo_items
// (owner only). The exchange rate is the one saved in Settings (fx_rates). Uses the l8k styles (l8b3.css).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, num, fmtDay, fmtTime, card, empty, failed, pill, f, opt, table, tr, ZONES, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const CAIRO = 'Africa/Cairo';
  const TABS = [['times', 'Call times'], ['offers', 'Compare offers'], ['terms', 'Offer terms'], ['quotes', 'Testimonials'], ['folio', 'Portfolio page'], ['money', 'Dollars and pounds'], ['prices', 'Price list'], ['tax', 'Tax notes'], ['hiring', 'First hire']];
  const S = { tab:'times', docs:[], edit:null, rate:0, rateFrom:'', cos:[], calls:null };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:CAIRO }).format(new Date());
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const money = (n, c) => (c === 'EGP' ? 'EGP ' : '$') + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits:2 });
  const n0 = v => Math.max(0, parseFloat(v) || 0);
  const linesOf = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
  const scrub = s => String(s || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/(\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[phone]').replace(/\b\d{1,6}\s+(?:[NSEW]\.?\s+)?[A-Z][A-Za-z0-9.' ]{1,30}?\s(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Circle|Cir|Place|Pl|Highway|Hwy|Trail|Terrace)\b\.?/g, '[address]');

  const mine = kind => S.docs.filter(x => x.kind === kind);
  const cur = kind => (S.edit && S.edit.kind === kind ? S.edit.data : {});
  const inp = (name, v, extra) => '<input name="' + name + '" ' + (extra || 'type="text" maxlength="200"') + ' value="' + esc(v == null ? '' : v) + '">';
  const numIn = (name, v) => inp(name, v, 'type="number" min="0" step="any" inputmode="decimal"');
  const area = (name, v, rows, extra) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="8000" ' + (extra || '') + '>' + esc(v || '') + '</textarea>';
  const sel = (name, list, v) => '<select name="' + name + '">' + list.map(([k, l]) => opt(k, l, k === v)).join('') + '</select>';
  const acts = html => '<div class="l8k-acts px-wide">' + html + '</div>';
  const saveBtn = '<button type="submit" class="p-btn">Save</button>';
  const copyBtn = k => '<button type="button" class="p-btn is-ghost" data-dcopy="' + k + '">Copy</button>';
  const rowActs = x => '<div class="l8k-acts"><button type="button" class="p-btn is-ghost" data-dopen="' + x.id + '">Open</button><button type="button" class="p-btn is-danger" data-ddel="' + x.id + '">Remove</button></div>';
  const list = (kind, label, small) => { const l = mine(kind); return l.length ? card(label, num(l.length), l.map(x => '<div class="l8k-row"><div><b>' + esc(x.title) + '</b><small>' + esc(small ? small(x) : day(x.created_at)) + '</small></div>' + rowActs(x) + '</div>').join('')) : ''; };
  const values = form => { const d = {}; new FormData(form).forEach((v, k) => { d[k] = String(v).trim(); }); return d; };

  // ---------- 111
  function times(){
    return card('Call times', 'One moment, every zone', '<form class="px-form" data-live="times">' +
      f('Date', inp('date', today(), 'type="date" required')) + f('Time', inp('time', '10:00', 'type="time" required')) +
      f('That time is in', sel('zone', ZONES.map(([z, n]) => [z, n]).concat([[CAIRO, 'Cairo']]), 'America/New_York')) + '</form><div data-out></div>' + acts(copyBtn('times')));
  }
  function timesAt(x){
    if (!x.date || !x.time) return [];
    const at = zonedToUtc(x.date, x.time, x.zone);
    return ZONES.concat([[CAIRO, 'Cairo']]).map(([z, n]) => {
      const h = +new Intl.DateTimeFormat('en-US', { timeZone:z, hour:'numeric', hourCycle:'h23' }).format(at) % 24;
      return { z, n, when:fmtDay(at, { weekday:'short', month:'short', day:'numeric', timeZone:z }) + ', ' + fmtTime(at, z), ok:z === CAIRO ? null : h >= 8 && h < 21 };
    });
  }

  // ---------- 104
  function offerSum(d, i){
    const hours = n0(d['hours' + i]), unpaid = n0(d['unpaid' + i]), fee = Math.min(100, n0(d['fee' + i]));
    const base = n0(d['rate' + i]) * hours * 52 / 12, comm = n0(d['comm' + i]) * n0(d['deals' + i]), keep = 1 - fee / 100;
    const total = (base + comm) * keep, worked = (hours + unpaid) * 52 / 12;
    return { name:d['name' + i] || 'Offer ' + i, sure:base * keep, total, hour:worked ? total / worked : 0, used:!!(base || comm) };
  }
  function offers(){
    const d = cur('offer');
    const one = i => '<div class="px-wide"><h3>' + esc('Offer ' + i) + '</h3><div class="px-form">' + f('Name', inp('name' + i, d['name' + i])) + f('Hourly pay in dollars', numIn('rate' + i, d['rate' + i])) + f('Paid hours a week', numIn('hours' + i, d['hours' + i])) +
      f('Unpaid hours a week', numIn('unpaid' + i, d['unpaid' + i])) + f('Commission per deal', numIn('comm' + i, d['comm' + i])) + f('Deals a month you expect', numIn('deals' + i, d['deals' + i])) + f('Fees taken, percent', numIn('fee' + i, d['fee' + i])) + f('Notes', area('note' + i, d['note' + i], 2), 'px-wide') + '</div></div>';
    return card('Compare offers', 'Hourly pay and commission', '<form class="px-form" data-dform="offer" data-live="offers">' + f('Name this comparison', inp('title', d.title, 'type="text" required maxlength="160"'), 'px-wide') + [1, 2, 3].map(one).join('') + acts(saveBtn) + '</form><div data-out></div>' +
      '<p class="p-hint">Commission depends on deals that may not close. The sure figure counts hourly pay only.</p>') + list('offer', 'Saved comparisons');
  }

  // ---------- 105
  const TERMS = [
    ['Pay and when it arrives', /\b(paid|payment|pay ?day|bi-?weekly|weekly|monthly|invoice|net \d+)\b/i, 'On which day is pay sent, by what method, and who covers the transfer fee?'],
    ['Commission', /commission|per deal|per closed|bonus/i, 'When is a commission earned, when is it paid, and is it still paid if I leave before closing?'],
    ['Money taken back', /claw ?back|charge ?back|refund|deduct|withh[eo]ld|forfeit|penalt/i, 'What can be taken back or held from my pay, and in which cases?'],
    ['Unpaid training or trial', /training|trial|onboarding|ramp/i, 'Are training and trial hours paid? How long do they last?'],
    ['Probation', /probation/i, 'What changes after probation, and how is it judged?'],
    ['Ending the work', /terminat|notice|at[- ]will|resign/i, 'How much notice does each side give, and is finished work paid in full?'],
    ['Not working for others', /non-?compete|exclusiv|other (clients|employers|companies)|moonlight/i, 'May I work with other clients? For how long after the end does any limit apply?'],
    ['Not contacting their people', /non-?solicit|solicit|contact .*(clients|sellers|leads)/i, 'Who am I not allowed to contact, and for how long?'],
    ['Who owns your work', /intellectual property|ownership|work product|owns/i, 'Do my own recordings, scripts and courses stay mine?'],
    ['Hours and shifts', /hours|shift|schedule|full[- ]time|part[- ]time|time zone/i, 'Which days and hours, in which time zone, and who can change them?'],
    ['Tools and costs', /equipment|headset|laptop|internet|software|dialer|fee/i, 'What must I buy or pay for myself?']
  ];
  function checkTerms(text){
    const parts = String(text).split(/(?<=[.!?;])\s+|\n+/).map(s => s.trim()).filter(Boolean);
    return TERMS.map(([name, re, ask]) => ({ name, ask, quote:parts.find(p => re.test(p)) || '' }));
  }
  function terms(){
    return card('Offer terms', 'What to ask before you say yes', '<form class="px-form" data-live="terms">' + f('Paste the offer or contract', area('text', '', 8), 'px-wide') + '</form><div data-out></div><p class="p-hint">This looks for words only. It can miss things, it is not legal advice, and the text is not saved.</p>');
  }

  // ---------- 107
  const askText = d => 'Hi ' + (d.who || '[name]') + ',\n\nI enjoyed working with you on ' + (d.work || '[the work]') + '. Would you write two or three sentences about how it went? What was the problem before, and what changed?\n\nIf you are happy for me to show it on my site, just say so. No problem at all if now is not a good time.\n\nThank you,\nAmr';
  function quotes(){
    const d = cur('testimonial');
    return card('Testimonials', 'Ask, then keep what comes back', '<form class="px-form" data-dform="testimonial">' + f('Client or person', inp('title', d.title, 'type="text" required maxlength="120" list="l8dCos"')) + '<datalist id="l8dCos">' + S.cos.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' +
      f('First name', inp('who', d.who)) + f('What you did for them', inp('work', d.work), 'px-wide') + f('Where it stands', sel('status', [['draft', 'Not asked yet'], ['asked', 'Asked'], ['received', 'Received'], ['no', 'No thanks']], d.status || 'draft')) +
      f('Their words', area('quote', d.quote, 3), 'px-wide') + '<label class="px-wide"><input type="checkbox" name="ok" value="yes"' + (d.ok === 'yes' ? ' checked' : '') + '> <span>They said I can show it</span></label>' + acts(saveBtn + copyBtn('testimonial')) + '</form><p class="p-hint">Copy puts the request on your clipboard. You send it yourself.</p>') +
      list('testimonial', 'People', x => ({ draft:'Not asked yet', asked:'Asked', received:'Received', no:'No thanks' }[x.data.status] || '') + (x.data.ok === 'yes' ? ' · OK to show' : ''));
  }

  // ---------- 108
  async function folio(){
    if (!S.calls) { const r = await safe(db().rpc('library_calls')); if (r.error) throw r.error; S.calls = (r.data || []).filter(c => c.mine); }
    const d = cur('portfolio'), picked = new Set(d.picks || []);
    return card('Portfolio page', 'From your own scored calls', '<form class="px-form" data-dform="portfolio">' + f('Your name', inp('title', d.title || 'Amr Abdelgawad', 'type="text" required maxlength="120"'), 'px-wide') + f('One line about you', inp('line', d.line), 'px-wide') +
      '<div class="px-wide"><h3>Pick up to 6 calls</h3>' + (S.calls.length ? S.calls.slice(0, 40).map(c => { const id = String(c.upload_id); return '<div class="px-form"><label class="px-wide"><input type="checkbox" name="pick_' + esc(id) + '"' + (picked.has(id) ? ' checked' : '') + '> <span>' + esc(c.title + ' · ' + day(c.created_at)) + '</span></label>' + f('What this call shows', inp('say_' + id, (d.says || {})[id]), 'px-wide') + '</div>'; }).join('') : empty('No scored calls of yours in the call library yet.')) + '</div>' +
      f('How to reach you', inp('reach', d.reach), 'px-wide') + acts(saveBtn + '<button type="button" class="p-btn is-ghost" data-dfolio>Download the page</button>') + '</form><p class="p-hint">The page holds the titles, stages and your notes. It holds no audio and no transcript, and phone numbers, emails and street addresses are removed from the call titles and your notes. Check it for names before you share it.</p>') + list('portfolio', 'Saved pages');
  }
  function folioData(form){
    const d = values(form), picks = [], says = {};
    Object.keys(d).forEach(k => { if (k.startsWith('pick_')) picks.push(k.slice(5)); else if (k.startsWith('say_') && d[k]) says[k.slice(4)] = d[k]; });
    return { title:d.title, line:d.line, reach:d.reach, picks, says };
  }
  function folioHtml(d){
    const items = d.picks.map(id => (S.calls || []).find(c => String(c.upload_id) === id)).filter(Boolean);
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(d.title) + '</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:0 auto;padding:24px;color:#1f1d19}h2{margin-top:32px;font-size:1.15rem}small{color:#666}</style></head><body><h1>' + esc(d.title) + '</h1><p>' + esc(d.line) + '</p>' +
      items.map(c => { const id = String(c.upload_id); return '<h2>' + esc(scrub(c.title)) + '</h2><small>' + esc(day(c.created_at) + ((c.stages || []).length ? ' · ' + c.stages.join(', ') : '')) + '</small><p>' + esc(scrub(d.says[id] || '')) + '</p>'; }).join('') +
      '<h2>Contact</h2><p>' + esc(d.reach) + '</p></body></html>';
  }

  // ---------- 119
  function fx(){
    return card('Dollars and pounds', S.rate ? '1 USD = ' + S.rate + ' EGP' : '', '<form class="px-form" data-live="money">' + f('Amount', numIn('amount', '100')) + f('From', sel('from', [['USD', 'US dollars'], ['EGP', 'Egyptian pounds']], 'USD')) +
      f('Rate, pounds for one dollar', numIn('rate', S.rate || '')) + '</form><div data-out></div><p class="p-hint">' + esc(S.rate ? 'Your saved rate from ' + day(S.rateFrom) + '. It is not a live bank rate. Change it here to try another.' : 'No rate is saved yet. Type one here.') + '</p>');
  }
  // ---------- 123
  const UNITS = [['hour', 'per hour'], ['month', 'per month'], ['project', 'per project'], ['each', 'each']];
  const priceLine = d => d.title + ': ' + money(d.price, 'USD') + ' ' + (UNITS.find(u => u[0] === d.unit) || UNITS[0])[1] + (d.what ? '. ' + d.what : '');
  function prices(){
    const d = cur('price'), l = mine('price');
    return card('Price list', 'Your services', '<form class="px-form" data-dform="price">' + f('Service', inp('title', d.title, 'type="text" required maxlength="120"')) + f('Price in dollars', numIn('price', d.price)) + f('Charged', sel('unit', UNITS, d.unit || 'hour')) + f('What is included', inp('what', d.what), 'px-wide') + acts(saveBtn) + '</form>') +
      (l.length ? card('Your prices', num(l.length), l.map(x => '<div class="l8k-row"><div><b>' + esc(x.title) + '</b><small>' + esc(money(x.data.price, 'USD') + (S.rate ? ' · ' + money(n0(x.data.price) * S.rate, 'EGP') : '') + ' · ' + (UNITS.find(u => u[0] === x.data.unit) || UNITS[0])[1]) + '</small></div>' + rowActs(x) + '</div>').join('') + acts(copyBtn('price'))) : '');
  }
  // ---------- 121
  const TAXK = [['deadline', 'Deadline'], ['document', 'Document'], ['question', 'Question for the accountant'], ['note', 'Note']];
  function tax(){
    const d = cur('taxnote');
    const rows = mine('taxnote').slice().sort((a, b) => String(b.data.year).localeCompare(String(a.data.year)) || String(a.data.due || '9').localeCompare(String(b.data.due || '9')));
    return card('Tax notes', 'For your own company', '<form class="px-form" data-dform="taxnote">' + f('Title', inp('title', d.title, 'type="text" required maxlength="160"'), 'px-wide') + f('Year', inp('year', d.year || today().slice(0, 4), 'type="number" min="2000" max="2100" required')) + f('Kind', sel('kind', TAXK, d.kind || 'note')) + f('Due date', inp('due', d.due, 'type="date"')) +
      f('Notes, and where the paper is kept', area('note', d.note, 3), 'px-wide') + acts(saveBtn) + '</form><p class="p-hint">Do not type tax or ID numbers here. These are your notes, not tax advice.</p>') +
      (rows.length ? card('Folder', num(rows.length), rows.map(x => '<div class="l8k-row"><div><b>' + esc(x.title) + '</b><small>' + esc(x.data.year + ' · ' + (TAXK.find(k => k[0] === x.data.kind) || TAXK[3])[1] + (x.data.due ? ' · ' + day(x.data.due) : '')) + '</small>' + (x.data.note ? '<small dir="auto">' + esc(x.data.note) + '</small>' : '') + '</div>' + rowActs(x) + '</div>').join('')) : '');
  }
  // ---------- 125
  const ROLES = {
    va:{ label:'Virtual assistant', tasks:'Keep the lead list clean\nBook appointments on the calendar\nSend the follow-ups I approve\nPull county records' },
    caller:{ label:'Cold caller', tasks:'Call the list in the seller’s calling hours\nLog every call and outcome\nSet callbacks\nPass warm sellers to me the same day' }
  };
  const hireCost = d => n0(d.hours) * 52 / 12 * n0(d.rate);
  const hireText = d => ['First hire: ' + (ROLES[d.role] || ROLES.va).label, '', 'Why now', d.why, '', 'Start when', d.trigger, '', 'Tasks', ...linesOf(d.tasks).map(x => '- ' + x), '', 'Hours a week: ' + (d.hours || ''), 'Hourly pay: ' + money(d.rate, 'USD'), 'Monthly cost: ' + money(hireCost(d), 'USD'), '', 'First 30 days', d.first, '', 'Keep or stop when', d.keep].join('\n');
  function hiring(){
    const d = cur('hire'), role = d.role || 'va';
    return card('First hire', 'Your first helper or caller', '<form class="px-form" data-dform="hire" data-live="hiring">' + f('Plan name', inp('title', d.title, 'type="text" required maxlength="120"')) + f('Role', sel('role', Object.entries(ROLES).map(([k, r]) => [k, r.label]), role)) +
      f('Why now', area('why', d.why, 2), 'px-wide') + f('Start when (a number you can check)', inp('trigger', d.trigger), 'px-wide') + f('Tasks (one a line)', area('tasks', d.tasks || ROLES[role].tasks, 5), 'px-wide') + f('Hours a week', numIn('hours', d.hours)) + f('Hourly pay in dollars', numIn('rate', d.rate)) +
      f('First 30 days', area('first', d.first, 3), 'px-wide') + f('Keep or stop when', area('keep', d.keep, 2), 'px-wide') + acts(saveBtn + copyBtn('hire')) + '</form><div data-out></div>') + list('hire', 'Saved plans');
  }

  // figures that follow what is typed
  function live(body){
    const form = body.querySelector('[data-live]'), out = body.querySelector('[data-out]'); if (!form || !out) return;
    const d = values(form), k = form.dataset.live;
    if (k === 'times') out.innerHTML = table(['Zone', 'Time', 'Calling'], timesAt(d).map(r => tr([esc(r.n), esc(r.when), r.ok == null ? '' : pill(r.ok ? 'Fine to call' : 'Too early or late', r.ok ? 'ok' : 'no')])));
    if (k === 'offers') { const l = [1, 2, 3].map(i => offerSum(d, i)).filter(o => o.used); out.innerHTML = l.length ? table(['Offer', 'Sure each month', 'With commission', 'Per hour worked'], l.map(o => tr([esc(o.name), esc(money(o.sure, 'USD')), esc(money(o.total, 'USD')), esc(money(o.hour, 'USD'))]))) : empty('Type the pay to see the figures.'); }
    if (k === 'terms') out.innerHTML = d.text ? checkTerms(d.text).map(t => '<div class="l8k-row"><div><b>' + esc(t.name) + '</b>' + (t.quote ? '<small dir="auto">' + esc(t.quote.slice(0, 220)) + '</small>' : '<small>' + pill('Not mentioned', 'no') + '</small>') + '<p>' + esc(t.ask) + '</p></div></div>').join('') : empty('Paste the text to see what to ask.');
    if (k === 'money') { const rate = n0(d.rate), a = n0(d.amount); out.innerHTML = rate ? '<p class="l8k-big">' + esc(d.from === 'USD' ? money(a * rate, 'EGP') : money(a / rate, 'USD')) + '</p>' : ''; }
    if (k === 'hiring') out.innerHTML = '<p class="p-hint">' + esc('Monthly cost: ' + money(hireCost(d), 'USD') + (S.rate ? ' · ' + money(hireCost(d) * S.rate, 'EGP') : '')) + '</p>';
  }

  const msg = (body, t) => { const m = body.querySelector('[data-dmsg]'); if (m) { m.textContent = t; if (t) m.scrollIntoView({ block:'nearest' }); } };
  async function draw(body, note){
    const tab = S.tab;
    body.innerHTML = '<div class="l8k-tabs" role="tablist">' + TABS.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (tab === k) + '" class="p-btn' + (tab === k ? '' : ' is-ghost') + '" data-dtab="' + k + '">' + esc(l) + '</button>').join('') + '</div><p class="p-hint" data-dmsg role="status">' + esc(note || '') + '</p><div data-dpane><p class="p-loading">Loading…</p></div>';
    const pane = body.querySelector('[data-dpane]');
    try {
      const html = await ({ times, offers, terms, quotes, folio, money:fx, prices, tax, hiring })[tab]();
      if (pane.isConnected) { pane.innerHTML = html; live(body); }
    } catch (e) { if (pane.isConnected) pane.innerHTML = failed(e); }
  }

  V.clientdesk = { title:'Client desk', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Business', 'Client desk', 'Call times, offers, prices, tax notes and the pages around your own work. Nothing here sends, pays or publishes.');
    const [r, rate, cos] = await Promise.all([safe(db().from('solo_items').select('*').order('created_at', { ascending:false }).limit(1000)),
      safe(db().from('fx_rates').select('from_date,rate').lte('from_date', today()).order('from_date', { ascending:false }).limit(1)), safe(db().from('companies').select('name').order('name').limit(200))]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    S.docs = r.data || []; S.edit = null; S.calls = null;
    const x = (rate.data || [])[0]; S.rate = x ? +x.rate : 0; S.rateFrom = x ? x.from_date : '';
    S.cos = (cos.data || []).map(c => c.name);
    body.classList.add('l8k');
    wire(body); draw(body);
  }};

  async function copy(body, text){
    try { await navigator.clipboard.writeText(text); msg(body, 'Copied'); } catch (_) { msg(body, 'Could not copy. Your browser blocked it.'); }
  }
  function wire(body){
    const onType = ev => {
      const form = ev.target.closest('form'); if (!form) return;
      // a new role brings its own task list, unless the list was edited
      if (ev.target.name === 'role') { const t = form.elements.tasks; if (Object.values(ROLES).some(r => r.tasks === t.value)) t.value = ROLES[ev.target.value].tasks; }
      if (form.dataset.live) live(body);
    };
    body.addEventListener('input', onType);
    body.addEventListener('change', onType);
    body.addEventListener('submit', async ev => {
      const form = ev.target.closest('form'); if (!form) return;
      ev.preventDefault();
      const kind = form.dataset.dform; if (!kind) return;
      const d = kind === 'portfolio' ? folioData(form) : values(form), btn = form.querySelector('[type="submit"]');
      const row = { kind, title:(d.title || 'Untitled').slice(0, 200), data:d };
      const id = S.edit && S.edit.kind === kind ? S.edit.id : null;
      btn.disabled = true;
      const r = await safe(id ? db().from('solo_items').update(row).eq('id', id).select().single() : db().from('solo_items').insert(row).select().single());
      if (r.error || !r.data) { btn.disabled = false; return msg(body, 'Could not save. Try again.'); }
      S.docs = [r.data].concat(S.docs.filter(x => x.id !== r.data.id));
      S.edit = kind === 'price' || kind === 'taxnote' ? null : r.data;
      draw(body, 'Saved');
    });
    body.addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b || b.type === 'submit') return;
      const d = b.dataset, form = b.closest('form');
      if (d.dtab) { S.tab = d.dtab; S.edit = null; return draw(body); }
      if (d.dopen) { S.edit = S.docs.find(x => String(x.id) === d.dopen) || null; return draw(body); }
      if (d.ddel) {
        if (!confirm('Remove this entry? This cannot be undone.')) return;
        const r = await safe(db().from('solo_items').delete().eq('id', +d.ddel));
        if (r.error) return msg(body, 'Could not remove. Try again.');
        S.docs = S.docs.filter(x => String(x.id) !== d.ddel); S.edit = null; return draw(body, 'Removed');
      }
      if (d.dfolio != null) {
        const x = folioData(form);
        if (!x.picks.length || x.picks.length > 6) return msg(body, 'Pick between 1 and 6 calls');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([folioHtml(x)], { type:'text/html' })); a.download = 'portfolio.html';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        return;
      }
      if (d.dcopy === 'times') { const x = values(body.querySelector('[data-live="times"]')), r = timesAt(x), at = z => (r.find(t => t.z === z) || {}).when; return r.length && copy(body, at(x.zone) + ' ' + (r.find(t => t.z === x.zone) || {}).n + (x.zone === CAIRO ? '' : ' (' + at(CAIRO) + ' Cairo)')); }
      if (d.dcopy === 'testimonial') return copy(body, askText(values(form)));
      if (d.dcopy === 'hire') return copy(body, hireText(values(form)));
      if (d.dcopy === 'price') return copy(body, mine('price').map(x => priceLine(x.data)).join('\n'));
    });
  }
})();
