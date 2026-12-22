// Lane 9 batch 2: Property management (#rentals, Amr only).
// Tabs: #rentals/units, roll, maintenance, reports, leases, inspections.
// Database: co_items areas pm_unit, pm_rent, pm_maint, pm_insp (owner only). Lease reminders are ordinary portal_tasks
// for Amr. Inspection photos go to the private "files" bucket under rental-inspections/. Nothing is sent or charged.
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, usd, plural, card, empty, loading, failed, pill, f, opt, say, errText } = PX;
  const { day, monthName, thisMonth, addDays, lineBreaks, items, saveItem, removeItem, acts, crud, tile, tabsHtml } = L;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const today = () => isoDay(new Date());
  const between = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
  const nextMonth = m => { const d = new Date(m + '-15T12:00'); d.setMonth(d.getMonth() + 1); return isoDay(d).slice(0, 7); };
  const money = n => (n < 0 ? '-' : '') + usd(Math.abs(n));
  const failedAny = (el, ...rs) => { const bad = rs.find(r => r && r.error); if (bad) el.innerHTML = failed(bad.error); return !!bad; };

  // A page with tabs: each draw gets a fresh box, so a slow earlier draw can't write over a newer one.
  async function tabbed(el, ok, base, tabs, title, sub, kick){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1], tab = tabs.find(t => t[0] === part) || tabs[0];
    const body = PX.page(el, kick, title, sub);
    body.innerHTML = tabsHtml(base, tabs, tab[0]) + '<div id="l9Body">' + loading + '</div>';
    const again = async () => {
      const old = $('l9Body'); if (!old || !ok()) return;
      const box = document.createElement('div'); box.id = 'l9Body'; box.innerHTML = old.innerHTML; old.replaceWith(box);
      await tab[2](box, again);
    };
    await again();
  }
  // Photos: made smaller in the browser, stored in the private files bucket, shown with short-lived links
  async function shrink(file){
    const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('photo')), 'image/jpeg', 0.8));
  }
  async function upload(folder, file){
    let blob; try { blob = await shrink(file); } catch(e) { return { error:{ message:'That file is not a photo this browser can read.' } }; }
    const path = folder + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.jpg';
    const x = await safe(db().storage.from('files').upload(path, blob, { contentType:'image/jpeg', upsert:false }));
    return x.error ? x : { path };
  }
  async function showPhotos(el){
    for (const img of el.querySelectorAll('img[data-path]')) {
      const r = await safe(db().storage.from('files').createSignedUrl(img.dataset.path, 3600));
      if (r.data && r.data.signedUrl) img.src = r.data.signedUrl;
    }
  }
  L.tabbed = tabbed; L.upload = upload; L.showPhotos = showPhotos;

  // ---------- rent maths ----------
  const trackFrom = u => u.data.track_from || String(u.created_at || today()).slice(0, 7);
  function dueDate(u, m){
    const [y, mo] = m.split('-').map(Number), last = new Date(y, mo, 0).getDate();
    return m + '-' + String(Math.min(Math.max(1, +u.data.due_day || 1), last)).padStart(2, '0');
  }
  // The months this unit should have paid for, oldest first, up to this month (at most 36)
  function months(u){
    const d = u.data; if (d.status === 'vacant' || !+d.rent) return [];
    let m = trackFrom(u); const start = String(d.lease_start || '').slice(0, 7); if (start > m) m = start;
    const end = thisMonth(), stop = String(d.lease_end || '').slice(0, 7), out = [];
    while (m <= end && out.length < 36) { if (!stop || m <= stop) out.push(m); m = nextMonth(m); }
    return out;
  }
  const rentRow = (rows, u, m) => rows.find(x => String(x.data.unit) === String(u.id) && x.data.month === m);
  function standing(u, rows, m){
    const r = rentRow(rows, u, m), due = +(r && r.data.due != null ? r.data.due : u.data.rent) || 0, paid = +(r && r.data.paid) || 0, left = Math.round((due - paid) * 100) / 100;
    const late = left > 0 && today() > addDays(dueDate(u, m), +u.data.grace || 0);
    return { r, due, paid, left, late, label:left <= 0 ? ['Paid', 'ok'] : late ? ['Late', 'no'] : paid ? ['Part paid', ''] : ['Due', 'plain'] };
  }
  const unitName = u => u.data.name || 'Unit';

  // ---------- units ----------
  const UNIT = [{ k:'name', label:'Unit (address or nickname)', req:true, max:160 }, { k:'owner', label:'Property owner', max:80 },
    { k:'status', label:'Status', type:'select', options:[['occupied', 'Occupied'], ['vacant', 'Vacant']] }, { k:'tenant', label:'Tenant name', max:80 },
    { k:'phone', label:'Tenant phone', type:'tel', max:40 }, { k:'email', label:'Tenant email', type:'email' },
    { k:'rent', label:'Monthly rent (USD)', type:'number' }, { k:'deposit', label:'Deposit held (USD)', type:'number' },
    { k:'due_day', label:'Rent due on day of month', type:'number', def:1 }, { k:'grace', label:'Grace days', type:'number', def:5 },
    { k:'fee', label:'Management fee (% of rent collected)', type:'number' }, { k:'lease_start', label:'Lease start', type:'date' },
    { k:'lease_end', label:'Lease end', type:'date' }, { k:'track_from', label:'Track rent from month', type:'month' }, { k:'note', label:'Notes', type:'area', wide:true, max:1000 }];
  async function units(el, again){
    const r = await items('pm_unit'); if (failedAny(el, r)) return;
    crud(el, {
      area:'pm_unit', addTitle:'Add a unit', addLabel:'Add unit', fields:UNIT, extra:d => { if (!d.track_from) d.track_from = thisMonth(); },
      list:rows => card('Rental units', plural(rows.length, 'unit'), rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row"><div class="l9-main"><b>' + esc(d.name) + '</b> ' + pill(d.status === 'vacant' ? 'Vacant' : 'Occupied', d.status === 'vacant' ? 'no' : 'ok') +
        '<div class="l9-facts">' + (d.tenant ? '<span>' + esc(d.tenant) + '</span>' : '') + (d.phone ? '<a href="tel:' + esc(String(d.phone).replace(/[^+\d]/g, '')) + '">' + esc(d.phone) + '</a>' : '') + (d.rent ? '<span>' + money(d.rent) + '</span>' : '') +
        (d.lease_start || d.lease_end ? '<span>' + esc(day(d.lease_start) + ' to ' + day(d.lease_end)) + '</span>' : '') + (d.owner ? '<span>' + esc('Owner: ' + d.owner) + '</span>' : '') + '</div>' + (d.note ? '<small>' + lineBreaks(d.note) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No units yet.'))
    }, r.data || [], again);
  }

  // ---------- rent roll and late rent ----------
  let rollMonth = null;
  async function roll(el, again){
    rollMonth = rollMonth || thisMonth();
    const r = await items(['pm_unit', 'pm_rent']); if (failedAny(el, r)) return;
    const us = (r.data || []).filter(x => x.area === 'pm_unit'), rs = (r.data || []).filter(x => x.area === 'pm_rent');
    const inMonth = us.filter(u => months(u).includes(rollMonth) || rentRow(rs, u, rollMonth));
    const st = inMonth.map(u => [u, standing(u, rs, rollMonth)]);
    const due = st.reduce((t, x) => t + x[1].due, 0), paid = st.reduce((t, x) => t + x[1].paid, 0);
    const owing = [];
    us.forEach(u => months(u).forEach(m => { const s = standing(u, rs, m); if (s.late) owing.push([u, m, s]); }));
    const payBtn = (u, m, s) => s.left > 0 ? '<button type="button" class="p-btn is-ghost" data-pay="' + u.id + '" data-m="' + m + '">Record payment</button>' : '';
    el.innerHTML = card('Rent roll', monthName(rollMonth), '<div class="px-form">' + f('Month', '<input type="month" id="l9Month" value="' + rollMonth + '">') + '</div><div class="p-tiles">' + tile(money(due), 'due') + tile(money(paid), 'collected') + tile(money(Math.max(0, due - paid)), 'outstanding') + '</div>' +
        (st.length ? st.map(([u, s]) => '<div class="l9-row"><div class="l9-main"><b>' + esc(unitName(u)) + '</b> ' + pill(s.label[0], s.label[1]) + '<div class="l9-facts">' + (u.data.tenant ? '<span>' + esc(u.data.tenant) + '</span>' : '') + '<span>' + esc('Due ' + money(s.due)) + '</span><span>' + esc('Paid ' + money(s.paid)) + '</span>' + (s.r && s.r.data.paid_on ? '<span>' + esc(day(s.r.data.paid_on)) + '</span>' : '') + '</div></div><span class="l9-acts">' + payBtn(u, rollMonth, s) + (s.r ? '<button type="button" class="p-btn is-ghost" data-clear="' + s.r.id + '">Clear</button>' : '') + '</span></div>').join('') : empty('No rent is due for this month. Add units with a monthly rent first.'))) +
      '<div id="l9Pay"></div>' +
      card('Late rent', owing.length ? money(owing.reduce((t, x) => t + x[2].left, 0)) : '', owing.length ? owing.map(([u, m, s]) => '<div class="l9-row"><div class="l9-main"><b>' + esc(unitName(u)) + '</b> ' + esc(u.data.tenant || '') + '<small>' + esc(monthName(m)) + ' · ' + esc(plural(between(dueDate(u, m), today()), 'day') + ' past due') + '</small></div><b>' + money(s.left) + '</b>' + payBtn(u, m, s) + '</div>').join('') : empty('Nobody is late.'));
    $('l9Month').onchange = e => { if (e.target.value) { rollMonth = e.target.value; again(); } };
    el.onclick = e => {
      const c = e.target.closest('[data-clear]'); if (c) return removeItem(c, +c.dataset.clear, again);
      const b = e.target.closest('[data-pay]'); if (!b) return;
      const u = us.find(x => String(x.id) === b.dataset.pay), m = b.dataset.m, s = standing(u, rs, m);
      $('l9Pay').innerHTML = card('Record payment', unitName(u) + ' · ' + monthName(m), '<form class="px-form" id="l9PayF" novalidate>' + f('Amount received (USD)', '<input type="number" id="l9PayA" step="any" min="0" value="' + s.left + '">') +
        f('Date received', '<input type="date" id="l9PayD" value="' + today() + '">') + f('Note', '<input type="text" id="l9PayN" maxlength="200">') + '<button class="p-btn" type="submit">Save payment</button><p class="p-empty" id="l9Msg" role="status"></p></form>');
      $('l9Pay').scrollIntoView({ block:'nearest' });
      $('l9PayF').addEventListener('submit', async ev => {
        ev.preventDefault(); const amt = +$('l9PayA').value; if (!(amt > 0)) return say('l9Msg', 'Type the amount received.');
        say('l9Msg', 'Saving…');
        const data = { unit:u.id, month:m, due:s.due, paid:Math.round((s.paid + amt) * 100) / 100, paid_on:$('l9PayD').value || today(), note:$('l9PayN').value.trim() };
        const x = await saveItem('pm_rent', data, s.r && s.r.id);
        if (x.error) return say('l9Msg', errText(x, 'Couldn’t save. Try again.'));
        again();
      });
    };
  }

  // ---------- maintenance ----------
  const MS = [['new', 'New'], ['scheduled', 'Scheduled'], ['waiting', 'Waiting'], ['done', 'Done']];
  const msName = k => (MS.find(x => x[0] === k) || MS[0])[1];
  async function maintenance(el, again){
    const [r, bc] = await Promise.all([items(['pm_unit', 'pm_maint', 'vendor']), safe(db().from('biz_contacts').select('company,name,phone,kind').eq('kind', 'contractor').limit(300))]);
    if (failedAny(el, r)) return;
    const us = (r.data || []).filter(x => x.area === 'pm_unit'), rows = (r.data || []).filter(x => x.area === 'pm_maint');
    const vendors = [...new Set((r.data || []).filter(x => x.area === 'vendor').map(x => x.data.name).concat((bc.data || []).map(c => c.company || c.name)).concat(rows.map(x => x.data.vendor)).filter(Boolean))];
    if (!us.length) { el.innerHTML = card('Maintenance requests', '', empty('Add a unit first.') + '<a class="p-btn" href="#rentals/units">Add a unit</a>'); return; }
    const un = id => unitName(us.find(u => String(u.id) === String(id)) || { data:{} });
    crud(el, {
      area:'pm_maint', addTitle:'New request', addLabel:'Add request',
      fields:[{ k:'title', label:'What is wrong', req:true, max:160 }, { k:'unit', label:'Unit', type:'select', options:us.map(u => [u.id, unitName(u)]) },
        { k:'priority', label:'Priority', type:'select', options:[['normal', 'Normal'], ['urgent', 'Urgent'], ['low', 'Low']] }, { k:'status', label:'Status', type:'select', options:MS },
        { k:'vendor', label:'Vendor', list:'l9Vend', max:120 }, { k:'visit', label:'Visit date', type:'date' }, { k:'cost', label:'Cost (USD)', type:'number' },
        { k:'opened', label:'Reported on', type:'date', def:today() }, { k:'details', label:'Details', type:'area', wide:true, max:2000 }],
      extra:d => { if (d.status === 'done') d.done_on = d.done_on || today(); else delete d.done_on; },
      sort:(a, b) => (a.data.status === 'done') - (b.data.status === 'done') || (b.data.priority === 'urgent') - (a.data.priority === 'urgent') || String(b.data.opened).localeCompare(String(a.data.opened)),
      after:'<datalist id="l9Vend">' + vendors.map(v => '<option value="' + esc(v) + '"></option>').join('') + '</datalist>',
      list:list => card('Maintenance requests', plural(list.filter(x => x.data.status !== 'done').length, 'open request'), list.length ? list.map(x => { const d = x.data; return '<div class="l9-row"><div class="l9-main"><b>' + esc(d.title) + '</b> ' + pill(msName(d.status), d.status === 'done' ? 'ok' : 'plain') + (d.priority === 'urgent' && d.status !== 'done' ? ' ' + pill('Urgent', 'no') : '') +
        '<div class="l9-facts"><span>' + esc(un(d.unit)) + '</span>' + (d.vendor ? '<span>' + esc(d.vendor) + '</span>' : '') + (d.visit ? '<span>' + esc('Visit ' + day(d.visit)) + '</span>' : '') + (d.cost != null ? '<span>' + money(d.cost) + '</span>' : '') + '<span>' + esc(day(d.opened)) + '</span></div>' + (d.details ? '<small>' + lineBreaks(d.details) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No requests yet.'))
    }, rows, again);
  }

  // ---------- owner monthly report ----------
  let repMonth = null, repOwner = null;
  async function reports(el, again){
    repMonth = repMonth || thisMonth();
    const r = await items(['pm_unit', 'pm_rent', 'pm_maint', 'profile']); if (failedAny(el, r)) return;
    const all = r.data || [], us = all.filter(x => x.area === 'pm_unit'), rs = all.filter(x => x.area === 'pm_rent');
    const owners = [...new Set(us.map(u => u.data.owner || ''))].sort();
    if (!us.length) { el.innerHTML = card('Owner monthly report', '', empty('Add a unit first.') + '<a class="p-btn" href="#rentals/units">Add a unit</a>'); return; }
    if (!owners.includes(repOwner)) repOwner = owners[0];
    const company = (((all.find(x => x.area === 'profile') || {}).data) || {}).name || '';
    let due = 0, got = 0, fee = 0, cost = 0; const lines = [];
    us.filter(u => (u.data.owner || '') === repOwner).forEach(u => {
      const counts = months(u).includes(repMonth) || rentRow(rs, u, repMonth), s = counts ? standing(u, rs, repMonth) : { due:0, paid:0 };
      const work = all.filter(x => x.area === 'pm_maint' && String(x.data.unit) === String(u.id) && String(x.data.done_on || x.data.opened || '').slice(0, 7) === repMonth);
      due += s.due; got += s.paid; fee += s.paid * (+u.data.fee || 0) / 100;
      lines.push('', unitName(u) + (u.data.status === 'vacant' ? ' (vacant)' : ''), 'Rent due ' + money(s.due) + ', collected ' + money(s.paid));
      work.forEach(w => { if (w.data.status === 'done') cost += +w.data.cost || 0; lines.push('Maintenance: ' + w.data.title + ' (' + msName(w.data.status).toLowerCase() + (w.data.cost != null ? ', ' + money(w.data.cost) : '') + ')'); });
    });
    const text = ['Monthly report for ' + (repOwner || 'the owner'), monthName(repMonth) + (company ? ', prepared by ' + company : ''), ...lines, '',
      'Rent due: ' + money(due), 'Rent collected: ' + money(got), 'Management fee: ' + money(fee), 'Maintenance paid: ' + money(cost), 'Net to owner: ' + money(got - fee - cost)].join('\n');
    el.innerHTML = card('Owner monthly report', '', '<div class="px-form">' + f('Owner', '<select id="l9Own">' + owners.map(o => opt(o, o || 'No owner named', o === repOwner)).join('') + '</select>') + f('Month', '<input type="month" id="l9Month" value="' + repMonth + '">') + '</div>' +
      '<div class="p-tiles">' + tile(money(got), 'collected') + tile(money(fee), 'fee') + tile(money(cost), 'maintenance') + tile(money(got - fee - cost), 'net to owner') + '</div>' +
      f('Report text (edit before you share it)', '<textarea id="l9Rep" rows="16" dir="ltr"></textarea>') +
      '<div class="l9-acts"><button type="button" class="p-btn" id="l9Copy">Copy report</button><button type="button" class="p-btn is-ghost" id="l9Mail">Open in my email app</button></div><p class="p-empty" id="l9Msg" role="status"></p>');
    $('l9Rep').value = text;
    $('l9Own').onchange = e => { repOwner = e.target.value; again(); };
    $('l9Month').onchange = e => { if (e.target.value) { repMonth = e.target.value; again(); } };
    $('l9Copy').onclick = async () => { try { await navigator.clipboard.writeText($('l9Rep').value); say('l9Msg', 'Copied.'); } catch(e) { say('l9Msg', 'Couldn’t copy. Select the text and copy it.'); } };
    $('l9Mail').onclick = () => { location.href = 'mailto:?subject=' + encodeURIComponent('Monthly report, ' + monthName(repMonth)) + '&body=' + encodeURIComponent($('l9Rep').value); };
  }

  // ---------- lease renewal reminders ----------
  const LEAD = [90, 60, 30];
  async function leases(el, again){
    const r = await items('pm_unit'); if (failedAny(el, r)) return;
    const list = (r.data || []).filter(u => u.data.lease_end).sort((a, b) => a.data.lease_end.localeCompare(b.data.lease_end));
    el.innerHTML = card('Lease renewal reminders', plural(list.length, 'lease'), list.length ? list.map(u => {
      const d = u.data, left = between(today(), d.lease_end), set = d.remind_for === d.lease_end;
      return '<div class="l9-row"><div class="l9-main"><b>' + esc(unitName(u)) + '</b> ' + pill(left < 0 ? 'Ended' : left + ' days left', left <= 30 ? 'no' : left <= 90 ? '' : 'plain') +
        '<div class="l9-facts"><span>' + esc(d.tenant || '') + '</span><span>' + esc('Ends ' + day(d.lease_end)) + '</span>' + (set ? '<span>' + esc('Reminder on ' + day(d.remind_on)) + '</span>' : '') + '</div></div>' +
        (set ? pill('Reminder set', 'ok') : left < 0 ? '' : '<span class="l9-acts"><select data-lead="' + u.id + '" aria-label="How long before the end">' + LEAD.map(n => opt(n, n + ' days before', n === 60)).join('') + '</select><button type="button" class="p-btn" data-remind="' + u.id + '">Remind me</button></span>') + '</div>';
    }).join('') : empty('No lease end dates yet. Add one on a unit.')) + '<p class="p-hint">A reminder is a task for you on the Tasks page, so it shows with your other due work.</p><p class="p-empty" id="l9Msg" role="status"></p>';
    el.onclick = async e => {
      const b = e.target.closest('[data-remind]'); if (!b) return;
      const u = list.find(x => String(x.id) === b.dataset.remind); b.disabled = true;
      const n = +el.querySelector('[data-lead="' + u.id + '"]').value, want = addDays(u.data.lease_end, -n), on = want < today() ? today() : want;
      const x = await safe(db().from('portal_tasks').insert({ title:('Lease renewal: ' + unitName(u) + (u.data.tenant ? ' (' + u.data.tenant + ')' : '') + ', ends ' + day(u.data.lease_end)).slice(0, 300), assigned_to:uid(), created_by:uid(), due_on:on, link:'#rentals/leases' }));
      if (x.error) { b.disabled = false; return say('l9Msg', errText(x, 'Couldn’t save. Try again.')); }
      await saveItem('pm_unit', Object.assign({}, u.data, { remind_for:u.data.lease_end, remind_on:on }), u.id); again();
    };
  }

  // ---------- move-in and move-out inspections ----------
  const AREAS = ['Entry and doors', 'Living room', 'Kitchen', 'Appliances', 'Bedrooms', 'Bathrooms', 'Floors', 'Walls and ceilings', 'Windows and screens', 'Heating and cooling', 'Plumbing', 'Electrical and lights', 'Smoke detectors', 'Outside and yard', 'Keys and remotes'];
  const COND = [['', 'Not checked'], ['good', 'Good'], ['fair', 'Fair'], ['bad', 'Damaged'], ['na', 'Not there']];
  const condName = k => (COND.find(x => x[0] === (k || '')) || COND[0])[1];
  let openInsp = null;
  async function inspections(el, again){
    const r = await items(['pm_unit', 'pm_insp']); if (failedAny(el, r)) return;
    const us = (r.data || []).filter(x => x.area === 'pm_unit'), list = (r.data || []).filter(x => x.area === 'pm_insp').sort((a, b) => String(b.data.date).localeCompare(String(a.data.date)));
    const un = id => unitName(us.find(u => String(u.id) === String(id)) || { data:{} });
    const kind = k => k === 'out' ? 'Move-out' : 'Move-in';
    const x = list.find(i => String(i.id) === String(openInsp));
    if (!x) {
      el.innerHTML = (us.length ? card('New inspection', '', '<div class="px-form">' + f('Unit', '<select id="l9IU">' + us.map(u => opt(u.id, unitName(u))).join('') + '</select>') + f('Kind', '<select id="l9IK">' + opt('in', 'Move-in') + opt('out', 'Move-out') + '</select>') + f('Date', '<input type="date" id="l9ID" value="' + today() + '">') + '<button type="button" class="p-btn" id="l9IGo">Start checklist</button></div><p class="p-empty" id="l9Msg" role="status"></p>') : card('Inspections', '', empty('Add a unit first.') + '<a class="p-btn" href="#rentals/units">Add a unit</a>')) +
        card('Inspections', plural(list.length, 'inspection'), list.length ? list.map(i => '<div class="l9-row"><div class="l9-main"><b>' + esc(un(i.data.unit)) + '</b> ' + pill(kind(i.data.kind), 'plain') + '<small>' + esc(day(i.data.date)) + ' · ' + esc(plural((i.data.photos || []).length, 'photo')) + '</small></div><span class="l9-acts"><button type="button" class="p-btn is-ghost" data-open="' + i.id + '">Open</button></span></div>').join('') : empty('No inspections yet.'));
      if ($('l9IGo')) $('l9IGo').onclick = async () => { $('l9IGo').disabled = true; const s = await saveItem('pm_insp', { unit:+$('l9IU').value, kind:$('l9IK').value, date:$('l9ID').value || today(), marks:{}, notes:{}, photos:[] }); if (s.error) { $('l9IGo').disabled = false; return say('l9Msg', errText(s, 'Couldn’t save. Try again.')); } openInsp = s.data.id; again(); };
      el.onclick = e => { const b = e.target.closest('[data-open]'); if (b) { openInsp = b.dataset.open; again(); } };
      return;
    }
    const d = x.data, photos = d.photos || [];
    const before = d.kind === 'out' ? list.find(i => i.data.kind === 'in' && String(i.data.unit) === String(d.unit) && String(i.data.date) <= String(d.date)) : null;
    el.innerHTML = '<button type="button" class="p-btn is-ghost" id="l9Back">Back to all inspections</button>' +
      card(un(d.unit), kind(d.kind) + ' · ' + day(d.date), AREAS.map((a, i) => '<div class="l9-row l9-doc"><b>' + esc(a) + (before ? '<small class="l9-was">' + esc('At move-in: ' + condName((before.data.marks || {})[i])) + '</small>' : '') + '</b><select data-mk="' + i + '" aria-label="Condition">' + COND.map(([v, t]) => opt(v, t, ((d.marks || {})[i] || '') === v)).join('') + '</select>' +
        '<input type="text" class="l9-note" data-nt="' + i + '" maxlength="300" placeholder="Note" value="' + esc((d.notes || {})[i] || '') + '" aria-label="Note"></div>').join('') + '<p class="p-empty" id="l9Msg" role="status"></p>') +
      card('Photos', plural(photos.length, 'photo'), '<div class="px-form">' + f('Area in the photo', '<select id="l9PA">' + AREAS.map(a => opt(a, a)).join('') + '</select>') + f('Add photos', '<input type="file" id="l9PF" accept="image/*" multiple>') + '</div><p class="p-empty" id="l9PMsg" role="status"></p>' +
        '<div class="l9-photos">' + photos.map((p, i) => '<figure><img data-path="' + esc(p.path) + '" alt="' + esc(p.area) + '"><figcaption>' + esc(p.area) + '</figcaption><button type="button" class="p-btn is-ghost" data-rmp="' + i + '">Remove</button></figure>').join('') + '</div>') +
      '<button type="button" class="p-btn is-ghost" id="l9Del">Delete this inspection</button>';
    showPhotos(el);
    const save = async data => { const s = await saveItem('pm_insp', data, x.id); if (s.error) { say('l9Msg', errText(s, 'Couldn’t save. Try again.')); return false; } x.data = data; return true; };
    // saves run one after another, so two quick changes can't overwrite each other
    let chain = Promise.resolve();
    el.onchange = e => {
      const c = e.target.closest('[data-mk], [data-nt]'); if (!c) return;
      chain = chain.then(() => { const data = Object.assign({}, x.data, { marks:Object.assign({}, x.data.marks), notes:Object.assign({}, x.data.notes) }); if (c.dataset.mk != null) data.marks[c.dataset.mk] = c.value; else data.notes[c.dataset.nt] = c.value.trim(); return save(data); });
    };
    $('l9PF').onchange = async e => {
      const files = [...e.target.files]; if (!files.length) return;
      const area = $('l9PA').value, added = [];
      for (let i = 0; i < files.length && (x.data.photos || []).length + added.length < 60; i++) {
        say('l9PMsg', 'Uploading…');
        const up = await L.upload('rental-inspections/' + x.id, files[i]);
        if (up.error) { say('l9PMsg', errText(up, 'Couldn’t upload. Try again.')); break; }
        added.push({ path:up.path, area });
      }
      if (added.length) { await chain; if (await save(Object.assign({}, x.data, { photos:(x.data.photos || []).concat(added) }))) again(); }
    };
    $('l9Back').onclick = () => { openInsp = null; again(); };
    $('l9Del').onclick = async () => {
      const b = $('l9Del'); if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Delete it and its photos?'; return; }
      b.disabled = true;
      const paths = (x.data.photos || []).map(p => p.path); if (paths.length) await safe(db().storage.from('files').remove(paths));
      await safe(db().from('co_items').delete().eq('id', x.id)); openInsp = null; again();
    };
    el.onclick = async e => {
      const b = e.target.closest('[data-rmp]'); if (!b) return;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; }
      b.disabled = true; await chain;
      const i = +b.dataset.rmp, gone = x.data.photos[i];
      if (await save(Object.assign({}, x.data, { photos:x.data.photos.filter((_, n) => n !== i) }))) { await safe(db().storage.from('files').remove([gone.path])); again(); }
    };
  }

  const TABS = [['units', 'Units', units], ['roll', 'Rent roll', roll], ['maintenance', 'Maintenance', maintenance], ['reports', 'Owner reports', reports], ['leases', 'Leases', leases], ['inspections', 'Inspections', inspections]];
  V.rentals = { title:'Property management', sec:'owner', async open(el, ok){
    await tabbed(el, ok, 'rentals', TABS, 'Property management', 'Rental units, rent, repairs, owner reports, lease dates and inspections.', 'Business');
  }};
})();
