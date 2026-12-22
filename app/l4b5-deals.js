// Lane 4 batch 5 (Dec 22 2026): eight more calculators (shell from l4b1-calc.js) and two owner deal tools (shell from l4b3-markets.js).
//   #assigndc   assignment or double close        #inspremium   quick insurance premium estimate
//   #vacutil    utilities for a vacant home       #draws        contractor draw schedule
//   #taxjump    property tax after a sale         #renoplan     renovation timeline
//   #closedate  closing date from title steps     #repairlib    repair line library by quality
//   #holdcount  holding cost per day on each deal (owner)    #closeprofit  days to close against profit (owner)
// The calculators keep their numbers on this device. #holdcount saves the costs per deal in research_items (owner only).
// Deals are read, never changed.
(function(){
  'use strict';
  const PX = window.PX, L4 = window.L4Calc, L4T = window.L4Tools; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, fmtDay, isoDay, isOwner } = PX;
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const r2 = x => Math.round(x * 100) / 100;
  const money = x => (x < -0.004 ? '-' : '') + usd(Math.abs(x));
  const pct = x => (x == null || !isFinite(x)) ? '-' : (Math.round(x * 10) / 10).toFixed(1) + '%';
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const tile = (v, l, s) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = list => '<div class="px-tiles">' + list.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const lines = (title, rows) => card(title, '', table(['Line', 'Amount'], rows.map(([l, a]) => tr([esc(l), ltr(money(r2(a)))]))));
  // Dates are plain calendar days, handled at noon so no time zone can shift them
  const at = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; };
  const show = d => d ? fmtDay(d, { weekday:'short', month:'short', day:'numeric', year:'numeric' }) : '-';
  const addDays = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
  const weekend = d => d.getDay() === 0 || d.getDay() === 6;
  // k working days after d (weekends skipped, holidays not)
  const addWork = (d, k) => { let x = new Date(d), left = Math.min(Math.max(0, Math.round(k)), 2000); while (left > 0) { x = addDays(x, 1); if (!weekend(x)) left--; } return x; };
  const toWork = d => { let x = d; while (weekend(x)) x = addDays(x, 1); return x; };
  const between = (a, b) => Math.round((b - a) / 86400000);
  const today = () => at(isoDay(new Date()));
  // "name, number, number" per line
  const rowsOf = text => String(text || '').split('\n').map(l => l.split(',').map(x => x.trim())).filter(p => p[0]).slice(0, 80);

  // ======================================================================
  // Calculators
  // ======================================================================
  if (L4 && L4.make) {
    const add = (key, title, listText, o) => { L4.pages.push([key, title, listText]); L4.make(Object.assign({ key }, o)); };

    add('assigndc', 'Assignment or double close', 'What each way of closing leaves you.', {
      sub:'Assign the contract, or buy and resell at the same closing: the costs of each and the difference.',
      defaults:{ contract:100000, sale:118000, afee:300, buy:1.5, sell:1.5, fund:1.5, flat:900, transfer:0 },
      fields:[{ legend:'The deal', fields:[['contract','Your contract price with the seller ($)'],['sale','Price your end buyer pays ($)']] },
        { legend:'Assignment', fields:[['afee','Costs to assign ($)']] },
        { legend:'Double close', fields:[['buy','Closing costs on your purchase (%)'],['sell','Closing costs on your resale (%)'],['fund','One day funding fee (% of contract price)'],['flat','Second set of title and escrow fees ($)'],['transfer','Transfer tax on your purchase ($)']] }],
      note:'An assignment shows your fee to both sides, and some contracts and lenders do not allow it. Rules on wholesaling differ by state. Ask a title company and an attorney.',
      calc(v){
        const c = n(v.contract), s = n(v.sale); if (!c || !s) return empty('Enter both prices.');
        const spread = r2(s - c), a = r2(spread - n(v.afee)), costs = r2(c * (n(v.buy) + n(v.fund)) / 100 + s * n(v.sell) / 100 + n(v.flat) + n(v.transfer)), d = r2(spread - costs);
        return tiles([tile(money(spread), 'Spread', 'buyer price minus contract price'), tile(money(a), 'Assignment: you keep', ''), tile(money(d), 'Double close: you keep', ''),
            tile(money(r2(a - d)), 'Assignment keeps this much more', '')]) +
          lines('Double close costs', [['Closing costs on your purchase', c * n(v.buy) / 100], ['One day funding fee', c * n(v.fund) / 100], ['Closing costs on your resale', s * n(v.sell) / 100], ['Second set of title and escrow fees', n(v.flat)], ['Transfer tax on your purchase', n(v.transfer)], ['Total', costs]]) +
          (spread <= 0 ? hint('The buyer price is not above your contract price.') : '') +
          (spread > 0 && d < 0 ? hint('A double close would cost more than the spread.') : '');
      } });

    add('vacutil', 'Vacant home utility costs', 'What an empty house costs to keep on.', {
      sub:'Monthly bills while a house sits empty, and the total until you sell.',
      defaults:{ electric:65, water:45, gas:35, sewer:30, trash:20, lawn:80, security:30, alarm:0, months:4, winter:400 },
      fields:[{ legend:'A month', fields:[['electric','Electricity ($)'],['water','Water ($)'],['gas','Gas ($)'],['sewer','Sewer ($)'],['trash','Trash ($)'],['lawn','Lawn or snow ($)'],['security','Board up and checks ($)'],['alarm','Alarm or camera ($)']] },
        { legend:'How long', fields:[['months','Months empty'],['winter','One time winterizing ($)']] }],
      note:'Starting figures are placeholders. Ask each utility for its minimum bill. Many insurers require heat and water checks in an empty home.',
      calc(v){
        const rows = [['Electricity', 'electric'], ['Water', 'water'], ['Gas', 'gas'], ['Sewer', 'sewer'], ['Trash', 'trash'], ['Lawn or snow', 'lawn'], ['Board up and checks', 'security'], ['Alarm or camera', 'alarm']];
        const month = r2(rows.reduce((a, x) => a + n(v[x[1]]), 0)), total = r2(month * n(v.months) + n(v.winter));
        return tiles([tile(usd(month), 'A month', ''), tile(usd(r2(month * 12 / 365)), 'A day', ''), tile(usd(total), 'Until you sell', 'with winterizing')]) +
          lines('Line by line', rows.map(x => [x[0], n(v[x[1]]) * n(v.months)]).concat([['One time winterizing', n(v.winter)], ['Total', total]]));
      } });

    add('taxjump', 'Property tax after a sale', 'How much the tax bill may rise when the price resets the value.', {
      sub:'Many counties reassess after a sale. See what the new yearly bill could be.',
      defaults:{ bill:1400, assessed:70000, price:150000, ratio:100, exempt:0, cap:0 },
      fields:[['bill','Yearly tax bill now ($)'],['assessed','Assessed value now ($)'],['price','Your purchase price ($)'],['ratio','Assessed value as a share of market value (%)'],['exempt','Exemptions you will get ($ of value)'],['cap','Yearly cap on increases, if the county has one (%, 0 = none)']],
      note:'An estimate. Assessment rules, exemptions, caps and reassessment timing differ by county. Ask the county assessor. A seller’s exemption usually does not pass to you.',
      calc(v){
        const bill = n(v.bill), old = n(v.assessed); if (!bill || !old || !n(v.price)) return empty('Enter the bill, the assessed value and your price.');
        const rate = bill / old, value = Math.max(0, n(v.price) * n(v.ratio) / 100 - n(v.exempt)), full = r2(value * rate);
        const next = n(v.cap) > 0 ? Math.min(full, r2(bill * (1 + n(v.cap) / 100))) : full;
        return tiles([tile(usd(next), 'Estimated new bill a year', ''), tile(money(r2(next - bill)), 'Change a year', ''), tile(money(r2((next - bill) / 12)), 'Change a month', ''), tile(pct(rate * 100), 'Current effective rate', 'bill divided by assessed value')]) +
          (next < full ? hint('The cap holds the first year down. The bill can keep rising in later years.') : '') +
          (old >= n(v.price) ? hint('Your price is not above the assessed value, so the county may not raise it. You may be able to appeal.') : '');
      } });

    add('closedate', 'Closing date estimator', 'A realistic closing date from the title steps.', {
      sub:'Count working days from signing through title search, fixes and signing day.',
      defaults:{ start:isoDay(new Date()), emd:3, inspect:10, search:10, liens:0, probate:0, payoff:5, hoa:0, clear:3, promised:'' },
      fields:[{ legend:'The contract', fields:[['start','Contract signed','date'],['emd','Working days to deposit earnest money'],['inspect','Inspection period (calendar days)'],['promised','Closing date in the contract','date']] },
        { legend:'Title company timing (working days)', fields:[['search','Title search'],['payoff','Loan payoff letter'],['hoa','HOA letter'],['liens','Clearing liens or judgments'],['probate','Probate or heirs'],['clear','Clear to close and scheduling']] }],
      note:'Starting timelines are placeholders. Ask your title company for its real ones. Holidays are not counted. Probate and title defects can take months.',
      calc(v){
        const start = at(v.start); if (!start) return empty('Enter the signing date.');
        const emd = addWork(start, n(v.emd)), insp = addDays(start, Math.min(n(v.inspect), 2000)), search = addWork(start, n(v.search)), payoff = addWork(start, n(v.payoff)), hoa = addWork(start, n(v.hoa));
        const fixes = addWork(search, n(v.liens) + n(v.probate)), ready = new Date(Math.max(fixes, payoff, hoa, toWork(insp))), close = addWork(ready, n(v.clear)), promised = at(v.promised);
        const steps = [['Earnest money deposited', emd], ['Inspection period ends', insp], ['Title search back', search]];
        if (n(v.payoff)) steps.push(['Payoff letter received', payoff]); if (n(v.hoa)) steps.push(['HOA letter received', hoa]);
        if (n(v.liens) + n(v.probate)) steps.push(['Title problems cleared', fixes]);
        steps.push(['Estimated closing', close]); steps.sort((a, b) => a[1] - b[1]);
        return tiles([tile(ltr(show(close)), 'Estimated closing', ''), tile(String(between(start, close)), 'Days from signing', ''),
            tile(promised ? String(between(close, promised)) : '-', 'Spare days before the contract date', '')]) +
          card('Steps', '', table(['Step', 'Date'], steps.map(([l, d]) => tr([esc(l), ltr(show(d))])))) +
          (promised && close > promised ? hint('The estimate is after the contract date. Ask for an extension in writing early.') : '');
      } });

    add('inspremium', 'Insurance premium estimate', 'A quick yearly premium guess before you get a quote.', {
      sub:'A rough premium from rebuild cost, with common surcharges. Keep real quotes in Insurance notes.',
      defaults:{ sqft:1400, psf:130, rate:6, vacant:'no', vload:50, flood:0, wind:0, months:6 },
      fields:[['sqft','Square feet'],['psf','Rebuild cost per square foot ($)'],['rate','Premium per $1,000 of rebuild cost a year ($)'],['vacant','Empty home','select',[['no', 'No'], ['yes', 'Yes']]],['vload','Extra for an empty home (%)'],['flood','Flood policy a year ($)'],['wind','Wind or hurricane policy a year ($)'],['months','Months you hold it']],
      note:'Not a quote. Rates differ widely by state, age of roof, claims and distance to fire protection. Get a written quote before you budget on it.',
      calc(v){
        const rebuild = n(v.sqft) * n(v.psf); if (!rebuild || !n(v.rate)) return empty('Enter the size, the rebuild cost and the rate.');
        const base = rebuild / 1000 * n(v.rate), extra = v.vacant === 'yes' ? base * n(v.vload) / 100 : 0, year = r2(base + extra + n(v.flood) + n(v.wind));
        return tiles([tile(usd(year), 'Estimated premium a year', ''), tile(usd(r2(year / 12)), 'A month', ''), tile(usd(r2(year * n(v.months) / 12)), 'While you hold it', ''), tile(usd(Math.round(rebuild)), 'Rebuild cost used', '')]) +
          lines('A year', [['Base policy', base], ['Empty home extra', extra], ['Flood policy', n(v.flood)], ['Wind or hurricane policy', n(v.wind)], ['Total', year]]) +
          '<p class="p-hint"><a href="#insnotes">' + esc('Open Insurance notes') + '</a></p>';
      } });

    add('draws', 'Contractor draw schedule', 'Pay by finished stage, with money held back.', {
      sub:'Split the job price into stages and see what to pay after each one.',
      defaults:{ total:30000, deposit:10, hold:10, stages:'Demo and trash out, 15\nRoof and exterior, 25\nPlumbing, electrical and HVAC, 25\nKitchen and bath, 25\nPaint, floors and punch list, 10' },
      fields:[['total','Job price ($)'],['deposit','Deposit at signing (% of job)'],['hold','Held back until the end (% of each draw)'],['stages','Stages, one per line: name, share of the rest','area']],
      note:'Pay only for work you have seen, get a lien waiver with each payment, and check your state limit on deposits.',
      calc(v){
        const total = n(v.total), list = rowsOf(v.stages).map(p => ({ name:p.slice(0, -1).join(', '), share:n(p[p.length - 1]) })).filter(s => s.name && s.share > 0);
        if (!total || !list.length) return empty('Enter the job price and at least one stage.');
        const dep = r2(total * Math.min(100, n(v.deposit)) / 100), rest = total - dep, sum = list.reduce((a, s) => a + s.share, 0), hold = Math.min(100, n(v.hold)) / 100;
        let paid = dep, held = 0, done = 0;
        const rows = list.map((s, i) => {
          const part = i === list.length - 1 ? r2(rest - done) : r2(rest * s.share / sum); done += part;
          const keep = r2(part * hold), pay = r2(part - keep); held += keep; paid += pay;
          return tr([esc(s.name), ltr(usd(part)), ltr(usd(keep)), ltr(usd(pay)), ltr(usd(r2(paid)))]);
        });
        return tiles([tile(usd(dep), 'Deposit', ''), tile(usd(r2(held)), 'Held back to the end', ''), tile(usd(total), 'Job price', '')]) +
          card('Draws', '', table(['Stage', 'Stage value', 'Held back', 'Pay now', 'Paid so far'], rows.concat([tr([esc('Final: release what was held back'), '', '', ltr(usd(r2(held))), ltr(usd(total))])]))) +
          (Math.abs(sum - 100) > 0.01 ? hint('The shares do not add up to 100, so they were scaled to fit the job price.') : '');
      } });

    add('renoplan', 'Renovation timeline', 'When each trade starts and ends.', {
      sub:'List the jobs and their working days to get start and finish dates.',
      defaults:{ start:isoDay(new Date()), buffer:15, tasks:'Permits, 5\nDemo and trash out, 3\nRoof, 3, same\nRough plumbing and electrical, 6\nDrywall, 5\nKitchen and bath, 8\nPaint, 4\nFloors, 3\nPunch list and clean, 2' },
      fields:[['start','First working day','date'],['buffer','Cushion for delays (%)'],['tasks','Jobs, one per line: name, working days. Add ", same" to run beside the job above','area']],
      note:'Weekends are skipped and holidays are not. Inspections and material lead times are the usual causes of delay.',
      calc(v){
        const start = at(v.start), list = rowsOf(v.tasks).map(p => { const same = p.length > 2 && /^same$/i.test(p[p.length - 1]); if (same) p = p.slice(0, -1); return { name:p.slice(0, -1).join(', '), days:Math.min(400, Math.max(1, Math.round(n(p[p.length - 1])))), same }; }).filter(t => t.name);
        if (!start || !list.length) return empty('Enter the start date and at least one job.');
        let prevStart = toWork(start), end = null, lastEnd = null;
        const rows = list.map((t, i) => {
          const from = i === 0 ? prevStart : t.same ? prevStart : addWork(end, 1), to = addWork(from, t.days - 1);
          prevStart = from; end = i && t.same && end > to ? end : to; lastEnd = !lastEnd || end > lastEnd ? end : lastEnd;
          return tr([esc(t.name), ltr(String(t.days)), ltr(show(from)), ltr(show(to))]);
        });
        let work = 1, x = toWork(start); while (x < lastEnd && work < 2000) { x = addWork(x, 1); work++; }
        const safeEnd = addWork(lastEnd, Math.ceil(work * n(v.buffer) / 100));
        return tiles([tile(ltr(show(lastEnd)), 'Finish if nothing slips', ''), tile(ltr(show(safeEnd)), 'Finish with the cushion', ''), tile(String(work), 'Working days', '')]) +
          card('Timeline', '', table(['Job', 'Days', 'Starts', 'Ends'], rows));
      } });

    add('repairlib', 'Repair line library', 'Repair prices at three quality levels.', {
      sub:'Keep your own price per line at rental, standard and high end, then type the quantities.',
      defaults:{ level:'2', extra:10, list:'Roof per square, 350, 450, 700, 0\nInterior paint per sq ft, 1.5, 2.25, 3.5, 1400\nFlooring per sq ft, 2.5, 4.5, 9, 1100\nKitchen each, 5000, 11000, 24000, 1\nBathroom each, 3000, 7000, 15000, 2\nWindow each, 300, 500, 900, 0\nHVAC system each, 4500, 6500, 10000, 0\nWater heater each, 900, 1400, 2800, 0\nElectrical panel each, 1500, 2200, 3500, 0\nInterior door each, 180, 280, 500, 0' },
      fields:[['level','Quality level','select',[['1', 'Basic rental'], ['2', 'Standard'], ['3', 'High end']]],['extra','Cushion for surprises (%)'],['list','One line each: name, basic price, standard price, high price, quantity','area']],
      note:'Starting prices are placeholders, not quotes. Replace them with your contractor bids. Your list stays on this device.',
      calc(v){
        const level = +v.level || 2, list = rowsOf(v.list).filter(p => p.length >= 5).map(p => { const k = p.length; return { name:p.slice(0, k - 4).join(', '), prices:[n(p[k - 4]), n(p[k - 3]), n(p[k - 2])], qty:n(p[k - 1]) }; });
        if (!list.length) return empty('Add at least one line with three prices and a quantity.');
        const totals = [0, 1, 2].map(k => r2(list.reduce((a, l) => a + l.prices[k] * l.qty, 0) * (1 + n(v.extra) / 100))), used = list.filter(l => l.qty > 0);
        return tiles([tile(usd(totals[level - 1]), 'Repair total at this level', 'with the cushion'), tile(usd(totals[0]), 'Basic rental', ''), tile(usd(totals[1]), 'Standard', ''), tile(usd(totals[2]), 'High end', '')]) +
          (used.length ? card('Lines used', '', table(['Line', 'Quantity', 'Price', 'Cost'], used.map(l => tr([esc(l.name), ltr(String(l.qty)), ltr(usd(l.prices[level - 1])), ltr(usd(r2(l.prices[level - 1] * l.qty)))])))) : hint('Type a quantity on a line to count it.'));
      } });
  }

  // ======================================================================
  // Owner deal tools
  // ======================================================================
  if (!L4T) return;
  const tool = (key, title, listText, sub, open) => { L4T.pages.push([key, title, listText, 'owner']); L4T.make(key, sub, open); };
  const COSTS = [['taxes', 'Property taxes a year ($)'], ['insurance', 'Insurance a month ($)'], ['utilities', 'Utilities a month ($)'], ['loan', 'Loan interest or payment a month ($)'], ['other', 'Other costs a month ($)']];
  const perDay = d => r2((n(d.taxes) + 12 * (n(d.insurance) + n(d.utilities) + n(d.loan) + n(d.other))) / 365);

  tool('holdcount', 'Holding cost per day', 'What each deal you hold has cost you so far.', 'Set the running costs of a deal once and see the count grow each day.', async (box, ok, reload) => {
    const [dl, saved] = await Promise.all([L4T.deals(), L4T.list('hold_day', 500)]); if (!ok()) return;
    if (dl.error || saved.error) { box.innerHTML = '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>'; return; }
    const label = new Map(dl.rows.map(d => [String(d.id), d.label])), now = today();
    const count = x => { const from = at(x.data.start), to = at(x.data.stop) || now; return from ? Math.max(0, between(from, to)) : 0; };
    const rows = saved.rows.map(x => ({ x, day:perDay(x.data), days:count(x) })), running = rows.filter(r => !at(r.x.data.stop) || at(r.x.data.stop) > now);
    box.innerHTML = tiles([tile(usd(r2(running.reduce((a, r) => a + r.day, 0))), 'All running deals, a day', ''), tile(usd(r2(running.reduce((a, r) => a + r.day * r.days, 0))), 'Spent so far on them', ''), tile(String(running.length), 'Deals counting', '')]) +
      card('Deals', '', rows.length ? table(['Deal', 'Counting from', 'Days', 'A day', 'So far', ''], rows.map(r => tr([esc(label.get(r.x.ukey) || 'Deal no longer in the CRM'), ltr(show(at(r.x.data.start))) + (at(r.x.data.stop) ? '<br><small>' + ltr(show(at(r.x.data.stop))) + '</small>' : ''), ltr(String(r.days)), ltr(usd(r.day)), ltr(usd(r2(r.day * r.days))),
        '<button type="button" class="p-btn is-ghost" data-edit="' + esc(r.x.ukey) + '">' + esc('Change') + '</button> <button type="button" class="p-btn is-ghost" data-del="' + esc(r.x.id) + '">' + esc('Remove') + '</button>']))) : empty('No deal is counting yet.')) +
      (dl.rows.length ? card('Set a deal', '', '<form data-hold novalidate><div class="px-form">' + f('Deal', '<select name="deal">' + [['', 'Pick a deal']].concat(dl.rows.map(d => [d.id, d.label])).map(([v, l]) => opt(v, l)).join('') + '</select>') +
        f('Start counting on', '<input type="date" name="start">') + f('Stop on (blank = still held)', '<input type="date" name="stop">') + COSTS.map(([k, l]) => f(l, '<input type="number" inputmode="decimal" name="' + k + '" min="0" step="any">')).join('') +
        '</div><div class="px-tools"><button type="submit" class="p-btn">' + esc('Save') + '</button><span class="p-hint" role="status" data-msg></span></div></form>') : empty('No deals yet. Add one in the Deal CRM.'));
    const form = box.querySelector('[data-hold]');
    const fill = id => {
      const x = saved.rows.find(r => r.ukey === id), d = dl.rows.find(r => String(r.id) === id);
      form.elements.start.value = x ? x.data.start || '' : d && d.contract_on || isoDay(new Date());
      form.elements.stop.value = x ? x.data.stop || '' : d && d.closed_on || '';
      COSTS.forEach(([k]) => { form.elements[k].value = x && x.data[k] != null ? x.data[k] : ''; });
    };
    if (form) {
      form.elements.deal.addEventListener('change', () => fill(form.elements.deal.value));
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const id = form.elements.deal.value, msg = form.querySelector('[data-msg]'), say = t => { msg.textContent = t; };
        const data = {}; ['start', 'stop'].concat(COSTS.map(c => c[0])).forEach(k => { data[k] = form.elements[k].value; });
        if (!id) return say('Pick a deal.');
        if (!data.start) return say('Pick the date to count from.');
        if (data.stop && data.stop < data.start) return say('The stop date is before the start date.');
        if (!perDay(data)) return say('Enter at least one cost.');
        const b = form.querySelector('[type="submit"]'); b.disabled = true;
        const r = await L4T.save({ kind:'hold_day', ukey:id, name:'hold', on_date:isoDay(new Date()), data });
        b.disabled = false;
        if (!ok()) return;
        if (r.error) return say('Could not save. Try again.');
        reload();
      });
    }
    box.addEventListener('click', async e => {
      const ed = e.target.closest('[data-edit]');
      if (ed && form) { form.elements.deal.value = ed.dataset.edit; fill(ed.dataset.edit); form.scrollIntoView({ block:'start' }); return; }
      const del = e.target.closest('[data-del]'); if (!del) return;
      if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Tap again to remove'; return; }
      del.disabled = true;
      const r = await L4T.drop(del.dataset.del); if (!ok()) return;
      if (r.error) { del.disabled = false; del.textContent = 'Could not remove'; return; }
      reload();
    });
  });

  // A scatter of days against profit. Drawn as SVG with the theme colors
  function scatter(points){
    const W = 600, H = 300, L = 70, R = 12, TOP = 12, B = 40;
    const xs = points.map(p => p.days), ys = points.map(p => p.profit), xMax = Math.max(1, ...xs), yMax = Math.max(0, ...ys), yMin = Math.min(0, ...ys), span = yMax - yMin || 1;
    const X = d => L + d / xMax * (W - L - R), Y = v => TOP + (yMax - v) / span * (H - TOP - B);
    const text = (x, y, anchor, s) => '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" font-size="13" fill="var(--p-muted)">' + esc(s) + '</text>';
    const line = (x1, y1, x2, y2) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--p-line)"/>';
    const ticks = [yMax, 0, yMin].filter((v, i, a) => a.indexOf(v) === i);
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Profit against days to close" dir="ltr" style="width:100%;height:auto;display:block">' +
      ticks.map(v => line(L, Y(v), W - R, Y(v)) + text(L - 8, Y(v) + 4, 'end', money(Math.round(v)))).join('') + line(L, TOP, L, H - B) +
      text(L, H - 18, 'middle', '0') + text(W - R, H - 18, 'end', String(xMax)) + text((L + W - R) / 2, H - 4, 'middle', 'Days from contract to close') +
      points.map(p => '<circle cx="' + X(p.days).toFixed(1) + '" cy="' + Y(p.profit).toFixed(1) + '" r="6" fill="var(--p-accent)" fill-opacity=".75"><title>' + esc(p.label + ': ' + p.days + ' days, ' + money(p.profit)) + '</title></circle>').join('') + '</svg>';
  }

  tool('closeprofit', 'Days to close and profit', 'Do slower deals pay more or less.', 'Every closed deal with a contract date, a closing date and a profit in the Deal CRM.', async (box, ok) => {
    const dl = await L4T.deals(); if (!ok()) return;
    if (dl.error) { box.innerHTML = '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>'; return; }
    const points = dl.rows.map(d => { const a = at(d.contract_on), b = at(d.closed_on); return a && b && b >= a && d.profit != null ? { label:d.label, days:between(a, b), profit:+d.profit, closed:b } : null; }).filter(Boolean);
    if (!points.length) { box.innerHTML = empty('No closed deal has a contract date, a closing date and a profit yet.'); return; }
    const avg = list => list.length ? list.reduce((a, p) => a + p.profit, 0) / list.length : null;
    const groups = [['30 days or less', 0, 30], ['31 to 60 days', 31, 60], ['61 to 90 days', 61, 90], ['More than 90 days', 91, 1e9]].map(([l, a, b]) => [l, points.filter(p => p.days >= a && p.days <= b)]);
    const days = points.reduce((a, p) => a + p.days, 0), total = points.reduce((a, p) => a + p.profit, 0);
    box.innerHTML = tiles([tile(String(points.length), 'Closed deals', ''), tile(String(Math.round(days / points.length)), 'Average days to close', ''), tile(money(Math.round(total / points.length)), 'Average profit', ''), tile(days ? money(Math.round(total / days)) : '-', 'Profit per day under contract', '')]) +
      card('Chart', '', scatter(points)) +
      card('By speed', '', table(['Speed', 'Deals', 'Average profit'], groups.map(([l, list]) => tr([esc(l), ltr(String(list.length)), ltr(avg(list) == null ? '-' : money(Math.round(avg(list))))])))) +
      card('Deals', '', table(['Deal', 'Closed', 'Days', 'Profit'], points.slice().sort((a, b) => b.closed - a.closed).map(p => tr([esc(p.label), ltr(show(p.closed)), ltr(String(p.days)), ltr(money(p.profit))])))) +
      (points.length < 5 ? hint('With only a few deals, do not read much into the pattern.') : '');
  });
})();
