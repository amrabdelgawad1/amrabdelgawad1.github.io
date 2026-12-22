// Lane 4 batch 3 (Dec 22 2026): market and deal tools.
//   #markettools   the list of these pages
//   #marketscore   county score for wholesaling: price, speed, cash share                     (owner)
//   #countydata    import free county files (Zillow home value, rent, days to pending)        (owner)
//   #areanotes     quick check links (flood, wetlands, soil, schools, crime) and area notes
//   #multicompare  compare two to six deals side by side
//   #dealruns      calculator results saved to a deal, encrypted with the Deal CRM key        (owner)
//   #dealreport    a one deal analysis sheet to print or save as PDF                          (owner)
// It also adds, to the calculators, a market preset and "save to this deal" bar (window.L4Hook), and to the
// Accuracy report a by-quarter trend (window.L4Accuracy). Deals are only read; no deal is changed.
// Saved records use research_items (owner only, RLS). Nothing is sent or paid.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, fmtTime, isoDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const load = (k, d) => { try { const v = JSON.parse(store(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => store(k, JSON.stringify(v));
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const r0 = x => Math.round(x);
  const money = x => (x < -0.004 ? '-' : '') + usd(Math.abs(x));
  const ltr = t => '<span dir="ltr">' + esc(t) + '</span>';
  const tile = (v, l, s) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = l => '<div class="px-tiles">' + l.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const sel = (name, v, list, extra) => '<select name="' + name + '"' + (extra || '') + '>' + list.map(([x, l]) => opt(x, l, String(x) === String(v))).join('') + '</select>';
  const ST = 'AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY'.split(' ');
  const stateOpts = [['', 'Pick a state']].concat(ST.map(s => [s, s]));
  // "Polk County" and "polk" are the same county
  const cty = s => String(s || '').toLowerCase().replace(/\./g, '').replace(/\s+(county|parish|borough|census area|municipality|city and borough)$/, '').replace(/\s+/g, ' ').trim();
  const cap = s => String(s || '').replace(/\b[a-z]/g, c => c.toUpperCase());
  const day = d => d ? fmtDay(String(d).length === 10 ? d + 'T12:00' : d, { month:'short', day:'numeric', year:'numeric' }) : '-';
  const http = u => /^https?:\/\/[^\s]+$/i.test(u || '') ? u : '';
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const list = async (kind, limit) => { const r = await safe(db().from('research_items').select('*').eq('kind', kind).order('on_date', { ascending:false }).limit(limit || 1000)); return { rows:r.data || [], error:r.error }; };
  const save = row => safe(row.ukey ? db().from('research_items').upsert(row, { onConflict:'kind,ukey' }) : db().from('research_items').insert(row));
  const drop = id => safe(db().from('research_items').delete().eq('id', id));
  const loadErr = () => '<p class="p-empty">' + esc('Could not load your saved records. Try again.') + '</p>';
  const link = (href, label) => '<a class="p-btn is-ghost" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';

  // ---------- Deal CRM (read only) ----------
  // The same checks as the Buyers page: the key the Deal CRM keeps on this device, only while it is valid
  function idbGet(name){
    return new Promise(res => {
      try {
        const q = indexedDB.open('talents-crm', 1);
        q.onupgradeneeded = () => { try { q.result.createObjectStore('k'); } catch (x) {} };
        q.onerror = q.onblocked = () => res(null);
        q.onsuccess = () => { const h = q.result; try { const t = h.transaction('k', 'readonly'), g = t.objectStore('k').get(name); g.onsuccess = () => { res(g.result || null); h.close(); }; g.onerror = () => { res(null); h.close(); }; } catch (x) { res(null); h.close(); } };
      } catch (x) { res(null); }
    });
  }
  async function crmKey(){
    try {
      if (!window.indexedDB || !crypto.subtle) return null;
      const s = (await db().auth.getSession()).data.session; if (!s) return null;
      const jwt = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const rec = await idbGet('dealKey:' + s.user.id);
      if (!rec || !rec.key || !(rec.until > Date.now()) || !jwt.session_id || rec.sid !== jwt.session_id) return null;
      const team = await safe(db().rpc('deal_team_get'));
      if (team.data && team.data.salt && team.data.salt !== rec.salt) return null;
      return rec.key;
    } catch (x) { return null; }
  }
  const unb64 = a => Uint8Array.from(atob(a), c => c.charCodeAt(0));
  const b64 = a => { let s = ''; const u = new Uint8Array(a); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  async function dec(blob, key){
    if (!key || !blob || !blob.iv || !blob.ct) return null;
    try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64(blob.iv) }, key, unb64(blob.ct)))); } catch (x) { return null; }
  }
  async function enc(obj, key){
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    return { iv:b64(iv), ct:b64(ct) };
  }
  const firstText = (o, keys) => { if (!o) return ''; for (const k of keys) if (typeof o[k] === 'string' && o[k].trim()) return o[k].trim(); return ''; };
  // Deals with a readable label. Names come from the encrypted part only when the Deal CRM is unlocked here.
  async function deals(){
    const r = await safe(db().from('deals').select('id,kind,state,county,acreage,value,max_offer,paid,sold,profit,stage,contract_on,closing_on,closed_on,enc,updated_at').order('updated_at', { ascending:false }).limit(500));
    const rows = r.data || [], key = rows.length ? await crmKey() : null;
    for (const d of rows) {
      const o = key ? await dec(d.enc, key) : null;
      const name = firstText(o, ['name', 'loc']);   // the same two fields the Buyers page reads
      d.label = name || [d.kind === 'house' ? 'House' : 'Land', d.county, d.state, '#' + String(d.id).slice(-4)].filter(Boolean).join(' · ');
    }
    return { rows, error:r.error };
  }

  // ---------- page shell ----------
  const PAGES = [
    ['marketscore', 'County market score', 'Which counties look good for wholesaling.', 'owner'],
    ['countydata', 'More county data', 'Home values, rents and days to pending from free files.', 'owner'],
    ['areanotes', 'Area checks and notes', 'Flood, wetland, school and crime links, zoning and neighborhood notes.', 'deals'],
    ['multicompare', 'Compare several deals', 'Two to six deals side by side.', 'deals'],
    ['dealruns', 'Saved calculator runs', 'Calculator results kept with a deal, encrypted.', 'owner'],
    ['dealreport', 'Deal analysis sheet', 'One deal on one page, ready to print.', 'owner']
  ];
  const mine = () => PAGES.filter(p => p[3] !== 'owner' || isOwner());
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="Market and deal tools">' + mine().map(([k, t]) => '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';
  V.markettools = { title:'Market and deal tools', sec:'deals', open(el, ok){
    const body = page(el, 'Deals', 'Market and deal tools', 'County scores, area checks, deal comparisons and printable analysis.');
    if (!ok()) return;
    body.innerHTML = '<div class="l4-hub">' + mine().map(([k, t, d]) => '<a class="p-card" href="#' + k + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>';
  }};
  function make(key, sub, open){
    const p = PAGES.find(x => x[0] === key);
    V[key] = { title:p[1], sec:p[3], async open(el, ok){
      const body = page(el, 'Deals', p[1], sub);
      if (!ok()) return;
      body.innerHTML = nav(key) + '<div class="l4-out"></div>';
      await open(body.querySelector('.l4-out'), ok, () => V[key].open(el, ok));
    }};
  }
  window.L4Tools = { pages:PAGES, make, deals, list, save, drop, crmKey, dec, enc };   // batch 5 adds its owner tools here

  // ======================================================================
  // County market score
  // ======================================================================
  // Each part is 0 to 100. Speed and cash share are ranks among the counties shown; price is closeness to your price range.
  function scoreCounties(counties, o){
    const rank = (arr, v, lowGood) => { if (v == null || arr.length < 2) return v == null ? null : 50; const below = arr.filter(x => x < v).length, same = arr.filter(x => x === v).length - 1; const p = (below + same / 2) / (arr.length - 1) * 100; return lowGood ? 100 - p : p; };
    const doms = counties.map(c => c.dom).filter(x => x != null), cash = counties.map(c => c.cash).filter(x => x != null);
    const lo = n(o.lo), hi = n(o.hi) || Infinity;
    return counties.map(c => {
      let price = null;
      if (c.price != null) price = c.price >= lo && c.price <= hi ? 100 : Math.max(0, 100 - (c.price < lo ? (lo - c.price) / (lo || 1) : (c.price - hi) / hi) * 100);
      const parts = { price, speed:rank(doms, c.dom, true), cash:rank(cash, c.cash, false) };
      let sum = 0, w = 0;
      Object.keys(parts).forEach(k => { const wk = n(o['w' + k]); if (parts[k] != null && wk > 0) { sum += parts[k] * wk; w += wk; } });
      return Object.assign({}, c, { parts, score:w ? Math.round(sum / w) : null });
    }).filter(c => c.score != null).sort((a, b) => b.score - a.score);
  }
  window.L4Markets = { scoreCounties, parseZillow };
  make('marketscore', 'Counties ranked by price range, how fast homes sell, and cash sale share.', async (box, ok) => {
    const S = Object.assign({ state:'', lo:60000, hi:250000, wprice:35, wspeed:40, wcash:25 }, load('l4-score', {}));
    const [a, b] = await Promise.all([safe(db().from('county_market').select('state,county,month,dom,median_price,listings').order('month', { ascending:false }).limit(20000)), safe(db().from('county_cash').select('state,county,cash_share').limit(5000))]);
    if (!ok()) return;
    if (a.error) { box.innerHTML = loadErr(); return; }
    const cash = new Map((b.data || []).map(x => [x.state + '|' + x.county, x.cash_share == null ? null : +x.cash_share])), seen = new Map();
    (a.data || []).forEach(r => { const k = r.state + '|' + r.county; if (!seen.has(k)) seen.set(k, { state:r.state, county:r.county, month:r.month, dom:r.dom == null ? null : +r.dom, price:r.median_price == null ? null : +r.median_price, cash:cash.get(k) == null ? null : cash.get(k), listings:r.listings }); });
    const all = [...seen.values()], states = [...new Set(all.map(c => c.state))].sort();
    const results = () => {
      const rows = scoreCounties(all.filter(c => !S.state || c.state === S.state), S);
      if (!all.length) return empty('No county data yet. Import a county file on the County market page first.') + '<p>' + '<a class="p-btn" href="#market">' + esc('Open County market') + '</a></p>';
      if (!rows.length) return empty('No county matches.');
      const noCash = rows.filter(r => r.cash == null).length;
      return (noCash ? hint('Counties with no cash sale share are scored on price and speed only. Type the share on the County market page.') : '') +
        card('Ranked counties', '', table(['County', 'Score', 'Median price', 'Days on market', 'Cash share'], rows.slice(0, 100).map(r => tr([ltr(cap(r.county) + ', ' + r.state), '<b>' + r.score + '</b>', r.price == null ? '-' : usd(r0(r.price)), r.dom == null ? '-' : ltr(String(r.dom)), r.cash == null ? '-' : ltr(r.cash + '%')]))));
    };
    box.innerHTML = '<section class="p-card l4-noprint"><div class="px-form">' + f('State', sel('state', S.state, [['', 'All states']].concat(states.map(s => [s, s])))) +
      f('Price range from ($)', '<input type="number" name="lo" min="0" value="' + esc(S.lo) + '">') + f('to ($)', '<input type="number" name="hi" min="0" value="' + esc(S.hi) + '">') +
      f('Weight: price', '<input type="number" name="wprice" min="0" value="' + esc(S.wprice) + '">') + f('Weight: speed', '<input type="number" name="wspeed" min="0" value="' + esc(S.wspeed) + '">') + f('Weight: cash share', '<input type="number" name="wcash" min="0" value="' + esc(S.wcash) + '">') +
      '</div></section><div data-res>' + results() + '</div>' + hint('A score ranks the counties you imported against each other. It is a starting point, not proof that buyers are there.');
    box.addEventListener('input', e => { if (!(e.target.name in S)) return; S[e.target.name] = e.target.value; put('l4-score', S); const r = box.querySelector('[data-res]'), h = results(); if (r.innerHTML !== h) r.innerHTML = h; });
  });

  // ======================================================================
  // More county data: Zillow county files (wide: one column per month)
  // ======================================================================
  const METRICS = [['zhvi', 'Home value (ZHVI)'], ['zori', 'Rent (ZORI)'], ['pending', 'Days to pending']];
  const csvCells = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
  // text of a Zillow county CSV to [{ state, county, series:{ 'YYYY-MM':value } }], newest 25 months
  function parseZillow(text, states){
    const lines = String(text || '').split(/\r?\n/).filter(Boolean); if (lines.length < 2) return null;
    const head = csvCells(lines[0]), name = head.indexOf('RegionName'), st = head.indexOf('State');
    const months = head.map((h, i) => [h, i]).filter(([h]) => /^\d{4}-\d{2}-\d{2}$/.test(h)).slice(-25);
    if (name < 0 || st < 0 || !months.length) return null;
    const type = head.indexOf('RegionType'), out = [];
    for (let k = 1; k < lines.length; k++) {
      const c = csvCells(lines[k]);
      if (type >= 0 && c[type] && c[type].toLowerCase() !== 'county') continue;
      const state = String(c[st] || '').toUpperCase(), county = cty(c[name]);
      if (!state || !county || (states.length && !states.includes(state))) continue;
      const series = {}; months.forEach(([h, i]) => { const v = parseFloat(c[i]); if (isFinite(v)) series[h.slice(0, 7)] = Math.round(v * 100) / 100; });
      if (Object.keys(series).length) out.push({ state, county, series });
    }
    return out;
  }
  make('countydata', 'Import free county files from Zillow Research to see home values, rents and days to pending next to your County market data.', async (box, ok) => {
    let S = { metric:'zhvi', state:'', msg:'' }, saved = await list('county_series', 5000); if (!ok()) return;
    const fmt = (m, v) => m === 'pending' ? String(r0(v)) : usd(r0(v));
    const results = () => {
      if (saved.error) return loadErr();
      const rows = saved.rows.filter(r => r.data.metric === S.metric && (!S.state || r.state === S.state));
      if (!rows.length) return empty('Nothing imported for this yet.');
      const shown = rows.sort((a, b) => (a.state + a.county).localeCompare(b.state + b.county)).slice(0, 300);
      return card('Counties', '', table(['County', 'Latest', 'Month', 'Change in a year'], shown.map(r => {
        const ms = Object.keys(r.data.series).sort(), last = ms[ms.length - 1], y = (+last.slice(0, 4) - 1) + last.slice(4), prev = r.data.series[y], v = r.data.series[last];
        return tr([ltr(cap(r.county) + ', ' + r.state), ltr(fmt(S.metric, v)), ltr(last), prev ? ltr(((v - prev) / prev * 100).toFixed(1) + '%') : '-']);
      }))) + (rows.length > 300 ? hint('Showing the first 300. Pick a state to narrow it.') : '');
    };
    const draw = () => {
      const states = [...new Set(saved.rows.map(r => r.state))].sort();
      box.innerHTML = '<section class="p-card l4-noprint"><p class="p-hint">' + esc('Download the county CSV for a number from Zillow Research data, pick the matching number here, and choose the states to keep.') + ' <a href="https://www.zillow.com/research/data/" target="_blank" rel="noopener noreferrer">Zillow Research</a></p><form class="px-form" data-imp novalidate>' +
        f('Number', sel('metric', S.metric, METRICS)) + f('States to keep, like FL, TX', '<input type="text" name="states" maxlength="100" value="' + esc(store('l4-zstates') || '') + '">') + f('County CSV file', '<input type="file" name="file" accept=".csv,text/csv">') +
        '<div class="px-tools"><button type="submit" class="p-btn">Import</button><span class="p-hint" data-msg role="status">' + esc(S.msg) + '</span></div></form></section>' +
        '<div class="px-form l4-noprint">' + f('Show', sel('show', S.metric, METRICS, ' data-show')) + f('State', sel('fstate', S.state, [['', 'All states']].concat(states.map(s => [s, s])), ' data-state')) + '</div><div data-res>' + results() + '</div>';
    };
    draw();
    box.addEventListener('change', e => {
      if (e.target.matches('[data-show]')) S.metric = e.target.value; else if (e.target.matches('[data-state]')) S.state = e.target.value; else return;
      box.querySelector('[data-res]').innerHTML = results();
    });
    box.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target, say = t => { form.querySelector('[data-msg]').textContent = t; };
      const file = form.elements.file.files[0], states = form.elements.states.value.toUpperCase().split(/[^A-Z]+/).filter(s => ST.includes(s)), metric = form.elements.metric.value;
      if (!states.length) return say('Name the states to keep.');
      if (!file) return say('Choose the file first.');
      store('l4-zstates', states.join(', '));
      const b = form.querySelector('[type=submit]'); b.disabled = true; say('Reading the file...');
      let parsed = null; try { parsed = parseZillow(await file.text(), states); } catch (x) {}
      if (!ok()) return;
      if (!parsed || !parsed.length) { b.disabled = false; return say(parsed ? 'No counties in those states were in the file.' : 'This file could not be read. Use a Zillow county CSV.'); }
      const today = isoDay(new Date());
      const rows = parsed.map(p => ({ kind:'county_series', ukey:metric + '|' + p.state + '|' + p.county, state:p.state, county:p.county, name:p.county, on_date:today, data:{ metric, series:p.series } }));
      for (let i = 0; i < rows.length; i += 500) {
        const r = await safe(db().from('research_items').upsert(rows.slice(i, i + 500), { onConflict:'kind,ukey' }));
        if (!ok()) return;
        if (r.error) { b.disabled = false; return say('Could not save. Try again.'); }
      }
      saved = await list('county_series', 5000); if (!ok()) return;
      S.metric = metric; S.msg = 'Imported.'; draw();
    });
  });

  // ======================================================================
  // Area checks and notes
  // ======================================================================
  const NOTE_TYPES = [['neighborhood', 'Neighborhood'], ['zoning', 'Zoning'], ['flood', 'Flood and wetlands']];
  function quickLinks(st, county, zip){
    const q = s => 'https://www.google.com/search?q=' + encodeURIComponent(s), place = [county ? county + ' County' : '', st, zip].filter(Boolean).join(' ');
    return [
      ['Flood zone map (FEMA)', 'https://msc.fema.gov/portal/search'],
      ['Wetlands map (US Fish and Wildlife)', 'https://www.fws.gov/program/national-wetlands-inventory/wetlands-mapper'],
      ['Soil survey (USDA)', 'https://websoilsurvey.nrcs.usda.gov/app/'],
      ['School search (NCES)', 'https://nces.ed.gov/ccd/schoolsearch/'],
      ['Crime data (FBI)', 'https://cde.ucr.cjis.gov/'],
      ['Sex offender registry', 'https://www.nsopw.gov/']
    ].concat(place ? [['Zoning ordinance search', q(place + ' zoning ordinance')], ['Parcel map search', q(place + ' GIS parcel map')], ['Map of the area', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place)]] : []);
  }
  make('areanotes', 'Check flood, wetlands, soil, schools and crime for a property, and keep what you learn about zoning and neighborhoods.', async (box, ok, reload) => {
    const P = load('l4-area', { state:'', county:'', zip:'' });
    let saved = { rows:[], error:null }, q = '';
    if (isOwner()) { saved = await list('area_note'); if (!ok()) return; }
    const links = () => quickLinks(P.state, P.county.trim(), /^\d{5}$/.test(P.zip) ? P.zip : '').map(([l, h]) => link(h, l)).join(' ');
    const notes = () => {
      if (saved.error) return loadErr();
      const rows = saved.rows.filter(r => !q || [r.state, r.county, r.zip, r.data.type, r.data.note].join(' ').toLowerCase().includes(q.toLowerCase()));
      return rows.length ? card('Notes', '', rows.map(r => '<div class="p-row"><span><b>' + ltr([r.zip, r.county && cap(r.county), r.state].filter(Boolean).join(' · ')) + '</b> · ' + esc((NOTE_TYPES.find(t => t[0] === r.data.type) || ['', ''])[1]) +
        (r.data.minlot ? ' · ' + ltr(r.data.minlot + ' ac') : '') + '<br><span dir="auto">' + esc(r.data.note) + '</span><br><small>' + esc(day(r.on_date)) + '</small>' + (http(r.data.url) ? ' · <a href="' + esc(r.data.url) + '" target="_blank" rel="noopener noreferrer">Source</a>' : '') + '</span>' + btn('data-del="' + esc(r.id) + '"', 'Delete', true) + '</div>').join('')) : empty('No notes yet.');
    };
    box.innerHTML = '<section class="p-card"><h3>Quick checks</h3><div class="px-form l4-noprint">' + f('State', sel('pstate', P.state, stateOpts)) + f('County', '<input type="text" name="pcounty" maxlength="60" value="' + esc(P.county) + '">') + f('ZIP (optional)', '<input type="text" name="pzip" inputmode="numeric" maxlength="5" value="' + esc(P.zip) + '">') +
      '</div><div class="px-tools" data-links>' + links() + '</div>' + hint('Search the flood and wetland maps by the property address or parcel on their own pages. A map is not a survey: confirm with the county before you buy.') + '</section>' +
      (isOwner() ? '<section class="p-card l4-noprint"><h3>Add a note</h3><form class="px-form" data-add novalidate>' + f('About', sel('type', 'neighborhood', NOTE_TYPES)) + f('State', sel('state', P.state, stateOpts)) + f('County', '<input type="text" name="county" maxlength="60" value="' + esc(P.county) + '">') + f('ZIP (optional)', '<input type="text" name="zip" inputmode="numeric" maxlength="5">') +
        f('Smallest lot allowed (acres, zoning)', '<input type="number" name="minlot" step="any" min="0">') + f('Source link (optional)', '<input type="url" name="url" maxlength="300">') + f('Note', '<textarea name="note" rows="3" maxlength="1500" dir="auto"></textarea>', 'px-wide') +
        '<div class="px-tools"><button type="submit" class="p-btn">Save note</button><span class="p-hint" data-msg role="status"></span></div></form>' + hint('Describe the property and the market, not the kind of people who live there: fair housing law applies.') + '</section>' +
        '<div class="px-form l4-noprint">' + f('Search', '<input type="search" data-q>') + '</div><div data-res>' + notes() + '</div>' : '');
    box.addEventListener('input', e => {
      const t = e.target;
      if (t.name === 'pstate') P.state = t.value; else if (t.name === 'pcounty') P.county = t.value; else if (t.name === 'pzip') P.zip = t.value.trim();
      else if (t.matches('[data-q]')) { q = t.value; box.querySelector('[data-res]').innerHTML = notes(); return; } else return;
      put('l4-area', P); box.querySelector('[data-links]').innerHTML = links();
    });
    box.addEventListener('submit', async e => {
      e.preventDefault();
      const fm = e.target, v = k => String(fm.elements[k].value || '').trim(), say = t => { fm.querySelector('[data-msg]').textContent = t; };
      if (!v('state') || !(v('county') || v('zip'))) return say('Pick a state and type the county or ZIP.');
      if (!v('note')) return say('Write the note.');
      if (v('url') && !http(v('url'))) return say('The address must start with https or http.');
      const r = await save({ kind:'area_note', state:v('state'), county:cty(v('county')) || null, zip:/^\d{5}$/.test(v('zip')) ? v('zip') : null, name:v('type'), on_date:isoDay(new Date()), data:{ type:v('type'), note:v('note'), url:v('url'), minlot:n(v('minlot')) || null } });
      if (!ok()) return;
      if (r.error) return say('Could not save. Try again.');
      reload();
    });
    on(box, 'click', '[data-del]', async (e, t) => { if (!confirm('Delete this entry?')) return; await drop(t.dataset.del); if (ok()) reload(); });
  });

  // ======================================================================
  // Compare several deals
  // ======================================================================
  const CF = [['name', 'Deal name', 'text'], ['price', 'Purchase price ($)'], ['arv', 'ARV ($)'], ['rep', 'Repairs ($)'], ['fee', 'Your fee if you wholesale ($)'], ['rent', 'Rent a month ($)'], ['down', 'Cash down ($)'], ['rate', 'Loan rate (% a year)'], ['years', 'Loan term (years)'], ['costs', 'Rent costs a month ($)']];
  const BLANK = i => ({ name:'Deal ' + (i + 1), price:'', arv:'', rep:'', fee:10000, rent:'', down:'', rate:7.5, years:30, costs:'' });
  const payment = (loan, rate, months) => { if (window.R28Calc) return window.R28Calc.payment(loan, rate, months); if (loan <= 0 || months <= 0) return 0; const i = rate / 100 / 12; return i ? loan * i / (1 - Math.pow(1 + i, -months)) : loan / months; };
  function metrics(d){
    const price = n(d.price), arv = n(d.arv), rep = n(d.rep), down = d.down === '' ? price : n(d.down), loan = Math.max(0, price - down), pay = payment(loan, n(d.rate), Math.round(n(d.years) * 12));
    const cf = n(d.rent) ? n(d.rent) - n(d.costs) - pay : null;
    return { price, all:price + rep, mao:arv ? arv * .7 - rep : null, spread:arv ? arv - price - rep : null, fee:arv ? arv * .7 - rep - price : null, pct:arv ? (price + rep) / arv * 100 : null, cf,
      coc:cf != null && down + rep > 0 ? cf * 12 / (down + rep) * 100 : null };
  }
  // label, key, better is high or low, format
  const CM = [['Price plus repairs', 'all', 'low', money], ['Price plus repairs as % of ARV', 'pct', 'low', v => v.toFixed(1) + '%'], ['70% rule price', 'mao', null, money], ['Room for a fee under 70% rule', 'fee', 'high', money], ['Gross spread to ARV', 'spread', 'high', money], ['Cash flow a month', 'cf', 'high', money], ['Cash-on-cash', 'coc', 'high', v => v.toFixed(1) + '%']];
  make('multicompare', 'Put two to six deals side by side. The best figure in each row is marked.', async (box, ok) => {
    let S = load('l4-multi', null) || [BLANK(0), BLANK(1), BLANK(2)];
    const dl = isOwner() ? await deals() : { rows:[] }; if (!ok()) return;
    const results = () => {
      const m = S.map(metrics), names = S.map((d, i) => String(d.name || '').trim() || 'Deal ' + (i + 1));
      if (!m.some(x => x.price)) return empty('Enter a price for at least one deal.');
      return card('Side by side', '', table([''].concat(names), CM.map(([label, key, better, fmt]) => {
        const vals = m.map(x => x.price ? x[key] : null), have = vals.filter(v => v != null);
        const best = better && have.length > 1 ? (better === 'high' ? Math.max(...have) : Math.min(...have)) : null;
        return tr([esc(label)].concat(vals.map(v => v == null ? '-' : (v === best ? '<b class="l4-best">' + ltr(fmt(v)) + '</b>' : ltr(fmt(v))))));
      })));
    };
    const draw = () => {
      box.innerHTML = '<section class="p-card l4-noprint">' + S.map((d, i) => '<fieldset class="l4-room"><legend>' + ltr(String(i + 1)) + '</legend><div class="px-form">' +
        (dl.rows.length ? f('Fill from the Deal CRM', '<select data-from="' + i + '">' + [['', 'Pick a deal']].concat(dl.rows.map(x => [x.id, x.label])).map(([v, l]) => opt(v, l)).join('') + '</select>') : '') +
        CF.map(([k, l, type]) => f(l, '<input type="' + (type || 'number') + '" data-i="' + i + '" name="' + k + '" value="' + esc(d[k]) + '"' + (type ? ' maxlength="80"' : ' step="any" min="0"') + '>')).join('') + '</div>' +
        (S.length > 2 ? btn('data-rm="' + i + '"', 'Remove this deal', true) : '') + '</fieldset>').join('') +
        (S.length < 6 ? btn('data-more', 'Add a deal', true) : '') + '</section><div data-res>' + results() + '</div><div class="px-tools l4-noprint">' + btn('data-print', 'Print or save as PDF') + btn('data-reset', 'Start over', true) + '</div>' +
        hint('The 70% rule is a rough guide. Cash-on-cash counts your cash down plus repairs.');
    };
    draw();
    const redo = () => { put('l4-multi', S); const r = box.querySelector('[data-res]'), h = results(); if (r.innerHTML !== h) r.innerHTML = h; };
    box.addEventListener('input', e => { const t = e.target; if (t.dataset.i == null) return; S[+t.dataset.i][t.name] = t.value; redo(); });
    box.addEventListener('change', e => {
      const t = e.target; if (t.dataset.from == null || !t.value) return;
      const x = dl.rows.find(r => String(r.id) === t.value), d = S[+t.dataset.from]; if (!x) return;
      d.name = x.label; d.price = +x.max_offer > 0 ? +x.max_offer : ''; d.arv = +x.value > 0 ? +x.value : ''; put('l4-multi', S); draw();
    });
    on(box, 'click', '[data-more]', () => { S.push(BLANK(S.length)); put('l4-multi', S); draw(); });
    on(box, 'click', '[data-rm]', (e, t) => { S.splice(+t.dataset.rm, 1); put('l4-multi', S); draw(); });
    on(box, 'click', '[data-reset]', () => { S = [BLANK(0), BLANK(1), BLANK(2)]; put('l4-multi', S); draw(); });
    on(box, 'click', '[data-print]', () => window.print());
  });

  // ======================================================================
  // Accuracy trend (added to the Accuracy report)
  // ======================================================================
  window.L4Accuracy = list2 => {
    const q = {};
    (list2 || []).forEach(d => {
      const when = String(d.sold || d.saved || ''); if (!/^\d{4}-\d{2}/.test(when)) return;
      const key = when.slice(0, 4) + ' Q' + Math.ceil(+when.slice(5, 7) / 3), g = q[key] = q[key] || { arv:[], rep:[] };
      if (n(d.sale) > 0 && n(d.arv) > 0) g.arv.push(Math.abs(n(d.sale) - n(d.arv)) / n(d.arv) * 100);
      if (d.actrep !== '' && d.actrep != null && n(d.rep) > 0) g.rep.push(Math.abs(n(d.actrep) - n(d.rep)) / n(d.rep) * 100);
    });
    const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
    const keys = Object.keys(q).sort().filter(k => q[k].arv.length || q[k].rep.length);
    if (!keys.length) return '';
    const bar = v => v == null ? '-' : '<span class="l4-meter"><i style="width:' + Math.min(100, v * 3).toFixed(0) + '%"></i></span> ' + ltr(v.toFixed(1) + '%');
    return card('Trend by quarter', 'shorter bars are better', table(['Quarter', 'ARV off, on average', 'Repairs off, on average'], keys.map(k => tr([ltr(k), bar(avg(q[k].arv)), bar(avg(q[k].rep))]))));
  };

  // ======================================================================
  // Market presets and "save to a deal" on the calculators (window.L4Hook, owner only)
  // ======================================================================
  const CALC_KEYS = { wholesale:'Wholesale fee calculator', flip:'Flip profit calculator', brrrr:'BRRRR calculator', strental:'Short-term rental estimator', subdivide:'Land subdivision calculator', landnote:'Land note calculator',
    mobilehome:'Mobile home value estimator', netsheet:'Seller net sheet', closecost:'Closing cost estimator', transfertax:'Transfer tax by state', rental:'Rental and DSCR calculator', holding:'Holding cost calculator', equity:'Equity and payoff estimator',
    novation:'Novation calculator', subtocash:'Subject-to cash flow', wrap:'Wrap mortgage calculator', leaseoption:'Lease option calculator', noteyield:'Note investor yield',
    lotrent:'Mobile home park calculator', selfstorage:'Self-storage calculator', multifamily:'Small multifamily calculator', caprate:'Cap rate calculator', sellercompare:'Seller financing or cash',
    assigndc:'Assignment or double close', vacutil:'Vacant home utility costs', taxjump:'Property tax after a sale', closedate:'Closing date estimator', inspremium:'Insurance premium estimate', draws:'Contractor draw schedule', renoplan:'Renovation timeline', repairlib:'Repair line library',
    buyermax:'Buyer max price', investorret:'Investor return', reservecalc:'Vacancy and repair reserve', section8:'Section 8 rent limits' };
  const storeKey = k => (['rental', 'holding', 'equity'].includes(k) ? 'r45-' : 'l4-') + k;
  // h: { key, body, out (the result element), values() -> current inputs, reload() }
  window.L4Hook = async h => {
    if (!isOwner() || !CALC_KEYS[h.key]) return;
    const box = document.createElement('section'); box.className = 'p-card l4-noprint l4-hook';
    h.body.insertBefore(box, h.body.querySelector('form') ? h.body.querySelector('form').closest('section') : h.body.firstChild);
    const [pr, dl] = await Promise.all([list('preset', 500), deals()]);
    if (!box.isConnected) return;
    let presets = pr.rows.filter(r => r.data.calc === h.key);
    const draw = msg => {
      box.innerHTML = '<details><summary>Market presets and saving to a deal</summary><div class="px-form">' +
        f('Preset for a market', '<select data-preset>' + [['', 'Pick a preset']].concat(presets.map(r => [r.id, r.name])).map(([v, l]) => opt(v, l)).join('') + '</select>') +
        f('New preset name (a county or city)', '<input type="text" data-pname maxlength="80">') + '</div><div class="px-tools">' + btn('data-pload', 'Load preset', true) + btn('data-psave', 'Save these numbers as a preset', true) + btn('data-pdel', 'Delete preset', true) + '</div>' +
        '<div class="px-form">' + f('Deal in the Deal CRM', '<select data-deal>' + [['', 'Pick a deal']].concat(dl.rows.map(d => [d.id, d.label])).map(([v, l]) => opt(v, l)).join('') + '</select>') + '</div><div class="px-tools">' + btn('data-dsave', 'Save this result to the deal') +
        '<a class="p-btn is-ghost" href="#dealruns">Saved calculator runs</a><span class="p-hint" data-hmsg role="status">' + esc(msg || '') + '</span></div></details>';
      if (msg) box.querySelector('details').open = true;
    };
    draw('');
    const say = t => { box.querySelector('[data-hmsg]').textContent = t; };
    const reloadPresets = async () => { presets = (await list('preset', 500)).rows.filter(r => r.data.calc === h.key); };
    on(box, 'click', '[data-pload]', () => {
      const p = presets.find(r => String(r.id) === box.querySelector('[data-preset]').value); if (!p) return say('Pick a preset.');
      put(storeKey(h.key), Object.assign({}, h.values(), p.data.values)); h.reload();
    });
    on(box, 'click', '[data-psave]', async () => {
      const name = box.querySelector('[data-pname]').value.trim(); if (!name) return say('Name the preset first.');
      const r = await save({ kind:'preset', ukey:h.key + '|' + name.toLowerCase(), name, on_date:isoDay(new Date()), data:{ calc:h.key, values:h.values() } });
      if (r.error) return say('Could not save. Try again.');
      await reloadPresets(); draw('Saved.');
    });
    on(box, 'click', '[data-pdel]', async () => {
      const id = box.querySelector('[data-preset]').value; if (!id) return say('Pick a preset.');
      if (!confirm('Delete this preset?')) return;
      await drop(id); await reloadPresets(); draw('Deleted.');
    });
    on(box, 'click', '[data-dsave]', async (e, t) => {
      const id = box.querySelector('[data-deal]').value; if (!id) return say('Pick a deal.');
      const key = await crmKey(); if (!key) return say('Open the Deal CRM on this device first, so the numbers can be saved encrypted.');
      const out = [...h.out.querySelectorAll('.px-tile')].map(x => [x.querySelector('span').textContent, x.querySelector('b').textContent]);
      if (!out.length) return say('There is no result to save yet.');
      t.disabled = true;
      const r = await save({ kind:'deal_run', name:h.key, on_date:isoDay(new Date()), data:{ deal_id:id, enc:await enc({ calc:h.key, inputs:h.values(), results:out }, key) } });
      t.disabled = false;
      say(r.error ? 'Could not save. Try again.' : 'Saved to the deal.');
    });
  };

  make('dealruns', 'Every result you saved to a deal, newest first. The numbers are encrypted with your Deal CRM key.', async (box, ok, reload) => {
    const [r, dl] = await Promise.all([list('deal_run'), deals()]); if (!ok()) return;
    if (r.error) { box.innerHTML = loadErr(); return; }
    const key = await crmKey(); if (!ok()) return;
    if (!r.rows.length) { box.innerHTML = empty('Nothing saved yet. Open a calculator, choose a deal and save the result.'); return; }
    if (!key) { box.innerHTML = '<p class="p-card p-empty">' + esc('Open the Deal CRM on this device to read your saved runs.') + '</p><p><a class="p-btn" href="/app/deals/">Deal CRM</a></p>'; return; }
    const runs = [];
    for (const x of r.rows) { const o = await dec(x.data.enc, key); if (o) runs.push(Object.assign({ id:x.id, deal:x.data.deal_id, at:x.created_at || x.on_date }, o)); }
    if (!ok()) return;
    const ids = [...new Set(runs.map(x => x.deal))];
    let pick = store('l4-rundeal') || ids[0]; if (!ids.includes(pick)) pick = ids[0];
    const nameOfDeal = id => (dl.rows.find(d => String(d.id) === String(id)) || { label:'#' + String(id).slice(-4) }).label;
    const draw = () => {
      const mineRuns = runs.filter(x => x.deal === pick).sort((a, b) => String(b.at).localeCompare(String(a.at)));
      box.innerHTML = '<div class="px-form l4-noprint">' + f('Deal', sel('rdeal', pick, ids.map(i => [i, nameOfDeal(i)]))) + '</div>' +
        mineRuns.map(x => card(CALC_KEYS[x.calc] || x.calc, day(String(x.at).slice(0, 10)) + (String(x.at).length > 10 ? ', ' + fmtTime(x.at) : ''),
          '<div class="px-tiles">' + x.results.map(([l, v]) => '<div class="px-tile"><b dir="ltr">' + esc(v) + '</b><span>' + esc(l) + '</span></div>').join('') + '</div><div class="px-tools l4-noprint">' +
          btn('data-open="' + esc(x.id) + '"', 'Open these numbers in the calculator', true) + btn('data-del="' + esc(x.id) + '"', 'Delete', true) + '</div>')).join('');
    };
    draw();
    box.addEventListener('change', e => { if (e.target.name === 'rdeal') { pick = e.target.value; store('l4-rundeal', pick); draw(); } });
    on(box, 'click', '[data-open]', (e, t) => { const x = runs.find(y => String(y.id) === t.dataset.open); if (!x || !CALC_KEYS[x.calc]) return; put(storeKey(x.calc), x.inputs); location.hash = x.calc; });
    on(box, 'click', '[data-del]', async (e, t) => { if (!confirm('Delete this entry?')) return; await drop(t.dataset.del); if (ok()) reload(); });
  });

  // ======================================================================
  // Deal analysis sheet
  // ======================================================================
  make('dealreport', 'Pick a deal to see its numbers, its county market and your saved calculator results on one page.', async (box, ok) => {
    const dl = await deals(); if (!ok()) return;
    if (dl.error) { box.innerHTML = loadErr(); return; }
    if (!dl.rows.length) { box.innerHTML = empty('No deals yet.'); return; }
    let id = store('l4-reportdeal'); if (!dl.rows.some(d => String(d.id) === id)) id = String(dl.rows[0].id);
    const notes = load('l4-reportnotes', {});
    let serial = 0;
    const show = async () => {
      const mineId = ++serial, d = dl.rows.find(x => String(x.id) === id), county = cty(d.county), st = String(d.state || '').toUpperCase();
      const [m, c, rr, key] = await Promise.all([
        county && st ? safe(db().from('county_market').select('month,dom,ppsf,median_price,listings,state,county').eq('state', st).eq('county', county).order('month', { ascending:false }).limit(1)) : Promise.resolve({ data:[] }),
        county && st ? safe(db().from('county_cash').select('state,county,cash_share').eq('state', st).eq('county', county).limit(1)) : Promise.resolve({ data:[] }),
        list('deal_run'), crmKey()]);
      if (!ok() || mineId !== serial) return;
      const runs = [];
      for (const x of rr.rows.filter(x => String(x.data.deal_id) === id)) { const o = await dec(x.data.enc, key); if (o) runs.push(o); }
      if (!ok() || mineId !== serial) return;
      const mk = (m.data || [])[0], cs = (c.data || [])[0];
      const fact = (l, v) => v == null || v === '' ? null : tr([esc(l), '<span dir="auto">' + esc(v) + '</span>']);
      const usdOr = v => +v > 0 ? usd(+v) : '';
      box.querySelector('[data-res]').innerHTML = card(d.label, day(isoDay(new Date())), table(['Fact', 'Value'], [fact('Type', d.kind === 'house' ? 'House' : 'Land'), fact('Where', [d.county, d.state].filter(Boolean).join(', ')), fact('Acres', d.acreage), fact('Stage', d.stage),
          fact('Value', usdOr(d.value)), fact('Most you would offer', usdOr(d.max_offer)), fact('Paid', usdOr(d.paid)), fact('Sold', usdOr(d.sold)), fact('Under contract on', d.contract_on ? day(d.contract_on) : ''), fact('Closing on', d.closing_on ? day(d.closing_on) : '')].filter(Boolean))) +
        (mk ? card('County market', String(mk.month).slice(0, 7), table(['Fact', 'Value'], [fact('Days on market', mk.dom), fact('Price per sq ft', mk.ppsf ? usd(+mk.ppsf) : ''), fact('Median listing price', usdOr(mk.median_price)), fact('Active listings', mk.listings), fact('Cash sale share', cs && cs.cash_share != null ? cs.cash_share + '%' : '')].filter(Boolean))) : hint('No county market data for this county. Import it on the County market page.')) +
        runs.map(x => card(CALC_KEYS[x.calc] || x.calc, '', table(['Fact', 'Value'], x.results.map(([l, v]) => tr([esc(l), ltr(v)]))))).join('') +
        (notes[id] ? card('Your notes', '', '<p class="px-pre" dir="auto">' + esc(notes[id]) + '</p>') : '') +
        hint('For your own review. Estimates are not an appraisal, and nothing here is legal or tax advice.');
    };
    const form = () => { box.innerHTML = '<div class="px-form l4-noprint">' + f('Deal', sel('rdeal', id, dl.rows.map(d => [d.id, d.label]))) + f('Your notes for the sheet (kept on this device)', '<textarea name="notes" rows="3" maxlength="2000" dir="auto">' + esc(notes[id] || '') + '</textarea>', 'px-wide') + '</div><div class="px-tools l4-noprint">' + btn('data-print', 'Print or save as PDF') + '</div><div data-res></div>'; };
    form(); await show(); if (!ok()) return;
    box.addEventListener('change', e => {
      if (e.target.name === 'rdeal') { id = e.target.value; store('l4-reportdeal', id); form(); show(); }
      else if (e.target.name === 'notes') { notes[id] = e.target.value; put('l4-reportnotes', notes); show(); }
    });
    on(box, 'click', '[data-print]', () => window.print());
  });
})();
