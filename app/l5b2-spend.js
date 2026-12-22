// Lane 5 batch 2: purchases and travel.
//   #purchases  everyone: a team member asks before buying something and sees only their own requests; Amr approves or
//               declines, and "Paid" adds the cost to Cash. Bells both ways, inside the portal only.
//   #mileage    Amr only: trips with distance, cost and reason, monthly totals, CSV, and add a trip's cost to Cash.
// Database: expense_requests (own rows for members, all for Amr), mileage_log (Amr only), cash_entries.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, card, empty, failed, pill, f, opt, table, tr, fmtDay, fmtTime } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (window.PortalUI) window.PortalUI.toast(t); };
  const ask = msg => window.PortalUI ? window.PortalUI.confirm({ msg }) : Promise.resolve(window.confirm(msg));
  const btn = (act, label, ghost, extra) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" data-l5="' + act + '"' + (extra || '') + '>' + label + '</button>';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const amt = x => (+x.amount).toLocaleString('en-US') + ' ' + x.currency;
  const curSel = (name, v) => '<select name="' + name + '">' + opt('USD', 'USD', v === 'USD') + opt('EGP', 'EGP', v === 'EGP') + '</select>';
  const box = (el, kick, title, sub) => { const o = PX.page(el, kick, title, sub); o.innerHTML = '<div class="l5"><p class="p-loading">Loading…</p></div>'; return o.firstChild; };
  // One Cash expense, with the dollar rate of its day (Cash needs it for pound entries)
  async function toCash(row){
    const r = await safe(db().from('fx_rates').select('from_date,rate').order('from_date'));
    let rate = 0; (r.data || []).forEach(x => { if (x.from_date <= row.entry_date) rate = +x.rate; });
    if (!rate && r.data && r.data[0]) rate = +r.data[0].rate;
    if (row.currency === 'EGP' && !rate) return { error:{ message:'rate' } };
    const out = await safe(db().from('cash_entries').insert(Object.assign({ kind:'expense', settled:true, settled_at:new Date().toISOString(), fx_rate:rate || null }, row)).select('id').single());
    if (!out.error) { const fr = $('cashFrame'); if (fr) fr.removeAttribute('src'); }
    return out;
  }
  const ST = { pending:['Waiting', ''], approved:['Approved', 'ok'], declined:['Declined', 'no'], paid:['Paid', 'ok'] };

  V.purchases = { title:'Purchase requests', sec:'everyone', async open(el, ok){
    const owner = isOwner();
    const body = box(el, 'Work', 'Purchase requests', owner ? 'What the team wants to buy. Approve or decline; mark it paid to add it to Cash.' : 'Ask before you buy something for work. You will get a bell with the answer.');
    let list = [];
    async function load(){
      let q = db().from('expense_requests').select('*').order('created_at', { ascending:false }).limit(200);
      if (!owner) q = q.eq('user_id', uid());
      const r = await safe(q);
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      list = r.data || []; draw();
    }
    const item = x => '<div class="l5-item" data-id="' + x.id + '"><b dir="auto">' + esc(x.title) + ' · ' + esc(amt(x)) + '</b>' +
      '<small class="l5-sub">' + esc((owner ? (x.person || 'Team member') + ' · ' : '') + fmtDay(x.created_at, { month:'short', day:'numeric' }) + ', ' + fmtTime(x.created_at)) + '</small>' +
      '<span>' + pill((ST[x.status] || ST.pending)[0], (ST[x.status] || ST.pending)[1]) + '</span>' + (x.reason ? '<p class="l5-msg" dir="auto">' + esc(x.reason) + '</p>' : '') +
      (/^https:\/\//i.test(x.link) ? '<a href="' + esc(x.link) + '" target="_blank" rel="noopener noreferrer">Open the link</a>' : '') +
      (x.answer ? '<p class="l5-msg" dir="auto">' + esc(x.answer) + '</p>' : '') +
      (owner && x.status === 'pending' ? '<input type="text" name="answer" maxlength="300" placeholder="Note (optional)" aria-label="Note (optional)"><span class="l5-tools">' + btn('yes', 'Approve') + btn('no', 'Decline', true) + '</span>' : '') +
      (owner && x.status === 'approved' ? '<span class="l5-tools">' + btn('paid', 'Paid: add to Cash') + '</span>' : '') +
      (!owner && x.status === 'pending' ? '<span class="l5-tools">' + btn('withdraw', 'Withdraw', true) + '</span>' : '') + '</div>';
    function draw(){
      const open = list.filter(x => x.status === 'pending' || (owner && x.status === 'approved')), done = list.filter(x => !open.includes(x));
      body.innerHTML = (owner ? '' : card('New request', '', '<form class="px-form" id="l5Req" novalidate>' + f('What do you want to buy?', '<input type="text" name="title" maxlength="120">') +
        f('Price', '<input type="number" name="amount" min="0" step="0.01">') + f('Currency', curSel('currency', 'USD')) + f('Why', '<textarea name="reason" rows="2" maxlength="500"></textarea>', 'px-wide') +
        f('Link (optional)', '<input type="url" name="link" dir="ltr" maxlength="500" placeholder="https://">', 'px-wide') + '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide">' + btn('send', 'Send request') + '</div></form>')) +
        card(owner ? 'Needs you' : 'Waiting', '', open.length ? open.map(item).join('') : empty('Nothing waiting.')) + card('Earlier', '', done.length ? done.map(item).join('') : empty('Nothing yet.'));
    }
    body.addEventListener('submit', e => e.preventDefault());
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5, row = b.closest('[data-id]'), x = row && list.find(y => y.id === +row.dataset.id);
      if (a === 'send') {
        const m = $('l5Req').elements, err = t => { $('l5Err').textContent = t; };
        const v = { title:m.title.value.trim(), amount:Math.round(+m.amount.value * 100) / 100, currency:m.currency.value, reason:m.reason.value.trim(), link:m.link.value.trim(), person:String((T().profile || {}).name || '').slice(0, 80) };
        if (!v.title || !(v.amount > 0)) return err('Say what it is and its price.');
        if (v.link && !/^https:\/\/\S+$/i.test(v.link)) return err('A link starts with https://');
        b.disabled = true; const r = await safe(db().from('expense_requests').insert(v));
        if (r.error) { b.disabled = false; return err('Couldn’t send it. Try again.'); }
        toast('Sent'); await load();
      }
      else if (a === 'yes' || a === 'no') { const r = await safe(db().from('expense_requests').update({ status:a === 'yes' ? 'approved' : 'declined', answer:row.querySelector('[name=answer]').value.trim(), decided_at:new Date().toISOString() }).eq('id', x.id)); if (r.error) toast('Couldn’t save that. Try again.'); await load(); }
      else if (a === 'withdraw') { if (!(await ask('Withdraw this request?'))) return; await safe(db().from('expense_requests').delete().eq('id', x.id)); await load(); }
      else if (a === 'paid') {
        if (!(await ask('Add this cost to Cash as an expense?'))) return;
        b.disabled = true;
        const c = await toCash({ entry_date:today(), title:x.title.slice(0, 120), party:(x.person || '').slice(0, 80) || null, category:'Team', amount:+x.amount, currency:x.currency });
        if (c.error) { b.disabled = false; return toast('Couldn’t add it to Cash. Try again.'); }
        const r = await safe(db().from('expense_requests').update({ status:'paid', cash_entry_id:c.data && c.data.id }).eq('id', x.id)); if (r.error) toast('Added to Cash, but the request was not updated.'); await load();
      }
    });
    await load();
  }};

  V.mileage = { title:'Mileage and travel', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = box(el, 'Money', 'Mileage and travel', 'Work trips: where, how far, what it cost and why.');
    let list = [];
    async function load(){
      const r = await safe(db().from('mileage_log').select('*').order('day', { ascending:false }).order('id', { ascending:false }).limit(1000));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      list = r.data || []; draw();
    }
    function draw(){
      const M = {}; list.forEach(x => { const k = x.day.slice(0, 7), m = M[k] || (M[k] = { trips:0, km:0, EGP:0, USD:0 }); m.trips++; m.km += +x.km; m[x.currency] += +x.cost; });
      body.innerHTML = card('New trip', '', '<form class="px-form" id="l5Trip" novalidate>' + f('Day', '<input type="date" name="day" value="' + today() + '">') + f('From', '<input type="text" name="from" maxlength="80">') + f('To', '<input type="text" name="to" maxlength="80">') +
          f('Kilometres', '<input type="number" name="km" min="0" step="0.1">') + f('Cost', '<input type="number" name="cost" min="0" step="0.01">') + f('Currency', curSel('currency', 'EGP')) + f('Reason', '<input type="text" name="purpose" maxlength="200">', 'px-wide') +
          '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide">' + btn('add', 'Save trip') + '</div></form>') +
        card('By month', '', Object.keys(M).length ? table(['Month', 'Trips', 'Kilometres', 'Cost in pounds', 'Cost in dollars'], Object.keys(M).sort().reverse().map(k => tr([esc(fmtDay(k + '-01', { month:'short', year:'numeric' })), String(M[k].trips), (Math.round(M[k].km * 10) / 10).toLocaleString('en-US'), M[k].EGP.toLocaleString('en-US'), M[k].USD.toLocaleString('en-US')]))) : empty('No trips yet.')) +
        card('Trips', '', list.length ? '<div class="l5-tools">' + btn('csv', 'Download CSV', true) + '</div>' + list.slice(0, 60).map(x => '<div class="l5-item" data-id="' + x.id + '"><b dir="auto">' + esc((x.from_place ? x.from_place + ' → ' : '') + x.to_place) + '</b><small class="l5-sub">' + esc([fmtDay(x.day, { month:'short', day:'numeric', year:'numeric' }), +x.km + ' km', +x.cost ? (+x.cost).toLocaleString('en-US') + ' ' + x.currency : '', x.purpose].filter(Boolean).join(' · ')) + '</small><span class="l5-tools">' +
          (+x.cost > 0 && !x.cash_entry_id ? btn('cash', 'Add cost to Cash', true) : x.cash_entry_id ? pill('In Cash', 'ok') : '') + btn('del', 'Delete', true) + '</span></div>').join('') : empty('No trips yet.'));
    }
    body.addEventListener('submit', e => e.preventDefault());
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5, row = b.closest('[data-id]'), x = row && list.find(y => y.id === +row.dataset.id);
      if (a === 'add') {
        const m = $('l5Trip').elements, v = { day:m.day.value, from_place:m.from.value.trim(), to_place:m.to.value.trim(), km:+m.km.value || 0, cost:+m.cost.value || 0, currency:m.currency.value, purpose:m.purpose.value.trim() };
        if (!v.day || !v.to_place || v.km < 0 || v.cost < 0) { $('l5Err').textContent = 'Give a day and where you went.'; return; }
        b.disabled = true; const r = await safe(db().from('mileage_log').insert(v)); if (r.error) { b.disabled = false; $('l5Err').textContent = 'Couldn’t save it. Try again.'; return; } await load();
      }
      else if (a === 'cash') {
        b.disabled = true;
        const c = await toCash({ entry_date:x.day, title:('Travel: ' + x.to_place).slice(0, 120), category:'Transport', amount:+x.cost, currency:x.currency });
        if (c.error) { b.disabled = false; return toast('Couldn’t add it to Cash. Try again.'); }
        await safe(db().from('mileage_log').update({ cash_entry_id:c.data && c.data.id }).eq('id', x.id)); await load();
      }
      else if (a === 'del') { if (!(await ask('Delete this trip? A Cash entry made from it stays.'))) return; await safe(db().from('mileage_log').delete().eq('id', x.id)); await load(); }
      else if (a === 'csv') {
        const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
        const rows = [['Day', 'From', 'To', 'Kilometres', 'Cost', 'Currency', 'Reason']].concat(list.map(y => [y.day, y.from_place, y.to_place, y.km, y.cost, y.currency, y.purpose]));
        const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type:'text/csv' })); l.download = 'mileage.csv'; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 2000);
      }
    });
    await load();
  }};
})();
