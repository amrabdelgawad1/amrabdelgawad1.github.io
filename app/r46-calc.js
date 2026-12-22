// Round 46 of the plan (Dec 2 2026): calculator reports beside the Round 45 calculators, which stay as they are.
//   #offer     C9  Offer letter from numbers: a draft written from the figures typed on the page. Nothing is sent.
//   #accuracy  C11 Accuracy report: estimated ARV and repairs against the actual sale, deal by deal.
//   #compare   C12 Compare two deals: the rental numbers for two deals side by side.
//   #comps     C13 Land comps map: sold land plotted from latitude and longitude, with price per acre.
// Everything is kept on this device (localStorage, like Round 45). Nothing is written to the database, sent or paid.
// The Land and House calculators keep their numbers in their private file, so these reports do not read from it,
// and the encrypted Deal CRM is not touched.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { $, esc, usd, card, empty, f, opt, table, tr, page } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const load = (k, d) => { try { const v = JSON.parse(store(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => store(k, JSON.stringify(v));
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const r2 = x => Math.round(x * 100) / 100;
  const pct = x => (x == null || !isFinite(x)) ? '-' : (Math.round(x * 10) / 10).toFixed(1) + '%';
  const money = x => (x < 0 ? '-' : '') + usd(Math.abs(x));
  const tile = (v, l, s) => '<div class="px-tile"><b>' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const isoToday = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const longDate = s => { const x = new Date(String(s) + 'T12:00'); return s && !isNaN(x) ? x.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : ''; };
  const shortDate = s => { const x = new Date(String(s) + 'T12:00'); return s && !isNaN(x) ? x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-'; };
  const text = (name, v, extra) => '<input type="text" name="' + name + '" value="' + esc(v == null ? '' : v) + '"' + (extra || '') + '>';
  const num = (name, v) => '<input type="number" inputmode="decimal" name="' + name + '" value="' + esc(v == null ? '' : v) + '" step="any" min="0">';
  const date = (name, v) => '<input type="date" name="' + name + '" value="' + esc(v == null ? '' : v) + '">';
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
  const mix = (c1, c2, t) => {
    const a = [1, 3, 5].map(i => parseInt(c1.substr(i, 2), 16)), b = [1, 3, 5].map(i => parseInt(c2.substr(i, 2), 16));
    return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * t).toString(16).padStart(2, '0')).join('');
  };
  // Same amortization as Round 45 (which uses the Creative finance math when that file is loaded)
  const payment = (loan, ratePct, months) => {
    if (window.R28Calc && window.R28Calc.payment) return window.R28Calc.payment(loan, ratePct, months);
    if (loan <= 0 || months <= 0) return 0;
    const i = ratePct / 100 / 12; return r2(i ? loan * i / (1 - Math.pow(1 + i, -months)) : loan / months);
  };

  // ======================================================================
  // C9: #offer  Offer letter from numbers
  // ======================================================================
  V.offer = { title:'Offer letter from numbers', sec:'deals', open(el, ok){
    const body = page(el, 'Deals', 'Offer letter from numbers', 'Type the offer and get a written draft to review. Nothing is sent from here, and the draft is not a contract.');
    if (!ok()) return;
    const S = Object.assign({ buyer:'', seller:'', address:'', price:'', deposit:'', financing:'cash', loan:'', closing:'', inspect:10, expires:'', contact:'' }, load('r46-offer', {}));
    const letter = () => {
      const price = n(S.price); if (!price) return '';
      const seller = (S.seller || '').trim() || 'Seller', addr = (S.address || '').trim() || '[property address]';
      return ['Date: ' + longDate(isoToday()), 'To: ' + seller, '', 'Re: Offer for ' + addr, '', 'Dear ' + seller + ',', '',
        'I would like to offer ' + usd(price) + ' for ' + addr + '. The terms are below.', '',
        'Purchase price: ' + usd(price),
        'Earnest money deposit: ' + (n(S.deposit) ? usd(n(S.deposit)) : 'to be agreed'),
        'Payment: ' + (S.financing === 'loan' ? 'a loan of ' + (n(S.loan) ? usd(n(S.loan)) : '[loan amount]') : 'cash'),
        'Closing date: ' + (longDate(S.closing) || 'to be agreed'),
        'Inspection period: ' + (n(S.inspect) ? n(S.inspect) + ' days' : 'to be agreed'),
        'This offer is good until: ' + (longDate(S.expires) || 'to be agreed'), '',
        'This letter is a draft and is not a binding contract. Have a licensed attorney review the terms before it is sent.', '',
        'Sincerely,', (S.buyer || '').trim() || '[your name]', (S.contact || '').trim()].join('\n');
    };
    const out = () => {
      const L = letter();
      return L ? card('Offer letter draft', 'review before you use it',
        '<textarea class="r46-letter" id="r46Letter" readonly rows="18">' + esc(L) + '</textarea>' +
        '<div class="px-tools"><button type="button" class="p-btn" data-r46copy>Copy the letter</button><span class="p-hint" id="r46Copied" role="status"></span></div>')
        : empty('Enter the offer price to write the letter.');
    };
    body.innerHTML = '<section class="p-card r46-noprint"><form class="px-form" data-r46="offer" novalidate>' +
      f('Your name', text('buyer', S.buyer)) + f('Seller name', text('seller', S.seller)) + f('Property address', text('address', S.address)) +
      f('Offer price ($)', num('price', S.price)) + f('Earnest money ($)', num('deposit', S.deposit)) +
      f('Financing', '<select name="financing">' + opt('cash', 'Cash', S.financing === 'cash') + opt('loan', 'Loan', S.financing === 'loan') + '</select>') +
      f('Loan amount ($, if financed)', num('loan', S.loan)) + f('Closing date', date('closing', S.closing)) +
      f('Inspection period (days)', num('inspect', S.inspect)) + f('Offer good until', date('expires', S.expires)) +
      f('Contact phone or email', text('contact', S.contact)) +
      '</form></section><div id="r46Out">' + out() + '</div>' +
      '<p class="p-hint">Review the terms with your attorney before you send anything. This draft is not a binding offer.</p>';

    body.addEventListener('input', e => {
      if (!e.target.closest('[data-r46="offer"]') || !e.target.name) return;
      S[e.target.name] = e.target.value; put('r46-offer', S);
      const o = $('r46Out'); if (o) o.innerHTML = out();
    });
    body.addEventListener('click', e => {
      if (!e.target.closest('[data-r46copy]')) return;
      const t = $('r46Letter'), msg = $('r46Copied'); if (!t) return;
      const done = () => { if (msg) msg.textContent = 'Copied. Paste it into your own email.'; };
      if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, () => { t.select(); document.execCommand('copy'); done(); });
      else { t.select(); document.execCommand('copy'); done(); }
    });
  }};

  // ======================================================================
  // C11: #accuracy  Accuracy report
  // ======================================================================
  V.accuracy = { title:'Accuracy report', sec:'deals', open(el, ok){
    const body = page(el, 'Deals', 'Accuracy report', 'Estimated ARV and repairs against the actual sale, deal by deal. Saved on this device only.');
    if (!ok()) return;
    const calc = d => {
      const sold = n(d.sale) > 0, arv = n(d.arv), rep = n(d.rep), hasRep = d.actrep !== '' && d.actrep != null;
      const arvErr = sold ? r2(n(d.sale) - arv) : null, arvPct = sold && arv ? arvErr / arv * 100 : null;
      const repErr = hasRep ? r2(n(d.actrep) - rep) : null, repPct = repErr != null && rep ? repErr / rep * 100 : null;
      return { sold, arvErr, arvPct, repErr, repPct };
    };
    const draw = msg => {
      const list = load('r46-deals', []);
      const rows = list.map(d => ({ d, ...calc(d) }));
      const arvAll = rows.filter(r => r.arvPct != null), repAll = rows.filter(r => r.repPct != null);
      const absArv = mean(arvAll.map(r => Math.abs(r.arvPct))), absRep = mean(repAll.map(r => Math.abs(r.repPct)));
      const lean = mean(arvAll.map(r => r.arvPct));
      const leanTxt = lean == null ? '-' : Math.abs(lean) < 2 ? 'about right' : lean > 0 ? 'too low' : 'too high';
      body.innerHTML = '<section class="p-card r46-noprint"><form class="px-form" data-r46="acc" novalidate>' +
        f('Deal name', text('name', '', ' maxlength="120" required')) + f('Estimated ARV ($)', num('arv', '')) + f('Estimated repairs ($)', num('rep', '')) +
        f('Actual sale price ($, leave blank until sold)', num('sale', '')) + f('Actual repairs ($)', num('actrep', '')) + f('Sale date', date('sold', '')) +
        '<div class="px-tools"><button type="submit" class="p-btn">Save deal</button><span class="p-hint" role="status">' + esc(msg || '') + '</span></div></form></section>' +
        '<div class="px-tiles">' + tile(list.length, 'Deals saved') + tile(arvAll.length, 'Sold', 'deals with an actual sale') +
          tile(absArv == null ? '-' : pct(absArv), 'ARV off, on average', 'the size of the miss, either way') +
          tile(absRep == null ? '-' : pct(absRep), 'Repairs off, on average', 'the size of the miss, either way') +
          tile(leanTxt, 'ARV estimates', 'compared with the sales') + '</div>' +
        (list.length ? card('Deals', list.length + (list.length === 1 ? ' deal' : ' deals'),
          table(['Deal', 'Est. ARV', 'Actual sale', 'Difference', 'Off by', 'Est. repairs', 'Actual repairs', 'Difference', 'Off by', ''],
            rows.map(r => tr([esc(r.d.name), usd(n(r.d.arv)), r.sold ? usd(n(r.d.sale)) : 'not sold yet',
              r.arvErr == null ? '-' : money(r.arvErr), pct(r.arvPct), usd(n(r.d.rep)),
              r.repErr == null ? '-' : usd(n(r.d.actrep)), r.repErr == null ? '-' : money(r.repErr), pct(r.repPct),
              '<button type="button" class="p-btn is-ghost" data-r46del="' + esc(r.d.id) + '">Delete</button>'])))) : empty('No deals yet. Add one above.')) + (window.L4Accuracy ? window.L4Accuracy(list) : '');
    };
    draw('');

    body.addEventListener('submit', e => {
      if (!e.target.matches('[data-r46="acc"]')) return;
      e.preventDefault();
      const fd = new FormData(e.target), name = String(fd.get('name') || '').trim(), arv = n(fd.get('arv'));
      if (!name || !arv) { draw('Enter the deal name and the estimated ARV.'); return; }
      const list = load('r46-deals', []);
      list.push({ id: uid(), name, arv: String(arv), rep: String(n(fd.get('rep'))), sale: String(n(fd.get('sale'))),
        actrep: String(fd.get('actrep') || '').trim() === '' ? '' : String(n(fd.get('actrep'))), sold: String(fd.get('sold') || ''), saved: isoToday() });
      put('r46-deals', list); draw('Saved.');
    });
    body.addEventListener('click', e => {
      const d = e.target.closest('[data-r46del]'); if (!d) return;
      put('r46-deals', load('r46-deals', []).filter(x => x.id !== d.dataset.r46del)); draw('Deleted.');
    });
  }};

  // ======================================================================
  // C12: #compare  Compare two deals
  // ======================================================================
  const CMP = [['name','Deal name'], ['price','Purchase price ($)'], ['down','Cash down ($)'], ['rate','Loan rate (% a year)'], ['years','Loan term (years)'],
    ['rent','Rent a month ($)'], ['vac','Vacancy (% of rent)'], ['mgmt','Management (% of collected rent)'], ['taxins','Taxes and insurance a month ($)'],
    ['maint','Repairs and reserve a month ($)'], ['other','Other costs a month ($)']];
  const CMP_DEF = { name:'', price:150000, down:30000, rate:7, years:30, rent:1800, vac:8, mgmt:10, taxins:250, maint:150, other:0 };
  const CMP_ROWS = [['Purchase price','price',null,usd], ['Loan','loan',null,usd], ['Cash down','down',null,usd], ['Loan payment a month','pay','low',usd],
    ['Net operating income a year','noi','high',usd], ['Cash flow a month','cf','high',money], ['DSCR','dscr','high',v => v.toFixed(2)],
    ['Cap rate','cap','high',pct], ['Cash-on-cash','coc','high',pct]];
  // The same rental math as Round 45 (#rental); cash flow is shown a month here
  function metrics(v){
    const price = n(v.price), down = n(v.down), loan = Math.max(0, price - down), months = Math.round(n(v.years) * 12);
    if (!price || !months) return null;
    const pay = payment(loan, n(v.rate), months);
    const gross = n(v.rent) * 12, eff = gross * (1 - n(v.vac) / 100), mgmt = eff * n(v.mgmt) / 100;
    const fixed = (n(v.taxins) + n(v.maint) + n(v.other)) * 12, noi = eff - mgmt - fixed, ds = pay * 12, cf = noi - ds;
    return { price, down, loan, pay, noi, cf: cf / 12, dscr: ds ? noi / ds : null, cap: noi / price * 100, coc: down ? cf / down * 100 : null };
  }
  V.compare = { title:'Compare two deals', sec:'deals', open(el, ok){
    const body = page(el, 'Deals', 'Compare two deals', 'Two deals side by side with the rental numbers. Each deal keeps its own numbers on this device.');
    if (!ok()) return;
    const S = load('r46-compare', null) || { a: Object.assign({}, CMP_DEF, { name:'Deal A' }), b: Object.assign({}, CMP_DEF, { name:'Deal B', price:185000, down:40000, rent:2100 }) };
    const fields = side => CMP.map(([k, l]) => f(l, k === 'name' ? text(side + '_' + k, S[side][k]) : num(side + '_' + k, S[side][k]))).join('');
    const out = () => {
      const a = metrics(S.a), b = metrics(S.b);
      if (!a || !b) return empty('Enter the price and the loan term for both deals.');
      const na = (S.a.name || '').trim() || 'Deal A', nb = (S.b.name || '').trim() || 'Deal B';
      const rows = CMP_ROWS.map(([label, key, better, fmt]) => {
        const x = a[key], y = b[key];
        let win = '-';
        if (better && x != null && y != null) win = x === y ? 'Same' : ((better === 'high') === (x > y) ? na : nb);
        return tr([esc(label), x == null ? '-' : esc(fmt(x)), y == null ? '-' : esc(fmt(y)), esc(win)]);
      });
      return card('Side by side', esc(na + ' and ' + nb), table(['', na, nb, 'Better'], rows));
    };
    body.innerHTML = '<section class="p-card r46-noprint"><form class="px-form" data-r46="cmp" novalidate>' +
      '<fieldset class="r46-side"><legend>Deal A</legend>' + fields('a') + '</fieldset>' +
      '<fieldset class="r46-side"><legend>Deal B</legend>' + fields('b') + '</fieldset></form></section>' +
      '<div id="r46Cmp">' + out() + '</div>' +
      '<p class="p-hint">Rent and costs are estimates. "Better" marks the deal with the higher figure, or the lower loan payment.</p>';

    body.addEventListener('input', e => {
      const t = e.target; if (!t.closest('[data-r46="cmp"]') || !t.name || t.name.indexOf('_') < 0) return;
      const side = t.name.slice(0, t.name.indexOf('_')), key = t.name.slice(t.name.indexOf('_') + 1);
      if (!S[side]) return;
      S[side][key] = t.value; put('r46-compare', S);
      const o = $('r46Cmp'); if (o) o.innerHTML = out();
    });
  }};

  // ======================================================================
  // C13: #comps  Land comps map
  // ======================================================================
  const ppa = c => c.acres > 0 ? c.price / c.acres : null;
  // A dot map drawn from the coordinates: no street map is loaded, so the portal's security settings stay as they are
  function mapSvg(pts, vmin, vmax){
    const W = 600, H = 380, P = 36;
    let la0 = Math.min(...pts.map(c => c.lat)), la1 = Math.max(...pts.map(c => c.lat));
    let lo0 = Math.min(...pts.map(c => c.lon)), lo1 = Math.max(...pts.map(c => c.lon));
    if (la1 - la0 < 0.02) { la0 -= 0.01; la1 += 0.01; }
    if (lo1 - lo0 < 0.02) { lo0 -= 0.01; lo1 += 0.01; }
    const kx = Math.cos(((la0 + la1) / 2) * Math.PI / 180);
    const sc = Math.min((W - 2 * P) / ((lo1 - lo0) * kx), (H - 2 * P) / (la1 - la0));
    const cx = (lo0 + lo1) / 2, cy = (la0 + la1) / 2;
    const X = lo => W / 2 + (lo - cx) * kx * sc, Y = la => H / 2 - (la - cy) * sc;
    const dots = pts.map(c => {
      const t = vmax > vmin ? (c.ppa - vmin) / (vmax - vmin) : 0.5, col = mix('#C9A96E', '#E46BB0', t);
      const x = X(c.lon).toFixed(1), y = Y(c.lat).toFixed(1);
      return '<g><title>' + esc(c.name + ': ' + usd(c.ppa) + ' an acre') + '</title><circle cx="' + x + '" cy="' + y + '" r="8" fill="' + col + '" stroke="#0B0B0B" stroke-width="1.5"/>' +
        '<text x="' + (+x + 12) + '" y="' + (+y + 4) + '" font-size="12" fill="currentColor">' + esc(usd(c.ppa)) + '</text></g>';
    }).join('');
    return '<svg class="r46-map" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sold land plotted by location, colored by price per acre">' +
      '<rect x="0.5" y="0.5" width="' + (W - 1) + '" height="' + (H - 1) + '" fill="none" stroke="currentColor" stroke-opacity=".3"/>' + dots + '</svg>';
  }
  V.comps = { title:'Land comps map', sec:'deals', open(el, ok){
    const body = page(el, 'Deals', 'Land comps map', 'Sold land by location, with price per acre. Copy the latitude and longitude of each sale from any map app. Saved on this device only.');
    if (!ok()) return;
    const draw = msg => {
      const list = load('r46-comps', []).map(c => Object.assign({}, c, { ppa: ppa(c) })).filter(c => c.ppa != null);
      const pts = list.filter(c => isFinite(c.lat) && isFinite(c.lon));
      const vals = list.map(c => c.ppa);
      const vmin = vals.length ? Math.min(...vals) : 0, vmax = vals.length ? Math.max(...vals) : 0;
      body.innerHTML = '<section class="p-card r46-noprint"><form class="px-form" data-r46="comps" novalidate>' +
        f('Property or sale name', text('name', '', ' maxlength="120" required')) +
        f('Latitude', text('lat', '', ' inputmode="decimal" placeholder="32.12345"')) + f('Longitude', text('lon', '', ' inputmode="decimal" placeholder="-96.12345"')) +
        f('Acres', num('acres', '')) + f('Sale price ($)', num('price', '')) + f('Sold on', date('sold', '')) +
        '<div class="px-tools"><button type="submit" class="p-btn">Save sale</button><span class="p-hint" role="status">' + esc(msg || '') + '</span></div></form></section>' +
        '<div class="px-tiles">' + tile(list.length, 'Sales saved') +
          tile(vals.length ? usd(median(vals)) : '-', 'Median price per acre') +
          tile(vals.length ? usd(vmin) : '-', 'Lowest per acre') + tile(vals.length ? usd(vmax) : '-', 'Highest per acre') + '</div>' +
        (pts.length ? card('Map', pts.length + (pts.length === 1 ? ' sale plotted' : ' sales plotted'), mapSvg(pts, vmin, vmax) +
          '<p class="p-hint">Gold is the lowest price per acre and pink the highest. North is up. The dots come from the coordinates only; no street map is drawn.</p>') : '') +
        (list.length ? card('Sales', 'highest price per acre first',
          table(['Name', 'Acres', 'Sale price', 'Per acre', 'Sold', 'Latitude', 'Longitude', ''],
            list.slice().sort((a, b) => b.ppa - a.ppa).map(c => tr([esc(c.name), esc(String(c.acres)), usd(c.price), usd(c.ppa), shortDate(c.sold),
              isFinite(c.lat) ? esc(Number(c.lat).toFixed(5)) : '-', isFinite(c.lon) ? esc(Number(c.lon).toFixed(5)) : '-',
              '<button type="button" class="p-btn is-ghost" data-r46del="' + esc(c.id) + '">Delete</button>'])))) : empty('No sales yet. Add one above.'));
    };
    draw('');

    body.addEventListener('submit', e => {
      if (!e.target.matches('[data-r46="comps"]')) return;
      e.preventDefault();
      const fd = new FormData(e.target), name = String(fd.get('name') || '').trim();
      const lat = parseFloat(String(fd.get('lat') || '')), lon = parseFloat(String(fd.get('lon') || ''));
      const acres = n(fd.get('acres')), price = n(fd.get('price'));
      if (!name) { draw('Enter a name for the sale.'); return; }
      if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180)) { draw('Enter a latitude from -90 to 90 and a longitude from -180 to 180.'); return; }
      if (!(acres > 0) || !(price > 0)) { draw('Enter the acres and the sale price.'); return; }
      const list = load('r46-comps', []);
      list.push({ id: uid(), name, lat, lon, acres, price, sold: String(fd.get('sold') || '') });
      put('r46-comps', list); draw('Saved.');
    });
    body.addEventListener('click', e => {
      const d = e.target.closest('[data-r46del]'); if (!d) return;
      put('r46-comps', load('r46-comps', []).filter(x => x.id !== d.dataset.r46del)); draw('Deleted.');
    });
  }};
})();
