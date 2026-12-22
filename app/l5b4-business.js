// Lane 5 batch 4: Business numbers, Amr only (#bizmoney). New page beside Cash; the Cash page and its charts are not changed.
//   Profit goal      a monthly target for business profit, with progress and 12 months.
//   Break-even       how many months until a new tool or hire pays for itself.
//   Cost per result  spending you choose, divided by leads, appointments and deals each month.
//   Team cost        what each client costs in team pay per month, beside what is billed.
//   Courses          money per course after refunds and processor fees.
// Reads cash_entries, shifts, companies, seller_leads, fsbo_leads, fsbo_calls, deals, course_purchases, fx_rates.
// Writes money_breakeven and money_settings ('plan').
(function(){
  'use strict';
  const PX = window.PX, M = window.L5M; if (!PX || !M) return;
  const { $, esc, safe, card, empty, f, opt, table, tr, usd } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const { db, toast, ask, btn, egp, num, cur, tile, today, monthName, lastMonths } = M;
  const low = s => String(s || '').toLowerCase();
  const usdN = n => '<span class="l5-num">' + usd(n) + '</span>';

  V.bizmoney = M.page({ title:'Business numbers', sub:'Profit goal, break-even, cost per result, team cost per client and money per course.',
    tabs:[['goal', 'Profit goal'], ['even', 'Break-even'], ['cost', 'Cost per result'], ['team', 'Team cost'], ['course', 'Courses']],
    async load(ctx){
      const since = lastMonths(12)[0] + '-01', six = lastMonths(6)[0] + '-01';
      const r = await Promise.all([M.all('cash_entries', 'kind,entry_date,category,amount,currency,fx_rate,personal', 'entry_date', q => q.gte('entry_date', since)),
        safe(db().from('fx_rates').select('from_date,rate').order('from_date')), M.plan(), safe(db().from('money_breakeven').select('*').order('created_at')),
        M.all('shifts', 'company_id,shift_date,work_seconds,pay_rate,bill_rate,owner', 'shift_date', q => q.gte('shift_date', six)), safe(db().from('companies').select('id,name,bill_rate')),
        M.all('seller_leads', 'created_at', 'created_at', q => q.gte('created_at', six)), M.all('fsbo_leads', 'created_at', 'created_at', q => q.gte('created_at', six)),
        M.all('fsbo_calls', 'at,outcome', 'at', q => q.eq('outcome', 'Appointment set').gte('at', six)), M.all('deals', 'contract_on', 'contract_on', q => q.gte('contract_on', six)),
        M.all('course_purchases', 'course,amount,currency,status,sandbox', 'created_at')]);
      if (r[0].error || r[3].error) return r[0].error || r[3].error;
      const d = ctx.d; d.E = (r[0].data || []).filter(e => e.entry_date <= today()); d.rateOn = M.rates(r[1].data || []); d.plan = r[2].data; d.even = r[3].data || [];
      d.shifts = r[4].data || []; d.cos = r[5].data || []; d.leads = (r[6].data || []).concat(r[7].data || []); d.appts = r[8].data || []; d.deals = r[9].data || []; d.sales = r[10].data || [];
      d.missing = r.slice(6).some(x => x.error);
    },
    draw:{
      goal(ctx){
        const { E, rateOn, plan } = ctx.d, goal = +plan.profitGoal || 0, val = e => e.currency === 'EGP' ? +e.amount : +e.amount * (+e.fx_rate || rateOn(e.entry_date));
        const rows = lastMonths(12).map(k => { const l = E.filter(e => !e.personal && e.entry_date.slice(0, 7) === k && low(e.category) !== 'savings');
          const inc = l.filter(e => e.kind === 'income').reduce((s, e) => s + val(e), 0), out = l.filter(e => e.kind === 'expense').reduce((s, e) => s + val(e), 0); return { k, inc, out, p:inc - out }; });
        const now = rows[rows.length - 1], top = Math.max(1, goal, ...rows.map(x => Math.abs(x.p)));
        const bars = rows.map((x, i) => '<rect class="' + (x.p < 0 ? 'l5-neg' : goal && x.p >= goal ? 'l5-c2' : 'l5-c0') + '" x="' + (i * 50 + 10) + '" y="' + (x.p < 0 ? 110 : 110 - x.p / top * 100).toFixed(1) + '" width="30" height="' + (Math.abs(x.p) / top * 100).toFixed(1) + '"><title>' + esc(monthName(x.k) + ': ' + egp(x.p)) + '</title></rect>').join('');
        const line = goal ? '<line class="l5-goal" x1="0" x2="600" y1="' + (110 - goal / top * 100).toFixed(1) + '" y2="' + (110 - goal / top * 100).toFixed(1) + '"/>' : '';
        return '<div class="p-tiles r20-tiles">' + tile(egp(now.p), 'business profit this month') + tile(goal ? egp(goal) : '–', 'target a month') + tile(goal ? Math.max(0, Math.round(now.p / goal * 100)) + '%' : '–', 'of the target') + '</div>' +
          card('Target', '', '<form class="px-form" id="l5Target" novalidate>' + f('Profit target a month (EGP)', '<input type="number" name="goal" min="0" step="500" value="' + esc(goal || '') + '">') + '<div>' + btn('goal', 'Save') + '</div></form>' +
            (goal ? '<progress class="l5-prog" max="' + Math.round(goal) + '" value="' + Math.round(Math.max(0, Math.min(now.p, goal))) + '" aria-label="Progress to the target"></progress>' : '')) +
          card('Last 12 months', '', '<svg class="l5-chart" viewBox="0 0 600 215" role="img" aria-label="Business profit by month">' + bars + '<line class="l5-axis" x1="0" x2="600" y1="110" y2="110"/>' + line + '</svg>' +
            table(['Month', 'Income', 'Spent', 'Profit'], rows.slice().reverse().map(x => tr([esc(monthName(x.k)), num(x.inc), num(x.out), num(x.p)]))) + '<p class="p-hint">Business entries only. Savings are not counted as spending.</p>');
      },
      even(ctx){
        const list = ctx.d.even.map(x => {
          const net = +x.monthly_gain - +x.monthly_cost, months = net > 0 ? Math.ceil(+x.upfront / net) : null, span = Math.max(12, months ? Math.min(60, months + 3) : 12);
          const at = n => -(+x.upfront) + net * n, lo = Math.min(at(0), at(span), 0), hi = Math.max(at(0), at(span), 1), y = v => (110 - (v - lo) / (hi - lo) * 100).toFixed(1);
          return '<div class="l5-item" data-id="' + x.id + '"><b dir="auto">' + esc(x.name) + '</b><small class="l5-sub">' + esc((x.kind === 'hire' ? 'Hire' : 'Tool') + ' · ' + M.money(x.upfront, x.currency) + ' to start · ' + M.money(x.monthly_cost, x.currency) + ' cost and ' + M.money(x.monthly_gain, x.currency) + ' gain a month') + '</small>' +
            '<p class="l5-say">' + esc(net <= 0 ? 'At these numbers it never pays for itself.' : months === 0 ? 'It pays for itself from the first month.' : 'It pays for itself after ' + months + (months === 1 ? ' month.' : ' months.')) + '</p>' +
            '<svg class="l5-chart" viewBox="0 0 600 120" role="img" aria-label="Break-even line"><line class="l5-axis" x1="0" x2="600" y1="' + y(0) + '" y2="' + y(0) + '"/><polyline class="l5-line" fill="none" points="0,' + y(at(0)) + ' 600,' + y(at(span)) + '"/>' + (months && months <= span ? '<circle class="l5-c2" r="6" cx="' + (months / span * 600).toFixed(1) + '" cy="' + y(0) + '"/>' : '') + '</svg>' +
            '<span class="l5-tools">' + btn('drop', 'Delete', true) + '</span></div>';
        }).join('');
        return card('Check a tool or a hire', '', '<form class="px-form" id="l5Even" novalidate>' + f('Name', '<input type="text" name="name" maxlength="80">') + f('Kind', '<select name="kind">' + opt('tool', 'Tool', true) + opt('hire', 'Hire', false) + '</select>') + f('Currency', cur('currency', 'USD')) +
            f('Cost to start', '<input type="number" name="upfront" min="0" step="1">') + f('Cost a month', '<input type="number" name="cost" min="0" step="1">') + f('Extra money it brings a month', '<input type="number" name="gain" min="0" step="1">') + '<div class="px-wide">' + btn('even', 'Work it out') + '</div></form>') +
          card('Checked', '', list || empty('Nothing checked yet.'));
      },
      cost(ctx){
        const { E, rateOn, plan, leads, appts, deals, missing } = ctx.d, cats = [...new Set(E.filter(e => e.kind === 'expense').map(e => e.category))].sort(), pick = plan.acqCats || [];
        const val = e => e.currency === 'EGP' ? +e.amount : +e.amount * (+e.fx_rate || rateOn(e.entry_date));
        const rows = lastMonths(6).map(k => { const spend = E.filter(e => e.kind === 'expense' && pick.includes(e.category) && e.entry_date.slice(0, 7) === k).reduce((s, e) => s + val(e), 0);
          const n = (l, key) => l.filter(x => String(x[key] || '').slice(0, 7) === k).length; return { k, spend, l:n(leads, 'created_at'), a:n(appts, 'at'), d:n(deals, 'contract_on') }; });
        const sum = key => rows.reduce((s, x) => s + x[key], 0), per = (s, n) => n ? num(s / n) : '–';
        const row = (name, x) => tr([name, num(x.spend), String(x.l), per(x.spend, x.l), String(x.a), per(x.spend, x.a), String(x.d), per(x.spend, x.d)]);
        return card('Which spending gets you leads?', '', '<form class="px-form" id="l5Cats" novalidate><fieldset class="px-wide l5-cats"><legend>Expense categories to count</legend>' + (cats.length ? cats.map(c => '<label class="l5-check"><input type="checkbox" name="cat" value="' + esc(c) + '"' + (pick.includes(c) ? ' checked' : '') + '> ' + esc(c) + '</label>').join('') : empty('No expenses in Cash yet.')) + '</fieldset><div class="px-wide">' + btn('cats', 'Save') + '</div></form>') +
          card('Last 6 months', 'EGP', (missing ? '<p class="l5-err">Some counts could not be read.</p>' : '') + table(['Month', 'Spent', 'Leads', 'Per lead', 'Appointments', 'Per appointment', 'Deals', 'Per deal'], rows.slice().reverse().map(x => row(esc(monthName(x.k)), x)).concat([row('<b>Total</b>', { spend:sum('spend'), l:sum('l'), a:sum('a'), d:sum('d') })])) +
            '<p class="p-hint">Leads are seller form and owner-listing leads added that month, appointments are calls marked Appointment set, and deals are contracts signed.</p>');
      },
      team(ctx){
        const { shifts, cos } = ctx.d, months = lastMonths(6), by = {};
        shifts.filter(s => !s.owner && s.company_id).forEach(s => { const c = cos.find(x => x.id === s.company_id) || {}, h = s.work_seconds / 3600, m = s.shift_date.slice(0, 7), x = by[s.company_id] || (by[s.company_id] = { name:c.name || 'Client', m:{} }), v = x.m[m] || (x.m[m] = { pay:0, bill:0, h:0 }); v.pay += h * +(s.pay_rate || 0); v.bill += h * +(s.bill_rate || c.bill_rate || 0); v.h += h; });
        const list = Object.values(by).sort((a, b) => a.name.localeCompare(b.name));
        if (!list.length) return card('Team cost per client', '', empty('No team shifts for a client in the last 6 months.'));
        const max = Math.max(1, ...months.map(m => list.reduce((s, c) => s + ((c.m[m] || {}).pay || 0), 0)));
        const bars = months.map((m, i) => { let y = 190; return list.map((c, n) => { const h = ((c.m[m] || {}).pay || 0) / max * 180; y -= h; return h > 0 ? '<rect class="l5-c' + (n % 6) + '" x="' + (i * 100 + 25) + '" y="' + y.toFixed(1) + '" width="50" height="' + h.toFixed(1) + '"><title>' + esc(monthName(m) + ' · ' + c.name + ': ' + usd((c.m[m] || {}).pay)) + '</title></rect>' : ''; }).join(''); }).join('');
        return card('Team cost per client', 'Last 6 months', '<svg class="l5-chart" viewBox="0 0 600 195" role="img" aria-label="Team cost per client by month">' + bars + '</svg><p class="l5-legend">' + list.map((c, n) => '<span><i class="l5-c' + (n % 6) + '"></i>' + esc(c.name) + '</span>').join('') + '</p>' +
          table(['Month', 'Client', 'Hours', 'Team cost', 'Billed', 'Left'], months.slice().reverse().flatMap(m => list.filter(c => c.m[m]).map(c => { const v = c.m[m]; return tr([esc(monthName(m)), esc(c.name), (Math.round(v.h * 10) / 10).toLocaleString('en-US'), usdN(v.pay), usdN(v.bill), usdN(v.bill - v.pay)]); }))));
      },
      course(ctx){
        const { sales, plan } = ctx.d, fee = plan.courseFee || { pct:0, flat:0 }, by = {};
        sales.filter(p => !p.sandbox && +p.amount > 0 && p.status !== 'handled').forEach(p => { const c = String(p.currency || 'usd').toUpperCase(), k = p.course + '|' + c, x = by[k] || (by[k] = { course:p.course, c, n:0, gross:0, back:0, fees:0 }), a = +p.amount / 100;
          x.n++; x.gross += a; if (p.status === 'refunded') x.back += a; x.fees += a * (+fee.pct || 0) / 100 + (+fee.flat || 0); });
        const list = Object.values(by).sort((a, b) => b.gross - a.gross);
        const name = k => { const c = (window.EXTRA_COURSES || []).find(x => x.key === k); return c ? c.switchName : k; };
        const m = (v, c) => '<span class="l5-num">' + esc(M.money(Math.round(v * 100) / 100, c)) + '</span>';
        return card('Processor fee', '', '<form class="px-form" id="l5Fee" novalidate>' + f('Percent per sale', '<input type="number" name="pct" min="0" max="50" step="0.01" value="' + esc(fee.pct || '') + '">') + f('Flat fee per sale', '<input type="number" name="flat" min="0" step="0.01" value="' + esc(fee.flat || '') + '">') + '<div>' + btn('fee', 'Save') + '</div></form><p class="p-hint">Copy these from your processor’s price page. They are applied to every sale, refunded ones too.</p>') +
          card('Money per course', 'Live sales', list.length ? table(['Course', 'Sales', 'Taken', 'Refunded', 'Fees', 'Left'], list.map(x => tr([esc(name(x.course)), String(x.n), m(x.gross, x.c), m(x.back, x.c), m(x.fees, x.c), m(x.gross - x.back - x.fees, x.c)]))) : empty('No paid course sales yet.'));
      }
    },
    async click(a, b, ctx){
      const row = b.closest('[data-id]');
      if (a === 'goal') { if (!(await M.savePlan({ profitGoal:Math.max(0, +$('l5Target').elements.goal.value || 0) }))) return; }
      else if (a === 'cats') { if (!(await M.savePlan({ acqCats:[...ctx.body.querySelectorAll('#l5Cats input[name=cat]:checked')].map(x => x.value) }))) return; }
      else if (a === 'fee') { const m = $('l5Fee').elements; if (!(await M.savePlan({ courseFee:{ pct:Math.min(50, Math.max(0, +m.pct.value || 0)), flat:Math.max(0, +m.flat.value || 0) } }))) return; }
      else if (a === 'even') {
        const m = $('l5Even').elements, name = m.name.value.trim(); if (!name) return toast('Give it a name.');
        b.disabled = true; const r = await safe(db().from('money_breakeven').insert({ name, kind:m.kind.value, currency:m.currency.value, upfront:Math.max(0, +m.upfront.value || 0), monthly_cost:Math.max(0, +m.cost.value || 0), monthly_gain:Math.max(0, +m.gain.value || 0) }));
        if (r.error) toast('Couldn’t save that. Try again.');
      }
      else if (a === 'drop') { if (!(await ask('Delete this entry?'))) return; await safe(db().from('money_breakeven').delete().eq('id', +row.dataset.id)); }
      await ctx.load();
    }
  });
})();
