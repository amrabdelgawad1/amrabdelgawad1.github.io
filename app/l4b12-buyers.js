// Lane 4 batch 12 (Dec 23 2026): more buyer tools, a state addendum library and large buyers. Owner only.
//   #buyerplus   the list of these pages
//   #buyergrowth buyers added each month              #zipbands    price bands by ZIP
//   #buyerrefs   who referred whom and the credit     #reviewsok   approve buyer reviews
//   #addenda     your state addenda with review notes #bigbuyers   large companies that buy homes
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, isoDay, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const tile = (v, l) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span></div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const day = d => d ? fmtDay(String(d).slice(0, 10) + 'T12:00', { month:'short', day:'numeric', year:'numeric' }) : '-';
  const orNull = v => String(v == null ? '' : v).trim() || null;
  const loadErr = () => '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>';
  const input = (name, type, extra) => '<input type="' + (type || 'text') + '" name="' + name + '"' + (extra || '') + '>';
  const select = (name, list) => '<select name="' + name + '">' + list.map(([v, l]) => opt(v, l, false)).join('') + '</select>';
  const area = (name, rows, max) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="' + max + '" dir="auto"></textarea>';
  const actions = '<div class="px-wide px-tools"><button type="submit" class="p-btn">' + esc('Save') + '</button><button type="reset" class="p-btn is-ghost">' + esc('Clear') + '</button></div><p class="p-hint px-wide" role="status" data-say></p>';
  const rowBtns = id => '<span class="px-tools">' + btn('data-edit="' + esc(id) + '"', 'Change', true) + btn('data-del="' + esc(id) + '"', 'Remove', true) + '</span>';
  const zipList = v => [...new Set(String(v || '').split(/[^0-9]+/).filter(x => x.length === 5))];

  const PAGES = [
    ['buyergrowth', 'Buyer list growth', 'How many buyers you added each month.'],
    ['zipbands', 'Price bands by ZIP', 'What buyers will pay in each ZIP you track.'],
    ['buyerrefs', 'Buyer referrals', 'Who sent you a buyer and what credit you gave.'],
    ['reviewsok', 'Buyer reviews', 'Read and approve reviews before other buyers see them.'],
    ['addenda', 'State addenda', 'Your own addendum wording by state, with review notes.'],
    ['bigbuyers', 'Large home buyers', 'Funds, rental companies and iBuyers to check by market.']
  ];
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="More buyer tools">' + PAGES.map(([k, t]) => '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';
  V.buyerplus = { title:'More buyer tools', sec:'owner', open(el, ok){
    const body = page(el, 'Deals', 'More buyer tools', 'Growth, price areas, referrals, reviews and contract wording.');
    if (!ok() || !isOwner()) return;
    body.innerHTML = '<div class="l4-hub">' + PAGES.map(([k, t, d]) => '<a class="p-card" href="#' + k + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>';
  }};
  function make(key, sub, open){
    const p = PAGES.find(x => x[0] === key);
    V[key] = { title:p[1], sec:'owner', async open(el, ok){
      const body = page(el, 'Deals', p[1], sub);
      if (!ok() || !isOwner()) return;
      body.innerHTML = nav(key) + '<div class="l4-out"></div>';
      await open(body.querySelector('.l4-out'), ok, () => V[key].open(el, ok));
    }};
  }
  // One form, one list: change, save and remove with a second tap
  function editing(box, ok, reload, k){
    const form = box.querySelector('[data-form]'), say = t => { form.querySelector('[data-say]').textContent = t; };
    on(box, 'click', '[data-edit]', async (e, t) => {
      const row = k.rows.find(x => String(x.id) === t.dataset.edit);
      form.reset(); form.dataset.id = row.id; await k.fill(form.elements, row); form.scrollIntoView({ block:'start' });
    });
    on(box, 'click', '[data-del]', async (e, t) => {
      if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Tap again to remove'; return; }
      t.disabled = true;
      const r = await safe(db().from(k.table).delete().eq('id', +t.dataset.del)); if (!ok()) return;
      if (r.error) { t.disabled = false; t.textContent = 'Not removed'; return; }
      reload();
    });
    if (!form) return;
    form.addEventListener('reset', () => { delete form.dataset.id; say(''); });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const old = form.dataset.id ? k.rows.find(x => String(x.id) === form.dataset.id) : null, row = await k.read(form.elements, say, old);
      if (!row || !ok()) return;
      const b = form.querySelector('[type=submit]'); b.disabled = true;
      const r = old ? await safe(db().from(k.table).update(row).eq('id', old.id)) : await safe(db().from(k.table).insert(row));
      if (!ok()) return; b.disabled = false;
      if (r.error) return say('Could not save. Check the entries and try again.');
      reload();
    });
  }
  async function buyerNames(rows){
    const L = window.L4Tools, key = L && L.crmKey ? await L.crmKey() : null;
    const names = {};
    for (const r of rows) { const o = key ? await L.dec(r.enc, key) : null; names[r.id] = (o && o.name) || ['Buyer', (r.states || []).join(', '), '#' + String(r.id).slice(-4)].filter(Boolean).join(' · '); }
    return { names, key, L };
  }

  // ---------- growth ----------
  const monthKey = d => isoDay(new Date(d)).slice(0, 7);
  make('buyergrowth', 'Buyers added to your list and sign-ups from the website, month by month.', async (box, ok) => {
    const [b, s] = await Promise.all([safe(db().from('buyers').select('id,added_at,active').limit(5000)), safe(db().rpc('portal_buyer_signups'))]);
    if (!ok()) return;
    if (b.error || s.error) { box.innerHTML = loadErr(); return; }
    const list = b.data || [], signs = s.data || [], months = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) months.push(monthKey(new Date(now.getFullYear(), now.getMonth() - i, 15)));
    const added = m => list.filter(x => x.added_at && monthKey(x.added_at) === m).length, signed = m => signs.filter(x => x.created_at && monthKey(x.created_at) === m).length;
    const top = Math.max(1, ...months.map(m => Math.max(added(m), signed(m)))), older = list.filter(x => !x.added_at).length;
    const bar = (v, cls) => '<span class="l4-bar ' + cls + '" style="width:' + (v ? Math.max(3, Math.round(100 * v / top)) : 0) + '%"></span>';
    box.innerHTML = '<div class="px-tiles">' + tile(String(list.length), 'Buyers now') + tile(String(list.filter(x => x.active !== false).length), 'Active') + tile(String(signs.length), 'Website sign-ups') + '</div>' +
      card('Last 12 months', '', table(['Month', 'Added to your list', 'Sign-ups'], months.map(m => tr([ltr(fmtDay(m + '-15T12:00', { month:'short', year:'numeric' })), ltr(String(added(m))) + bar(added(m), 'is-a'), ltr(String(signed(m))) + bar(signed(m), 'is-b')])))) +
      (older ? '<p class="p-hint"><span dir="ltr">' + older + '</span> <span>' + esc('buyers were added before dates were kept.') + '</span></p>' : '');
  });

  // ---------- price bands by ZIP ----------
  const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  make('zipbands', 'Add the ZIP codes a buyer wants. ZIPs that buyers save on their private page are counted too.', async (box, ok, reload) => {
    const [b, z, s] = await Promise.all([safe(db().from('buyers').select('id,states,price_max,active,enc').limit(2000)), safe(db().from('l4_buyer_zips').select('buyer_id,zips').limit(2000)), safe(db().from('l4_buyer_searches').select('signup_id,zips,price_max').limit(5000))]);
    if (!ok()) return;
    if (b.error || z.error || s.error) { box.innerHTML = loadErr(); return; }
    const list = b.data || [], saved = z.data || [], { names } = await buyerNames(list); if (!ok()) return;
    // One entry per person and ZIP, with the highest price they gave
    const map = new Map();
    const add = (zip, who, price) => { if (!map.has(zip)) map.set(zip, new Map()); const m = map.get(zip); m.set(who, Math.max(m.get(who) || 0, +price || 0)); };
    saved.forEach(x => { const buyer = list.find(y => String(y.id) === x.buyer_id); if (buyer && buyer.active !== false) (x.zips || []).forEach(zip => add(zip, 'b' + x.buyer_id, buyer.price_max)); });
    (s.data || []).forEach(x => (x.zips || []).forEach(zip => add(zip, 's' + x.signup_id, x.price_max)));
    const zips = [...map.keys()].sort((a, c) => map.get(c).size - map.get(a).size || a.localeCompare(c));
    box.innerHTML = card('Price bands by ZIP', '', zips.length ? table(['ZIP', 'Buyers', 'Lowest top price', 'Middle top price', 'Highest top price'], zips.map(zip => { const p = [...map.get(zip).values()].filter(v => v > 0);
        return tr([ltr(zip), ltr(String(map.get(zip).size)), ltr(p.length ? usd(Math.min(...p)) : '-'), ltr(p.length ? usd(median(p)) : '-'), ltr(p.length ? usd(Math.max(...p)) : '-')]); })) : empty('No ZIP codes yet.')) +
      '<section class="p-card"><h3>' + esc('ZIP codes a buyer wants') + '</h3>' + (list.length ? '<form class="px-form" data-c12zip novalidate>' + f('Buyer', select('buyer', list.map(x => [x.id, names[x.id]])), 'px-wide') + f('ZIP codes, separated by commas', input('zips', 'text', ' inputmode="numeric" maxlength="700" dir="ltr"'), 'px-wide') + '<div class="px-wide px-tools"><button type="submit" class="p-btn">' + esc('Save') + '</button></div><p class="p-hint px-wide" role="status" data-say></p></form>' : empty('No buyers yet.')) + '</section>';
    const form = box.querySelector('[data-c12zip]'); if (!form) return;
    const fill = () => { form.elements.zips.value = ((saved.find(x => x.buyer_id === form.elements.buyer.value) || {}).zips || []).join(', '); };
    fill();
    form.elements.buyer.addEventListener('change', fill);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const zips = zipList(form.elements.zips.value), say = t => { form.querySelector('[data-say]').textContent = t; };
      if (zips.length > 100) return say('Keep it to 100 ZIP codes.');
      const r = await safe(db().from('l4_buyer_zips').upsert({ buyer_id:form.elements.buyer.value, zips, updated_at:new Date().toISOString() }, { onConflict:'buyer_id' })); if (!ok()) return;
      if (r.error) return say('Could not save. Check the entries and try again.');
      reload();
    });
  });

  // ---------- referrals ----------
  const REF = [['new', 'New'], ['talking', 'Talking'], ['bought', 'Bought a deal'], ['credited', 'Credit given'], ['no', 'Did not work out']];
  make('buyerrefs', 'Note each buyer who came from another buyer. You decide the credit; the portal only keeps the record.', async (box, ok, reload) => {
    const [b, r] = await Promise.all([safe(db().from('buyers').select('id,states,enc').limit(2000)), safe(db().from('l4_referrals').select('*').order('created_at', { ascending:false }).limit(1000))]);
    if (!ok()) return;
    if (b.error || r.error) { box.innerHTML = loadErr(); return; }
    const list = b.data || [], rows = r.data || [], { names, key, L } = await buyerNames(list);
    const who = {};
    for (const x of rows) who[x.id] = key ? await L.dec(x.data.enc, key) : null;
    if (!ok()) return;
    const sum = keep => rows.filter(keep).reduce((a, x) => a + (+x.credit || 0), 0);
    box.innerHTML = (key ? '' : '<p class="p-card p-hint">' + esc('Open the Deal CRM on this device to see names and to save private details.') + ' <a href="/app/deals/">' + esc('Deal CRM') + '</a></p>') +
      '<div class="px-tiles">' + tile(String(rows.length), 'Referrals') + tile(usd(sum(x => x.status === 'bought')), 'Credit still to give') + tile(usd(sum(x => x.status === 'credited')), 'Credit given') + '</div>' +
      card('Referrals', '', rows.length ? rows.map(x => '<div class="p-row"><span><b dir="auto">' + esc((who[x.id] || {}).name || 'Name unreadable') + '</b> ' + pill((REF.find(y => y[0] === x.status) || ['', x.status])[1], x.status === 'credited' ? 'ok' : x.status === 'no' ? 'no' : 'plain') + '<br><small dir="auto">' + esc([names[x.buyer_id] || 'Buyer', (who[x.id] || {}).contact, x.credit != null ? usd(x.credit) : ''].filter(Boolean).join(' · ')) + '</small></span>' + rowBtns(x.id) + '</div>').join('') : empty('No referrals yet.')) +
      (key && list.length ? '<section class="p-card"><h3>' + esc('Add or change a referral') + '</h3><form class="px-form" data-form novalidate>' + f('Sent by', select('buyer_id', list.map(x => [x.id, names[x.id]]))) + f('New buyer’s name', input('name', 'text', ' maxlength="80"')) + f('Phone or email', input('contact', 'text', ' maxlength="120" dir="ltr"')) + f('Status', select('status', REF)) + f('Credit ($)', input('credit', 'number', ' min="0" step="0.01"')) + actions + '</form></section>' : '');
    editing(box, ok, reload, { table:'l4_referrals', rows,
      fill:(el, row) => { el.buyer_id.value = row.buyer_id; el.status.value = row.status; el.credit.value = row.credit == null ? '' : row.credit; el.name.value = (who[row.id] || {}).name || ''; el.contact.value = (who[row.id] || {}).contact || ''; },
      read:async (el, say, old) => {
        const name = el.name.value.trim(); if (!name) { say('Add the new buyer’s name.'); return null; }
        // A record this device cannot read keeps its private part
        if (old && !who[old.id]) { say('This record cannot be read on this device, so it was not changed.'); return null; }
        return { buyer_id:el.buyer_id.value, status:el.status.value, credit:orNull(el.credit.value) == null ? null : +el.credit.value, data:{ enc:await L.enc({ name, contact:el.contact.value.trim() }, key) }, updated_at:new Date().toISOString() };
      } });
  });

  // ---------- reviews ----------
  make('reviewsok', 'Buyers write these from their private page. Only approved ones are shown, with a first name.', async (box, ok, reload) => {
    const [r, s] = await Promise.all([safe(db().from('l4_buyer_reviews').select('*').order('created_at', { ascending:false }).limit(500)), safe(db().rpc('portal_buyer_signups'))]);
    if (!ok()) return;
    if (r.error || s.error) { box.innerHTML = loadErr(); return; }
    const rows = r.data || [], order = { pending:0, approved:1, hidden:2 }, name = id => ((s.data || []).find(x => x.id === id) || {}).name || 'Buyer';
    box.innerHTML = rows.length ? rows.slice().sort((a, c) => order[a.status] - order[c.status]).map(x => '<section class="p-card"><p><b dir="auto">' + esc(name(x.signup_id)) + '</b> ' + ltr(x.rating + ' / 5') + ' ' + pill(x.status === 'approved' ? 'Shown' : x.status === 'hidden' ? 'Hidden' : 'Waiting', x.status === 'approved' ? 'ok' : 'plain') + '</p><p data-no-ar dir="auto">' + esc(x.body) + '</p><div class="px-tools">' +
        (x.status !== 'approved' ? btn('data-c12set="' + x.id + ':approved"', 'Approve') : '') + (x.status !== 'hidden' ? btn('data-c12set="' + x.id + ':hidden"', 'Hide', true) : '') + '</div></section>').join('') : empty('No reviews yet.');
    on(box, 'click', '[data-c12set]', async (e, t) => {
      const [id, status] = t.dataset.c12set.split(':'); t.disabled = true;
      const u = await safe(db().from('l4_buyer_reviews').update({ status }).eq('id', +id)); if (!ok()) return;
      if (u.error) { t.disabled = false; t.textContent = 'Not saved'; return; }
      reload();
    });
  });

  // ---------- addendum library ----------
  make('addenda', 'Keep wording you or your attorney wrote. The portal does not write legal text.', async (box, ok, reload) => {
    const r = await safe(db().from('l4_addenda').select('*').order('state').order('title').limit(1000));
    if (!ok()) return;
    if (r.error) { box.innerHTML = loadErr(); return; }
    const rows = r.data || [];
    box.innerHTML = '<p class="p-hint">' + esc('Not legal advice. Have a real estate attorney in that state review each addendum before you use it.') + '</p>' +
      card('Library', '', rows.length ? rows.map(x => '<div class="p-row"><span><b>' + ltr(x.state) + ' <span dir="auto">' + esc(x.title) + '</span></b> ' + pill(x.reviewed_on ? 'Reviewed' : 'Needs attorney review', x.reviewed_on ? 'ok' : 'no') + '<br><small dir="auto">' + esc([x.reviewed_on ? x.reviewed_by + ' ' + day(x.reviewed_on) : '', x.note].filter(Boolean).join(' · ')) + '</small></span><span class="px-tools">' + btn('data-c12copy="' + x.id + '"', 'Copy', true) + rowBtns(x.id) + '</span></div>').join('') : empty('No addenda yet.')) +
      '<section class="p-card"><h3>' + esc('Add or change an addendum') + '</h3><form class="px-form" data-form novalidate>' + f('State, two letters', input('state', 'text', ' maxlength="2" dir="ltr"')) + f('Title', input('title', 'text', ' maxlength="120"')) + f('Wording', area('body', 8, 8000), 'px-wide') + f('Notes for the attorney', area('note', 3, 1500), 'px-wide') + f('Reviewed by', input('reviewed_by', 'text', ' maxlength="120"')) + f('Reviewed on', input('reviewed_on', 'date')) + actions + '</form></section><p class="p-hint" role="status" data-c12say></p>';
    on(box, 'click', '[data-c12copy]', async (e, t) => {
      const x = rows.find(y => String(y.id) === t.dataset.c12copy), say = box.querySelector('[data-c12say]');
      try { await navigator.clipboard.writeText(x.title + '\n\n' + x.body); say.textContent = x.reviewed_on ? 'Copied.' : 'Copied. It has not been reviewed by an attorney.'; } catch (z) { say.textContent = 'Could not copy.'; }
    });
    editing(box, ok, reload, { table:'l4_addenda', rows,
      fill:(el, row) => ['state', 'title', 'body', 'note', 'reviewed_by', 'reviewed_on'].forEach(k => { el[k].value = row[k] == null ? '' : row[k]; }),
      read:(el, say, old) => {
        const state = el.state.value.trim().toUpperCase(), title = el.title.value.trim();
        if (!/^[A-Z]{2}$/.test(state) || !title) { say('Add the state and a title.'); return null; }
        const row = { state, title, body:el.body.value, note:el.note.value.trim(), reviewed_by:el.reviewed_by.value.trim(), reviewed_on:orNull(el.reviewed_on.value), updated_at:new Date().toISOString() };
        // Changed wording is no longer the wording that was reviewed
        if (old && old.reviewed_on && old.body !== row.body && row.reviewed_on === old.reviewed_on) { row.reviewed_on = null; row.reviewed_by = ''; }
        return row;
      } });
  });

  // ---------- large buyers ----------
  // Names and official sites only. Markets and what they buy are for Amr to confirm and type in
  const STARTERS = [['Invitation Homes', 'https://www.invitationhomes.com'], ['AMH', 'https://www.amh.com'], ['Progress Residential', 'https://rentprogress.com'], ['Tricon Residential', 'https://triconresidential.com'], ['Opendoor', 'https://www.opendoor.com'], ['Offerpad', 'https://www.offerpad.com']];
  make('bigbuyers', 'Check each company’s own site for where and what they buy before you send anything.', async (box, ok, reload) => {
    const r = await safe(db().from('l4_big_buyers').select('*').order('name').limit(500));
    if (!ok()) return;
    if (r.error) { box.innerHTML = loadErr(); return; }
    const rows = r.data || [], left = STARTERS.filter(s => !rows.some(x => x.name.toLowerCase() === s[0].toLowerCase()));
    box.innerHTML = '<p class="p-hint">' + esc('Federal limits passed in 2026 affect large investors buying single-family homes. Ask whether they still buy before you send a deal.') + '</p>' +
      (left.length ? '<section class="p-card"><h3>' + esc('Well known names') + '</h3><div class="px-tools">' + left.map(s => '<button type="button" class="p-btn is-ghost" data-c12add="' + STARTERS.indexOf(s) + '" data-no-ar>+ ' + esc(s[0]) + '</button>').join('') + '</div></section>' : '') +
      card('Your list', '', rows.length ? rows.map(x => '<div class="p-row"><span><b dir="auto">' + esc(x.name) + '</b><br><small dir="auto">' + esc([x.markets, x.buy_box, x.contact, x.checked_on ? day(x.checked_on) : ''].filter(Boolean).join(' · ')) + '</small></span><span class="px-tools">' + (x.website ? '<a class="p-btn is-ghost" target="_blank" rel="noopener noreferrer" href="' + esc(x.website) + '">' + esc('Open') + '</a>' : '') + rowBtns(x.id) + '</span></div>').join('') : empty('Nothing saved yet.')) +
      '<section class="p-card"><h3>' + esc('Add or change a company') + '</h3><form class="px-form" data-form novalidate>' + f('Company name', input('name', 'text', ' maxlength="120"')) + f('Website (https)', input('website', 'url', ' maxlength="300" dir="ltr"')) + f('Markets', input('markets', 'text', ' maxlength="500"'), 'px-wide') + f('What they buy', area('buy_box', 3, 800), 'px-wide') + f('Contact', input('contact', 'text', ' maxlength="200"')) + f('Last checked', input('checked_on', 'date')) + actions + '</form></section>';
    on(box, 'click', '[data-c12add]', async (e, t) => {
      const s = STARTERS[+t.dataset.c12add]; t.disabled = true;
      const a = await safe(db().from('l4_big_buyers').insert({ name:s[0], website:s[1] })); if (!ok()) return;
      if (a.error) { t.disabled = false; return; }
      reload();
    });
    editing(box, ok, reload, { table:'l4_big_buyers', rows,
      fill:(el, row) => ['name', 'website', 'markets', 'buy_box', 'contact', 'checked_on'].forEach(k => { el[k].value = row[k] == null ? '' : row[k]; }),
      read:(el, say) => {
        const name = el.name.value.trim(), website = el.website.value.trim();
        if (!name) { say('Add the company name.'); return null; }
        if (website && !/^https:\/\//i.test(website)) { say('The website must start with https.'); return null; }
        return { name, website:website.replace(/^https/i, 'https'), markets:el.markets.value.trim(), buy_box:el.buy_box.value.trim(), contact:el.contact.value.trim(), checked_on:orNull(el.checked_on.value), updated_at:new Date().toISOString() };
      } });
  });
})();
