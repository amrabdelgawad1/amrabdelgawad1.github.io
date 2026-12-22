// Lane 5 batch 3: Cash insights, Amr only (#cashinsights). New pages beside Cash; the Cash page and its charts are not changed.
//   This month   what happened, in plain sentences worked out from your entries.
//   Savings      share of income kept, month by month.
//   Sources      where income came from over 12 months.
//   Dollar rate  the EGP rate over time.
//   Late money   what a late payment gained or lost because the rate moved between the due day and the paid day.
//   Year end     one zip for your accountant: entries, totals, invoices and receipts.
// Reads cash_entries, fx_rates, invoices, invoice_payments, companies and the receipts bucket. Writes nothing.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, card, empty, failed, opt, table, tr, fmtDay, usd, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const btn = (act, label, ghost, extra) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" data-l5="' + act + '"' + (extra || '') + '>' + label + '</button>';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const egp = n => (Math.round(n) < 0 ? '−' : '') + 'EGP ' + Math.abs(Math.round(n)).toLocaleString('en-US');
  const num = n => '<span class="l5-num">' + egp(n) + '</span>';
  const monthName = (k, o) => fmtDay(k + '-15', o || { month:'short', year:'numeric' });
  const lastMonths = n => { const out = [], d = new Date(today().slice(0, 7) + '-15T12:00'); for (let i = 0; i < n; i++) { out.unshift(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); d.setMonth(d.getMonth() - 1); } return out; };
  // Money that only moves inside Cash is neither spending nor new income
  const skip = e => /^(savings|team profit)$/i.test(e.category || '');

  // A small zip writer (files stored as they are), so the year end pack is one download
  const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files){
    const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
    const head = n => { const b = new Uint8Array(n), v = new DataView(b.buffer); return { b, s:(o, x) => v.setUint16(o, x, true), l:(o, x) => v.setUint32(o, x, true) }; };
    files.forEach(f => {
      const name = enc.encode(f.name), sum = crc(f.data), h = head(30);
      h.l(0, 0x04034b50); h.s(4, 20); h.s(6, 0x800); h.s(12, 33); h.l(14, sum); h.l(18, f.data.length); h.l(22, f.data.length); h.s(26, name.length);
      parts.push(h.b, name, f.data);
      const c = head(46);
      c.l(0, 0x02014b50); c.s(4, 20); c.s(6, 20); c.s(8, 0x800); c.s(14, 33); c.l(16, sum); c.l(20, f.data.length); c.l(24, f.data.length); c.s(28, name.length); c.l(42, at);
      dir.push(c.b, name); at += 30 + name.length + f.data.length;
    });
    const size = dir.reduce((s, x) => s + x.length, 0), e = head(22);
    e.l(0, 0x06054b50); e.s(8, files.length); e.s(10, files.length); e.l(12, size); e.l(16, at);
    return new Blob(parts.concat(dir, [e.b]), { type:'application/zip' });
  }
  const csv = rows => { const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s) && !/^-?[\d.]+$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }; return new TextEncoder().encode(String.fromCharCode(0xFEFF) + rows.map(r => r.map(cell).join(',')).join('\r\n')); };
  function save(name, blob){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

  V.cashinsights = { title:'Cash insights', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const outer = PX.page(el, 'Money', 'Cash insights', 'Your month in plain words, savings rate, income sources, the dollar rate and a year end pack.');
    outer.innerHTML = '<div class="l5"><p class="p-loading">Loading…</p></div>'; const body = outer.firstChild;
    const TABS = [['month', 'This month'], ['save', 'Savings rate'], ['src', 'Income sources'], ['fx', 'Dollar rate'], ['late', 'Late payments'], ['year', 'Year end pack']];
    let tab = 'month', E = [], rates = [], inv = [], pays = [], cos = [], year = String(+today().slice(0, 4) - (today().slice(5, 7) <= '03' ? 1 : 0));
    const rateOn = d => { let r = 0; rates.forEach(x => { if (x.from_date <= d) r = +x.rate; }); return r || (rates[0] && +rates[0].rate) || 0; };
    const val = e => e.currency === 'EGP' ? +e.amount : +e.amount * (+e.fx_rate || rateOn(e.entry_date));
    async function all(tableName, cols, order){
      const out = [];
      for (let from = 0; ; from += 1000) { const r = await safe(db().from(tableName).select(cols).order(order).range(from, from + 999)); if (r.error) return r; out.push(...(r.data || [])); if (!r.data || r.data.length < 1000) return { data:out }; }
    }
    async function load(){
      const r = await Promise.all([all('cash_entries', '*', 'entry_date'), safe(db().from('fx_rates').select('from_date,rate').order('from_date')), safe(db().from('invoices').select('*').order('number')),
        safe(db().from('invoice_payments').select('*').order('paid_on')), safe(db().from('companies').select('id,name'))]);
      if (!ok()) return;
      if (r[0].error) { body.innerHTML = failed(r[0].error); return; }
      E = (r[0].data || []).filter(e => e.entry_date <= today()); rates = r[1].data || []; inv = r[2].data || []; pays = r[3].data || []; cos = r[4].data || [];
      draw();
    }
    const month = (k, f) => E.filter(e => e.entry_date.slice(0, 7) === k && !skip(e) && (!f || f(e)));
    const total = (k, kind) => month(k, e => e.kind === kind).reduce((s, e) => s + val(e), 0);
    function words(){
      const [prev, now] = lastMonths(2), out = [], inc = total(now, 'income'), exp = total(now, 'expense'), pexp = total(prev, 'expense'), day = +today().slice(8, 10);
      const sameDays = month(prev, e => e.kind === 'expense' && +e.entry_date.slice(8, 10) <= day).reduce((s, e) => s + val(e), 0);
      if (!inc && !exp) out.push('Nothing is entered for this month yet.');
      else {
        out.push('So far this month ' + egp(inc) + ' came in and ' + egp(exp) + ' went out.');
        if (sameDays) out.push(Math.abs(exp - sameDays) < sameDays * 0.05 ? 'Spending is about the same as at this point last month.' : exp > sameDays ? 'You have spent ' + egp(exp - sameDays) + ' more than at this point last month.' : 'You have spent ' + egp(sameDays - exp) + ' less than at this point last month.');
        const by = {}; month(now, e => e.kind === 'expense').forEach(e => { by[e.category] = (by[e.category] || 0) + val(e); });
        const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
        if (top) out.push('The biggest cost is ' + top[0] + ' at ' + egp(top[1]) + '.');
        const before = lastMonths(4).slice(0, 3);
        Object.entries(by).forEach(([c, v]) => { const avg = before.reduce((s, k) => s + month(k, e => e.kind === 'expense' && e.category === c).reduce((t, e) => t + val(e), 0), 0) / 3; if (avg > 0 && v > avg * 1.3 && v - avg > 500) out.push(c + ' is ' + egp(v - avg) + ' above its usual month.'); });
        const big = month(now, e => e.kind === 'expense').sort((a, b) => val(b) - val(a))[0];
        if (big) out.push('Your largest single expense was ' + big.title + ' at ' + egp(val(big)) + '.');
      }
      const left = total(prev, 'income') - pexp;
      if (pexp || total(prev, 'income')) out.push('Last month closed with ' + egp(left) + ' left over.');
      return card('This month in plain words', monthName(now, { month:'long', year:'numeric' }), out.map(s => '<p class="l5-say" dir="auto">' + esc(s) + '</p>').join('') + '<p class="p-hint">Savings and team profit entries are left out because they stay inside Cash.</p>');
    }
    function savings(){
      const rows = lastMonths(12).map(k => { const i = total(k, 'income'), o = total(k, 'expense'); return { k, i, o, rate:i > 0 ? Math.round((i - o) / i * 100) : null }; });
      const bars = rows.map((r, n) => { const h = r.rate === null ? 0 : Math.min(100, Math.abs(r.rate)); return '<rect class="' + (r.rate < 0 ? 'l5-neg' : 'l5-c0') + '" x="' + (n * 50 + 10) + '" y="' + (r.rate < 0 ? 110 : 110 - h) + '" width="30" height="' + h + '"><title>' + esc(monthName(r.k) + ': ' + (r.rate === null ? '–' : r.rate + '%')) + '</title></rect>'; }).join('');
      return card('Savings rate', 'Last 12 months', '<svg class="l5-chart" viewBox="0 0 600 215" role="img" aria-label="Savings rate by month">' + bars + '<line class="l5-axis" x1="0" x2="600" y1="110" y2="110"/></svg>' +
        table(['Month', 'Income', 'Spent', 'Kept'], rows.slice().reverse().map(r => tr([esc(monthName(r.k)), num(r.i), num(r.o), r.rate === null ? '–' : '<span class="l5-num">' + r.rate + '%</span>']))) +
        '<p class="p-hint">Kept is the share of income not spent. Savings and team profit entries are left out.</p>');
    }
    function sources(){
      const months = lastMonths(12), src = e => (e.category || 'Other'), all12 = E.filter(e => e.kind === 'income' && !skip(e) && months.includes(e.entry_date.slice(0, 7)));
      const sums = {}; all12.forEach(e => { sums[src(e)] = (sums[src(e)] || 0) + val(e); });
      const order = Object.keys(sums).sort((a, b) => sums[b] - sums[a]), top = order.slice(0, 5), names = order.length > 5 ? top.concat(['Everything else']) : top;
      if (!names.length) return card('Income by source', 'Last 12 months', empty('No income in the last 12 months.'));
      const at = (k, n) => all12.filter(e => e.entry_date.slice(0, 7) === k && (n === 'Everything else' ? !top.includes(src(e)) : src(e) === n)).reduce((s, e) => s + val(e), 0);
      const max = Math.max(1, ...months.map(k => names.reduce((s, n) => s + at(k, n), 0)));
      const bars = months.map((k, i) => { let y = 190; return names.map((n, c) => { const h = at(k, n) / max * 180; y -= h; return h > 0 ? '<rect class="l5-c' + c + '" x="' + (i * 50 + 10) + '" y="' + y.toFixed(1) + '" width="30" height="' + h.toFixed(1) + '"><title>' + esc(monthName(k) + ' · ' + n + ': ' + egp(at(k, n))) + '</title></rect>' : ''; }).join(''); }).join('');
      return card('Income by source', 'Last 12 months', '<svg class="l5-chart" viewBox="0 0 600 195" role="img" aria-label="Income by source">' + bars + '</svg><p class="l5-legend">' + names.map((n, c) => '<span><i class="l5-c' + c + '"></i>' + esc(n) + '</span>').join('') + '</p>' +
        table(['Source', 'Total', 'Share'], names.map(n => { const v = months.reduce((s, k) => s + at(k, n), 0), tot = Object.values(sums).reduce((a, b) => a + b, 0); return tr([esc(n), num(v), '<span class="l5-num">' + Math.round(v / tot * 100) + '%</span>']); })));
    }
    function fx(){
      if (!rates.length) return card('Dollar rate', '', empty('No rates saved yet.'));
      const pts = rates.slice(-730), vals = pts.map(r => +r.rate), lo = Math.min(...vals), hi = Math.max(...vals), t0 = Date.parse(pts[0].from_date), t1 = Math.max(Date.parse(today()), t0 + 864e5);
      const xy = (d, v) => (40 + (Date.parse(d) - t0) / (t1 - t0) * 550).toFixed(1) + ',' + (170 - (v - lo) / (hi - lo || 1) * 150).toFixed(1);
      const line = pts.map(r => xy(r.from_date, +r.rate)).concat([xy(today(), vals[vals.length - 1])]).join(' ');
      const ago = n => { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() - n); return PX.isoDay(d); };
      const change = n => { const was = rates.filter(r => r.from_date <= ago(n)).pop(); return was ? ((vals[vals.length - 1] - +was.rate) / +was.rate * 100).toFixed(1) + '%' : '–'; };
      return card('Dollar rate', 'EGP for one dollar', '<div class="p-tiles r20-tiles">' + [[vals[vals.length - 1], 'now'], [change(30), 'change in 30 days'], [change(90), 'change in 90 days'], [change(365), 'change in a year']].map(x => '<div class="p-tile"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>').join('') + '</div>' +
        '<svg class="l5-chart" viewBox="0 0 600 190" role="img" aria-label="USD to EGP rate over time"><polyline class="l5-line" fill="none" points="' + line + '"/><text x="0" y="24">' + hi.toFixed(1) + '</text><text x="0" y="173">' + lo.toFixed(1) + '</text></svg>' +
        table(['From', 'Rate'], rates.slice(-12).reverse().map(r => tr([esc(fmtDay(r.from_date, { month:'short', day:'numeric', year:'numeric' })), '<span class="l5-num">' + (+r.rate) + '</span>']))));
    }
    function late(){
      const rows = [];
      inv.forEach(i => {
        const due = i.due_on || i.sent_on; if (!due) return;
        let list = pays.filter(p => p.invoice_id === i.id);
        if (!list.length && i.status === 'paid' && i.paid_on) list = [{ paid_on:i.paid_on, amount:i.amount }];
        list.filter(p => p.paid_on > due).forEach(p => rows.push({ i, p, due, was:rateOn(due), got:rateOn(p.paid_on), diff:+p.amount * (rateOn(p.paid_on) - rateOn(due)) }));
      });
      const net = rows.reduce((s, r) => s + r.diff, 0);
      return card('Currency gain and loss on late payments', rows.length ? plural(rows.length, 'late payment') : '', rows.length ? '<p class="l5-say">' + esc(net >= 0 ? 'Late payments came out ' + egp(net) + ' ahead because of the rate.' : 'Late payments lost ' + egp(-net) + ' because of the rate.') + '</p>' +
        table(['Invoice', 'Client', 'Due', 'Paid', 'Amount', 'Rate then and now', 'Gain or loss'], rows.sort((a, b) => b.p.paid_on < a.p.paid_on ? -1 : 1).map(r => tr(['#' + r.i.number, esc((cos.find(c => c.id === r.i.company_id) || {}).name || ''), esc(fmtDay(r.due, { month:'short', day:'numeric' })), esc(fmtDay(r.p.paid_on, { month:'short', day:'numeric' })), usd(r.p.amount), '<span class="l5-num">' + r.was + ' → ' + r.got + '</span>', num(r.diff)]))) : empty('No invoice has been paid after its due date.'));
    }
    const years = () => [...new Set(E.map(e => e.entry_date.slice(0, 4)).concat(year))].sort().reverse();
    const pack = () => card('Year end pack for your accountant', '', '<div class="px-tools"><select id="l5Year" aria-label="Year">' + years().map(y => opt(y, y, y === year)).join('') + '</select></div>' +
      '<p>One zip file with every business entry of the year, totals by month and by category, the invoices and their payments, and the receipt files.</p><label class="l5-check"><input type="checkbox" id="l5Personal"> Include personal entries</label><label class="l5-check"><input type="checkbox" id="l5Files" checked> Include receipt files</label>' +
      '<div class="l5-tools">' + btn('pack', 'Make the pack') + '</div><p class="p-hint" id="l5PackMsg" role="status"></p>');
    async function makePack(b){
      const say = t => { $('l5PackMsg').textContent = t; }, personal = $('l5Personal').checked, files = $('l5Files').checked;
      const list = E.filter(e => e.entry_date.startsWith(year) && (personal || !e.personal));
      if (!list.length) return say('Nothing is entered for that year.');
      b.disabled = true; say('Working…');
      const out = [], sum = (rows, key) => { const M = {}; rows.forEach(e => { const k = key(e); M[k] = M[k] || { income:0, expense:0 }; if (!skip(e)) M[k][e.kind] += val(e); }); return Object.keys(M).sort().map(k => [k, M[k].income.toFixed(2), M[k].expense.toFixed(2), (M[k].income - M[k].expense).toFixed(2)]); };
      let missed = 0, bytes = 0; const receiptName = {};
      if (files) for (const e of list.filter(x => x.receipt_path)) {
        const r = await safe(db().storage.from('receipts').download(e.receipt_path));
        if (r.error || !r.data || bytes + r.data.size > 80e6) { missed++; continue; }
        bytes += r.data.size;
        const name = 'receipts/' + e.entry_date + '-' + e.id + '.' + (e.receipt_path.split('.').pop() || 'file').replace(/[^a-z0-9]/gi, '').slice(0, 6);
        receiptName[e.id] = name; out.push({ name, data:new Uint8Array(await r.data.arrayBuffer()) });
      }
      out.unshift(
        { name:'entries.csv', data:csv([['Date', 'Kind', 'Title', 'Who', 'Category', 'Amount', 'Currency', 'Rate', 'Amount in EGP', 'Personal', 'Settled', 'Note', 'Receipt']].concat(list.map(e => [e.entry_date, e.kind, e.title, e.party, e.category, e.amount, e.currency, e.fx_rate, val(e).toFixed(2), e.personal ? 'yes' : 'no', e.settled ? 'yes' : 'no', e.note, receiptName[e.id] || '']))) },
        { name:'by-month.csv', data:csv([['Month', 'Income EGP', 'Expenses EGP', 'Left EGP']].concat(sum(list, e => e.entry_date.slice(0, 7)))) },
        { name:'by-category.csv', data:csv([['Category', 'Income EGP', 'Expenses EGP', 'Left EGP']].concat(sum(list, e => e.category || 'Other'))) },
        { name:'invoices.csv', data:csv([['Number', 'Client', 'Period start', 'Period end', 'Amount USD', 'Status', 'Sent', 'Due', 'Paid USD']].concat(inv.filter(i => String(i.sent_on || i.period_end).startsWith(year) || pays.some(p => p.invoice_id === i.id && p.paid_on.startsWith(year))).map(i => [i.number, (cos.find(c => c.id === i.company_id) || {}).name, i.period_start, i.period_end, i.amount, i.status, i.sent_on, i.due_on, i.status === 'paid' ? i.amount : i.amount_paid || 0]))) });
      save('year-end-' + year + '.zip', zip(out));
      b.disabled = false; say(missed ? 'Done. Some receipt files could not be added: ' + missed : 'Done. The zip is in your downloads.');
    }
    function draw(){ body.innerHTML = '<div class="px-tools l5-tabs">' + TABS.map(([k, l]) => btn('tab', l, tab !== k, ' data-t="' + k + '" aria-pressed="' + (tab === k) + '"')).join('') + '</div>' + ({ month:words, save:savings, src:sources, fx, late, year:pack })[tab](); }
    body.addEventListener('change', e => { if (e.target.id === 'l5Year') { year = e.target.value; draw(); } });
    body.addEventListener('click', e => { const b = e.target.closest('[data-l5]'); if (!b) return; if (b.dataset.l5 === 'tab') { tab = b.dataset.t; draw(); } else if (b.dataset.l5 === 'pack') makePack(b); });
    await load();
  }};
})();
