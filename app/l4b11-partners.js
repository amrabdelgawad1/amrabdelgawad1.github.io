// Lane 4 batch 11 (Dec 23 2026): JV partners, title companies and what buyers do on deal pages. Owner only.
//   #dealpartners  the list of these pages
//   #jvtracker     JV agreements with splits and status, and a scorecard per partner
//   #titledesk     title company directory and a status log per deal
//   #dealpageplus  offers-due time and questions and answers on a deal page; views and saved deals per buyer
// Tables: l4_jv_deals, l4_title_companies, l4_title_log, l4_deal_extras, l4_buyer_favs (all owner only by RLS).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, isoDay, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const orNull = v => String(v == null ? '' : v).trim() === '' ? null : String(v).trim();
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const day = d => d ? fmtDay(String(d).slice(0, 10) + 'T12:00', { month:'short', day:'numeric', year:'numeric' }) : '-';
  const when = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) + ', ' + new Date(d).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' }) : '-';
  const loadErr = () => '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>';
  const input = (name, type, extra) => '<input type="' + (type || 'text') + '" name="' + name + '"' + (extra || '') + '>';
  const select = (name, list) => '<select name="' + name + '">' + list.map(([v, l]) => opt(v, l, false)).join('') + '</select>';
  const actions = '<div class="px-wide px-tools"><button type="submit" class="p-btn">' + esc('Save') + '</button><button type="reset" class="p-btn is-ghost">' + esc('Clear') + '</button></div><p class="p-hint px-wide" role="status" data-say></p>';
  const rowBtns = (kind, id) => btn('data-edit="' + kind + ':' + id + '"', 'Change', true) + btn('data-del="' + kind + ':' + id + '"', 'Remove', true);

  const PAGES = [
    ['jvtracker', 'JV agreements', 'Splits, status and a scorecard for each partner.'],
    ['titledesk', 'Title companies', 'A directory with ratings, and a status log for each deal.'],
    ['dealpageplus', 'Deal page extras', 'Offer deadlines, buyer questions, views and saved deals.']
  ];
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="Partners and deal pages">' + PAGES.map(([k, t]) => '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';
  V.dealpartners = { title:'Partners and deal pages', sec:'owner', open(el, ok){
    const body = page(el, 'Deals', 'Partners and deal pages', 'JV partners, title companies and what buyers do on your deal pages.');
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
  const deals = async () => window.L4Tools ? window.L4Tools.deals() : { rows:[] };
  const dealName = (rows, id) => !id ? '-' : (rows.find(x => String(x.id) === String(id)) || {}).label || 'Deal no longer in the CRM';
  const dealList = rows => [['', 'No deal']].concat(rows.map(x => [x.id, x.label]));
  // Fill a form from a saved row, save it (new or changed) and remove with a second tap
  function editing(box, ok, reload, kinds){
    on(box, 'click', '[data-edit]', (e, t) => {
      const [kind, id] = t.dataset.edit.split(':'), k = kinds[kind], row = k.rows.find(x => String(x.id) === id), form = box.querySelector('[data-form="' + kind + '"]');
      form.reset(); form.dataset.id = id; k.fill(form, row); form.scrollIntoView({ block:'start' });
    });
    on(box, 'click', '[data-del]', async (e, t) => {
      if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Tap again to remove'; return; }
      const [kind, id] = t.dataset.del.split(':');
      t.disabled = true;
      const r = await safe(db().from(kinds[kind].table).delete().eq('id', +id)); if (!ok()) return;
      if (r.error) { t.disabled = false; t.textContent = 'Not removed'; return; }
      reload();
    });
    box.querySelectorAll('[data-form]').forEach(form => {
      form.addEventListener('reset', () => { delete form.dataset.id; form.querySelector('[data-say]').textContent = ''; });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const k = kinds[form.dataset.form], say = t => { form.querySelector('[data-say]').textContent = t; }, row = k.read(form.elements, say);
        if (!row) return;
        const b = form.querySelector('[type=submit]'); b.disabled = true;
        const r = form.dataset.id ? await safe(db().from(k.table).update(row).eq('id', +form.dataset.id)) : await safe(db().from(k.table).insert(row));
        if (!ok()) return; b.disabled = false;
        if (r.error) return say('Could not save. Check the entries and try again.');
        reload();
      });
    });
  }

  // ---------- JV tracker and scorecard ----------
  const JV = [['talking', 'Talking'], ['agreed', 'Agreed'], ['signed', 'Signed'], ['closed', 'Closed'], ['paid', 'Paid out'], ['dead', 'Did not happen']];
  const named = (list, k) => (list.find(x => x[0] === k) || ['', k])[1];
  const stars = [['', 'Not rated']].concat([1, 2, 3, 4, 5].map(i => [i, i + ' / 5']));
  const mean = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-';
  make('jvtracker', 'One record for each deal you share with a partner. Nothing here writes to Cash.', async (box, ok, reload) => {
    const [r, p, d] = await Promise.all([safe(db().from('l4_jv_deals').select('*').order('created_at', { ascending:false }).limit(1000)), safe(db().from('w1_jv_partners').select('id,name').limit(500)), deals()]);
    if (!ok()) return;
    if (r.error || p.error) { box.innerHTML = loadErr(); return; }
    const rows = r.data || [], partners = p.data || [], share = x => x.fee != null && x.my_pct != null ? x.fee * x.my_pct / 100 : null;
    const by = new Map();
    rows.forEach(x => { const k = x.partner_name.trim().toLowerCase(); if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
    const score = [...by.values()].map(list => { const done = list.filter(x => x.status === 'closed' || x.status === 'paid'), dead = list.filter(x => x.status === 'dead');
      const rate = key => list.map(x => x[key]).filter(Boolean);
      return { name:list[0].partner_name, all:list.length, done:done.length, rate:done.length + dead.length ? Math.round(100 * done.length / (done.length + dead.length)) + '%' : '-',
        money:done.reduce((a, x) => a + (share(x) || 0), 0), q:mean(rate('quality')), s:mean(rate('speed')), t:mean(rate('talk')) }; }).sort((a, b) => b.done - a.done || b.all - a.all);
    box.innerHTML = card('Partner scorecard', '', score.length ? table(['Partner', 'Deals', 'Closed', 'Close rate', 'Your share', 'Quality', 'Speed', 'Communication'], score.map(x => tr(['<span dir="auto">' + esc(x.name) + '</span>', ltr(String(x.all)), ltr(String(x.done)), ltr(x.rate), ltr(usd(x.money)), ltr(x.q), ltr(x.s), ltr(x.t)]))) : empty('No JV records yet.')) +
      card('Agreements', '', rows.length ? rows.map(x => '<div class="p-row"><span><b dir="auto">' + esc(x.partner_name) + '</b> ' + pill(named(JV, x.status), x.status === 'paid' || x.status === 'closed' ? 'ok' : x.status === 'dead' ? 'no' : 'plain') + '<br><small dir="auto">' + esc([dealName(d.rows, x.deal_id), x.role, x.my_pct != null ? 'Your split ' + x.my_pct + '%' : '', share(x) != null ? usd(share(x)) : '', x.agreed_on ? day(x.agreed_on) : ''].filter(Boolean).join(' · ')) + '</small></span><span class="px-tools">' + rowBtns('jv', x.id) + '</span></div>').join('') : empty('No JV records yet.')) +
      '<section class="p-card"><h3>' + esc('Add or change a record') + '</h3><form class="px-form" data-form="jv" novalidate>' + f('Partner name', input('partner_name', 'text', ' maxlength="80" list="l4jvnames"')) + f('Deal', select('deal_id', dealList(d.rows))) + f('What the partner brings', input('role', 'text', ' maxlength="120"')) + f('Status', select('status', JV)) +
      f('Your split (%)', input('my_pct', 'number', ' min="0" max="100" step="0.01"')) + f('Full fee ($)', input('fee', 'number', ' min="0" step="0.01"')) + f('Agreed on', input('agreed_on', 'date')) + f('Closed on', input('closed_on', 'date')) +
      f('Quality', select('quality', stars)) + f('Speed', select('speed', stars)) + f('Communication', select('talk', stars)) + f('Notes', '<textarea name="note" rows="3" maxlength="1000"></textarea>', 'px-wide') + actions +
      '</form><datalist id="l4jvnames">' + partners.map(x => '<option value="' + esc(x.name) + '">').join('') + '</datalist></section>' + hint('The JV split used for Cash is still the one saved on the deal in the Deal CRM.');
    const FIELDS = ['partner_name', 'deal_id', 'role', 'status', 'my_pct', 'fee', 'agreed_on', 'closed_on', 'quality', 'speed', 'talk', 'note'];
    editing(box, ok, reload, { jv:{ table:'l4_jv_deals', rows,
      fill:(form, row) => FIELDS.forEach(k => { form.elements[k].value = row[k] == null ? '' : row[k]; }),
      read:(el, say) => {
        const name = el.partner_name.value.trim(); if (!name) { say('Add the partner name.'); return null; }
        const hit = partners.find(x => x.name.trim().toLowerCase() === name.toLowerCase());
        const row = { partner_name:name, partner_id:hit ? hit.id : null, deal_id:orNull(el.deal_id.value), role:el.role.value.trim(), status:el.status.value, note:el.note.value.trim(), updated_at:new Date().toISOString() };
        ['my_pct', 'fee', 'quality', 'speed', 'talk'].forEach(k => { row[k] = orNull(el[k].value) == null ? null : n(el[k].value); });
        ['agreed_on', 'closed_on'].forEach(k => { row[k] = orNull(el[k].value); });
        return row;
      } } });
  });

  // ---------- title companies and status log ----------
  const STATUS = [['opened', 'Title opened'], ['search', 'Title search'], ['issue', 'Problem found'], ['clear', 'Clear to close'], ['scheduled', 'Closing scheduled'], ['closed', 'Closed']];
  make('titledesk', 'Keep the companies that close your deals, and write each title update with a date and who acts next.', async (box, ok, reload) => {
    const [c, l, d] = await Promise.all([safe(db().from('l4_title_companies').select('*').order('name').limit(500)), safe(db().from('l4_title_log').select('*').order('on_date', { ascending:false }).order('created_at', { ascending:false }).limit(1000)), deals()]);
    if (!ok()) return;
    if (c.error || l.error) { box.innerHTML = loadErr(); return; }
    const cos = c.data || [], log = l.data || [], coName = id => (cos.find(x => x.id === id) || {}).name || '';
    const seen = new Set(), latest = log.filter(x => !seen.has(x.deal_id) && seen.add(x.deal_id)).filter(x => x.status !== 'closed');
    const late = x => x.due_on && x.due_on < isoDay(new Date());
    box.innerHTML = card('Where each open file stands', '', latest.length ? table(['Deal', 'Status', 'Next step', 'Who', 'Due'], latest.map(x => tr([esc(dealName(d.rows, x.deal_id)), pill(named(STATUS, x.status), x.status === 'issue' ? 'no' : x.status === 'clear' ? 'ok' : 'plain'), '<span dir="auto">' + esc(x.next_step || '-') + '</span>', '<span dir="auto">' + esc(x.owner_name || '-') + '</span>', x.due_on ? (late(x) ? pill(day(x.due_on), 'no') : ltr(day(x.due_on))) : '-']))) : empty('No open title files.')) +
      '<section class="p-card"><h3>' + esc('Add a title update') + '</h3>' + (d.rows.length ? '<form class="px-form" data-form="log" novalidate>' + f('Deal', select('deal_id', d.rows.map(x => [x.id, x.label]))) + f('Title company', select('company_id', [['', 'Not chosen yet']].concat(cos.map(x => [x.id, x.name])))) + f('Date', input('on_date', 'date', ' value="' + isoDay(new Date()) + '"')) + f('Status', select('status', STATUS)) +
        f('Who acts next', input('owner_name', 'text', ' maxlength="80"')) + f('Due', input('due_on', 'date')) + f('Next step', input('next_step', 'text', ' maxlength="300"'), 'px-wide') + f('Notes', '<textarea name="note" rows="2" maxlength="1000"></textarea>', 'px-wide') + actions + '</form>' : empty('No deals yet.')) + '</section>' +
      card('Update history', '', log.length ? log.slice(0, 100).map(x => '<div class="p-row"><span><b>' + esc(dealName(d.rows, x.deal_id)) + '</b> ' + pill(named(STATUS, x.status), 'plain') + '<br><small dir="auto">' + esc([day(x.on_date), coName(x.company_id), x.next_step, x.owner_name, x.note].filter(Boolean).join(' · ')) + '</small></span><span class="px-tools">' + rowBtns('log', x.id) + '</span></div>').join('') : empty('No updates yet.')) +
      card('Title company directory', '', cos.length ? cos.map(x => '<div class="p-row"><span><b dir="auto">' + esc(x.name) + '</b> ' + (x.rating ? pill(x.rating + ' / 5', x.rating >= 4 ? 'ok' : 'plain') : '') + '<br><small dir="auto">' + esc([(x.states || []).join(', '), x.counties, x.contact, x.phone, x.email, x.assignments === true ? 'Closes assignments' : x.assignments === false ? 'Does not close assignments' : '', x.note].filter(Boolean).join(' · ')) + '</small></span><span class="px-tools">' + (x.website ? '<a class="p-btn is-ghost" target="_blank" rel="noopener noreferrer" href="' + esc(x.website) + '">' + esc('Open') + '</a>' : '') + rowBtns('co', x.id) + '</span></div>').join('') : empty('No title companies yet.')) +
      '<section class="p-card"><h3>' + esc('Add or change a company') + '</h3><form class="px-form" data-form="co" novalidate>' + f('Company name', input('name', 'text', ' maxlength="120"')) + f('States, two letters each', input('states', 'text', ' maxlength="200" dir="ltr"')) + f('Counties', input('counties', 'text', ' maxlength="300"')) + f('Contact person', input('contact', 'text', ' maxlength="120"')) +
      f('Phone', input('phone', 'tel', ' maxlength="40" dir="ltr"')) + f('Email', input('email', 'email', ' maxlength="120" dir="ltr"')) + f('Website (https)', input('website', 'url', ' maxlength="300" dir="ltr"')) + f('Closes assignments', select('assignments', [['', 'Not asked yet'], ['yes', 'Yes'], ['no', 'No']])) + f('Your rating', select('rating', stars)) + f('Notes', '<textarea name="note" rows="3" maxlength="1500"></textarea>', 'px-wide') + actions + '</form></section>';
    editing(box, ok, reload, {
      log:{ table:'l4_title_log', rows:log,
        fill:(form, row) => ['deal_id', 'company_id', 'on_date', 'status', 'owner_name', 'due_on', 'next_step', 'note'].forEach(k => { form.elements[k].value = row[k] == null ? '' : row[k]; }),
        read:(el, say) => {
          if (!el.on_date.value) { say('Pick the date.'); return null; }
          return { deal_id:el.deal_id.value, company_id:el.company_id.value ? +el.company_id.value : null, on_date:el.on_date.value, status:el.status.value, owner_name:el.owner_name.value.trim(), due_on:orNull(el.due_on.value), next_step:el.next_step.value.trim(), note:el.note.value.trim() };
        } },
      co:{ table:'l4_title_companies', rows:cos,
        fill:(form, row) => { ['name', 'counties', 'contact', 'phone', 'email', 'website', 'rating', 'note'].forEach(k => { form.elements[k].value = row[k] == null ? '' : row[k]; }); form.elements.states.value = (row.states || []).join(', '); form.elements.assignments.value = row.assignments === true ? 'yes' : row.assignments === false ? 'no' : ''; },
        read:(el, say) => {
          const name = el.name.value.trim(), website = el.website.value.trim();
          if (!name) { say('Add the company name.'); return null; }
          if (website && !/^https:\/\//i.test(website)) { say('The website must start with https.'); return null; }
          return { name, website:website.replace(/^https/i, 'https'), states:el.states.value.toUpperCase().split(/[^A-Z]+/).filter(x => x.length === 2), counties:el.counties.value.trim(), contact:el.contact.value.trim(), phone:el.phone.value.trim(), email:el.email.value.trim(),
            assignments:el.assignments.value === 'yes' ? true : el.assignments.value === 'no' ? false : null, rating:el.rating.value ? +el.rating.value : null, note:el.note.value.trim(), updated_at:new Date().toISOString() };
        } } });
  });

  // ---------- deal page extras ----------
  const local = iso => { if (!iso) return ''; const d = new Date(iso), p = x => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const QA = 6;
  make('dealpageplus', 'Add an offer deadline and answers buyers often need. Both show on the public deal page.', async (box, ok, reload) => {
    const [p, x, s, fav, sign] = await Promise.all([
      safe(db().from('deal_pages').select('deal_id,slug,title,place').order('updated_at', { ascending:false }).limit(200)),
      safe(db().from('l4_deal_extras').select('deal_id,offers_due,qa').limit(500)),
      safe(db().from('deal_sends').select('buyer_id,deal_id,views,last_seen_at').gt('views', 0).order('last_seen_at', { ascending:false }).limit(500)),
      safe(db().from('l4_buyer_favs').select('signup_id,slug,created_at').order('created_at', { ascending:false }).limit(500)),
      safe(db().rpc('portal_buyer_signups'))]);
    if (!ok()) return;
    if (p.error || x.error || s.error || fav.error || sign.error) { box.innerHTML = loadErr(); return; }
    const pages = p.data || [], extras = x.data || [];
    const [b, key] = await Promise.all([safe(db().from('buyers').select('id,states,enc').limit(2000)), window.L4Tools && window.L4Tools.crmKey ? window.L4Tools.crmKey() : null]);
    const names = {};
    for (const r of (b.data || [])) { const o = key ? await window.L4Tools.dec(r.enc, key) : null; names[r.id] = (o && o.name) || ['Buyer', (r.states || []).join(', '), '#' + String(r.id).slice(-4)].filter(Boolean).join(' · '); }
    if (!ok()) return;
    const title = y => y ? y.title || y.place || 'Deal page' : 'Page taken down';
    box.innerHTML = '<section class="p-card"><h3>' + esc('Offer deadline and questions') + '</h3>' + (pages.length ? '<form class="px-form" data-c11extra novalidate>' + f('Deal page', select('deal', pages.map(y => [y.deal_id, title(y)])), 'px-wide') + f('Offers due, your time (empty for none)', input('due', 'datetime-local'), 'px-wide') +
        Array.from({ length:QA }, (_, i) => f('Question ' + (i + 1), input('q' + i, 'text', ' maxlength="160"'), 'px-wide') + f('Answer ' + (i + 1), '<textarea name="a' + i + '" rows="2" maxlength="600"></textarea>', 'px-wide')).join('') +
        '<div class="px-wide px-tools"><button type="submit" class="p-btn">' + esc('Save') + '</button><a class="p-btn is-ghost" data-c11open target="_blank" rel="noopener">' + esc('Open the deal page') + '</a></div><p class="p-hint px-wide" role="status" data-say></p></form>' + hint('Anyone with the deal page link can read these. Never write a seller name, lockbox code or your lowest price.') : empty('Make a deal page in the Deal CRM first.')) + '</section>' +
      card('Views by buyer', '', (s.data || []).length ? table(['Buyer', 'Deal page', 'Views', 'Last seen'], s.data.map(y => tr(['<span dir="auto">' + esc(names[y.buyer_id] || 'Buyer') + '</span>', '<span dir="auto">' + esc(title(pages.find(z => z.deal_id === y.deal_id))) + '</span>', ltr(String(y.views)), ltr(when(y.last_seen_at))]))) : empty('No views counted yet. Counting starts from the day this went live.')) +
      card('Deals buyers saved', '', (fav.data || []).length ? table(['Buyer', 'Deal page', 'Saved on'], fav.data.map(y => tr(['<span dir="auto">' + esc(((sign.data || []).find(z => z.id === y.signup_id) || {}).name || 'Buyer') + '</span>', '<span dir="auto">' + esc(title(pages.find(z => z.slug === y.slug))) + '</span>', ltr(when(y.created_at))]))) : empty('No saved deals yet.'));
    const form = box.querySelector('[data-c11extra]'); if (!form) return;
    const el = form.elements, say = t => { form.querySelector('[data-say]').textContent = t; };
    const fill = () => {
      const cur = extras.find(y => y.deal_id === el.deal.value) || { qa:[] }, pg = pages.find(y => y.deal_id === el.deal.value);
      el.due.value = local(cur.offers_due);
      for (let i = 0; i < QA; i++) { el['q' + i].value = (cur.qa[i] || {}).q || ''; el['a' + i].value = (cur.qa[i] || {}).a || ''; }
      form.querySelector('[data-c11open]').href = '/deal/#s=' + encodeURIComponent(pg.slug); say('');
    };
    fill();
    el.deal.addEventListener('change', fill);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const qa = [];
      for (let i = 0; i < QA; i++) { const q = el['q' + i].value.trim(), a = el['a' + i].value.trim(); if (!q && !a) continue; if (!q || !a) return say('Each question needs an answer.'); qa.push({ q, a }); }
      const row = { deal_id:el.deal.value, offers_due:el.due.value ? new Date(el.due.value).toISOString() : null, qa, updated_at:new Date().toISOString() };
      const r = await safe(db().from('l4_deal_extras').upsert(row, { onConflict:'deal_id' })); if (!ok()) return;
      if (r.error) return say('Could not save. Check the entries and try again.');
      const i = extras.findIndex(y => y.deal_id === row.deal_id); if (i < 0) extras.push(row); else extras[i] = row;
      say('Saved. The deal page shows it now.');
    });
  });
})();
