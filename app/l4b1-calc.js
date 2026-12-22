// Lane 4 batch 1 (Dec 22 2026): ten more calculators beside the Land and House calculators (those stay as they are).
//   #calcs        the list of these pages
//   #wholesale    wholesale fee with buyer price bands        #landnote    owner finance note on land
//   #flip         flip profit with holding and selling costs  #mobilehome  mobile home value
//   #brrrr        buy, rehab, rent, refinance                 #netsheet    seller net sheet, two ways to sell
//   #strental     short-term rental income                    #closecost   closing costs by state and county
//   #subdivide    split one parcel into lots                  #transfertax transfer tax by state
// Numbers typed on a page are kept on this device (localStorage), like the earlier calculators. Nothing is sent or paid.
// The only database read: #wholesale counts Amr's own buyers by state and price range (owner only, no names).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const load = (k, d) => { try { const v = JSON.parse(store('l4-' + k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => store('l4-' + k, JSON.stringify(v));
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const r2 = x => Math.round(x * 100) / 100;
  const money = x => (x < -0.004 ? '-' : '') + usd(Math.abs(x));
  const pct = x => (x == null || !isFinite(x)) ? '-' : (Math.round(x * 10) / 10).toFixed(1) + '%';
  const tile = (v, l, s) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = list => '<div class="px-tiles">' + list.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const lines = (label, rows) => table([label, 'Amount'], rows.map(([l, a, raw]) => tr([esc(l), '<span dir="ltr">' + (raw ? esc(a) : money(r2(a))) + '</span>'])));
  const payment = (loan, rate, months) => {
    if (window.R28Calc && window.R28Calc.payment) return window.R28Calc.payment(loan, rate, months);
    if (loan <= 0 || months <= 0) return 0;
    const i = rate / 100 / 12; return r2(i ? loan * i / (1 - Math.pow(1 + i, -months)) : loan / months);
  };
  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

  // ======================================================================
  // Transfer taxes. State figures as published for 2026, checked December 22, 2026 against netsheet.org/transfer-tax
  // and twinsunlandco.com/real-estate-transfer-tax-by-state. County and city taxes differ, so "local" is editable.
  // ======================================================================
  const per = (price, unit, rate) => price > 0 ? Math.ceil(price / unit) * rate : 0;
  const slices = (price, bands) => { let from = 0, t = 0; for (const [to, rate] of bands) { if (price <= from) break; t += (Math.min(price, to) - from) * rate / 100; from = to; } return t; };
  const NOTE = {
    none:'No state transfer tax.', cnty:'County or city tax only. Check the county.', add:'Some counties or cities add their own tax.',
    split:'Customarily split between buyer and seller.', tier:'The rate changes with the price.', az:'No transfer tax. A small flat recording fee applies.',
    flat:'A small flat fee, not a percentage.', fl:'Miami-Dade County has its own rates.', il:'Chicago and some cities add large local taxes.',
    pa:'Local tax is often 1%, and much higher in some cities.', ny:'A further 1% is paid by the buyer on homes of $1 million or more. New York City adds its own tax.',
    vt:'The lower rate is for a main home. Second homes pay more.', va:'Buyer and seller each pay their own part.', nj:'Extra fees apply above $1 million. Seniors and some others pay less.',
    ne:'Scheduled to drop in 2032.', ri:'A second charge applies to homes above about $824,000.', dc:'Transfer and recordation taxes are charged together.'
  };
  const hiRate = p => [[600000, .10], [1000000, .20], [2000000, .30], [4000000, .50], [6000000, .70], [10000000, .90], [Infinity, 1]].find(([to]) => p < to)[1];
  const njFee = p => {
    const bands = p <= 350000 ? [[150000, 2], [200000, 3.35], [Infinity, 3.9]] : [[150000, 2.9], [200000, 4.25], [550000, 4.8], [850000, 5.3], [1000000, 5.8], [Infinity, 6.05]];
    let from = 0, t = 0; for (const [to, rate] of bands) { if (p <= from) break; t += per(Math.min(p, to) - from, 500, rate); from = to; }
    const g = p > 3500000 ? 3.5 : p > 3000000 ? 3 : p > 2500000 ? 2.5 : p > 2000000 ? 2 : p > 1000000 ? 1 : 0;
    return t + p * g / 100;
  };
  // code: [rate shown, state tax(price), seller share 0 to 1, typical local %, note]
  const TT = {
    AL:['0.1%', p => per(p, 500, .5), 1, 0, 'add'], AK:['0%', () => 0, 1, 0, 'none'], AZ:['0%', () => 0, 1, 0, 'az'], AR:['0.33%', p => per(p, 1000, 3.3), .5, 0, 'split'],
    CA:['0%', () => 0, 1, .11, 'cnty'], CO:['0.01%', p => per(p, 100, .01), 0, 0, 'add'], CT:['0.75% - 2.25%', p => slices(p, [[800000, .75], [2500000, 1.25], [Infinity, 2.25]]), 1, .25, 'tier'],
    DE:['2.5% - 3%', p => p * (p > 0 ? .025 : 0), .5, 1.5, 'split'], DC:['2.2% - 2.9%', p => p * (p < 400000 ? .022 : .029), .5, 0, 'dc'],
    FL:['0.7%', p => per(p, 100, .7), 1, 0, 'fl'], GA:['0.1%', p => per(p, 1000, 1), 1, 0, 'add'], HI:['0.1% - 1%', p => per(p, 100, hiRate(p)), 1, 0, 'tier'],
    ID:['0%', () => 0, 1, 0, 'none'], IL:['0.1%', p => per(p, 500, .5), 1, .05, 'il'], IN:['$20', p => p > 0 ? 20 : 0, .5, 0, 'flat'],
    IA:['0.16%', p => per(Math.max(0, p - 500), 500, .8), 1, 0, 'add'], KS:['0%', () => 0, 1, 0, 'none'], KY:['0.1%', p => per(p, 500, .5), 1, 0, 'add'],
    LA:['0%', () => 0, 1, 0, 'cnty'], ME:['0.44%', p => per(p, 500, 2.2) + per(Math.max(0, p - 1000000), 500, 3.8), .5, 0, 'split'],
    MD:['0.5%', p => p * .005, .5, 1, 'split'], MA:['0.456%', p => per(p, 1000, 4.56), 1, 0, 'add'], MI:['0.75%', p => per(p, 500, 3.75), 1, .11, 'add'],
    MN:['0.33%', p => p * .0033, 1, 0, 'add'], MS:['0%', () => 0, 1, 0, 'none'], MO:['0%', () => 0, 1, 0, 'none'], MT:['0%', () => 0, 1, 0, 'none'],
    NE:['0.332%', p => per(p, 1000, 3.32), 1, 0, 'ne'], NV:['0.39%', p => per(p, 500, 1.95), 1, 0, 'add'], NH:['1.5%', p => per(p, 100, 1.5), .5, 0, 'split'],
    NJ:['0.4% - 1.21%+', njFee, 1, 0, 'nj'], NM:['0%', () => 0, 1, 0, 'none'], NY:['0.4% - 1.4%', p => per(p, 500, 2), 1, 0, 'ny'],
    NC:['0.2%', p => per(p, 500, 1), 1, 0, 'add'], ND:['0%', () => 0, 1, 0, 'none'], OH:['0%', () => 0, 1, .3, 'cnty'], OK:['0.15%', p => per(p, 500, .75), 1, 0, 'add'],
    OR:['0%', () => 0, 1, 0, 'cnty'], PA:['1%', p => p * .01, .5, 1, 'pa'], RI:['0.75% - 1.5%', p => per(p, 500, 3.75) + per(Math.max(0, p - 824000), 500, 3.75), 1, 0, 'ri'],
    SC:['0.37%', p => per(p, 500, 1.85), 1, 0, 'add'], SD:['0.1%', p => per(p, 500, .5), 1, 0, 'add'], TN:['0.37%', p => p * .0037, 0, 0, 'add'],
    TX:['0%', () => 0, 1, 0, 'none'], UT:['0%', () => 0, 1, 0, 'none'], VT:['0.5% - 1.47%', p => slices(p, [[200000, .5], [Infinity, 1.47]]), 0, 0, 'vt'],
    VA:['0.35%', p => per(p, 100, .25) + per(p, 500, .5), 100 / 350, .083, 'va'], WA:['1.1% - 3%', p => p > 0 ? slices(p, [[525000, 1.1], [1525000, 1.28], [3025000, 2.75], [Infinity, 3]]) + 5 : 0, 1, .5, 'tier'],
    WV:['0.22%', p => per(p, 500, 1.1), 1, .11, 'add'], WI:['0.3%', p => per(p, 100, .3), 1, 0, 'add'], WY:['0%', () => 0, 1, 0, 'none']
  };
  const CODES = Object.keys(TT).sort();
  // { state, local, total, seller, buyer }: local is a percent of the price (blank = the typical figure above)
  function transferTax(code, price, localPct){
    const t = TT[code]; if (!t || !(price > 0)) return { state:0, local:0, total:0, seller:0, buyer:0 };
    const state = r2(t[1](price)), lp = localPct === '' || localPct == null ? t[3] : n(localPct), local = r2(price * lp / 100);
    let seller = state * t[2], buyer = state - seller;
    // local tax: same split as the state tax, except Virginia (buyer) and states where only the county charges (seller)
    const share = code === 'VA' ? 0 : code === 'DE' || code === 'PA' || code === 'MD' ? .5 : t[2];
    seller += local * share; buyer += local * (1 - share);
    if (code === 'NY' && price >= 1000000) buyer += price * .01;
    return { state, local, total: r2(seller + buyer), seller: r2(seller), buyer: r2(buyer) };
  }
  window.L4Calc = { transferTax, states: CODES };

  // ======================================================================
  // One shell for every page
  // ======================================================================
  const PAGES = [
    ['wholesale', 'Wholesale fee calculator', 'What three kinds of buyer can pay, and the fee left for you.'],
    ['flip', 'Flip profit calculator', 'Profit after buying, repair, holding, loan and selling costs.'],
    ['brrrr', 'BRRRR calculator', 'Buy, repair, rent, refinance: cash left in and monthly cash flow.'],
    ['strental', 'Short-term rental estimator', 'Nightly rates you collect, occupancy and costs.'],
    ['subdivide', 'Land subdivision calculator', 'Split one parcel into lots and see the profit.'],
    ['landnote', 'Land note calculator', 'Sell land with owner financing and see every payment.'],
    ['mobilehome', 'Mobile home value estimator', 'Value from similar sales or from replacement cost.'],
    ['netsheet', 'Seller net sheet', 'What the seller walks away with, two ways to sell.'],
    ['closecost', 'Closing cost estimator', 'Buyer or seller closing costs by state and county.'],
    ['transfertax', 'Transfer tax by state', 'State transfer tax on a sale, with who customarily pays.']
  ];
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="More calculators">' + PAGES.map(([k, t]) =>
    '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';

  V.calcs = { title:'More calculators', sec:'deals', open(el, ok){
    const body = page(el, 'Deals', 'More calculators', 'More tools beside the Land and House calculators. Your numbers stay on this device.');
    if (!ok()) return;
    body.innerHTML = '<div class="l4-hub">' + PAGES.map(([k, t, d]) => '<a class="p-card" href="#' + k + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>';
  }};

  const field = ([k, label, type, choices], v) => {
    if (type === 'select') return f(label, '<select name="' + k + '">' + choices.map(([x, l]) => opt(x, l, String(v) === String(x))).join('') + '</select>');
    if (type === 'area') return f(label, '<textarea name="' + k + '" rows="5" dir="ltr">' + esc(v) + '</textarea>', 'px-wide');
    if (type === 'text') return f(label, '<input type="text" name="' + k + '" value="' + esc(v) + '" maxlength="80">');
    if (type === 'date') return f(label, '<input type="date" name="' + k + '" value="' + esc(v) + '">');
    if (type === 'month') return f(label, '<input type="month" name="' + k + '" value="' + esc(v) + '">');
    return f(label, '<input type="number" inputmode="decimal" name="' + k + '" value="' + esc(v) + '" step="any" min="0">');
  };
  // o: { key, sub, defaults, fields: [[key, label, type, choices]] or [{ legend, fields }], calc(S) -> html, note, before(), after(body, S, redraw) }
  function make(o){
    const title = PAGES.find(p => p[0] === o.key)[1];
    V[o.key] = { title, sec:'deals', async open(el, ok){
      const body = page(el, 'Deals', title, o.sub);
      const extra = o.before ? await o.before() : null;
      if (!ok()) return;
      const S = Object.assign({}, o.defaults, load(o.key, {}));
      const group = fs => '<div class="px-form">' + fs.map(x => field(x, S[x[0]])).join('') + '</div>';
      body.innerHTML = nav(o.key) + '<section class="p-card l4-noprint"><form data-l4="' + o.key + '" novalidate>' +
        (Array.isArray(o.fields[0]) ? group(o.fields) : o.fields.map(g => '<fieldset class="l4-set"><legend>' + esc(g.legend) + '</legend>' + group(g.fields) + '</fieldset>').join('')) +
        '</form></section><div class="l4-out"></div><div class="px-tools l4-noprint"><button type="button" class="p-btn" data-l4print>Print or save as PDF</button>' +
        '<button type="button" class="p-btn is-ghost" data-l4reset>Start over</button></div><p class="p-hint">' + esc(o.note) + '</p>';
      const out = body.querySelector('.l4-out');
      // Redraw only when the result changes: leaving a field fires "change", and replacing the result then would swallow a click on it
      let last = '';
      const draw = () => { const h = o.calc(S, extra); if (h !== last) { last = h; out.innerHTML = h; } };
      draw();
      const form = body.querySelector('[data-l4]');
      if (window.L4Hook) window.L4Hook({ key:o.key, body, out, values:() => Object.assign({}, S), reload:() => V[o.key].open(el, ok) });
      const change = e => {
        const t = e.target; if (!t.name) return;
        S[t.name] = t.value; if (o.after) o.after(form, S, t.name); put(o.key, S); draw();
      };
      form.addEventListener('input', change); form.addEventListener('change', change);
      form.addEventListener('submit', e => e.preventDefault());
      body.querySelector('[data-l4print]').addEventListener('click', () => window.print());
      body.querySelector('[data-l4reset]').addEventListener('click', () => { put(o.key, {}); V[o.key].open(el, ok); });
      if (o.wire) o.wire(body, S, draw, () => V[o.key].open(el, ok));
    }};
  }
  Object.assign(window.L4Calc, { make, pages:PAGES });   // batch 4 adds its pages here
  const stateChoices = [['', 'Pick a state']].concat(CODES.map(c => [c, c]));

  // ---------------------------------------------------------------- 1 wholesale
  make({ key:'wholesale', sub:'What a flipper, a landlord and a retail-minded buyer could pay, and what is left for your fee at each price.',
    defaults:{ arv:200000, rep:30000, contract:95000, costs:1500, fee:10000, p1:70, p2:75, p3:82, state:'' },
    fields:[['arv','ARV, value after repairs ($)'],['rep','Repairs ($)'],['contract','Your contract price with the seller ($)'],['costs','Your costs to do the deal ($)'],
      ['fee','Fee you want ($)'],['p1','Flipper pays up to (% of ARV)'],['p2','Landlord pays up to (% of ARV)'],['p3','Retail-minded buyer pays up to (% of ARV)'],['state','State, to count your buyers','select',stateChoices]],
    note:'Each buyer price is ARV times the percent, minus repairs. These percents are rules of thumb: change them to what buyers in your market pay.',
    async before(){
      if (!isOwner()) return null;
      const r = await safe(T().db.from('buyers').select('states,price_min,price_max,active').limit(2000));
      return r.error ? null : (r.data || []);
    },
    calc(v, buyers){
      const arv = n(v.arv); if (!arv) return empty('Enter the ARV.');
      const rep = n(v.rep), contract = n(v.contract), costs = n(v.costs), fee = n(v.fee);
      const bands = [['Flipper', n(v.p1)], ['Landlord', n(v.p2)], ['Retail-minded buyer', n(v.p3)]].map(([name, p]) => {
        const max = r2(arv * p / 100 - rep), left = r2(max - contract - costs);
        const fit = buyers && v.state ? buyers.filter(b => b.active !== false && (b.states || []).includes(v.state) && (b.price_min == null || +b.price_min <= max) && (b.price_max == null || +b.price_max >= max)).length : null;
        return { name, p, max, left, fit };
      });
      const best = bands.reduce((a, b) => b.max > a.max ? b : a);
      const head = ['Buyer', '% of ARV', 'Buyer can pay', 'Left for your fee', 'Highest offer to the seller'].concat(buyers && v.state ? ['Your buyers in range'] : []);
      return tiles([tile(money(best.left), 'Most you could make', 'at the highest buyer price'), tile(money(r2(best.max - fee - costs)), 'Highest contract price', 'that still pays the fee you want'),
          tile(money(r2(contract + fee + costs)), 'Ask your buyer for', 'contract price, your costs and fee')]) +
        card('Buyer price bands', '', table(head, bands.map(b => tr([esc(b.name), '<span dir="ltr">' + pct(b.p) + '</span>', money(b.max), money(b.left), money(r2(b.max - fee - costs))].concat(b.fit == null ? [] : [b.fit]))))) +
        (best.left < fee ? hint('At these numbers no buyer band leaves the fee you want. Renegotiate the price or walk away.') : '') +
        hint('Some states limit assigning contracts or require a license. Check your state and ask an attorney.');
    } });

  // ---------------------------------------------------------------- 2 flip
  make({ key:'flip', sub:'Profit on a buy, repair and sell, with the loan, the months you hold it and the cost of selling.',
    defaults:{ price:110000, arv:200000, rep:35000, buyc:2, months:6, hold:450, ltc:80, rate:11, points:2, comm:5, sellc:2, conc:0 },
    fields:[['price','Purchase price ($)'],['arv','Sale price after repairs ($)'],['rep','Repairs ($)'],['buyc','Closing costs to buy (% of price)'],['months','Months held'],
      ['hold','Taxes, insurance and utilities a month ($)'],['ltc','Loan (% of price plus repairs, 0 = all cash)'],['rate','Loan rate (% a year, interest only)'],['points','Loan points (%)'],
      ['comm','Agent commission to sell (%)'],['sellc','Other selling costs (%)'],['conc','Credits to the buyer ($)']],
    note:'Interest is counted on the full loan for every month held, which is a little high if the lender releases repair money in draws. Income tax is not included.',
    calc(v){
      const price = n(v.price), arv = n(v.arv), rep = n(v.rep), months = n(v.months); if (!price || !arv) return empty('Enter the purchase price and the sale price.');
      const loan = (price + rep) * n(v.ltc) / 100, buy = price * n(v.buyc) / 100, hold = n(v.hold) * months, interest = loan * n(v.rate) / 100 / 12 * months, points = loan * n(v.points) / 100;
      const selling = arv * (n(v.comm) + n(v.sellc)) / 100 + n(v.conc), total = price + rep + buy + hold + interest + points + selling, profit = arv - total;
      const cash = price + rep + buy + hold + interest + points - loan, s = (n(v.comm) + n(v.sellc)) / 100;
      const even = s < 1 ? (total - arv * s) / (1 - s) : null;
      return tiles([tile(money(r2(profit)), 'Profit', 'before income tax'), tile(pct(cash > 0 ? profit / cash * 100 : null), 'Return on your cash', ''), tile(money(r2(cash)), 'Your cash in', ''),
          tile(even == null ? '-' : money(r2(even)), 'Break-even sale price', ''), tile(money(r2(arv * .7 - rep)), '70% rule price', price > arv * .7 - rep ? 'your price is above it' : 'your price is within it')]) +
        card('Where the money goes', '', lines('Line', [['Purchase price', price], ['Repairs', rep], ['Closing costs to buy', buy], ['Holding costs', hold], ['Loan interest', interest], ['Loan points', points], ['Selling costs and credits', selling], ['All costs', total], ['Sale price', arv], ['Profit', profit]]));
    } });

  // ---------------------------------------------------------------- 3 brrrr
  make({ key:'brrrr', sub:'Buy, repair, rent, refinance: how much cash stays in the property and what it earns each month.',
    defaults:{ price:90000, rep:30000, buyc:3000, months:5, hold:400, ltc:80, rate:11, arv:175000, ltv:75, rrate:7.5, ryears:30, rcost:3, rent:1600, vac:8, mgmt:10, taxins:220, maint:150 },
    fields:[{ legend:'Buy and repair', fields:[['price','Purchase price ($)'],['rep','Repairs ($)'],['buyc','Closing costs to buy ($)'],['months','Months until the refinance'],['hold','Holding costs a month ($)'],['ltc','Short-term loan (% of price plus repairs)'],['rate','Short-term loan rate (% a year)']] },
      { legend:'Refinance', fields:[['arv','Appraised value after repairs ($)'],['ltv','Refinance loan (% of value)'],['rrate','New loan rate (% a year)'],['ryears','New loan term (years)'],['rcost','Refinance costs (% of the new loan)']] },
      { legend:'Rent', fields:[['rent','Rent a month ($)'],['vac','Vacancy (% of rent)'],['mgmt','Management (% of collected rent)'],['taxins','Taxes and insurance a month ($)'],['maint','Repairs and reserve a month ($)']] }],
    note:'Lenders often want you to own the property for some months before they lend on the new value, and many look for a DSCR of about 1.20. Ask your lender first.',
    calc(v){
      const price = n(v.price), arv = n(v.arv), months = n(v.months), years = Math.round(n(v.ryears) * 12); if (!price || !arv || !years) return empty('Enter the price, the value after repairs and the new loan term.');
      const short = (price + n(v.rep)) * n(v.ltc) / 100, interest = short * n(v.rate) / 100 / 12 * months;
      const cashIn = price + n(v.rep) + n(v.buyc) + n(v.hold) * months + interest - short;
      const loan = arv * n(v.ltv) / 100, costs = loan * n(v.rcost) / 100, back = loan - short - costs, left = cashIn - back;
      const pay = payment(loan, n(v.rrate), years), eff = n(v.rent) * (1 - n(v.vac) / 100), noi = eff - eff * n(v.mgmt) / 100 - n(v.taxins) - n(v.maint), cf = noi - pay;
      return tiles([tile(money(r2(left)), 'Cash left in the deal', left <= 0 ? 'all your cash comes back' : 'after the refinance'), tile(money(r2(cf)), 'Cash flow a month', ''),
          tile(pay ? (noi / pay).toFixed(2) : '-', 'DSCR', pay && noi / pay >= 1.2 ? 'covers the loan payments' : 'below 1.20: tight'), tile(left > 0 ? pct(cf * 12 / left * 100) : '-', 'Cash-on-cash', ''),
          tile(money(r2(arv - loan)), 'Equity kept', 'value minus the new loan')]) +
        card('The refinance', '', lines('Line', [['Cash you put in', cashIn], ['New loan', loan], ['Pays off the short-term loan', -short], ['Refinance costs', -costs], ['Cash back to you', back], ['Cash left in the deal', left], ['New loan payment a month', pay]]));
    } });

  // ---------------------------------------------------------------- 4 short-term rental
  make({ key:'strental', sub:'Collect nightly rates of similar places from free listing pages, paste them below, and see what the place could earn.',
    defaults:{ rates:'110\n135\n150\n125\n165', occ:55, nights:3, clean:90, cleancost:80, fee:15, mgmt:0, util:300, supplies:100, loan:900, taxins:250, long:1500 },
    fields:[['rates','Nightly prices of similar places, one per line','area'],['occ','Nights booked (%)'],['nights','Average nights per stay'],['clean','Cleaning fee you charge per stay ($)'],['cleancost','Cleaning cost per stay ($)'],
      ['fee','Booking site fee (%)'],['mgmt','Co-host or manager (%)'],['util','Utilities and internet a month ($)'],['supplies','Supplies and repairs a month ($)'],['loan','Loan payment a month ($)'],['taxins','Taxes and insurance a month ($)'],['long','Long-term rent for comparison ($ a month)']],
    note:'This is only as good as the rates you collect. Check that short-term rentals are allowed there, and what permits and lodging taxes apply.',
    calc(v){
      const rates = String(v.rates).split(/[\n;]+/).map(n).filter(x => x > 0); if (!rates.length) return empty('Paste at least one nightly price.');
      const fixed = n(v.util) + n(v.supplies) + n(v.loan) + n(v.taxins), nights = 365 / 12 * Math.min(100, n(v.occ)) / 100, stay = Math.max(1, n(v.nights));
      const run = (rate, ni) => { const stays = ni / stay, gross = rate * ni + n(v.clean) * stays; return { gross, net: gross * (1 - (n(v.fee) + n(v.mgmt)) / 100) - n(v.cleancost) * stays - fixed }; };
      const med = median(rates), mid = run(med, nights);
      const perNight = med * (1 - (n(v.fee) + n(v.mgmt)) / 100) + (n(v.clean) * (1 - (n(v.fee) + n(v.mgmt)) / 100) - n(v.cleancost)) / stay;
      const evenOcc = perNight > 0 ? fixed / perNight / (365 / 12) * 100 : null;
      const longNet = n(v.long) - n(v.loan) - n(v.taxins);
      return tiles([tile(money(r2(mid.net)), 'Left each month', 'at the middle nightly price'), tile(usd(med), 'Middle nightly price', ''), tile(evenOcc == null || evenOcc > 100 ? '-' : pct(evenOcc), 'Nights booked to break even', ''),
          tile(money(r2(longNet)), 'Long-term rent instead', 'rent minus loan, taxes and insurance')]) +
        card('Low, middle and high', '', table(['Nightly price', 'Taken in a month', 'Left a month'], [Math.min(...rates), med, Math.max(...rates)].map(x => { const r = run(x, nights); return tr([usd(x), usd(r2(r.gross)), money(r2(r.net))]); }))) +
        '<p class="p-hint"><a href="https://insideairbnb.com/get-the-data/" target="_blank" rel="noopener noreferrer">Free city listing data (Inside Airbnb)</a> · <a href="https://www.huduser.gov/portal/datasets/fmr.html" target="_blank" rel="noopener noreferrer">HUD fair market rents</a></p>';
    } });

  // ---------------------------------------------------------------- 5 subdivision
  make({ key:'subdivide', sub:'Split one parcel into several lots: cost of splitting, what the lots bring, and the price you need per lot.',
    defaults:{ acres:20, price:60000, lots:4, road:8, minlot:2, survey:1200, permits:2500, roadcost:8000, util:0, buyc:2, each:28000, sellc:8, months:12, hold:150 },
    fields:[['acres','Parcel size (acres)'],['price','Price of the parcel ($)'],['lots','Number of lots'],['road','Land lost to road and easements (%)'],['minlot','County minimum lot size (acres)'],['survey','Survey per lot ($)'],['permits','Plat, permits and legal, all lots ($)'],
      ['roadcost','Road, clearing and grading ($)'],['util','Utilities or septic test per lot ($)'],['buyc','Closing costs to buy (%)'],['each','Sale price per lot ($)'],['sellc','Cost to sell each lot (%)'],['months','Months to sell them all'],['hold','Taxes and holding a month ($)']],
    note:'County subdivision rules decide whether you can split at all: minimum lot size, road frontage, septic and water. Call the county planning office before you buy.',
    calc(v){
      const acres = n(v.acres), lots = Math.max(1, Math.round(n(v.lots))), price = n(v.price); if (!acres || !price) return empty('Enter the parcel size and price.');
      const usable = acres * (1 - n(v.road) / 100), size = usable / lots;
      const split = (n(v.survey) + n(v.util)) * lots + n(v.permits) + n(v.roadcost), buy = price * n(v.buyc) / 100, hold = n(v.hold) * n(v.months);
      const revenue = n(v.each) * lots, selling = revenue * n(v.sellc) / 100, cost = price + buy + split + hold, profit = revenue - selling - cost, net1 = n(v.each) * (1 - n(v.sellc) / 100);
      return tiles([tile(money(r2(profit)), 'Profit', 'when every lot is sold'), tile(pct(cost ? profit / cost * 100 : null), 'Return on cost', ''), tile(r2(size).toString(), 'Acres per lot', ''),
          tile(usd(r2(cost / lots / Math.max(.01, 1 - n(v.sellc) / 100))), 'Break-even price per lot', ''), tile(net1 > 0 ? String(Math.ceil(cost / net1)) : '-', 'Lots to sell to get your money back', '')]) +
        (size < n(v.minlot) ? hint('These lots are smaller than the county minimum you entered. Use fewer lots.') : '') +
        card('Where the money goes', '', lines('Line', [['Price of the parcel', price], ['Closing costs to buy', buy], ['Cost of splitting', split], ['Holding costs', hold], ['All costs', cost], ['Lot sales', revenue], ['Cost to sell the lots', -selling], ['Profit', profit]]));
    } });

  // ---------------------------------------------------------------- 6 land note
  const nextMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  make({ key:'landnote', sub:'Sell land with owner financing: the monthly payment, any balloon, and every payment on the schedule.',
    defaults:{ cost:12000, price:30000, down:3000, rate:9.9, months:84, balloon:'', service:10, taxins:25, doc:299, start:nextMonth(), view:'year' },
    fields:[['cost','What the land cost you ($)'],['price','Sale price to your buyer ($)'],['down','Down payment ($)'],['rate','Interest rate (% a year)'],['months','Months to pay it off'],['balloon','Balloon due after (months, blank = none)'],
      ['service','Servicing fee a month ($)'],['taxins','Taxes or dues collected a month ($)'],['doc','Document fee at signing ($)'],['start','First payment','month'],['view','Show the schedule','select',[['year','By year'],['month','Month by month']]]],
    note:'Interest limits and owner finance rules differ by state, and homes have extra federal rules. Have an attorney write the note and use a licensed servicer where required.',
    calc(v){
      const price = n(v.price), loan = price - n(v.down), months = Math.round(n(v.months)); if (!(loan > 0) || !(months > 0) || !window.R28Calc) return empty('Enter a sale price above the down payment, and the months.');
      const stop = Math.round(n(v.balloon)) || months, m = String(v.start || nextMonth()).split('-'), rows = window.R28Calc.schedule(loan, n(v.rate), months, stop, new Date(+m[0], +m[1] - 1, 1));
      const pay = payment(loan, n(v.rate), months), last = rows[rows.length - 1] || { bal:0 }, balloon = stop < months ? last.bal : 0;
      const interest = rows.reduce((a, r) => a + r.int, 0), paid = rows.reduce((a, r) => a + r.pay, 0), start = n(v.down) + n(v.doc);
      let got = start, back = got >= n(v.cost) ? 0 : null; for (const r of rows) { if (back != null) break; got += r.pay; if (got >= n(v.cost)) back = r.k; }
      const month = d => d ? d.toLocaleDateString('en-US', { month:'short', year:'numeric' }) : '';
      let sched;
      if (v.view === 'month') sched = table(['#', 'Month', 'Payment', 'Interest', 'Principal', 'Balance after'], rows.map(r => tr([r.k, esc(month(r.date)), usd(r.pay), usd(r.int), usd(r.prin), usd(r.bal)])));
      else {
        const ys = []; rows.forEach(r => { const y = Math.ceil(r.k / 12); const g = ys[y - 1] || (ys[y - 1] = { y, pay:0, int:0, prin:0 }); g.pay += r.pay; g.int += r.int; g.prin += r.prin; g.bal = r.bal; g.last = r.date; });
        sched = table(['Year', 'Ends', 'Paid', 'Interest', 'Principal', 'Balance after'], ys.map(g => tr([g.y, esc(month(g.last)), usd(r2(g.pay)), usd(r2(g.int)), usd(r2(g.prin)), usd(g.bal)])));
      }
      return tiles([tile(usd(pay), 'Payment a month', 'principal and interest'), tile(usd(r2(pay + n(v.service) + n(v.taxins))), 'Buyer sends each month', 'with fees and taxes'), tile(usd(balloon), 'Balloon', balloon ? 'due with the last payment' : 'none'),
          tile(usd(r2(start + paid + balloon)), 'You collect in all', 'not counting fees and taxes'), tile(money(r2(start + paid + balloon - n(v.cost))), 'Profit', 'if every payment is made'), tile(back == null ? '-' : String(back), 'Months to get your cost back', '')]) +
        card('Payment schedule', '', '<div data-no-ar dir="ltr">' + sched + '</div>' + hint('Interest earned over the schedule: ' + usd(r2(interest))));
    } });

  // ---------------------------------------------------------------- 7 mobile home
  make({ key:'mobilehome', sub:'Two ways to value a manufactured home: from similar homes that sold, or from the cost of a new one less wear.',
    defaults:{ sqft:1100, year:2008, cond:'1', comps:'42000, 1100, 2006\n55000, 1280, 2012\n36000, 980, 2002', age:2, newp:85, dep:3.5, floor:20, land:0 },
    fields:[['sqft','Home size (sq ft)'],['year','Year built'],['cond','Condition','select',[['1.1','Like new'],['1','Average'],['0.85','Needs work'],['0.65','Rough']]],
      ['comps','Similar sales, one per line: price, size, year','area'],['age','Price change per year newer or older (%)'],['newp','New home price per sq ft, set up ($)'],['dep','Value lost per year of age (%)'],['floor','Value never drops below (% of new)'],['land','Land value, if land is included ($)']],
    note:'Homes built before June 15, 1976 are not HUD code homes and are harder to finance and move. A home titled like a vehicle and one tied to the land are sold differently: check the title.',
    calc(v){
      const sqft = n(v.sqft), year = Math.round(n(v.year)), cond = n(v.cond) || 1, land = n(v.land), now = new Date().getFullYear();
      if (!sqft || !year) return empty('Enter the home size and the year built.');
      const comps = String(v.comps).split('\n').map(l => l.split(/[;,\t]/).map(n)).filter(c => c[0] > 0 && c[1] > 0 && c[2] > 0)
        .map(([price, size, yr]) => ({ price, size, yr, adj: price / size * sqft * Math.pow(1 + n(v.age) / 100, year - yr) * cond }));
      const vals = comps.map(c => c.adj), mid = median(vals);
      const repl = sqft * n(v.newp) * Math.max(n(v.floor) / 100, 1 - n(v.dep) / 100 * Math.max(0, now - year)) * cond;
      return tiles([tile(mid == null ? '-' : usd(Math.round(mid + land)), 'From similar sales', 'middle of the adjusted prices'), tile(usd(Math.round(repl + land)), 'From replacement cost', 'new price less age and condition'),
          tile(vals.length ? usd(Math.round(Math.min(...vals) + land)) : '-', 'Low', ''), tile(vals.length ? usd(Math.round(Math.max(...vals) + land)) : '-', 'High', '')]) +
        (comps.length ? card('Adjusted sales', '', table(['Sale price', 'Size', 'Year', 'Adjusted to your home'], comps.map(c => tr([usd(c.price), c.size, c.yr, usd(Math.round(c.adj))])))) : hint('Add similar sales for a better number than replacement cost alone.'));
    } });

  // ---------------------------------------------------------------- 8 net sheet
  const side = p => [[p + 'price','Sale price ($)'],[p + 'comm','Agent commission (%)'],[p + 'closing','Seller closing costs ($)'],[p + 'conc','Credits to the buyer ($)'],[p + 'rep','Repairs the seller pays first ($)'],[p + 'months','Months until closing']];
  make({ key:'netsheet', sub:'What the seller walks away with: your cash offer beside listing with an agent. Show both honestly.',
    defaults:{ state:'', local:'', payoff:80000, liens:2000, monthly:900, aprice:130000, acomm:0, aclosing:0, aconc:0, arep:0, amonths:1, bprice:165000, bcomm:5.5, bclosing:2500, bconc:2000, brep:8000, bmonths:4 },
    fields:[{ legend:'The property', fields:[['state','State, for transfer tax','select',stateChoices],['local','County and city transfer tax (%, blank = typical)'],['payoff','Mortgage payoff ($)'],['liens','Liens, back taxes and judgments ($)'],['monthly','Seller cost to keep it a month ($)']] },
      { legend:'Cash offer', fields:side('a') }, { legend:'Listing with an agent', fields:side('b') }],
    note:'An estimate to talk through, not a closing statement. The title company gives the real figures, and income tax is not included.',
    calc(v){
      const one = p => {
        const price = n(v[p + 'price']), tax = transferTax(v.state, price, v.local).seller;
        const rows = [price, -n(v.payoff), -n(v.liens), -price * n(v[p + 'comm']) / 100, -n(v[p + 'closing']), -tax, -n(v[p + 'conc']), -n(v[p + 'rep']), -n(v.monthly) * n(v[p + 'months'])];
        return { rows, net: r2(rows.reduce((a, b) => a + b, 0)) };
      };
      const a = one('a'), b = one('b'), labels = ['Sale price', 'Mortgage payoff', 'Liens, back taxes and judgments', 'Agent commission', 'Seller closing costs', 'Transfer tax paid by seller', 'Credits to the buyer', 'Repairs', 'Cost of waiting'];
      return tiles([tile(money(a.net), 'Cash offer: seller keeps', ''), tile(money(b.net), 'Listing: seller keeps', ''), tile(money(r2(b.net - a.net)), 'Listing minus cash offer', b.net > a.net ? 'listing keeps more, if it sells at that price' : 'the cash offer keeps as much or more')]) +
        card('Line by line', '', table(['Line', 'Cash offer', 'Listing with an agent'], labels.map((l, i) => tr([esc(l), money(r2(a.rows[i])), money(r2(b.rows[i]))])).concat(tr(['<b>Seller keeps</b>', '<b>' + money(a.net) + '</b>', '<b>' + money(b.net) + '</b>'])))) +
        (a.net < 0 || b.net < 0 ? hint('A figure below zero means the seller would have to bring money to closing.') : '') +
        (v.state ? '' : hint('Pick a state to include its transfer tax.'));
    } });

  // ---------------------------------------------------------------- 9 closing costs
  const ATTORNEY = ['CT', 'DE', 'GA', 'MA', 'NY', 'SC', 'WV'];
  const COST_KEYS = ['title', 'settle', 'search', 'record', 'attorney', 'survey', 'lender', 'other'];
  const base = { title:5, settle:600, search:250, record:150, attorney:'', survey:0, lender:1, other:0 };
  make({ key:'closecost', sub:'Closing costs for a buyer or a seller. Save the figures a title company gives you for a county and they come back next time.',
    defaults:Object.assign({ state:'', county:'', price:150000, loan:0, who:'buyer', local:'' }, base),
    fields:[['state','State','select',stateChoices],['county','County','text'],['price','Sale price ($)'],['loan','Loan amount ($, 0 if cash)'],['who','Costs for','select',[['buyer','Buyer'],['seller','Seller']]],
      ['local','County and city transfer tax (%, blank = typical)'],['title','Title insurance per $1,000 of price ($)'],['settle','Settlement or closing fee ($)'],['search','Title search ($)'],['record','Recording fees ($)'],['attorney','Attorney fee ($, blank = typical)'],['survey','Survey ($)'],['lender','Lender fees (% of loan)'],['other','Other ($)']],
    note:'The starting figures are placeholders, not quotes. Replace them with your title company’s numbers. Who pays each line is set by the contract and local custom.',
    after(form, S, name){
      if (name !== 'state' && name !== 'county') return;
      const saved = load('county', {})[S.state + '|' + String(S.county).trim().toLowerCase()];
      if (saved) COST_KEYS.concat('local').forEach(k => { if (k in saved) { S[k] = saved[k]; const el = form.elements[k]; if (el) el.value = saved[k]; } });
    },
    calc(v){
      const price = n(v.price); if (!price) return empty('Enter the sale price.');
      const buyer = v.who !== 'seller', att = v.attorney === '' ? (ATTORNEY.includes(v.state) ? 800 : 0) : n(v.attorney), tax = transferTax(v.state, price, v.local);
      const title = price / 1000 * n(v.title);
      // Typical split: the seller pays the owner title policy, the buyer pays search, recording, lender and survey costs
      const rows = buyer ? [['Settlement or closing fee', n(v.settle) / 2], ['Title search', n(v.search)], ['Recording fees', n(v.record)], ['Attorney fee', att], ['Survey', n(v.survey)], ['Lender fees', n(v.loan) * n(v.lender) / 100], ['Transfer tax', tax.buyer], ['Other', n(v.other)]]
        : [['Owner title insurance', title], ['Settlement or closing fee', n(v.settle) / 2], ['Attorney fee', att], ['Transfer tax', tax.seller], ['Other', n(v.other)]];
      const total = r2(rows.reduce((a, x) => a + x[1], 0));
      return tiles([tile(usd(total), 'Estimated closing costs', buyer ? 'paid by the buyer' : 'paid by the seller'), tile(pct(total / price * 100), 'Of the sale price', '')]) +
        card('Line by line', '', lines('Line', rows.concat([['Total', total]]))) +
        (ATTORNEY.includes(v.state) ? hint('In this state an attorney usually takes part in closing. Check the current rule.') : '') +
        '<div class="px-tools l4-noprint"><button type="button" class="p-btn" data-l4county>Save these figures for this county</button><span class="p-hint" role="status" data-l4msg></span></div>';
    },
    wire(body, S){
      body.querySelector('.l4-out').addEventListener('click', e => {
        if (!e.target.closest('[data-l4county]')) return;
        const msg = body.querySelector('[data-l4msg]'), county = String(S.county).trim().toLowerCase();
        if (!S.state || !county) { msg.textContent = 'Pick a state and type the county first.'; return; }
        const all = load('county', {}), keep = {}; COST_KEYS.concat('local').forEach(k => keep[k] = S[k]);
        all[S.state + '|' + county] = keep; put('county', all); msg.textContent = 'Saved on this device.';
      });
    } });

  // ---------------------------------------------------------------- 10 transfer tax
  make({ key:'transfertax', sub:'The state transfer tax on a sale, who customarily pays it, and the figure for every state.',
    defaults:{ state:'FL', price:200000, local:'' },
    fields:[['state','State','select',stateChoices],['price','Sale price ($)'],['local','County and city transfer tax (%, blank = typical)']],
    note:'State figures for 2026, checked December 22, 2026. Local taxes, exemptions and first-time buyer breaks are not all included: confirm with the county or the title company before closing.',
    calc(v){
      const price = n(v.price), t = TT[v.state], x = transferTax(v.state, price, v.local);
      const top = t && price ? tiles([tile(usd(x.total), 'Transfer tax on this sale', ''), tile(usd(x.seller), 'Usually paid by the seller', ''), tile(usd(x.buyer), 'Usually paid by the buyer', ''), tile(usd(x.local), 'Local part included', 'change it in the box above')]) + hint(NOTE[t[4]]) : empty('Pick a state and enter the price.');
      return top + card('All states', '', table(['State', 'State rate', 'State tax on this price', 'Note'], CODES.map(c => tr([(c === v.state ? '<b>' + c + '</b>' : c), '<span dir="ltr">' + esc(TT[c][0]) + '</span>', usd(r2(TT[c][1](price))), esc(NOTE[TT[c][4]])])))) +
        '<p class="p-hint"><a href="https://www.netsheet.org/transfer-tax/" target="_blank" rel="noopener noreferrer">Rates by county (netsheet.org)</a> · <a href="https://twinsunlandco.com/real-estate-transfer-tax-by-state/" target="_blank" rel="noopener noreferrer">State statute sources</a></p>';
    } });
})();
