// Lane 5 batch 3: Cash planning, Amr only (#cashplan).
//   What if          the next six months if you lose a client, add one, or add a monthly cost.
//   Budget templates save your monthly limits as a set (normal, Ramadan, travel) and put a set back when you need it.
//   Subscriptions    tools not marked as used in 30 days, price changes, and payments that differ from the listed price.
// Reads portal_cash_forecast(), shifts, companies, cash_budgets, cash_subscriptions, cash_entries.
// Writes budget_templates, cash_budgets (only when you apply a set), sub_marks.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, card, empty, failed, f, opt, table, tr, pill, fmtDay, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (window.PortalUI) window.PortalUI.toast(t); };
  const ask = msg => window.PortalUI ? window.PortalUI.confirm({ msg }) : Promise.resolve(window.confirm(msg));
  const btn = (act, label, ghost, extra) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" data-l5="' + act + '"' + (extra || '') + '>' + label + '</button>';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const ago = n => { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() - n); return PX.isoDay(d); };
  const egp = n => (Math.round(n) < 0 ? '−' : '') + 'EGP ' + Math.abs(Math.round(n)).toLocaleString('en-US');
  const num = n => '<span class="l5-num">' + egp(n) + '</span>';
  const money = (a, c) => (+a).toLocaleString('en-US') + ' ' + c;
  const BEFORE = 'Before the last change';

  V.cashplan = { title:'Cash planning', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const outer = PX.page(el, 'Money', 'Cash planning', 'Try what happens to the next months, keep budget sets for different months, and check your subscriptions.');
    outer.innerHTML = '<div class="l5"><p class="p-loading">Loading…</p></div>'; const body = outer.firstChild;
    const TABS = [['what', 'What if'], ['budget', 'Budget sets'], ['subs', 'Subscriptions']];
    let tab = TABS.some(t => t[0] === location.hash.split('/')[1]) ? location.hash.split('/')[1] : 'what';
    let fc = null, fcErr = null, shifts = [], cos = [], budgets = [], sets = [], subs = [], marks = [], log = [], paid = [];
    const sc = { lose:'', add:0, addCost:0, cost:0 };
    async function load(){
      const r = await Promise.all([safe(db().rpc('portal_cash_forecast')), safe(db().from('shifts').select('company_id,work_seconds,pay_rate,bill_rate,owner,shift_date').gt('shift_date', ago(28)).limit(2000)),
        safe(db().from('companies').select('id,name,bill_rate')), safe(db().from('cash_budgets').select('*').order('category')), safe(db().from('budget_templates').select('*').order('name')),
        safe(db().from('cash_subscriptions').select('*').eq('active', true).order('name')), safe(db().from('sub_marks').select('*')), safe(db().from('sub_price_log').select('*').order('changed_at', { ascending:false }).limit(40))]);
      if (!ok()) return;
      fc = r[0].data; fcErr = r[0].error; shifts = r[1].data || []; cos = r[2].data || []; budgets = r[3].data || []; sets = r[4].data || []; subs = r[5].data || []; marks = r[6].data || []; log = r[7].data || [];
      const ids = subs.map(s => s.last_entry_id).filter(Boolean);
      paid = ids.length ? (await safe(db().from('cash_entries').select('id,amount,currency,entry_date').in('id', ids))).data || [] : [];
      if (ok()) draw();
    }
    // Weekly billing and pay per client over the last four weeks, turned into a month
    function clients(){
      const M = {};
      shifts.filter(s => !s.owner && s.company_id).forEach(s => { const c = cos.find(x => x.id === s.company_id) || {}, h = s.work_seconds / 3600, m = M[s.company_id] || (M[s.company_id] = { id:s.company_id, name:c.name || 'Client', bill:0, pay:0 }); m.bill += h * +(s.bill_rate || c.bill_rate || 0); m.pay += h * +(s.pay_rate || 0); });
      return Object.values(M).map(m => Object.assign(m, { bill:m.bill * 52 / 48, pay:m.pay * 52 / 48 }));
    }
    function whatTab(){
      if (fcErr || !fc) return card('What if', '', failed(fcErr));
      const rate = +fc.egp_rate || 50, [y, m] = today().split('-').map(Number), key = n => { const d = new Date(y, m - 1 + n, 15); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
      const full = [key(-2), key(-1)], use = x => full.includes(String(x.month).slice(0, 7)) && !/^(savings|team profit|debt|purchases)$/i.test(x.category);
      const avg = kind => (fc.months || []).filter(x => x.kind === kind && use(x)).reduce((s, x) => s + +x.egp, 0) / 2;
      const inc = avg('income'), out = avg('expense'), list = clients(), lost = list.find(c => String(c.id) === sc.lose);
      const delta = ((+sc.add || 0) - (+sc.addCost || 0) - (lost ? lost.bill - lost.pay : 0)) * rate - (+sc.cost || 0);
      let a = 0, b = 0;
      const rows = [1, 2, 3, 4, 5, 6].map(n => { a += inc - out; b += inc - out + delta; return tr([esc(fmtDay(key(n) + '-15', { month:'short', year:'numeric' })), num(a), num(b), num(b - a)]); });
      return card('Change something', '', '<form class="px-form" id="l5What" novalidate>' + f('Lose a client', '<select name="lose">' + opt('', 'No', !sc.lose) + list.map(c => opt(c.id, c.name, sc.lose === String(c.id))).join('') + '</select>') +
          f('New client pays a month (USD)', '<input type="number" name="add" min="0" step="10" value="' + esc(sc.add || '') + '">') + f('New client costs a month (USD)', '<input type="number" name="addCost" min="0" step="10" value="' + esc(sc.addCost || '') + '">') +
          f('Extra cost a month (EGP)', '<input type="number" name="cost" step="100" value="' + esc(sc.cost || '') + '">') + '<div>' + btn('what', 'Show it') + '</div></form>') +
        '<div class="p-tiles r20-tiles"><div class="p-tile"><b>' + esc(egp(inc - out)) + '</b><span>left a month now</span></div><div class="p-tile"><b>' + esc(egp(inc - out + delta)) + '</b><span>left a month after the change</span></div></div>' +
        card('Six months', 'added up', table(['Month', 'As now', 'With the change', 'Difference'], rows) + '<p class="p-hint">As now is the average of your last two full months. A client is valued from the last four weeks of shifts. A guide, not a promise.</p>');
    }
    function budgetTab(){
      return card('Your limits now', plural(budgets.length, 'category', 'categories'), budgets.length ? table(['Category', 'A month'], budgets.map(b => tr([esc(b.category), num(b.monthly_egp)]))) +
          '<form class="px-form" id="l5Set" novalidate>' + f('Name for this set', '<input type="text" name="name" maxlength="40" list="l5SetNames" placeholder="Normal"><datalist id="l5SetNames"><option value="Normal"><option value="Ramadan"><option value="Travel"></datalist>') + '<div>' + btn('keep', 'Save as a set') + '</div></form>' : empty('No limits yet. Set them on the Cash page.')) +
        card('Saved sets', '', sets.length ? sets.map(s => '<div class="l5-item" data-id="' + s.id + '"><b dir="auto">' + esc(s.name) + '</b><small class="l5-sub" dir="auto">' + esc(s.rows.map(x => x.category + ' ' + Math.round(x.monthly_egp).toLocaleString('en-US')).join(' · ')) + '</small><span class="l5-tools">' + btn('apply', 'Use these limits') + btn('drop', 'Delete', true) + '</span></div>').join('') : empty('Save your normal month first, then change the limits for another kind of month and save that too.'));
    }
    function subsTab(){
      const last = id => (marks.find(x => x.subscription_id === id) || {}).last_used, idle = subs.filter(s => !last(s.id) || last(s.id) < ago(30));
      const differs = subs.map(s => ({ s, e:paid.find(p => p.id === s.last_entry_id) })).filter(x => x.e && x.e.currency === x.s.currency && Math.abs(+x.e.amount - +x.s.amount) > Math.max(0.5, +x.s.amount * 0.01));
      const row = s => '<div class="l5-item" data-id="' + s.id + '"><b dir="auto">' + esc(s.name) + ' · ' + esc(money(s.amount, s.currency)) + '</b><small class="l5-sub">' + esc(last(s.id) ? 'Last used ' + fmtDay(last(s.id), { month:'short', day:'numeric', year:'numeric' }) : 'Never marked as used') + '</small><span class="l5-tools">' + btn('used', 'I used it today', true) + '</span></div>';
      return card('Not used in 30 days', plural(idle.length, 'tool'), idle.length ? idle.map(row).join('') + '<p class="p-hint">The portal cannot see what you use. Mark a tool when you use it, and cancel what stays here.</p>' : empty('Every active tool was used in the last 30 days.')) +
        card('Used lately', '', subs.length > idle.length ? subs.filter(s => !idle.includes(s)).map(row).join('') : empty('Nothing yet.')) +
        card('Price changes', '', (differs.length ? differs.map(x => '<p>' + pill('Check', 'no') + ' <span dir="auto">' + esc(x.s.name + ': the last payment was ' + money(x.e.amount, x.e.currency) + ', the list says ' + money(x.s.amount, x.s.currency) + '.') + '</span></p>').join('') : '') +
          (log.length ? table(['Day', 'Tool', 'Was', 'Now'], log.map(l => tr([esc(fmtDay(l.changed_at, { month:'short', day:'numeric', year:'numeric' })), esc((subs.find(s => s.id === l.subscription_id) || {}).name || 'Paused tool'), esc(money(l.old_amount, l.old_currency)), esc(money(l.new_amount, l.new_currency))]))) : '') || empty('No price has changed yet. You get a bell when one does.'));
    }
    function draw(){ body.innerHTML = '<div class="px-tools l5-tabs">' + TABS.map(([k, l]) => btn('tab', l, tab !== k, ' data-t="' + k + '" aria-pressed="' + (tab === k) + '"')).join('') + '<a class="p-btn is-ghost" href="#subscriptions">Edit subscriptions</a></div>' + ({ what:whatTab, budget:budgetTab, subs:subsTab })[tab](); }
    body.addEventListener('submit', e => e.preventDefault());
    const rowsNow = () => budgets.map(b => ({ category:b.category, monthly_egp:+b.monthly_egp, alert_pct:+b.alert_pct }));
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5, row = b.closest('[data-id]'), id = row && +row.dataset.id;
      if (a === 'tab') { tab = b.dataset.t; draw(); }
      else if (a === 'what') { const m = $('l5What').elements; sc.lose = m.lose.value; sc.add = +m.add.value || 0; sc.addCost = +m.addCost.value || 0; sc.cost = +m.cost.value || 0; draw(); }
      else if (a === 'keep') {
        const name = $('l5Set').elements.name.value.trim(); if (!name) return toast('Give the set a name.');
        if (sets.some(s => s.name === name) && !(await ask('Replace the saved set with this name?'))) return;
        const r = await safe(db().from('budget_templates').upsert({ name, rows:rowsNow() }, { onConflict:'name' })); toast(r.error ? 'Couldn’t save that. Try again.' : 'Saved'); await load();
      }
      else if (a === 'drop') { if (!(await ask('Delete this set?'))) return; await safe(db().from('budget_templates').delete().eq('id', id)); await load(); }
      else if (a === 'apply') {
        const set = sets.find(s => s.id === id); if (!set) return;
        if (!(await ask('Change your monthly limits to this set? The limits you have now are kept as a set too.'))) return;
        if (budgets.length && set.name !== BEFORE) { const k = await safe(db().from('budget_templates').upsert({ name:BEFORE, rows:rowsNow() }, { onConflict:'name' })); if (k.error) return toast('Couldn’t save that. Try again.'); }
        const r = await safe(db().from('cash_budgets').upsert(set.rows.map(x => Object.assign({ updated_at:new Date().toISOString() }, x)), { onConflict:'category' }));
        if (r.error) return toast('Couldn’t save that. Try again.');
        const fr = $('cashFrame'); if (fr) fr.removeAttribute('src');
        toast('Limits changed'); await load();
      }
      else if (a === 'used') { const r = await safe(db().from('sub_marks').upsert({ subscription_id:id, last_used:today() }, { onConflict:'subscription_id' })); if (r.error) return toast('Couldn’t save that. Try again.'); await load(); }
    });
    await load();
  }};
})();
