// Lane 9 batch 1: Transaction coordination (#tcdesk, Amr only).
// Tabs: #tcdesk/deals, tasks, documents, emails, calendar.
// Database: co_items areas tc_task, tc_doc (both tied to a deal) and tc_template (owner only).
// Deals are read from public.deals (stage and dates only; seller details stay encrypted in the Deal CRM).
// Nothing is emailed from here: an email opens in your own mail app, or you copy it.
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, plural, card, empty, loading, failed, pill, f, opt, table, tr, bar, widths, say, errText } = PX;
  const { day, monthName, addDays, dealName, items, saveItem, removeItem, acts, formHtml, readForm, tabsHtml } = L;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const today = () => isoDay(new Date());
  const between = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
  const crm = d => '/app/deals/#id=' + encodeURIComponent(d.id);

  // [days after signing, task]
  const TASKS = [[0, 'Send the signed contract to the title company'], [0, 'Tell the seller the next steps and who will contact them'], [1, 'Deposit the earnest money and save the receipt'],
    [2, 'Confirm the title company opened the file'], [3, 'Start marketing the deal to buyers'], [5, 'Book the walkthrough or inspection'], [7, 'Check the title search for liens, taxes and heirs'],
    [10, 'Get a signed assignment or buyer contract'], [12, 'Collect the buyer’s deposit and proof of funds'], [14, 'Update the seller'], [18, 'Ask title what is still missing to close'],
    [21, 'Confirm the closing date and time with everyone'], [25, 'Review the settlement statement'], [28, 'Confirm funds and documents after closing']];
  const DOCS = [['contract', 'Signed purchase contract'], ['emd', 'Earnest money receipt'], ['title', 'Title commitment'], ['id', 'Seller ID and ownership proof'], ['payoff', 'Mortgage payoff letter'], ['taxes', 'Tax and HOA statements'],
    ['assign', 'Assignment or buyer contract'], ['pof', 'Buyer proof of funds'], ['buyerdep', 'Buyer deposit receipt'], ['inspect', 'Inspection or walkthrough photos'], ['settlement', 'Settlement statement'], ['deed', 'Recorded deed']];
  const DOC_STATUS = [['needed', 'Needed'], ['asked', 'Requested'], ['got', 'Received'], ['signed', 'Signed and done'], ['na', 'Not needed']];
  const docDone = s => s === 'got' || s === 'signed' || s === 'na';

  const loadDeals = () => safe(db().from('deals').select('id,kind,county,state,acreage,stage,contract_on,inspection_ends,closing_on').in('stage', ['contract', 'closed']).limit(1000));
  const open_ = list => list.filter(d => d.stage === 'contract').sort((a, b) => String(a.closing_on || '9999').localeCompare(String(b.closing_on || '9999')));
  const noDeals = '<p class="p-empty">No deals under contract. When you move a deal to Under contract in the Deal CRM, it shows here.</p><a class="p-btn" href="/app/deals/">Open the Deal CRM</a>';
  const dayCount = d => d.contract_on ? 'Day ' + between(d.contract_on, today()) : 'No contract date';
  const dueOf = (d, t) => d && d.contract_on && t.data.day != null ? addDays(d.contract_on, +t.data.day) : null;
  const closeTxt = d => { if (!d.closing_on) return { t:'No closing date', k:'plain' }; const n = between(today(), d.closing_on);
    return n > 0 ? { t:'Closing in ' + plural(n, 'day'), k:n <= 7 ? '' : 'plain' } : n === 0 ? { t:'Closing today', k:'' } : { t:'Closing was ' + plural(-n, 'day') + ' ago', k:'no' }; };
  let pick = null;   // the deal chosen on the tasks, documents and emails tabs
  const picker = (list, label) => '<div class="px-form">' + f(label || 'Deal', '<select id="l9Deal">' + list.map(d => opt(d.id, dealName(d) + (d.closing_on ? ' (' + day(d.closing_on) + ')' : ''), d.id === pick)).join('') + '</select>') + '</div>';
  const chosen = list => { if (!list.some(d => d.id === pick)) pick = list.length ? list[0].id : null; return list.find(d => d.id === pick); };

  async function dashboard(el, again){
    const [dl, r] = await Promise.all([loadDeals(), items(['tc_task', 'tc_doc'])]);
    if (dl.error || r.error) { el.innerHTML = failed((dl.error || r.error)); return; }
    const list = open_(dl.data || []), all = r.data || [];
    const of = (d, area) => all.filter(x => x.deal_id === d.id && x.area === area);
    let late = 0; list.forEach(d => of(d, 'tc_task').forEach(t => { const due = dueOf(d, t); if (!t.data.done && due && due < today()) late++; }));
    el.innerHTML = '<div class="p-tiles">' + L.tile(list.length, 'under contract') + L.tile(list.filter(d => d.closing_on && between(today(), d.closing_on) >= 0 && between(today(), d.closing_on) <= 7).length, 'closing in 7 days') + L.tile(late, 'tasks late') + '</div>' +
      card('Deals under contract', '', list.length ? list.map(d => {
        const tk = of(d, 'tc_task'), done = tk.filter(t => t.data.done).length, docs = of(d, 'tc_doc').filter(x => docDone(x.data.status)).length, c = closeTxt(d);
        const next = tk.filter(t => !t.data.done).sort((a, b) => a.data.day - b.data.day)[0], due = next && dueOf(d, next);
        return '<div class="l9-row l9-block"><div class="l9-main"><b><a href="' + crm(d) + '">' + esc(dealName(d)) + '</a></b> ' + pill(c.t, c.k) +
          '<div class="l9-facts"><span>' + esc(dayCount(d)) + '</span><span>' + esc('Signed ' + day(d.contract_on)) + '</span><span>' + esc('Inspection ' + day(d.inspection_ends)) + '</span><span>' + esc('Closing ' + day(d.closing_on)) + '</span></div>' +
          '<div class="l9-goal"><span>Tasks</span>' + bar(done, tk.length || 1) + '<b>' + done + '/' + tk.length + '</b></div>' +
          '<div class="l9-goal"><span>Documents</span>' + bar(docs, DOCS.length) + '<b>' + docs + '/' + DOCS.length + '</b></div>' +
          (next ? '<small>' + esc('Next: ' + next.data.title + (due ? ' (' + day(due) + ')' : '')) + '</small>' : '') + '</div>' +
          '<span class="l9-acts"><button type="button" class="p-btn is-ghost" data-go="tasks" data-id="' + esc(d.id) + '">Tasks</button><button type="button" class="p-btn is-ghost" data-go="documents" data-id="' + esc(d.id) + '">Documents</button></span></div>';
      }).join('') : noDeals);
    widths(el);
    el.onclick = e => { const b = e.target.closest('[data-go]'); if (b) { pick = b.dataset.id; location.hash = '#tcdesk/' + b.dataset.go; } };
  }

  async function tasks(el, again){
    const [dl, r] = await Promise.all([loadDeals(), items('tc_task')]);
    if (dl.error || r.error) { el.innerHTML = failed((dl.error || r.error)); return; }
    const list = open_(dl.data || []), d = chosen(list);
    if (!d) { el.innerHTML = card('Task list by day', '', noDeals); return; }
    const mine = (r.data || []).filter(x => x.deal_id === d.id).sort((a, b) => a.data.day - b.data.day);
    el.innerHTML = card('Task list by day', dayCount(d), picker(list) +
      (mine.length ? mine.map(t => { const due = dueOf(d, t); return '<div class="l9-row"><span class="l9-day">' + esc('Day ' + t.data.day) + (due ? '<small>' + esc(fmtDay(due, { month:'short', day:'numeric' })) + '</small>' : '') + '</span>' +
        '<label class="l9-check"><input type="checkbox" data-t="' + t.id + '"' + (t.data.done ? ' checked' : '') + '><span' + (t.data.done ? ' class="l9-done"' : '') + '>' + esc(t.data.title) + '</span></label>' +
        (!t.data.done && due && due < today() ? pill('Late', 'no') : '') +
        '<span class="l9-acts">' + (t.data.done ? '' : t.data.tasked ? pill('In your tasks', 'plain') : '<button type="button" class="p-btn is-ghost" data-add="' + t.id + '">Add to my tasks</button>') + '<button type="button" class="p-btn is-ghost" data-del="' + t.id + '">Delete</button></span></div>'; }).join('')
        : empty('No tasks for this deal yet.') + '<button type="button" class="p-btn" id="l9Gen">Create the standard task list</button>') +
      '<form class="px-form" id="l9Add" novalidate>' + f('Day after signing', '<input type="number" id="l9AddD" min="0" max="365" value="0">') + f('Task', '<input type="text" id="l9AddT" maxlength="200">', 'px-wide') + '<button class="p-btn" type="submit">Add task</button></form><p class="p-empty" id="l9Msg" role="status"></p>');
    $('l9Deal').onchange = e => { pick = e.target.value; again(); };
    const fail = x => say('l9Msg', errText(x, 'Couldn’t save. Try again.'));
    if ($('l9Gen')) $('l9Gen').onclick = async () => { $('l9Gen').disabled = true; const x = await safe(db().from('co_items').insert(TASKS.map(([n, title]) => ({ area:'tc_task', deal_id:d.id, data:{ day:n, title } })))); if (x.error) { $('l9Gen').disabled = false; return fail(x); } again(); };
    $('l9Add').addEventListener('submit', async e => { e.preventDefault(); const title = $('l9AddT').value.trim(); if (!title) return say('l9Msg', 'Write the task first.'); const x = await saveItem('tc_task', { day:Math.max(0, +$('l9AddD').value || 0), title }, null, d.id); if (x.error) return fail(x); again(); });
    el.onchange = async e => { const c = e.target.closest('[data-t]'); if (!c) return; const t = mine.find(z => String(z.id) === c.dataset.t); c.disabled = true; const x = await saveItem('tc_task', Object.assign({}, t.data, { done:c.checked }), t.id); if (x.error) { c.disabled = false; c.checked = !c.checked; return fail(x); } again(); };
    el.onclick = async e => {
      const del = e.target.closest('[data-del]'); if (del) return removeItem(del, +del.dataset.del, again);
      const a = e.target.closest('[data-add]'); if (!a) return;
      const t = mine.find(z => String(z.id) === a.dataset.add); a.disabled = true;
      const x = await safe(db().from('portal_tasks').insert({ title:(t.data.title + ' · ' + dealName(d)).slice(0, 300), assigned_to:uid(), created_by:uid(), due_on:dueOf(d, t) || today(), link:crm(d) }));
      if (x.error) { a.disabled = false; return fail(x); }
      await saveItem('tc_task', Object.assign({}, t.data, { tasked:true }), t.id); again();
    };
  }

  async function documents(el, again){
    const [dl, r] = await Promise.all([loadDeals(), items('tc_doc')]);
    if (dl.error || r.error) { el.innerHTML = failed((dl.error || r.error)); return; }
    const list = open_(dl.data || []), d = chosen(list);
    if (!d) { el.innerHTML = card('Document checklist', '', noDeals); return; }
    const mine = {}; (r.data || []).filter(x => x.deal_id === d.id).forEach(x => mine[x.data.key] = x);
    const done = DOCS.filter(([k]) => docDone(((mine[k] || {}).data || {}).status)).length;
    el.innerHTML = card('Document checklist', done + ' of ' + DOCS.length + ' done', picker(list) + '<div class="l9-prog">' + bar(done, DOCS.length) + '</div>' +
      DOCS.map(([k, label]) => { const x = (mine[k] || {}).data || {}; return '<div class="l9-row l9-doc"><b>' + esc(label) + '</b><select data-st="' + k + '" aria-label="Status">' + DOC_STATUS.map(([v, t]) => opt(v, t, (x.status || 'needed') === v)).join('') + '</select>' +
        '<input type="text" class="l9-note" data-nt="' + k + '" maxlength="300" placeholder="Note or where the file is" value="' + esc(x.note || '') + '" aria-label="Note"></div>'; }).join('') +
      '<p class="p-empty" id="l9Msg" role="status"></p>');
    widths(el);
    $('l9Deal').onchange = e => { pick = e.target.value; again(); };
    el.onchange = async e => {
      const c = e.target.closest('[data-st], [data-nt]'); if (!c) return;
      const k = c.dataset.st || c.dataset.nt, old = mine[k], data = Object.assign({ key:k, status:'needed' }, old && old.data);
      if (c.dataset.st) data.status = c.value; else data.note = c.value.trim();
      const x = await saveItem('tc_doc', data, old && old.id, d.id);
      if (x.error) return say('l9Msg', errText(x, 'Couldn’t save. Try again.'));
      mine[k] = { id:old ? old.id : x.data.id, data };
      if (c.dataset.st) again();
    };
  }

  // Emails go to US title companies, buyers and sellers, so the starter texts are in English.
  const MAILS = [
    { key:'title_open', to:'title', title:'Title: open the file', subject:'New file to open: {property}', body:'Hello,\n\nPlease open title on {property}. The contract was signed on {contract_date} and we are aiming to close on {closing_date}. The signed contract is attached.\n\nPlease confirm you received it and tell me what else you need.\n\nThank you,\n{company}' },
    { key:'title_check', to:'title', title:'Title: status check', subject:'Status check: {property}', body:'Hello,\n\nChecking on {property}, set to close on {closing_date}. Is anything still missing from our side, the seller or the buyer?\n\nThank you,\n{company}' },
    { key:'buyer_next', to:'buyer', title:'Buyer: next steps', subject:'Next steps for {property}', body:'Hello,\n\nThank you for moving forward on {property}. Please send your proof of funds and the deposit receipt. We are planning to close on {closing_date}.\n\nThank you,\n{company}' },
    { key:'buyer_close', to:'buyer', title:'Buyer: closing reminder', subject:'Closing {closing_date}: {property}', body:'Hello,\n\nA reminder that {property} is set to close on {closing_date}. Please confirm your funds will be ready and tell me if anything changed.\n\nThank you,\n{company}' },
    { key:'seller_next', to:'seller', title:'Seller: what happens next', subject:'What happens next', body:'Hello,\n\nThank you for signing on {contract_date}. The title company will check the title now, and we are aiming to close on {closing_date}. If anyone asks you for documents and you are not sure, just ask me first.\n\nThank you,\n{company}' },
    { key:'seller_update', to:'seller', title:'Seller: quick update', subject:'A quick update', body:'Hello,\n\nA quick update: things are moving and our closing date is still {closing_date}. Is there anything you need from me?\n\nThank you,\n{company}' }
  ];
  const TO = [['title', 'Title company'], ['buyer', 'Buyer'], ['seller', 'Seller']];
  let mailKey = 'title_open';
  async function emails(el, again){
    const [dl, r, pr] = await Promise.all([loadDeals(), items('tc_template'), items('profile')]);
    if (dl.error || r.error) { el.innerHTML = failed((dl.error || r.error)); return; }
    const list = open_(dl.data || []), d = chosen(list);
    const saved = {}; (r.data || []).forEach(x => saved[x.data.key] = x);
    const all = MAILS.map(m => Object.assign({}, m, (saved[m.key] || {}).data)).concat((r.data || []).filter(x => !MAILS.some(m => m.key === x.data.key)).map(x => x.data));
    const t = all.find(m => m.key === mailKey) || all[0];
    const company = ((((pr.data || [])[0]) || {}).data || {}).name || '[your company]';
    const long = x => x ? fmtDay(x, { month:'long', day:'numeric', year:'numeric' }) : '[date]';
    const prop = d ? dealName(d) : '[property]';
    const fill = s => String(s || '').replace(/\{property\}/g, prop).replace(/\{company\}/g, company).replace(/\{contract_date\}/g, long(d && d.contract_on)).replace(/\{closing_date\}/g, long(d && d.closing_on)).replace(/\{inspection_date\}/g, long(d && d.inspection_ends));
    el.innerHTML = card('Write an email', '', '<div class="px-form">' + f('Template', '<select id="l9Tpl">' + TO.map(([k, label]) => '<optgroup label="' + esc(label) + '">' + all.filter(m => m.to === k).map(m => opt(m.key, m.title, m.key === t.key)).join('') + '</optgroup>').join('') + '</select>') +
        (list.length ? f('Deal', '<select id="l9Deal">' + list.map(x => opt(x.id, dealName(x), x.id === pick)).join('') + '</select>') : '') +
        f('To (email address)', '<input type="email" id="l9To" maxlength="160" autocomplete="off">') + f('Subject', '<input type="text" id="l9Subj" maxlength="150" dir="ltr">', 'px-wide') + f('Message', '<textarea id="l9Body2" rows="10" maxlength="3000" dir="ltr"></textarea>', 'px-wide') + '</div>' +
        '<p class="p-hint">Add the person’s name and the full address yourself. Nothing is sent from the portal.</p>' +
        '<div class="l9-acts"><button type="button" class="p-btn" id="l9Copy">Copy message</button><button type="button" class="p-btn is-ghost" id="l9Open">Open in my email app</button></div><p class="p-empty" id="l9Msg" role="status"></p>') +
      card('Change this template', '', '<div class="px-form">' + f('Template name', '<input type="text" id="l9ETitle" maxlength="80">') + f('For', '<select id="l9ETo">' + TO.map(([k, label]) => opt(k, label, k === t.to)).join('') + '</select>') +
        f('Subject with fill-ins', '<input type="text" id="l9ESubj" maxlength="150" dir="ltr">', 'px-wide') + f('Text with fill-ins', '<textarea id="l9EBody" rows="8" maxlength="3000" dir="ltr"></textarea>', 'px-wide') + '</div>' +
        '<p class="p-hint">Fill-ins: <span dir="ltr">{property} {company} {contract_date} {inspection_date} {closing_date}</span></p>' +
        '<div class="l9-acts"><button type="button" class="p-btn" id="l9Save">Save template</button><button type="button" class="p-btn is-ghost" id="l9New">Save as a new template</button></div><p class="p-empty" id="l9EMsg" role="status"></p>');
    $('l9Subj').value = fill(t.subject); $('l9Body2').value = fill(t.body);
    $('l9ETitle').value = t.title; $('l9ESubj').value = t.subject; $('l9EBody').value = t.body;
    $('l9Tpl').onchange = e => { mailKey = e.target.value; again(); };
    if ($('l9Deal')) $('l9Deal').onchange = e => { pick = e.target.value; again(); };
    $('l9Copy').onclick = async () => { try { await navigator.clipboard.writeText($('l9Subj').value + '\n\n' + $('l9Body2').value); say('l9Msg', 'Copied.'); } catch(e) { say('l9Msg', 'Couldn’t copy. Select the text and copy it.'); } };
    $('l9Open').onclick = () => { location.href = 'mailto:' + encodeURIComponent($('l9To').value.trim()).replace(/%40/g, '@') + '?subject=' + encodeURIComponent($('l9Subj').value) + '&body=' + encodeURIComponent($('l9Body2').value); };
    const keep = async asNew => {
      const data = { key:asNew ? 'own_' + Date.now() : t.key, to:$('l9ETo').value, title:$('l9ETitle').value.trim(), subject:$('l9ESubj').value.trim(), body:$('l9EBody').value };
      if (!data.title || !data.body.trim()) return say('l9EMsg', 'Give the template a name and a text.');
      const x = await saveItem('tc_template', data, !asNew && saved[t.key] ? saved[t.key].id : null);
      if (x.error) return say('l9EMsg', errText(x, 'Couldn’t save. Try again.'));
      mailKey = data.key; again();
    };
    $('l9Save').onclick = () => keep(false); $('l9New').onclick = () => keep(true);
  }

  let calMonth = null;
  async function calendar(el, again){
    const [dl, r] = await Promise.all([loadDeals(), items('tc_task')]);
    if (dl.error || r.error) { el.innerHTML = failed((dl.error || r.error)); return; }
    calMonth = calMonth || today().slice(0, 7);
    const events = [];
    (dl.data || []).forEach(d => { if (d.closing_on) events.push({ on:d.closing_on, kind:'close', label:'Closing', d }); if (d.stage === 'contract' && d.inspection_ends) events.push({ on:d.inspection_ends, kind:'insp', label:'Inspection ends', d }); });
    (r.data || []).filter(t => !t.data.done).forEach(t => { const d = (dl.data || []).find(x => x.id === t.deal_id && x.stage === 'contract'); const on = d && dueOf(d, t); if (on) events.push({ on, kind:'task', label:t.data.title, d }); });
    const inMonth = events.filter(e => e.on.slice(0, 7) === calMonth).sort((a, b) => a.on.localeCompare(b.on));
    const first = new Date(calMonth + '-01T12:00'), lead = (first.getDay() + 6) % 7, len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const cells = Array(lead).fill('<div class="l9-cell is-blank"></div>');
    for (let i = 1; i <= len; i++) {
      const iso = calMonth + '-' + String(i).padStart(2, '0'), ev = inMonth.filter(e => e.on === iso);
      const close = ev.filter(e => e.kind === 'close').length, other = ev.length - close;
      cells.push('<div class="l9-cell' + (iso === today() ? ' is-today' : '') + '"><span>' + i + '</span>' + (close ? '<i class="is-close">' + close + '</i>' : '') + (other ? '<i>' + other + '</i>' : '') + '</div>');
    }
    el.innerHTML = card('Closing calendar', monthName(calMonth), '<div class="l9-acts"><button type="button" class="p-btn is-ghost" data-m="-1">Previous month</button><button type="button" class="p-btn is-ghost" data-m="1">Next month</button></div>' +
      '<div class="l9-cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => '<div class="l9-dow">' + x + '</div>').join('') + cells.join('') + '</div>' +
      '<p class="p-hint">Dark circles are closings. Light circles are inspections and open tasks.</p>') +
      card('This month', plural(inMonth.length, 'date'), inMonth.length ? inMonth.map(e => '<div class="l9-row"><span class="l9-day">' + esc(fmtDay(e.on)) + '</span><div class="l9-main"><b>' + esc(e.label) + '</b><small><a href="' + crm(e.d) + '">' + esc(dealName(e.d)) + '</a></small></div>' + (e.kind === 'close' ? pill(e.d.stage === 'closed' ? 'Closed' : 'Closing', e.d.stage === 'closed' ? 'ok' : '') : '') + '</div>').join('') : empty('Nothing dated this month.'));
    el.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; const d = new Date(calMonth + '-15T12:00'); d.setMonth(d.getMonth() + +b.dataset.m); calMonth = isoDay(d).slice(0, 7); again(); };
  }

  const TABS = [['deals', 'Dashboard', dashboard], ['tasks', 'Tasks by day', tasks], ['documents', 'Documents', documents], ['emails', 'Emails', emails], ['calendar', 'Calendar', calendar]];
  V.tcdesk = { title:'Transaction coordination', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const sub = location.hash.split('/')[1], tab = TABS.find(t => t[0] === sub) || TABS[0];
    const body = PX.page(el, 'Business', 'Transaction coordination', 'Every deal under contract, what to do on which day, the papers and the closing dates.');
    body.innerHTML = tabsHtml('tcdesk', TABS, tab[0]) + '<div id="l9Body">' + loading + '</div>';
    const again = async () => {
      const old = $('l9Body'); if (!old || !ok()) return;
      const box = document.createElement('div'); box.id = 'l9Body'; box.innerHTML = old.innerHTML; old.replaceWith(box);
      await tab[2](box, again);
    };
    await again();
  }};
})();
