// Lane 5 batch 2: Invoice tools, Amr only (#invoicetools). Sits next to Client invoices, which is not changed.
//   Invoices   a payment link per invoice (from your processor) and a branded copy with your logo and bank notes to print or
//              save as PDF.
//   Look       logo, your name and lines, bank notes, default payment link, footer.
//   Reminders  which invoices are due a reminder before or after the due date. Nothing is sent by the portal: "Open email"
//              fills your own email app, then "Mark sent" records it.
//   Statement  one client's invoices and payments for a period, with the balance, to print or save as PDF.
// Database: invoices, invoice_payments, client_details, companies, money_settings, invoice_extras, invoice_reminders.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, card, empty, failed, f, opt, isoDay, usd, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (window.PortalUI) window.PortalUI.toast(t); };
  const btn = (act, label, ghost, extra) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" data-l5="' + act + '"' + (extra || '') + '>' + label + '</button>';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const addDays = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return isoDay(x); };
  const long = d => new Date(String(d).slice(0, 10) + 'T12:00').toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' });
  const https = u => /^https:\/\/[^\s"'<>]+$/i.test(u || '') ? u : '';
  const paidOf = i => i.status === 'paid' ? +i.amount : +i.amount_paid || 0;

  // Print only the paper: a copy goes straight under <body> and everything else is hidden while printing
  function print(html){
    let box = $('l5Print'); if (box) box.remove();
    box = document.createElement('div'); box.id = 'l5Print'; box.innerHTML = html; document.body.appendChild(box);
    document.body.classList.add('l5-printing');
    const done = () => { document.body.classList.remove('l5-printing'); box.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }
  function shrink(file){
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 320 / img.width, 140 / img.height), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL('image/png'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }

  V.invoicetools = { title:'Invoice tools', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const outer = PX.page(el, 'Money', 'Invoice tools', 'Your logo and bank notes on invoices, payment links, reminders and client statements.');
    outer.innerHTML = '<div class="l5"><p class="p-loading">Loading…</p></div>'; const body = outer.firstChild;
    const TABS = [['inv', 'Invoices'], ['look', 'Look'], ['rem', 'Reminders'], ['st', 'Statement']];
    let tab = 'inv', inv = [], cos = [], det = [], extras = {}, sent = [], pays = [], look = {}, rules = { before:[3], after:[1, 7, 14] };
    let paper = '', stCo = 0, stFrom = today().slice(0, 4) + '-01-01', stTo = today();
    const coName = id => (cos.find(c => c.id === id) || {}).name || 'Client';
    const mail = id => (det.find(c => c.company_id === id) || {}).email || '';
    const linkOf = i => https((extras[i.id] || {}).pay_link) || https(look.link);
    async function load(){
      const r = await Promise.all([safe(db().from('invoices').select('*').order('number', { ascending:false }).limit(300)), safe(db().from('companies').select('id,name').order('name')),
        safe(db().from('client_details').select('company_id,email,contact_name')), safe(db().from('invoice_extras').select('*')), safe(db().from('invoice_reminders').select('*')),
        safe(db().from('invoice_payments').select('*').order('paid_on')), safe(db().from('money_settings').select('*'))]);
      if (!ok()) return;
      if (r[0].error || r[6].error) { body.innerHTML = failed(r[0].error || r[6].error); return; }
      inv = r[0].data || []; cos = r[1].data || []; det = r[2].data || []; extras = {}; (r[3].data || []).forEach(x => { extras[x.invoice_id] = x; }); sent = r[4].data || []; pays = r[5].data || [];
      (r[6].data || []).forEach(x => { if (x.key === 'invoice') look = x.data || {}; if (x.key === 'reminders') rules = Object.assign(rules, x.data); });
      if (!stCo && inv[0]) stCo = inv[0].company_id;
      draw();
    }
    const saveSetting = async (key, data) => { const r = await safe(db().from('money_settings').upsert({ key, data, updated_at:new Date().toISOString() }, { onConflict:'key' })); toast(r.error ? 'Couldn’t save that. Try again.' : 'Saved'); return !r.error; };
    const head = () => '<div class="l5-ph"><div>' + (/^data:image\/png;base64,/.test(look.logo || '') ? '<img src="' + esc(look.logo) + '" alt="">' : '') + '</div><div class="l5-pfrom"><b>' + esc(look.name || 'Amr Abdelgawad') + '</b><p>' + esc(look.lines || 'amrabdelgawad.site').replace(/\n/g, '<br>') + '</p></div></div>';
    const foot = link => (look.bank ? '<h4>How to pay</h4><p>' + esc(look.bank).replace(/\n/g, '<br>') + '</p>' : '') + (link ? '<p><b>Pay online:</b> <a href="' + esc(link) + '">' + esc(link) + '</a></p>' : '') + (look.foot ? '<p class="l5-pfoot">' + esc(look.foot) + '</p>' : '');
    const sheet = html => '<div class="l5-paper" dir="ltr" lang="en" data-no-ar data-nx-off>' + html + '</div>';
    async function branded(i){
      const p = (await safe(db().rpc('portal_invoice_preview', { p_company:i.company_id, p_from:i.period_start, p_to:i.period_end }))).data || { people:[] };
      const people = p.people || [], rest = +i.amount - paidOf(i);
      return sheet(head() + '<h2>Invoice #' + i.number + '</h2><p>Date: ' + esc(long(i.sent_on || i.created_at)) + (i.due_on ? '<br>Due: ' + esc(long(i.due_on)) : '') + '</p>' +
        '<p><b>Bill to:</b> ' + esc(coName(i.company_id)) + '<br><b>Period:</b> ' + esc(long(i.period_start) + ' to ' + long(i.period_end)) + '</p>' +
        '<table><thead><tr><th>Team member</th><th>Hours</th><th>Amount</th></tr></thead><tbody>' + people.map(q => '<tr><td>' + esc(q.name) + '</td><td>' + esc(q.hours) + '</td><td>' + usd(q.amount) + '</td></tr>').join('') +
        '<tr><td><b>Total</b></td><td><b>' + esc(i.hours) + '</b></td><td><b>' + usd(i.amount) + '</b></td></tr>' + (paidOf(i) ? '<tr><td>Paid</td><td></td><td>' + usd(paidOf(i)) + '</td></tr><tr><td><b>Still due</b></td><td></td><td><b>' + usd(rest) + '</b></td></tr>' : '') + '</tbody></table>' +
        (i.note ? '<p>' + esc(i.note) + '</p>' : '') + foot(rest > 0 ? linkOf(i) : ''));
    }
    const invTab = () => card('Invoices', plural(inv.length, 'invoice'), inv.length ? inv.map(i => '<div class="l5-item" data-id="' + i.id + '"><b>#' + i.number + ' · ' + esc(coName(i.company_id)) + ' · ' + usd(i.amount) + '</b>' +
      '<div class="px-form">' + f('Payment link for this invoice', '<input type="url" name="link" dir="ltr" maxlength="500" placeholder="https://" value="' + esc((extras[i.id] || {}).pay_link || '') + '">', 'px-wide') + '</div>' +
      '<span class="l5-tools">' + btn('savelink', 'Save link', true) + btn('view', 'Branded copy', true) + '</span></div>').join('') : empty('No invoices yet. Make one in Client invoices.')) +
      (paper ? card('Preview', '', paper + '<div class="l5-tools">' + btn('print', 'Print or save as PDF') + '</div>') : '');
    const lookTab = () => card('Invoice look', '', '<form class="px-form" id="l5Look" novalidate>' + f('Logo (picture)', '<input type="file" name="logo" accept="image/png,image/jpeg,image/webp">') +
      f('Your name or company', '<input type="text" name="name" maxlength="80" value="' + esc(look.name || '') + '">') +
      f('Address and contact lines', '<textarea name="lines" rows="3" maxlength="300">' + esc(look.lines || '') + '</textarea>', 'px-wide') +
      f('Bank notes (how to pay you)', '<textarea name="bank" rows="4" maxlength="600">' + esc(look.bank || '') + '</textarea>', 'px-wide') +
      f('Default payment link', '<input type="url" name="link" dir="ltr" maxlength="500" placeholder="https://" value="' + esc(look.link || '') + '">', 'px-wide') +
      f('Footer line', '<input type="text" name="foot" maxlength="200" value="' + esc(look.foot || '') + '">', 'px-wide') +
      '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide l5-tools">' + btn('savelook', 'Save') + (look.logo ? btn('nologo', 'Remove logo', true) : '') + '</div></form>' + sheet(head() + '<h2>Invoice #0000</h2>' + foot(https(look.link))));
    function due(){
      const t = today(), out = [];
      const offsets = rules.before.map(n => -n).concat(rules.after).sort((a, b) => a - b);
      inv.filter(i => i.status !== 'paid' && i.status !== 'draft' && i.due_on).forEach(i => {
        const reached = offsets.filter(o => addDays(i.due_on, o) <= t); if (!reached.length) return;
        const stage = reached[reached.length - 1];
        if (!sent.some(s => s.invoice_id === i.id && s.stage >= stage)) out.push({ i, stage });
      });
      return out;
    }
    const message = i => {
      const rest = usd(+i.amount - paidOf(i)), late = i.due_on < today(), link = linkOf(i), who = ((det.find(c => c.company_id === i.company_id) || {}).contact_name || '').split(' ')[0];
      return { subject:'Invoice #' + i.number + (late ? ' is past due' : ' is due ' + long(i.due_on)),
        body:'Hi ' + (who || 'there') + ',\n\nA quick reminder about invoice #' + i.number + ' for ' + rest + ', due ' + long(i.due_on) + '.' + (link ? '\n\nYou can pay here: ' + link : '') + '\n\nThank you,\n' + (look.name || 'Amr') };
    };
    function remTab(){
      const list = due(), noDate = inv.filter(i => i.status !== 'paid' && i.status !== 'draft' && !i.due_on);
      return card('Reminder days', '', '<form class="px-form" id="l5Rules" novalidate>' + f('Days before the due date', '<input type="text" name="before" dir="ltr" value="' + esc(rules.before.join(', ')) + '">') +
          f('Days after the due date', '<input type="text" name="after" dir="ltr" value="' + esc(rules.after.join(', ')) + '">') + '<div>' + btn('saverules', 'Save', true) + '</div></form>') +
        card('Waiting for your OK', plural(list.length, 'reminder'), list.length ? list.map(x => { const m = message(x.i), to = mail(x.i.company_id);
          return '<div class="l5-item" data-id="' + x.i.id + '" data-stage="' + x.stage + '"><b>#' + x.i.number + ' · ' + esc(coName(x.i.company_id)) + '</b><small class="l5-sub">' + esc((x.stage < 0 ? 'Due soon: ' : x.stage === 0 ? 'Due today: ' : 'Past due: ') + long(x.i.due_on)) + '</small>' +
            (to ? '<small class="l5-sub">' + esc(to) + '</small>' : '<small class="l5-sub">No email saved for this client. Add it in Clients.</small>') + '<p class="l5-msg" dir="ltr">' + esc(m.body) + '</p><span class="l5-tools">' +
            (to ? '<a class="p-btn" href="' + esc('mailto:' + encodeURIComponent(to).replace('%40', '@') + '?subject=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body)) + '">Open email</a>' : '') +
            btn('copy', 'Copy text', true) + btn('sent', 'Mark sent', true) + '</span></div>'; }).join('') : empty('No reminder is due today.')) +
        (noDate.length ? card('No due date', '', noDate.map(i => '<div class="l5-item" data-id="' + i.id + '"><b>#' + i.number + ' · ' + esc(coName(i.company_id)) + ' · ' + usd(i.amount) + '</b><span class="l5-tools"><input type="date" name="due" aria-label="Due date">' + btn('setdue', 'Set due date', true) + '</span></div>').join('')) : '');
    }
    function statement(){
      const mine = inv.filter(i => i.company_id === stCo && i.status !== 'draft'), lines = [];
      mine.forEach(i => {
        lines.push({ d:String(i.sent_on || i.created_at).slice(0, 10), what:'Invoice #' + i.number, charge:+i.amount, pay:0 });
        const p = pays.filter(x => x.invoice_id === i.id); let got = 0;
        p.forEach(x => { got += +x.amount; lines.push({ d:x.paid_on, what:'Payment for #' + i.number + (x.method ? ' (' + x.method + ')' : ''), charge:0, pay:+x.amount }); });
        const extra = paidOf(i) - got;
        if (extra > 0.004) lines.push({ d:i.paid_on || String(i.sent_on || i.created_at).slice(0, 10), what:'Payment for #' + i.number, charge:0, pay:extra });
      });
      lines.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : b.charge - a.charge);
      let bal = lines.filter(x => x.d < stFrom).reduce((s, x) => s + x.charge - x.pay, 0);
      const open = bal, rows = lines.filter(x => x.d >= stFrom && x.d <= stTo).map(x => { bal += x.charge - x.pay; return '<tr><td>' + esc(long(x.d)) + '</td><td>' + esc(x.what) + '</td><td>' + (x.charge ? usd(x.charge) : '') + '</td><td>' + (x.pay ? usd(x.pay) : '') + '</td><td>' + usd(bal) + '</td></tr>'; });
      return sheet(head() + '<h2>Statement of account</h2><p><b>Client:</b> ' + esc(coName(stCo)) + '<br><b>Period:</b> ' + esc(long(stFrom) + ' to ' + long(stTo)) + '</p><table><thead><tr><th>Date</th><th>Item</th><th>Invoiced</th><th>Paid</th><th>Balance</th></tr></thead><tbody>' +
        '<tr><td></td><td>Opening balance</td><td></td><td></td><td>' + usd(open) + '</td></tr>' + rows.join('') + '<tr><td></td><td><b>Balance due</b></td><td></td><td></td><td><b>' + usd(bal) + '</b></td></tr></tbody></table>' + foot(bal > 0.004 ? https(look.link) : ''));
    }
    const stTab = () => card('Client statement', '', '<form class="px-form" id="l5St">' + f('Client', '<select name="co">' + cos.map(c => opt(c.id, c.name, c.id === stCo)).join('') + '</select>') + f('From', '<input type="date" name="from" value="' + stFrom + '">') + f('To', '<input type="date" name="to" value="' + stTo + '">') + '</form>' +
      (stCo ? statement() + '<div class="l5-tools">' + btn('printst', 'Print or save as PDF') + '</div>' : empty('No clients yet.')));
    function draw(){ body.innerHTML = '<div class="px-tools l5-tabs">' + TABS.map(([k, l]) => btn('tab', l, tab !== k, ' data-t="' + k + '" aria-pressed="' + (tab === k) + '"')).join('') + '<a class="p-btn is-ghost" href="#invoices">Client invoices</a></div>' + ({ inv:invTab, look:lookTab, rem:remTab, st:stTab })[tab](); }
    body.addEventListener('submit', e => e.preventDefault());
    body.addEventListener('change', async e => {
      const t = e.target;
      if (t.closest('#l5St')) { const m = $('l5St').elements; stCo = +m.co.value; stFrom = m.from.value || stFrom; stTo = m.to.value || stTo; draw(); }
      else if (t.name === 'logo' && t.files && t.files[0]) {
        try { const logo = await shrink(t.files[0]); if (logo.length > 90000) { $('l5Err').textContent = 'That picture is too detailed. Use a simpler logo.'; return; } if (await saveSetting('invoice', Object.assign({}, look, readLook(), { logo }))) await load(); }
        catch(err) { $('l5Err').textContent = 'That file is not a picture.'; }
      }
    });
    const readLook = () => { const m = $('l5Look').elements; return { name:m.name.value.trim(), lines:m.lines.value.trim(), bank:m.bank.value.trim(), link:m.link.value.trim(), foot:m.foot.value.trim() }; };
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5, row = b.closest('[data-id]'), i = row && inv.find(x => x.id === +row.dataset.id);
      if (a === 'tab') { tab = b.dataset.t; draw(); }
      else if (a === 'savelink') {
        const v = row.querySelector('[name=link]').value.trim();
        if (v && !https(v)) return toast('A payment link starts with https://');
        const r = await safe(db().from('invoice_extras').upsert({ invoice_id:i.id, pay_link:v }, { onConflict:'invoice_id' }));
        if (r.error) return toast('Couldn’t save that. Try again.');
        extras[i.id] = { pay_link:v }; toast('Saved');
      }
      else if (a === 'view') { paper = await branded(i); draw(); body.querySelector('.l5-paper').scrollIntoView({ block:'start' }); }
      else if (a === 'print') print(paper);
      else if (a === 'printst') print(statement());
      else if (a === 'savelook') { const v = readLook(); if (v.link && !https(v.link)) { $('l5Err').textContent = 'A payment link starts with https://'; return; } if (await saveSetting('invoice', Object.assign({}, look, v))) await load(); }
      else if (a === 'nologo') { if (await saveSetting('invoice', Object.assign({}, look, { logo:'' }))) await load(); }
      else if (a === 'saverules') {
        const m = $('l5Rules').elements, nums = s => [...new Set(s.split(/[^0-9]+/).filter(Boolean).map(Number).filter(n => n <= 60))];
        if (await saveSetting('reminders', { before:nums(m.before.value), after:nums(m.after.value) })) await load();
      }
      else if (a === 'copy') { const m = message(i); navigator.clipboard.writeText(m.subject + '\n\n' + m.body).then(() => toast('Copied'), () => toast('Couldn’t copy.')); }
      else if (a === 'sent') { b.disabled = true; const r = await safe(db().from('invoice_reminders').insert({ invoice_id:i.id, stage:+row.dataset.stage, sent_on:today() })); if (r.error) toast('Couldn’t save that. Try again.'); await load(); }
      else if (a === 'setdue') { const v = row.querySelector('[name=due]').value; if (!v) return; const r = await safe(db().from('invoices').update({ due_on:v }).eq('id', i.id)); if (r.error) toast('Couldn’t save that. Try again.'); await load(); }
    });
    await load();
  }};
})();
