// Lane 8, batch 1: Seller finder (#sellerfinder), Amr only. Idea bank 41 to 53.
//   Notices and lists (41 to 44): county source pages (with Atlas page watch), probate notices pasted and read,
//   county CSV downloads turned into a clean list, expired listings tracked.
//   Properties (45, 46, 48): absentee owner flag, vacant checks with free map views, skip trace links you open yourself.
//   Drive log (47): a pin and a photo from the phone. Calls (50, 51): best time to call and a daily target with a streak.
//   Scripts (52, 53): voicemail and text by lead type. A text only opens your own texting app; you press send.
//   Score (49): seller motivation from call notes, with the words that counted.
// Nothing here calls, texts or looks anybody up by itself. Database: seller_finds, seller_sources, seller_prefs and the
// private seller-photos bucket (owner only).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, fmtTime, num, card, empty, failed, pill, f, opt, table, tr, errText, STATE_TZ, STATES, zonedToUtc, localHour } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;

  const KINDS = { probate:'Probate', tax:'Tax delinquent', code:'Code violation', expired:'Expired listing', absentee:'Absentee owner', vacant:'Vacant', drive:'Driving for dollars' };
  const SRC_KINDS = ['probate', 'tax', 'code', 'expired'];
  const STATUS = { new:['New', 'plain'], checking:['Checking', 'plain'], call:['Ready to call', 'ok'], contacted:['Contacted', 'ok'], watching:['Watching', 'plain'], expired:['Expired', 'no'], relisted:['Relisted', 'plain'], dead:['Closed', ''] };
  const VACANT = [['grass', 'Yard is overgrown', 2], ['boarded', 'Windows or doors are boarded or broken', 3], ['mail', 'Mail or flyers piled up', 2], ['meter', 'Power or water meter is off or removed', 3], ['notice', 'City notices posted on the property', 2], ['roof', 'Tarp on the roof or visible damage', 1], ['nocars', 'No car or trash cans on repeat visits', 1], ['neighbor', 'A neighbor says nobody lives there', 3]];
  const TABS = [['lists', 'Notices and lists'], ['props', 'Properties'], ['drive', 'Drive log'], ['calls', 'Calls'], ['scripts', 'Scripts'], ['score', 'Score']];

  const S = { tab:'lists', finds:[], sources:[], prefs:null, kind:'', preview:null, csv:null, gps:null };

  const cairo = d => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(d || new Date());
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoDay(d); };
  const digits = p => String(p || '').replace(/\D/g, '').slice(-10);
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const streetKey = s => String(s || '').toLowerCase().replace(/[.,#]/g, ' ').replace(/\b(street)\b/g, 'st').replace(/\b(avenue)\b/g, 'ave').replace(/\b(road)\b/g, 'rd').replace(/\b(drive)\b/g, 'dr').replace(/\b(lane)\b/g, 'ln').replace(/\s+/g, ' ').trim();
  const addrKey = r => streetKey(r.address) + '|' + String(r.zip || '').slice(0, 5);
  const fullAddr = r => [r.address, r.city, r.state, r.zip].filter(Boolean).join(', ');
  const link = (href, label) => '<a class="p-btn is-ghost" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';
  const g = q => 'https://www.google.com/search?q=' + encodeURIComponent(q);
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
  const stateSel = (name, v) => '<select name="' + name + '">' + opt('', 'State', !v) + STATES.map(s => opt(s, s, s === v)).join('') + '</select>';
  const inp = (name, extra, v) => '<input name="' + name + '" ' + (extra || 'type="text"') + ' value="' + esc(v == null ? '' : v) + '">';

  // 45: an owner who gets mail somewhere else is absentee; a different state is out of state
  function absentee(r){
    if (!r.mailing_address || !r.address) return '';
    const other = streetKey(r.mailing_address).indexOf(streetKey(r.address)) !== 0 || (r.mailing_zip && r.zip && String(r.mailing_zip).slice(0, 5) !== String(r.zip).slice(0, 5));
    if (!other) return '';
    return r.mailing_state && r.state && r.mailing_state !== r.state ? 'out' : 'away';
  }
  const absPill = r => { const a = absentee(r); return a === 'out' ? pill('Out of state owner', 'no') : a === 'away' ? pill('Absentee owner', 'plain') : ''; };
  function vacancy(checks){
    const n = VACANT.reduce((t, [k, , w]) => t + (checks && checks[k] ? w : 0), 0);
    return n >= 6 ? ['Likely vacant', 'no'] : n >= 3 ? ['Possibly vacant', 'plain'] : n ? ['Weak signs', ''] : null;
  }

  async function load(){
    const [a, b, c] = await Promise.all([
      safe(db().from('seller_finds').select('*').order('created_at', { ascending:false }).limit(2000)),
      safe(db().from('seller_sources').select('*').order('created_at', { ascending:false })),
      safe(db().from('seller_prefs').select('*').eq('owner', uid()).maybeSingle())]);
    if (a.error || b.error) return a.error || b.error;
    S.finds = a.data || []; S.sources = b.data || [];
    S.prefs = c.data || { owner:uid(), daily_target:20, manual:{}, scripts:{} };
    return null;
  }
  const savePrefs = patch => { Object.assign(S.prefs, patch); return safe(db().from('seller_prefs').upsert({ owner:uid(), daily_target:S.prefs.daily_target, manual:S.prefs.manual || {}, scripts:S.prefs.scripts || {}, updated_at:new Date().toISOString() }, { onConflict:'owner' })); };

  V.sellerfinder = { title:'Seller finder', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Deals', 'Seller finder', 'Find sellers from free public sources. Nothing is looked up, called or texted by itself.');
    const err = await load(); if (!ok()) return;
    if (err) { body.innerHTML = failed(err); return; }
    body.classList.add('l8sf');
    wire(body); draw(body);
  }};

  function draw(body){
    const tabs = '<div class="l8sf-tabs" role="tablist">' + TABS.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (S.tab === k) + '" class="p-btn' + (S.tab === k ? '' : ' is-ghost') + '" data-sftab="' + k + '">' + esc(l) + '</button>').join('') + '</div>';
    body.innerHTML = tabs + '<p class="p-hint" data-sfmsg role="status"></p><div data-sfpane></div>';
    const pane = body.querySelector('[data-sfpane]');
    ({ lists:listsTab, props:propsTab, drive:driveTab, calls:callsTab, scripts:scriptsTab, score:scoreTab })[S.tab](pane, body);
  }
  const msg = (body, t) => { const m = body.querySelector('[data-sfmsg]'); if (m) { m.textContent = t; if (t) m.scrollIntoView({ block:'nearest' }); } };
  async function redraw(body, note){ await load(); draw(body); if (note) msg(body, note); }

  // ---------- 41 to 44: notices and lists
  function listsTab(pane){
    const today = cairo();
    const due = x => !x.last_checked || addDays(x.last_checked, x.every_days) <= today;
    const src = S.sources.map(x => '<div class="l8sf-row"><div><b>' + esc(x.county) + ', ' + esc(x.state) + '</b> ' + pill(KINDS[x.kind] || x.kind, 'plain') + (due(x) ? ' ' + pill('Check due', 'no') : '') +
      '<small>' + (x.last_checked ? esc('Last checked ' + day(x.last_checked)) : 'Never checked') + (x.note ? ' · ' + esc(x.note) : '') + '</small></div><div class="l8sf-acts">' +
      (safeUrl(x.url) ? link(x.url, 'Open') + '<button type="button" class="p-btn is-ghost" data-sfwatch="' + x.id + '">Watch this page</button>' : link(g(x.county + ' County ' + x.state + ' ' + srcQuery(x.kind)), 'Search')) +
      '<button type="button" class="p-btn is-ghost" data-sfchecked="' + x.id + '">Checked today</button><button type="button" class="p-btn is-danger" data-sfdelsrc="' + x.id + '">Remove</button></div></div>').join('');
    const expired = S.finds.filter(r => r.kind === 'expired');
    pane.innerHTML =
      card('County sources', 'Probate, tax, code and expired listing pages you check',
        '<form class="px-form" data-sfform="source">' + f('Type', '<select name="kind">' + SRC_KINDS.map(k => opt(k, KINDS[k])).join('') + '</select>') + f('County', inp('county', 'type="text" required maxlength="80"')) + f('State', stateSel('state')) +
        f('Official page (optional)', inp('url', 'type="url" placeholder="https://" maxlength="600"'), 'px-wide') + f('Check every (days)', inp('every_days', 'type="number" min="1" max="365"', 7)) + f('Note', inp('note', 'type="text" maxlength="200"')) +
        '<button class="p-btn" type="submit">Add source</button></form>' + (src || empty('No sources yet.')) +
        '<p class="p-hint">Watch this page asks Atlas to read the page once a day and ring the bell when it changes. Follow each site’s terms and only download lists the county allows.</p>') +
      card('Probate notices', 'Paste public court or newspaper notices',
        '<form class="px-form" data-sfform="notice">' + f('Notice text', '<textarea name="text" rows="6" maxlength="40000" required></textarea>', 'px-wide') + f('County', inp('county', 'type="text" maxlength="80"')) + f('State', stateSel('state')) +
        '<button class="p-btn" type="submit">Read notices</button></form>' + previewHtml()) +
      card('County list download', 'Tax delinquent or code violation CSV file',
        '<p class="p-hint">Download the list from the county site. If it is a spreadsheet, save it as CSV first.</p>' +
        '<div class="px-form">' + f('Type', '<select data-sfcsvkind>' + ['tax', 'code', 'probate'].map(k => opt(k, KINDS[k])).join('') + '</select>') + f('CSV file', '<input type="file" accept=".csv,text/csv" data-sfcsv>') + '</div>' + csvHtml()) +
      card('Expired listings', 'Listings you are watching until they drop off the market',
        '<form class="px-form" data-sfform="listing">' + f('Property address', inp('address', 'type="text" required maxlength="200"'), 'px-wide') + f('City', inp('city')) + f('State', stateSel('state')) + f('ZIP', inp('zip', 'type="text" inputmode="numeric" maxlength="10"')) +
        f('Asking price (USD)', inp('amount', 'type="number" min="0" step="1"')) + f('Listed on', inp('seen_on', 'type="date"', today)) + f('Check again on', inp('check_on', 'type="date"', addDays(today, 90))) + f('Listing link', inp('source_url', 'type="url" maxlength="600"'), 'px-wide') +
        '<button class="p-btn" type="submit">Track listing</button></form>' +
        (expired.length ? expired.map(r => '<div class="l8sf-row"><div><b>' + esc(fullAddr(r)) + '</b> ' + pill(...(STATUS[r.status] || STATUS.new)) + (r.status === 'watching' && r.check_on && r.check_on <= today ? ' ' + pill('Check due', 'no') : '') +
          '<small>' + esc('Listed ' + day(r.seen_on)) + (r.check_on ? ' · ' + esc('Check on ' + day(r.check_on)) : '') + '</small></div><div class="l8sf-acts">' + (safeUrl(r.source_url) ? link(r.source_url, 'Open') : link(g(fullAddr(r)), 'Search')) +
          ['expired', 'relisted', 'watching'].filter(s => s !== r.status).map(s => '<button type="button" class="p-btn is-ghost" data-sfstatus="' + r.id + '" data-v="' + s + '">' + esc(STATUS[s][0]) + '</button>').join('') +
          '<button type="button" class="p-btn is-danger" data-sfdel="' + r.id + '">Remove</button></div></div>').join('') : empty('No listings tracked yet.')));
  }
  const srcQuery = k => ({ probate:'probate court public notices', tax:'delinquent property tax list download', code:'code violations open cases list', expired:'expired property listings' })[k] || '';

  // 41: one notice per block; keep only what is written in it
  function readNotices(text, county, state){
    let blocks = String(text).split(/\n\s*\n+/).map(s => s.trim()).filter(Boolean);
    if (blocks.length < 2) blocks = String(text).split(/(?=(?:IN RE:?\s+)?(?:THE )?ESTATE OF\b)/i).map(s => s.trim()).filter(Boolean);
    return blocks.map(b => {
      const one = b.replace(/\s+/g, ' ');
      const name = (one.match(/(?:estate of|in re:?(?: the)? (?:estate|matter) of)\s+([A-Z][A-Za-z.'’ -]{2,60}?)(?=\s*(?:,|;|\(|deceased|a\/?k\/?a|case|file|no\.|late of|$))/i) || [])[1];
      if (!name) return null;
      const cas = (one.match(/(?:case|file|cause|docket|estate)\s*(?:no\.?|number|#)\s*:?\s*([A-Z0-9][A-Z0-9-]{3,24})/i) || [])[1] || '';
      const addr = (one.match(/\b\d{1,6}\s+(?:[NSEW]\.?\s+)?[A-Za-z0-9.' ]{2,40}?\s(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Circle|Cir|Place|Pl|Highway|Hwy|Trail|Terrace)\b/i) || [])[0] || '';
      const rep = (one.match(/(?:personal representative|executor|executrix|administrator)\s*(?:is|:)?\s+([A-Z][A-Za-z.'’-]+(?:\s+[A-Z][A-Za-z.'’-]+){1,3})/) || [])[1] || '';
      return { kind:'probate', owner_name:name.trim(), case_no:cas, address:addr.trim(), county:county || null, state:state || null, note:((rep ? 'Representative: ' + rep + '. ' : '') + one).slice(0, 600) };
    }).filter(Boolean).slice(0, 200);
  }
  window.L8Notices = readNotices;   // used by l2b14 to turn notice PDFs into a lead list file
  const previewHtml = () => !S.preview ? '' : !S.preview.length ? empty('No estate names found. Paste the full notice text.') :
    table(['Save', 'Name', 'Case', 'Address'], S.preview.map((r, i) => tr(['<input type="checkbox" data-sfpick="' + i + '" checked aria-label="' + esc(r.owner_name) + '">', esc(r.owner_name), esc(r.case_no || '–'), esc(r.address || 'Not in the notice')]))) +
    '<div class="l8sf-acts"><button type="button" class="p-btn" data-sfsavepreview>Save ticked</button></div>';

  // 42: CSV in, clean list out
  function parseCsv(text){
    const rows = []; let row = [], cell = '', q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
      else cell += c;
    }
    row.push(cell); if (row.some(x => x.trim())) rows.push(row);
    return rows;
  }
  const MAP = [['owner_name', 'Owner name', /owner|taxpayer|name/i], ['address', 'Property address', /(situs|property|site|location).*(addr|street)|^address$|street/i], ['city', 'City', /^(situs |property )?city$/i], ['state', 'State', /^(situs |property )?state$/i], ['zip', 'ZIP', /^(situs |property )?(zip|postal)/i],
    ['mailing_address', 'Mailing address', /mail.*(addr|street|line)|owner.*address/i], ['mailing_state', 'Mailing state', /mail.*state|owner.*state/i], ['mailing_zip', 'Mailing ZIP', /mail.*zip|owner.*zip/i], ['amount', 'Amount owed', /amount|due|delinq|balance|total/i], ['case_no', 'Parcel or case number', /parcel|pin|apn|account|case|violation.*(no|id)/i]];
  function guessMap(head){
    const map = {}, used = new Set();
    MAP.slice().sort((a, b) => (/mailing/.test(a[0]) ? 0 : 1) - (/mailing/.test(b[0]) ? 0 : 1)).forEach(([k, , re]) => { const i = head.findIndex((h, n) => !used.has(n) && re.test(h.trim())); if (i >= 0) { map[k] = i; used.add(i); } });
    return map;
  }
  function csvRows(){
    const c = S.csv, have = new Set(S.finds.map(addrKey)), seen = new Set(); let dup = 0, small = 0;
    const out = [];
    for (const row of c.rows) {
      const r = { kind:c.kind };
      MAP.forEach(([k]) => { const i = c.map[k]; if (i != null && i >= 0) { const v = String(row[i] || '').trim(); if (v) r[k] = v.slice(0, 200); } });
      if (!r.address) continue;
      if (r.amount != null) { const n = Number(String(r.amount).replace(/[^0-9.]/g, '')); r.amount = isFinite(n) ? n : null; }
      if (c.min && !(r.amount >= c.min)) { small++; continue; }
      if (!r.state && c.state) r.state = c.state;
      if (r.state) r.state = r.state.toUpperCase().slice(0, 2);
      if (r.mailing_state) r.mailing_state = r.mailing_state.toUpperCase().slice(0, 2);
      const key = addrKey(r); if (have.has(key) || seen.has(key)) { dup++; continue; } seen.add(key);
      out.push(r);
    }
    return { out, dup, small };
  }
  function csvHtml(){
    const c = S.csv; if (!c) return '';
    const x = csvRows(), away = x.out.filter(absentee).length;
    return '<div class="px-form">' + MAP.map(([k, l]) => f(l, '<select data-sfmap="' + k + '">' + opt('-1', 'Not in the file', c.map[k] == null) + c.head.map((h, i) => opt(String(i), h || 'Column ' + (i + 1), c.map[k] === i)).join('') + '</select>')).join('') +
      f('State for every row', '<select data-sfcsvstate>' + opt('', 'From the file', !c.state) + STATES.map(s => opt(s, s, s === c.state)).join('') + '</select>') + f('Smallest amount owed', '<input type="number" min="0" data-sfcsvmin value="' + (c.min || '') + '">') + '</div>' +
      '<p class="p-hint">' + esc(num(x.out.length) + ' ready to save · ' + num(away) + ' absentee owners · ' + num(x.dup) + ' repeats left out · ' + num(x.small) + ' under the smallest amount') + '</p>' +
      '<div class="l8sf-acts"><button type="button" class="p-btn" data-sfsavecsv' + (x.out.length ? '' : ' disabled') + '>Save this list</button></div>';
  }

  // ---------- 45, 46, 48: properties
  function propsTab(pane){
    const list = S.finds.filter(r => r.kind !== 'expired' && (!S.kind || (S.kind === 'absentee' ? absentee(r) || r.kind === 'absentee' : r.kind === S.kind)));
    pane.innerHTML =
      card('Add a property', 'The owner flag appears when the mailing address differs',
        '<form class="px-form" data-sfform="prop">' + f('Type', '<select name="kind">' + Object.keys(KINDS).filter(k => k !== 'expired' && k !== 'drive').map(k => opt(k, KINDS[k], k === 'absentee')).join('') + '</select>') + f('Owner name', inp('owner_name', 'type="text" maxlength="120"')) + f('Phone', inp('phone', 'type="tel" maxlength="30"')) +
        f('Property address', inp('address', 'type="text" required maxlength="200"'), 'px-wide') + f('City', inp('city')) + f('State', stateSel('state')) + f('ZIP', inp('zip', 'type="text" inputmode="numeric" maxlength="10"')) +
        f('Owner’s mailing address', inp('mailing_address', 'type="text" maxlength="200"'), 'px-wide') + f('Mailing state', stateSel('mailing_state')) + f('Mailing ZIP', inp('mailing_zip', 'type="text" inputmode="numeric" maxlength="10"')) + '<button class="p-btn" type="submit">Add property</button></form>') +
      card('Properties', num(list.length),
        '<div class="px-form">' + f('Show', '<select data-sfkind>' + opt('', 'All types', !S.kind) + Object.keys(KINDS).filter(k => k !== 'expired').map(k => opt(k, KINDS[k], S.kind === k)).join('') + '</select>') + '</div>' +
        '<div class="l8sf-acts"><button type="button" class="p-btn is-ghost" data-sfexport' + (list.length ? '' : ' disabled') + '>Download for Lead lists</button></div>' +
        '<p class="p-hint">The download leaves out numbers on your do-not-call list. Upload the file on the Lead lists page.</p>' +
        (list.slice(0, 100).map(propRow).join('') || empty('Nothing saved yet.')) + (list.length > 100 ? '<p class="p-hint">' + esc('Showing the newest 100 of ' + num(list.length)) + '</p>' : ''));
  }
  function skipLinks(r){
    const who = r.owner_name || '', place = [r.county && r.county + ' County', r.city, r.state].filter(Boolean).join(' ');
    const out = [link(g((r.county ? r.county + ' County ' : '') + (r.state || '') + ' property appraiser owner search'), 'County assessor'), link(g((r.county ? r.county + ' County ' : '') + (r.state || '') + ' recorder deed search'), 'Deed records')];
    if (who) out.push(link(g('"' + who + '" ' + place), 'Web search'));
    if (who && /\b(llc|inc|corp|trust|lp)\b/i.test(who)) out.push(link(g((r.state || '') + ' secretary of state business search ' + who), 'Business records'));
    if (who && r.kind === 'probate') out.push(link(g('"' + who + '" obituary ' + (r.state || '')), 'Obituary'));
    return out.join('');
  }
  function propRow(r){
    const v = vacancy(r.checks), a = fullAddr(r);
    return '<div class="l8sf-row is-col"><div><b>' + esc(a || r.owner_name || 'No address') + '</b> ' + pill(KINDS[r.kind] || r.kind, 'plain') + ' ' + absPill(r) + (v ? ' ' + pill(v[0], v[1]) : '') + (r.score != null ? ' ' + pill('Score ' + r.score, r.score >= 60 ? 'ok' : 'plain') : '') +
      '<small>' + [r.owner_name, r.phone, r.case_no, r.amount != null ? '$' + num(r.amount) : '', r.mailing_address ? 'Mail: ' + r.mailing_address : ''].filter(Boolean).map(esc).join(' · ') + '</small></div>' +
      '<div class="l8sf-acts"><select data-sfset="' + r.id + '" aria-label="Status">' + ['new', 'checking', 'call', 'contacted', 'dead'].map(s => opt(s, STATUS[s][0], r.status === s)).join('') + '</select><button type="button" class="p-btn is-danger" data-sfdel="' + r.id + '">Remove</button></div>' +
      (a ? '<details><summary>Check if it is vacant</summary><div class="l8sf-acts">' + link('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(r.lat != null ? r.lat + ',' + r.lng : a), 'Map and Street View') + link('https://www.google.com/maps/place/' + encodeURIComponent(a) + '/data=!3m1!1e3', 'Satellite view') + '</div>' +
        VACANT.map(([k, l]) => '<label class="l8sf-check"><input type="checkbox" data-sfvac="' + r.id + '" data-k="' + k + '"' + (r.checks && r.checks[k] ? ' checked' : '') + '> <span>' + esc(l) + '</span></label>').join('') + '</details>' : '') +
      '<details><summary>Find the owner’s number</summary><div class="l8sf-acts">' + skipLinks(r) + '</div><p class="p-hint">Free public records and searches that you open and read yourself. Do not use what you find for tenant, job or credit checks.</p>' +
      '<form class="px-form" data-sfform="found" data-id="' + r.id + '">' + f('Owner name', inp('owner_name', 'type="text" maxlength="120"', r.owner_name)) + f('Phone', inp('phone', 'type="tel" maxlength="30"', r.phone)) + f('Mailing address', inp('mailing_address', 'type="text" maxlength="200"', r.mailing_address), 'px-wide') + '<button class="p-btn" type="submit">Save what you found</button></form></details></div>';
  }
  const csvCell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  async function exportList(body){
    const list = S.finds.filter(r => r.kind !== 'expired' && r.status !== 'dead' && (!S.kind || (S.kind === 'absentee' ? absentee(r) || r.kind === 'absentee' : r.kind === S.kind)));
    const phones = list.map(r => digits(r.phone)).filter(p => p.length === 10), blocked = new Set();
    for (let i = 0; i < phones.length; i += 2000) {
      const d = await safe(db().rpc('dnc_check_many', { p_phones:phones.slice(i, i + 2000) }));
      if (d.error) return msg(body, 'Could not check the do-not-call list. Nothing was downloaded.');
      (d.data || []).forEach(p => blocked.add(digits(p)));
    }
    const rows = list.filter(r => !blocked.has(digits(r.phone)));
    const text = [['Owner name', 'Phone', 'Property address', 'City', 'State', 'ZIP', 'County', 'Type']].concat(rows.map(r => [r.owner_name, r.phone, r.address, r.city, r.state, r.zip, r.county, KINDS[r.kind]])).map(r => r.map(csvCell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type:'text/csv' })); a.download = 'seller-finds-' + cairo() + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    msg(body, num(rows.length) + ' downloaded, ' + num(list.length - rows.length) + ' left out for do-not-call');
  }

  // ---------- 47: drive log
  async function driveTab(pane){
    const list = S.finds.filter(r => r.kind === 'drive'), today = cairo();
    pane.innerHTML =
      card('Log a house', 'Stop the car first',
        '<form class="px-form" data-sfform="drive"><div class="l8sf-acts px-wide"><button type="button" class="p-btn" data-sfgps>Drop a pin here</button><span class="p-hint" data-sfgpsmsg>' + (S.gps ? esc('Pin saved at ' + S.gps.lat.toFixed(5) + ', ' + S.gps.lng.toFixed(5)) : 'No pin yet') + '</span></div>' +
        f('Photo', '<input type="file" name="photo" accept="image/*" capture="environment">', 'px-wide') + f('Property address', inp('address', 'type="text" maxlength="200"'), 'px-wide') + f('State', stateSel('state')) + f('What you saw', inp('note', 'type="text" maxlength="400"'), 'px-wide') + '<button class="p-btn" type="submit">Save</button></form>') +
      card('Drive log', num(list.filter(r => cairo(new Date(r.created_at)) === today).length) + ' today · ' + num(list.length) + ' in all',
        list.slice(0, 60).map(r => '<div class="l8sf-row is-col"><div><b>' + esc(r.address || 'Pinned house') + '</b><small>' + esc(day(r.created_at) + ' ' + fmtTime(r.created_at)) + (r.note ? ' · ' + esc(r.note) : '') + '</small></div>' +
          (r.photo_path ? '<img class="l8sf-photo" data-sfphoto="' + esc(r.photo_path) + '" alt="Photo of the house">' : '') + '<div class="l8sf-acts">' + link('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(r.lat != null ? r.lat + ',' + r.lng : fullAddr(r)), 'Open map') + '<button type="button" class="p-btn is-danger" data-sfdel="' + r.id + '">Remove</button></div></div>').join('') || empty('No houses logged yet.'));
    const imgs = [...pane.querySelectorAll('img[data-sfphoto]')];
    if (imgs.length) { const x = await safe(db().storage.from('seller-photos').createSignedUrls(imgs.map(i => i.dataset.sfphoto), 3600)); (x.data || []).forEach((u, i) => { if (u && u.signedUrl) imgs[i].src = u.signedUrl; }); }
  }
  async function shrink(file){
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8));
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- 50, 51: calls
  const NOANSWER = ['No answer', 'Left voicemail'];
  const WINDOWS = [['Morning, 8 to 11 AM', 8, 11], ['Midday, 11 AM to 2 PM', 11, 14], ['Afternoon, 2 to 5 PM', 14, 17], ['Evening, 5 to 9 PM', 17, 21]];
  const winOf = h => WINDOWS.findIndex(w => h >= w[1] && h < w[2]);
  function nextTime(state, w){
    const tz = STATE_TZ[state] || 'America/New_York', now = new Date();
    for (let i = 0; i < 8; i++) {
      const d = addDays(new Intl.DateTimeFormat('en-CA', { timeZone:tz }).format(now), i), wd = new Date(d + 'T12:00').getDay();
      if (wd === 0) continue;
      const at = zonedToUtc(d, String(WINDOWS[w][1] + 1).padStart(2, '0') + ':00', tz);
      if (at > now) return { at, tz };
    }
    return null;
  }
  async function callsTab(pane){
    pane.innerHTML = '<p class="p-loading">Loading…</p>';
    const since = new Date(Date.now() - 400 * 864e5).toISOString();
    const [c, l, e] = await Promise.all([
      safe(db().from('fsbo_calls').select('lead_id,at,outcome').eq('user_id', uid()).gte('at', since).order('at', { ascending:false }).limit(5000)),
      safe(db().from('fsbo_leads').select('id,seller_name,address,state,status,dnc').limit(2000)),
      safe(db().from('call_events').select('at').eq('user_id', uid()).eq('kind', 'dial').gte('at', since).limit(5000))]);
    if (!pane.isConnected) return;
    if (c.error || l.error) { pane.innerHTML = failed(c.error || l.error); return; }
    const calls = c.data || [], leads = new Map((l.data || []).map(x => [x.id, x]));
    // streak: weekends never break it, today only counts once the target is met
    const per = Object.assign({}, S.prefs.manual || {}), today = cairo(), target = S.prefs.daily_target || 20;
    calls.concat(e.data || []).forEach(x => { const d = cairo(new Date(x.at)); per[d] = (per[d] || 0) + 1; });
    let streak = (per[today] || 0) >= target ? 1 : 0;
    for (let i = 1; i < 400; i++) { const d = addDays(today, -i), wd = new Date(d + 'T12:00').getDay(); if ((per[d] || 0) >= target) streak++; else if (wd !== 0 && wd !== 6) break; }
    const done = per[today] || 0;
    // answer rates by the seller's local hour
    const rate = WINDOWS.map(() => ({ n:0, a:0 })), answeredAt = {};
    calls.forEach(x => {
      if (!x.outcome || x.outcome === 'Wrong number') return;
      const lead = leads.get(x.lead_id) || {}, w = winOf(localHour(STATE_TZ[lead.state] || 'America/New_York', new Date(x.at))); if (w < 0) return;
      rate[w].n++; if (!NOANSWER.includes(x.outcome)) { rate[w].a++; if (answeredAt[x.lead_id] == null) answeredAt[x.lead_id] = w; }
    });
    let best = -1; rate.forEach((r, i) => { if (r.n >= 3 && (best < 0 || r.a / r.n > rate[best].a / rate[best].n)) best = i; });
    const open = (l.data || []).filter(x => !x.dnc && ['new', 'calling', 'follow_up'].includes(x.status)).slice(0, 60);
    const rows = open.map(x => {
      const w = answeredAt[x.id] != null ? answeredAt[x.id] : best; if (w < 0) return '';
      const t = nextTime(x.state, w); if (!t) return '';
      return tr([esc(x.seller_name || x.address || 'Lead'), esc(WINDOWS[w][0]), esc(fmtDay(t.at, { weekday:'short', month:'short', day:'numeric' }) + ' ' + fmtTime(t.at, 'Africa/Cairo')), answeredAt[x.id] != null ? 'Answered then before' : 'Your best window']);
    }).filter(Boolean);
    pane.innerHTML =
      card('Daily call target', streak === 1 ? '1 day streak' : num(streak) + ' day streak',
        '<p class="l8sf-big"><b>' + num(done) + '</b> ' + esc('of ' + num(target) + ' calls today') + '</p><span class="px-bar"><i data-w="' + Math.min(100, Math.round(done / target * 100)) + '"></i></span>' +
        '<div class="l8sf-acts"><button type="button" class="p-btn" data-sfcount="1">Add a call</button><button type="button" class="p-btn is-ghost" data-sfcount="-1">Take one off</button></div>' +
        '<form class="px-form" data-sfform="target">' + f('Calls a day', inp('daily_target', 'type="number" min="1" max="500" required', target)) + '<button class="p-btn is-ghost" type="submit">Save target</button></form>' +
        '<p class="p-hint">Counts your FSBO calls, your dial taps and the calls you add here, by Cairo day. A quiet Saturday or Sunday does not break the streak.</p>') +
      card('Best time to call', 'Seller’s local time',
        table(['Window', 'Calls', 'Answered'], WINDOWS.map((w, i) => tr([esc(w[0]) + (i === best ? ' ' + pill('Best', 'ok') : ''), num(rate[i].n), rate[i].n ? Math.round(rate[i].a / rate[i].n * 100) + '%' : '–']))) +
        (rows.length ? table(['Lead', 'Window', 'Next good time in Cairo', 'Why'], rows) : empty(best < 0 ? 'Log at least 3 calls in one window on the FSBO page to see the best time.' : 'No open leads to suggest.')));
    PX.widths(pane);
  }

  // ---------- 52, 53: scripts by lead type
  const VM = {
    probate:'Hi {name}, this is {me}. I am calling about the property on {street}. I am sorry for your loss. If selling it would ever help, call me back when it suits you. No rush.',
    tax:'Hi {name}, this is {me} about {street}. I buy property as it is, and I can sometimes help when taxes have piled up. Call me back if you would like a number.',
    code:'Hi {name}, this is {me} about {street}. If repairs or city notices are a headache, I buy as it is. Call me back when you have a minute.',
    expired:'Hi {name}, this is {me}. I saw {street} was on the market. If you still want to sell, I can make a direct offer. Call me back when you can.',
    absentee:'Hi {name}, this is {me}. I am calling about your property on {street}. Have you thought about selling it? Call me back either way.',
    vacant:'Hi {name}, this is {me}. I noticed {street} looks empty. If you own it and would think about selling, please call me back.',
    drive:'Hi {name}, this is {me}. I drove past {street} and wanted to ask if you would consider an offer. Call me back when you can.' };
  const TX = {
    probate:'Hi {name}, this is {me}. Sorry for your loss. If selling {street} would help the family, I can make a simple offer. Reply STOP to opt out',
    tax:'Hi {name}, this is {me}. I buy property as it is and saw {street}. Would an offer be useful? Reply STOP to opt out',
    code:'Hi {name}, this is {me}. I buy houses as they are. Would you look at an offer for {street}? Reply STOP to opt out',
    expired:'Hi {name}, this is {me}. Are you still open to selling {street}? Reply STOP to opt out',
    absentee:'Hi {name}, this is {me}. Would you consider an offer on {street}? Reply STOP to opt out',
    vacant:'Hi {name}, this is {me}. Is {street} yours, and would you sell it? Reply STOP to opt out',
    drive:'Hi {name}, this is {me}. I passed {street} today. Would you consider selling? Reply STOP to opt out' };
  const script = (k, t) => (S.prefs.scripts || {})[k + ':' + t] || (t === 'vm' ? VM : TX)[k];
  const fill = (text, r) => text.replace(/\{name\}/g, String((r && r.owner_name) || 'there').split(' ')[0]).replace(/\{street\}/g, (r && r.address) || 'your property').replace(/\{me\}/g, (S.prefs.scripts || {}).me || 'Amr');
  function scriptsTab(pane, body){
    const k = S.sk || 'probate', leads = S.finds.filter(r => r.phone && r.status !== 'dead'), r = leads.find(x => String(x.id) === String(S.sr));
    pane.innerHTML = card('Scripts by lead type', 'Voicemail and text',
      '<div class="px-form">' + f('Lead type', '<select data-sfsk>' + Object.keys(VM).map(x => opt(x, KINDS[x], x === k)).join('') + '</select>') + f('Fill in from a saved lead', '<select data-sfsr>' + opt('', 'No lead', !r) + leads.slice(0, 300).map(x => opt(String(x.id), (x.owner_name || 'Owner') + ' · ' + (x.address || x.phone), String(x.id) === String(S.sr))).join('') + '</select>') + '</div>' +
      '<form class="px-form" data-sfform="script">' + f('Your name in the script', inp('me', 'type="text" maxlength="40"', (S.prefs.scripts || {}).me || 'Amr')) +
      f('Voicemail', '<textarea name="vm" rows="4" maxlength="800">' + esc(script(k, 'v' + 'm')) + '</textarea>', 'px-wide') + f('Text message', '<textarea name="tx" rows="3" maxlength="400">' + esc(script(k, 'tx')) + '</textarea>', 'px-wide') +
      '<button class="p-btn is-ghost" type="submit">Save my wording</button></form>' +
      '<p class="l8sf-say" dir="ltr">' + esc(fill(script(k, 'vm'), r)) + '</p><div class="l8sf-acts"><button type="button" class="p-btn is-ghost" data-sfcopy="vm">Copy voicemail</button></div>' +
      '<p class="l8sf-say" dir="ltr">' + esc(fill(script(k, 'tx'), r)) + '</p><div class="l8sf-acts"><button type="button" class="p-btn is-ghost" data-sfcopy="tx">Copy text</button>' + (r ? '<button type="button" class="p-btn" data-sftext>Check and open my texting app</button>' : '') + '</div><div data-sfsend></div>' +
      '<p class="p-hint">US rules limit texts to people who did not ask to hear from you. Check consent and state law before you send. You press send yourself.</p>');
  }

  // ---------- 49: motivation from call notes
  const SIGNS = [
    [25, 'Behind on payments or facing foreclosure', /\b(foreclos\w*|behind (?:on|with) (?:the |my |our )?(?:payment|mortgage|tax)\w*|back taxes|auction|tax sale|lis pendens)/i],
    [20, 'Needs to sell by a date', /\b(asap|as soon as possible|right away|this (?:week|month)|by (?:next |the end of )?(?:week|month|january|february|march|april|may|june|july|august|september|october|november|december)|closing fast|need\w* to sell|have to sell|must sell)/i],
    [15, 'A death or inheritance', /\b(passed away|died|inherit\w*|probate|estate|widow\w*)/i],
    [15, 'A life change', /\b(divorc\w*|separat\w*|relocat\w*|moving (?:out|away|to)|job transfer|lost (?:my|his|her|their) job|medical|hospital|health|nursing home|retir\w*)/i],
    [10, 'Tired of the property', /\b(tired of|sick of|headache|bad tenant\w*|tenants? (?:not|stopped) pay\w*|landlord\w*|evict\w*)/i],
    [10, 'Needs repairs', /\b(repair\w*|roof|foundation|mold|fire damage|water damage|code violation\w*|run.?down|fixer)/i],
    [10, 'Empty property', /\b(vacant|empty|nobody (?:lives|living) there)/i],
    [10, 'Open on price', /\b(flexible|negotiable|make (?:me )?an offer|open to offers|best offer|any reasonable)/i],
    [-20, 'Not in a hurry', /\b(no rush|not in a hurry|someday|just curious|testing the market|might think about)/i],
    [-20, 'Firm on price', /\b(firm on|won['’]?t take less|full price|retail price|not negotiable)/i],
    [-30, 'Not interested', /\b(not interested|not selling|do not call|stop calling)/i]];
  function scoreNotes(text){
    let score = 30; const hits = [];
    SIGNS.forEach(([w, label, re]) => {
      const rx = new RegExp(re.source, 'ig'); let m;
      while ((m = rx.exec(text))) {
        if (w > 0 && /\b(no|not|isn['’]?t|never|without|don['’]?t|doesn['’]?t)\b[\w\s]{0,10}$/i.test(text.slice(Math.max(0, m.index - 20), m.index))) continue;
        score += w; hits.push({ w, label, word:m[0] }); break;
      }
    });
    return { score:Math.max(0, Math.min(100, score)), hits };
  }
  function scoreTab(pane){
    const list = S.finds.filter(r => r.kind !== 'expired');
    pane.innerHTML = card('Seller motivation score', 'From your call notes',
      '<div class="px-form">' + f('Load notes from an FSBO lead', '<select data-sffsbo><option value="">Choose a lead</option></select>', 'px-wide') + '</div>' +
      '<form class="px-form" data-sfform="score">' + f('Call notes', '<textarea name="text" rows="7" maxlength="20000" required></textarea>', 'px-wide') + f('Save the score on', '<select name="find">' + opt('', 'Do not save') + list.slice(0, 300).map(r => opt(String(r.id), r.address || r.owner_name || 'Property')).join('') + '</select>') + '<button class="p-btn" type="submit">Score these notes</button></form><div data-sfscore></div>' +
      '<p class="p-hint">The score starts at 30 and moves by the words listed under it. It is a guide, not a fact about the seller.</p>');
    safe(db().from('fsbo_leads').select('id,seller_name,address,notes').order('updated_at', { ascending:false }).limit(200)).then(x => {
      const s = pane.querySelector('[data-sffsbo]'); if (!s) return;
      S.fsbo = x.data || []; s.insertAdjacentHTML('beforeend', S.fsbo.map(l => opt(String(l.id), l.seller_name || l.address || 'Lead')).join(''));
    });
  }

  // ---------- events, one set per page open
  function wire(body){
    body.addEventListener('submit', async ev => {
      const form = ev.target.closest('[data-sfform]'); if (!form) return;
      ev.preventDefault();
      const d = {}; new FormData(form).forEach((v, k) => { if (typeof v === 'string') d[k] = v.trim(); });
      const kind = form.dataset.sfform, btn = form.querySelector('[type="submit"]');
      const clean = o => { Object.keys(o).forEach(k => { if (o[k] === '') o[k] = null; }); return o; };
      const done = async (r, note) => { if (r.error) { btn.disabled = false; return msg(body, errText(r, 'Could not save. Try again.')); } await redraw(body, note); };
      if (kind === 'notice') { S.preview = readNotices(d.text, d.county, d.state); draw(body); return; }
      if (kind === 'score') {
        const s = scoreNotes(d.text), box = body.querySelector('[data-sfscore]');
        box.innerHTML = '<p class="l8sf-big"><b>' + s.score + '</b> ' + esc(s.score >= 60 ? 'Motivated. Call back soon.' : s.score >= 35 ? 'Some reason to sell. Keep following up.' : 'Little reason to sell yet.') + '</p>' +
          (s.hits.length ? table(['Sign', 'Words in your notes', 'Points'], s.hits.map(h => tr([esc(h.label), esc(h.word), (h.w > 0 ? '+' : '') + h.w]))) : empty('No signs found in these notes.'));
        if (d.find) { const r = await safe(db().from('seller_finds').update({ score:s.score }).eq('id', +d.find)); if (!r.error) { const x = S.finds.find(y => String(y.id) === d.find); if (x) x.score = s.score; } msg(body, r.error ? 'Could not save. Try again.' : 'Score saved'); }
        return;
      }
      if (kind === 'script') {
        const k = S.sk || 'probate', sc = Object.assign({}, S.prefs.scripts, { me:d.me || 'Amr' });
        sc[k + ':vm'] = d.vm || VM[k]; sc[k + ':tx'] = d.tx || TX[k];
        btn.disabled = true; return done(await savePrefs({ scripts:sc }), 'Wording saved');
      }
      btn.disabled = true;
      if (kind === 'target') return done(await savePrefs({ daily_target:Math.max(1, Math.min(500, Math.round(+d.daily_target) || 20)) }), 'Target saved');
      if (kind === 'source') return done(await safe(db().from('seller_sources').insert(clean(Object.assign(d, { every_days:Math.max(1, Math.round(+d.every_days) || 7) })))), 'Source added');
      if (kind === 'found') return done(await safe(db().from('seller_finds').update(clean(d)).eq('id', +form.dataset.id)), 'Saved');
      if (kind === 'listing') return done(await safe(db().from('seller_finds').insert(clean(Object.assign(d, { kind:'expired', status:'watching' })))), 'Listing tracked');
      if (kind === 'prop') {
        if (S.finds.some(r => r.kind !== 'expired' && addrKey(r) === addrKey(d))) { btn.disabled = false; return msg(body, 'That address is already saved'); }
        return done(await safe(db().from('seller_finds').insert(clean(d))), 'Property added');
      }
      if (kind === 'drive') {
        const file = form.elements.photo.files[0];
        if (!S.gps && !d.address) { btn.disabled = false; return msg(body, 'Drop a pin or type the address first'); }
        const row = clean(Object.assign(d, { kind:'drive' }, S.gps || {}));
        if (file) {
          msg(body, 'Saving photo…');
          const blob = await shrink(file).catch(() => null);
          if (!blob) { btn.disabled = false; return msg(body, 'That photo could not be read'); }
          row.photo_path = uid() + '/' + Date.now() + '.jpg';
          const up = await safe(db().storage.from('seller-photos').upload(row.photo_path, blob, { contentType:'image/jpeg' }));
          if (up.error) { btn.disabled = false; return msg(body, 'The photo did not upload. Try again.'); }
        }
        const r = await safe(db().from('seller_finds').insert(row));
        if (!r.error) S.gps = null;
        return done(r, 'House saved');
      }
    });
    body.addEventListener('change', async ev => {
      const t = ev.target, d = t.dataset;
      if (d.sfkind != null) { S.kind = t.value; return draw(body); }
      if (d.sfsk != null) { S.sk = t.value; return draw(body); }
      if (d.sfsr != null) { S.sr = t.value; const r = S.finds.find(x => String(x.id) === t.value); if (r && VM[r.kind]) S.sk = r.kind; return draw(body); }
      if (d.sffsbo != null) {
        const lead = (S.fsbo || []).find(x => String(x.id) === t.value); if (!lead) return;
        const c = await safe(db().from('fsbo_calls').select('note').eq('lead_id', lead.id).order('at', { ascending:false }).limit(20));
        body.querySelector('[data-sfform="score"] textarea').value = [lead.notes].concat((c.data || []).map(x => x.note)).filter(Boolean).join('\n');
        return;
      }
      if (d.sfset) { const r = await safe(db().from('seller_finds').update({ status:t.value }).eq('id', +d.sfset)); const x = S.finds.find(y => String(y.id) === d.sfset); if (!r.error && x) x.status = t.value; return msg(body, r.error ? 'Could not save. Try again.' : 'Saved'); }
      if (d.sfvac) {
        const x = S.finds.find(y => String(y.id) === d.sfvac); if (!x) return;
        x.checks = Object.assign({}, x.checks, { [d.k]:t.checked });
        const r = await safe(db().from('seller_finds').update({ checks:x.checks }).eq('id', x.id)), v = vacancy(x.checks);
        return msg(body, r.error ? 'Could not save. Try again.' : v ? v[0] : 'Saved');
      }
      if (d.sfcsv != null) {
        const file = t.files[0]; if (!file) return;
        if (file.size > 5e6) return msg(body, 'Choose a file under 5 MB');
        const rows = parseCsv(await file.text()); if (rows.length < 2) return msg(body, 'That file has no rows');
        S.csv = { kind:body.querySelector('[data-sfcsvkind]').value, head:rows[0], rows:rows.slice(1, 5001), map:guessMap(rows[0]), min:0, state:'' };
        draw(body); return rows.length > 5001 ? msg(body, 'Only the first 5,000 rows are read') : null;
      }
      if (d.sfcsvkind != null && S.csv) { S.csv.kind = t.value; return; }
      if (S.csv && (d.sfmap || d.sfcsvstate != null || d.sfcsvmin != null)) {
        if (d.sfmap) { if (+t.value < 0) delete S.csv.map[d.sfmap]; else S.csv.map[d.sfmap] = +t.value; }
        else if (d.sfcsvstate != null) S.csv.state = t.value; else S.csv.min = Math.max(0, +t.value || 0);
        return draw(body);
      }
    });
    body.addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b || b.type === 'submit') return;
      const d = b.dataset;
      if (d.sftab) { S.tab = d.sftab; return draw(body); }
      if (d.sfchecked) return redraw(body, (await safe(db().from('seller_sources').update({ last_checked:cairo() }).eq('id', +d.sfchecked))).error ? 'Could not save. Try again.' : 'Marked as checked');
      if (d.sfwatch) {
        const x = S.sources.find(y => String(y.id) === d.sfwatch); if (!x) return;
        const have = await safe(db().from('assistant_watches').select('id').eq('url', x.url).limit(1));
        if ((have.data || []).length) return msg(body, 'Atlas is already watching that page');
        b.disabled = true;
        const r = await safe(db().from('assistant_watches').insert({ url:x.url, label:x.county + ', ' + x.state + ' · ' + KINDS[x.kind], every_hours:24, look_for:srcQuery(x.kind) }));
        return msg(body, r.error ? 'Could not save. Try again.' : 'Atlas will watch it. Manage it under Page watch in Assistant.');
      }
      if (d.sfdelsrc) { if (!confirm('Remove this source?')) return; return redraw(body, (await safe(db().from('seller_sources').delete().eq('id', +d.sfdelsrc))).error ? 'Could not remove. Try again.' : 'Removed'); }
      if (d.sfdel) {
        if (!confirm('Remove this property? This cannot be undone.')) return;
        const x = S.finds.find(y => String(y.id) === d.sfdel);
        const r = await safe(db().from('seller_finds').delete().eq('id', +d.sfdel));
        if (!r.error && x && x.photo_path) await safe(db().storage.from('seller-photos').remove([x.photo_path]));
        return redraw(body, r.error ? 'Could not remove. Try again.' : 'Removed');
      }
      if (d.sfstatus) return redraw(body, (await safe(db().from('seller_finds').update({ status:d.v }).eq('id', +d.sfstatus))).error ? 'Could not save. Try again.' : 'Saved');
      if (d.sfsavepreview != null) {
        const rows = [...body.querySelectorAll('[data-sfpick]:checked')].map(i => S.preview[+i.dataset.sfpick]);
        const have = new Set(S.finds.filter(r => r.kind === 'probate').map(r => (r.owner_name || '').toLowerCase() + '|' + (r.case_no || '')));
        const add = rows.filter(r => !have.has(r.owner_name.toLowerCase() + '|' + r.case_no)).map(r => Object.assign({}, r, { case_no:r.case_no || null, address:r.address || null }));
        if (!add.length) return msg(body, 'Nothing new to save');
        b.disabled = true;
        const res = await safe(db().from('seller_finds').insert(add));
        if (res.error) { b.disabled = false; return msg(body, 'Could not save. Try again.'); }
        S.preview = null; return redraw(body, num(add.length) + ' saved under Properties');
      }
      if (d.sfsavecsv != null) {
        const rows = csvRows().out; b.disabled = true;
        const keys = ['kind'].concat(MAP.map(m => m[0]));
        for (let i = 0; i < rows.length; i += 200) {
          msg(body, num(i) + ' of ' + num(rows.length) + ' saved');
          const res = await safe(db().from('seller_finds').insert(rows.slice(i, i + 200).map(r => Object.fromEntries(keys.map(k => [k, r[k] == null ? null : r[k]])))));
          if (res.error) { await load(); b.disabled = false; return msg(body, 'Stopped after an error. Press Save again to finish the rest.'); }
        }
        S.csv = null; return redraw(body, num(rows.length) + ' saved under Properties');
      }
      if (d.sfexport != null) return exportList(body);
      if (d.sfgps != null) {
        const say = t => { const m = body.querySelector('[data-sfgpsmsg]'); if (m) m.textContent = t; };
        if (!navigator.geolocation) return say('This browser cannot share a location. Type the address.');
        say('Finding you…');
        return navigator.geolocation.getCurrentPosition(p => { S.gps = { lat:+p.coords.latitude.toFixed(6), lng:+p.coords.longitude.toFixed(6) }; say('Pin saved at ' + S.gps.lat.toFixed(5) + ', ' + S.gps.lng.toFixed(5)); },
          () => say('Location is blocked. Allow it for this site or type the address.'), { enableHighAccuracy:true, timeout:15000 });
      }
      if (d.sfcount) {
        const today = cairo(), m = Object.assign({}, S.prefs.manual), n = Math.max(0, (m[today] || 0) + +d.sfcount);
        if (n) m[today] = n; else delete m[today];
        b.disabled = true; const r = await savePrefs({ manual:m });
        if (r.error) { b.disabled = false; return msg(body, 'Could not save. Try again.'); }
        return draw(body);
      }
      if (d.sfcopy) {
        const r = S.finds.find(x => String(x.id) === String(S.sr));
        try { await navigator.clipboard.writeText(fill(script(S.sk || 'probate', d.sfcopy), r)); msg(body, 'Copied'); } catch (_) { msg(body, 'Select the text and copy it'); }
        return;
      }
      if (d.sftext != null) {
        const r = S.finds.find(x => String(x.id) === String(S.sr)), box = body.querySelector('[data-sfsend]'); if (!r) return;
        const p = digits(r.phone); if (p.length !== 10) return msg(body, 'That number is not a full US number');
        const x = await safe(db().rpc('dnc_check', { p_phone:p }));
        if (x.error) return msg(body, 'Could not check the do-not-call list. Try again.');
        if (x.data === true) { box.innerHTML = '<p class="p-hint">' + pill('Do not call', 'no') + ' This number is on your do-not-call list. No text.</p>'; return; }
        const tz = STATE_TZ[r.state];
        if (tz && (localHour(tz) < 8 || localHour(tz) >= 21)) { box.innerHTML = '<p class="p-hint">It is outside 8 AM to 9 PM where this seller lives. Try later.</p>'; return; }
        box.innerHTML = '<p class="p-hint">Not on your do-not-call list.</p><a class="p-btn" href="' + esc('sms:+1' + p + '?&body=' + encodeURIComponent(fill(script(S.sk || 'probate', 'tx'), r))) + '">Open my texting app</a>';
      }
    });
  }
})();
