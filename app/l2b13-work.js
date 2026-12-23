// Lane 2 batch 13: seller form leads with campaign counts and reply times (#sellerleads), giving out a lead list by
// rep skill and state, a score and duplicate check on FSBO calls, and a county tax roll to lead list step on
// #listclean. Database: seller_lead_touch (owner only). Nothing here calls, texts or emails anyone.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, fmtTime, num, usd, card, empty, failed, pill, opt, table } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };
  const when = d => fmtDay(d, { month:'short', day:'numeric' }) + ', ' + fmtTime(new Date(d));
  const span = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + ' min' : m < 2880 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : Math.floor(m / 1440) + ' days'; };
  const rowsOf = r => (r && !r.error && r.data) || [];
  async function pages(make){
    let all = [];
    for (let from = 0; ; from += 1000) { const r = await safe(make().range(from, from + 999)); if (r.error) throw r.error; all = all.concat(r.data || []); if (!r.data || r.data.length < 1000) return all; }
  }

  // ---------- seller form leads ----------
  const campaignOf = l => (/^Campaign: ([a-z0-9-]+)\./.exec(l.why || '') || [])[1] || '';
  const median = a => a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)] : null;
  V.sellerleads = { title:'Seller form leads', sec:'owner', async open(el, ok){
    const alive = ok || (() => true);
    const body = PX.page(el, 'Deals', 'Seller form leads', 'People who sent the form on your sell page: which campaign brought them, and how long they waited to hear from you. Only you see this page.');
    body.innerHTML = '<p class="p-hint">Loading…</p>';
    let leads = [], touch = new Map(), calls = new Map(), only = 'open';
    async function load(){
      const r = await safe(db().rpc('seller_leads_list')); if (r.error) return false;
      leads = r.data || [];
      const t = await safe(db().from('seller_lead_touch').select('seller_lead_id,contacted_at').limit(1000));
      if (t.error) return false;
      touch = new Map(rowsOf(t).map(x => [x.seller_lead_id, x.contacted_at]));
      // a call logged on the FSBO page for the same seller counts as contact too
      calls = new Map();
      const linked = rowsOf(await safe(db().from('fsbo_leads').select('id,seller_lead_id').not('seller_lead_id', 'is', null).limit(1000))).filter(x => x.seller_lead_id);
      if (linked.length) {
        const c = rowsOf(await safe(db().from('fsbo_calls').select('lead_id,at').in('lead_id', linked.map(x => x.id)).order('at').limit(1000)));
        const bySeller = new Map(linked.map(x => [x.id, x.seller_lead_id]));
        c.forEach(x => { const k = bySeller.get(x.lead_id); if (k != null && !calls.has(k)) calls.set(k, x.at); });
      }
      return true;
    }
    const contacted = l => { const a = [touch.get(l.id), calls.get(l.id)].filter(Boolean).map(x => Date.parse(x)); return a.length ? Math.min(...a) : null; };
    const wait = l => Math.max(0, contacted(l) - Date.parse(l.created_at));
    function draw(){
      const done = leads.filter(l => contacted(l) != null), open = leads.filter(l => contacted(l) == null && l.status !== 'not_a_fit');
      const times = done.map(wait);
      const report = '<div class="p-card l2g"><b>Time to first contact</b>' + (times.length ?
        '<p><span>Typical: ' + esc(span(median(times))) + '</span></p><p class="p-hint"><span>Within one hour: ' + Math.round(100 * times.filter(t => t <= 36e5).length / times.length) + '%</span> · <span>Contacted: ' + num(done.length) + '</span></p>' :
        '<p class="p-hint">No contact recorded yet. Press Mark contacted after you reach a seller.</p>') + '<p class="p-hint"><span>Waiting now: ' + num(open.length) + '</span></p></div>';
      const groups = new Map();
      leads.forEach(l => { const k = campaignOf(l); (groups.get(k) || groups.set(k, []).get(k)).push(l); });
      const campaigns = leads.length ? '<div class="p-card l2g"><b>By campaign</b>' + table(['Campaign', 'Leads', 'Contacted', 'Typical wait'], [...groups].sort((a, b) => b[1].length - a[1].length).map(([k, ls]) => {
        const t = ls.filter(l => contacted(l) != null).map(wait);
        return '<tr><td>' + (k ? '<span dir="ltr" translate="no">' + esc(k) + '</span>' : 'No campaign') + '</td><td>' + num(ls.length) + '</td><td>' + num(t.length) + '</td><td>' + (t.length ? esc(span(median(t))) : '') + '</td></tr>';
      })) + '<p class="p-hint">Make campaign links at the bottom of Lead lists. These counts cover up to 300 form leads.</p></div>' : '';
      const shown = only === 'open' ? open : leads;
      const list = shown.slice(0, 100).map(l => {
        const c = contacted(l), why = String(l.why || '').replace(/^Campaign: [a-z0-9-]+\.\s*/, '');
        return '<article class="p-card l2g" data-id="' + l.id + '"><div class="l2g-head"><b dir="auto">' + esc(l.name) + '</b>' + (c != null ? pill('Contacted', 'ok') : l.status === 'not_a_fit' ? pill('Not a fit', 'plain') : pill('Waiting', 'warn')) + '</div>' +
          '<small>' + esc(when(l.created_at)) + (campaignOf(l) ? ' · <span dir="ltr" translate="no">' + esc(campaignOf(l)) + '</span>' : '') + '</small>' +
          '<p dir="auto">' + esc([l.address, l.city_state].filter(Boolean).join(', ')) + '</p>' + (why ? '<p class="p-hint" dir="auto">' + esc(why) + '</p>' : '') +
          (l.on_dnc ? '<p class="p-hint">This number is on your do-not-call list. Check before calling.</p>' : '') +
          (l.texts_ok ? '<p class="p-hint">Said yes to texts.</p>' : '') +
          '<div class="px-tools"><a class="p-btn is-ghost" dir="ltr" href="tel:' + esc(String(l.phone || '').replace(/[^0-9+]/g, '')) + '">' + esc(l.phone) + '</a>' +
          (l.email ? '<a class="p-btn is-ghost" dir="ltr" href="mailto:' + esc(encodeURIComponent(l.email).replace(/%40/g, '@')) + '">' + esc(l.email) + '</a>' : '') +
          (c == null ? '<button type="button" class="p-btn" data-do="touch">Mark contacted</button>' : touch.has(l.id) ? '<button type="button" class="p-btn is-ghost" data-do="untouch">Undo contacted</button>' : '') +
          '<button type="button" class="p-btn is-ghost" data-do="' + (l.status === 'not_a_fit' ? 'new' : 'not_a_fit') + '">' + (l.status === 'not_a_fit' ? 'Put back' : 'Not a fit') + '</button></div><p class="p-hint" role="status"></p></article>';
      }).join('');
      body.innerHTML = report + campaigns + '<div class="px-tools l2g-tabs">' + [['open', 'Waiting'], ['all', 'All']].map(x => '<button type="button" class="p-btn' + (only === x[0] ? '' : ' is-ghost') + '" aria-pressed="' + (only === x[0]) + '" data-only="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' +
        (list || empty(only === 'open' ? 'Nobody is waiting.' : 'No form leads yet.'));
    }
    body.addEventListener('click', async e => {
      const t = e.target.closest('[data-only]'); if (t) { only = t.dataset.only; draw(); return; }
      const b = e.target.closest('[data-do]'); if (!b) return;
      const art = b.closest('[data-id]'), id = +art.dataset.id, what = b.dataset.do; b.disabled = true;
      const r = what === 'touch' ? await safe(db().from('seller_lead_touch').upsert({ seller_lead_id:id }, { onConflict:'seller_lead_id', ignoreDuplicates:true }))
        : what === 'untouch' ? await safe(db().from('seller_lead_touch').delete().eq('seller_lead_id', id))
        : await safe(db().rpc('seller_lead_set', { p_id:id, p_action:what }));
      if (r.error || !await load()) { b.disabled = false; art.querySelector('[role=status]').textContent = 'Couldn’t save. Try again.'; return; }
      if (alive()) draw();
    });
    if (!await load()) { body.innerHTML = failed({ message:'load' }); return; }
    if (alive()) draw();
  } };

  // ---------- give a lead list out by rep skill and state ----------
  const ST = 'AL alabama,AK alaska,AZ arizona,AR arkansas,CA california,CO colorado,CT connecticut,DE delaware,DC district of columbia,FL florida,GA georgia,HI hawaii,ID idaho,IL illinois,IN indiana,IA iowa,KS kansas,KY kentucky,LA louisiana,ME maine,MD maryland,MA massachusetts,MI michigan,MN minnesota,MS mississippi,MO missouri,MT montana,NE nebraska,NV nevada,NH new hampshire,NJ new jersey,NM new mexico,NY new york,NC north carolina,ND north dakota,OH ohio,OK oklahoma,OR oregon,PA pennsylvania,RI rhode island,SC south carolina,SD south dakota,TN tennessee,TX texas,UT utah,VT vermont,VA virginia,WA washington,WV west virginia,WI wisconsin,WY wyoming'.split(',');
  const CODES = new Map(); ST.forEach(x => { const c = x.slice(0, 2); CODES.set(c.toLowerCase(), c); CODES.set(x.slice(3), c); });
  const stateCode = s => CODES.get(String(s || '').trim().toLowerCase()) || '';
  function split(leads, list, reps, profiles){
    const words = [list.kind].concat(list.tags || []).filter(Boolean).map(s => String(s).toLowerCase());
    const info = new Map(reps.map(id => { const p = profiles.find(x => x.user_id === id) || {};
      return [id, { states:new Set((p.states || []).map(stateCode).filter(Boolean)), skills:[].concat(p.niches || [], p.skills || []).map(s => String(s).toLowerCase()), n:0 }]; }));
    const out = new Map(reps.map(id => [id, []])); let none = 0;
    leads.forEach(l => {
      const st = stateCode(l.state || list.state);
      let best = null, top = 0;
      info.forEach((r, id) => {
        const score = (st && r.states.has(st) ? 2 : 0) + (words.some(w => r.skills.some(s => s.includes(w))) ? 1 : 0);
        if (score > top || (score && score === top && r.n < info.get(best).n)) { best = id; top = score; }
      });
      if (!best) { none++; return; }
      info.get(best).n++; out.get(best).push(l.id);
    });
    return { out, none };
  }
  async function skillBox(box){
    const [ls, ms, ps] = await Promise.all([safe(db().from('lead_lists').select('id,name,kind,state,tags,reps').order('created_at', { ascending:false })),
      safe(db().from('members').select('user_id,name').eq('active', true)), safe(db().from('rep_profiles').select('user_id,skills,niches,states'))]);
    if (ls.error || ms.error || ps.error) { box.innerHTML = empty('Couldn’t load your lists and reps.'); return; }
    const lists = rowsOf(ls), names = new Map(rowsOf(ms).map(m => [m.user_id, m.name])), profiles = rowsOf(ps);
    box.innerHTML = '<label class="px-wide">List<select data-list>' + opt('', 'Choose a list', true) + lists.map(x => opt(x.id, x.name, false)).join('') + '</select></label>' +
      '<p class="p-hint">Only leads with no outcome yet and not moved by hand. A rep gets a lead when their states or skills in the skill matrix fit it; a state match counts more, and ties are shared evenly. The list type and tags are compared with niches and skills.</p><div data-out role="status"></div>';
    const list = box.querySelector('[data-list]'), out = box.querySelector('[data-out]');
    let ready = null, run = 0;
    list.addEventListener('change', async () => {
      const mine = ++run; ready = null; out.textContent = ''; const l = lists.find(x => x.id === +list.value); if (!l) return;
      const reps = (l.reps || []).filter(id => names.has(id));
      if (!reps.length) { out.textContent = 'Add reps to this list first.'; return; }
      let leads;
      try { leads = await pages(() => db().from('lead_records').select('id,state,outcome,assigned_manual').eq('list_id', l.id).eq('dnc', false).eq('dup', false).is('recycle_on', null).eq('assigned_manual', false).is('outcome', null).order('id')); }
      catch (e) { if (mine === run) out.textContent = 'Couldn’t read the list. Try again.'; return; }
      if (mine !== run) return;
      ready = split(leads, l, reps, profiles); ready.list = l.id;
      const total = [...ready.out.values()].reduce((n, a) => n + a.length, 0);
      out.innerHTML = [...ready.out].map(([id, a]) => '<div class="p-row"><span dir="auto">' + esc(names.get(id)) + '</span><b>' + num(a.length) + '</b></div>').join('') +
        '<p class="p-hint"><span>Leads that fit nobody stay as they are: ' + num(ready.none) + '</span></p>' + (total ? '<button type="button" class="p-btn" data-give>Give out these leads</button>' : '');
    });
    out.addEventListener('click', async e => {
      const b = e.target.closest('[data-give]'); if (!b || !ready) return;
      b.disabled = true; list.disabled = true; let saved = 0, lost = false;
      for (const [id, ids] of ready.out) for (let i = 0; i < ids.length; i += 200) {
        // skip any lead a rep logged since the preview
        const r = await safe(db().from('lead_records').update({ assigned_to:id, assigned_manual:true }).eq('list_id', ready.list).in('id', ids.slice(i, i + 200)).is('outcome', null).eq('assigned_manual', false).select('id'));
        if (r.error) lost = true; else saved += (r.data || []).length;
      }
      ready = null; list.disabled = false;
      out.innerHTML = '<p><span>Leads given out: ' + num(saved) + '</span></p>' + (lost ? '<p class="p-hint">Some could not be saved. Choose the list again to retry.</p>' : '');
    });
  }
  wrap('lists', async el => {
    if (!isOwner()) return;
    const host = el.querySelector('.p-wrap'); if (!host) return;
    const d = document.createElement('details'); d.className = 'p-card'; d.classList.add('l2g');
    d.innerHTML = '<summary>Give out a list by rep skill and state</summary><div data-in></div>'; host.appendChild(d);
    let done = false;
    d.addEventListener('toggle', async () => { if (!d.open || done) return; done = true; await skillBox(d.querySelector('[data-in]')); });
  });

  // ---------- FSBO calls: who to call first, and doubles ----------
  const key = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(street)\b/g, 'st').replace(/\b(road)\b/g, 'rd').replace(/\b(avenue)\b/g, 'ave').replace(/\b(drive)\b/g, 'dr').replace(/\s+/g, ' ').trim();
  const link = u => String(u || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[#?].*$/, m => /[?&](id|listing|pid)=/.test(m) ? m : '').replace(/\/+$/, '');
  function score(l, drops, today){
    let n = 0; const why = [];
    const days = l.listed_on ? Math.floor((Date.parse(today) - Date.parse(l.listed_on)) / 864e5) : null;
    if (days > 20) { n += days > 90 ? 3 : days > 45 ? 2 : 1; why.push('Listed a long time'); }
    if (drops) { n += Math.min(4, drops * 2); why.push('Price dropped'); }
    const tot = +((l.pillars || {}).tot) || 0; if (tot) { n += Math.round(tot / 2); why.push('Pillar score'); }
    if (l.next_follow_up && l.next_follow_up <= today) { n += 3; why.push('Follow-up due'); }
    if (!l.attempts) { n += 2; why.push('Never called'); } else if (l.attempts >= 5) n -= 2;
    return { n, why };
  }
  function doubles(rows){
    const seen = new Map();
    rows.forEach(l => {
      const a = key(l.address), u = link(l.listing_url);
      [a && a.length > 5 ? 'a|' + a + '|' + key(l.state) : '', u.includes('/') ? 'u|' + u : ''].filter(Boolean).forEach(k => (seen.get(k) || seen.set(k, []).get(k)).push(l));
    });
    const out = new Map();
    seen.forEach(g => { if (g.length > 1) out.set(g.map(l => l.id).sort((x, y) => x - y).join(), g); });
    return [...out.values()];
  }
  wrap('fsbo', async (el, ok) => {
    const w = el.querySelector('.p-wrap'); if (!w) return;
    const d = document.createElement('details'); d.className = 'p-card'; d.classList.add('l2g'); d.innerHTML = '<summary>Call order by score, and doubles</summary><div data-out></div>'; w.appendChild(d);
    d.addEventListener('toggle', async () => {
      if (!d.open) return;
      const out = d.querySelector('[data-out]');
      let rows;
      try { rows = await pages(() => db().from('fsbo_leads').select('id,owner,seller_name,phone,address,state,listing_url,listed_on,status,attempts,next_follow_up,pillars,dnc').order('id')); }
      catch (e) { out.innerHTML = empty('Couldn’t load your sellers.'); return; }
      const drops = new Map(), prices = new Map();
      rowsOf(await safe(db().from('fsbo_price_log').select('lead_id,price,at').order('id').limit(2000))).forEach(x => { const last = prices.get(x.lead_id); if (last != null && +x.price < last) drops.set(x.lead_id, (drops.get(x.lead_id) || 0) + 1); prices.set(x.lead_id, +x.price); });
      if (!ok()) return;
      const today = isoDay(new Date());
      const live = rows.filter(l => !l.dnc && ['new', 'calling', 'follow_up'].includes(l.status)).map(l => [l, score(l, drops.get(l.id), today)]).sort((a, b) => b[1].n - a[1].n || a[0].id - b[0].id).slice(0, 15);
      const dup = doubles(rows);
      out.innerHTML = (live.length ? '<p class="p-hint">Check local calling hours on Today before you dial.</p>' + live.map(([l, s]) => '<div class="p-row"><span><b dir="auto">' + esc(l.seller_name || l.phone) + '</b><br><small dir="auto">' + esc(l.address || '') + '</small><br><small>' + s.why.map(x => '<span class="l2g-why">' + x + '</span>').join(' ') + '</small></span>' + pill(String(s.n), s.n >= 8 ? 'ok' : 'plain') + '</div>').join('') : empty('No open sellers to rank.')) +
        '<h4>Possible doubles</h4>' + (dup.length ? '<p class="p-hint">Same address or same listing link. Open the Leads tab to close the extra one.</p>' + dup.slice(0, 20).map(g => '<div class="l2g-dup">' + g.map(l => '<p dir="auto">' + esc((l.seller_name || '') + ' · ' + l.phone + ' · ' + (l.address || '')) + '</p>').join('') + '</div>').join('') : '<p class="p-hint">None found.</p>');
    });
  });

  // ---------- county tax roll to a lead list file, on the list cleaner ----------
  function parse(text){
    const rows = []; let row = [], cell = '', q = false;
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
  const csvCell = v => { v = v == null ? '' : String(v); if (/^[=@\t\r]/.test(v) || /^[+\-](?![\d\s().-]*$)/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const TAX = [['parcel', /parcel|account ?(no|num|#|id)|^apn$|^pin$|folio/i], ['m_addr', /mail.*(addr|street|line ?1)|owner.*address/i], ['m_city', /mail.*city|owner.*city/i], ['m_state', /mail.*state|owner.*state/i], ['m_zip', /mail.*zip|owner.*zip/i],
    ['owner', /owner|taxpayer|^name$/i], ['address', /(situs|property|site).*(addr|street|location)|^(property )?address$|^location$/i], ['city', /^(situs |property )?city$/i], ['state', /^(situs |property )?state$/i], ['zip', /^(situs |property )?(zip|postal)/i], ['county', /county/i],
    ['years', /years?.*(delinq|due|owed|unpaid)|(delinq|unpaid).*years/i], ['year', /tax ?year|^year$|bill ?year/i], ['due', /(amount|total|balance|tax).*(due|owed|delinq|unpaid)|delinq.*(amount|total|tax)|^(balance|amount due|total due)$/i]];
  function taxRoll(rows){
    const heads = rows[0].map(h => h.trim()), used = new Set(), map = {};
    TAX.forEach(([k, re]) => { const i = heads.findIndex((h, n) => !used.has(n) && re.test(h)); if (i >= 0) { used.add(i); map[k] = i; } });
    if (map.due == null || (map.owner == null && map.address == null)) return null;
    const groups = new Map();
    rows.slice(1).forEach((row, n) => {
      const r = {}; TAX.forEach(([k]) => { r[k] = map[k] != null ? String(row[map[k]] || '').trim() : ''; });
      const due = +r.due.replace(/[$,\s]/g, ''); if (!(due > 0)) return;
      // one row per year in many rolls: add them up per parcel
      const id = r.parcel || (key(r.address) ? key(r.address) + '|' + key(r.owner) : 'row' + n);
      let g = groups.get(id); if (!g) groups.set(id, g = { r, due:0, years:new Set(), said:0 });
      else TAX.forEach(([k]) => { if (!g.r[k]) g.r[k] = r[k]; });
      g.due += due; if (r.year) g.years.add(r.year); g.said = Math.max(g.said, parseInt(r.years, 10) || 0);
    });
    return [...groups.values()].map(g => ({ r:g.r, due:Math.round(g.due * 100) / 100, years:g.said || g.years.size || null }));
  }
  const away = r => !!r.m_addr && !!r.address && key(r.m_addr) !== key(r.address);
  function taxBox(host){
    const box = document.createElement('div'); box.className = 'p-card'; box.classList.add('l2g');
    box.innerHTML = '<b>County tax roll to a lead list</b><p class="p-hint">Download the delinquent tax file from a county that allows it, pick it here, then upload the result on Lead lists.</p>' +
      '<label class="px-wide">Tax roll CSV<input type="file" accept=".csv,text/csv" data-tax></label><div class="l2g-filters"><label>Owed at least<input type="number" min="0" inputmode="numeric" data-min value="0"></label><label>Years owed at least<input type="number" min="0" inputmode="numeric" data-years value="0"></label></div>' +
      '<label class="l2g-check"><input type="checkbox" data-away> Only owners who get mail somewhere else</label><div data-out role="status"></div>';
    host.appendChild(box);
    const out = box.querySelector('[data-out]'); let all = null, shown = [];
    function draw(){
      if (!all) return;
      const min = +box.querySelector('[data-min]').value || 0, yrs = +box.querySelector('[data-years]').value || 0, only = box.querySelector('[data-away]').checked;
      shown = all.filter(x => x.due >= min && (!yrs || (x.years || 0) >= yrs) && (!only || away(x.r))).sort((a, b) => b.due - a.due);
      out.innerHTML = '<p><span>Properties that match: ' + num(shown.length) + '</span></p><p class="p-hint"><span>Total owed: ' + esc(usd(shown.reduce((n, x) => n + x.due, 0))) + '</span></p>' + (shown.length ? '<button type="button" class="p-btn" data-get>Download lead list</button>' : '');
    }
    box.querySelector('[data-tax]').addEventListener('change', async e => {
      const file = e.target.files[0]; all = null; if (!file) return;
      if (file.size > 15e6) { out.textContent = 'That file is over 15 MB. Split it and try again.'; return; }
      const rows = parse((await file.text()).replace(/^\uFEFF/, ''));
      all = rows.length > 1 ? taxRoll(rows) : null;
      if (!all) { out.textContent = 'The first line needs an amount due column and an owner or address column.'; return; }
      draw();
    });
    box.querySelectorAll('[data-min],[data-years],[data-away]').forEach(i => i.addEventListener('input', draw));
    out.addEventListener('click', e => {
      if (!e.target.closest('[data-get]')) return;
      const data = [['Owner name', 'Address', 'City', 'State', 'ZIP', 'County', 'Mailing address', 'Mailing city', 'Mailing state', 'Mailing ZIP', 'Parcel', 'Amount owed', 'Years owed']]
        .concat(shown.map(x => [x.r.owner, x.r.address, x.r.city, x.r.state, x.r.zip, x.r.county, x.r.m_addr, x.r.m_city, x.r.m_state, x.r.m_zip, x.r.parcel, x.due, x.years || '']));
      const url = URL.createObjectURL(new Blob(['\uFEFF' + data.map(r => r.map(csvCell).join(',')).join('\r\n')], { type:'text/csv' }));
      const a = document.createElement('a'); a.href = url; a.download = 'tax-delinquent-leads.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
  }
  wrap('listclean', async el => { const host = el.querySelector('.px-body'); if (host) taxBox(host); });
})();
