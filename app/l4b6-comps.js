// Lane 4 batch 6 (Dec 22 2026): buyer and investor calculators, comps tools and two helpers on every calculator.
//   #buyermax     the most a buyer can pay, from their numbers     #compimport  sold comps from a CSV, adjusted
//   #investorret  return for a buyer who rents and later sells     #photolist   repair photo checklist by room
//   #reservecalc  vacancy and repair reserve                       #compphotos  photos kept with each saved comp (owner)
//   #section8     HUD rent limit links by county                   #landheat    price per acre by county (owner)
// Calculators also get a notes box, and the seller facing ones an "explain the numbers" text (both wrap window.L4Hook).
// Saved records use research_items (owner only, RLS): kinds 'arv' (as before), 'land_comp' and 'comp_photo'.
(function(){
  'use strict';
  const PX = window.PX, L4 = window.L4Calc, L4T = window.L4Tools; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, isoDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const load = (k, d) => { try { const v = JSON.parse(store(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => store(k, JSON.stringify(v));
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const r2 = x => Math.round(x * 100) / 100;
  const money = x => (x < -0.004 ? '-' : '') + usd(Math.abs(x));
  const pct = x => (x == null || !isFinite(x)) ? '-' : (Math.round(x * 10) / 10).toFixed(1) + '%';
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const tile = (v, l, s) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = list => '<div class="px-tiles">' + list.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const lines = (title, rows) => card(title, '', table(['Line', 'Amount'], rows.map(([l, a]) => tr([esc(l), ltr(money(r2(a)))]))));
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
  const ST = 'AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY'.split(' ');
  const stateChoices = [['', 'Pick a state']].concat(ST.map(s => [s, s]));
  const cty = s => String(s || '').toLowerCase().replace(/\./g, '').replace(/\s+(county|parish|borough|census area|municipality|city and borough)$/, '').replace(/\s+/g, ' ').trim();
  const cap = s => String(s || '').replace(/\b[a-z]/g, c => c.toUpperCase());
  const link = (href, label) => '<a class="p-btn is-ghost" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';
  const loadErr = () => '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>';
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const day = d => d ? fmtDay(String(d).slice(0, 10) + 'T12:00', { month:'short', day:'numeric', year:'numeric' }) : '-';
  // Removing takes two taps
  const sure = b => { if (b.dataset.sure === '1') return true; b.dataset.sure = '1'; b.textContent = 'Tap again to remove'; return false; };

  // ======================================================================
  // Calculators
  // ======================================================================
  if (L4 && L4.make) {
    const add = (key, title, listText, o) => { L4.pages.push([key, title, listText]); L4.make(Object.assign({ key }, o)); };

    add('buyermax', 'Buyer max price', 'The most a flipper or a landlord can pay you.', {
      sub:'Work backwards from what your buyer needs to earn to the most they can pay.',
      defaults:{ arv:200000, rep:30000, profit:15, buy:2, sell:8, months:5, monthly:600, loan:80, rate:11, rent:1700, exp:40, cap:9, price:'' },
      fields:[{ legend:'The house', fields:[['arv','ARV, value after repairs ($)'],['rep','Repairs ($)'],['buy','Buyer closing costs (% of price)'],['price','Your asking price ($, optional)']] },
        { legend:'A flipper', fields:[['profit','Profit they need (% of ARV)'],['sell','Selling costs (% of ARV)'],['months','Months held'],['monthly','Holding costs a month ($)'],['loan','Loan (% of price)'],['rate','Loan rate (% a year)']] },
        { legend:'A landlord', fields:[['rent','Rent a month ($)'],['exp','Expenses and vacancy (% of rent)'],['cap','Cap rate they want (%)']] }],
      note:'Ask each buyer for their own numbers. These starting figures are only rules of thumb.',
      calc(v){
        const arv = n(v.arv), rep = n(v.rep), buy = n(v.buy) / 100; if (!arv) return empty('Enter the ARV.');
        const flip = (arv * (1 - n(v.sell) / 100 - n(v.profit) / 100) - rep - n(v.months) * n(v.monthly)) / (1 + buy + n(v.loan) / 100 * n(v.rate) / 1200 * n(v.months));
        const noi = n(v.rent) * 12 * (1 - n(v.exp) / 100), hold = n(v.cap) ? (noi / (n(v.cap) / 100) - rep) / (1 + buy) : 0;
        const fmax = Math.max(0, Math.floor(flip)), lmax = Math.max(0, Math.floor(hold)), price = n(v.price), best = Math.max(fmax, lmax);
        return tiles([tile(usd(fmax), 'Flipper can pay up to', ''), tile(usd(lmax), 'Landlord can pay up to', ''), tile(price ? money(best - price) : '-', 'Room above your price', 'for the stronger buyer')]) +
          (price && price > best ? hint('Your asking price is above what these numbers support.') : '');
      } });

    add('investorret', 'Investor return', 'Cash in, cash flow and total return for your buyer.', {
      sub:'What a buyer who rents the house and later sells it could earn. Print it for a buyer page.',
      defaults:{ price:130000, rep:20000, closing:4000, arv:190000, down:25, rate:7.5, years:30, rent:1650, vac:7, exp:550, grow:3, hold:5, sell:8 },
      fields:[{ legend:'Buying', fields:[['price','Price ($)'],['rep','Repairs ($)'],['closing','Closing costs ($)'],['arv','Value after repairs ($)'],['down','Down payment (% of price)'],['rate','Loan rate (% a year)'],['years','Loan years']] },
        { legend:'Renting and selling', fields:[['rent','Rent a month ($)'],['vac','Vacancy (% of rent)'],['exp','Other costs a month ($)'],['grow','Yearly value growth (%)'],['hold','Years before selling'],['sell','Selling costs (%)']] }],
      note:'An illustration, not a promise. Rent, repairs, value growth and loan terms can all differ. Taxes on income and sale are not included.',
      calc(v){
        const price = n(v.price), hold = Math.min(40, Math.round(n(v.hold))); if (!price || !hold) return empty('Enter the price and the years.');
        const loan = price * (1 - Math.min(100, n(v.down)) / 100), months = Math.round(n(v.years) * 12), pay = loan > 0 && months ? window.R28Calc.payment(loan, n(v.rate), months) : 0;
        const rows = loan > 0 && months ? window.R28Calc.schedule(loan, n(v.rate), months, hold * 12) : [], owed = hold * 12 >= months ? 0 : rows.length ? rows[rows.length - 1].bal : 0;
        const noi = (n(v.rent) * (1 - n(v.vac) / 100) - n(v.exp)) * 12, flow = r2(noi - pay * 12), cash = price - loan + n(v.closing) + n(v.rep);
        const sale = n(v.arv) * Math.pow(1 + n(v.grow) / 100, hold), proceeds = sale * (1 - n(v.sell) / 100) - owed;
        const flows = r2(rows.length ? noi * hold - pay * Math.min(hold * 12, months) : noi * hold), profit = r2(flows + proceeds - cash), mult = cash > 0 ? (cash + profit) / cash : null;
        return tiles([tile(money(cash), 'Cash to put in', ''), tile(money(r2(flow / 12)), 'Cash flow a month', 'after the loan'), tile(cash > 0 ? pct(flow / cash * 100) : '-', 'Cash on cash', 'first year'),
            tile(money(profit), 'Total profit', 'cash flow and sale'), tile(mult != null && mult > 0 ? pct((Math.pow(mult, 1 / hold) - 1) * 100) : '-', 'Return a year', 'simple compound estimate')]) +
          lines('Over the whole time', [['Cash flow', flows], ['Sale price', sale], ['Selling costs', -sale * n(v.sell) / 100], ['Loan still owed', -owed], ['Cash put in', -cash], ['Total profit', profit]]);
      } });

    add('reservecalc', 'Vacancy and repair reserve', 'What to set aside from the rent each month.', {
      sub:'A monthly reserve from turnovers and the big items that wear out.',
      defaults:{ rent:1500, every:2, empty:1.5, turn:1200, items:'Roof, 9000, 22\nHVAC, 6500, 15\nWater heater, 1400, 10\nAppliances, 3000, 10\nFlooring, 4000, 8\nExterior paint, 4500, 8' },
      fields:[['rent','Rent a month ($)'],['every','Years between tenants'],['empty','Empty months at each change'],['turn','Cleaning, paint and leasing at each change ($)'],['items','Big items, one per line: name, replacement cost, years it lasts','area']],
      note:'Starting figures are placeholders. Use the age of each item and local prices.',
      calc(v){
        const rent = n(v.rent), every = n(v.every); if (!rent || !every) return empty('Enter the rent and the years between tenants.');
        const items = String(v.items || '').split('\n').map(l => l.split(',').map(x => x.trim())).filter(p => p.length >= 3).slice(0, 60).map(p => ({ name:p.slice(0, -2).join(', '), cost:n(p[p.length - 2]), life:n(p[p.length - 1]) })).filter(i => i.life > 0);
        const vac = rent * n(v.empty) / (every * 12), turn = n(v.turn) / (every * 12), big = items.reduce((a, i) => a + i.cost / (i.life * 12), 0), total = vac + turn + big;
        return tiles([tile(usd(r2(total)), 'Set aside a month', ''), tile(pct(total / rent * 100), 'Of the rent', ''), tile(usd(r2(total * 12)), 'A year', '')]) +
          lines('A month', [['Empty months', vac], ['Turnover costs', turn]].concat(items.map(i => [i.name, i.cost / (i.life * 12)])).concat([['Total', total]]));
      } });

    add('section8', 'Section 8 rent limits', 'HUD rent limit and housing authority links by county.', {
      sub:'Open the official rent limits for a county, then compare them with your rent.',
      defaults:{ state:'', county:'', fmr:'', standard:100, utility:'', rent:'' },
      fields:[['state','State','select',stateChoices],['county','County','text'],['fmr','Fair market rent you found ($)'],['standard','Local payment standard (% of fair market rent)'],['utility','Utility allowance if the tenant pays ($)'],['rent','Rent you want ($)']],
      note:'The housing authority sets the payment standard and approves each rent as reasonable. Confirm with them before you count on a number.',
      calc(v){
        const q = [v.county ? cap(cty(v.county)) + ' County' : '', v.state].filter(Boolean).join(' ');
        const links = card('Official sources', '', '<div class="px-tools">' + link('https://www.huduser.gov/portal/datasets/fmr.html', 'HUD fair market rents') +
          link('https://www.huduser.gov/portal/datasets/fmr/smallarea/index.html', 'Rents by ZIP (small area)') + link('https://www.hud.gov/contactus/public-housing-contacts', 'Housing authority contacts') +
          (v.state && v.county ? link('https://www.google.com/search?q=' + encodeURIComponent(q + ' housing authority voucher payment standards'), 'Search payment standards') : '') + '</div>');
        const fmr = n(v.fmr); if (!fmr) return links + hint('Type the fair market rent for the bedroom count to compare.');
        const limit = r2(fmr * n(v.standard) / 100 - n(v.utility)), rent = n(v.rent);
        return tiles([tile(usd(limit), 'Likely rent ceiling', 'payment standard minus utilities'), tile(rent ? money(r2(rent - limit)) : '-', 'Your rent above the ceiling', '')]) + links;
      } });
  }

  // ======================================================================
  // Comps from a CSV
  // ======================================================================
  const csvCells = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out.map(x => x.trim()); };
  const ALIAS = { address:['address', 'street', 'street address', 'name', 'property'], price:['sold price', 'sale price', 'close price', 'closed price', 'price'], sqft:['sqft', 'sq ft', 'square feet', 'living area', 'size'],
    year:['year built', 'year'], beds:['beds', 'bedrooms', 'bd'], baths:['baths', 'bathrooms', 'ba'], miles:['miles', 'distance'], sold:['sold date', 'sale date', 'close date', 'date'], cond:['condition'],
    acres:['acres', 'lot acres', 'acreage'], state:['state'], county:['county'] };
  const isoDate = s => { let m = String(s || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), y, mo, d; if (m) [, y, mo, d] = m; else { m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (!m) return ''; mo = m[1]; d = m[2]; y = m[3].length === 2 ? '20' + m[3] : m[3]; } return +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= 31 ? y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0') : ''; };
  function parseComps(text){
    const rows = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()); if (rows.length < 2) return [];
    const head = csvCells(rows[0]).map(h => h.toLowerCase().replace(/[_($)]+/g, ' ').replace(/\s+/g, ' ').trim());
    const at = {}; Object.entries(ALIAS).forEach(([k, names]) => { const hit = names.find(x => head.includes(x)); if (hit) at[k] = head.indexOf(hit); });
    if (at.price == null) return [];
    return rows.slice(1, 501).map(l => { const c = csvCells(l), o = {}; Object.entries(at).forEach(([k, i]) => { o[k] = c[i] || ''; }); ['price', 'sqft', 'acres', 'miles'].forEach(k => { if (o[k]) o[k] = String(n(o[k])); }); o.sold = isoDate(o.sold); return o; }).filter(o => n(o.price) > 0);
  }
  window.L4Comps = { parseComps };
  const ADJ = { sizePct:50, perYear:500, perCond:12, perBed:5000, perBath:4000, perMonth:0 };

  if (L4 && L4.pages) L4.pages.push(['compimport', 'Import comps from CSV', 'Sold comps from a file, adjusted for you.'], ['photolist', 'Repair photo checklist', 'The photos to take in each room.']);

  V.compimport = { title:'Import comps from CSV', sec:'deals', async open(el, ok){
    const body = page(el, 'Deals', 'Import comps from CSV', 'Paste or choose a CSV of sold comps. House comps are adjusted to your house. Land sales feed the price per acre page.');
    if (!ok()) return;
    const S = { mode:'house', text:'', name:'', state:'', county:'', subject:{ sqft:1400, year:1985, beds:3, baths:2, cond:'4' } };
    const adj = Object.assign({}, ADJ, (load('l4-arv', {}) || {}).adj || {});
    let comps = [];
    const houseComps = () => comps.filter(c => c.sqft || !c.acres).slice(0, 40).map(c => ({ use:true, address:String(c.address || '').slice(0, 120), price:c.price, sqft:c.sqft || '', year:c.year || '', beds:c.beds || '', baths:c.baths || '', cond:/^[1-5]$/.test(c.cond) ? c.cond : '3', miles:c.miles || '', sold:c.sold || '' }));
    const landRows = () => comps.map(c => ({ address:String(c.address || '').slice(0, 120), state:String(c.state || S.state).toUpperCase().slice(0, 2), county:cty(c.county || S.county).slice(0, 80), acres:n(c.acres), price:n(c.price), sold:c.sold || '' }))
      .filter(c => c.acres > 0 && ST.includes(c.state) && c.county);
    const results = () => {
      if (!comps.length) return empty(S.text.trim() ? 'No sold prices were found. The first line must name the columns, with one called price.' : 'Paste a file or choose one.');
      if (S.mode === 'land') {
        const rows = landRows(), skip = comps.length - rows.length;
        return (skip ? hint('Rows without acres, state or county were left out.') : '') + (rows.length ? tiles([tile(String(rows.length), 'Land sales read', ''), tile(usd(Math.round(median(rows.map(r => r.price / r.acres)))), 'Middle price per acre', '')]) +
          card('Sales', '', table(['Sale', 'County', 'Acres', 'Price', 'Per acre'], rows.slice(0, 100).map(r => tr([esc(r.address) || '-', esc(cap(r.county) + ', ' + r.state), ltr(String(r.acres)), ltr(usd(r.price)), ltr(usd(Math.round(r.price / r.acres)))])))) : empty('No usable land sales.'));
      }
      const R = window.L4Research; if (!R) return empty('The comps tool did not load. Reload the page.');
      const used = houseComps().map(c => ({ c, a:R.adjust(S.subject, c, adj) })).filter(x => x.a), vals = used.map(x => x.a.value), score = R.confidence(S.subject, used.map(x => Object.assign({ c:x.c }, x.a)));
      if (!used.length) return empty('No usable comps.');
      return tiles([tile(usd(Math.round(Math.min(...vals))), 'Low', ''), tile(usd(Math.round(median(vals))), 'ARV, middle value', ''), tile(usd(Math.round(Math.max(...vals))), 'High', ''), tile(score.score + ' / 100', 'Confidence', '')]) +
        card('Adjusted comps', '', table(['Comp', 'Sold price', 'Adjustment', 'Adjusted'], used.map((x, i) => tr([esc(x.c.address) || ltr('#' + (i + 1)), ltr(usd(n(x.c.price))), ltr((x.a.adj < 0 ? '-' : '+') + usd(Math.abs(Math.round(x.a.adj)))), ltr(usd(Math.round(x.a.value)))])))) +
        (comps.length > 40 ? hint('Only the first 40 comps are used.') : '');
    };
    const num = (k, l) => f(l, '<input type="number" step="any" min="0" data-c6subject name="' + k + '" value="' + esc(S.subject[k]) + '">');
    const draw = () => {
      body.innerHTML = '<section class="p-card l4-noprint"><div class="px-form">' + f('Kind of comps', '<select data-c6mode>' + [['house', 'Houses'], ['land', 'Land']].map(([v, l]) => opt(v, l, S.mode === v)).join('') + '</select>') +
        (S.mode === 'house' ? num('sqft', 'Your house size (sq ft)') + num('year', 'Year built') + num('beds', 'Bedrooms') + num('baths', 'Bathrooms') + f('Condition after repairs (1 rough to 5 like new)', '<input type="number" min="1" max="5" data-c6subject name="cond" value="' + esc(S.subject.cond) + '">')
          : f('State, if the file has none', '<select data-c6field name="state">' + stateChoices.map(([v, l]) => opt(v, l, S.state === v)).join('') + '</select>') + f('County, if the file has none', '<input type="text" data-c6field name="county" maxlength="80" value="' + esc(S.county) + '">')) +
        f('CSV file', '<input type="file" data-c6file accept=".csv,text/csv">') + f('Or paste the file here', '<textarea data-c6field name="text" rows="6" dir="ltr" placeholder="address,price,sqft,year built,beds,baths,sold date">' + esc(S.text) + '</textarea>', 'px-wide') + '</div></section>' +
        '<div data-c6res>' + results() + '</div>' +
        (isOwner() ? '<section class="p-card l4-noprint">' + (S.mode === 'house' ? '<div class="px-form">' + f('Name this comp set', '<input type="text" data-c6field name="name" maxlength="120" value="' + esc(S.name) + '">') + '</div>' : '') +
          '<div class="px-tools">' + btn('data-c6save', S.mode === 'house' ? 'Save comp set' : 'Save land sales') + '<a class="p-btn is-ghost" href="#' + (S.mode === 'house' ? 'arvcomps' : 'landheat') + '">' + esc(S.mode === 'house' ? 'Open the comps picker' : 'Price per acre by county') + '</a><span class="p-hint" role="status" data-c6msg></span></div></section>' : '');
    };
    const redo = () => { const r = body.querySelector('[data-c6res]'), h = results(); if (r && r.innerHTML !== h) r.innerHTML = h; };
    draw();
    body.addEventListener('input', e => { const t = e.target; if (t.matches('[data-c6subject]')) S.subject[t.name] = t.value; else if (t.matches('[data-c6field]')) { S[t.name] = t.value; if (t.name === 'text') comps = parseComps(S.text); } else return; redo(); });
    body.addEventListener('change', async e => {
      const t = e.target;
      if (t.matches('[data-c6mode]')) { S.mode = t.value; draw(); return; }
      if (!t.matches('[data-c6file]') || !t.files[0]) return;
      if (t.files[0].size > 1e6) { body.querySelector('[data-c6res]').innerHTML = empty('That file is too large. Keep it under 1 MB.'); return; }
      const text = await t.files[0].text(); if (!ok()) return;
      S.text = text; comps = parseComps(text); draw();
    });
    on(body, 'click', '[data-c6save]', async (e, b) => {
      const msg = body.querySelector('[data-c6msg]'), say = m => { msg.textContent = m; };
      let r;
      if (S.mode === 'house') {
        const list = houseComps(); if (!list.length) return say('Add comps first.'); if (!S.name.trim()) return say('Name the set first.');
        b.disabled = true;
        r = await safe(db().from('research_items').upsert({ kind:'arv', ukey:S.name.trim().toLowerCase(), name:S.name.trim(), on_date:isoDay(new Date()), data:{ subject:S.subject, comps:list, adj } }, { onConflict:'kind,ukey' }));
      } else {
        const seen = new Map(); landRows().forEach(c => { const ukey = [c.state, c.county, c.address.toLowerCase(), c.acres, c.price, c.sold].join('|').slice(0, 300);
          seen.set(ukey, { kind:'land_comp', ukey, state:c.state, county:c.county, name:c.address || null, on_date:c.sold || isoDay(new Date()), data:{ acres:c.acres, price:c.price, sold:c.sold } }); });
        if (!seen.size) return say('No usable land sales.');
        b.disabled = true;
        r = await safe(db().from('research_items').upsert([...seen.values()], { onConflict:'kind,ukey' }));
      }
      if (!ok()) return; b.disabled = false; say(r.error ? 'Could not save. Try again.' : 'Saved.');
    });
  }};

  // ======================================================================
  // Repair photo checklist
  // ======================================================================
  const SHOTS = [['Front and street', ['Front of the house', 'Street in both directions', 'Driveway']], ['Outside', ['Each side and the back', 'Roof from two corners', 'Gutters and siding damage', 'Foundation cracks']],
    ['Kitchen', ['Whole room', 'Cabinets and counters', 'Appliances', 'Under the sink']], ['Bathrooms', ['Whole room', 'Tub or shower', 'Floor around the toilet', 'Under the sink']],
    ['Living areas and bedrooms', ['Each room from two corners', 'Floors', 'Ceiling stains', 'Windows']], ['Systems', ['Electrical panel, door open', 'Water heater and its label', 'Heating and cooling units and labels', 'Visible plumbing']],
    ['Below and above', ['Basement or crawl space', 'Attic', 'Signs of water or pests']]];
  V.photolist = { title:'Repair photo checklist', sec:'deals', async open(el, ok){
    const body = page(el, 'Deals', 'Repair photo checklist', 'The photos to take at a walkthrough, room by room. Ticks are kept on this device for each property.');
    if (!ok()) return;
    let all = load('l4-photolist', {}) || {}, name = store('l4-photolist-last') || '';
    const draw = () => {
      const done = all[name.trim().toLowerCase()] || {}, total = SHOTS.reduce((a, s) => a + s[1].length, 0), got = Object.values(done).filter(Boolean).length;
      body.innerHTML = '<section class="p-card"><div class="px-form">' + f('Property', '<input type="text" data-c6name maxlength="120" value="' + esc(name) + '">') + '</div><p class="p-hint" role="status"><span dir="ltr" data-c6count>' + got + ' / ' + total + '</span> <span>' + esc('photos taken') + '</span></p></section>' +
        SHOTS.map(([room, shots], i) => '<section class="p-card"><h3>' + esc(room) + '</h3>' + shots.map((s, j) => '<label class="l4-check"><input type="checkbox" data-c6shot="' + i + '.' + j + '"' + (done[i + '.' + j] ? ' checked' : '') + '> <span>' + esc(s) + '</span></label>').join('') + '</section>').join('') +
        '<div class="px-tools l4-noprint">' + btn('data-c6print', 'Print or save as PDF') + btn('data-c6clear', 'Clear the ticks', true) + '</div>' + hint('Ask the owner before you photograph inside, and keep people and personal papers out of the frame.');
    };
    draw();
    body.addEventListener('change', e => {
      const t = e.target;
      if (t.matches('[data-c6name]')) { name = t.value; store('l4-photolist-last', name); draw(); return; }
      if (!t.dataset.c6shot) return;
      const k = name.trim().toLowerCase(); (all[k] = all[k] || {})[t.dataset.c6shot] = t.checked; put('l4-photolist', all);
      const count = body.querySelector('[data-c6count]'); count.textContent = count.textContent.replace(/^\d+/, Object.values(all[k]).filter(Boolean).length);
    });
    on(body, 'click', '[data-c6print]', () => window.print());
    on(body, 'click', '[data-c6clear]', () => { delete all[name.trim().toLowerCase()]; put('l4-photolist', all); draw(); });
  }};

  // ======================================================================
  // Owner tools: price per acre by county, and comp photos
  // ======================================================================
  if (L4T) {
    const tool = (key, title, listText, sub, open) => { L4T.pages.push([key, title, listText, 'owner']); L4T.make(key, sub, open); };

    tool('landheat', 'Price per acre by county', 'Your land sales and imported comps, shaded by price.', 'Your sold land deals and imported land comps, grouped by county. Darker means a higher price per acre.', async (box, ok, reload) => {
      const [saved, dl] = await Promise.all([L4T.list('land_comp', 1000), L4T.deals()]); if (!ok()) return;
      if (saved.error || dl.error) { box.innerHTML = loadErr(); return; }
      const sales = saved.rows.map(r => ({ state:r.state, county:cty(r.county), acres:n(r.data.acres), price:n(r.data.price) }))
        .concat(dl.rows.filter(d => d.kind === 'land').map(d => ({ state:d.state, county:cty(d.county), acres:n(d.acreage), price:n(d.sold) || n(d.paid) })))
        .filter(s => s.state && s.county && s.acres > 0 && s.price > 0);
      const groups = new Map(); sales.forEach(s => { const k = s.state + '|' + s.county; (groups.get(k) || groups.set(k, []).get(k)).push(s.price / s.acres); });
      const rows = [...groups].map(([k, v]) => { const [state, county] = k.split('|'); return { state, county, mid:median(v), count:v.length }; }).sort((a, b) => a.state.localeCompare(b.state) || b.mid - a.mid);
      const max = Math.max(1, ...rows.map(r => r.mid));
      box.innerHTML = (rows.length ? [...new Set(rows.map(r => r.state))].map(st => card(st, '', '<div class="l4-heat">' + rows.filter(r => r.state === st).map(r =>
          '<div style="background:color-mix(in srgb, var(--p-accent) ' + Math.round(8 + 37 * r.mid / max) + '%, var(--p-card))"><b>' + esc(cap(r.county)) + '</b><span dir="ltr">' + usd(Math.round(r.mid)) + '</span><small><span>' + esc('Sales') + '</span> <span dir="ltr">' + r.count + '</span></small></div>').join('') + '</div>')).join('')
          : empty('No land sales with a county, acres and a price yet. Import some, or close a land deal.')) +
        '<div class="px-tools"><a class="p-btn" href="#compimport">' + esc('Import comps from CSV') + '</a></div>' +
        (saved.rows.length ? '<details class="p-card"><summary>' + esc('Imported land sales') + '</summary>' + table(['Sale', 'County', 'Sold', 'Price', ''], saved.rows.slice(0, 200).map(r => tr([esc(r.name) || '-', esc(cap(r.county) + ', ' + r.state), ltr(day(r.data.sold)), ltr(usd(n(r.data.price))), btn('data-c6del="' + esc(r.id) + '"', 'Remove', true)]))) + '</details>' : '');
      on(box, 'click', '[data-c6del]', async (e, b) => { if (!sure(b)) return; b.disabled = true; const r = await L4T.drop(b.dataset.c6del); if (!ok()) return; if (r.error) { b.disabled = false; b.textContent = 'Could not remove'; return; } reload(); });
    });

    const MAX_PHOTOS = 200;
    // Shrinks a picture until it fits in one small database row
    async function shrink(file){
      const bmp = await createImageBitmap(file);
      for (const [side, q] of [[720, 0.7], [640, 0.6], [520, 0.55], [400, 0.5]]) {
        const s = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        const out = c.toDataURL('image/jpeg', q); if (out.length < 80000) return out;
      }
      return null;
    }
    tool('compphotos', 'Comp photos', 'Keep photos with each saved comp.', 'Pick a saved comp set and add a photo to each sale. Photos are shrunk before saving.', async (box, ok, reload) => {
      const [sets, photos] = await Promise.all([L4T.list('arv', 100), L4T.list('comp_photo', MAX_PHOTOS)]); if (!ok()) return;
      if (sets.error || photos.error) { box.innerHTML = loadErr(); return; }
      if (!sets.rows.length) { box.innerHTML = empty('No saved comp sets yet.') + '<div class="px-tools"><a class="p-btn" href="#compimport">' + esc('Import comps from CSV') + '</a><a class="p-btn is-ghost" href="#arvcomps">' + esc('Open the comps picker') + '</a></div>'; return; }
      let pick = store('l4-photoset'); if (!sets.rows.some(s => s.ukey === pick)) pick = sets.rows[0].ukey;
      const set = sets.rows.find(s => s.ukey === pick);
      // A comp is known by its address and sold price, so reordering the set keeps its photos
      const idOf = c => (String(c.address || '').trim().toLowerCase() + '|' + n(c.price)).slice(0, 200);
      const comps = (set.data.comps || []).filter(c => n(c.price) > 0);
      box.innerHTML = '<section class="p-card"><div class="px-form">' + f('Comp set', '<select data-c6set>' + sets.rows.map(s => opt(s.ukey, s.name, s.ukey === pick)).join('') + '</select>') + '</div><p class="p-hint" role="status" data-c6msg></p></section>' +
        comps.map((c, i) => { const mine = photos.rows.filter(p => p.data.set === pick && p.data.comp === idOf(c));
          return '<section class="p-card"><h3>' + (esc(c.address) || ltr('#' + (i + 1))) + '</h3><p class="p-hint">' + ltr(usd(n(c.price))) + '</p><div class="l4-photos">' + mine.map(p => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.data.img) ? '<figure><img src="' + p.data.img + '" alt="' + esc('Comp photo') + '">' + btn('data-c6del="' + esc(p.id) + '"', 'Remove', true) + '</figure>' : '').join('') + '</div>' +
            f('Add a photo', '<input type="file" accept="image/*" data-c6photo="' + i + '">') + '</section>'; }).join('');
      box.querySelector('[data-c6set]').addEventListener('change', e => { store('l4-photoset', e.target.value); reload(); });
      box.addEventListener('change', async e => {
        const t = e.target; if (t.dataset.c6photo == null || !t.files[0]) return;
        const msg = box.querySelector('[data-c6msg]'), say = m => { msg.textContent = m; msg.scrollIntoView({ block:'nearest' }); };
        if (photos.rows.length >= MAX_PHOTOS) return say('The photo limit is reached. Remove some first.');
        say('Saving...');
        let img = null; try { img = await shrink(t.files[0]); } catch (x) {}
        if (!ok()) return;
        if (!img) return say('That picture could not be read.');
        const r = await L4T.save({ kind:'comp_photo', name:set.name, on_date:isoDay(new Date()), data:{ set:pick, comp:idOf(comps[+t.dataset.c6photo]), img } });
        if (!ok()) return;
        if (r.error) return say('Could not save. Try again.');
        reload();
      });
      on(box, 'click', '[data-c6del]', async (e, b) => { if (!sure(b)) return; b.disabled = true; const r = await L4T.drop(b.dataset.c6del); if (!ok()) return; if (r.error) { b.disabled = false; b.textContent = 'Could not remove'; return; } reload(); });
    });
  }

  // ======================================================================
  // On every calculator: a notes box, and for seller facing ones a plain text to read out or send yourself
  // ======================================================================
  const SELLER = {
    netsheet:'This compares what you would walk away with from a cash offer and from listing with an agent.',
    sellercompare:'This compares getting cash now with being paid over time.',
    closecost:'These are the closing costs we expect on this sale.',
    transfertax:'This is the transfer tax we expect on this sale.',
    closedate:'This is when we expect to close, based on the steps the title company has to finish.',
    taxjump:'This is how the yearly property tax bill could change after a sale.',
    vacutil:'This is what it costs to keep the utilities on while the house is empty.'
  };
  const explain = (key, out) => {
    const rows = [...out.querySelectorAll('.px-tile')].map(x => [x.querySelector(':scope > span').textContent.trim(), x.querySelector('b').textContent.trim()]).filter(r => r[1] && r[1] !== '-');
    if (!rows.length) return '';
    return SELLER[key] + '\n\n' + rows.map(([l, v]) => l + ': ' + v).join('\n') + '\n\nThese are estimates, not a promise, and not legal or tax advice. The title company gives the final figures.';
  };
  function extras(h){
    if (h.body.querySelector('[data-l4extra]')) return;
    const box = document.createElement('section'); box.className = 'p-card'; box.setAttribute('data-l4extra', '');
    const note = store('l4-note-' + h.key) || '';
    box.innerHTML = f('Notes on your assumptions', '<textarea data-c6note rows="3" dir="auto" maxlength="2000">' + esc(note) + '</textarea>') +
      (SELLER[h.key] ? '<div class="px-tools l4-noprint">' + btn('data-c6explain', 'Explain the numbers for the seller', true) + '<span class="p-hint" role="status" data-c6xmsg></span></div><textarea data-c6text rows="10" dir="ltr" lang="en" data-no-ar hidden></textarea>' : '');
    h.out.after(box);
    box.querySelector('[data-c6note]').addEventListener('input', e => store('l4-note-' + h.key, e.target.value));
    const go = box.querySelector('[data-c6explain]');
    if (go) go.addEventListener('click', async () => {
      const area = box.querySelector('[data-c6text]'), msg = box.querySelector('[data-c6xmsg]'), text = explain(h.key, h.out);
      if (!text) { msg.textContent = 'There is no result to explain yet.'; return; }
      area.hidden = false; area.value = text;
      try { await navigator.clipboard.writeText(text); msg.textContent = 'Copied. Read it over before you use it.'; }
      catch (x) { msg.textContent = 'Select the text to copy it.'; }
    });
  }
  const before = window.L4Hook;
  window.L4Hook = h => { if (before) before(h); extras(h); };
})();
