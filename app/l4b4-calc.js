// Lane 4 batch 4 (Dec 22 2026): ten creative finance and income property calculators, on the same shell as l4b1-calc.js.
//   #novation     novation profit                      #lotrent        mobile home park lot rent
//   #subtocash    subject-to cash flow and balloons    #selfstorage    self-storage quick analysis
//   #wrap         wrap mortgage                        #multifamily    small multifamily quick analysis
//   #leaseoption  lease option                         #caprate        commercial cap rate
//   #noteyield    land note investor yield             #sellercompare  seller financing or cash, for the seller
// Numbers stay on this device (the shell keeps them in localStorage). Nothing is read from or written to the database.
(function(){
  'use strict';
  const PX = window.PX, L4 = window.L4Calc; if (!PX || !L4 || !L4.make) return;
  const { T, esc, usd, card, empty, table, tr, fmtDay } = PX;
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const r2 = x => Math.round(x * 100) / 100;
  const money = x => (x < -0.004 ? '-' : '') + usd(Math.abs(x));
  const pct = x => (x == null || !isFinite(x)) ? '-' : (Math.round(x * 10) / 10).toFixed(1) + '%';
  const num = x => (x == null || !isFinite(x)) ? '-' : (Math.round(x * 100) / 100).toFixed(2);
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const tile = (v, l, s) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = list => '<div class="px-tiles">' + list.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const lines = (title, rows) => card(title, '', table(['Line', 'Amount'], rows.map(([l, a]) => tr([esc(l), ltr(money(r2(a)))]))));
  const payment = (loan, rate, months) => window.R28Calc.payment(loan, rate, months);
  const schedule = (loan, rate, months, stop) => loan > 0 && months > 0 ? window.R28Calc.schedule(loan, rate, months, stop) : [];
  const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0);
  // Balance of a loan after k payments (0 once paid off)
  const balanceAfter = (loan, rate, months, k) => { if (k <= 0) return loan; const s = schedule(loan, rate, months, k); return s.length < k || !s.length ? 0 : s[s.length - 1].bal; };
  const ym = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const thisMonth = () => ym(new Date());
  const addMonths = k => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + k); return ym(d); };
  const monthsUntil = ym => { const m = String(ym || '').match(/^(\d{4})-(\d{2})/); if (!m) return null; const now = thisMonth().split('-'); return (+m[1] - +now[0]) * 12 + (+m[2] - +now[1]); };
  const monthLabel = ym => { const m = String(ym || '').match(/^(\d{4})-(\d{2})/); return m ? fmtDay(new Date(+m[1], +m[2] - 1, 1), { month:'short', year:'numeric' }) : '-'; };

  const add = (key, title, listText, o) => { L4.pages.push([key, title, listText]); L4.make(Object.assign({ key }, o)); };

  // ---------------------------------------------------------------- 1 novation
  add('novation', 'Novation calculator', 'You list the home for the seller and keep what is left above their price.', {
    sub:'The seller keeps the home, you prepare and list it, and at closing you keep what is left above the price you agreed with them.',
    defaults:{ sale:210000, seller:160000, rehab:6000, comm:5.5, closing:2, conc:2, months:4, monthly:150, other:800, wholesale:10000 },
    fields:[['sale','Expected sale price to a retail buyer ($)'],['seller','Price promised to the seller ($)'],['rehab','Light repairs you pay ($)'],['comm','Agent commissions (% of sale)'],
      ['closing','Closing costs on the sale (% of sale)'],['conc','Credits to the buyer (% of sale)'],['months','Months until it closes'],['monthly','Your costs a month while listed ($)'],
      ['other','Other costs: photos, inspection, attorney ($)'],['wholesale','Wholesale fee you could get instead ($)']],
    note:'A novation replaces a contract with a new one and is treated differently by state. Have an attorney review the agreement, tell the seller in writing how you get paid, and check whether your state needs a license.',
    calc(v){
      const sale = n(v.sale); if (!sale) return empty('Enter the expected sale price.');
      const rate = (n(v.comm) + n(v.closing) + n(v.conc)) / 100, hold = n(v.months) * n(v.monthly), fixed = n(v.seller) + n(v.rehab) + hold + n(v.other);
      const profit = r2(sale * (1 - rate) - fixed), spent = n(v.rehab) + hold + n(v.other), even = rate < 1 ? fixed / (1 - rate) : null;
      return tiles([tile(money(profit), 'Your profit', ''), tile(even == null ? '-' : usd(Math.ceil(even)), 'Lowest sale price with no loss', ''),
          tile(usd(spent), 'Cash you put in', ''), tile(money(r2(profit - n(v.wholesale))), 'Compared with wholesaling', 'novation profit minus the wholesale fee')]) +
        lines('Line by line', [['Sale price', sale], ['Agent commissions', -sale * n(v.comm) / 100], ['Closing costs', -sale * n(v.closing) / 100], ['Credits to the buyer', -sale * n(v.conc) / 100],
          ['Price to the seller', -n(v.seller)], ['Repairs', -n(v.rehab)], ['Monthly costs while listed', -hold], ['Other costs', -n(v.other)], ['Your profit', profit]]) +
        card('If the sale price moves', '', table(['Sale price', 'Your profit'], [-10, -5, 0, 5].map(p => { const s = sale * (1 + p / 100); return tr([ltr(usd(s)), ltr(money(r2(s * (1 - rate) - fixed)))]); })));
    } });

  // ---------------------------------------------------------------- 2 subject-to cash flow and balloons
  add('subtocash', 'Subject-to cash flow', 'Monthly cash flow with the dates money comes due.', {
    sub:'Cash flow while the seller’s loan stays in place, and what you need on each balloon date.',
    defaults:{ bal:140000, rate:3.5, left:300, escrow:350, rent:1750, vacancy:7, mgmt:9, repairs:120, cashin:9000, carry:12000, carryDate:addMonths(60), second:0, secondDate:'', payoffDate:'' },
    fields:[{ legend:'The existing loan', fields:[['bal','Loan balance ($)'],['rate','Loan rate (% a year)'],['left','Months left on the loan'],['escrow','Taxes and insurance a month ($)'],['payoffDate','Date you plan to pay the loan off','month']] },
      { legend:'Rent and costs', fields:[['rent','Rent a month ($)'],['vacancy','Vacancy (% of rent)'],['mgmt','Management (% of rent)'],['repairs','Repairs and reserves a month ($)'],['cashin','Cash you put in at closing ($)']] },
      { legend:'Balloon payments', fields:[['carry','First balloon, for example the seller’s equity ($)'],['carryDate','First balloon due','month'],['second','Second balloon ($)'],['secondDate','Second balloon due','month']] }],
    note:'Most loans let the lender call the full balance when the home changes hands (due on sale). Use an attorney and a title company, keep insurance correct, and tell the seller the risk in writing.',
    calc(v){
      const bal = n(v.bal), left = Math.round(n(v.left)); if (!bal || !left) return empty('Enter the loan balance and the months left on it.');
      const rent = n(v.rent), pi = payment(bal, n(v.rate), left), out = r2(pi + n(v.escrow) + rent * (n(v.vacancy) + n(v.mgmt)) / 100 + n(v.repairs)), flow = r2(rent - out);
      const events = [['First balloon', n(v.carry), v.carryDate], ['Second balloon', n(v.second), v.secondDate]].filter(e => e[1] > 0 && monthsUntil(e[2]) != null);
      const pm = monthsUntil(v.payoffDate); if (pm != null) events.push(['Loan payoff', balanceAfter(bal, n(v.rate), left, Math.max(0, pm)), v.payoffDate]);
      events.sort((a, b) => a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
      let paid = 0;
      const rows = events.map(([name, amount, date]) => {
        const m = Math.max(0, monthsUntil(date)), saved = r2(flow * m - n(v.cashin) - paid), short = r2(amount - saved); paid += amount;
        return { name, amount, date, m, saved, short };
      });
      const next = rows.find(r => r.short > 0);
      return tiles([tile(money(flow), 'Cash flow a month', 'rent minus all costs'), tile(usd(pi), 'Loan payment', 'principal and interest'),
          tile(flow > 0 && n(v.cashin) > 0 ? pct(flow * 12 / n(v.cashin) * 100) : '-', 'Cash on cash', 'a year'),
          tile(next ? usd(next.short) : usd(0), 'Short at the next balloon', next ? monthLabel(next.date) : '')]) +
        (rows.length ? card('Money due by date', '', table(['What', 'Due', 'Months away', 'Amount due', 'Saved by then', 'Still needed'],
          rows.map(r => tr([esc(r.name), ltr(monthLabel(r.date)), ltr(String(r.m)), ltr(usd(r.amount)), ltr(money(r.saved)), ltr(usd(Math.max(0, r.short)))])))) : hint('Add a balloon amount and date to see what is due.')) +
        (flow < 0 ? hint('The rent does not cover the costs. You would pay the difference every month.') : '') +
        (next ? hint('Plan now how to pay the balloon: refinance, sale or savings. A refinance is never certain.') : '') +
        hint('Saved by then is cash flow up to that month, minus your cash in and earlier balloons. Rent increases are not counted.');
    } });

  // ---------------------------------------------------------------- 3 wrap
  add('wrap', 'Wrap mortgage calculator', 'You finance your buyer while the first loan stays in place.', {
    sub:'Your buyer pays you, you keep paying the first loan, and the difference is yours.',
    defaults:{ bal:120000, rate:4, left:300, price:185000, down:15000, wrate:8.5, amort:360, balloon:84, cashin:8000, service:35 },
    fields:[{ legend:'The first loan', fields:[['bal','Loan balance ($)'],['rate','Loan rate (% a year)'],['left','Months left on the loan']] },
      { legend:'Your loan to the buyer', fields:[['price','Sale price to your buyer ($)'],['down','Down payment ($)'],['wrate','Interest rate to the buyer (% a year)'],['amort','Months to pay it off'],['balloon','Balloon after (months, blank = none)']] },
      { legend:'Your costs', fields:[['cashin','Cash you put in ($)'],['service','Loan servicing a month ($)']] }],
    note:'A wrap can break the first loan’s due on sale clause and owner financing has federal and state lending rules. Have an attorney draft it and use a loan servicer. Taxes and insurance are not included.',
    calc(v){
      const bal = n(v.bal), left = Math.round(n(v.left)), loan = Math.max(0, n(v.price) - n(v.down)), amort = Math.round(n(v.amort));
      if (!bal || !left || !loan || !amort) return empty('Enter both loans.');
      const under = payment(bal, n(v.rate), left), over = payment(loan, n(v.wrate), amort), spread = r2(over - under - n(v.service));
      const stop = Math.min(Math.round(n(v.balloon)) || amort, amort), a = schedule(loan, n(v.wrate), amort, stop), b = schedule(bal, n(v.rate), left, stop);
      const endA = a.length === stop && stop < amort ? a[a.length - 1].bal : 0, endB = stop >= left ? 0 : (b.length ? b[b.length - 1].bal : bal), diff = r2(endA - endB);
      const total = r2(n(v.down) - n(v.cashin) + sum(a, 'pay') - sum(b, 'pay') - n(v.service) * stop + diff);
      const marks = [12, 36, 60, stop].filter((m, i, all) => m <= stop && all.indexOf(m) === i).sort((x, y) => x - y);
      return tiles([tile(money(spread), 'You keep each month', 'after the first loan and servicing'), tile(usd(over), 'Buyer pays you a month', ''), tile(usd(under), 'You pay the first loan', ''),
          tile(money(diff), endA ? 'Kept from the balloon' : 'Difference at the end', 'buyer balance minus first loan'), tile(money(total), 'Profit over the whole term', 'if every payment is made')]) +
        card('Balances over time', '', table(['Month', 'Buyer owes you', 'You owe', 'Your equity in the note'], marks.map(m => {
          const x = balanceAfter(loan, n(v.wrate), amort, m), y = balanceAfter(bal, n(v.rate), left, m); return tr([ltr(String(m)), ltr(usd(x)), ltr(usd(y)), ltr(money(r2(x - y)))]); }))) +
        (loan < bal ? hint('Your buyer owes less than you do on the first loan. Raise the price or lower the down payment.') : '') +
        (spread < 0 ? hint('The buyer’s payment does not cover the first loan.') : '');
    } });

  // ---------------------------------------------------------------- 4 lease option
  add('leaseoption', 'Lease option calculator', 'Lease with an option to buy, then sublet to a tenant buyer.', {
    sub:'You lease the home with an option to buy it, and give your tenant buyer their own option.',
    defaults:{ buy:170000, rentout:1350, feeout:2000, sell:195000, rentin:1650, feein:6000, credit:150, months:24, costs:100, repairs:2500 },
    fields:[{ legend:'With the owner', fields:[['buy','Your option price ($)'],['rentout','Rent you pay the owner a month ($)'],['feeout','Option fee you pay ($)']] },
      { legend:'With your tenant buyer', fields:[['sell','Their option price ($)'],['rentin','Rent they pay you a month ($)'],['feein','Option fee they pay ($)'],['credit','Rent credit toward their price each month ($)']] },
      { legend:'Time and costs', fields:[['months','Months until the option ends'],['costs','Your other costs a month ($)'],['repairs','Repairs at the start ($)']] }],
    note:'Some states treat lease options as sales or limit subletting. The owner’s written permission and an attorney review matter. Option fees and rent credits must be spelled out.',
    calc(v){
      const m = Math.round(n(v.months)); if (!m || !n(v.buy)) return empty('Enter the option price and the months.');
      const flow = r2(n(v.rentin) - n(v.rentout) - n(v.costs)), upfront = r2(n(v.feeout) + n(v.repairs) - n(v.feein)), credit = n(v.credit) * m;
      const walk = r2(flow * m - upfront), spread = r2(n(v.sell) - credit - n(v.feein) - (n(v.buy) - n(v.feeout)));
      const buys = r2(flow * m + n(v.feein) - n(v.feeout) - n(v.repairs) + spread);
      return tiles([tile(money(flow), 'Cash flow a month', ''), tile(money(r2(-upfront)), 'At the start', 'tenant fee minus your fee and repairs'),
          tile(money(buys), 'Total if they buy', ''), tile(money(walk), 'Total if they do not buy', '')]) +
        lines('If they buy', [['Their option price', n(v.sell)], ['Less rent credits', -credit], ['Less their option fee', -n(v.feein)], ['Your option price', -n(v.buy)], ['Plus your option fee credit', n(v.feeout)], ['Left at that closing', spread]]) +
        (spread < 0 ? hint('Credits and fees leave less than your own option price. Raise their price or lower the credit.') : '') +
        hint('This assumes both option fees come off the price at closing. Closing costs are not included.');
    } });

  // ---------------------------------------------------------------- 5 land note investor yield
  const pv = (pay, k, balloon, y) => { const i = y / 1200; if (!i) return pay * k + balloon; const d = Math.pow(1 + i, -k); return pay * (1 - d) / i + balloon * d; };
  const yieldOf = (price, pay, k, balloon) => {
    if (price <= 0 || k <= 0 || pay * k + balloon < price) return null;
    let lo = 0, hi = 500; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (pv(pay, k, balloon, mid) > price) lo = mid; else hi = mid; }
    return lo;
  };
  add('noteyield', 'Note investor yield', 'What a land note pays the person who buys it.', {
    sub:'The yearly yield if you buy a land note at a price, or the price to pay for the yield you want.',
    defaults:{ pay:420, left:72, balloon:0, price:21000, want:14, value:35000 },
    fields:[['pay','Payment a month you would receive ($)'],['left','Payments left'],['balloon','Balloon with the last payment ($)'],['price','Price for the note ($)'],['want','Yield you want (% a year)'],['value','Value of the land behind the note ($)']],
    note:'Yield assumes every payment arrives on time. Check the payment history, the title, the recorded security and the land itself before buying a note.',
    calc(v){
      const pay = n(v.pay), k = Math.round(n(v.left)), b = n(v.balloon), price = n(v.price); if (!pay || !k) return empty('Enter the payment and the payments left.');
      const y = yieldOf(price, pay, k, b), fair = pv(pay, k, b, n(v.want)), itv = n(v.value) ? price / n(v.value) * 100 : null;
      const early = [12, 24, 36].filter(m => m < k);
      return tiles([tile(y == null ? '-' : pct(y), 'Your yearly yield', 'at this price'), tile(usd(Math.round(fair)), 'Price for the yield you want', ''),
          tile(usd(pay * k + b), 'Total you would collect', ''), tile(pct(itv), 'Price compared with land value', 'lower is safer')]) +
        (early.length && price ? card('If payments stop early', '', table(['Payments received', 'Collected', 'Still out of pocket'],
          early.map(m => tr([ltr(String(m)), ltr(usd(pay * m)), ltr(usd(Math.max(0, price - pay * m)))])))) : '') +
        (price && y == null ? hint('The payments add up to less than the price, so there is no yield.') : '') +
        (itv != null && itv > 75 ? hint('The price is close to the land value. A default would leave little room.') : '');
    } });

  // ---------------------------------------------------------------- 6 to 8 income property: one shared result
  const LOAN = { legend:'Price and loan', fields:[['price','Price ($)'],['down','Down payment (% of price)'],['rate','Loan rate (% a year)'],['years','Loan years'],['closing','Closing costs and first repairs ($)'],['cap','Cap rate buyers pay in this market (%)']] };
  const loanDefaults = price => ({ price, down:25, rate:7.25, years:20, closing:12000, cap:9 });
  function income(v, gross, expense, extra){
    const price = n(v.price), noi = r2(gross - expense), down = price * n(v.down) / 100, loan = Math.max(0, price - down), debt = r2(payment(loan, n(v.rate), Math.round(n(v.years) * 12)) * 12);
    const flow = r2(noi - debt), cash = down + n(v.closing), value = n(v.cap) ? noi / (n(v.cap) / 100) : null;
    return tiles([tile(money(noi), 'Net operating income a year', 'before the loan'), tile(price ? pct(noi / price * 100) : '-', 'Cap rate at this price', ''),
        tile(debt ? num(noi / debt) : '-', 'Debt coverage', 'lenders often ask for 1.25 or more'), tile(money(r2(flow / 12)), 'Cash flow a month', 'after the loan'),
        tile(cash ? pct(flow / cash * 100) : '-', 'Cash on cash', usd(cash) + ' in'), tile(value == null ? '-' : money(Math.round(value)), 'Value at the market cap rate', '')]) +
      lines('A year', [['Income after vacancy', gross], ['Operating expenses', -expense], ['Net operating income', noi], ['Loan payments', -debt], ['Cash flow', flow]]) + (extra || '') +
      (debt && noi / debt < 1.25 ? hint('Debt coverage is under 1.25. Offer less, put more down or expect the lender to say no.') : '');
  }
  const CHECK = 'A quick screen, not an underwriting. Ask for two years of tax returns, the rent roll and utility bills, and check the figures yourself.';

  add('lotrent', 'Mobile home park calculator', 'Lot rent income, value and upside for a park.', {
    sub:'A quick look at a mobile home park from its lots, lot rent and costs.',
    defaults:Object.assign({ lots:40, occ:30, lot:325, poh:4, pohrent:350, other:200, ratio:40, raise:25, fill:6 }, loanDefaults(850000)),
    fields:[{ legend:'The park', fields:[['lots','Lots'],['occ','Occupied lots'],['lot','Lot rent a month ($)'],['poh','Park-owned homes rented'],['pohrent','Extra rent per park-owned home ($)'],['other','Other income a month ($)'],['ratio','Operating expenses (% of income)'],['raise','Rent increase to test ($ a month)'],['fill','Empty lots you could fill']] }, LOAN],
    note:CHECK + ' Check water, sewer, zoning and whether the park is allowed to fill empty lots.',
    calc(v){
      const lots = n(v.lots), occ = Math.min(n(v.occ), lots); if (!lots || !n(v.lot)) return empty('Enter the lots and the lot rent.');
      const year = (o, rent) => (o * rent + n(v.poh) * n(v.pohrent) + n(v.other)) * 12, g = year(occ, n(v.lot)), ratio = n(v.ratio) / 100;
      const g2 = year(Math.min(lots, occ + n(v.fill)), n(v.lot) + n(v.raise)), noi2 = g2 * (1 - ratio);
      return income(v, g, r2(g * ratio), card('Upside to test', '', table(['Item', 'Now', 'With the changes'], [
        tr([esc('Occupancy'), ltr(pct(occ / lots * 100)), ltr(pct(Math.min(lots, occ + n(v.fill)) / lots * 100))]),
        tr([esc('Net operating income a year'), ltr(money(r2(g * (1 - ratio)))), ltr(money(r2(noi2)))]),
        tr([esc('Value at the market cap rate'), ltr(n(v.cap) ? money(Math.round(g * (1 - ratio) / n(v.cap) * 100)) : '-'), ltr(n(v.cap) ? money(Math.round(noi2 / n(v.cap) * 100)) : '-')])])));
    } });

  add('selfstorage', 'Self-storage calculator', 'Square feet, rent and occupancy to value.', {
    sub:'A quick look at a self-storage site from its rentable space, rent and costs.',
    defaults:Object.assign({ sqft:20000, rent:0.85, occ:82, other:600, ratio:38 }, loanDefaults(1200000)),
    fields:[{ legend:'The site', fields:[['sqft','Rentable square feet'],['rent','Rent per square foot a month ($)'],['occ','Occupancy (%)'],['other','Fees and insurance income a month ($)'],['ratio','Operating expenses (% of income)']] }, LOAN],
    note:CHECK + ' Count the competing storage sites nearby before assuming units will fill.',
    calc(v){
      const sq = n(v.sqft), rent = n(v.rent); if (!sq || !rent) return empty('Enter the square feet and the rent.');
      const g = (sq * rent * Math.min(100, n(v.occ)) / 100 + n(v.other)) * 12;
      return income(v, r2(g), r2(g * n(v.ratio) / 100), card('Occupancy to test', '', table(['Occupancy', 'Net operating income a year'], [60, 70, 80, 90].map(o =>
        tr([ltr(o + '%'), ltr(money(r2((sq * rent * o / 100 + n(v.other)) * 12 * (1 - n(v.ratio) / 100))))])))));
    } });

  add('multifamily', 'Small multifamily calculator', 'Two to fifty units: income, costs and loan.', {
    sub:'A quick look at a small apartment building with its costs listed one by one.',
    defaults:Object.assign({ units:8, rent:950, vacancy:7, other:120, taxes:9500, insurance:5200, utilities:450, mgmt:8, repairs:700, reserves:300 }, loanDefaults(640000)),
    fields:[{ legend:'Income', fields:[['units','Units'],['rent','Average rent a month ($)'],['vacancy','Vacancy and unpaid rent (%)'],['other','Other income a month ($)']] },
      { legend:'Costs', fields:[['taxes','Property taxes a year ($)'],['insurance','Insurance a year ($)'],['utilities','Utilities you pay a month ($)'],['mgmt','Management (% of income)'],['repairs','Repairs per unit a year ($)'],['reserves','Reserves per unit a year ($)']] }, LOAN],
    note:CHECK + ' Property taxes often rise after a sale.',
    calc(v){
      const u = n(v.units); if (!u || !n(v.rent)) return empty('Enter the units and the rent.');
      const g = r2((u * n(v.rent) * (1 - n(v.vacancy) / 100) + n(v.other)) * 12);
      const e = r2(n(v.taxes) + n(v.insurance) + n(v.utilities) * 12 + g * n(v.mgmt) / 100 + u * (n(v.repairs) + n(v.reserves)));
      return income(v, g, e, tiles([tile(usd(Math.round(n(v.price) / u)), 'Price per unit', ''), tile(usd(Math.round(e / u)), 'Expenses per unit a year', ''), tile(g ? pct(e / g * 100) : '-', 'Expense ratio', '')]));
    } });

  // ---------------------------------------------------------------- 9 cap rate
  add('caprate', 'Cap rate calculator', 'Income to value for a commercial property.', {
    sub:'Value from income and cap rate, or the cap rate a price implies.',
    defaults:{ gross:96000, vacancy:8, expenses:32000, price:650000, cap:8.5 },
    fields:[['gross','Gross income a year ($)'],['vacancy','Vacancy (%)'],['expenses','Operating expenses a year, without the loan ($)'],['price','Asking price ($)'],['cap','Cap rate you want (%)']],
    note:CHECK + ' Cap rates differ by property type, area and condition. Use recent local sales.',
    calc(v){
      const g = n(v.gross), noi = r2(g * (1 - n(v.vacancy) / 100) - n(v.expenses)); if (!g) return empty('Enter the yearly income.');
      const price = n(v.price), cap = n(v.cap), value = cap ? noi / (cap / 100) : null;
      return tiles([tile(money(noi), 'Net operating income a year', ''), tile(price ? pct(noi / price * 100) : '-', 'Cap rate at the asking price', ''),
          tile(value == null ? '-' : money(Math.round(value)), 'Value at your cap rate', ''), tile(value == null || !price ? '-' : money(Math.round(price - value)), 'Asking price above your value', '')]) +
        card('Value by cap rate', '', table(['Cap rate', 'Value'], [6, 7, 8, 9, 10, 11, 12].map(c => tr([ltr(c + '%'), ltr(money(Math.round(noi / c * 100)))]))));
    } });

  // ---------------------------------------------------------------- 10 seller financing or cash
  add('sellercompare', 'Seller financing or cash', 'Show a seller both offers side by side.', {
    sub:'A cash offer beside an offer the seller finances, in money today and money over time.',
    defaults:{ cash:120000, fprice:145000, fdown:15000, frate:6, fmonths:240, fballoon:60, payoff:20000, costs:1500, save:4 },
    fields:[{ legend:'Both offers', fields:[['payoff','Loans and liens the seller must pay off ($)'],['costs','Seller closing costs ($)'],['save','What the seller could earn on cash (% a year)']] },
      { legend:'Cash offer', fields:[['cash','Cash price ($)']] },
      { legend:'Seller financed offer', fields:[['fprice','Price ($)'],['fdown','Down payment ($)'],['frate','Interest rate (% a year)'],['fmonths','Months the payment is figured over'],['fballoon','Balloon after (months, blank = none)']] }],
    note:'For discussion only. Financed payments can stop, and taxes on each offer differ, so the seller should ask a tax advisor and an attorney.',
    calc(v){
      const cash = n(v.cash), price = n(v.fprice), loan = Math.max(0, price - n(v.fdown)), months = Math.round(n(v.fmonths)); if (!cash || !loan || !months) return empty('Enter both offers.');
      const stop = Math.min(Math.round(n(v.fballoon)) || months, months), rows = schedule(loan, n(v.frate), months, stop), last = rows[rows.length - 1] || { bal:0 };
      const balloon = stop < months ? last.bal : 0, pay = payment(loan, n(v.frate), months), paid = sum(rows, 'pay');
      const cashNet = r2(cash - n(v.payoff) - n(v.costs)), now = r2(n(v.fdown) - n(v.payoff) - n(v.costs)), total = r2(now + paid + balloon);
      const today = r2(now + pv(pay, rows.length, balloon, n(v.save)));
      return tiles([tile(money(cashNet), 'Cash offer: seller gets today', ''), tile(money(now), 'Financed: seller gets today', ''), tile(usd(pay), 'Financed: each month', ''),
          tile(money(total), 'Financed: seller gets in all', ''), tile(money(today), 'Financed: worth today', 'at what the seller could earn'), tile(money(r2(today - cashNet)), 'Financed minus cash, today', '')]) +
        card('Side by side', '', table(['Line', 'Cash offer', 'Seller financed'], [['Price', cash, price], ['Paid at closing, after payoffs and costs', cashNet, now], ['Monthly payments', 0, paid], ['Balloon', 0, balloon], ['Total to the seller', cashNet, total]]
          .map(([l, a, b]) => tr([esc(l), ltr(money(r2(a))), ltr(money(r2(b)))])))) +
        (now < 0 ? hint('The down payment does not cover what the seller must pay off at closing.') : '') +
        (balloon ? hint('The balloon is only worth something if your buyer can pay it when it comes due.') : '');
    } });
})();
