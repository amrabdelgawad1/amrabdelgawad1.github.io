// Plan C10 (Dec 12 2026): County market page, free version. #market in the Deals menu (owner only).
// No paid data service. Amr downloads the free county file from Realtor.com's research data page
// (Inventory, County, the current month CSV) or Redfin's Data Center county market tracker (.tsv or .tsv.gz),
// and imports it here. The file is read in this browser; one row per county and month is kept:
// median days on market, median price per square foot, median listing price and active listings.
// Cash sale share has no free county source, so it is typed in per county (from county records or a title
// company) and imports never change it. Counties in his open deals are marked.
// Database (migration c10_county_market): county_market and county_cash, owner only, RLS on.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, usd, card, empty, f, opt, table, tr, page, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const KEEP_MONTHS = 13, MAX_ROWS = 60000;
  const ST = 'AL;AK;AZ;AR;CA;CO;CT;DE;DC;FL;GA;HI;ID;IL;IN;IA;KS;KY;LA;ME;MD;MA;MI;MN;MS;MO;MT;NE;NV;NH;NJ;NM;NY;NC;ND;OH;OK;OR;PA;RI;SC;SD;TN;TX;UT;VT;VA;WA;WV;WI;WY'.split(';');
  const NAMES = 'alabama;alaska;arizona;arkansas;california;colorado;connecticut;delaware;district of columbia;florida;georgia;hawaii;idaho;illinois;indiana;iowa;kansas;kentucky;louisiana;maine;maryland;massachusetts;michigan;minnesota;mississippi;missouri;montana;nebraska;nevada;new hampshire;new jersey;new mexico;new york;north carolina;north dakota;ohio;oklahoma;oregon;pennsylvania;rhode island;south carolina;south dakota;tennessee;texas;utah;vermont;virginia;washington;west virginia;wisconsin;wyoming'.split(';');
  const stateOf = s => { s = String(s || '').trim(); const u = s.toUpperCase(); if (ST.includes(u)) return u; const i = NAMES.indexOf(s.toLowerCase()); return i >= 0 ? ST[i] : ''; };
  // "Polk County", "polk", "St. Johns Parish" all become "polk" / "st johns" so imports and deals match
  const cty = s => String(s || '').toLowerCase().replace(/\./g, '').replace(/\s+(county|parish|borough|census area|municipality|city and borough)$/, '').replace(/\s+/g, ' ').trim();
  const title = s => s.replace(/\b[a-z]/g, c => c.toUpperCase());
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,%\s"]/g, '')); return isFinite(x) ? x : null; };
  const mon = d => { const x = new Date(String(d).slice(0, 7) + '-15T12:00'); return isNaN(x) ? d : x.toLocaleDateString('en-US', { month:'short', year:'numeric' }); };
  const one = x => x == null ? '–' : (Math.round(x * 10) / 10).toLocaleString('en-US');

  // ---------- reading the file ----------
  // A CSV or TSV line, quotes allowed
  function cells(line, sep){
    if (sep === '\t' && line.indexOf('"') < 0) return line.split('\t');
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true; else if (c === sep) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur); return out;
  }
  // Realtor.com county file: month_date_yyyymm, county_fips, county_name ("polk, fl"), median_days_on_market,
  // median_listing_price_per_square_foot, median_listing_price, active_listing_count.
  // Redfin county tracker: period_begin, region ("Polk County, FL"), state_code, property_type, median_dom, median_ppsf,
  // median_list_price or median_sale_price, inventory. Header names are matched loosely so either file works.
  function mapper(head){
    const h = head.map(x => x.trim().toLowerCase().replace(/^"|"$/g, ''));
    const at = (...names) => { for (const nm of names) { const i = h.indexOf(nm); if (i >= 0) return i; } return -1; };
    const has = re => h.findIndex(x => re.test(x));
    const m = {
      month: at('month_date_yyyymm', 'period_begin', 'month'),
      fips: at('county_fips', 'fips'),
      name: at('county_name', 'region', 'county'),
      st: at('state_code', 'state'),
      dom: at('median_days_on_market', 'median_dom'),
      ppsf: at('median_listing_price_per_square_foot', 'median_ppsf', 'median_list_ppsf'),
      price: at('median_listing_price', 'median_sale_price', 'median_list_price'),
      listings: at('active_listing_count', 'inventory'),
      ptype: at('property_type'),
      sa: at('is_seasonally_adjusted')
    };
    if (m.dom < 0) m.dom = has(/days_on_market|_dom$/);
    if (m.ppsf < 0) m.ppsf = has(/per_square_foot|ppsf/);
    m.redfin = h.indexOf('region') >= 0 || h.indexOf('period_begin') >= 0;
    return (m.month >= 0 && m.name >= 0 && (m.dom >= 0 || m.ppsf >= 0)) ? m : null;
  }
  function rowOf(c, m){
    if (m.ptype >= 0 && !/all residential/i.test(c[m.ptype] || '')) return null;
    if (m.sa >= 0 && /^(true|t|1)$/i.test(String(c[m.sa] || '').trim())) return null;
    let mo = String(c[m.month] || '').replace(/"/g, '').trim();
    if (/^\d{6}$/.test(mo)) mo = mo.slice(0, 4) + '-' + mo.slice(4) + '-01';
    else if (/^\d{4}-\d{2}/.test(mo)) mo = mo.slice(0, 7) + '-01'; else return null;
    let name = String(c[m.name] || '').trim(), st = m.st >= 0 ? stateOf(c[m.st]) : '';
    const comma = name.lastIndexOf(',');
    if (comma > 0) { st = st || stateOf(name.slice(comma + 1)); name = name.slice(0, comma); }
    name = cty(name);
    if (!st || !name || name.length > 80) return null;
    const fp = m.fips >= 0 ? String(c[m.fips] || '').replace(/\D/g, '') : '';
    const listings = m.listings >= 0 ? num(c[m.listings]) : null;
    const r = { state:st, county:name, fips:fp.length ? fp.padStart(5, '0').slice(-5) : null, month:mo,
      dom:m.dom >= 0 ? num(c[m.dom]) : null, ppsf:m.ppsf >= 0 ? num(c[m.ppsf]) : null,
      median_price:m.price >= 0 ? num(c[m.price]) : null, listings:listings == null ? null : Math.round(listings),
      source:m.redfin ? 'redfin' : 'realtor' };
    if (r.dom == null && r.ppsf == null) return null;
    return r;
  }
  async function readFile(file, onlyStates, progress){
    let stream = file.stream();
    if (/\.gz$/i.test(file.name)) stream = stream.pipeThrough(new DecompressionStream('gzip'));
    const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
    const rows = new Map(); let rest = '', head = null, m = null, sep = ',', lines = 0, skipped = 0;
    const line = s => {
      if (!s.trim()) return;
      if (!head) { sep = s.indexOf('\t') >= 0 ? '\t' : ','; head = cells(s, sep); m = mapper(head); return; }
      if (!m) return;
      lines++;
      const r = rowOf(cells(s, sep), m);
      if (!r || (onlyStates.length && !onlyStates.includes(r.state))) { skipped++; return; }
      rows.set(r.state + '|' + r.county + '|' + r.month, r);
    };
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      const parts = (rest + value).split(/\r?\n/); rest = parts.pop();
      for (const s of parts) line(s);
      if (!m && head) throw new Error('This file doesn’t look like a county market file. Use the Realtor.com county file or the Redfin county tracker.');
      if (progress) progress(lines);
      if (rows.size > MAX_ROWS * 3) throw new Error('This file is too big for the browser. Pick only your states, or use the current month file.');
    }
    if (rest) line(rest);
    if (!m) throw new Error('This file doesn’t look like a county market file. Use the Realtor.com county file or the Redfin county tracker.');
    // Keep the newest months only
    const months = [...new Set([...rows.values()].map(r => r.month))].sort().reverse().slice(0, KEEP_MONTHS);
    const keep = [...rows.values()].filter(r => months.includes(r.month));
    return { rows:keep.slice(0, MAX_ROWS), months, lines, skipped };
  }

  // ---------- page ----------
  V.market = { title:'County market', sec:'deals', async open(el, ok){
    const body = page(el, 'Deals', 'County market', 'Days on market, price per square foot and cash sale share by county, from free public data. Only you can see this page.');
    if (!ok()) return;
    const S = { st: (localStorage.getItem('c10-st') || ''), q: '', mine: false, rows: [], cash: new Map(), deals: new Set(), err: '', busy: false };
    async function load(){
      const [a, b, c] = await Promise.all([
        db().from('county_market').select('state,county,month,dom,ppsf,median_price,listings,source,imported_at').order('month', { ascending:false }).limit(MAX_ROWS),
        db().from('county_cash').select('*'),
        db().from('deals').select('county,state').eq('owner', T().user.id).not('stage', 'in', '(closed,passed)').then(x => x, () => ({}))
      ]);
      S.rows = a.data || []; S.err = a.error ? 'Could not load the market data: ' + a.error.message : '';
      S.cash = new Map((b.data || []).map(x => [x.state + '|' + x.county, x]));
      S.deals = new Set(((c && c.data) || []).filter(d => d.county && d.state).map(d => stateOf(d.state) + '|' + cty(d.county)));
    }
    // The newest month per county, with the month before it for the change
    function latest(){
      const by = new Map();
      for (const r of S.rows) {
        const k = r.state + '|' + r.county, x = by.get(k);
        if (!x) by.set(k, { cur:r, prev:null }); else if (!x.prev && r.month < x.cur.month) x.prev = r;
      }
      return by;
    }
    const delta = (a, b, unit) => (a == null || b == null || a === b) ? '' : ' <small class="c10-d ' + (a > b ? 'up' : 'down') + '">' + (a > b ? '+' : '') + esc(unit === '$' ? usd(a - b) : one(a - b)) + '</small>';
    function draw(){
      const by = latest(), states = [...new Set(S.rows.map(r => r.state))].sort();
      const newest = S.rows.length ? S.rows[0].month : null;
      let list = [...by.entries()];
      if (S.st) list = list.filter(([k]) => k.startsWith(S.st + '|'));
      if (S.q) list = list.filter(([k]) => k.split('|')[1].includes(cty(S.q)));
      if (S.mine) list = list.filter(([k]) => S.deals.has(k));
      list.sort((a, b) => (S.deals.has(b[0]) - S.deals.has(a[0])) || a[0].localeCompare(b[0]));
      const imported = S.rows.reduce((m, r) => r.imported_at > m ? r.imported_at : m, '');
      body.innerHTML =
        '<section class="p-card c10-imp"><p class="p-hint c10-how">Download the free county file from Realtor.com research data (Inventory, County, the current month CSV) or the Redfin Data Center county market tracker, then import it here. The file is read on this device. The newest ' + KEEP_MONTHS + ' months are kept.</p>' +
          '<form class="px-form" data-c10imp novalidate>' +
          f('County file (.csv, .tsv or .tsv.gz)', '<input type="file" name="file" accept=".csv,.tsv,.txt,.gz">', 'px-wide') +
          f('Only these states (optional, like FL, TX)', '<input type="text" name="states" maxlength="200" value="' + esc(localStorage.getItem('c10-only') || '') + '">') +
          '<div class="px-tools"><button type="submit" class="p-btn"' + (S.busy ? ' disabled' : '') + '>Import</button><span class="p-hint" data-c10msg role="status"></span></div>' +
        '</form>' + (newest ? '<p class="p-hint">' + esc('Newest month: ' + mon(newest)) + ' · ' + esc(plural(by.size, 'county', 'counties')) + (imported ? ' · ' + esc('imported ' + new Date(imported).toLocaleDateString('en-US', { month:'short', day:'numeric' })) : '') + '</p>' : '') + '</section>' +
        '<div class="px-tools c10-filter"><select data-c10st aria-label="State">' + opt('', 'All states', !S.st) + states.map(s => opt(s, s, S.st === s)).join('') + '</select>' +
          '<input type="search" data-c10q placeholder="Find a county" value="' + esc(S.q) + '" aria-label="Find a county">' +
          '<label class="r17-check"><input type="checkbox" data-c10mine' + (S.mine ? ' checked' : '') + '> Only counties in my open deals</label></div>' +
        (S.err ? '<p class="p-empty">' + esc(S.err) + '</p>' : '') +
        card('Counties', plural(list.length, 'county', 'counties'),
          list.length ? table(['County', 'Month', 'Days on market', 'Price per sq ft', 'Median listing price', 'Active listings', 'Cash sale share'],
            list.slice(0, 500).map(([k, x]) => {
              const r = x.cur, p = x.prev, cs = S.cash.get(k);
              return tr([
                '<b>' + esc(title(r.county)) + ', ' + esc(r.state) + '</b>' + (S.deals.has(k) ? ' <span class="c10-tag">In your deals</span>' : ''),
                esc(mon(r.month)),
                one(r.dom) + delta(r.dom, p && p.dom),
                (r.ppsf == null ? '–' : esc(usd(r.ppsf))) + delta(r.ppsf, p && p.ppsf, '$'),
                r.median_price == null ? '–' : esc('$' + Math.round(r.median_price).toLocaleString('en-US')),
                r.listings == null ? '–' : esc(r.listings.toLocaleString('en-US')),
                '<form class="c10-cash" data-c10cash="' + esc(k) + '"><input type="number" name="v" min="0" max="100" step="0.1" inputmode="decimal" value="' + (cs && cs.cash_share != null ? esc(cs.cash_share) : '') + '" aria-label="Cash sale share (%)"><span>%</span>' +
                  '<input type="text" name="note" maxlength="300" placeholder="Source" value="' + esc(cs ? cs.note : '') + '" aria-label="Source"><button type="submit" class="p-btn is-ghost">Save</button></form>'
              ]);
            })) + (list.length > 500 ? '<p class="p-hint">' + esc('Showing 500 of ' + list.length + '. Pick a state or search to narrow it.') + '</p>' : '')
          : empty(S.rows.length ? 'No county matches these filters.' : 'No market data yet. Import a county file above.')) +
        '<p class="p-hint c10-foot">Days on market and price per square foot come from listings in the file you import, not your own sales. Cash sale share is what you type in, from county records or a title company.</p>';
    }
    await load(); draw();

    body.addEventListener('submit', async e => {
      e.preventDefault();
      const fm = e.target;
      if (fm.matches('[data-c10cash]')) {
        const [st, county] = fm.dataset.c10cash.split('|'), raw = fm.elements.v.value.trim(), v = raw === '' ? null : num(raw);
        if (v != null && (v < 0 || v > 100)) { fm.elements.v.setCustomValidity('Between 0 and 100'); fm.elements.v.reportValidity(); return; }
        fm.elements.v.setCustomValidity('');
        const r = await db().from('county_cash').upsert({ state:st, county, cash_share:v, note:fm.elements.note.value.trim().slice(0, 300), updated_at:new Date().toISOString() });
        const b = fm.querySelector('button'); b.textContent = r.error ? 'Could not save' : 'Saved';
        if (!r.error) S.cash.set(st + '|' + county, { state:st, county, cash_share:v, note:fm.elements.note.value.trim() });
        setTimeout(() => { b.textContent = 'Save'; }, 1800);
        return;
      }
      if (!fm.matches('[data-c10imp]')) return;
      const msg = fm.querySelector('[data-c10msg]'), file = fm.elements.file.files[0];
      if (!file) { msg.textContent = 'Pick the county file first.'; return; }
      const only = fm.elements.states.value.split(/[\s,;]+/).map(stateOf).filter(Boolean);
      localStorage.setItem('c10-only', only.join(', '));
      S.busy = true; fm.querySelector('button').disabled = true;
      try {
        msg.textContent = 'Reading the file…';
        const res = await readFile(file, only, n => { msg.textContent = 'Reading the file… ' + n.toLocaleString('en-US') + ' lines'; });
        if (!res.rows.length) throw new Error(only.length ? 'No counties in those states were found in this file.' : 'No county rows were found in this file.');
        for (let i = 0; i < res.rows.length; i += 500) {
          msg.textContent = 'Saving ' + Math.min(i + 500, res.rows.length).toLocaleString('en-US') + ' of ' + res.rows.length.toLocaleString('en-US') + '…';
          const r = await db().from('county_market').upsert(res.rows.slice(i, i + 500).map(x => Object.assign({}, x, { imported_at:new Date().toISOString() })), { onConflict:'state,county,month' });
          if (r.error) throw new Error('Could not save: ' + r.error.message);
        }
        // Months older than the newest 13 in the table are dropped so the page stays quick
        const all = await db().from('county_market').select('month').order('month', { ascending:false }).limit(1);
        if (all.data && all.data[0]) {
          const d = new Date(all.data[0].month + 'T12:00'); d.setMonth(d.getMonth() - (KEEP_MONTHS - 1));
          await db().from('county_market').delete().lt('month', d.toISOString().slice(0, 7) + '-01');
        }
        await load(); S.busy = false; draw();
        const m2 = body.querySelector('[data-c10msg]');
        const cnt = res.rows.length.toLocaleString('en-US'), nm = mon(res.months[0]);
        if (m2) m2.textContent = 'Imported ' + cnt + ' county months, newest ' + nm + '.';
      } catch(err) {
        S.busy = false; fm.querySelector('button').disabled = false;
        msg.textContent = err.message || String(err);
      }
    });
    body.addEventListener('change', e => {
      if (e.target.matches('[data-c10st]')) { S.st = e.target.value; localStorage.setItem('c10-st', S.st); draw(); }
      else if (e.target.matches('[data-c10mine]')) { S.mine = e.target.checked; draw(); }
    });
    let t = 0;
    body.addEventListener('input', e => {
      if (!e.target.matches('[data-c10q]')) return;
      clearTimeout(t); t = setTimeout(() => { S.q = e.target.value; draw(); const q = body.querySelector('[data-c10q]'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 300);
    });
  }};
  window.C10Market = { readFile, cty, stateOf };
})();
