// Lane 4 batch 9 (Dec 22 2026): buyer insights, deal blast helpers and e-sign follow-up. Owner only, no database changes.
//   #dispoplus      the list of these pages
//   #buyerhistory   offers and closings per buyer            #buyermap      where buyers want deals, price bands
//   #pricesetter    asking price from buyer demand and ARV   #blasttools    subject lines and send times
//   #dealtemplates  deal page wording by property type       #smsoptin      who agreed to texts, with proof
//   #esignremind    reminder schedule per signer             #esigntrail    audit trail download per document
// Everything is only read. Nothing is saved to the database and nothing is sent.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, isoDay, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const tile = (v, l) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span></div>';
  const tiles = a => '<div class="px-tiles">' + a.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const day = d => d ? fmtDay(String(d).length > 10 ? d : d + 'T12:00', { month:'short', day:'numeric', year:'numeric' }) : '-';
  const when = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) + ', ' + new Date(d).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' }) : '-';
  const loadErr = () => '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>';
  const needTool = () => empty('The deals tool did not load. Reload the page.');
  const digits = p => String(p || '').replace(/\D/g, '').slice(-10);
  const copy = async (text, say) => { try { await navigator.clipboard.writeText(text); say.textContent = 'Copied.'; } catch (e) { say.textContent = 'Could not copy.'; } };
  const download = (name, type, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  // A spreadsheet must not run a cell as a formula
  const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const csv = rows => '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n');

  const PAGES = [
    ['buyerhistory', 'Offers and closings by buyer', 'What each buyer offered, what they bought and how long closing took.'],
    ['buyermap', 'Where buyers want deals', 'Demand and price bands by state and county.'],
    ['pricesetter', 'Asking price helper', 'A price from your value numbers and what your buyers can pay.'],
    ['blasttools', 'Deal email helper', 'Two subject lines and good send times in each buyer’s time zone.'],
    ['dealtemplates', 'Deal page wording', 'Starting text for each property type.'],
    ['smsoptin', 'Texting consent list', 'Who agreed to texts, when and how.'],
    ['esignremind', 'Signing reminders', 'When each signer gets the next reminder.'],
    ['esigntrail', 'Signing audit trails', 'Download the record of each document.']
  ];
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="Selling insights">' + PAGES.map(([k, t]) => '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';
  V.dispoplus = { title:'Selling insights', sec:'owner', open(el, ok){
    const body = page(el, 'Deals', 'Selling insights', 'Buyer demand, pricing, deal emails and signing follow-up.');
    if (!ok() || !isOwner()) return;
    body.innerHTML = '<div class="l4-hub">' + PAGES.map(([k, t, d]) => '<a class="p-card" href="#' + k + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>';
  }};
  function make(key, sub, open){
    const p = PAGES.find(x => x[0] === key);
    V[key] = { title:p[1], sec:'owner', async open(el, ok){
      const body = page(el, 'Deals', p[1], sub);
      if (!ok() || !isOwner()) return;
      body.innerHTML = nav(key) + '<div class="l4-out"></div>';
      await open(body.querySelector('.l4-out'), ok);
    }};
  }

  async function buyers(){
    const L = window.L4Tools;
    const [r, key] = await Promise.all([safe(db().from('buyers').select('id,kinds,states,counties,price_min,price_max,active,enc').limit(5000)), L && L.crmKey ? L.crmKey() : null]);
    const rows = r.data || [];
    for (const b of rows) {
      const o = key ? await L.dec(b.enc, key) : null;
      b.label = (o && o.name) || ['Buyer', (b.states || []).join(', '), '#' + String(b.id).slice(-4)].filter(Boolean).join(' · ');
    }
    return { rows, key, error:r.error };
  }
  const st = list => (list || []).map(x => String(x).trim().toUpperCase()).filter(x => /^[A-Z]{2}$/.test(x));
  const locked = () => '<p class="p-card p-hint">' + esc('Open the Deal CRM on this device to see buyer names.') + ' <a href="/app/deals/">' + esc('Deal CRM') + '</a></p>';

  // ---------- offers and closings ----------
  make('buyerhistory', 'Offers come from your deal pages. Closings come from assignment records and marked purchases.', async (box, ok) => {
    const L = window.L4Tools; if (!L) { box.innerHTML = needTool(); return; }
    const [b, d, s, r, track, bought] = await Promise.all([buyers(), L.deals(),
      safe(db().from('deal_sends').select('id,buyer_id,deal_id,offered_at').limit(5000)),
      safe(db().from('deal_replies').select('send_id,deal_id,kind,amount,close_on,pof,created_at').eq('kind', 'offer').order('created_at', { ascending:false }).limit(2000)),
      safe(db().from('dispo_items').select('buyer_id,deal_id,data').eq('kind', 'deal_track').limit(2000)),
      safe(db().from('desk_records').select('buyer_id,deal_id,on_date').eq('kind', 'bought').limit(2000))]);
    if (!ok()) return;
    if (b.error || d.error || s.error || r.error || track.error || bought.error) { box.innerHTML = loadErr(); return; }
    const sends = new Map((s.data || []).map(x => [x.id, x]));
    const deal = id => (d.rows.find(x => String(x.id) === String(id)) || {}).label || 'Deal no longer in the CRM';
    const who = id => (b.rows.find(x => String(x.id) === String(id)) || {}).label || 'Buyer';
    const offers = (r.data || []).map(x => { const send = sends.get(x.send_id); return send && send.buyer_id != null ? { buyer:String(send.buyer_id), deal:x.deal_id || send.deal_id, amount:x.amount, pof:x.pof, at:x.created_at } : null; }).filter(Boolean);
    // One closing per buyer and deal: the assignment record wins over a marked purchase
    const closed = new Map();
    (bought.data || []).forEach(x => closed.set(x.buyer_id + '|' + x.deal_id, { buyer:String(x.buyer_id), deal:x.deal_id, on:x.on_date, days:null }));
    (track.data || []).filter(x => x.data.status === 'closed').forEach(x => {
      const a = x.data.signed_on, z = x.data.closing_on, days = a && z && z >= a ? Math.round((new Date(z + 'T12:00') - new Date(a + 'T12:00')) / 86400000) : null;
      closed.set(x.buyer_id + '|' + x.deal_id, { buyer:String(x.buyer_id), deal:x.deal_id, on:z || '', days });
    });
    const shut = [...closed.values()];
    const avg = list => { const v = list.filter(x => x.days != null); return v.length ? String(Math.round(v.reduce((a, x) => a + x.days, 0) / v.length)) : '-'; };
    const ids = [...new Set(offers.map(x => x.buyer).concat(shut.map(x => x.buyer)))];
    const per = ids.map(id => ({ id, o:offers.filter(x => x.buyer === id), c:shut.filter(x => x.buyer === id) })).sort((a, c) => c.c.length - a.c.length || c.o.length - a.o.length);
    box.innerHTML = (b.key ? '' : locked()) + tiles([tile(String(offers.length), 'Offers received'), tile(String(shut.length), 'Closings'), tile(avg(shut), 'Average days to close')]) +
      card('By buyer', '', per.length ? table(['Buyer', 'Offers', 'Closings', 'Average days to close'], per.map(x => tr([esc(who(x.id)), ltr(String(x.o.length)), ltr(String(x.c.length)), ltr(avg(x.c))]))) : empty('No offers or closings yet.')) +
      card('Offer history', '', offers.length ? table(['Date', 'Buyer', 'Deal', 'Offer', 'Proof of funds'], offers.slice(0, 200).map(x => tr([ltr(when(x.at)), esc(who(x.buyer)), esc(deal(x.deal)), ltr(x.amount == null ? '-' : usd(x.amount)), pill(x.pof ? 'Yes' : 'No', x.pof ? 'ok' : 'plain')]))) : empty('No offers yet.')) +
      card('Closing history', '', shut.length ? table(['Closed on', 'Buyer', 'Deal', 'Days to close'], shut.sort((a, c) => String(c.on).localeCompare(String(a.on))).map(x => tr([ltr(day(x.on)), esc(who(x.buyer)), esc(deal(x.deal)), ltr(x.days == null ? '-' : String(x.days))]))) : empty('No closings yet.')) +
      hint('Days to close runs from the signed date to the closing date on the assignment record.');
  });

  // ---------- demand map ----------
  // [state, row, column] on a square tile map of the United States
  const GRID = [['AK',0,0],['ME',0,10],['VT',1,9],['NH',1,10],['WA',2,0],['ID',2,1],['MT',2,2],['ND',2,3],['MN',2,4],['IL',2,5],['WI',2,6],['MI',2,7],['NY',2,8],['RI',2,9],['MA',2,10],
    ['OR',3,0],['NV',3,1],['WY',3,2],['SD',3,3],['IA',3,4],['IN',3,5],['OH',3,6],['PA',3,7],['NJ',3,8],['CT',3,9],['CA',4,0],['UT',4,1],['CO',4,2],['NE',4,3],['MO',4,4],['KY',4,5],['WV',4,6],['VA',4,7],['MD',4,8],['DE',4,9],
    ['AZ',5,1],['NM',5,2],['KS',5,3],['AR',5,4],['TN',5,5],['NC',5,6],['SC',5,7],['DC',5,8],['OK',6,3],['LA',6,4],['MS',6,5],['AL',6,6],['GA',6,7],['HI',7,0],['TX',7,3],['FL',7,8]];
  const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const money = v => v == null ? '-' : usd(v);
  function band(list){
    const lo = list.map(b => n(b.price_min)).filter(x => x > 0), hi = list.map(b => n(b.price_max)).filter(x => x > 0);
    return [ltr(String(list.length)), ltr(money(lo.length ? Math.min(...lo) : null)), ltr(money(median(hi))), ltr(money(hi.length ? Math.max(...hi) : null))];
  }
  make('buyermap', 'Darker squares have more active buyers. Choose a property type to narrow it.', async (box, ok) => {
    const b = await buyers(); if (!ok()) return;
    if (b.error) { box.innerHTML = loadErr(); return; }
    const active = b.rows.filter(x => x.active !== false);
    const kinds = [...new Set([].concat(...active.map(x => x.kinds || [])))].sort();
    let kind = '';
    const draw = () => {
      const list = active.filter(x => !kind || (x.kinds || []).includes(kind));
      const by = {}, county = {};
      list.forEach(x => {
        st(x.states).forEach(s => (by[s] = by[s] || []).push(x));
        (x.counties || []).forEach(c => { const k = String(c).trim(); if (k) (county[k] = county[k] || []).push(x); });
      });
      const top = Math.max(1, ...Object.values(by).map(a => a.length));
      const states = Object.keys(by).sort((a, c) => by[c].length - by[a].length), counties = Object.keys(county).sort((a, c) => county[c].length - county[a].length).slice(0, 60);
      box.innerHTML = '<section class="p-card"><div class="px-form">' + f('Property type', '<select data-c9kind>' + opt('', 'All types', !kind) + kinds.map(k => opt(k, k, k === kind)).join('') + '</select>') + '</div></section>' +
        (states.length ? '<section class="p-card"><h3>' + esc('Demand map') + '</h3><div class="l4-map" dir="ltr">' + GRID.map(([s, r, c]) => { const k = (by[s] || []).length; return '<div class="l4-sq' + (k ? ' is-on' : '') + '" style="grid-row:' + (r + 1) + ';grid-column:' + (c + 1) + ';--a:' + (k ? (0.18 + 0.82 * k / top).toFixed(2) : 0) + '" title="' + s + ': ' + k + '"><i></i><b>' + s + '</b><small>' + (k || '') + '</small></div>'; }).join('') + '</div></section>' +
          card('Price bands by state', '', table(['State', 'Buyers', 'Lowest start', 'Middle top price', 'Highest top price'], states.map(s => tr([ltr(s)].concat(band(by[s])))))) +
          (counties.length ? card('Price bands by county', '', table(['County', 'Buyers', 'Lowest start', 'Middle top price', 'Highest top price'], counties.map(c => tr(['<span dir="auto">' + esc(c) + '</span>'].concat(band(county[c])))))) : '') : empty('No active buyers with a state yet.')) +
        hint('Buyer records hold states and counties, not ZIP codes, so bands are shown by state and county.');
    };
    draw();
    box.addEventListener('change', e => { if (e.target.matches('[data-c9kind]')) { kind = e.target.value; draw(); } });
  });

  // ---------- asking price ----------
  make('pricesetter', 'Pick a deal, check the numbers, and see a price your buyers can actually pay.', async (box, ok) => {
    const L = window.L4Tools; if (!L) { box.innerHTML = needTool(); return; }
    const [b, d] = await Promise.all([buyers(), L.deals()]); if (!ok()) return;
    if (b.error || d.error) { box.innerHTML = loadErr(); return; }
    const open = d.rows.filter(x => !x.closed_on);
    if (!open.length) { box.innerHTML = empty('No open deals yet.') + '<div class="px-tools"><a class="p-btn" href="/app/deals/">' + esc('Deal CRM') + '</a></div>'; return; }
    const num = (name, label, v) => f(label, '<input type="number" min="0" step="any" name="' + name + '" value="' + esc(v == null ? '' : v) + '">');
    box.innerHTML = '<section class="p-card"><form class="px-form" data-c9price novalidate>' + f('Deal', '<select name="deal">' + open.map(x => opt(x.id, x.label, false)).join('') + '</select>') +
      num('value', 'Value after repairs, from your comps ($)') + num('repairs', 'Repairs ($)') + num('pct', 'Buyers pay up to this % of value') + num('cost', 'Your contract price ($)') + num('fee', 'Smallest fee you want ($)', 5000) + num('want', 'Buyers who should be able to pay', 3) +
      '</form><p><a href="#arvcomps">' + esc('Work out the value from comps') + '</a></p></section><div data-c9res></div>';
    const form = box.querySelector('[data-c9price]'), res = box.querySelector('[data-c9res]'), el = form.elements;
    const chosen = () => open.find(x => String(x.id) === el.deal.value);
    const fill = () => { const x = chosen(); el.value.value = x.value || ''; el.repairs.value = ''; el.pct.value = 70; el.cost.value = x.paid || x.max_offer || ''; };
    const run = () => {
      const x = chosen(), value = n(el.value.value), ceiling = value ? Math.max(0, value * n(el.pct.value) / 100 - n(el.repairs.value)) : null;
      const match = b.rows.filter(y => y.active !== false && (!(y.kinds || []).length || y.kinds.includes(x.kind)) && (!x.state || st(y.states).includes(String(x.state).toUpperCase())));
      const tops = match.map(y => n(y.price_max)).filter(v => v > 0).sort((a, c) => c - a);
      const want = Math.max(1, Math.round(n(el.want.value) || 1)), demand = tops.length ? tops[Math.min(want, tops.length) - 1] : null;
      const limits = [ceiling, demand].filter(v => v != null), price = limits.length ? Math.floor(Math.min(...limits) / 500) * 500 : null;
      const floor = n(el.cost.value) ? n(el.cost.value) + n(el.fee.value) : null;
      res.innerHTML = tiles([tile(money(price), 'Suggested asking price'), tile(money(ceiling), 'Value limit'), tile(money(demand), 'Buyer limit'), tile(money(floor), 'Your lowest price'), tile(String(match.length), 'Matching buyers'), tile(price == null ? '-' : String(tops.filter(v => v >= price).length), 'Can pay the suggestion')]) +
        (price != null && floor != null && price < floor ? '<p class="p-card">' + pill('Price is under your lowest', 'no') + ' <span>' + esc('The numbers do not leave your fee. Renegotiate the contract or find more buyers.') + '</span></p>' : '') +
        (!tops.length ? hint('No matching buyer has a top price saved, so only the value limit is used.') : '') + hint('A starting point, not an appraisal. Check the comps and repairs before you send it out.');
    };
    fill(); run();
    el.deal.addEventListener('change', () => { fill(); run(); });
    form.addEventListener('input', run);
    form.addEventListener('submit', e => e.preventDefault());
  });

  // ---------- subject lines and send times ----------
  const ZONES = { AL:'America/Chicago', AK:'America/Anchorage', AZ:'America/Phoenix', AR:'America/Chicago', CA:'America/Los_Angeles', CO:'America/Denver', CT:'America/New_York', DE:'America/New_York', DC:'America/New_York', FL:'America/New_York', GA:'America/New_York', HI:'Pacific/Honolulu', ID:'America/Boise', IL:'America/Chicago', IN:'America/New_York', IA:'America/Chicago', KS:'America/Chicago', KY:'America/New_York', LA:'America/Chicago', ME:'America/New_York', MD:'America/New_York', MA:'America/New_York', MI:'America/New_York', MN:'America/Chicago', MS:'America/Chicago', MO:'America/Chicago', MT:'America/Denver', NE:'America/Chicago', NV:'America/Los_Angeles', NH:'America/New_York', NJ:'America/New_York', NM:'America/Denver', NY:'America/New_York', NC:'America/New_York', ND:'America/Chicago', OH:'America/New_York', OK:'America/Chicago', OR:'America/Los_Angeles', PA:'America/New_York', RI:'America/New_York', SC:'America/New_York', SD:'America/Chicago', TN:'America/Chicago', TX:'America/Chicago', UT:'America/Denver', VT:'America/New_York', VA:'America/New_York', WA:'America/Los_Angeles', WV:'America/New_York', WI:'America/Chicago', WY:'America/Denver' };
  const SPLIT = ['FL', 'ID', 'IN', 'KS', 'KY', 'MI', 'NE', 'ND', 'OR', 'SD', 'TN', 'TX'];
  // The moment when the clock in a zone shows this date and hour
  function zoned(date, hour, minute, zone){
    const [y, m, d] = date.split('-').map(Number), guess = Date.UTC(y, m - 1, d, hour, minute);
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' }).formatToParts(new Date(guess)).map(p => [p.type, p.value]));
    return new Date(guess - (Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute) - guess));
  }
  const mineTime = d => d.toLocaleDateString('en-US', { weekday:'short' }) + ' ' + d.toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' });
  const whole = v => '$' + Math.round(v).toLocaleString('en-US');
  function subjects(p){
    const place = p.place || p.title || 'your area', price = n(p.price) ? whole(n(p.price)) : '', arv = n(p.arv);
    const size = n(p.beds) ? p.beds + ' bed' + (n(p.baths) ? ' ' + p.baths + ' bath' : '') : n(p.acres) ? p.acres + ' acres' : p.ptype || 'property';
    return [ (price ? price + ': ' : '') + size + ' in ' + place, arv && n(p.price) && arv > n(p.price) ? place + ' ' + size + ', ' + whole(arv - n(p.price)) + ' under estimated value' : 'New off market ' + size + ' in ' + place + ', want first look?' ];
  }
  make('blasttools', 'Send subject A to half of your buyers and B to the other half, then keep the one that gets opened more.', async (box, ok) => {
    const [b, p] = await Promise.all([buyers(), safe(db().from('deal_pages').select('id,title,place,price,arv,beds,baths,acres,ptype').order('updated_at', { ascending:false }).limit(200))]);
    if (!ok()) return;
    if (b.error || p.error) { box.innerHTML = loadErr(); return; }
    const pages = p.data || [], states = [...new Set([].concat(...b.rows.filter(x => x.active !== false).map(x => st(x.states))))].filter(s => ZONES[s]).sort();
    const tomorrow = isoDay(new Date(Date.now() + 86400000));
    box.innerHTML = '<section class="p-card"><h3>' + esc('Subject lines') + '</h3>' + (pages.length ? '<div class="px-form">' + f('Deal page', '<select data-c9page>' + pages.map(x => opt(x.id, x.title || x.place || 'Deal page', false)).join('') + '</select>') + '</div><div data-c9subj></div>' : empty('Make a deal page in the Deal CRM first.')) + '<p class="p-hint" role="status" data-c9say></p></section>' +
      '<section class="p-card"><h3>' + esc('Send times') + '</h3><div class="px-form">' + f('Day to send', '<input type="date" data-c9date value="' + tomorrow + '">') + '</div><div data-c9times></div></section>';
    const say = box.querySelector('[data-c9say]');
    let lines = [];
    const drawSubj = () => { const el = box.querySelector('[data-c9page]'); if (!el) return; lines = subjects(pages.find(x => String(x.id) === el.value));
      box.querySelector('[data-c9subj]').innerHTML = lines.map((s, i) => '<div class="p-row"><span><b>' + 'AB'[i] + '</b> <span data-no-ar dir="ltr">' + esc(s) + '</span><br><small><span dir="ltr">' + s.length + '</span> <span>' + esc('characters') + '</span></small></span><span>' + btn('data-c9copy="' + i + '"', 'Copy', true) + '</span></div>').join(''); };
    const drawTimes = () => { const date = box.querySelector('[data-c9date]').value, out = box.querySelector('[data-c9times]');
      if (!date || !states.length) { out.innerHTML = empty('Add buyers with a state to see their send times.'); return; }
      out.innerHTML = table(['Buyer state', 'Morning, 9:30 AM there', 'Lunch, 12:30 PM there', 'Evening, 6:30 PM there'], states.map(s => tr([ltr(s) + (SPLIT.includes(s) ? ' *' : '')].concat([[9, 30], [12, 30], [18, 30]].map(([h, m]) => ltr(mineTime(zoned(date, h, m, ZONES[s])))))))) +
        hint('Times in the table are your own clock. A star means the state has two time zones; the larger one is used.'); };
    drawSubj(); drawTimes();
    box.addEventListener('change', e => { if (e.target.matches('[data-c9page]')) drawSubj(); });
    box.addEventListener('input', e => { if (e.target.matches('[data-c9date]')) drawTimes(); });
    on(box, 'click', '[data-c9copy]', (e, t) => copy(lines[+t.dataset.c9copy], say));
  });

  // ---------- wording by property type ----------
  const TEMPLATES = [
    ['House', '[Beds] bed, [baths] bath house in [area], about [sqft] sq ft, built [year].\n\nCondition: [roof, HVAC, plumbing, electrical, kitchen, baths].\nEstimated repairs: [amount]. Estimated value after repairs: [amount], based on [number] nearby sales.\nOccupancy: [vacant or occupied].\n\nAsking [price]. Cash or hard money. Close by [date]. Earnest money [amount], non refundable after [terms].\n\nDo your own checks. We hold a contract on this property and may assign it.'],
    ['Land', '[Acres] acres in [county], [state]. Parcel [number].\n\nRoad access: [paved, gravel, easement or none]. Utilities: [power, water, sewer or septic, none].\nZoning: [zoning]. Flood zone: [zone]. Wetlands: [yes, no or unchecked].\nTaxes: [amount] a year, [paid or owed].\n\nAsking [price]. Comparable land sold for [range]. Close by [date].\n\nDo your own checks. We hold a contract on this property and may assign it.'],
    ['Mobile home', '[Year] [single or double] wide, [beds] bed, [baths] bath, in [area].\n\nHome and land, or home only: [which]. Title: [status]. Foundation and tie downs: [condition].\nWater and septic: [details]. Park rules and lot rent, if in a park: [details].\n\nAsking [price]. Estimated repairs [amount]. Close by [date].\n\nDo your own checks. We hold a contract on this property and may assign it.'],
    ['Small multifamily', '[Units] units in [area]. Unit mix: [mix].\n\nCurrent rent: [amount] a month. Market rent: [amount] a month. Occupied: [number] of [units].\nMetered separately: [which]. Big items: [roof, sewer line, HVAC].\nYearly taxes [amount], insurance [amount].\n\nAsking [price]. Close by [date]. Showings only with notice to tenants.\n\nDo your own checks. We hold a contract on this property and may assign it.']
  ];
  make('dealtemplates', 'Copy one into your deal page and fill in the parts in brackets. Never guess a fact.', async box => {
    box.innerHTML = TEMPLATES.map(([name, text], i) => '<section class="p-card"><h3>' + esc(name) + '</h3><textarea data-c9tpl="' + i + '" rows="11" dir="ltr" lang="en" aria-label="' + esc(name) + '">' + esc(text) + '</textarea><div class="px-tools">' + btn('data-c9copy="' + i + '"', 'Copy', true) + '</div></section>').join('') + '<p class="p-hint" role="status" data-c9say></p>';
    on(box, 'click', '[data-c9copy]', (e, t) => copy(box.querySelector('[data-c9tpl="' + t.dataset.c9copy + '"]').value, box.querySelector('[data-c9say]')));
  });

  // ---------- texting consent ----------
  const FIRST_TEXT = 'Hi, this is Amr. You asked for deal alerts by text. I will only send properties that fit what you buy. Reply STOP to opt out';
  make('smsoptin', 'Only people who ticked yes to texts. Keep this as your record.', async (box, ok) => {
    const L = window.L4Tools;
    const [s, intake, key] = await Promise.all([safe(db().rpc('portal_buyer_signups')), safe(db().from('dispo_items').select('data,on_date').eq('kind', 'buyer_intake').limit(2000)), L && L.crmKey ? L.crmKey() : null]);
    if (!ok()) return;
    if (s.error || intake.error) { box.innerHTML = loadErr(); return; }
    const all = (s.data || []).map(x => ({ name:x.name, phone:x.phone, ok:!!x.texts_ok, at:x.created_at, from:'Sign-up form' }));
    let hidden = 0;
    for (const x of (intake.data || [])) { const o = key ? await L.dec(x.data.enc, key) : null; if (!o) { hidden++; continue; } all.push({ name:o.name, phone:o.phone, ok:!!x.data.texts_ok, at:x.on_date, from:'Intake call' }); }
    if (!ok()) return;
    // The newest answer for a phone number wins, so a later no removes them
    all.sort((a, c) => new Date(c.at) - new Date(a.at));
    const seen = new Set(), list = all.filter(x => { const k = digits(x.phone); if (!k || seen.has(k)) return false; seen.add(k); return x.ok; });
    const stamp = x => String(x.at).length > 10 ? when(x.at) : day(x.at);
    box.innerHTML = tiles([tile(String(list.length), 'Agreed to texts')]) +
      (hidden ? hint('Open the Deal CRM on this device to include consent from intake calls.') : '') +
      card('Consent record', '', list.length ? table(['Name', 'Phone', 'Agreed on', 'How'], list.map(x => tr(['<span dir="auto">' + esc(x.name) + '</span>', ltr(x.phone), ltr(stamp(x)), esc(x.from)]))) + '<div class="px-tools">' + btn('data-c9csv', 'Download the file') + '</div>' : empty('Nobody has agreed to texts yet.')) +
      '<section class="p-card"><h3>' + esc('First message') + '</h3><p data-no-ar dir="ltr" lang="en">' + esc(FIRST_TEXT) + '</p><div class="px-tools">' + btn('data-c9first', 'Copy', true) + '</div><p class="p-hint" role="status" data-c9say></p></section>' +
      hint('The portal does not send texts. Send only after you approve the message, and drop anyone who replies STOP.');
    on(box, 'click', '[data-c9first]', () => copy(FIRST_TEXT, box.querySelector('[data-c9say]')));
    on(box, 'click', '[data-c9csv]', () => download('text-consent-' + isoDay(new Date()) + '.csv', 'text/csv', csv([['Name', 'Phone', 'Agreed on', 'How']].concat(list.map(x => [x.name, x.phone, x.at, x.from])))));
  });

  // ---------- signing reminders ----------
  // Same rules as the database job that sends them: every N days, 3 at most, only while the link works
  make('esignremind', 'Reminders are emailed automatically. This shows what is coming for documents still out.', async (box, ok) => {
    const e = await safe(db().from('esign_envelopes').select('id,title,deal_label,ordered,remind_days,expires_at').eq('status', 'out').order('sent_at', { ascending:false }).limit(200));
    if (!ok()) return;
    if (e.error) { box.innerHTML = loadErr(); return; }
    const envs = e.data || [];
    if (!envs.length) { box.innerHTML = empty('No documents are waiting for a signature.') + '<div class="px-tools"><a class="p-btn" href="#esign">' + esc('E-sign') + '</a></div>'; return; }
    const s = await safe(db().from('esign_signers').select('envelope_id,sort,name,email,status,emailed_at,reminded_at,remind_count').in('envelope_id', envs.map(x => x.id)).order('sort'));
    if (!ok()) return;
    if (s.error) { box.innerHTML = loadErr(); return; }
    const plan = (env, x, all) => {
      if (x.status === 'signed') return ['Signed', []];
      if (x.status === 'declined') return ['Declined', []];
      if (!env.remind_days) return ['Reminders are off', []];
      if (!x.email) return ['No email: remind them yourself', []];
      if (env.ordered && all.some(y => y.sort < x.sort && y.status !== 'signed')) return ['Waits for the signer before', []];
      if (!x.emailed_at) return ['Link not emailed yet', []];
      if (x.remind_count >= 3) return ['All 3 reminders sent', []];
      const end = new Date(env.expires_at).getTime(), step = env.remind_days * 86400000, out = [];
      let t = Math.max(new Date(x.emailed_at).getTime(), new Date(x.reminded_at || x.emailed_at).getTime()) + step + 3600000;
      for (let k = x.remind_count; k < 3; k++) { const at = Math.max(t, Date.now()); if (at >= end) break; out.push(new Date(at)); t = at + step + 3600000; }
      return out.length ? ['Scheduled', out] : ['Link expires first', []];
    };
    box.innerHTML = envs.map(env => { const all = (s.data || []).filter(x => x.envelope_id === env.id);
      return '<section class="p-card"><h3 dir="auto">' + esc(env.title) + '</h3><p class="p-hint"><span>' + esc('Links work until') + '</span> ' + ltr(day(env.expires_at)) + '</p>' +
        table(['Signer', 'State', 'Sent so far', 'Next reminders'], all.map(x => { const [state, next] = plan(env, x, all); return tr(['<span dir="auto">' + esc(x.name) + '</span>', esc(state), ltr(String(x.remind_count || 0)), next.length ? next.map(d => ltr(when(d))).join('<br>') : '-']); })) +
        '<div class="px-tools"><a class="p-btn is-ghost" href="#esign/' + esc(env.id) + '">' + esc('Open') + '</a></div></section>'; }).join('') + hint('Times are about when the reminder goes out. It can be a little later.');
  });

  // ---------- audit trail ----------
  // The file is a record in English, with exact UTC times next to local ones
  function trailFile(env, signers, events){
    const row = (cells, tag) => '<tr>' + cells.map(c => '<' + (tag || 'td') + '>' + esc(c == null ? '' : c) + '</' + (tag || 'td') + '>').join('') + '</tr>';
    const at = d => d ? when(d) + ' (' + new Date(d).toISOString() + ')' : '';
    return '<!DOCTYPE html><meta charset="utf-8"><title>Audit trail</title><style>body{font-family:Arial,sans-serif;margin:24px}table{border-collapse:collapse;width:100%;margin-bottom:20px}td,th{border:1px solid #999;padding:4px 8px;text-align:left;font-size:13px;word-break:break-word}</style>' +
      '<h1>Audit trail</h1><table>' + [['Document', env.title], ['File', env.doc_name], ['Deal', env.deal_label], ['Status', env.status], ['Document fingerprint (SHA-256)', env.doc_sha256], ['Signed copy fingerprint (SHA-256)', env.signed_sha256], ['Created', at(env.created_at)], ['Sent', at(env.sent_at)], ['Completed', at(env.completed_at)]].map(r => row(r)).join('') + '</table>' +
      '<h2>Signers</h2><table>' + row(['Name', 'Email', 'Role', 'Status', 'Opened', 'Agreed to sign online', 'Signed', 'IP address'], 'th') + signers.map(x => row([x.name, x.email, x.role, x.status, at(x.viewed_at), at(x.consent_at), at(x.signed_at), x.ip])).join('') + '</table>' +
      '<h2>Events</h2><table>' + row(['Time', 'Event', 'By', 'IP address'], 'th') + events.map(x => row([at(x.at), x.kind, x.who, x.ip])).join('') + '</table>';
  }
  window.L4Trail = trailFile;
  make('esigntrail', 'One file per document with every signer and event. The signed PDF also carries its own certificate.', async (box, ok) => {
    const e = await safe(db().from('esign_envelopes').select('id,title,deal_label,status,doc_name,doc_sha256,signed_sha256,created_at,sent_at,completed_at').order('created_at', { ascending:false }).limit(300));
    if (!ok()) return;
    if (e.error) { box.innerHTML = loadErr(); return; }
    const envs = e.data || [];
    box.innerHTML = (envs.length ? '<section class="p-card">' + envs.map((x, i) => '<div class="p-row"><span><b dir="auto">' + esc(x.title) + '</b><br><small>' + ltr(day(x.sent_at || x.created_at)) + (x.deal_label ? ' · <span dir="auto">' + esc(x.deal_label) + '</span>' : '') + '</small></span><span>' + btn('data-c9trail="' + i + '"', 'Download audit trail', true) + '</span></div>').join('') + '</section>' : empty('No documents yet.') + '<div class="px-tools"><a class="p-btn" href="#esign">' + esc('E-sign') + '</a></div>') +
      '<p class="p-hint" role="status" data-c9say></p>';
    on(box, 'click', '[data-c9trail]', async (ev, t) => {
      const env = envs[+t.dataset.c9trail], say = box.querySelector('[data-c9say]');
      t.disabled = true;
      const [s, h] = await Promise.all([safe(db().from('esign_signers').select('name,email,role,status,viewed_at,consent_at,signed_at,ip').eq('envelope_id', env.id).order('sort')),
        safe(db().from('esign_events').select('at,kind,who,ip').eq('envelope_id', env.id).order('at'))]);
      t.disabled = false;
      if (s.error || h.error) { say.textContent = 'Could not load your saved records. Try again.'; return; }
      say.textContent = '';
      download('audit-' + String(env.title).replace(/[^\w]+/g, '-').slice(0, 60) + '.html', 'text/html', trailFile(env, s.data || [], h.data || []));
    });
  });
})();
