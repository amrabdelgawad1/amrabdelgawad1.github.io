// Lane 5 batch 1: Money tools, Amr only (#moneytools). Extra pages next to Cash; the Cash page and its charts are not changed.
//   Import       a bank statement CSV: pick the columns, check the rows, save them as Cash entries. Categories are guessed from
//                your rules and your past entries; rows already in Cash (same day, amount and kind) start unticked.
//   Rules        "a title containing this goes to that category". Learned from import fixes and from category edits in Cash.
//   Split        one expense into several categories (portal_cash_split).
//   Calendar     money in and out by day: saved entries plus the dated items of the 90-day forecast.
//   Profit       profit and loss per month and per year, counted the same way as the Cash totals, in pounds.
//   Business     business and personal side by side, from the Personal tick on each entry.
// Database: cash_entries, cash_rules, fx_rates, shifts; portal_cash_split, portal_cash_forecast_90.
(function(){
  'use strict';
  const PX = window.PX, U = window.L5Util; if (!PX || !U) return;
  const { T, $, esc, safe, card, empty, failed, f, opt, table, tr, fmtDay, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const { btn, ask, toast, download } = U;
  const pad = n => String(n).padStart(2, '0');
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const egp = n => (Math.round(n) < 0 ? '−' : '') + 'EGP ' + Math.abs(Math.round(n)).toLocaleString('en-US');
  const short = n => { const a = Math.abs(n); return a >= 1000 ? Math.round(a / 100) / 10 + 'k' : String(Math.round(a)); };
  const low = s => String(s || '').trim().toLowerCase();
  // Same key as the database's private.cash_rule_key()
  const ruleKey = s => String(s || '').toLowerCase().replace(/[0-9!-\/:-@\[-`{-~]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
  const CATS = { income:['Own work', 'Team profit', 'Deal income', 'Salary', 'Hourly work', 'Project', 'Client', 'Other'], expense:['Subscriptions', 'Software', 'Equipment', 'Team', 'Commissions', 'Transport', 'Savings', 'Other'] };
  const WORDS = [['Subscriptions', /netflix|spotify|youtube|claude|openai|chatgpt|google one|icloud|apple\.com|subscription/i], ['Software', /github|supabase|cloudflare|vercel|adobe|canva|zoom|namecheap|godaddy|domain/i],
    ['Transport', /uber|careem|indrive|didi|taxi|fuel|petrol|metro/i], ['Equipment', /amazon|noon|jumia|computer|keyboard|headset/i]];
  const redrawCash = () => { const fr = $('cashFrame'); if (fr) fr.removeAttribute('src'); };   // Cash loads fresh the next time it opens

  async function all(tbl, cols, by){
    const out = [];
    for (let from = 0; ; from += 1000) {
      const r = await safe(db().from(tbl).select(cols).order(by, { ascending:false }).range(from, from + 999));
      if (r.error) return r;
      out.push(...(r.data || []));
      if (!r.data || r.data.length < 1000) return { data:out };
    }
  }
  let rates = [];
  const rateOn = d => { let r = null; rates.forEach(x => { if (x.from_date <= d) r = +x.rate; }); return r || (rates[0] && +rates[0].rate) || 0; };
  const egpOf = e => e.currency === 'EGP' ? +e.amount : +e.amount * (+e.fx_rate || rateOn(e.entry_date));
  const addDays = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
  // A spread project counts day by day, as Cash does
  const parts = e => {
    if (!(e.spread && e.period_start && e.period_end)) return [[e.entry_date.slice(0, 7), 1]];
    const days = []; for (let d = e.period_start; d <= e.period_end && days.length < 1000; d = addDays(d, 1)) days.push(d.slice(0, 7));
    return [...new Set(days)].map(m => [m, days.filter(x => x === m).length / days.length]);
  };

  function parseCsv(text){
    text = String(text).replace(/^﻿/, '');
    const first = text.split(/\r?\n/)[0] || '', sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && !cell) q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
      else cell += c;
    }
    row.push(cell); if (row.some(x => x.trim())) rows.push(row);
    return rows;
  }
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function parseDate(s, dayFirst){
    s = String(s || '').trim().replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660);
    let m, y, mo, d;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) { y = +m[3]; d = +m[dayFirst ? 1 : 2]; mo = +m[dayFirst ? 2 : 1]; }
    else if ((m = s.match(/^(\d{1,2})[- ]([A-Za-z]{3})[A-Za-z]*[- ,]+(\d{2,4})/))) { y = +m[3]; d = +m[1]; mo = MONTHS.indexOf(m[2].toLowerCase()) + 1; }
    else if ((m = s.match(/^([A-Za-z]{3})[A-Za-z]*\.? (\d{1,2}),? (\d{4})/))) { y = +m[3]; d = +m[2]; mo = MONTHS.indexOf(m[1].toLowerCase()) + 1; }
    else return '';
    if (y < 100) y += 2000;
    const x = new Date(y, mo - 1, d);
    return x.getFullYear() === y && x.getMonth() === mo - 1 && x.getDate() === d ? y + '-' + pad(mo) + '-' + pad(d) : '';
  }
  function parseAmount(s){
    s = String(s || '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).trim();
    const neg = /^\(.*\)$/.test(s) || /-|−|\bDR\b/i.test(s);
    const n = parseFloat(s.replace(/[^0-9.,]/g, '').replace(/,(\d{2})$/, '.$1').replace(/,/g, ''));
    return isNaN(n) ? NaN : neg ? -n : n;
  }

  V.moneytools = { title:'Money tools', sec:'owner', async open(el, ok){
    if (U.ownerOnly(el)) return;
    const body = U.boxIn(PX.page(el, 'Money', 'Money tools', 'Import a bank statement, split expenses, and see profit and cash by month. The Cash page stays as it is.'));
    const TABS = [['import', 'Import'], ['rules', 'Rules'], ['split', 'Split'], ['cal', 'Calendar'], ['pl', 'Profit and loss'], ['bp', 'Business and personal']];
    let tab = TABS.some(t => t[0] === location.hash.split('/')[1]) ? location.hash.split('/')[1] : 'import';
    let E = [], R = [], S = [], F = [];
    let csv = null, rows = null, month = today().slice(0, 7), pickDay = '', year = today().slice(0, 4), parts2 = null, splitId = 0;
    async function load(){
      const [e, r, x, s, fc] = await Promise.all([all('cash_entries', '*', 'entry_date'), safe(db().from('cash_rules').select('*').order('match')), safe(db().from('fx_rates').select('from_date,rate').order('from_date')),
        all('shifts', 'shift_date,work_seconds,pay_rate,bill_rate,owner,pay_type,client_fx', 'shift_date'), safe(db().rpc('portal_cash_forecast_90'))]);
      if (!ok()) return;
      if (e.error || r.error) { body.innerHTML = failed(e.error || r.error); return; }
      E = e.data || []; R = r.data || []; rates = x.data || []; S = s.data || []; F = (fc.data && fc.data.items) || []; draw();
    }
    const catList = () => [...new Set(CATS.expense.concat(CATS.income, E.map(x => x.category), R.map(x => x.category)))].sort();
    function guess(title, kind){
      const k = ruleKey(title);
      const rule = R.filter(r => r.kind === kind && k.includes(r.match)).sort((a, b) => b.match.length - a.match.length)[0];
      if (rule) return rule.category;
      const past = k && E.find(x => x.kind === kind && ruleKey(x.title) === k);
      if (past) return past.category;
      const w = kind === 'expense' && WORDS.find(x => x[1].test(title));
      return w ? w[0] : 'Other';
    }
    async function learn(list){
      for (const x of list) {
        const match = ruleKey(x.match); if (match.length < 2) continue;
        const have = R.find(r => r.kind === x.kind && r.match === match);
        await safe(db().from('cash_rules').upsert({ kind:x.kind, match, category:x.category, hits:have ? have.hits + 1 : 1, updated_at:new Date().toISOString() }, { onConflict:'kind,match' }));
      }
    }
    // ---------- import ----------
    function mapping(){
      const head = csv.rows[0], cols = sel => '<option value="-1">Not used</option>' + head.map((h, i) => opt(i, h || 'Column ' + (i + 1), sel === i)).join('');
      return '<form class="px-form" id="l5Map" novalidate>' + f('Date column', '<select name="date">' + cols(csv.date) + '</select>') + f('Description column', '<select name="title">' + cols(csv.title) + '</select>') +
        f('Amount column (minus means money out)', '<select name="amount">' + cols(csv.amount) + '</select>') + f('Money out column', '<select name="debit">' + cols(csv.debit) + '</select>') + f('Money in column', '<select name="credit">' + cols(csv.credit) + '</select>') +
        f('Currency', '<select name="currency">' + opt('EGP', 'EGP', csv.currency === 'EGP') + opt('USD', 'USD', csv.currency === 'USD') + '</select>') +
        f('Date order', '<select name="order">' + opt('dmy', 'Day first (31/12/2026)', csv.dayFirst) + opt('mdy', 'Month first (12/31/2026)', !csv.dayFirst) + '</select>') +
        '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide">' + btn('read', 'Check the rows') + '</div></form>';
    }
    function preview(){
      const on = rows.filter(r => r.on).length;
      return '<datalist id="l5Cats">' + catList().map(c => '<option value="' + esc(c) + '"></option>').join('') + '</datalist>' +
        '<p class="p-hint">' + esc(plural(rows.length, 'row') + ' read. Rows that look already saved start unticked.') + '</p><div class="l5-rows">' +
        rows.map((r, i) => '<div class="l5-item l5-imp" data-i="' + i + '"><label class="l5-check"><input type="checkbox" name="on"' + (r.on ? ' checked' : '') + '> <span><b dir="auto">' + esc(r.title) + '</b><small class="l5-sub">' + esc(fmtDay(r.date, { month:'short', day:'numeric', year:'numeric' }) + (r.dup ? ' · already saved?' : '')) + '</small></span></label>' +
          '<span class="l5-amt ' + (r.kind === 'income' ? 'is-in' : 'is-out') + '">' + esc((r.kind === 'income' ? '+' : '−') + r.amount.toLocaleString('en-US') + ' ' + csv.currency) + '</span>' +
          '<input type="text" name="cat" list="l5Cats" maxlength="40" value="' + esc(r.category) + '" aria-label="Category"><label class="l5-check"><input type="checkbox" name="personal"' + (r.personal ? ' checked' : '') + '> Personal</label></div>').join('') +
        '</div><p class="l5-err" id="l5SaveErr" role="alert"></p><div class="l5-tools">' + btn('save', 'Save ticked rows to Cash') + btn('clear', 'Start again', true) + '<span class="p-hint">' + esc(plural(on, 'row') + ' ticked') + '</span></div>';
    }
    const importTab = () => card('Bank statement', '', rows ? preview() : '<label class="sc-f">CSV file from your bank<input type="file" id="l5File" accept=".csv,text/csv"></label>' + (csv ? mapping() : '<p class="p-hint">The file is read on this device. Only the rows you tick are saved.</p>'));
    function readRows(){
      const m = $('l5Map').elements, err = t => { $('l5Err').textContent = t; };
      ['date', 'title', 'amount', 'debit', 'credit'].forEach(k => { csv[k] = +m[k].value; });
      csv.currency = m.currency.value; csv.dayFirst = m.order.value === 'dmy';
      if (csv.date < 0 || csv.title < 0 || (csv.amount < 0 && csv.debit < 0 && csv.credit < 0)) return err('Pick the date, description and amount columns.');
      const seen = {}; E.forEach(e => { const k = e.entry_date + '|' + e.kind + '|' + (+e.amount).toFixed(2) + '|' + e.currency; seen[k] = (seen[k] || 0) + 1; });
      const out = [];
      csv.rows.slice(1).forEach(c => {
        const date = parseDate(c[csv.date], csv.dayFirst), title = String(c[csv.title] || '').trim().replace(/\s+/g, ' ').slice(0, 120);
        let n = csv.amount >= 0 ? parseAmount(c[csv.amount]) : NaN;
        if (isNaN(n)) { const d = csv.debit >= 0 ? parseAmount(c[csv.debit]) : NaN, cr = csv.credit >= 0 ? parseAmount(c[csv.credit]) : NaN; n = d ? -Math.abs(d) : cr ? Math.abs(cr) : NaN; }
        if (!date || !title || !n) return;
        const kind = n > 0 ? 'income' : 'expense', amount = Math.round(Math.abs(n) * 100) / 100, k = date + '|' + kind + '|' + amount.toFixed(2) + '|' + csv.currency;
        const dup = seen[k] > 0; if (dup) seen[k]--;
        const category = guess(title, kind);
        out.push({ date, title, kind, amount, category, was:category, personal:false, dup, on:!dup });
      });
      if (!out.length) return err('No rows could be read. Check the columns and the date order.');
      if (out.length > 500) return err('That file has more than 500 rows. Export a shorter period.');
      rows = out; draw();
    }
    async function saveRows(b){
      const err = t => { $('l5SaveErr').textContent = t; }, pick = rows.filter(r => r.on);
      if (!pick.length) return err('Tick at least one row.');
      if (csv.currency === 'EGP' && pick.some(r => !rateOn(r.date))) return err('There is no dollar rate saved yet. Open Cash once, then try again.');
      b.disabled = true;
      const list = pick.map(r => ({ kind:r.kind, entry_date:r.date, title:r.title, category:r.category.trim() || 'Other', amount:r.amount, currency:csv.currency, fx_rate:rateOn(r.date) || null, settled:true, settled_at:r.date + 'T12:00:00Z', personal:r.personal }));
      const res = await safe(db().from('cash_entries').insert(list));
      if (res.error) { b.disabled = false; return err('Couldn’t save the rows. Nothing was added.'); }
      await learn(pick.filter(r => r.category.trim() && r.category.trim() !== r.was).map(r => ({ kind:r.kind, match:r.title, category:r.category.trim() })));
      toast('Saved to Cash'); redrawCash(); rows = null; csv = null; await load();
    }
    // ---------- rules ----------
    const rulesTab = () => card('Category rules', '', '<form class="px-form" id="l5Rule" novalidate>' + f('When the title contains', '<input type="text" name="match" maxlength="60">') +
      f('Money', '<select name="kind">' + opt('expense', 'Expense') + opt('income', 'Income') + '</select>') + f('Use this category', '<input type="text" name="category" maxlength="40">') +
      '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide">' + btn('addrule', 'Save rule') + '</div></form>' +
      (R.length ? table(['Title contains', 'Money', 'Category', 'Used', ''], R.map(r => tr([esc(r.match), r.kind === 'income' ? 'Income' : 'Expense', esc(r.category), String(r.hits), btn('delrule', 'Delete', true, ' data-id="' + r.id + '"')]))) : empty('No rules yet. They appear when you fix a category.')));
    // ---------- split ----------
    const splittable = () => E.filter(e => e.kind === 'expense' && !e.spread && !/^Deal ID /.test(e.note || '') && low(e.category) !== 'commissions').slice(0, 150);
    function splitTab(){
      const list = splittable(), e = list.find(x => x.id === splitId);
      return card('Split one expense', '', '<label class="sc-f">Expense<select id="l5Exp"><option value="">Pick an expense</option>' + list.map(x => opt(x.id, fmtDay(x.entry_date, { month:'short', day:'numeric' }) + ' · ' + x.title + ' · ' + (+x.amount).toLocaleString('en-US') + ' ' + x.currency, x.id === splitId)).join('') + '</select></label>' +
        (e ? '<datalist id="l5Cats">' + catList().map(c => '<option value="' + esc(c) + '"></option>').join('') + '</datalist>' + parts2.map((p, i) => '<div class="px-form l5-part" data-i="' + i + '">' + f('Category', '<input type="text" name="category" list="l5Cats" maxlength="40" value="' + esc(p.category) + '">') +
          f('Amount', '<input type="number" name="amount" min="0" step="0.01" value="' + esc(p.amount) + '">') + '</div>').join('') +
          '<p class="p-hint" id="l5Left"></p><p class="l5-err" id="l5Err" role="alert"></p><div class="l5-tools">' + btn('addpart', '+ Add a part', true) + btn('split', 'Split it') + '</div>' : ''));
    }
    const left = () => { const e = E.find(x => x.id === splitId), n = $('l5Left'); if (!e || !n) return; const rest = Math.round((+e.amount - parts2.reduce((a, p) => a + (+p.amount || 0), 0)) * 100) / 100; n.textContent = 'Left to place: ' + rest.toLocaleString('en-US') + ' ' + e.currency; };
    // ---------- calendar ----------
    function calTab(){
      const by = {}, add = (d, dir, v, what) => { if (d.slice(0, 7) !== month) return; (by[d] = by[d] || []).push({ dir, v, what }); };
      E.forEach(e => add(e.entry_date, e.kind === 'income' ? 'in' : 'out', egpOf(e), e.title + (e.settled ? '' : ' (expected)')));
      F.filter(x => x.src !== 'recurring' || !E.some(e => e.title === x.what && e.entry_date.slice(0, 7) === x.d.slice(0, 7))).forEach(x => add(x.d, x.dir, +x.egp, x.what + ' (forecast)'));
      const [y, m] = month.split('-').map(Number), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), sum = (l, d) => l.filter(x => x.dir === d).reduce((a, x) => a + x.v, 0);
      const flat = Object.values(by).flat(), cells = [];
      for (let i = 0; i < lead; i++) cells.push('<span class="l5-day is-blank"></span>');
      for (let d = 1; d <= n; d++) {
        const k = month + '-' + pad(d), l = by[k] || [], i = sum(l, 'in'), o = sum(l, 'out');
        cells.push('<button type="button" class="l5-day' + (k === today() ? ' is-today' : '') + (k === pickDay ? ' is-on' : '') + '" data-l5="day" data-d="' + k + '" aria-label="' + esc(fmtDay(k, { month:'long', day:'numeric' }) + ': in ' + egp(i) + ', out ' + egp(o)) + '"><b>' + d + '</b>' + (i ? '<span class="is-in">+' + short(i) + '</span>' : '') + (o ? '<span class="is-out">−' + short(o) + '</span>' : '') + '</button>');
      }
      const sel = by[pickDay] || [];
      return card('Cash flow calendar', '', '<div class="px-tools">' + btn('prev', '‹', true, ' aria-label="Earlier month"') + '<b>' + esc(fmtDay(month + '-01', { month:'long', year:'numeric' })) + '</b>' + btn('next', '›', true, ' aria-label="Later month"') + '</div>' +
        '<p class="p-hint">' + esc('In ' + egp(sum(flat, 'in')) + ' · Out ' + egp(sum(flat, 'out'))) + '</p><div class="l5-cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => '<span class="l5-dow">' + d + '</span>').join('') + cells.join('') + '</div>' +
        (pickDay.slice(0, 7) === month ? '<h3>' + esc(fmtDay(pickDay, { weekday:'long', month:'long', day:'numeric' })) + '</h3>' + (sel.length ? table(['What', 'In', 'Out'], sel.map(x => tr([esc(x.what), x.dir === 'in' ? egp(x.v) : '', x.dir === 'out' ? egp(x.v) : '']))) : empty('Nothing on this day.')) : '<p class="p-hint">Tap a day to see what is on it.</p>'));
    }
    // ---------- profit and loss ----------
    function months(){
      const M = {}, at = k => M[k] || (M[k] = { own:0, team:0, income:0, expense:0, savings:0, bi:0, be:0, pi:0, pe:0 });
      E.forEach(e => parts(e).forEach(([m, share]) => {
        const v = egpOf(e) * share, b = at(m), c = low(e.category), who = e.personal ? 'p' : 'b';
        if (e.kind === 'expense') { if (c === 'savings') b.savings += v; else { b.expense += v; b[who + 'e'] += v; } }
        else { if (c === 'own work') b.own += v; else if (c === 'team profit') b.team += v; else b.income += v; b[who + 'i'] += v; }
      }));
      S.forEach(s => {
        if (s.bill_rate == null) return;
        const h = s.work_seconds / 3600, rate = +s.client_fx || rateOn(s.shift_date), m = s.shift_date.slice(0, 7);
        if (s.owner) { const v = h * s.bill_rate * rate; at(m).own += v; at(m).bi += v; }
        else if (s.pay_type !== 'commission' && s.shift_date >= '2026-11-17') { const v = h * (s.bill_rate - s.pay_rate) * rate; at(m).team += v; at(m).bi += v; }
      });
      return M;
    }
    const net = x => x.own + x.team + x.income - x.expense;
    const total = list => list.reduce((a, x) => { Object.keys(x).forEach(k => { a[k] = (a[k] || 0) + x[k]; }); return a; }, { own:0, team:0, income:0, expense:0, savings:0, bi:0, be:0, pi:0, pe:0 });
    const yearPick = M => { const ys = [...new Set(Object.keys(M).map(k => k.slice(0, 4)).concat(today().slice(0, 4)))].sort().reverse(); return '<select id="l5Year" aria-label="Year">' + ys.map(y => opt(y, y, y === year)).join('') + '</select>'; };
    const monthName = k => fmtDay(k + '-01', { month:'short', year:'numeric' });
    const money = (v, neg) => '<span class="l5-num' + (neg && v < 0 ? ' is-out' : '') + '">' + egp(v) + '</span>';
    function plTab(){
      const M = months(), keys = Object.keys(M).filter(k => k.startsWith(year)).sort(), ys = [...new Set(Object.keys(M).map(k => k.slice(0, 4)))].sort().reverse();
      const line = (name, x) => tr([esc(name), money(x.own), money(x.team), money(x.income), money(x.expense), '<b>' + money(net(x), true) + '</b>']);
      const heads = ['Own work', 'Team profit', 'Other income', 'Expenses', 'Profit'];
      return card('Per month', 'EGP', '<div class="px-tools">' + yearPick(M) + btn('plcsv', 'Download CSV', true) + '</div>' +
        (keys.length ? table(['Month'].concat(heads), keys.map(k => line(monthName(k), M[k])).concat([line('Total', total(keys.map(k => M[k])))])) : empty('Nothing in that year.')) +
        '<p class="p-hint">Counted like the Cash totals: savings are money set aside, so they do not lower profit. Expected entries are included.</p>') +
        card('Per year', 'EGP', ys.length ? table(['Year'].concat(heads), ys.map(y => line(y, total(Object.keys(M).filter(k => k.startsWith(y)).map(k => M[k]))))) : empty('Nothing yet.'));
    }
    function bpTab(){
      const M = months(), keys = Object.keys(M).filter(k => k.startsWith(year)).sort(), t = total(keys.map(k => M[k]));
      const cats = personal => { const by = {}; E.filter(e => e.kind === 'expense' && low(e.category) !== 'savings' && !!e.personal === personal).forEach(e => parts(e).forEach(([m, share]) => { if (m.startsWith(year)) by[e.category] = (by[e.category] || 0) + egpOf(e) * share; }));
        const list = Object.entries(by).sort((a, b) => b[1] - a[1]); return list.length ? table(['Category', 'Spent'], list.map(([c, v]) => tr([esc(c), money(v)]))) : empty('Nothing yet.'); };
      const line = (name, x) => tr([esc(name), money(x.bi), money(x.be), '<b>' + money(x.bi - x.be, true) + '</b>', money(x.pi), money(x.pe), '<b>' + money(x.pi - x.pe, true) + '</b>']);
      return card('Business and personal', 'EGP', '<div class="px-tools">' + yearPick(M) + '</div>' + (keys.length ? table(['Month', 'Business in', 'Business out', 'Business left', 'Personal in', 'Personal out', 'Personal left'], keys.map(k => line(monthName(k), M[k])).concat([line('Total', t)])) : empty('Nothing in that year.')) +
        '<p class="p-hint">An entry is personal when its Personal box is ticked in Cash.</p>') + card('Business spending', year, cats(false)) + card('Personal spending', year, cats(true));
    }
    function draw(){
      body.innerHTML = '<div class="px-tools l5-tabs">' + TABS.map(([k, l]) => btn('tab', l, tab !== k, ' data-t="' + k + '" aria-pressed="' + (tab === k) + '"')).join('') + '</div>' +
        ({ import:importTab, rules:rulesTab, split:splitTab, cal:calTab, pl:plTab, bp:bpTab })[tab]();
      if (tab === 'split') left();
    }
    body.addEventListener('change', e => {
      const t = e.target, row = t.closest('.l5-imp');
      if (t.id === 'l5File') {
        const file = t.files && t.files[0]; if (!file) return;
        if (file.size > 2e6) return toast('That file is too big. Export a shorter period.');
        file.text().then(text => {
          const data = parseCsv(text); if (data.length < 2) return toast('No rows found in that file.');
          const h = data[0].map(x => low(x)), find = re => h.findIndex(x => re.test(x));
          const debit = find(/debit|withdraw|money out|paid out|مدين|سحب/), credit = find(/credit|deposit|money in|paid in|دائن|إيداع/);
          csv = { rows:data, date:find(/date|تاريخ/), title:find(/desc|details|narrat|payee|merchant|reference|البيان|الوصف/), amount:find(/^(amount|value|المبلغ)|amount/), debit, credit, currency:'EGP', dayFirst:true };
          if (debit >= 0 && credit >= 0 && (csv.amount === debit || csv.amount === credit)) csv.amount = -1;
          draw();
        });
      }
      else if (row) { const r = rows[+row.dataset.i]; if (t.name === 'on') r.on = t.checked; if (t.name === 'cat') r.category = t.value; if (t.name === 'personal') r.personal = t.checked; }
      else if (t.id === 'l5Exp') { splitId = +t.value; const x = E.find(y => y.id === splitId); parts2 = x ? [{ category:x.category, amount:'' }, { category:'', amount:'' }] : null; draw(); }
      else if (t.id === 'l5Year') { year = t.value; draw(); }
    });
    body.addEventListener('input', e => { const p = e.target.closest('.l5-part'); if (p) { parts2[+p.dataset.i][e.target.name] = e.target.value; left(); } });
    body.addEventListener('submit', e => e.preventDefault());
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5;
      if (a === 'tab') { tab = b.dataset.t; draw(); }
      else if (a === 'read') readRows();
      else if (a === 'clear') { rows = null; csv = null; draw(); }
      else if (a === 'save') await saveRows(b);
      else if (a === 'addrule') {
        const m = $('l5Rule').elements, match = ruleKey(m.match.value), category = m.category.value.trim();
        if (match.length < 2 || !category) { $('l5Err').textContent = 'Type at least 2 letters and a category.'; return; }
        await learn([{ kind:m.kind.value, match, category }]); await load();
      }
      else if (a === 'delrule') { await safe(db().from('cash_rules').delete().eq('id', +b.dataset.id)); await load(); }
      else if (a === 'addpart') { if (parts2.length < 10) parts2.push({ category:'', amount:'' }); draw(); }
      else if (a === 'split') {
        const x = E.find(y => y.id === splitId), err = t => { $('l5Err').textContent = t; };
        const list = parts2.filter(p => p.category.trim() || +p.amount).map(p => ({ category:p.category.trim(), amount:Math.round((+p.amount || 0) * 100) / 100 }));
        if (list.length < 2 || list.some(p => !p.category || !(p.amount > 0))) return err('Give at least two parts a category and an amount.');
        if (Math.round(list.reduce((s, p) => s + p.amount, 0) * 100) !== Math.round(x.amount * 100)) return err('The parts must add up to the full amount.');
        if (!(await ask('Split this expense into ' + list.length + ' lines in Cash?'))) return;
        const r = await safe(db().rpc('portal_cash_split', { p_id:splitId, p_parts:list }));
        if (r.error) return err(PX.errText(r, 'Couldn’t split it. Try again.'));
        toast('Split'); redrawCash(); splitId = 0; parts2 = null; await load();
      }
      else if (a === 'prev' || a === 'next') { const [y, m] = month.split('-').map(Number), d = new Date(y, m - 1 + (a === 'next' ? 1 : -1), 1); month = d.getFullYear() + '-' + pad(d.getMonth() + 1); pickDay = ''; draw(); }
      else if (a === 'day') { pickDay = b.dataset.d; draw(); }
      else if (a === 'plcsv') { const M = months(); download('profit-and-loss-' + year + '.csv', [['Month', 'Own work EGP', 'Team profit EGP', 'Other income EGP', 'Expenses EGP', 'Profit EGP']].concat(Object.keys(M).filter(k => k.startsWith(year)).sort().map(k => [k, M[k].own, M[k].team, M[k].income, M[k].expense, net(M[k])].map((v, i) => i ? v.toFixed(2) : v)))); }
    });
    await load();
  }};
})();
