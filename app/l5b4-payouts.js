// Lane 5 batch 4: Getting paid, Amr only (#gettingpaid).
//   Expected money  what should come in over the next 60 days: unpaid invoices, your pay days and dated income.
//   Fees            what processors, banks and transfers took.
//   Compare         what arrives in pounds by each way of getting paid, from the fees and rates you type in.
// Reads invoices, companies, cash_entries (repeating income), portal_cash_forecast_90(). Writes money_fees,
// money_payout_routes, money_settings ('plan'). No money is moved and no rate is fetched.
(function(){
  'use strict';
  const PX = window.PX, M = window.L5M; if (!PX || !M) return;
  const { $, esc, safe, card, empty, f, table, tr, pill, usd } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const { db, toast, ask, btn, egp, num, money, cur, tile, day, today, monthName, addDays } = M;

  V.gettingpaid = M.page({ title:'Getting paid', sub:'Money on its way, what getting it costs, and which way leaves you the most.', tabs:[['due', 'Expected money'], ['fees', 'Fees'], ['compare', 'Compare ways']],
    async load(ctx){
      const r = await Promise.all([safe(db().from('invoices').select('*').order('due_on')), safe(db().from('companies').select('id,name')), M.plan(),
        safe(db().from('cash_entries').select('title,entry_date,amount,currency').eq('kind', 'income').eq('recurring', true)), safe(db().rpc('portal_cash_forecast_90')),
        M.all('money_fees', '*', 'day'), safe(db().from('money_payout_routes').select('*').order('name'))]);
      if (r[0].error || r[5].error) return r[0].error || r[5].error;
      Object.assign(ctx.d, { inv:r[0].data || [], cos:r[1].data || [], plan:r[2].data, rec:r[3].data || [], fc:(r[4].data && r[4].data.items) || [], fees:(r[5].data || []).slice().reverse(), routes:r[6].data || [] });
      ctx.d.send = ctx.d.send || 1000;
    },
    draw:{
      due(ctx){
        const { inv, cos, plan, rec, fc } = ctx.d, t = today(), end = addDays(t, 60), items = [], late = [];
        inv.filter(i => i.status !== 'paid' && i.status !== 'draft').forEach(i => {
          const x = { d:i.due_on, what:'Invoice #' + i.number + ' · ' + ((cos.find(c => c.id === i.company_id) || {}).name || 'Client'), amount:+i.amount - (+i.amount_paid || 0), currency:'USD' };
          if (!i.due_on || i.due_on < t) late.push(x); else if (i.due_on <= end) items.push(x);
        });
        // A day of the month, moved to the month's last day when the month is shorter
        const monthly = (dom, from) => { const out = []; for (let n = 0; n < 3; n++) { const [y, m] = t.split('-').map(Number), last = new Date(y, m + n, 0).getDate(), d = PX.isoDay(new Date(y, m - 1 + n, Math.min(dom, last), 12)); if (d >= t && d <= end && (!from || d >= from)) out.push(d); } return out; };
        const mine = plan.paydays || [];
        mine.forEach(p => monthly(p.day).forEach(d => items.push({ d, what:p.name, amount:p.amount, currency:p.currency })));
        // A repeating entry may be saved once a month, so only the newest of each title counts
        const latest = {}; rec.slice().sort((a, b) => a.entry_date < b.entry_date ? -1 : 1).forEach(e => { latest[String(e.title).toLowerCase() + '|' + e.currency] = e; });
        Object.values(latest).filter(e => !mine.some(p => p.name.toLowerCase() === String(e.title).toLowerCase())).forEach(e => monthly(+e.entry_date.slice(8, 10), e.entry_date).forEach(d => items.push({ d, what:e.title, amount:e.amount, currency:e.currency })));
        fc.filter(x => x.dir === 'in' && x.src !== 'invoice' && x.d >= t && x.d <= end && !items.some(y => y.d === x.d && y.what === x.what)).forEach(x => items.push({ d:x.d, what:x.what, amount:+x.usd || +x.egp, currency:+x.usd ? 'USD' : 'EGP' }));
        items.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
        const months = [...new Set(items.map(x => x.d.slice(0, 7)))];
        const row = x => tr([x.d ? esc(day(x.d)) : '–', esc(x.what), esc(money(x.amount, x.currency))]);
        return (late.length ? card('Late or without a date', '', table(['Due', 'What', 'Amount'], late.map(row))) : '') +
          (months.length ? months.map(m => card(monthName(m), '', table(['Day', 'What', 'Amount'], items.filter(x => x.d.slice(0, 7) === m).map(row)))).join('') : card('Next 60 days', '', empty('Nothing expected. Add your pay days below, or send an invoice.'))) +
          card('Your pay days', '', (mine.length ? mine.map((p, i) => '<div class="l5-item" data-i="' + i + '"><b dir="auto">' + esc(p.name) + '</b><small class="l5-sub">' + esc('Day ' + p.day + ' of each month · ' + money(p.amount, p.currency)) + '</small><span class="l5-tools">' + btn('unpay', 'Delete', true) + '</span></div>').join('') : '') +
            '<form class="px-form" id="l5Pay" novalidate>' + f('What', '<input type="text" name="name" maxlength="60">') + f('Day of the month', '<input type="number" name="day" min="1" max="31">') + f('Amount', '<input type="number" name="amount" min="0" step="0.01">') + f('Currency', cur('currency', 'USD')) + '<div>' + btn('payday', 'Add pay day') + '</div></form>');
      },
      fees(ctx){
        const { fees } = ctx.d, year = today().slice(0, 4), mine = fees.filter(x => x.day.startsWith(year)), by = {};
        mine.forEach(x => { const k = x.processor + '|' + x.currency, v = by[k] || (by[k] = { p:x.processor, c:x.currency, amount:0, fee:0 }); v.amount += +x.amount; v.fee += +x.fee; });
        return card('This year by processor', year, Object.keys(by).length ? table(['Processor', 'Money moved', 'Fees', 'Share'], Object.values(by).map(v => tr([esc(v.p), esc(money(v.amount, v.c)), esc(money(v.fee, v.c)), v.amount ? (v.fee / v.amount * 100).toFixed(2) + '%' : '–']))) : empty('No fees recorded this year.')) +
          card('Add a fee', '', '<form class="px-form" id="l5Fees" novalidate>' + f('Day', '<input type="date" name="day" value="' + today() + '">') + f('Processor, bank or service', '<input type="text" name="processor" maxlength="40" list="l5Proc"><datalist id="l5Proc"><option value="Polar"><option value="Bank"><option value="Remitly"><option value="Payoneer"><option value="Wise"></datalist>') +
            f('Money moved', '<input type="number" name="amount" min="0" step="0.01">') + f('Fee', '<input type="number" name="fee" min="0" step="0.01">') + f('Currency', cur('currency', 'USD')) + f('Note', '<input type="text" name="note" maxlength="200">') + '<div>' + btn('fee', 'Add') + '</div></form>') +
          card('Recent', '', fees.length ? table(['Day', 'Processor', 'Fee', 'Note', ''], fees.slice(0, 30).map(x => tr([esc(day(x.day)), esc(x.processor), esc(money(x.fee, x.currency)), esc(x.note), btn('unfee', 'Delete', true, ' data-g="' + x.id + '"')]))) : empty('Nothing yet.'));
      },
      compare(ctx){
        const { routes, send } = ctx.d, got = r => Math.max(0, send - +r.fee_flat - send * +r.fee_pct / 100) * +r.egp_rate, list = routes.slice().sort((a, b) => got(b) - got(a)), best = list[0] ? got(list[0]) : 0;
        return card('If you are sent', '', '<form class="px-form" id="l5Send" novalidate>' + f('Amount in dollars', '<input type="number" name="send" min="1" step="1" value="' + esc(send) + '">') + '<div>' + btn('send', 'Compare') + '</div></form>') +
          card('What arrives', '', list.length ? list.map((r, i) => '<div class="l5-item" data-id="' + r.id + '"><b dir="auto">' + esc(r.name) + '</b><span>' + num(got(r)) + ' ' + (i === 0 ? pill('Most', 'ok') : '<small class="l5-sub">' + esc(egp(best - got(r)) + ' less') + '</small>') + '</span><small class="l5-sub">' + esc('Fee $' + (+r.fee_flat) + ' + ' + (+r.fee_pct) + '% · rate ' + (+r.egp_rate) + ' · checked ' + day(r.checked_on) + (r.note ? ' · ' + r.note : '')) + '</small><span class="l5-tools">' + btn('edit', 'Edit', true) + btn('unroute', 'Delete', true) + '</span></div>').join('') : empty('Add each way you can get paid with its fee and rate today.')) +
          card(ctx.d.edit ? 'Edit' : 'Add a way', '', (() => { const e = routes.find(r => r.id === ctx.d.edit) || {};
            return '<form class="px-form" id="l5Route" novalidate>' + f('Name', '<input type="text" name="name" maxlength="60" list="l5Ways" value="' + esc(e.name || '') + '"><datalist id="l5Ways"><option value="Remitly"><option value="Payoneer"><option value="Wise"><option value="Bank transfer"></datalist>') +
              f('Flat fee (USD)', '<input type="number" name="flat" min="0" step="0.01" value="' + esc(e.fee_flat == null ? '' : e.fee_flat) + '">') + f('Percent fee', '<input type="number" name="pct" min="0" max="100" step="0.001" value="' + esc(e.fee_pct == null ? '' : e.fee_pct) + '">') + f('Pounds you get per dollar', '<input type="number" name="rate" min="0" step="0.0001" value="' + esc(e.egp_rate || '') + '">') + f('Note', '<input type="text" name="note" maxlength="200" value="' + esc(e.note || '') + '">', 'px-wide') + '<div class="px-wide">' + btn('route', 'Save') + '</div></form><p class="p-hint">Fees and rates change. Type what the service shows you today.</p>'; })());
      }
    },
    async click(a, b, ctx){
      const row = b.closest('[data-id]'), bad = 'Couldn’t save that. Try again.';
      let r;
      if (a === 'payday') {
        const m = $('l5Pay').elements, p = { name:m.name.value.trim(), day:Math.round(+m.day.value), amount:+m.amount.value, currency:m.currency.value };
        if (!p.name || !(p.day >= 1 && p.day <= 31) || !(p.amount > 0)) return toast('Give a name, a day and an amount.');
        if (!(await M.savePlan({ paydays:(ctx.d.plan.paydays || []).concat([p]).slice(0, 20) }))) return;
      }
      else if (a === 'unpay') { const i = +b.closest('[data-i]').dataset.i; if (!(await ask('Delete this entry?'))) return; if (!(await M.savePlan({ paydays:(ctx.d.plan.paydays || []).filter((x, n) => n !== i) }))) return; }
      else if (a === 'fee') {
        const m = $('l5Fees').elements; if (!m.processor.value.trim() || m.fee.value === '' || +m.fee.value < 0 || !m.day.value) return toast('Give a processor and the fee.');
        b.disabled = true; r = await safe(db().from('money_fees').insert({ day:m.day.value, processor:m.processor.value.trim(), amount:+m.amount.value || 0, fee:+m.fee.value, currency:m.currency.value, note:m.note.value.trim() }));
      }
      else if (a === 'unfee') { if (!(await ask('Delete this entry?'))) return; r = await safe(db().from('money_fees').delete().eq('id', +b.dataset.g)); }
      else if (a === 'send') { ctx.d.send = Math.max(1, +$('l5Send').elements.send.value || 1000); return ctx.draw(); }
      else if (a === 'edit') { ctx.d.edit = +row.dataset.id; ctx.draw(); return $('l5Route').scrollIntoView({ block:'center' }); }
      else if (a === 'unroute') { if (!(await ask('Delete this entry?'))) return; ctx.d.edit = 0; r = await safe(db().from('money_payout_routes').delete().eq('id', +row.dataset.id)); }
      else if (a === 'route') {
        const m = $('l5Route').elements, v = { name:m.name.value.trim(), fee_flat:+m.flat.value || 0, fee_pct:+m.pct.value || 0, egp_rate:+m.rate.value, note:m.note.value.trim(), checked_on:today() };
        if (!v.name || !(v.egp_rate > 0) || v.fee_flat < 0 || v.fee_pct < 0 || v.fee_pct > 100) return toast('Give a name and the rate.');
        r = await safe(ctx.d.edit ? db().from('money_payout_routes').update(v).eq('id', ctx.d.edit) : db().from('money_payout_routes').insert(v));
        if (!r.error) ctx.d.edit = 0;
      }
      if (r && r.error) toast(bad);
      await ctx.load();
    }
  });
})();
