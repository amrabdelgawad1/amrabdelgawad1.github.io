// Plan Round 58 of the Portal Master Feature Plan (Dec 8 2026): Cash reports. Amr only.
//   #forecast       F6  A 90-day cash forecast on top of the old 3-month one (which stays as it was): dated money in
//                       (open invoices, hours not invoiced yet, scheduled shifts, expected deal fees, recurring income)
//                       and out (team pay and commissions on pay day, bonuses, subscriptions, recurring costs), a running
//                       line week by week, and every item in a table. In EGP or USD.
//   #subscriptions  F12 Tool usage costs in one card: Modal (voice GPU time), RentCast calls, Resend team emails, and
//                       database and file storage, next to what those tools cost in Subscriptions.
//   F9 monthly report PDF and I23 chart currency are on the Cash page itself (cash/cash.js).
// Database (talents-database migration round58_cash_reports): portal_cash_forecast_90(), portal_tool_usage().
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, num, plural, card, empty, failed, opt, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const usd = n => (Number(n) < 0 ? '−$' : '$') + Math.abs(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
  const egp = n => (Number(n) < 0 ? '−' : '') + Math.abs(Math.round(Number(n) || 0)).toLocaleString('en-US') + ' EGP';
  const short = d => fmtDay(String(d).slice(0, 10), { month:'short', day:'numeric' });
  const tile = (v, k, s, hot) => '<div class="p-tile' + (hot ? ' r19-hot' : '') + '"><b>' + esc(v) + '</b><span>' + esc(k) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = list => '<div class="p-tiles r20-tiles">' + list.join('') + '</div>';
  const SRC = { invoice:'Invoice', hours:'Client hours', schedule:'Schedule', deal:'Deal fee', pay:'Team pay', subscription:'Subscription', recurring:'Repeats monthly' };
  let cur = 'egp';
  try { cur = localStorage.getItem('r58Cur') || (localStorage.getItem('cashChartCur') || 'egp').toLowerCase(); } catch (e) {}

  // ---------------- F6 ----------------
  function weekLine(items, today, val, fmt){
    const weeks = [], start = new Date(today + 'T12:00');
    let run = 0;
    for (let w = 0; w < 13; w++) {
      const a = new Date(start); a.setDate(a.getDate() + w * 7); const b = new Date(a); b.setDate(b.getDate() + 6);
      const ai = PX.isoDay(a), bi = PX.isoDay(b);
      const inW = items.filter(x => x.d >= ai && x.d <= bi);
      const i = inW.filter(x => x.dir === 'in').reduce((s, x) => s + val(x), 0), o = inW.filter(x => x.dir === 'out').reduce((s, x) => s + val(x), 0);
      run += i - o; weeks.push({ from:ai, in:i, out:o, run });
    }
    const W = 640, H = 200, P = 8, lo = Math.min(0, ...weeks.map(w => w.run)), hi = Math.max(1, ...weeks.map(w => w.run));
    const x = i => P + 40 + i * ((W - 60) / 12), y = v => P + (hi - v) / (hi - lo || 1) * (H - 40);
    const pts = weeks.map((w, i) => x(i).toFixed(1) + ',' + y(w.run).toFixed(1)).join(' ');
    const svg = '<svg class="r57-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Running total over the next 13 weeks">' +
      '<line class="r57-ax" x1="40" x2="' + W + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '"/>' +
      '<polyline class="r58-line" fill="none" points="' + pts + '"/>' +
      weeks.map((w, i) => '<circle class="r58-dot' + (w.run < 0 ? ' is-neg' : '') + '" cx="' + x(i).toFixed(1) + '" cy="' + y(w.run).toFixed(1) + '" r="3.5"><title>' + esc('Week of ' + short(w.from) + ': ' + fmt(w.run)) + '</title></circle>' +
        (i % 2 === 0 ? '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(short(w.from)) + '</text>' : '')).join('') +
      '<text x="2" y="16">' + esc(fmt(hi)) + '</text>' + (lo < 0 ? '<text x="2" y="' + (H - 26) + '">' + esc(fmt(lo)) + '</text>' : '') + '</svg>';
    return { weeks, svg };
  }
  function draw90(box, d){
    const val = x => cur === 'usd' ? +x.usd : +x.egp, fmt = cur === 'usd' ? usd : egp;
    const items = d.items || [], ins = items.filter(x => x.dir === 'in'), outs = items.filter(x => x.dir === 'out');
    const tIn = ins.reduce((s, x) => s + val(x), 0), tOut = outs.reduce((s, x) => s + val(x), 0);
    const wl = weekLine(items, d.today, val, fmt), low = wl.weeks.reduce((m, w) => w.run < m.run ? w : m, wl.weeks[0]);
    let run = 0;
    box.innerHTML = card('Next 90 days', short(d.today) + ' to ' + short(d.until) + ', dated money in and out',
      '<div class="px-tools"><select id="r58Cur" aria-label="Currency">' + opt('egp', 'EGP', cur === 'egp') + opt('usd', 'USD', cur === 'usd') + '</select>' +
        '<span class="p-hint">' + esc('At ' + d.egp_rate + ' EGP to the dollar') + '</span></div>' +
      tiles([tile(fmt(tIn), 'expected in', plural(ins.length, 'item')), tile(fmt(tOut), 'expected out', plural(outs.length, 'item')), tile(fmt(tIn - tOut), 'in minus out', '', tIn - tOut < 0),
        tile(low && low.run < 0 ? fmt(low.run) : 'Never below zero', 'lowest point', low && low.run < 0 ? 'week of ' + short(low.from) : '', low && low.run < 0)]) +
      (items.length ? wl.svg + table(['Day', 'What', 'From', 'In', 'Out', 'Running'], items.map(x => { run += x.dir === 'in' ? val(x) : -val(x); return tr([esc(short(x.d)), esc(x.what), esc(SRC[x.src] || x.src),
        x.dir === 'in' ? fmt(val(x)) : '', x.dir === 'out' ? fmt(val(x)) : '', '<b' + (run < 0 ? ' class="px-neg"' : '') + '>' + fmt(run) + '</b>']); })) : empty('Nothing dated in the next 90 days.')) +
      '<p class="p-hint">Hours not invoiced yet count from Nov 17, 2026 and are expected 30 days out. Commission shifts bill nothing. Savings and Team profit entries are left out because they stay inside Cash. Subscriptions repeat on their renewal dates; entries marked “Repeats every month” repeat monthly.</p>');
  }
  const baseForecast = V.forecast;
  if (baseForecast) V.forecast = Object.assign({}, baseForecast, { async open(el, ok){
    await baseForecast.open(el, ok);
    if (!ok() || !isOwner()) return;
    const wrap = el.querySelector('.p-wrap'), body = el.querySelector('.px-body'); if (!wrap || !body) return;
    const box = document.createElement('div'); box.className = 'r58-90'; box.innerHTML = '<p class="p-hint">Loading the 90-day forecast…</p>';
    wrap.insertBefore(box, body);
    const h = wrap.querySelector('.p-hero p'); if (h) h.textContent = 'The next 90 days from dated invoices, pay days, deal fees and renewals, then the next three months from the last two full months (EGP). A guide, not a promise.';
    const r = await safe(db().rpc('portal_cash_forecast_90'));
    if (!ok()) return;
    if (r.error || !r.data) { box.innerHTML = failed(r.error); return; }
    draw90(box, r.data);
    box.addEventListener('change', e => { if (e.target.id === 'r58Cur') { cur = e.target.value; try { localStorage.setItem('r58Cur', cur); } catch (err) {} draw90(box, r.data); } });
  }});

  // ---------------- F12 ----------------
  const TOOLS = [['modal', 'Modal', /modal/i], ['rentcast', 'RentCast', /rent ?cast/i], ['resend', 'Resend', /resend/i], ['storage', 'Supabase and storage', /supabase|cloudflare|\br2\b|storage/i]];
  const EVERY = { week:52 / 12, month:1, quarter:1 / 3, year:1 / 12 };
  const baseSubs = V.subscriptions;
  if (baseSubs) V.subscriptions = Object.assign({}, baseSubs, { async open(el, ok){
    await baseSubs.open(el, ok);
    if (!ok() || !isOwner()) return;
    const wrap = el.querySelector('.p-wrap'); if (!wrap) return;
    const box = document.createElement('div'); box.className = 'r58-tools'; box.innerHTML = '<p class="p-hint">Loading tool usage…</p>';
    wrap.appendChild(box);
    const [u, s, fx] = await Promise.all([safe(db().rpc('portal_tool_usage')), safe(db().from('cash_subscriptions').select('name,vendor,amount,currency,every,active').eq('active', true)),
      safe(db().from('fx_rates').select('rate').order('from_date', { ascending:false }).limit(1))]);
    if (!ok()) return;
    if (u.error || !u.data) { box.innerHTML = failed(u.error); return; }
    const d = u.data, rate = (fx.data && fx.data[0] && +fx.data[0].rate) || 52, subs = s.data || [];
    const paid = re => { const m = subs.filter(x => re.test(x.name + ' ' + (x.vendor || ''))); return m.length ? m.reduce((t, x) => t + (x.currency === 'USD' ? +x.amount * rate : +x.amount) * (EVERY[x.every] || 1), 0) : null; };
    const plan = re => { const v = paid(re); return v == null ? 'No subscription logged' : Math.round(v).toLocaleString('en-US') + ' EGP a month in Subscriptions'; };
    const m = d.modal || {}, rc = d.rentcast || {}, rs = d.resend || {}, st = d.storage || {};
    const monthName = fmtDay(String(d.month).slice(0, 10), { month:'long' });
    box.innerHTML = card('Tool usage costs', monthName + ' so far',
      table(['Tool', 'Used this month', 'Cost this month', 'Plan'], [
        tr(['<b>Modal</b><small class="r19-sub">voice narration GPU</small>', esc(num(m.gpu_minutes || 0) + ' GPU minutes, ' + plural(m.jobs || 0, 'job')), usd(m.cost_usd || 0) + '<small class="r19-sub">' + esc('last month ' + usd(m.last_month_usd || 0)) + '</small>', esc(plan(TOOLS[0][2]))]),
        tr(['<b>RentCast</b><small class="r19-sub">house calculator lookups</small>', esc(plural(rc.requests || 0, 'call') + ' (last month ' + (rc.last_month || 0) + ')'), esc('Inside the plan'), esc(plan(TOOLS[1][2]))]),
        tr(['<b>Resend</b><small class="r19-sub">team emails</small>', esc(plural(rs.team_emails || 0, 'email') + ' to ' + plural(rs.recipients || 0, 'person', 'people')), esc('Inside the plan'), esc(plan(TOOLS[2][2]))]),
        tr(['<b>Storage</b><small class="r19-sub">database and files</small>', esc(num(st.database_mb || 0) + ' MB database, ' + num(st.files_mb || 0) + ' MB files'), esc('Inside the plan'), esc(plan(TOOLS[3][2]))])]) +
      ((st.buckets || []).length ? '<details class="r58-more"><summary>Files by folder</summary>' + table(['Folder', 'Files', 'Size'], st.buckets.map(b => tr([esc(b.bucket), esc(num(b.files)), esc(num(b.mb) + ' MB')]))) + '</details>' : '') +
      '<p class="p-hint">Modal cost comes from each narration job. RentCast counts lookups made through the site. Resend counts emails sent from Send an email; the daily alert emails are not counted. Cloudflare R2 video storage is not included because it has no usage link here yet.</p>');
  }});
})();
