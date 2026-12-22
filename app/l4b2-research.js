// Lane 4 batch 2 (Dec 22 2026): research and underwriting tools.
//   #researchtools  the list of these pages
//   #repairlist     repair estimate from a room list, with the ZIP cost level
//   #arvcomps       comps picker with adjustments and an ARV confidence score
//   #rentcomps      rent comps from listing text you paste
//   #ziptrend       price per square foot and days on market by ZIP, month by month   (owner)
//   #materials      material price list with dates                                    (owner)
//   #insnotes       insurance quotes and notes by area                                (owner)
//   #countylinks    property tax lookup links by county                               (owner)
// Saved records live in one table, research_items (owner only, RLS). The repair, comps and rent pages also work for
// people with Deal tools access, keeping their work on the device. Nothing is sent or paid.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, isoDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const load = (k, d) => { try { const v = JSON.parse(store('l4-' + k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => store('l4-' + k, JSON.stringify(v));
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const r0 = x => Math.round(x);
  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
  const tile = (v, l, s) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = l => '<div class="px-tiles">' + l.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const ltr = t => '<span dir="ltr">' + esc(t) + '</span>';
  const inp = (name, v, type, extra) => '<input type="' + (type || 'text') + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '"' + (type === 'number' ? ' step="any" inputmode="decimal"' : ' maxlength="200"') + (extra || '') + '>';
  const sel = (name, v, list) => '<select name="' + name + '">' + list.map(([x, l]) => opt(x, l, String(x) === String(v))).join('') + '</select>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const ST = 'AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY'.split(' ');
  const stateSel = (v, name) => sel(name || 'state', v, [['', 'Pick a state']].concat(ST.map(s => [s, s])));
  const zipOk = z => /^[0-9]{5}$/.test(z);
  const http = u => /^https?:\/\/[^\s]+$/i.test(u) ? u : '';
  const day = d => d ? fmtDay(d + (String(d).length === 10 ? 'T12:00' : ''), { month:'short', day:'numeric', year:'numeric' }) : '-';

  // ---------- saved records (owner only) ----------
  const list = async (kind, limit) => { const r = await safe(db().from('research_items').select('*').eq('kind', kind).order('on_date', { ascending:false }).limit(limit || 500)); return { rows:r.data || [], error:r.error }; };
  const save = row => safe(row.ukey ? db().from('research_items').upsert(row, { onConflict:'kind,ukey' }) : db().from('research_items').insert(row));
  const drop = id => safe(db().from('research_items').delete().eq('id', id));
  const loadErr = () => '<p class="p-empty">' + esc('Could not load your saved records. Try again.') + '</p>';

  const PAGES = [
    ['repairlist', 'Repair estimate by room', 'Room by room, with the cost level of the ZIP.', 'deals'],
    ['arvcomps', 'Comps picker and ARV score', 'Adjust sold comps and see how far to trust the number.', 'deals'],
    ['rentcomps', 'Rent comps', 'Paste free rental listings and read the middle rent.', 'deals'],
    ['ziptrend', 'ZIP price and days trends', 'Price per square foot and days on market, month by month.', 'owner'],
    ['materials', 'Material price list', 'What materials cost, with the date you checked.', 'owner'],
    ['insnotes', 'Insurance notes by area', 'Quotes and notes by ZIP or county.', 'owner'],
    ['countylinks', 'Property tax links by county', 'The county page you look taxes up on.', 'owner']
  ];
  const mine = () => PAGES.filter(p => p[3] !== 'owner' || isOwner());
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="Research tools">' + mine().map(([k, t]) => '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';
  V.researchtools = { title:'Research tools', sec:'deals', open(el, ok){
    const body = page(el, 'Deals', 'Research tools', 'Underwriting and research helpers beside your calculators.');
    if (!ok()) return;
    body.innerHTML = '<div class="l4-hub">' + mine().map(([k, t, d]) => '<a class="p-card" href="#' + k + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>';
  }};
  // Page shell: returns the content box, or null when the person has moved on
  function make(key, sub, open){
    const p = PAGES.find(x => x[0] === key);
    V[key] = { title:p[1], sec:p[3], async open(el, ok){
      const body = page(el, 'Deals', p[1], sub);
      if (!ok()) return;
      body.innerHTML = nav(key) + '<div class="l4-out"></div>';
      await open(body.querySelector('.l4-out'), ok);
    }};
  }
  // One listener per kind of event on the page box (the box is new on every open)
  const on = (box, type, sel2, fn) => box.addEventListener(type, e => { const t = e.target.closest(sel2); if (t && box.contains(t)) fn(e, t); });

  // ======================================================================
  // Repair estimate from a room list
  // ======================================================================
  // key: [label, unit, starting price, how it is counted]
  const WORK = {
    paint:['Paint', 'per sq ft of floor', 3], floor:['New flooring', 'per sq ft', 5.5], drywall:['Drywall repair', 'per room', 450], door:['Interior door', 'each', 275], window:['Window', 'each', 600],
    kitchen:['Kitchen remodel', 'each', 12000], bath:['Bathroom remodel', 'each', 6500], appliances:['Appliance set', 'per set', 3000],
    roof:['Roof replacement', 'per 100 sq ft', 475], hvac:['Heating and cooling system', 'each', 7500], heater:['Water heater', 'each', 1600], panel:['Electrical panel', 'each', 2600],
    plumbing:['Replumb', 'whole house', 6000], foundation:['Foundation repair', 'whole house', 7000], exterior:['Exterior paint', 'whole house', 3500], cleanup:['Trash out and dumpster', 'whole house', 1200], yard:['Yard cleanup', 'whole house', 800], permits:['Permits', 'whole house', 800]
  };
  const ROOM_WORK = ['paint', 'floor', 'drywall'];
  const HOUSE = ['roof', 'hvac', 'heater', 'panel', 'plumbing', 'foundation', 'exterior', 'cleanup', 'yard', 'permits'];
  const TYPES = [['room', 'Room'], ['kitchen', 'Kitchen'], ['bath', 'Bathroom']];
  make('repairlist', 'Add the rooms, tick the work, and the total follows the cost level of the ZIP. The House calculator stays as it is.', async (box, ok) => {
    const S = Object.assign({ zip:'', quality:'1', extra:10, rooms:[{ name:'Living room', type:'room', sqft:250, paint:true, floor:true }, { name:'Kitchen', type:'kitchen', sqft:150, paint:true, floor:true }, { name:'Bathroom', type:'bath', sqft:50, paint:true }], house:{}, prices:{}, factor:1, area:'' }, load('repair', {}));
    const price = k => S.prices[k] == null || S.prices[k] === '' ? WORK[k][2] : n(S.prices[k]);
    const calc = () => {
      const q = n(S.quality) || 1, lines = {};
      const add = (k, qty) => { if (qty > 0) lines[k] = (lines[k] || 0) + qty; };
      S.rooms.forEach(r => {
        if (r.paint) add('paint', n(r.sqft)); if (r.floor) add('floor', n(r.sqft)); if (r.drywall) add('drywall', 1);
        add('door', n(r.door)); add('window', n(r.window));
        if (r.type === 'kitchen' && r.remodel) add('kitchen', 1); if (r.type === 'bath' && r.remodel) add('bath', 1); if (r.type === 'kitchen' && r.appliances) add('appliances', 1);
      });
      HOUSE.forEach(k => add(k, n(S.house[k])));
      const rows = Object.keys(lines).map(k => ({ k, qty:lines[k], each:price(k) * q * S.factor, sum:lines[k] * price(k) * q * S.factor }));
      const sub = rows.reduce((a, x) => a + x.sum, 0), extra = sub * n(S.extra) / 100;
      return { rows, sub, extra, total:sub + extra };
    };
    const results = () => {
      const c = calc();
      if (!c.rows.length) return empty('Tick some work to see the estimate.');
      return tiles([tile(usd(r0(c.total)), 'Repair estimate', 'with the cushion'), tile(usd(r0(c.sub)), 'Before the cushion', ''), tile(S.factor.toFixed(2) + 'x', 'ZIP cost level', S.area || 'US average')]) +
        card('Line by line', '', table(['Work', 'Quantity', 'Price each', 'Cost'], c.rows.map(x => tr([esc(WORK[x.k][0]), ltr(String(r0(x.qty))), usd(Math.round(x.each * 100) / 100), usd(r0(x.sum))])).concat(tr(['Cushion for surprises', '', '', usd(r0(c.extra))]))));
    };
    const check = (i, k, label) => '<label class="l4-check"><input type="checkbox" data-room="' + i + '" name="' + k + '"' + (S.rooms[i][k] ? ' checked' : '') + '> <span>' + esc(label) + '</span></label>';
    const room = (r, i) => '<fieldset class="l4-room"><legend>' + ltr(String(i + 1)) + '</legend><div class="px-form">' +
      f('Room name', '<input type="text" data-room="' + i + '" name="name" value="' + esc(r.name) + '" maxlength="60">') +
      f('Type', '<select data-room="' + i + '" name="type">' + TYPES.map(([x, l]) => opt(x, l, r.type === x)).join('') + '</select>') +
      f('Floor (sq ft)', '<input type="number" inputmode="decimal" min="0" data-room="' + i + '" name="sqft" value="' + esc(r.sqft) + '">') +
      f('New doors', '<input type="number" inputmode="numeric" min="0" data-room="' + i + '" name="door" value="' + esc(r.door || '') + '">') +
      f('New windows', '<input type="number" inputmode="numeric" min="0" data-room="' + i + '" name="window" value="' + esc(r.window || '') + '">') + '</div><div class="l4-checks">' +
      check(i, 'paint', 'Paint') + check(i, 'floor', 'New flooring') + check(i, 'drywall', 'Drywall repair') +
      (r.type === 'room' ? '' : check(i, 'remodel', 'Full remodel')) + (r.type === 'kitchen' ? check(i, 'appliances', 'Appliance set') : '') +
      btn('data-roomdel="' + i + '"', 'Remove room', true) + '</div></fieldset>';
    const draw = () => {
      box.innerHTML = '<section class="p-card l4-noprint"><div class="px-form">' + f('ZIP', inp('zip', S.zip, 'text', ' inputmode="numeric" maxlength="5"')) +
        f('Finish level', sel('quality', S.quality, [['0.8', 'Basic rental'], ['1', 'Standard'], ['1.4', 'High end']])) + f('Cushion for surprises (%)', inp('extra', S.extra, 'number', ' min="0"')) +
        '</div><div class="px-tools">' + btn('data-zipgo', 'Use this ZIP’s cost level') + '<span class="p-hint" role="status" data-zipmsg></span></div></section>' +
        '<section class="p-card l4-noprint"><h3>Rooms</h3>' + S.rooms.map(room).join('') + '<div class="px-tools">' + btn('data-roomadd', 'Add a room', true) + '</div></section>' +
        '<section class="p-card l4-noprint"><h3>Whole house (quantity, blank = none)</h3><div class="px-form">' +
          HOUSE.map(k => f(WORK[k][0], '<input type="number" inputmode="decimal" min="0" data-house="' + k + '" value="' + esc(S.house[k] || '') + '">')).join('') + '</div></section>' +
        '<details class="p-card l4-noprint"><summary>Change the starting prices</summary><div class="px-form">' +
          Object.keys(WORK).map(k => f(WORK[k][0], '<input type="number" inputmode="decimal" min="0" step="any" data-price="' + k + '" placeholder="' + WORK[k][2] + '" value="' + esc(S.prices[k] == null ? '' : S.prices[k]) + '"><small>' + esc(WORK[k][1]) + '</small>')).join('') + '</div></details>' +
        '<div data-res>' + results() + '</div><div class="px-tools l4-noprint">' + btn('data-print', 'Print or save as PDF') + btn('data-reset', 'Start over', true) + '</div>' +
        hint('The starting prices are rough US placeholders, not quotes. Replace them with prices from your own contractor bids.');
    };
    const redo = () => { put('repair', S); const r = box.querySelector('[data-res]'); const h = results(); if (r && r.innerHTML !== h) r.innerHTML = h; };
    draw();
    box.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.room != null) { S.rooms[+t.dataset.room][t.name] = t.type === 'checkbox' ? t.checked : t.value; }
      else if (t.dataset.house) S.house[t.dataset.house] = t.value;
      else if (t.dataset.price) S.prices[t.dataset.price] = t.value;
      else if (t.name === 'zip') { S.zip = t.value.trim(); S.factor = 1; S.area = ''; }
      else if (t.name === 'quality' || t.name === 'extra') S[t.name] = t.value;
      else return;
      redo();
    });
    box.addEventListener('change', e => { if (e.target.name === 'type' && e.target.dataset.room != null) { put('repair', S); draw(); } });
    on(box, 'click', '[data-roomadd]', () => { S.rooms.push({ name:'', type:'room', sqft:120, paint:true }); put('repair', S); draw(); });
    on(box, 'click', '[data-roomdel]', (e, t) => { S.rooms.splice(+t.dataset.roomdel, 1); put('repair', S); draw(); });
    on(box, 'click', '[data-print]', () => window.print());
    on(box, 'click', '[data-reset]', () => { put('repair', {}); V.repairlist.open(box.closest('.p-wrap').parentElement, ok); });
    on(box, 'click', '[data-zipgo]', async (e, t) => {
      const msg = () => box.querySelector('[data-zipmsg]');
      if (!zipOk(S.zip)) { msg().textContent = 'Enter a five-digit ZIP.'; return; }
      t.disabled = true;
      const r = await safe(db().rpc('rehab_zip_factor', { p_zip:S.zip }));
      if (!ok()) return;
      t.disabled = false;
      const d = r.data;
      if (r.error || !d || !d.ok) { msg().textContent = 'No cost level for this ZIP. The US average is used.'; return; }
      S.factor = +d.factor; S.area = d.area; redo(); msg().textContent = 'Cost level applied.';
    });
  });

  // ======================================================================
  // Comps picker with adjustments, and ARV confidence
  // ======================================================================
  const COND = [['1', 'Rough'], ['2', 'Needs work'], ['3', 'Average'], ['4', 'Updated'], ['5', 'Like new']];
  const COMP_FIELDS = [['address', 'Address or name', 'text'], ['price', 'Sold price ($)', 'number'], ['sqft', 'Size (sq ft)', 'number'], ['year', 'Year built', 'number'], ['beds', 'Bedrooms', 'number'], ['baths', 'Bathrooms', 'number'], ['cond', 'Condition', 'cond'], ['miles', 'Miles away', 'number'], ['sold', 'Sold on', 'date']];
  const ADJ = [['sizePct', 'Value of extra size (% of comp price per sq ft)'], ['perYear', 'Per year newer or older ($)'], ['perCond', 'Per condition step, per sq ft ($)'], ['perBed', 'Per bedroom ($)'], ['perBath', 'Per bathroom ($)'], ['perMonth', 'Market change per month since sold (%)']];
  function adjust(subject, c, a){
    const price = n(c.price), size = n(c.sqft);
    if (!price) return null;
    const months = c.sold ? Math.max(0, (Date.now() - new Date(c.sold + 'T12:00')) / 2629800000) : 0;
    let adj = 0;
    if (size && n(subject.sqft)) adj += (n(subject.sqft) - size) * (price / size) * n(a.sizePct) / 100;
    if (n(c.year) && n(subject.year)) adj += (n(subject.year) - n(c.year)) * n(a.perYear);
    adj += (n(subject.cond) - n(c.cond || 3)) * n(a.perCond) * (size || n(subject.sqft));
    if (c.beds !== '' && c.beds != null && subject.beds !== '') adj += (n(subject.beds) - n(c.beds)) * n(a.perBed);
    if (c.baths !== '' && c.baths != null && subject.baths !== '') adj += (n(subject.baths) - n(c.baths)) * n(a.perBath);
    adj += price * n(a.perMonth) / 100 * months;
    return { value:price + adj, adj, months };
  }
  // 0 to 100: how many comps, how near, how recent, how similar in size, and how closely they agree
  function confidence(subject, used){
    if (!used.length) return null;
    const part = (x, good, bad) => Math.max(0, Math.min(1, (bad - x) / (bad - good)));
    const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
    const miles = used.filter(u => u.c.miles !== '' && u.c.miles != null), dated = used.filter(u => u.c.sold), sized = used.filter(u => n(u.c.sqft) && n(subject.sqft));
    const vals = used.map(u => u.value), mid = median(vals);
    const parts = {
      count: 35 * Math.min(used.length, 6) / 6,
      near: miles.length ? 25 * part(avg(miles.map(u => n(u.c.miles))), .5, 5) * miles.length / used.length : 0,
      recent: dated.length ? 20 * part(avg(dated.map(u => u.months)), 3, 18) * dated.length / used.length : 0,
      size: sized.length ? 10 * part(avg(sized.map(u => Math.abs(n(u.c.sqft) - n(subject.sqft)) / n(subject.sqft) * 100)), 5, 35) * sized.length / used.length : 0,
      agree: used.length > 1 && mid > 0 ? 10 * part((Math.max(...vals) - Math.min(...vals)) / mid * 100, 10, 40) : 0
    };
    let score = Object.values(parts).reduce((a, b) => a + b, 0);
    if (used.length < 3) score = Math.min(score, 40);
    return { score:Math.round(score), parts };
  }
  window.L4Research = { adjust, confidence, parseRent };
  make('arvcomps', 'Type the house and the sold comps. Untick a comp to leave it out. The score says how far to trust the number.', async (box, ok) => {
    const blank = () => ({ use:true, address:'', price:'', sqft:'', year:'', beds:'', baths:'', cond:'3', miles:'', sold:'' });
    const S = Object.assign({ name:'', subject:{ sqft:1400, year:1985, beds:3, baths:2, cond:'4' }, comps:[blank(), blank(), blank()], adj:{ sizePct:50, perYear:500, perCond:12, perBed:5000, perBath:4000, perMonth:0 } }, load('arv', {}));
    let saved = { rows:[], error:null };
    if (isOwner()) { saved = await list('arv', 100); if (!ok()) return; }
    const used = () => S.comps.map((c, i) => { const a = c.use ? adjust(S.subject, c, S.adj) : null; return a ? { i, c, ...a } : null; }).filter(Boolean);
    const results = () => {
      const u = used(); if (!u.length) return empty('Enter at least one comp with a sold price.');
      const vals = u.map(x => x.value), c = confidence(S.subject, u);
      const label = c.score >= 75 ? 'Strong' : c.score >= 50 ? 'Fair' : 'Weak';
      const tips = [];
      if (u.length < 3) tips.push('Use at least three comps.');
      if (c.parts.near < 15) tips.push('Find comps that are closer, and fill in the miles.');
      if (c.parts.recent < 12) tips.push('Find more recent sales, and fill in the sold dates.');
      if (u.length > 1 && c.parts.agree < 5) tips.push('The adjusted prices are far apart. Check the outlier.');
      return tiles([tile(usd(r0(median(vals))), 'ARV, middle value', ''), tile(usd(r0(Math.min(...vals))), 'Low', ''), tile(usd(r0(Math.max(...vals))), 'High', ''), tile(c.score + ' / 100', 'Confidence', label)]) +
        tips.map(hint).join('') + card('Adjusted comps', '', table(['Comp', 'Sold price', 'Adjustment', 'Adjusted'], u.map(x => tr([esc(x.c.address) || ltr('#' + (x.i + 1)), usd(n(x.c.price)), ltr((x.adj < 0 ? '-' : '+') + usd(Math.abs(r0(x.adj)))), usd(r0(x.value))]))));
    };
    const cell = (i, [k, l, type]) => f(l, type === 'cond' ? '<select data-comp="' + i + '" name="' + k + '">' + COND.map(([x, t]) => opt(x, t, String(S.comps[i][k]) === x)).join('') + '</select>'
      : '<input type="' + type + '" data-comp="' + i + '" name="' + k + '" value="' + esc(S.comps[i][k]) + '"' + (type === 'number' ? ' step="any" min="0" inputmode="decimal"' : ' maxlength="120"') + '>');
    const draw = () => {
      box.innerHTML = '<section class="p-card l4-noprint"><h3>The house</h3><div class="px-form">' + COMP_FIELDS.filter(x => ['sqft', 'year', 'beds', 'baths', 'cond'].includes(x[0])).map(([k, l, type]) =>
          f(l, type === 'cond' ? '<select data-subject name="' + k + '">' + COND.map(([x, t]) => opt(x, t, String(S.subject[k]) === x)).join('') + '</select>' : '<input type="number" step="any" min="0" data-subject name="' + k + '" value="' + esc(S.subject[k]) + '">')).join('') + '</div></section>' +
        '<section class="p-card l4-noprint"><h3>Sold comps</h3>' + S.comps.map((c, i) => '<fieldset class="l4-room"><legend>' + ltr(String(i + 1)) + '</legend><div class="px-form">' + COMP_FIELDS.map(x => cell(i, x)).join('') + '</div><div class="l4-checks">' +
          '<label class="l4-check"><input type="checkbox" data-comp="' + i + '" name="use"' + (c.use ? ' checked' : '') + '> <span>Use this comp</span></label>' + btn('data-compdel="' + i + '"', 'Remove comp', true) + '</div></fieldset>').join('') +
          '<div class="px-tools">' + btn('data-compadd', 'Add a comp', true) + '</div></section>' +
        '<details class="p-card l4-noprint"><summary>Adjustment amounts</summary><div class="px-form">' + ADJ.map(([k, l]) => f(l, '<input type="number" step="any" data-adj name="' + k + '" value="' + esc(S.adj[k]) + '">')).join('') + '</div></details>' +
        '<div data-res>' + results() + '</div><div class="px-tools l4-noprint">' + btn('data-print', 'Print or save as PDF') + btn('data-reset', 'Start over', true) + '</div>' +
        (isOwner() ? '<section class="p-card l4-noprint"><h3>Saved comp sets</h3><div class="px-form">' + f('Name this set', '<input type="text" data-setname maxlength="120" value="' + esc(S.name) + '">') + '</div><div class="px-tools">' + btn('data-saveset', 'Save this set') + '<span class="p-hint" role="status" data-msg></span></div>' +
          (saved.error ? loadErr() : saved.rows.length ? saved.rows.map(r => '<div class="p-row"><span><b>' + esc(r.name) + '</b><br><small>' + esc(day(r.on_date)) + '</small></span><span>' + btn('data-openset="' + esc(r.id) + '"', 'Open', true) + btn('data-delset="' + esc(r.id) + '"', 'Delete', true) + '</span></div>').join('') : empty('Nothing saved yet.')) + '</section>' : '') +
        hint('The adjustment amounts are starting guesses. Set them from what buyers in your market pay. This is not an appraisal.');
    };
    const redo = () => { put('arv', S); const r = box.querySelector('[data-res]'); const h = results(); if (r && r.innerHTML !== h) r.innerHTML = h; };
    draw();
    box.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.comp != null) S.comps[+t.dataset.comp][t.name] = t.type === 'checkbox' ? t.checked : t.value;
      else if (t.matches('[data-subject]')) S.subject[t.name] = t.value;
      else if (t.matches('[data-adj]')) S.adj[t.name] = t.value;
      else if (t.matches('[data-setname]')) S.name = t.value;
      else return;
      redo();
    });
    on(box, 'click', '[data-compadd]', () => { S.comps.push(blank()); put('arv', S); draw(); });
    on(box, 'click', '[data-compdel]', (e, t) => { S.comps.splice(+t.dataset.compdel, 1); put('arv', S); draw(); });
    on(box, 'click', '[data-print]', () => window.print());
    on(box, 'click', '[data-reset]', () => { put('arv', {}); V.arvcomps.open(box.closest('.p-wrap').parentElement, ok); });
    on(box, 'click', '[data-saveset]', async () => {
      const msg = box.querySelector('[data-msg]');
      if (!S.name.trim()) { msg.textContent = 'Name the set first.'; return; }
      const r = await save({ kind:'arv', ukey:S.name.trim().toLowerCase(), name:S.name.trim(), on_date:isoDay(new Date()), data:{ subject:S.subject, comps:S.comps, adj:S.adj } });
      if (r.error) { msg.textContent = 'Could not save. Try again.'; return; }
      saved = await list('arv', 100); if (!ok()) return; draw(); box.querySelector('[data-msg]').textContent = 'Saved.';
    });
    on(box, 'click', '[data-openset]', (e, t) => { const r = saved.rows.find(x => String(x.id) === t.dataset.openset); if (!r) return; Object.assign(S, r.data, { name:r.name }); put('arv', S); draw(); });
    on(box, 'click', '[data-delset]', async (e, t) => { if (!confirm('Delete this saved set?')) return; await drop(t.dataset.delset); saved = await list('arv', 100); if (ok()) draw(); });
  });

  // ======================================================================
  // Rent comps from pasted listings
  // ======================================================================
  // One listing per line: the rent is the first $ amount (or a bare number from 200 to 20000), beds and size are read if written
  function parseRent(text){
    return String(text || '').split('\n').map(line => {
      const l = line.trim(); if (!l) return null;
      const money = l.match(/\$\s*(\d{1,3}(?:,\d{3})+|\d+)/);
      const beds = l.match(/(\d+(?:\.\d+)?)\s*(?:bd|br|bed|beds|bedroom|bedrooms)\b/i) || (/\bstudio\b/i.test(l) ? [0, '0'] : null);
      const sqft = l.match(/(\d{1,3}(?:,\d{3})+|\d{3,5})\s*(?:sq\.?\s?ft|sqft|sf|square feet)/i);
      let rent = money ? n(money[1]) : null;
      if (rent == null) { const bare = l.match(/^(\d{3,5})\b/); rent = bare ? +bare[1] : null; }
      if (!rent || rent < 200 || rent > 20000) return { line:l, rent:null };
      return { line:l, rent, beds:beds ? +beds[1] : null, sqft:sqft ? n(sqft[1]) : null };
    }).filter(Boolean);
  }
  make('rentcomps', 'Copy rental listings from any free site, one per line, with the price and if possible the bedrooms and square feet.', async (box, ok) => {
    const S = Object.assign({ zip:'', beds:'', text:'' }, load('rent', {}));
    let saved = { rows:[], error:null }, zori = null, seen = '';
    if (isOwner()) { saved = await list('rent', 100); if (!ok()) return; }
    const results = () => {
      const all = parseRent(S.text), good = all.filter(x => x.rent), skipped = all.length - good.length;
      const pick = S.beds === '' ? good : good.filter(x => x.beds === +S.beds);
      if (!pick.length) return empty(good.length ? 'No listing has that number of bedrooms.' : 'Paste listings above, one per line.');
      const rents = pick.map(x => x.rent), per = pick.filter(x => x.sqft).map(x => x.rent / x.sqft);
      return tiles([tile(usd(r0(median(rents))), 'Middle rent', ''), tile(usd(Math.min(...rents)), 'Low', ''), tile(usd(Math.max(...rents)), 'High', ''), tile(String(pick.length), 'Listings counted', ''),
          per.length ? tile('$' + median(per).toFixed(2), 'Rent per sq ft', '') : '', zori ? tile(usd(r0(zori.v)), 'Zillow typical rent in this ZIP', zori.m) : '']) +
        (skipped ? hint('Lines with no price were left out.') : '') +
        card('Listings', '', table(['Rent', 'Bedrooms', 'Size', 'Listing'], pick.map(x => tr([usd(x.rent), x.beds == null ? '-' : ltr(String(x.beds)), x.sqft ? ltr(String(x.sqft)) : '-', '<span dir="auto">' + esc(x.line.slice(0, 120)) + '</span>']))));
    };
    const redo = () => { put('rent', S); const r = box.querySelector('[data-res]'); const h = results(); if (r && r.innerHTML !== h) r.innerHTML = h; };
    const lookup = async () => {
      if (!isOwner() || !zipOk(S.zip) || seen === S.zip) return;
      seen = S.zip; zori = null;
      const r = await safe(db().from('zip_market').select('zori,zori_month').eq('zip', S.zip).maybeSingle());
      if (!ok() || seen !== S.zip) return;
      if (r.data && r.data.zori) zori = { v:+r.data.zori, m:String(r.data.zori_month || '').slice(0, 7) };
      redo();
    };
    const draw = () => {
      box.innerHTML = '<section class="p-card l4-noprint"><div class="px-form">' + f('ZIP (optional)', inp('zip', S.zip, 'text', ' inputmode="numeric" maxlength="5"')) +
        f('Bedrooms to count', sel('beds', S.beds, [['', 'All'], ['0', 'Studio'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']])) +
        f('Listings, one per line', '<textarea name="text" rows="8" dir="auto" placeholder="$1,450 3 bd 2 ba 1,200 sqft Oak St">' + esc(S.text) + '</textarea>', 'px-wide') + '</div></section>' +
        '<div data-res>' + results() + '</div>' +
        (isOwner() ? '<section class="p-card l4-noprint"><div class="px-tools">' + btn('data-saveset', 'Save for this ZIP') + '<span class="p-hint" role="status" data-msg></span></div>' +
          (saved.error ? loadErr() : saved.rows.length ? saved.rows.map(r => '<div class="p-row"><span><b>' + ltr(r.zip || r.name) + '</b><br><small>' + esc(day(r.on_date)) + '</small></span><span>' + btn('data-openset="' + esc(r.id) + '"', 'Open', true) + btn('data-delset="' + esc(r.id) + '"', 'Delete', true) + '</span></div>').join('') : empty('Nothing saved yet.')) + '</section>' : '') +
        hint('Asking rents are often higher than signed rents. Count places that match the size, condition and street.');
    };
    draw(); lookup();
    box.addEventListener('input', e => { const t = e.target; if (!['zip', 'beds', 'text'].includes(t.name)) return; S[t.name] = t.value; if (t.name === 'zip') zori = null, seen = ''; redo(); lookup(); });
    on(box, 'click', '[data-saveset]', async () => {
      const msg = box.querySelector('[data-msg]');
      if (!zipOk(S.zip) || !S.text.trim()) { msg.textContent = 'Enter a five-digit ZIP and paste some listings first.'; return; }
      const r = await save({ kind:'rent', ukey:S.zip, zip:S.zip, name:S.zip, on_date:isoDay(new Date()), data:{ text:S.text.slice(0, 20000), beds:S.beds } });
      if (r.error) { msg.textContent = 'Could not save. Try again.'; return; }
      saved = await list('rent', 100); if (!ok()) return; draw(); box.querySelector('[data-msg]').textContent = 'Saved.';
    });
    on(box, 'click', '[data-openset]', (e, t) => { const r = saved.rows.find(x => String(x.id) === t.dataset.openset); if (!r) return; S.zip = r.zip; S.text = r.data.text || ''; S.beds = r.data.beds || ''; put('rent', S); draw(); lookup(); });
    on(box, 'click', '[data-delset]', async (e, t) => { if (!confirm('Delete this saved set?')) return; await drop(t.dataset.delset); saved = await list('rent', 100); if (ok()) draw(); });
  });

  // ======================================================================
  // ZIP trends: price per square foot and days on market
  // ======================================================================
  // Reads a Realtor.com ZIP inventory file (current or history) line by line, so a very large file is fine
  async function readZipFile(file, zips, onProgress){
    const gz = /\.gz$/i.test(file.name), stream = gz ? file.stream().pipeThrough(new DecompressionStream('gzip')) : file.stream();
    const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '', head = null, read = 0; const out = [];
    const cells = l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(c => c.replace(/,$/, '').replace(/^"|"$/g, ''));
    const take = line => {
      if (!head) { const h = cells(line).map(x => x.trim().toLowerCase()); head = { m:h.indexOf('month_date_yyyymm'), z:h.indexOf('postal_code'), p:h.indexOf('median_listing_price_per_square_foot'), d:h.indexOf('median_days_on_market'), pr:h.indexOf('median_listing_price') }; if (head.m < 0 || head.z < 0) throw new Error('columns'); return; }
      const c = cells(line), z = String(c[head.z] || '').padStart(5, '0');
      if (!zips.includes(z)) return;
      const m = String(c[head.m] || ''); if (!/^\d{6}$/.test(m)) return;
      out.push({ zip:z, month:m.slice(0, 4) + '-' + m.slice(4) + '-01', ppsf:n(c[head.p]) || null, dom:n(c[head.d]) || null, price:n(c[head.pr]) || null });
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      read += value.length; buf += value;
      const lines = buf.split(/\r?\n/); buf = lines.pop();
      lines.forEach(l => l && take(l));
      onProgress(read);
    }
    if (buf) take(buf);
    return out;
  }
  const chart = (pts, label, fmt) => {
    const p = pts.filter(x => x.v != null);
    if (p.length < 2) return hint('A line appears once there are two months or more.');
    const W = 600, H = 180, lo = Math.min(...p.map(x => x.v)), hi = Math.max(...p.map(x => x.v)), span = hi - lo || 1;
    const X = i => 10 + i * (W - 20) / (p.length - 1), Y = v => H - 16 - (v - lo) / span * (H - 40);
    return '<div dir="ltr"><svg class="l4-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '"><polyline fill="none" stroke="var(--p-accent)" stroke-width="2.5" points="' + p.map((x, i) => X(i).toFixed(1) + ',' + Y(x.v).toFixed(1)).join(' ') + '"/>' +
      p.map((x, i) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(x.v).toFixed(1) + '" r="3" fill="var(--p-accent)"><title>' + esc(x.m + ': ' + fmt(x.v)) + '</title></circle>').join('') +
      '<text x="10" y="14" font-size="12" fill="currentColor">' + esc(fmt(hi)) + '</text><text x="10" y="' + (H - 2) + '" font-size="12" fill="currentColor">' + esc(p[0].m + '  ' + fmt(lo)) + '</text><text x="' + (W - 10) + '" y="' + (H - 2) + '" text-anchor="end" font-size="12" fill="currentColor">' + esc(p[p.length - 1].m) + '</text></svg></div>';
  };
  make('ziptrend', 'Median price per square foot and days on market for a ZIP, month by month.', async (box, ok) => {
    let zip = load('ziptrend', ''), rows = [], now = null, err = null, busy = 0;
    const draw = msg => {
      const pts = rows.filter(r => r.zip === zip).map(r => ({ m:String(r.on_date).slice(0, 7), ppsf:r.data.ppsf, dom:r.data.dom, price:r.data.price })).sort((a, b) => a.m.localeCompare(b.m));
      const last = pts[pts.length - 1], first = pts.length > 1 ? pts[Math.max(0, pts.length - 13)] : null;
      const change = k => first && last && first[k] && last[k] ? (last[k] - first[k]) / first[k] * 100 : null;
      const c1 = change('ppsf'), c2 = change('dom');
      box.innerHTML = '<section class="p-card l4-noprint"><form class="px-form" data-zipform novalidate>' + f('ZIP', inp('zip', zip, 'text', ' inputmode="numeric" maxlength="5"')) + '<button type="submit" class="p-btn">Show</button></form><p class="p-hint" role="status" data-msg>' + esc(msg || '') + '</p></section>' +
        (err ? loadErr() : '') +
        (!zipOk(zip) ? empty('Enter a ZIP.') : !pts.length ? empty('No months saved for this ZIP yet. Import the history file below.') :
          (now && now.name ? '<p class="p-hint" dir="ltr">' + esc(now.name) + '</p>' : '') +
          tiles([tile(last.ppsf ? usd(last.ppsf) : '-', 'Price per sq ft now', last.m), tile(last.dom != null ? String(last.dom) : '-', 'Days on market now', last.m),
            tile(c1 == null ? '-' : (c1 > 0 ? '+' : '') + c1.toFixed(1) + '%', 'Price per sq ft change', first ? 'since ' + first.m : ''), tile(c2 == null ? '-' : (c2 > 0 ? '+' : '') + c2.toFixed(1) + '%', 'Days on market change', first ? 'since ' + first.m : '')]) +
          card('Price per sq ft', '', chart(pts.map(p => ({ m:p.m, v:p.ppsf })), 'Price per sq ft', v => '$' + r0(v))) +
          card('Days on market', '', chart(pts.map(p => ({ m:p.m, v:p.dom })), 'Days on market', v => String(r0(v)))) +
          card('Month by month', '', table(['Month', 'Median list price', 'Price per sq ft', 'Days on market'], pts.slice().reverse().map(p => tr([ltr(p.m), p.price ? usd(p.price) : '-', p.ppsf ? usd(p.ppsf) : '-', p.dom == null ? '-' : ltr(String(p.dom))]))))) +
        '<section class="p-card l4-noprint"><h3>Import history</h3><p class="p-hint">Download the free ZIP inventory history file from <a href="https://www.realtor.com/research/data/" target="_blank" rel="noopener noreferrer">Realtor.com research data</a>, then choose it here. It is read on this device and only the ZIPs you name are saved.</p><div class="px-form">' +
          f('ZIPs to keep, separated by commas', '<input type="text" data-zips maxlength="200" value="' + esc(zip) + '">') + f('File (.csv or .csv.gz)', '<input type="file" data-file accept=".csv,.gz,text/csv">') + '</div></section>';
    };
    const refresh = async () => {
      const mine2 = ++busy; now = null;
      if (!zipOk(zip)) { rows = []; return draw(); }
      const [cur, his] = await Promise.all([safe(db().from('zip_market').select('zip,name,month,ppsf,dom,median_list_price').eq('zip', zip).maybeSingle()), safe(db().from('research_items').select('*').eq('kind', 'zip_month').eq('zip', zip).limit(200))]);
      if (!ok() || mine2 !== busy) return;
      now = cur.data || null; err = his.error; rows = his.data || [];
      // keep this month's figures, so a trend builds up even without an import
      if (now && now.month && !his.error) {
        const m = String(now.month).slice(0, 10);
        if (!rows.some(r => String(r.on_date).slice(0, 7) === m.slice(0, 7))) {
          const row = { kind:'zip_month', ukey:zip + '|' + m.slice(0, 7), zip, name:zip, on_date:m, data:{ ppsf:now.ppsf == null ? null : +now.ppsf, dom:now.dom == null ? null : +now.dom, price:now.median_list_price == null ? null : +now.median_list_price } };
          await save(row); if (!ok() || mine2 !== busy) return; rows.push(row);
        }
      }
      draw();
    };
    draw(); await refresh(); if (!ok()) return;
    box.addEventListener('submit', e => { e.preventDefault(); const z = e.target.elements.zip.value.trim(); if (!zipOk(z)) { box.querySelector('[data-msg]').textContent = 'Enter a five-digit ZIP.'; return; } zip = z; put('ziptrend', z); refresh(); });
    box.addEventListener('change', async e => {
      const file = e.target.matches('[data-file]') && e.target.files[0]; if (!file) return;
      const zips = box.querySelector('[data-zips]').value.split(/[^0-9]+/).filter(zipOk).slice(0, 20);
      const msg = t => { const m = box.querySelector('[data-msg]'); if (m) m.textContent = t; };
      if (!zips.length) { msg('Name at least one ZIP to keep.'); e.target.value = ''; return; }
      e.target.disabled = true; msg('Reading the file...');
      let found;
      try { found = await readZipFile(file, zips, () => {}); } catch (x) { if (ok()) { msg('This file could not be read. Use the ZIP inventory CSV from Realtor.com.'); e.target.disabled = false; e.target.value = ''; } return; }
      found.sort((a, b) => b.month.localeCompare(a.month));
      const keep = zips.flatMap(z => found.filter(x => x.zip === z).slice(0, 36)).map(x => ({ kind:'zip_month', ukey:x.zip + '|' + x.month.slice(0, 7), zip:x.zip, name:x.zip, on_date:x.month, data:{ ppsf:x.ppsf, dom:x.dom, price:x.price } }));
      if (!keep.length) { if (ok()) { msg('None of those ZIPs were in the file.'); e.target.disabled = false; e.target.value = ''; } return; }
      const r = await safe(db().from('research_items').upsert(keep, { onConflict:'kind,ukey' }));
      if (!ok()) return;
      if (r.error) { msg('Could not save. Try again.'); e.target.disabled = false; return; }
      zip = zips[0]; put('ziptrend', zip); await refresh(); if (ok()) msg('Imported.');
    });
  });

  // ======================================================================
  // Simple saved lists: materials, insurance notes, county links
  // ======================================================================
  // o: { kind, fields: [[key, label, type]], row(values) -> record or string error, view(rows, filter) -> html, filter: label }
  function listPage(key, sub, o){
    make(key, sub, async (box, ok) => {
      let q = '', saved = await list(o.kind); if (!ok()) return;
      const res = () => saved.error ? loadErr() : o.view(saved.rows.filter(r => !q || (o.text(r) || '').toLowerCase().includes(q.toLowerCase())));
      const draw = msg => {
        box.innerHTML = '<section class="p-card l4-noprint"><form class="px-form" data-add novalidate>' + o.fields.map(([k, l, type, v]) => f(l, type === 'state' ? stateSel('') : type === 'area' ? '<textarea name="' + k + '" rows="3" maxlength="1000" dir="auto"></textarea>' : inp(k, typeof v === 'function' ? v() : v, type), type === 'area' ? 'px-wide' : '')).join('') +
          '<div class="px-tools"><button type="submit" class="p-btn">Save</button><span class="p-hint" role="status">' + esc(msg || '') + '</span></div></form></section>' +
          '<div class="px-form l4-noprint">' + f('Search', '<input type="search" data-q value="' + esc(q) + '">') + '</div><div data-res>' + res() + '</div>' + (o.note ? hint(o.note) : '');
      };
      draw();
      box.addEventListener('input', e => { if (!e.target.matches('[data-q]')) return; q = e.target.value; box.querySelector('[data-res]').innerHTML = res(); });
      box.addEventListener('submit', async e => {
        e.preventDefault();
        const v = {}; o.fields.forEach(([k]) => v[k] = String(e.target.elements[k].value || '').trim());
        const row = o.row(v), say = t => { e.target.querySelector('[role=status]').textContent = t; };
        if (typeof row === 'string') return say(row);
        const b = e.target.querySelector('[type=submit]'); b.disabled = true;
        const r = await save(row); if (!ok()) return;
        b.disabled = false;
        if (r.error) return say('Could not save. Try again.');
        saved = await list(o.kind); if (ok()) draw('Saved.');
      });
      on(box, 'click', '[data-del]', async (e, t) => { if (!confirm('Delete this entry?')) return; await drop(t.dataset.del); saved = await list(o.kind); if (ok()) draw(); });
    });
  }
  const del = r => btn('data-del="' + esc(r.id) + '"', 'Delete', true);

  listPage('materials', 'Write down a price each time you check one. The latest price shows with how it moved since the time before.', {
    kind:'material',
    fields:[['name', 'Item', 'text'], ['unit', 'Unit (each, box, sq ft)', 'text'], ['price', 'Price ($)', 'number'], ['store', 'Store or supplier', 'text'], ['zip', 'ZIP (optional)', 'text'], ['on', 'Date checked', 'date', () => isoDay(new Date())]],
    row(v){ if (!v.name) return 'Name the item.'; if (!(n(v.price) > 0)) return 'Enter the price.'; return { kind:'material', name:v.name, zip:zipOk(v.zip) ? v.zip : null, on_date:v.on || isoDay(new Date()), data:{ unit:v.unit, price:n(v.price), store:v.store } }; },
    text:r => r.name + ' ' + (r.data.store || '') + ' ' + (r.zip || ''),
    view(rows){
      const by = {};
      rows.slice().sort((a, b) => String(b.on_date).localeCompare(String(a.on_date))).forEach(r => { const k = (r.name + '|' + (r.data.unit || '')).toLowerCase(); (by[k] = by[k] || []).push(r); });
      const groups = Object.values(by).sort((a, b) => a[0].name.localeCompare(b[0].name));
      if (!groups.length) return empty('No prices yet. Add the first one above.');
      return card('Latest prices', '', table(['Item', 'Unit', 'Price', 'Change', 'Store', 'Checked', ''], groups.map(g => { const a = g[0], b = g[1], d = b ? (a.data.price - b.data.price) / b.data.price * 100 : null;
        return tr([esc(a.name), esc(a.data.unit || '-'), usd(a.data.price), d == null ? '-' : ltr((d > 0 ? '+' : '') + d.toFixed(1) + '%'), esc(a.data.store || '-'), esc(day(a.on_date)), del(a)]); }))) +
        card('All entries', '', table(['Item', 'Price', 'Checked', ''], rows.slice(0, 300).map(r => tr([esc(r.name), usd(r.data.price), esc(day(r.on_date)), del(r)]))));
    }
  });

  listPage('insnotes', 'Keep what agents quoted and what to watch for, by ZIP or county, so the next estimate starts from something real.', {
    kind:'insurance',
    fields:[['state', 'State', 'state'], ['county', 'County', 'text'], ['zip', 'ZIP', 'text'], ['ptype', 'Property type', 'text'], ['premium', 'Yearly premium quoted ($)', 'number'], ['who', 'Company or agent', 'text'], ['on', 'Date', 'date', () => isoDay(new Date())], ['note', 'Notes (flood, wind, roof age, vacant home)', 'area']],
    row(v){ if (!v.state) return 'Pick a state.'; if (!v.note && !(n(v.premium) > 0)) return 'Enter a premium or a note.'; return { kind:'insurance', state:v.state, county:v.county || null, zip:zipOk(v.zip) ? v.zip : null, name:v.who || v.ptype || v.state, on_date:v.on || isoDay(new Date()), data:{ ptype:v.ptype, premium:n(v.premium) || null, who:v.who, note:v.note } }; },
    text:r => [r.state, r.county, r.zip, r.data.ptype, r.data.who, r.data.note].join(' '),
    view(rows){
      if (!rows.length) return empty('No notes yet.');
      const vals = rows.map(r => r.data.premium).filter(Boolean);
      return (vals.length ? tiles([tile(usd(r0(median(vals))), 'Middle yearly premium', 'of the quotes shown'), tile(usd(r0(median(vals) / 12)), 'A month', '')]) : '') +
        card('Quotes and notes', '', rows.map(r => '<div class="p-row"><span><b>' + ltr([r.zip, r.county, r.state].filter(Boolean).join(' · ')) + '</b>' + (r.data.premium ? ' · ' + ltr(usd(r.data.premium)) : '') + '<br><small>' + esc([r.data.ptype, r.data.who, day(r.on_date)].filter(Boolean).join(' · ')) + '</small>' +
          (r.data.note ? '<br><span dir="auto">' + esc(r.data.note) + '</span>' : '') + '</span>' + del(r) + '</div>').join(''));
    },
    note:'A quote is for one house. Get a real quote before you rely on a number, and ask about flood and vacant home cover.'
  });

  const search = (county, st) => 'https://www.google.com/search?q=' + encodeURIComponent(county + ' County ' + st + ' property tax search');
  listPage('countylinks', 'Save the official tax page for each county once. Until you do, a search link gets you there.', {
    kind:'county_link',
    fields:[['state', 'State', 'state'], ['county', 'County', 'text'], ['url', 'Official page address (optional, https)', 'url'], ['note', 'Notes (office phone, parcel search tips)', 'area']],
    row(v){ const county = v.county.replace(/\s+(county|parish|borough)$/i, '').trim(); if (!v.state || !county) return 'Pick a state and type the county.'; if (v.url && !http(v.url)) return 'The address must start with https or http.'; return { kind:'county_link', ukey:v.state + '|' + county.toLowerCase(), state:v.state, county, name:county, on_date:isoDay(new Date()), data:{ url:v.url, note:v.note } }; },
    text:r => r.state + ' ' + r.county + ' ' + (r.data.note || ''),
    view(rows){
      if (!rows.length) return empty('No counties yet. Add one above.');
      return card('Counties', '', rows.slice().sort((a, b) => (a.state + a.county).localeCompare(b.state + b.county)).map(r => '<div class="p-row"><span><b>' + ltr(r.county + ', ' + r.state) + '</b><br>' +
        (http(r.data.url) ? '<a href="' + esc(r.data.url) + '" target="_blank" rel="noopener noreferrer">Official tax page</a>' : '<a href="' + esc(search(r.county, r.state)) + '" target="_blank" rel="noopener noreferrer">Search for the tax page</a>') +
        (r.data.note ? '<br><small dir="auto">' + esc(r.data.note) + '</small>' : '') + '</span>' + del(r) + '</div>').join(''));
    },
    note:'Check that a link is the county’s own site before you type anything into it.'
  });
})();
