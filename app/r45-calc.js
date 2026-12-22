// Round 45 of the plan (Dec 1 2026): four new calculators beside the Land and House calculators (those stay as they are).
//   #rental    C5 Rental and DSCR: cash flow, cap rate, DSCR and cash-on-cash for a buy-and-hold deal.
//   #holding   C7 Holding cost: interest, taxes, insurance, utilities and lot fees per month held, with a slip table.
//   #equity    C8 Equity and payoff: estimated payoff (balance, missed payments, late fees), equity and what is left after
//              selling costs, plus the months the loan has left at the current payment.
//   #bids      C2 Contractor bid log by ZIP: real contractor quotes by ZIP and trade, with a check for a repair estimate.
// C5, C7 and C8 keep their inputs on this device (localStorage, like Creative finance). C2 is the only new table:
// contractor_bids (owner only, RLS on). Nothing here sends a message or moves money. C1 (number history per deal)
// is not in this file: it needs the encrypted Deal CRM, so it waits for its own build.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, usd, card, empty, f, opt, table, tr, page, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e) { return null; } };
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const r2 = x => Math.round(x * 100) / 100;
  const pct = x => (x == null || !isFinite(x)) ? '–' : (Math.round(x * 10) / 10).toFixed(1) + '%';
  const money = x => (x < 0 ? '-' : '') + usd(Math.abs(x));
  const tile = (v, l, s) => '<div class="px-tile"><b>' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const inp = (name, v, extra) => '<input type="number" inputmode="decimal" name="' + name + '" value="' + esc(v) + '" step="any" min="0"' + (extra || '') + '>';
  // Same amortization as Creative finance (C4); falls back to plain math if that file is not loaded
  const payment = (loan, ratePct, months) => {
    if (window.R28Calc && window.R28Calc.payment) return window.R28Calc.payment(loan, ratePct, months);
    if (loan <= 0 || months <= 0) return 0;
    const i = ratePct / 100 / 12; return r2(i ? loan * i / (1 - Math.pow(1 + i, -months)) : loan / months);
  };

  // One calculator page: a form of number fields, the result drawn again on every change, values kept on this device
  function calcPage(el, ok, o){
    const body = page(el, 'Deals', o.title, o.sub);
    if (!ok()) return;
    let saved = {}; try { saved = JSON.parse(store('r45-' + o.key) || '{}') || {}; } catch(e) {}
    const S = Object.assign({}, o.defaults, saved);
    const keep = () => store('r45-' + o.key, JSON.stringify(S));
    const form = () => '<section class="p-card r45-noprint"><form class="px-form r45-calc" data-r45="' + o.key + '" novalidate>' +
      o.fields.map(([k, l]) => f(l, inp(k, S[k]))).join('') + '</form></section>';
    body.innerHTML = form() + '<section class="p-card r45-out" id="r45Out">' + o.calc(S) + '</section>' +
      '<div class="px-tools r45-noprint"><button type="button" class="p-btn is-ghost" data-r45reset>Start over</button></div>' +
      '<p class="p-hint r45-noprint">' + esc(o.note) + '</p>';
    if (window.L4Hook) window.L4Hook({ key:o.key, body, out:$('r45Out'), values:() => Object.assign({}, S), reload:() => V[o.viewKey].open(el, ok) });
    body.addEventListener('input', e => {
      const fm = e.target.closest('[data-r45]'); if (!fm || !e.target.name) return;
      S[e.target.name] = e.target.value; keep();
      const out = $('r45Out'); if (out) out.innerHTML = o.calc(S);
    });
    body.addEventListener('click', e => {
      if (e.target.closest('[data-r45reset]')) { store('r45-' + o.key, '{}'); V[o.viewKey].open(el, ok); }
    });
  }

  // ======================================================================
  // C5: #rental  Rental and DSCR
  // ======================================================================
  V.rental = { title:'Rental and DSCR calculator', sec:'deals', open(el, ok){
    calcPage(el, ok, {
      key:'rental', viewKey:'rental',
      title:'Rental and DSCR calculator',
      sub:'Cash flow, cap rate, DSCR and cash-on-cash for a rental a buyer would hold. Change any number and everything updates.',
      defaults:{ price:150000, down:30000, rate:7, years:30, rent:1800, vac:8, mgmt:10, taxins:250, maint:150, other:0 },
      fields:[['price','Purchase price ($)'],['down','Down payment ($)'],['rate','Loan rate (% a year)'],['years','Loan term (years)'],
        ['rent','Rent a month ($)'],['vac','Vacancy (% of rent)'],['mgmt','Management (% of collected rent)'],
        ['taxins','Taxes and insurance a month ($)'],['maint','Repairs and reserve a month ($)'],['other','Other costs a month ($)']],
      note:'Rent and costs are estimates. DSCR is net operating income divided by the year’s loan payments; many lenders look for about 1.20 to 1.25, so check with your lender.',
      calc(v){
        const price = n(v.price), down = n(v.down), loan = Math.max(0, price - down), months = Math.round(n(v.years) * 12);
        if (!price || !months) return empty('Enter the purchase price and the loan term.');
        const pay = payment(loan, n(v.rate), months);
        const gross = n(v.rent) * 12, vacLoss = gross * n(v.vac) / 100, eff = gross - vacLoss;
        const mgmt = eff * n(v.mgmt) / 100, fixed = (n(v.taxins) + n(v.maint) + n(v.other)) * 12;
        const opex = mgmt + fixed, noi = eff - opex, ds = pay * 12, cf = noi - ds;
        const dscr = ds ? noi / ds : null, cap = noi / price * 100, coc = down ? cf / down * 100 : null;
        const rows = [['Rent a year', gross], ['Less vacancy', -vacLoss], ['Rent collected', eff], ['Less management', -mgmt], ['Less taxes, insurance, repairs and other', -fixed],
          ['Net operating income', noi], ['Less loan payments', -ds], ['Cash flow a year', cf]];
        return '<div class="px-tiles">' + tile(money(r2(cf / 12)), 'Cash flow a month', 'after every cost and the loan') +
          tile(dscr == null ? '–' : dscr.toFixed(2), 'DSCR', dscr != null && dscr >= 1.2 ? 'covers the loan payments' : 'below 1.20: tight') +
          tile(pct(cap), 'Cap rate', 'net operating income ÷ price') + tile(pct(coc), 'Cash-on-cash', 'a year’s cash flow ÷ down payment') +
          tile(usd(pay), 'Loan payment a month', usd(loan) + ' loan') + tile(usd(noi), 'Net operating income a year', '') + '</div>' +
          card('Yearly breakdown', 'what the property keeps', table(['Line', 'Amount a year'], rows.map(([l, a]) => tr([esc(l), money(r2(a))]))), 'r45Table');
      }
    });
  }};

  // ======================================================================
  // C7: #holding  Holding cost
  // ======================================================================
  V.holding = { title:'Holding cost calculator', sec:'deals', open(el, ok){
    calcPage(el, ok, {
      key:'holding', viewKey:'holding',
      title:'Holding cost calculator',
      sub:'What it costs to keep a property each month, and what a longer hold adds. Use it before you agree to a closing date.',
      defaults:{ bal:120000, rate:9, taxes:300, ins:120, util:150, lot:0, other:0, months:6, slip:3 },
      fields:[['bal','Loan balance ($, 0 if none)'],['rate','Loan rate (% a year)'],['taxes','Property taxes a month ($)'],['ins','Insurance a month ($)'],
        ['util','Utilities a month ($)'],['lot','HOA or lot fees a month ($)'],['other','Other a month ($)'],['months','Months you plan to hold'],['slip','Extra months if the sale slips']],
      note:'Interest is the part of the loan payment that is a cost. Principal you pay down is not counted, because it is still yours. Costs are estimates.',
      calc(v){
        const bal = n(v.bal), months = Math.max(0, Math.round(n(v.months))), slip = Math.max(0, Math.round(n(v.slip)));
        const interest = r2(bal * n(v.rate) / 100 / 12), other = n(v.taxes) + n(v.ins) + n(v.util) + n(v.lot) + n(v.other);
        const monthly = r2(interest + other), total = r2(monthly * months), extra = r2(monthly * slip);
        if (!months) return empty('Enter how many months you plan to hold the property.');
        const steps = [1, 3, 6, 9, 12, 18, 24].filter(m => m !== months).concat(months).sort((a, b) => a - b);
        return '<div class="px-tiles">' + tile(usd(monthly), 'Holding cost a month', 'interest and fixed costs') + tile(usd(total), 'Holding cost to date', months + (months === 1 ? ' month' : ' months')) +
          tile(usd(r2(monthly / 30)), 'Per day', 'a rough daily figure') + tile(usd(extra), 'If the sale slips', slip + (slip === 1 ? ' more month' : ' more months')) + '</div>' +
          card('Cost by time held', 'the same monthly cost, longer', table(['Months held', 'Cost to date', 'Note'], steps.map(m => tr([m, usd(r2(monthly * m)), m === months ? 'your plan' : '']))), 'r45Table');
      }
    });
  }};

  // ======================================================================
  // C8: #equity  Equity and payoff estimator
  // ======================================================================
  V.equity = { title:'Equity and payoff estimator', sec:'deals', open(el, ok){
    calcPage(el, ok, {
      key:'equity', viewKey:'equity',
      title:'Equity and payoff estimator',
      sub:'What it takes to pay off a loan that is behind, and what the seller keeps after the sale. The payoff here is an estimate: get the real payoff letter from the lender.',
      defaults:{ bal:95000, rate:6.5, pmt:700, behind:2, late:50, owed:0, value:160000, sell:8 },
      fields:[['bal','Loan balance ($)'],['rate','Loan rate (% a year)'],['pmt','Monthly loan payment ($)'],['behind','Payments behind'],
        ['late','Late fees so far ($)'],['owed','Other amounts owed: liens, back taxes ($)'],['value','Estimated value now ($)'],['sell','Selling costs (% of value)']],
      note:'The payoff estimate is the balance plus missed payments, late fees and other amounts owed. It leaves out interest that builds up day to day, so a payoff letter is the number to use.',
      calc(v){
        const bal = n(v.bal), pmt = n(v.pmt), i = n(v.rate) / 100 / 12, value = n(v.value);
        if (!bal) return empty('Enter the loan balance.');
        const arrears = r2(n(v.behind) * pmt + n(v.late)), payoff = r2(bal + arrears + n(v.owed));
        const equity = r2(value - payoff), net = r2(value * (1 - n(v.sell) / 100) - payoff);
        let left = '–', note = '';
        if (pmt > 0 && pmt > bal * i) { const k = -Math.log(1 - i * bal / pmt) / Math.log(1 + i); left = Math.ceil(k) + ' months'; note = 'At this payment the loan is paid off in about ' + Math.ceil(k) + ' months.'; }
        else if (pmt > 0) { left = 'Never'; note = 'The payment does not cover the interest, so the balance grows. Raise the payment or the loan will not clear.'; }
        return '<div class="px-tiles">' + tile(usd(payoff), 'Estimated payoff', 'balance + missed payments + fees') + tile(money(equity), 'Equity', 'value minus payoff') +
          tile(money(net), 'Left after selling costs', 'value less selling costs and payoff') + tile(usd(arrears), 'Behind now', n(v.behind) + ' payments and late fees') +
          tile(left, 'Time left on the loan', 'at the current payment') + '</div>' + (note ? '<p class="p-hint">' + esc(note) + '</p>' : '') +
          (value && equity < 0 ? '<p class="p-hint">The estimated value is below the payoff, so there is no equity to keep.</p>' : '');
      }
    });
  }};

  // ======================================================================
  // C2: #bids  Contractor bid log by ZIP
  // ======================================================================
  const TRADES = ['Roofing', 'HVAC', 'Plumbing', 'Electrical', 'Paint', 'Flooring', 'Drywall', 'Foundation', 'Windows and doors', 'Appliances', 'Landscaping', 'Other'];
  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
  const mdy = d => { const x = new Date(String(d) + 'T12:00'); return isNaN(x) ? d : x.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }); };
  V.bids = { title:'Contractor bid log', sec:'deals', async open(el, ok){
    const body = page(el, 'Deals', 'Contractor bid log', 'Real contractor quotes by ZIP and trade. Use them to check a repair estimate before you rely on it. Only you can see this log.');
    if (!ok()) return;
    const S = { zip: store('r45-bids-zip') || '', trade: 'all', est: { zip:'', trade:'Roofing', amount:'' }, rows: [], err: '' };
    async function load(){
      const r = await db().from('contractor_bids').select('*').order('bid_on', { ascending:false }).limit(2000);
      S.rows = r.data || []; S.err = r.error ? 'Could not load the bids: ' + r.error.message : '';
    }
    const zipOk = z => /^[0-9]{5}$/.test(z);
    function stats(list){
      const amts = list.map(x => Number(x.amount));
      return { n: amts.length, lo: amts.length ? Math.min(...amts) : null, hi: amts.length ? Math.max(...amts) : null, med: median(amts) };
    }
    // The estimate check: its own line, so typing in the estimate never redraws the page under the cursor
    function verdictHtml(){
      const est = S.est, estStats = stats(S.rows.filter(x => x.zip === est.zip && x.trade === est.trade)), amt = n(est.amount);
      if (!(zipOk(est.zip) && amt)) return '';
      if (!estStats.n) return '<p class="p-hint">No bids yet for ' + esc(est.trade) + ' in ' + esc(est.zip) + '. Add some to compare.</p>';
      const where = amt < estStats.lo ? 'below every bid in ' + est.zip + ' for ' + est.trade + ' (' + estStats.n + ' bids)'
        : amt > estStats.hi ? 'above every bid in ' + est.zip + ' for ' + est.trade + ' (' + estStats.n + ' bids)'
        : 'inside the range of ' + estStats.n + ' bids in ' + est.zip + ' for ' + est.trade + ', ' + (amt < estStats.med ? 'under' : amt > estStats.med ? 'over' : 'at') + ' the median';
      return '<p class="p-hint">Your estimate of ' + usd(amt) + ' is ' + where + '.</p>';
    }
    function draw(){
      const est = S.est;
      const inZip = S.zip && zipOk(S.zip) ? S.rows.filter(x => x.zip === S.zip) : S.rows;
      const trades = [...new Set(inZip.map(x => x.trade))].sort();
      const shown = (S.trade === 'all' ? inZip : inZip.filter(x => x.trade === S.trade));
      const sum = trades.map(t => ({ t, ...stats(inZip.filter(x => x.trade === t)) }));
      body.innerHTML =
        '<section class="p-card r45-noprint"><form class="px-form" data-r45bid novalidate>' +
          f('Add a bid: ZIP', '<input type="text" name="zip" inputmode="numeric" maxlength="5" placeholder="12345" required>') +
          f('Trade', '<select name="trade">' + TRADES.map(t => opt(t, t)).join('') + '</select>') +
          f('Contractor or company', '<input type="text" name="contractor" maxlength="120">') +
          f('Bid amount ($)', '<input type="number" inputmode="decimal" name="amount" step="any" min="0" required>') +
          f('Date of the bid', '<input type="date" name="bid_on" value="' + isoOf(new Date()) + '">') +
          f('Note (scope, what it covered)', '<input type="text" name="note" maxlength="500">') +
          '<div class="px-tools"><button type="submit" class="p-btn">Save bid</button><span class="p-hint" data-r45bidmsg role="status"></span></div>' +
        '</form></section>' +
        '<section class="p-card r45-noprint"><form class="px-form" data-r45est novalidate>' +
          f('Check an estimate: ZIP', '<input type="text" name="zip" inputmode="numeric" maxlength="5" value="' + esc(est.zip) + '">') +
          f('Trade', '<select name="trade">' + TRADES.map(t => opt(t, t, t === est.trade)).join('') + '</select>') +
          f('Estimate ($)', '<input type="number" inputmode="decimal" name="amount" step="any" min="0" value="' + esc(est.amount) + '">') +
        '</form><div id="r45Verdict">' + verdictHtml() + '</div></section>' +
        '<div class="px-tools r45-noprint"><label class="r17-check">Show ZIP <input type="text" name="zipfilter" inputmode="numeric" maxlength="5" value="' + esc(S.zip) + '" data-r45zip></label>' +
          '<select data-r45trade aria-label="Trade">' + opt('all', 'All trades', S.trade === 'all') + trades.map(t => opt(t, t, S.trade === t)).join('') + '</select></div>' +
        (S.err ? '<p class="p-empty">' + esc(S.err) + '</p>' : '') +
        card('Summary by trade', S.zip && zipOk(S.zip) ? 'ZIP ' + S.zip : 'all ZIPs',
          sum.length ? table(['Trade', 'Bids', 'Lowest', 'Median', 'Highest'], sum.map(x => tr([esc(x.t), x.n, usd(x.lo), usd(x.med), usd(x.hi)]))) : empty('No bids yet. Add the first one above.')) +
        card('Averages by ZIP and trade', S.zip && zipOk(S.zip) ? 'ZIP ' + S.zip : 'all ZIPs', inZip.length ? table(['ZIP', 'Trade', 'Bids', 'Average', 'Median', 'Latest bid'],
          [...new Set(inZip.map(x => x.zip + '|' + x.trade))].sort().map(k => { const [z, t] = k.split('|'), g = inZip.filter(x => x.zip === z && x.trade === t), s = stats(g);
            return tr([esc(z), esc(t), s.n, usd(r2(g.reduce((a, x) => a + Number(x.amount), 0) / s.n)), usd(s.med), mdy(g.map(x => String(x.bid_on)).sort().pop())]); })) : empty('No bids yet. Add the first one above.')) +
        card('Bids', plural(shown.length, 'bid'),
          shown.length ? table(['Date', 'ZIP', 'Trade', 'Contractor', 'Amount', 'Note', ''], shown.slice(0, 400).map(x => tr([mdy(x.bid_on), esc(x.zip), esc(x.trade), esc(x.contractor || '–'), usd(x.amount), esc(x.note || ''),
            '<button type="button" class="p-btn is-ghost" data-r45del="' + esc(x.id) + '">Delete</button>']))) : empty('Nothing to show for these filters.'));
    }
    const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    await load(); draw();

    body.addEventListener('submit', async e => {
      e.preventDefault();
      if (e.target.matches('[data-r45bid]')) {
        const fd = new FormData(e.target), zip = String(fd.get('zip') || '').trim(), amount = n(fd.get('amount'));
        const msg = body.querySelector('[data-r45bidmsg]');
        if (!zipOk(zip)) { msg.textContent = 'Enter a five-digit ZIP.'; return; }
        if (!(amount >= 0) || String(fd.get('amount') || '') === '') { msg.textContent = 'Enter the bid amount.'; return; }
        const row = { zip, trade: String(fd.get('trade') || 'Other'), contractor: String(fd.get('contractor') || '').trim(), amount: r2(amount),
          bid_on: String(fd.get('bid_on') || isoOf(new Date())), note: String(fd.get('note') || '').trim() };
        const r = await db().from('contractor_bids').insert(row);
        if (r.error) { msg.textContent = 'Could not save: ' + r.error.message; return; }
        S.zip = zip; store('r45-bids-zip', zip);
        await load(); draw();
        const m2 = body.querySelector('[data-r45bidmsg]'); if (m2) m2.textContent = 'Saved.';
      }
    });
    body.addEventListener('input', e => {
      if (e.target.matches('[data-r45est] [name="zip"]')) { S.est.zip = e.target.value.trim(); }
      else if (e.target.matches('[data-r45est] [name="amount"]')) { S.est.amount = e.target.value; }
      else return;
      const v = $('r45Verdict'); if (v) v.innerHTML = verdictHtml();
    });
    body.addEventListener('change', e => {
      if (e.target.matches('[data-r45est] [name="trade"]')) { S.est.trade = e.target.value; const v = $('r45Verdict'); if (v) v.innerHTML = verdictHtml(); return; }
      if (e.target.matches('[data-r45zip]')) { S.zip = e.target.value.trim(); store('r45-bids-zip', S.zip); draw(); return; }
      if (e.target.matches('[data-r45trade]')) { S.trade = e.target.value; draw(); }
    });
    body.addEventListener('click', async e => {
      const d = e.target.closest('[data-r45del]'); if (!d) return;
      const r = await db().from('contractor_bids').delete().eq('id', d.dataset.r45del);
      if (r.error) { alert('Could not delete: ' + r.error.message); return; }
      await load(); draw();
    });
  }};
})();
