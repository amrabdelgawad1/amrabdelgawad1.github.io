// Lane 8, batch 2: Deal desk (#dealdesk), Amr only. Idea bank 57, 58, 61 to 65, 68, 69, 71, 74, 75.
//   Profit and fees (65, 69), earnest money (68), showings (74), before the offer (61, 62, 63), rehab and rent
//   (57, 58), comp notes (64), buyer scores (71) and post-close reviews (75).
// Deals come from the Deal CRM's plain columns only (kind, county, state, stage, dates, numbers); nothing encrypted is read
// and no deal is changed here. Fees come from deal_fees. What you add is kept in desk_records (owner only).
// The land and house calculators are not touched: the access and utilities checklist sits beside them.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, fmtTime, usd, num, card, empty, failed, pill, f, opt, table, tr, STATE_TZ, STATES, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;

  const TABS = [['profit', 'Profit and fees'], ['emd', 'Earnest money'], ['showings', 'Showings'], ['offer', 'Before the offer'], ['rehab', 'Rehab and rent'], ['comps', 'Comp notes'], ['buyers', 'Buyer scores'], ['reviews', 'Reviews']];
  const COSTS = ['Marketing', 'Closing costs', 'Holding costs', 'Repairs', 'Skip tracing', 'Travel', 'Other'];
  const EMD = { due:['To deposit', 'no'], held:['Held', 'plain'], back:['Returned to me', 'ok'], applied:['Applied at closing', 'ok'], lost:['Lost', 'no'] };
  const SHOW = { planned:['Planned', 'plain'], confirmed:['Confirmed', 'ok'], done:['Done', 'ok'], noshow:['Did not show', 'no'], off:['Cancelled', ''] };

  const ACCESS = [['road', 'The parcel touches a public road or has a recorded easement', 3], ['drive', 'A car can reach it in any season', 2], ['power', 'Power is at the lot line', 2], ['water', 'Water: city line, or wells work nearby', 2], ['septic', 'Septic: sewer, or the soil passes a perc test', 3], ['zoning', 'Zoning allows what a buyer would build', 3], ['flood', 'Not in a flood zone or wetland', 2], ['slope', 'The ground is buildable, not too steep', 1], ['hoa', 'No HOA or deed rule that blocks the use', 1], ['internet', 'Phone signal or internet at the site', 1]];
  const RISK = [['title', 'Seller is on title, or every heir has signed on', 3], ['liens', 'Liens, back taxes and payoffs are known', 3], ['comps', 'At least 3 recent sold comps back the value', 3], ['repairs', 'Repairs were estimated from photos or a visit', 2], ['occupied', 'Who lives there and any lease is known', 2], ['exit', 'At least one buyer or exit fits this price', 3], ['law', 'State wholesale and license rules checked', 3], ['exitclause', 'The contract has an inspection way out', 3], ['margin', 'Profit still works if value is 10% lower', 2], ['seller', 'The seller understands the price and the timing', 2]];
  // question, then for each answer the points it gives to [wholesale, flip, rent, land]
  const EXIT = [
    ['type', 'What is it?', [['house', 'A house', [1, 1, 1, 0]], ['land', 'Vacant land', [1, 0, 0, 3]]]],
    ['cond', 'Condition', [['light', 'Ready or light work', [1, 1, 3, 0]], ['medium', 'Needs a normal rehab', [2, 3, 1, 0]], ['heavy', 'Heavy damage', [3, 1, -2, 0]]]],
    ['cash', 'Your money to put in', [['none', 'None', [3, -3, -3, 1]], ['some', 'Some', [1, 0, 1, 1]], ['full', 'Enough for the whole job', [0, 2, 2, 1]]]],
    ['equity', 'Price against market value', [['deep', 'Under 65%', [2, 3, 1, 2]], ['fair', '65% to 80%', [1, 0, 2, 0]], ['thin', 'Over 80%', [-2, -3, -1, -1]]]],
    ['demand', 'How fast do similar ones sell?', [['fast', 'Under 2 months', [2, 2, 0, 2]], ['slow', 'Slow', [-1, -2, 1, -1]]]],
    ['rents', 'Rent against price', [['strong', 'Rent is 1% of price a month or more', [0, 0, 3, 0]], ['weak', 'Lower than that', [0, 0, -2, 0]], ['na', 'Does not apply', [0, 0, -3, 0]]]]];
  const EXITS = ['Wholesale', 'Flip', 'Rent', 'Land'];
  // label, how quantity is counted, then ballpark price per unit for light, medium, heavy (0 leaves the line out)
  const REHAB = [['Interior paint', 'sqft', 2, 2.5, 3], ['Flooring', 'sqft', 0, 4, 6], ['Kitchen', 'one', 1500, 9000, 18000], ['Bathrooms', 'bath', 800, 5000, 9000], ['Roof', 'sqft', 0, 0, 6], ['HVAC', 'one', 0, 2500, 7500], ['Water heater', 'one', 0, 1400, 1600], ['Electrical', 'sqft', 0, 1, 5], ['Plumbing', 'sqft', 0, 1, 5], ['Windows', 'sqft', 0, 0, 5], ['Exterior and yard', 'one', 1000, 3000, 7000], ['Trash out and cleaning', 'one', 500, 1500, 4000]];
  const BR = ['Studio', '1 bedroom', '2 bedrooms', '3 bedrooms', '4 bedrooms'];

  const S = { tab:'profit', deals:[], fees:[], rows:[], rehab:null, q:'', exit:{}, sends:null };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const money = n => usd(n || 0);
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
  const dealName = d => [d.kind === 'house' ? 'House' : 'Land', d.acreage ? d.acreage + ' ac' : '', d.county, d.state, '#' + String(d.id).slice(-4)].filter(Boolean).join(' · ');
  const nameOf = r => { const d = S.deals.find(x => x.id === r.deal_id); return d ? dealName(d) : (r.label || 'Property'); };
  const of = kind => S.rows.filter(r => r.kind === kind);
  const inp = (name, extra, v) => '<input name="' + name + '" ' + (extra || 'type="text"') + ' value="' + esc(v == null ? '' : v) + '">';
  const sel = (name, list, v) => '<select name="' + name + '">' + list.map(([k, l]) => opt(k, l, String(k) === String(v))).join('') + '</select>';
  const dealPick = (list, extra) => f('Deal', sel('deal_id', [['', extra || 'Not in the Deal CRM']].concat((list || S.deals).map(d => [d.id, dealName(d)])), ''));
  const save = '<button class="p-btn" type="submit">Save</button>';
  const delBtn = r => '<button type="button" class="p-btn is-danger" data-ddel="' + r.id + '">Remove</button>';
  const row = (title, pills, small, acts, col) => '<div class="l8sf-row' + (col ? ' is-col' : '') + '"><div><b>' + esc(title) + '</b> ' + pills + '<small>' + small.filter(Boolean).map(esc).join(' · ') + '</small></div>' + (acts ? '<div class="l8sf-acts">' + acts + '</div>' : '') + '</div>';
  const link = (href, label) => '<a class="p-btn is-ghost" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';

  async function load(){
    const [d, fe, r] = await Promise.all([
      safe(db().from('deals').select('id,kind,county,state,acreage,stage,result,contract_on,closing_on,closed_on,max_offer,paid,sold,profit').order('updated_at', { ascending:false }).limit(1000)),
      safe(db().from('deal_fees').select('deal_id,status,fee,my_pct,amount,expected_on,received_on').limit(2000)),
      safe(db().from('desk_records').select('*').order('created_at', { ascending:false }).limit(2000))]);
    if (d.error || r.error) return d.error || r.error;
    S.deals = d.data || []; S.fees = fe.data || []; S.rows = r.data || [];
    return null;
  }

  V.dealdesk = { title:'Deal desk', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Deals', 'Deal desk', 'Money, dates, checks and notes around each deal. Your deals in the Deal CRM are only read here.');
    const err = await load(); if (!ok()) return;
    if (err) { body.innerHTML = failed(err); return; }
    body.classList.add('l8sf');
    wire(body); draw(body);
  }};

  function draw(body){
    body.innerHTML = '<div class="l8sf-tabs" role="tablist">' + TABS.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (S.tab === k) + '" class="p-btn' + (S.tab === k ? '' : ' is-ghost') + '" data-dtab="' + k + '">' + esc(l) + '</button>').join('') + '</div><p class="p-hint" data-dmsg role="status"></p><div data-sfpane></div>';
    ({ profit, emd, showings, offer, rehab, comps, buyers, reviews })[S.tab](body.querySelector('[data-sfpane]'), body);
  }
  const msg = (body, t) => { const m = body.querySelector('[data-dmsg]'); if (m) { m.textContent = t; if (t) m.scrollIntoView({ block:'nearest' }); } };
  async function redraw(body, note){ await load(); draw(body); if (note) msg(body, note); }

  // ---------- 65 and 69
  function figures(d){
    const fees = S.fees.filter(x => x.deal_id === d.id && x.status !== 'lost');
    const share = x => +(x.amount != null ? x.amount : (+x.fee || 0) * (x.my_pct != null ? x.my_pct : 100) / 100) || 0;
    const got = fees.filter(x => x.status === 'received'), costs = of('cost').filter(r => r.deal_id === d.id);
    const spent = costs.reduce((t, r) => t + (+r.amount || 0), 0);
    const income = got.length ? got.reduce((t, x) => t + share(x), 0) : d.profit != null ? +d.profit : null;
    return { fees, share, costs, spent, income, from:got.length ? 'Fee received' : d.profit != null ? 'Profit in the Deal CRM' : '', net:income == null ? null : income - spent };
  }
  function profit(pane){
    const closed = S.deals.filter(d => d.stage === 'closed').sort((a, b) => String(b.closed_on || '').localeCompare(String(a.closed_on || '')));
    const all = closed.map(figures), total = all.reduce((t, x) => t + (x.net || 0), 0), withFee = S.deals.filter(d => S.fees.some(x => x.deal_id === d.id && x.status !== 'lost'));
    pane.innerHTML =
      card('Profit per closed deal', 'Closed: ' + num(closed.length),
        '<p class="l8sf-big"><b>' + esc(money(total)) + '</b> ' + 'net after the costs you added' + '</p>' +
        (closed.map((d, i) => { const x = all[i]; return row(dealName(d), x.net == null ? pill('No income figure', 'no') : pill(money(x.net), x.net >= 0 ? 'ok' : 'no'),
          [d.closed_on ? 'Closed ' + day(d.closed_on) : '', x.income == null ? '' : x.from + ': ' + money(x.income), x.spent ? 'Your costs: ' + money(x.spent) : ''],
          x.costs.map(c => '<span>' + esc(c.label + ': ' + money(c.amount)) + '</span> ' + delBtn(c)).join(''), true); }).join('') || empty('No closed deals yet.'))) +
      card('Add a cost to a deal', 'Money you spent that the fee does not show',
        S.deals.length ? '<form class="px-form" data-dform="cost">' + f('Deal', sel('deal_id', S.deals.map(d => [d.id, dealName(d)]), '')) + f('What for', sel('label', COSTS.map(c => [c, c]))) + f('Amount (USD)', inp('amount', 'type="number" min="0" step="0.01" required')) + save + '</form>' : empty('No deals in the Deal CRM yet.')) +
      card('Assignment fee summary', 'With a fee: ' + num(withFee.length),
        withFee.map(d => { const x = figures(d); return x.fees.map(e => row(dealName(d), pill(e.status === 'received' ? 'Received' : 'Expected', e.status === 'received' ? 'ok' : 'plain'),
          ['Fee ' + money(e.fee), 'Your share ' + (e.my_pct != null ? e.my_pct + '% = ' : '') + money(x.share(e)), e.received_on ? 'Received ' + day(e.received_on) : e.expected_on ? 'Expected ' + day(e.expected_on) : ''],
          '<button type="button" class="p-btn is-ghost" data-dfee="' + esc(d.id) + '">Copy summary</button>')).join(''); }).join('') || empty('Add a fee on a deal in the Deal CRM and it shows here.'));
  }

  // ---------- 68
  function emd(pane){
    const list = of('emd').slice().sort((a, b) => String(a.on_date || '9999').localeCompare(String(b.on_date || '9999'))), t = today();
    const out = list.filter(r => r.status === 'held').reduce((s, r) => s + (+r.amount || 0), 0);
    pane.innerHTML =
      card('Add a deposit', 'Earnest money you paid or must pay',
        '<form class="px-form" data-dform="emd">' + dealPick() + f('Property', inp('label', 'type="text" maxlength="160"')) + f('Amount (USD)', inp('amount', 'type="number" min="0" step="0.01" required')) + f('Held by', inp('holder', 'type="text" maxlength="120"')) +
        f('Deposit by', inp('due', 'type="date"')) + f('Refundable until', inp('on_date', 'type="date"')) + f('Status', sel('status', Object.keys(EMD).map(k => [k, EMD[k][0]]), 'due')) + save + '</form>') +
      card('Earnest money', money(out) + ' held now',
        list.map(r => { const d = r.data || {}, late = r.status === 'due' && d.due && d.due <= t, soon = r.status === 'held' && r.on_date && r.on_date >= t && (new Date(r.on_date) - new Date(t)) / 864e5 <= 3;
          return row(nameOf(r), pill(...(EMD[r.status] || EMD.due)) + (late ? ' ' + pill('Deposit due', 'no') : '') + (soon ? ' ' + pill('Refund window ends soon', 'no') : ''),
            [money(r.amount), d.holder ? 'Held by ' + d.holder : '', d.due ? 'Deposit by ' + day(d.due) : '', r.on_date ? 'Refundable until ' + day(r.on_date) : ''],
            '<select data-dstat="' + r.id + '" aria-label="Status">' + Object.keys(EMD).map(k => opt(k, EMD[k][0], k === r.status)).join('') + '</select>' + delBtn(r)); }).join('') || empty('No deposits yet.'));
  }

  // ---------- 74
  const showTz = r => STATE_TZ[(r.data || {}).state] || 'America/New_York';
  const showAt = r => zonedToUtc(r.on_date, (r.data || {}).time || '12:00', showTz(r));
  const showText = r => { const at = showAt(r), tz = showTz(r); return 'Hi ' + String((r.data || {}).buyer || '').split(' ')[0] + ', confirming the walk-through of ' + ((r.data || {}).address || 'the property') + ' on ' + at.toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric', timeZone:tz }) + ' at ' + at.toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit', timeZone:tz, timeZoneName:'short' }) + '. Please reply to confirm.'; };
  function showings(pane){
    const t = today(), list = of('showing').slice().sort((a, b) => (a.on_date + ((a.data || {}).time || '')).localeCompare(b.on_date + ((b.data || {}).time || '')));
    const next = list.filter(r => r.on_date >= t && !['off', 'done', 'noshow'].includes(r.status)), past = list.filter(r => !next.includes(r)).reverse();
    const item = r => { const d = r.data || {}, at = showAt(r), tz = showTz(r);
      return row(d.address || nameOf(r), pill(...(SHOW[r.status] || SHOW.planned)),
        [d.buyer, d.phone, fmtDay(at, { weekday:'short', month:'short', day:'numeric', timeZone:tz }) + ' ' + fmtTime(at, tz), 'Cairo: ' + fmtTime(at, 'Africa/Cairo'), d.access],
        '<select data-dstat="' + r.id + '" aria-label="Status">' + Object.keys(SHOW).map(k => opt(k, SHOW[k][0], k === r.status)).join('') + '</select><button type="button" class="p-btn is-ghost" data-dcopyshow="' + r.id + '">Copy message</button><button type="button" class="p-btn is-ghost" data-dics="' + r.id + '">Calendar file</button>' + delBtn(r)); };
    pane.innerHTML =
      card('Schedule a walk-through', 'Times are the property’s local time',
        '<form class="px-form" data-dform="showing">' + dealPick() + f('Property address', inp('address', 'type="text" required maxlength="200"'), 'px-wide') + f('State', sel('state', STATES.map(s => [s, s]), 'MI')) + f('Date', inp('on_date', 'type="date" required')) + f('Time', inp('time', 'type="time" required')) +
        f('Buyer name', inp('buyer', 'type="text" required maxlength="120"')) + f('Buyer phone', inp('phone', 'type="tel" maxlength="30"')) + f('Access notes', inp('access', 'type="text" maxlength="300"'), 'px-wide') + save + '</form>') +
      card('Coming up', num(next.length), next.map(item).join('') || empty('No walk-throughs planned.')) +
      (past.length ? card('Past', num(past.length), past.slice(0, 30).map(item).join('')) : '');
  }
  function ics(r){
    const d = r.data || {}, stamp = x => x.toISOString().replace(/[-:]|\.\d{3}/g, ''), at = showAt(r);
    const clean = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, ' ').replace(/([,;])/g, '\\$1');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//amrabdelgawad.site//Deal desk//EN', 'BEGIN:VEVENT', 'UID:showing-' + r.id + '@amrabdelgawad.site', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(at), 'DTEND:' + stamp(new Date(+at + 36e5)),
      'SUMMARY:' + clean('Walk-through: ' + (d.address || '')), 'LOCATION:' + clean(d.address), 'DESCRIPTION:' + clean([d.buyer, d.phone, d.access].filter(Boolean).join(' · ')), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }

  // ---------- 61, 62, 63
  const score = (items, checks) => { const max = items.reduce((t, x) => t + x[2], 0), got = items.reduce((t, x) => t + (checks[x[0]] ? x[2] : 0), 0); return Math.round(got / max * 100); };
  function checklist(kind, title, sub, items){
    return card(title, sub, '<form class="px-form" data-dform="check" data-list="' + kind + '">' + dealPick() + f('Property', inp('label', 'type="text" maxlength="160"')) +
      '<div class="px-wide">' + items.map(([k, l]) => '<label class="l8sf-check"><input type="checkbox" name="c_' + k + '"> <span>' + esc(l) + '</span></label>').join('') + '</div>' + save + '</form>' +
      of('check').filter(r => (r.data || {}).list === kind).slice(0, 30).map(r => { const d = r.data, miss = items.filter(x => !d.checks[x[0]]);
        return row(nameOf(r), pill(r.status + '%', +r.status >= 80 ? 'ok' : +r.status >= 50 ? 'plain' : 'no'), [day(r.on_date)],
          (miss.length ? '<details><summary>Still open</summary>' + miss.map(x => '<p class="p-hint">' + esc(x[1]) + '</p>').join('') + '</details>' : pill('All clear', 'ok')) + delBtn(r), true); }).join(''));
  }
  function exitResult(){
    if (EXIT.some(q => !S.exit[q[0]])) return '<p class="p-hint">Answer every question to see the ranking.</p>';
    const totals = EXITS.map((n, i) => ({ n, v:EXIT.reduce((t, q) => t + q[2].find(a => a[0] === S.exit[q[0]])[2][i], 0) }))
      .filter(x => S.exit.type === 'land' ? x.n === 'Wholesale' || x.n === 'Land' : x.n !== 'Land').sort((a, b) => b.v - a.v);
    return table(['Exit', 'Points'], totals.map((x, i) => tr([esc(x.n) + (i === 0 && x.v > 0 ? ' ' + pill('Best fit', 'ok') : ''), x.v]))) + (totals[0].v <= 0 ? '<p class="p-hint">No exit looks good at these answers. Lower the price or pass.</p>' : '');
  }
  function offer(pane){
    pane.innerHTML =
      card('Exit strategy picker', 'Wholesale, flip, rent or land',
        '<div class="px-form">' + EXIT.map(([k, q, a]) => f(q, '<select data-dexit="' + k + '">' + opt('', 'Choose', !S.exit[k]) + a.map(x => opt(x[0], x[1], S.exit[k] === x[0])).join('') + '</select>')).join('') + '</div><div data-dexitout>' + exitResult() + '</div>') +
      checklist('risk', 'Risk check before an offer', 'Tick only what you have confirmed', RISK) +
      checklist('access', 'Road access and utilities', 'For land, next to the land calculator', ACCESS);
  }

  // ---------- 57 and 58
  function template(sqft, baths, level){
    const col = { light:2, medium:3, heavy:4 }[level];
    return REHAB.filter(r => r[col] > 0).map(r => ({ label:r[0], qty:r[1] === 'sqft' ? sqft : r[1] === 'bath' ? baths : 1, rate:r[col] }));
  }
  const rehabTotal = lines => lines.reduce((t, l) => t + (+l.qty || 0) * (+l.rate || 0), 0);
  function rehab(pane){
    const b = S.rehab, saved = of('rehab'), areas = of('rent');
    pane.innerHTML =
      card('Rehab budget template', 'By house size and condition',
        '<form class="px-form" data-dform="template">' + f('Square feet', inp('sqft', 'type="number" min="100" max="20000" required', b ? b.sqft : 1200)) + f('Bathrooms', inp('baths', 'type="number" min="1" max="10" required', b ? b.baths : 1)) + f('Condition', sel('level', [['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']], b ? b.level : 'medium')) + '<button class="p-btn" type="submit">Make the budget</button></form>' +
        (b ? b.lines.map((l, i) => '<div class="l8sf-row"><b>' + esc(l.label) + '</b><div class="l8sf-acts"><label>' + 'Quantity' + ' <input type="number" min="0" class="l8sf-num" data-dline="' + i + '" data-k="qty" value="' + l.qty + '"></label><label>' + 'Price each' + ' <input type="number" min="0" step="0.01" class="l8sf-num" data-dline="' + i + '" data-k="rate" value="' + l.rate + '"></label><span data-dtotal="' + i + '">' + esc(money(l.qty * l.rate)) + '</span></div></div>').join('') +
          '<p class="l8sf-big" data-dsum>' + esc(money(rehabTotal(b.lines) * 1.1) + ' with 10% for surprises') + '</p><form class="px-form" data-dform="rehab">' + dealPick() + f('Property', inp('label', 'type="text" maxlength="160"')) + save + '</form>' : '') +
        '<p class="p-hint">Wide national ballpark prices to start from, not a quote. Change any number to match your market.</p>') +
      (saved.length ? card('Saved budgets', num(saved.length), saved.map(r => row(nameOf(r), pill(money(r.amount), 'plain'), [r.data.sqft + ' sqft', day(r.on_date)], '<button type="button" class="p-btn is-ghost" data-dopen="' + r.id + '">Open</button>' + delBtn(r))).join('')) : '') +
      card('Rent estimate', 'From HUD Fair Market Rents',
        '<div class="l8sf-acts">' + link('https://www.huduser.gov/portal/datasets/fmr.html', 'Look up HUD Fair Market Rents') + '</div>' +
        '<form class="px-form" data-dform="rent">' + f('County and state', inp('label', 'type="text" required maxlength="120" list="ddAreas"'), 'px-wide') + '<datalist id="ddAreas">' + areas.map(a => '<option value="' + esc(a.label) + '">').join('') + '</datalist>' +
        BR.map((l, i) => f(l + ' rent (USD)', inp('f' + i, 'type="number" min="0"'))).join('') + f('Bedrooms in this house', sel('br', BR.map((l, i) => [i, l]), 3)) + f('This house against a typical one', sel('adj', [[-10, '10% below'], [-5, '5% below'], [0, 'Typical'], [5, '5% above'], [10, '10% above']], 0)) +
        f('Nearby rents you saw (USD, with commas between)', inp('comps', 'type="text" inputmode="numeric" maxlength="200"'), 'px-wide') + '<button class="p-btn" type="submit">Estimate rent</button></form><div data-drent></div>' +
        '<p class="p-hint">Type the county’s HUD numbers once and they are remembered. HUD figures are typical rents including utilities, so a real listing can differ.</p>');
  }

  // ---------- 64
  function comps(pane){
    const q = S.q.toLowerCase(), list = of('comp').filter(r => !q || [r.label, r.data.county, r.data.state, r.data.note].join(' ').toLowerCase().includes(q));
    const per = r => r.data.size > 0 ? money(r.amount / r.data.size) + (r.data.unit === 'acre' ? ' per acre' : ' per sqft') : '';
    pane.innerHTML =
      card('Save a sold comp', 'With your notes',
        '<form class="px-form" data-dform="comp">' + f('Address or name', inp('label', 'type="text" required maxlength="200"'), 'px-wide') + f('County', inp('county', 'type="text" maxlength="80"')) + f('State', sel('state', [['', 'State']].concat(STATES.map(s => [s, s])), '')) + f('Sold price (USD)', inp('amount', 'type="number" min="0" required')) + f('Sold on', inp('on_date', 'type="date"')) +
        f('Size', inp('size', 'type="number" min="0" step="0.01"')) + f('Unit', sel('unit', [['sqft', 'Square feet'], ['acre', 'Acres']], 'sqft')) + f('Source link', inp('url', 'type="url" maxlength="600"'), 'px-wide') + f('Notes', '<textarea name="note" rows="3" maxlength="1000"></textarea>', 'px-wide') + save + '</form>') +
      card('Saved comps', num(list.length),
        '<div class="px-form">' + f('Search by county, state or words', '<input type="search" data-dq value="' + esc(S.q) + '">', 'px-wide') + '</div><div data-dcomps>' +
        (list.slice(0, 100).map(r => row(r.label, per(r) ? pill(per(r), 'plain') : '', [money(r.amount), r.on_date ? 'Sold ' + day(r.on_date) : '', [r.data.county, r.data.state].filter(Boolean).join(', '), r.data.note],
          (safeUrl(r.data.url) ? link(r.data.url, 'Source') : '') + '<button type="button" class="p-btn is-ghost" data-dcopycomp="' + r.id + '">Copy</button>' + delBtn(r), true)).join('') || empty('No comps saved yet.')) + '</div>');
  }

  // ---------- 71
  async function buyers(pane){
    pane.innerHTML = '<p class="p-loading">Loading…</p>';
    const [b, s, r] = await Promise.all([safe(db().from('buyers').select('id,kinds,states,active').limit(2000)), safe(db().from('deal_sends').select('id,buyer_id,sent_at,opened_at,clicked_at,interested_at,offered_at,last_seen_at').limit(5000)), safe(db().from('deal_replies').select('send_id,name,created_at').limit(5000))]);
    if (!pane.isConnected) return;
    if (b.error || s.error) { pane.innerHTML = failed(b.error || s.error); return; }
    const info = new Map((b.data || []).map(x => [String(x.id), x])), name = {}, m = {};
    const byId = new Map((s.data || []).map(x => [x.id, x]));
    (r.data || []).forEach(x => { const send = byId.get(x.send_id); if (send && send.buyer_id != null && x.name) name[send.buyer_id] = x.name; });
    const get = id => m[id] = m[id] || { id, sent:0, opened:0, interested:0, offered:0, bought:0, score:0, last:'' };
    const seen = (x, t) => { if (t && t > x.last) x.last = t; };
    (s.data || []).forEach(v => {
      if (v.buyer_id == null) return; const x = get(String(v.buyer_id)); x.sent++;
      if (v.opened_at) x.opened++; if (v.interested_at) x.interested++; if (v.offered_at) x.offered++;
      x.score += v.offered_at ? 15 : v.interested_at ? 8 : v.clicked_at ? 3 : v.opened_at ? 1 : 0;
      [v.opened_at, v.clicked_at, v.interested_at, v.offered_at, v.last_seen_at].forEach(t => seen(x, t));
    });
    of('bought').forEach(v => { const x = get(String(v.buyer_id)); x.bought++; x.score += 30; seen(x, v.on_date); });
    const list = Object.values(m).map(x => Object.assign(x, { total:x.last && Date.now() - new Date(x.last) > 90 * 864e5 ? Math.round(x.score / 2) : x.score })).sort((a, b) => b.total - a.total);
    const label = id => name[id] || (of('bought').find(v => String(v.buyer_id) === id) || {}).label || 'Buyer ' + String(id).slice(0, 6);
    pane.innerHTML =
      card('Buyer activity score', 'From deal page replies and closed deals',
        (list.slice(0, 100).map(x => { const i = info.get(x.id) || {}; return row(label(x.id), pill('Score ' + x.total, x.total >= 30 ? 'ok' : 'plain'),
          [(i.states || []).join(', '), (i.kinds || []).join(', '), 'Sent: ' + x.sent, 'Opened: ' + x.opened, 'Interested: ' + x.interested, 'Offers: ' + x.offered, 'Bought: ' + x.bought, x.last ? 'Last active ' + day(x.last) : ''], ''); }).join('') || empty('No sends yet. Scores appear after you send a deal page to buyers from the Deal CRM.')) +
        '<p class="p-hint">Opened counts 1, clicked 3, interested 8, offered 15 and bought 30. No activity for 90 days halves the score.</p>') +
      card('Mark a purchase', 'When a buyer closes with you',
        info.size ? '<form class="px-form" data-dform="bought">' + f('Buyer', sel('buyer_id', [...info.keys()].map(id => [id, label(id) + ((info.get(id).states || []).length ? ' · ' + info.get(id).states.join(', ') : '')]), '')) + f('Your name for this buyer', inp('label', 'type="text" maxlength="80"')) + dealPick(S.deals.filter(d => d.stage === 'closed')) + f('Closed on', inp('on_date', 'type="date" required', today())) + save + '</form>' +
          of('bought').map(v => row(label(String(v.buyer_id)), pill('Bought', 'ok'), [nameOf(v), day(v.on_date)], delBtn(v))).join('') : empty('Add buyers on the Buyers page first.'));
  }

  // ---------- 75
  function reviews(pane){
    const list = of('review');
    pane.innerHTML =
      card('Post-close review', 'What went well and what to change',
        '<form class="px-form" data-dform="review">' + dealPick(S.deals.filter(d => d.stage === 'closed' || d.stage === 'passed')) + f('Property', inp('label', 'type="text" maxlength="160"')) +
        f('What went well', '<textarea name="good" rows="3" maxlength="2000" required></textarea>', 'px-wide') + f('What to change', '<textarea name="change" rows="3" maxlength="2000" required></textarea>', 'px-wide') + f('One rule for next time', inp('rule', 'type="text" maxlength="300"'), 'px-wide') + save + '</form>') +
      (list.some(r => r.data.rule) ? card('Your rules so far', '', list.filter(r => r.data.rule).map(r => '<div class="l8sf-row"><span>' + esc(r.data.rule) + '</span></div>').join('')) : '') +
      card('Reviews', num(list.length), list.map(r => row(nameOf(r), '', [day(r.on_date)], '<p class="p-hint">' + esc('Went well: ' + r.data.good) + '</p><p class="p-hint">' + esc('Change: ' + r.data.change) + '</p>' + delBtn(r), true)).join('') || empty('No reviews yet.'));
  }

  // ---------- events
  async function copy(body, text){ try { await navigator.clipboard.writeText(text); msg(body, 'Copied'); } catch (_) { msg(body, text); } }
  const rec = (kind, d, data) => ({ kind, deal_id:d.deal_id || null, label:d.label || null, on_date:d.on_date || today(), amount:d.amount ? Math.max(0, +d.amount) : null, status:d.status || null, data:data || {} });
  function wire(body){
    body.addEventListener('submit', async ev => {
      const form = ev.target.closest('[data-dform]'); if (!form) return;
      ev.preventDefault();
      const d = {}; new FormData(form).forEach((v, k) => { d[k] = String(v).trim(); });
      const kind = form.dataset.dform;
      if (kind === 'template') {
        const sqft = Math.max(100, Math.round(+d.sqft) || 0), baths = Math.max(1, Math.round(+d.baths) || 1);
        S.rehab = { sqft, baths, level:d.level, lines:template(sqft, baths, d.level) }; return draw(body);
      }
      if (kind === 'rent') {
        const fmr = BR.map((l, i) => +d['f' + i] || 0), old = of('rent').find(r => r.label === d.label);
        const use = fmr.map((v, i) => v || (old ? old.data.fmr[i] : 0)), base = use[+d.br], box = body.querySelector('[data-drent]');
        const seen = (d.comps.match(/\d[\d.]*/g) || []).map(Number).filter(n => n > 50).sort((a, b) => a - b);
        if (!base && !seen.length) return msg(body, 'Type the HUD rent for that size, or rents you saw');
        const hud = base ? base * (1 + +d.adj / 100) : 0, mid = seen.length ? seen[Math.floor(seen.length / 2)] : 0, est = hud && mid ? (hud + mid) / 2 : hud || mid;
        box.innerHTML = '<p class="l8sf-big"><b>' + esc(money(Math.round(est))) + '</b> ' + 'a month' + '</p><p class="p-hint">' + esc('Range ' + money(Math.round(est * 0.92)) + ' to ' + money(Math.round(est * 1.08))) + (hud ? ' · ' + esc('HUD adjusted: ' + money(Math.round(hud))) : '') + (mid ? ' · ' + esc('Middle of what you saw: ' + money(mid)) : '') + '</p>';
        if (fmr.some(Boolean)) {
          const r = old ? await safe(db().from('desk_records').update({ data:{ fmr:use } }).eq('id', old.id)) : await safe(db().from('desk_records').insert(rec('rent', { label:d.label }, { fmr:use })));
          if (r.error) return msg(body, 'Could not save. Try again.');
          await load();
        }
        return;
      }
      let row;
      if (kind === 'cost') row = rec('cost', d);
      else if (kind === 'emd') row = Object.assign(rec('emd', d, { due:d.due, holder:d.holder }), { on_date:d.on_date || null });
      else if (kind === 'showing') row = Object.assign(rec('showing', d, { address:d.address, state:d.state, time:d.time, buyer:d.buyer, phone:d.phone, access:d.access }), { label:d.address, status:'planned' });
      else if (kind === 'check') {
        const list = form.dataset.list, items = list === 'risk' ? RISK : ACCESS, checks = {};
        items.forEach(x => { checks[x[0]] = !!d['c_' + x[0]]; });
        if (!d.deal_id && !d.label) return msg(body, 'Pick a deal or name the property');
        row = Object.assign(rec('check', d, { list, checks }), { status:String(score(items, checks)) });
      }
      else if (kind === 'rehab') { if (!d.deal_id && !d.label) return msg(body, 'Pick a deal or name the property'); row = Object.assign(rec('rehab', d, S.rehab), { amount:Math.round(rehabTotal(S.rehab.lines) * 1.1) }); }
      else if (kind === 'comp') row = rec('comp', d, { county:d.county, state:d.state, size:+d.size || 0, unit:d.unit, url:d.url, note:d.note });
      else if (kind === 'bought') row = Object.assign(rec('bought', d), { buyer_id:d.buyer_id });
      else if (kind === 'review') row = rec('review', d, { good:d.good, change:d.change, rule:d.rule });
      if (!row) return;
      const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
      const r = await safe(db().from('desk_records').insert(row));
      if (r.error) { btn.disabled = false; return msg(body, 'Could not save. Try again.'); }
      await redraw(body, 'Saved');
    });
    body.addEventListener('input', ev => {
      const t = ev.target, d = t.dataset;
      if (d.dline != null && S.rehab) {
        const l = S.rehab.lines[+d.dline]; l[d.k] = Math.max(0, +t.value || 0);
        body.querySelector('[data-dtotal="' + d.dline + '"]').textContent = money(l.qty * l.rate);
        body.querySelector('[data-dsum]').textContent = money(rehabTotal(S.rehab.lines) * 1.1) + ' with 10% for surprises';
      }
      if (d.dq != null) {
        S.q = t.value; const at = t.selectionStart;
        draw(body); const n = body.querySelector('[data-dq]'); n.focus(); try { n.setSelectionRange(at, at); } catch (_) {}
      }
    });
    body.addEventListener('change', async ev => {
      const t = ev.target, d = t.dataset;
      if (d.dexit) { S.exit[d.dexit] = t.value; body.querySelector('[data-dexitout]').innerHTML = exitResult(); return; }
      if (d.dstat) {
        const r = await safe(db().from('desk_records').update({ status:t.value }).eq('id', +d.dstat));
        return r.error ? msg(body, 'Could not save. Try again.') : redraw(body, 'Saved');
      }
    });
    body.addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b || b.type === 'submit') return;
      const d = b.dataset, find = id => S.rows.find(r => String(r.id) === id);
      if (d.dtab) { S.tab = d.dtab; return draw(body); }
      if (d.ddel) { if (!confirm('Remove this entry? This cannot be undone.')) return; const r = await safe(db().from('desk_records').delete().eq('id', +d.ddel)); return redraw(body, r.error ? 'Could not remove. Try again.' : 'Removed'); }
      if (d.dopen) { const r = find(d.dopen); if (r) { S.rehab = JSON.parse(JSON.stringify(r.data)); draw(body); } return; }
      if (d.dfee) {
        const deal = S.deals.find(x => x.id === d.dfee), x = figures(deal);
        return copy(body, ['Assignment fee summary: ' + dealName(deal)].concat(x.fees.map(e => (e.status === 'received' ? 'Received' : 'Expected') + ': fee ' + money(e.fee) + ', my share ' + money(x.share(e)) + (e.received_on || e.expected_on ? ', ' + day(e.received_on || e.expected_on) : ''))).join('\n'));
      }
      if (d.dcopyshow) return copy(body, showText(find(d.dcopyshow)));
      if (d.dcopycomp) { const r = find(d.dcopycomp); return copy(body, [r.label, 'sold ' + money(r.amount), r.on_date ? day(r.on_date) : '', r.data.size ? r.data.size + ' ' + (r.data.unit === 'acre' ? 'acres' : 'sqft') : '', r.data.note, r.data.url].filter(Boolean).join(', ')); }
      if (d.dics) {
        const r = find(d.dics), a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([ics(r)], { type:'text/calendar' })); a.download = 'walk-through-' + r.on_date + '.ics'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    });
  }
})();
