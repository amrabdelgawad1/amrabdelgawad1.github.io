// Lane 5 batch 2: Net worth and plans, Amr only (#wealth). Private: owner-only tables.
//   Net worth   what you own and what you owe; today's totals are kept each time you change something.
//   Debt payoff how long your debts take with their minimum payments plus extra, highest rate first or smallest first.
//   Emergency   how many months of spending your emergency money covers, against your target.
//   Tax         a percent you choose of the income categories you choose, per quarter, against what you have set aside.
//               A planning aid, not tax advice.
// Database: money_items, money_snapshots, money_tax_moves, money_settings ('plan'); reads cash_entries and fx_rates.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, card, empty, failed, f, opt, table, tr, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (window.PortalUI) window.PortalUI.toast(t); };
  const ask = msg => window.PortalUI ? window.PortalUI.confirm({ msg }) : Promise.resolve(window.confirm(msg));
  const btn = (act, label, ghost, extra) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" data-l5="' + act + '"' + (extra || '') + '>' + label + '</button>';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const egp = n => (Math.round(n) < 0 ? '−' : '') + 'EGP ' + Math.abs(Math.round(n)).toLocaleString('en-US');
  const num = n => '<span class="l5-num">' + egp(n) + '</span>';
  const tile = (v, k) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + esc(k) + '</span></div>';

  // Month by month: interest, then the minimum on each debt, then everything left over on the first debt in the chosen order
  function payoff(debts, extra, how){
    const list = debts.map(d => ({ name:d.name, left:d.egp, rate:d.apr / 1200, min:d.min, done:0 })).filter(d => d.left > 0);
    list.sort((a, b) => how === 'rate' ? b.rate - a.rate || a.left - b.left : a.left - b.left || b.rate - a.rate);
    const budget = list.reduce((s, d) => s + d.min, 0) + extra;
    let month = 0, interest = 0;
    while (list.some(d => d.left > 0.5) && month < 600) {
      month++;
      list.forEach(d => { if (d.left > 0) { const i = d.left * d.rate; interest += i; d.left += i; } });
      let pot = budget;
      list.forEach(d => { const p = Math.min(d.min, d.left, pot); d.left -= p; pot -= p; });
      list.forEach(d => { const p = Math.min(d.left, pot); d.left -= p; pot -= p; });
      list.forEach(d => { if (d.left <= 0.5 && !d.done) d.done = month; });
    }
    return { months:list.some(d => d.left > 0.5) ? 0 : month, interest, list, budget };
  }
  const span = m => { const y = Math.floor(m / 12), r = m % 12; return (y ? y + (y === 1 ? ' year' : ' years') : '') + (y && r ? ' ' : '') + (r || !y ? r + (r === 1 ? ' month' : ' months') : ''); };

  V.wealth = { title:'Net worth and plans', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const outer = PX.page(el, 'Money', 'Net worth and plans', 'What you own and owe, paying off debts, your emergency money and tax set aside. Only you can see this.');
    outer.innerHTML = '<div class="l5"><p class="p-loading">Loading…</p></div>'; const body = outer.firstChild;
    const TABS = [['net', 'Net worth'], ['debt', 'Debt payoff'], ['fund', 'Emergency fund'], ['tax', 'Tax set-aside']];
    let tab = 'net', items = [], snaps = [], moves = [], E = [], rates = [], plan = { months:6, extra:0, percent:0, cats:[] }, edit = 0, year = today().slice(0, 4);
    const rateOn = d => { let r = 0; rates.forEach(x => { if (x.from_date <= d) r = +x.rate; }); return r || (rates[0] && +rates[0].rate) || 0; };
    const nowRate = () => rateOn(today());
    const inEgp = x => x.currency === 'USD' ? +x.amount * nowRate() : +x.amount;
    const entryEgp = e => e.currency === 'EGP' ? +e.amount : +e.amount * (+e.fx_rate || rateOn(e.entry_date));
    const sum = k => items.filter(x => x.kind === k).reduce((s, x) => s + inEgp(x), 0);
    async function load(){
      const all = async () => { const out = []; for (let from = 0; ; from += 1000) { const r = await safe(db().from('cash_entries').select('kind,entry_date,category,amount,currency,fx_rate,personal').order('entry_date', { ascending:false }).range(from, from + 999)); if (r.error) return r; out.push(...(r.data || [])); if (!r.data || r.data.length < 1000) return { data:out }; } };
      const r = await Promise.all([safe(db().from('money_items').select('*').order('name')), safe(db().from('money_snapshots').select('*').order('day', { ascending:false }).limit(60)),
        safe(db().from('money_tax_moves').select('*').order('day', { ascending:false })), all(), safe(db().from('fx_rates').select('from_date,rate').order('from_date')), safe(db().from('money_settings').select('*').eq('key', 'plan'))]);
      if (!ok()) return;
      if (r[0].error) { body.innerHTML = failed(r[0].error); return; }
      items = r[0].data || []; snaps = r[1].data || []; moves = r[2].data || []; E = r[3].data || []; rates = r[4].data || [];
      const p = (r[5].data || []).find(x => x.key === 'plan'); if (p) plan = Object.assign(plan, p.data);
      draw();
    }
    const savePlan = async () => { const r = await safe(db().from('money_settings').upsert({ key:'plan', data:plan, updated_at:new Date().toISOString() }, { onConflict:'key' })); toast(r.error ? 'Couldn’t save that. Try again.' : 'Saved'); };
    async function changed(){
      const r = await safe(db().from('money_items').select('*').order('name')); items = r.data || items;
      if (nowRate() || !items.some(x => x.currency === 'USD')) await safe(db().from('money_snapshots').upsert({ day:today(), assets_egp:Math.round(sum('asset') * 100) / 100, debts_egp:Math.round(sum('debt') * 100) / 100 }, { onConflict:'day' }));
      await load();
    }
    function netTab(){
      const x = items.find(i => i.id === edit) || { kind:'asset', name:'', amount:'', currency:'EGP', rate_apr:'', min_payment:'', emergency:false };
      const list = k => { const l = items.filter(i => i.kind === k); return l.length ? table(k === 'asset' ? ['Name', 'Amount', 'In pounds', ''] : ['Name', 'Amount', 'In pounds', 'Rate a year', 'Minimum a month', ''], l.map(i => {
        const tools = '<span class="l5-tools">' + btn('edit', 'Edit', true, ' data-id="' + i.id + '"') + btn('del', 'Delete', true, ' data-id="' + i.id + '"') + '</span>';
        const base = [esc(i.name) + (i.emergency ? '<small class="l5-sub">Emergency money</small>' : ''), esc((+i.amount).toLocaleString('en-US') + ' ' + i.currency), num(inEgp(i))];
        return tr(k === 'asset' ? base.concat([tools]) : base.concat([esc((+i.rate_apr) + '%'), esc((+i.min_payment).toLocaleString('en-US') + ' ' + i.currency), tools]));
      })) : empty('Nothing added yet.'); };
      const s = snaps.slice().reverse(), vals = s.map(v => v.assets_egp - v.debts_egp), lo = Math.min(0, ...vals), hi = Math.max(1, ...vals);
      const chart = s.length > 1 ? '<svg class="l5-spark" viewBox="0 0 600 140" role="img" aria-label="Net worth over time"><polyline fill="none" points="' + vals.map((v, i) => (10 + i * 580 / (s.length - 1)).toFixed(1) + ',' + (130 - (v - lo) / (hi - lo || 1) * 120).toFixed(1)).join(' ') + '"/></svg>' : '';
      return '<div class="p-tiles r20-tiles">' + tile(egp(sum('asset')), 'you own') + tile(egp(sum('debt')), 'you owe') + tile(egp(sum('asset') - sum('debt')), 'net worth') + '</div>' +
        card(edit ? 'Edit' : 'Add', '', '<form class="px-form" id="l5Item" novalidate>' + f('Kind', '<select name="kind">' + opt('asset', 'I own this', x.kind === 'asset') + opt('debt', 'I owe this', x.kind === 'debt') + '</select>') +
          f('Name', '<input type="text" name="name" maxlength="80" value="' + esc(x.name) + '">') + f('Amount', '<input type="number" name="amount" min="0" step="0.01" value="' + esc(x.amount) + '">') +
          f('Currency', '<select name="currency">' + opt('EGP', 'EGP', x.currency === 'EGP') + opt('USD', 'USD', x.currency === 'USD') + '</select>') +
          f('Interest a year % (debts)', '<input type="number" name="rate" min="0" max="500" step="0.01" value="' + esc(x.rate_apr) + '">') + f('Minimum a month (debts)', '<input type="number" name="min" min="0" step="0.01" value="' + esc(x.min_payment) + '">') +
          '<label class="l5-check px-wide"><input type="checkbox" name="emergency"' + (x.emergency ? ' checked' : '') + '> This is emergency money</label>' +
          '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide l5-tools">' + btn('save', 'Save') + (edit ? btn('cancel', 'Cancel', true) : '') + '</div></form>') +
        card('You own', '', list('asset')) + card('You owe', '', list('debt')) +
        card('Over time', '', s.length ? chart + table(['Day', 'Own', 'Owe', 'Net'], snaps.slice(0, 12).map(v => tr([esc(fmtDay(v.day, { month:'short', day:'numeric', year:'numeric' })), num(v.assets_egp), num(v.debts_egp), num(v.assets_egp - v.debts_egp)]))) : empty('History starts with your first entry.'));
    }
    function debtTab(){
      const debts = items.filter(i => i.kind === 'debt' && +i.amount > 0).map(i => ({ name:i.name, egp:inEgp(i), apr:+i.rate_apr, min:i.currency === 'USD' ? +i.min_payment * nowRate() : +i.min_payment }));
      if (!debts.length) return card('Debt payoff', '', empty('Add what you owe under Net worth first.'));
      const show = (title, p) => card(title, '', p.months ? '<div class="p-tiles r20-tiles">' + tile(span(p.months), 'to be debt free') + tile(egp(p.interest), 'interest on the way') + '</div>' +
        table(['Debt', 'Paid off after'], p.list.slice().sort((a, b) => a.done - b.done).map(d => tr([esc(d.name), esc(span(d.done))]))) : empty('These payments do not cover the interest. Pay more each month.'));
      return card('Extra each month', egp(payoff(debts, +plan.extra || 0, 'rate').budget) + ' a month in all', '<form class="px-form" id="l5Extra">' + f('Extra on top of the minimums (EGP)', '<input type="number" name="extra" min="0" step="100" value="' + esc(plan.extra || 0) + '">') + '<div>' + btn('extra', 'Work it out') + '</div></form>') +
        show('Highest interest first', payoff(debts, +plan.extra || 0, 'rate')) + show('Smallest debt first', payoff(debts, +plan.extra || 0, 'small'));
    }
    function fundTab(){
      const months = []; const d = new Date(today().slice(0, 7) + '-15T12:00'); for (let i = 1; i <= 3; i++) { d.setMonth(d.getMonth() - 1); months.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); }
      const spend = E.filter(e => e.kind === 'expense' && String(e.category).toLowerCase() !== 'savings' && months.includes(e.entry_date.slice(0, 7)));
      const used = new Set(spend.map(e => e.entry_date.slice(0, 7))).size, avg = used ? spend.reduce((s, e) => s + entryEgp(e), 0) / used : 0;
      const fund = items.filter(i => i.kind === 'asset' && i.emergency).reduce((s, i) => s + inEgp(i), 0), covered = avg ? fund / avg : 0, target = avg * (+plan.months || 0);
      return '<div class="p-tiles r20-tiles">' + tile(egp(fund), 'emergency money') + tile(avg ? egp(avg) : '–', 'spent in an average month') + tile(avg ? covered.toFixed(1) : '–', 'months covered') + tile(avg ? egp(Math.max(0, target - fund)) : '–', 'still to save') + '</div>' +
        card('Target', '', '<form class="px-form" id="l5Fund">' + f('Months you want covered', '<input type="number" name="months" min="1" max="36" value="' + esc(plan.months) + '">') + '<div>' + btn('months', 'Save') + '</div></form>' +
          (target ? '<progress class="l5-prog" max="' + Math.round(target) + '" value="' + Math.round(Math.min(fund, target)) + '" aria-label="Progress to the target"></progress>' : '') +
          '<p class="p-hint">The average uses your last three full months of expenses in Cash, without savings. Mark an entry under Net worth as emergency money to count it.</p>');
    }
    function taxTab(){
      const cats = [...new Set(E.filter(e => e.kind === 'income').map(e => e.category))].sort(), pct = +plan.percent || 0;
      const years = [...new Set(E.map(e => e.entry_date.slice(0, 4)).concat(moves.map(m => m.day.slice(0, 4)), today().slice(0, 4)))].sort().reverse();
      const rows = [1, 2, 3, 4].map(q => { const inQ = d => d.slice(0, 4) === year && Math.ceil(+d.slice(5, 7) / 3) === q;
        const income = E.filter(e => e.kind === 'income' && !e.personal && plan.cats.includes(e.category) && inQ(e.entry_date)).reduce((s, e) => s + entryEgp(e), 0);
        return { q, income, want:income * pct / 100, got:moves.filter(m => inQ(m.day)).reduce((s, m) => s + +m.amount_egp, 0) }; });
      const tot = k => rows.reduce((s, r) => s + r[k], 0);
      return card('What to count', '', '<form class="px-form" id="l5Tax">' + f('Percent to set aside', '<input type="number" name="percent" min="0" max="100" step="0.5" value="' + esc(pct) + '">') +
          '<fieldset class="px-wide l5-cats"><legend>Income categories of your company</legend>' + (cats.length ? cats.map(c => '<label class="l5-check"><input type="checkbox" name="cat" value="' + esc(c) + '"' + (plan.cats.includes(c) ? ' checked' : '') + '> ' + esc(c) + '</label>').join('') : empty('No income in Cash yet.')) + '</fieldset><div class="px-wide">' + btn('tax', 'Save') + '</div></form>') +
        card('Per quarter', 'EGP', '<div class="px-tools"><select id="l5Year" aria-label="Year">' + years.map(y => opt(y, y, y === year)).join('') + '</select></div>' +
          table(['Quarter', 'Income counted', 'To set aside', 'Set aside', 'Still needed'], rows.map(r => tr(['Q' + r.q, num(r.income), num(r.want), num(r.got), num(r.want - r.got)])).concat([tr(['<b>Total</b>', num(tot('income')), num(tot('want')), num(tot('got')), num(tot('want') - tot('got'))])])) +
          '<p class="p-hint">A planning aid with your own percent, not tax advice. Personal entries are not counted.</p>') +
        card('Money set aside', '', '<form class="px-form" id="l5Move">' + f('Day', '<input type="date" name="day" value="' + today() + '">') + f('Amount in pounds (minus to take back)', '<input type="number" name="amount" step="0.01">') + f('Note', '<input type="text" name="note" maxlength="200">') + '<div>' + btn('move', 'Add') + '</div></form>' +
          (moves.length ? table(['Day', 'Amount', 'Note', ''], moves.slice(0, 30).map(m => tr([esc(fmtDay(m.day, { month:'short', day:'numeric', year:'numeric' })), num(+m.amount_egp), esc(m.note), btn('delmove', 'Delete', true, ' data-id="' + m.id + '"')]))) : empty('Nothing set aside yet.')));
    }
    function draw(){ body.innerHTML = '<div class="px-tools l5-tabs">' + TABS.map(([k, l]) => btn('tab', l, tab !== k, ' data-t="' + k + '" aria-pressed="' + (tab === k) + '"')).join('') + '</div>' + ({ net:netTab, debt:debtTab, fund:fundTab, tax:taxTab })[tab](); }
    body.addEventListener('submit', e => e.preventDefault());
    body.addEventListener('change', e => { if (e.target.id === 'l5Year') { year = e.target.value; draw(); } });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5, id = +b.dataset.id;
      if (a === 'tab') { tab = b.dataset.t; draw(); }
      else if (a === 'edit') { edit = id; draw(); $('l5Item').scrollIntoView({ block:'start' }); }
      else if (a === 'cancel') { edit = 0; draw(); }
      else if (a === 'save') {
        const m = $('l5Item').elements, row = { kind:m.kind.value, name:m.name.value.trim(), amount:+m.amount.value, currency:m.currency.value, rate_apr:+m.rate.value || 0, min_payment:+m.min.value || 0, emergency:m.emergency.checked && m.kind.value === 'asset', updated_at:new Date().toISOString() };
        if (!row.name || m.amount.value === '' || !(row.amount >= 0)) { $('l5Err').textContent = 'Give it a name and an amount.'; return; }
        const r = await safe(edit ? db().from('money_items').update(row).eq('id', edit) : db().from('money_items').insert(row));
        if (r.error) { $('l5Err').textContent = 'Couldn’t save it. Try again.'; return; }
        edit = 0; await changed();
      }
      else if (a === 'del') { if (!(await ask('Delete this entry?'))) return; await safe(db().from('money_items').delete().eq('id', id)); edit = 0; await changed(); }
      else if (a === 'extra') { plan.extra = Math.max(0, +$('l5Extra').elements.extra.value || 0); await savePlan(); draw(); }
      else if (a === 'months') { plan.months = Math.min(36, Math.max(1, Math.round(+$('l5Fund').elements.months.value || 6))); await savePlan(); draw(); }
      else if (a === 'tax') { plan.percent = Math.min(100, Math.max(0, +$('l5Tax').elements.percent.value || 0)); plan.cats = [...body.querySelectorAll('#l5Tax input[name=cat]:checked')].map(x => x.value); await savePlan(); draw(); }
      else if (a === 'move') {
        const m = $('l5Move').elements, amount = +m.amount.value; if (!amount || !m.day.value) return toast('Give a day and an amount.');
        const r = await safe(db().from('money_tax_moves').insert({ day:m.day.value, amount_egp:amount, note:m.note.value.trim() })); if (r.error) return toast('Couldn’t save that. Try again.'); await load();
      }
      else if (a === 'delmove') { if (!(await ask('Delete this entry?'))) return; await safe(db().from('money_tax_moves').delete().eq('id', id)); await load(); }
    });
    await load();
  }};
})();
