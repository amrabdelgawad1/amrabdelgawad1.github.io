// Lane 6 batch 8 (Dec 22 2026), Numbers (Amr only): #bizplan.
//   clients   cost per appointment and margin after team pay and tools, per client
//   capacity  how many more clients the team can take
//   price     a price for a client by role and hours
//   bench     your rates against benchmarks you set, with contract to close
//   deck      a month in slides, ready to print or save as PDF
//   scorecard one rep's scorecard, ready to print or save as PDF
// No new tables: shifts, companies, deals (plain columns), cash_entries, w1_scorecards(). Benchmarks are kept in me_book (kind goal).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, usd, card, empty, failed, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const n0 = v => (Math.round((Number(v) || 0) * 10) / 10).toLocaleString('en-US');
  const rate = (a, b) => b ? a / b * 100 : null;
  const show = (v, unit) => v == null ? '–' : n0(v) + (unit || '');
  const monthName = m => fmtDay(m + '-01', { month:'long', year:'numeric' });
  const prevMonth = m => { const d = date(m + '-01'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };
  const lastMonths = n => { let m = today().slice(0, 7); const out = []; for (let i = 0; i < n; i++) { out.push(m); m = prevMonth(m); } return out; };
  const sum = (l, f) => l.reduce((a, x) => a + (Number(typeof f === 'function' ? f(x) : x[f]) || 0), 0);
  const hours = s => (Number(s.work_seconds) || 0) / 3600;
  const tile = (v, label) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + label + '</span></div>';
  const sel = (id, label, list, cur) => '<select id="' + id + '" class="px-range" aria-label="' + label + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const field = (name, label, val, attrs) => '<label class="l6-when"><span>' + label + '</span><input name="' + name + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || 'type="number" min="0" step="any"') + '></label>';
  const print = '<div class="px-tools l6-noprint"><button type="button" class="p-btn" data-l6-print>Print or save as PDF</button></div>';

  const TABS = [['clients', 'Client costs'], ['capacity', 'Capacity'], ['price', 'Client price'], ['bench', 'Benchmarks'], ['deck', 'Monthly deck'], ['scorecard', 'Rep scorecard']];
  const ROLES = [['caller', 'Cold caller'], ['va', 'Virtual assistant'], ['lead', 'Lead manager'], ['acq', 'Acquisitions rep']];
  const BENCH = [['answer', 'Answer rate', '%'], ['offer', 'Offers from conversations', '%'], ['appt', 'Appointments from conversations', '%'], ['dials', 'Dials an hour', ''], ['close', 'Contracts that close', '%']];

  async function all(make){
    let out = [];
    for (let from = 0; from < 20000; from += 1000) {
      const r = await q(make().range(from, from + 999));
      if (r.error) return r;
      out = out.concat(r.data || []);
      if ((r.data || []).length < 1000) break;
    }
    return { data:out };
  }
  const shifts = since => all(() => db().from('shifts').select('id,user_id,name,owner,company_id,shift_date,work_seconds,pay_rate,bill_rate,dials,conversations,offers,appointments').gte('shift_date', since).order('shift_date').order('id'));
  const companies = () => q(db().from('companies').select('id,name').order('name'));
  const cash = from => all(() => db().from('cash_entries').select('id,kind,category,amount,currency,fx_rate,entry_date,personal').gte('entry_date', from).order('entry_date').order('id'));
  const deals = () => all(() => db().from('deals').select('id,stage,created_at,contract_on,closed_on').order('id'));
  const fx = () => q(db().from('fx_rates').select('from_date,rate').order('from_date', { ascending:false }).limit(1));
  const goals = () => q(db().from('me_book').select('id,title,num').eq('kind', 'goal').in('title', BENCH.map(b => 'bench-' + b[0])));

  // Each tab asks only for what it shows
  const NEEDS = {
    clients:() => ({ shifts:shifts(lastMonths(6)[5] + '-01'), cos:companies(), cash:cash(lastMonths(6)[5] + '-01'), fx:fx() }),
    capacity:() => ({ shifts:shifts(addDays(today(), -28)) }),
    price:() => ({}),
    bench:() => ({ shifts:shifts(addDays(today(), -89)), deals:deals(), goals:goals() }),
    deck:() => ({ shifts:shifts(lastMonths(13)[12] + '-01'), deals:deals(), cash:cash(lastMonths(13)[12] + '-01'), fx:fx() }),
    scorecard:() => ({})
  };

  // Money in one currency: entries in pounds are turned into dollars at their own rate, or the latest one
  function inUsd(e, latest){ const r = Number(e.fx_rate) || latest; return e.currency === 'EGP' ? (r ? Number(e.amount) / r : null) : Number(e.amount); }
  const latestRate = S => S.fx && S.fx[0] ? Number(S.fx[0].rate) : 0;

  const VIEWS = {
    clients(S){
      const months = lastMonths(6), m = months.includes(S.month) ? S.month : months[0];
      const team = S.shifts.filter(s => !s.owner && s.company_id && s.shift_date.slice(0, 7) === m), totalH = sum(team, hours);
      const toolsFound = sum((S.cash || []).filter(e => e.kind === 'expense' && !e.personal && /software|subscription|tool/i.test(e.category || '') && e.entry_date.slice(0, 7) === m), e => inUsd(e, latestRate(S)));
      const tools = S.tools != null ? S.tools : Math.round(toolsFound);
      const rows = S.cos.map(c => { const l = team.filter(s => s.company_id === c.id), h = sum(l, hours), pay = sum(l, s => hours(s) * (s.pay_rate || 0)), billed = sum(l, s => hours(s) * (s.bill_rate || 0)), appts = sum(l, 'appointments'), share = totalH ? tools * h / totalH : 0;
        return { name:c.name, h, pay, billed, appts, share, left:billed - pay - share }; }).filter(r => r.h > 0);
      return '<div class="px-tools">' + sel('l6Month', 'Month', months.map(x => [x, monthName(x)]), m) + '</div>' +
        card('Tools this month', 'US dollars', '<div class="l6-form">' + field('tools', 'Cost of tools', tools, 'type="number" min="0" step="any" id="l6Tools"') + '</div><p class="p-hint">Filled from business expenses in Cash filed as software, subscriptions or tools. Change it if that is not right. It is shared between clients by hours worked.</p>') +
        (rows.length ? card('Cost per appointment', '', table(['Client', 'Hours', 'Appointments', 'Team pay', 'Cost per appointment'], rows.map(r => tr(['<b>' + esc(r.name) + '</b>', n0(r.h), n0(r.appts), usd(r.pay), r.appts ? usd((r.pay + r.share) / r.appts) : '–']))) + '<p class="p-hint">Cost is team pay plus the share of tools.</p>') +
          card('Margin after team pay and tools', '', table(['Client', 'Billed', 'Team pay', 'Tools', 'Left', 'Margin'], rows.map(r => tr(['<b>' + esc(r.name) + '</b>', usd(r.billed), usd(r.pay), usd(r.share), '<b>' + usd(r.left) + '</b>', r.billed ? n0(r.left / r.billed * 100) + '%' : '–']))) + '<p class="p-hint">Uses the hourly rates saved on each shift. Commission is not included.</p>')
          : empty('No team shifts for a client in this month.'));
    },
    capacity(S){
      const team = S.shifts.filter(s => !s.owner), reps = new Set(team.map(s => s.user_id || s.name)).size, booked = sum(team.filter(s => s.company_id), hours) / 4;
      const clients = new Set(team.filter(s => s.company_id).map(s => s.company_id)).size;
      return card('How many more clients', '', '<form class="l6-form" data-l6-calc="capacity">' + field('reps', 'Reps', reps) + field('cap', 'Hours each can work a week', 30) + field('booked', 'Hours booked a week now', Math.round(booked)) + field('per', 'Hours a new client needs a week', clients ? Math.round(booked / clients) : 20) + '</form><div data-l6-out></div>' +
        '<p class="p-hint">Reps, booked hours and hours for each client are filled from the last 4 weeks of shifts. Change any number.</p>');
    },
    price(){
      return card('Price for a client', 'US dollars', '<form class="l6-form" data-l6-calc="price">' + ROLES.map(r => '<fieldset class="l6-role"><legend>' + r[1] + '</legend>' + field(r[0] + '_n', 'People', r[0] === 'caller' ? 1 : 0) + field(r[0] + '_h', 'Hours each a week', 40) + field(r[0] + '_pay', 'Pay an hour', '') + '</fieldset>').join('') +
        field('markup', 'Your markup, percent', 40) + field('tools', 'Tools a month', 0) + '</form><div data-l6-out></div><p class="p-hint">A month is counted as 4.33 weeks. Tools are passed on to the client at cost. Nothing is saved or sent.</p>');
    },
    bench(S){
      const l = S.shifts, d = rate(sum(l, 'conversations'), sum(l, 'dials')), c = sum(l, 'conversations'), h = sum(l, hours);
      const contracted = S.deals.filter(x => x.contract_on), closed = contracted.filter(x => x.stage === 'closed').length, open = contracted.filter(x => !['closed', 'passed'].includes(x.stage)).length;
      const mine = { answer:d, offer:rate(sum(l, 'offers'), c), appt:rate(sum(l, 'appointments'), c), dials:h ? sum(l, 'dials') / h : null, close:rate(closed, contracted.length - open) };
      return card('Your numbers and your benchmarks', 'Last 90 days', BENCH.map(b => { const g = S.goals.find(x => x.title === 'bench-' + b[0]), want = g ? Number(g.num) : null, got = mine[b[0]];
          return '<div class="p-row l6-row l6-bench"><span class="l6-grow"><b>' + b[1] + '</b><br><span>You:</span> <b>' + show(got, b[2]) + '</b>' + (want != null && got != null ? ' <span class="p-pill ' + (got >= want ? 'is-ok' : 'is-no') + '">' + (got >= want ? 'At or above' : 'Below') + '</span>' : '') + '</span>' +
            '<form class="l6-form" data-l6-bench="' + b[0] + '"><input name="num" type="number" min="0" step="any" required aria-label="Benchmark" placeholder="Benchmark" value="' + (want == null ? '' : want) + '"><button class="p-btn is-ghost" type="submit">Save</button></form></div>'; }).join('') +
        '<p class="p-hint">Type the benchmarks you want to measure against. Contracts that close counts finished contracts only, over all time, from the Deal CRM.</p>');
    },
    deck(S){
      const months = lastMonths(12), m = months.includes(S.month) ? S.month : months[1], was = prevMonth(m);
      const of = mm => { const l = S.shifts.filter(s => s.shift_date.slice(0, 7) === mm), inM = v => String(v || '').slice(0, 7) === mm; let came = 0, out = 0;
        (S.cash || []).filter(e => inM(e.entry_date) && !e.personal).forEach(e => { const v = inUsd(e, latestRate(S)) || 0; if (e.kind === 'income') came += v; else if (String(e.category || '').trim().toLowerCase() !== 'savings') out += v; });
        return { l, hours:sum(l, hours), dials:sum(l, 'dials'), conv:sum(l, 'conversations'), off:sum(l, 'offers'), app:sum(l, 'appointments'), made:S.deals.filter(x => inM(x.created_at)).length, contract:S.deals.filter(x => inM(x.contract_on)).length, closed:S.deals.filter(x => x.stage === 'closed' && inM(x.closed_on)).length, came, out }; };
      const a = of(m), b = of(was);
      const lines = (keys, money) => table(['', monthName(m), monthName(was), 'Change'], keys.map(k => { const diff = a[k[0]] - b[k[0]], f = money ? usd : n0; return tr(['<b>' + k[1] + '</b>', f(a[k[0]]), f(b[k[0]]), (diff > 0 ? '+' : diff < 0 ? '−' : '') + f(Math.abs(diff))]); }));
      const slide = (title, inner) => '<section class="p-card l6-slide"><div class="p-card-head"><h2>' + title + '</h2><span>' + esc(monthName(m)) + '</span></div>' + inner + '</section>';
      const by = new Map(); a.l.forEach(s => { const k = s.user_id || s.name; if (!by.has(k)) by.set(k, { name:s.name || 'Team member', l:[] }); by.get(k).l.push(s); });
      return '<div class="px-tools l6-noprint">' + sel('l6Month', 'Month', months.map(x => [x, monthName(x)]), m) + '</div>' + print +
        slide('Month in one look', '<div class="p-tiles">' + tile(n0(a.hours), 'hours') + tile(n0(a.app), 'appointments') + tile(String(a.closed), 'deals closed') + tile(usd(a.came - a.out), 'business money left') + '</div>') +
        slide('Calling', lines([['hours', 'Hours'], ['dials', 'Dials'], ['conv', 'Conversations'], ['off', 'Offers'], ['app', 'Appointments']])) +
        slide('People', by.size ? table(['Name', 'Hours', 'Dials', 'Conversations', 'Appointments'], [...by.values()].sort((x, y) => sum(y.l, 'appointments') - sum(x.l, 'appointments')).map(p => tr(['<b>' + esc(p.name) + '</b>', n0(sum(p.l, hours)), n0(sum(p.l, 'dials')), n0(sum(p.l, 'conversations')), n0(sum(p.l, 'appointments'))]))) : empty('No shifts in this month.')) +
        slide('Deals', lines([['made', 'New deals'], ['contract', 'Contracts'], ['closed', 'Closed']])) +
        slide('Business money', lines([['came', 'Money in'], ['out', 'Money out']], true) + '<p class="p-hint">From Cash, without personal entries, in US dollars.</p>');
    },
    scorecard(S){
      const list = S.cards || [], cur = list.find(x => String(x.user_id) === S.who) || list[0];
      return '<div class="px-tools l6-noprint">' + sel('l6Days', 'Period', [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 12 months']], S.days) + (list.length ? sel('l6Who', 'Rep', list.map(x => [x.user_id, x.name || 'Team member']), cur.user_id) : '') + '</div>' +
        (cur ? print + '<section class="p-card l6-slide"><div class="p-card-head"><h2>' + esc(cur.name || 'Team member') + '</h2><span><span>Scorecard to</span> ' + esc(fmtDay(today(), { month:'short', day:'numeric', year:'numeric' })) + '</span></div><p><span>Period:</span> <span>Last</span> ' + S.days + ' <span>days</span></p>' +
          table(['Measure', 'Result'], [['Hours', n0(cur.hours)], ['Dials', n0(cur.dials)], ['Conversations', n0(cur.convos)], ['Appointments', n0(cur.appts)], ['Offers', n0(cur.offers)], ['Deals closed', n0(cur.deals_closed)], ['Dials to conversations', show(rate(cur.convos, cur.dials), '%')], ['Conversations to appointments', show(rate(cur.appts, cur.convos), '%')],
            ['Scored real calls, out of 50', cur.call_avg == null ? '–' : n0(cur.call_avg)], ['Days with learning', n0(cur.learn_days)]].map(r => tr([r[0], r[1]]))) + '</section>' : empty('No active reps yet.'));
    }
  };

  function calc(form){
    const v = n => Math.max(0, parseFloat(form.elements[n] && form.elements[n].value) || 0), out = form.parentNode.querySelector('[data-l6-out]');
    if (form.dataset.l6Calc === 'capacity') {
      const spare = v('reps') * v('cap') - v('booked'), more = v('per') ? Math.max(0, Math.floor(spare / v('per'))) : 0;
      out.innerHTML = '<div class="p-tiles">' + tile(String(more), 'more clients now') + tile(n0(Math.max(0, spare)), 'spare hours a week') + '</div>' +
        (spare < 0 ? '<p class="note"><b>The team is already booked past its hours.</b></p>' : v('per') && v('cap') ? '<p><span>Reps to hire for one more client:</span> <b>' + Math.max(0, Math.ceil((v('per') - Math.max(0, spare)) / v('cap'))) + '</b></p>' : '');
    } else {
      let pay = 0;
      ROLES.forEach(r => { pay += v(r[0] + '_n') * v(r[0] + '_h') * v(r[0] + '_pay') * 4.33; });
      const hrs = sum(ROLES, r => v(r[0] + '_n') * v(r[0] + '_h') * 4.33), price = pay * (1 + v('markup') / 100) + v('tools');
      out.innerHTML = '<div class="p-tiles">' + tile(usd(price), 'client pays a month') + tile(usd(pay), 'you pay the team') + tile(usd(price - pay - v('tools')), 'left for you') + tile(hrs ? usd(price / hrs) : '–', 'price an hour') + '</div>';
    }
  }

  V.bizplan = { title:'Business planner', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1];
    const tab = VIEWS[part] ? part : 'clients';
    const body = PX.page(el, 'Numbers', 'Business planner', 'Client costs and margins, capacity, pricing, benchmarks, and pages you can print.');
    const S = { month:null, tools:null, days:30, who:null, note:'' };
    const want = NEEDS[tab](), keys = Object.keys(want), res = await Promise.all(keys.map(k => want[k]));
    if (!ok()) return;
    const bad = res.find(r => r.error); if (bad) { body.innerHTML = failed(bad.error); return; }
    keys.forEach((k, i) => { S[k] = res[i].data || []; });
    const loadCards = async () => { const r = await q(db().rpc('w1_scorecards', { p_days:S.days })); if (r.error) { S.note = 'Couldn’t load the scorecards. Try again.'; S.cards = []; } else { S.note = ''; S.cards = r.data || []; } };
    if (tab === 'scorecard') await loadCards();
    if (!ok()) return;
    const draw = () => {
      body.innerHTML = '<nav class="l6-tabs l6-noprint" aria-label="Sections">' + TABS.map(x => '<a class="p-btn' + (x[0] === tab ? '' : ' is-ghost') + '" href="#bizplan/' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>' +
        '<p class="p-hint" role="status">' + esc(S.note) + '</p>' + VIEWS[tab](S);
      body.querySelectorAll('[data-l6-calc]').forEach(calc);
    };
    draw();
    body.addEventListener('input', e => { const f = e.target.closest('[data-l6-calc]'); if (f) calc(f); });
    body.addEventListener('change', async e => {
      const t = e.target;
      if (t.id === 'l6Month') { S.month = t.value; S.tools = null; draw(); }
      else if (t.id === 'l6Tools') { S.tools = Math.max(0, Number(t.value) || 0); draw(); }
      else if (t.id === 'l6Days') { S.days = +t.value; await loadCards(); if (ok()) draw(); }
      else if (t.id === 'l6Who') { S.who = t.value; draw(); }
    });
    body.addEventListener('click', e => { if (e.target.closest('[data-l6-print]')) window.print(); });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target.closest('[data-l6-bench]'); if (!f) return;
      const key = 'bench-' + f.dataset.l6Bench, num = +f.elements.num.value, have = S.goals.find(x => x.title === key);
      const r = await q(have ? db().from('me_book').update({ num }).eq('id', have.id) : db().from('me_book').insert({ kind:'goal', day:today(), title:key, num }));
      S.note = r.error ? 'Couldn’t save it. Try again.' : 'Saved.';
      if (!r.error) { const g = await goals(); S.goals = g.data || []; }
      draw();
    });
  } };
})();
