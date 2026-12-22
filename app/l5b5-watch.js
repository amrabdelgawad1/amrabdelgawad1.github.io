// Lane 5 batch 5: Money watch, Amr only (#moneywatch).
//   Chase list    unpaid invoices past their due date, what was said and what was promised.
//   Cash buffer   your balance worked out from a starting figure and Cash entries, with a level it should not drop under.
//   Year goal     income against a yearly goal, month by month.
//   Weekly limits a limit per category for each week (Monday to Sunday).
//   Month review  your own checklist for each month.
// Needs l5b4-base.js (window.L5M). Writes money_chases, money_reviews and money_settings ('plan').
// The bells for the buffer and weekly limits come from the database after a Cash change.
(function(){
  'use strict';
  const PX = window.PX, M = window.L5M; if (!PX || !M) return;
  const { $, esc, safe, card, empty, f, opt, table, tr, pill, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const { db, toast, ask, btn, egp, num, money, tile, day, today, monthName, addDays } = M;
  const low = s => String(s || '').toLowerCase();
  const REVIEW = ['Enter every expense and attach receipts', 'Check the bank balance against the portal', 'Send and chase invoices', 'Pay the team and mark it', 'Review subscriptions', 'Set money aside for tax', 'Look at the profit goal'];
  const monday = d => addDays(d, -((new Date(d + 'T12:00').getDay() + 6) % 7));

  V.moneywatch = M.page({ title:'Money watch', sub:'Late payments, your cash buffer, the year goal, weekly limits and the monthly review.',
    tabs:[['chase', 'Chase list'], ['buffer', 'Cash buffer'], ['year', 'Year goal'], ['weekly', 'Weekly limits'], ['review', 'Month review']],
    async load(ctx){
      const jan = today().slice(0, 4) + '-01-01';
      const r = await Promise.all([M.plan(), M.all('cash_entries', 'kind,entry_date,category,amount,currency,fx_rate,settled', 'entry_date'), safe(db().from('fx_rates').select('from_date,rate').order('from_date')),
        safe(db().from('invoices').select('*').order('due_on')), safe(db().from('companies').select('id,name')), safe(db().from('client_details').select('company_id,contact_name,email,phone')),
        M.all('money_chases', '*', 'day'), safe(db().from('invoice_reminders').select('invoice_id,sent_on')), safe(db().from('money_reviews').select('*').order('month', { ascending:false }).limit(24))]);
      if (r[0].error || r[1].error || r[6].error) return r[0].error || r[1].error || r[6].error;
      Object.assign(ctx.d, { plan:r[0].data, E:r[1].data || [], rateOn:M.rates(r[2].data || []), inv:r[3].data || [], cos:r[4].data || [], det:r[5].data || [], chases:r[6].data || [], rem:r[7].data || [], reviews:r[8].data || [], jan });
      ctx.d.month = ctx.d.month || today().slice(0, 7);
    },
    draw:{
      chase(ctx){
        const { inv, cos, det, chases, rem } = ctx.d, t = today();
        const late = inv.filter(i => i.status !== 'paid' && i.status !== 'draft' && i.due_on && i.due_on < t);
        const total = late.reduce((s, i) => s + +i.amount - (+i.amount_paid || 0), 0);
        return '<div class="p-tiles r20-tiles">' + tile(String(late.length), 'late invoices') + tile(PX.usd(total), 'late in total') + '</div>' +
          card('Chase in this order', 'Longest overdue first', late.length ? late.map(i => {
            const c = det.find(x => x.company_id === i.company_id) || {}, notes = chases.filter(x => x.invoice_id === i.id).slice().reverse(), last = rem.filter(x => x.invoice_id === i.id).map(x => x.sent_on).sort().pop();
            const days = Math.round((Date.parse(t) - Date.parse(i.due_on)) / 864e5), promise = (notes.find(x => x.promised_on) || {}).promised_on;
            return '<div class="l5-item" data-id="' + i.id + '"><b>#' + i.number + ' · ' + esc((cos.find(x => x.id === i.company_id) || {}).name || 'Client') + ' · ' + PX.usd(+i.amount - (+i.amount_paid || 0)) + '</b><small class="l5-sub">' + esc(plural(days, 'day') + ' late · due ' + day(i.due_on)) + '</small>' +
              (c.contact_name || c.email || c.phone ? '<small class="l5-sub" dir="auto">' + esc([c.contact_name, c.email, c.phone].filter(Boolean).join(' · ')) + '</small>' : '') +
              (last ? '<small class="l5-sub">' + esc('Last reminder ' + day(last)) + '</small>' : '') + (promise ? '<span>' + pill(promise < t ? 'Promise missed' : 'Promised', promise < t ? 'no' : 'ok') + ' ' + esc(day(promise)) + '</span>' : '') +
              notes.slice(0, 3).map(n => '<p class="l5-say" dir="auto">' + esc(day(n.day) + ': ' + n.note) + '</p>').join('') +
              '<div class="px-form">' + f('What was said', '<input type="text" name="note" maxlength="300">') + f('Promised to pay on', '<input type="date" name="promised">') + '</div><span class="l5-tools">' + btn('chase', 'Save note') + '</span></div>';
          }).join('') : empty('No invoice is late.')) + '<p class="p-hint"><a href="#invoicetools/rem">Reminder emails are in Invoice tools.</a></p>';
      },
      buffer(ctx){
        const { plan, E, rateOn } = ctx.d, b = plan.buffer || {};
        let bal = null;
        if (b.on) bal = E.filter(e => e.settled && e.entry_date > b.on && e.entry_date <= today()).reduce((s, e) => s + (e.kind === 'income' ? 1 : -1) * (e.currency === 'EGP' ? +e.amount : +e.amount * (+e.fx_rate || rateOn(today()))), +b.amount || 0);
        return (bal === null ? '' : '<div class="p-tiles r20-tiles">' + tile(egp(bal), 'balance now') + tile(b.min ? egp(b.min) : '–', 'your buffer') + tile(b.min ? egp(bal - b.min) : '–', 'above the buffer') + '</div>' + (b.min && bal < b.min ? '<p class="p-card px-warn">Your balance is under the buffer.</p>' : '')) +
          card('Set it up', '', '<form class="px-form" id="l5Buf" novalidate>' + f('Money you had (EGP)', '<input type="number" name="amount" step="1" value="' + esc(b.amount == null ? '' : b.amount) + '">') + f('At the end of this day', '<input type="date" name="on" value="' + esc(b.on || today()) + '">') + f('Do not drop under (EGP)', '<input type="number" name="min" min="0" step="100" value="' + esc(b.min || '') + '">') + '<div>' + btn('buffer', 'Save') + '</div></form>' +
            '<p class="p-hint">The balance is your figure plus settled income minus settled expenses dated after that day. Update the figure when it drifts from the bank. You get a bell at most once a week.</p>');
      },
      year(ctx){
        const { plan, E, rateOn } = ctx.d, goal = +plan.yearGoal || 0, y = today().slice(0, 4), m = +today().slice(5, 7);
        const val = e => e.currency === 'EGP' ? +e.amount : +e.amount * (+e.fx_rate || rateOn(e.entry_date));
        const inc = E.filter(e => e.kind === 'income' && low(e.category) !== 'savings' && e.entry_date.startsWith(y) && e.entry_date <= today());
        let run = 0;
        const rows = Array.from({ length:m }, (x, i) => { const k = y + '-' + String(i + 1).padStart(2, '0'), v = inc.filter(e => e.entry_date.startsWith(k)).reduce((s, e) => s + val(e), 0); run += v; return { k, v, run, pace:goal * (i + 1) / 12 }; });
        const left = Math.max(0, goal - run), months = 12 - m;
        return '<div class="p-tiles r20-tiles">' + tile(egp(run), 'earned this year') + tile(goal ? Math.round(run / goal * 100) + '%' : '–', 'of the goal') + tile(goal ? egp(months ? left / months : left) : '–', months ? 'needed each month left' : 'still needed this month') + '</div>' +
          card('Goal', '', '<form class="px-form" id="l5Year" novalidate>' + f('Income goal for the year (EGP)', '<input type="number" name="goal" min="0" step="1000" value="' + esc(goal || '') + '">') + '<div>' + btn('year', 'Save') + '</div></form>' + (goal ? '<progress class="l5-prog" max="' + Math.round(goal) + '" value="' + Math.round(Math.min(run, goal)) + '" aria-label="Progress to the goal"></progress>' : '')) +
          card('Pacing', y, table(['Month', 'Earned', 'So far', 'Pace', 'Ahead or behind'], rows.map(r => tr([esc(monthName(r.k)), num(r.v), num(r.run), goal ? num(r.pace) : '–', goal ? num(r.run - r.pace) : '–']))) + '<p class="p-hint">All income except savings entries. Pace is the goal spread evenly over twelve months.</p>');
      },
      weekly(ctx){
        const { plan, E, rateOn } = ctx.d, lim = plan.weekly || {}, val = e => e.currency === 'EGP' ? +e.amount : +e.amount * (+e.fx_rate || rateOn(e.entry_date));
        const cats = [...new Set(E.filter(e => e.kind === 'expense').map(e => e.category).concat(Object.keys(lim)))].sort();
        const from = monday(today()), spent = (c, a) => E.filter(e => e.kind === 'expense' && e.category === c && e.entry_date >= a && e.entry_date <= addDays(a, 6)).reduce((s, e) => s + val(e), 0);
        const weeks = Array.from({ length:8 }, (x, i) => addDays(from, -7 * i)), on = Object.keys(lim);
        return card('This week', 'From ' + day(from), on.length ? on.map(c => { const v = spent(c, from); return '<div class="l5-item" data-cat="' + esc(c) + '"><b dir="auto">' + esc(c) + '</b><small class="l5-sub">' + esc(egp(v) + ' of ' + egp(lim[c])) + '</small><progress class="l5-prog" max="' + Math.round(lim[c]) + '" value="' + Math.round(Math.min(v, lim[c])) + '" aria-label="Spent of the limit"></progress><span>' + pill(v > lim[c] ? 'Over' : 'Within', v > lim[c] ? 'no' : 'ok') + '</span><span class="l5-tools">' + btn('unlimit', 'Remove limit', true) + '</span></div>'; }).join('') : empty('No weekly limits yet.')) +
          card('Set a limit', '', '<form class="px-form" id="l5Week" novalidate>' + f('Category', '<input type="text" name="cat" maxlength="40" list="l5WeekCats"><datalist id="l5WeekCats">' + cats.map(c => '<option value="' + esc(c) + '"></option>').join('') + '</datalist>') + f('A week (EGP)', '<input type="number" name="limit" min="1" step="50">') + '<div>' + btn('limit', 'Save') + '</div></form>') +
          (on.length ? card('Last 8 weeks', 'EGP', table(['Week from'].concat(on.map(esc)), weeks.map(w => tr([esc(day(w))].concat(on.map(c => { const v = spent(c, w); return '<span class="l5-num' + (v > lim[c] ? ' is-out' : '') + '">' + Math.round(v).toLocaleString('en-US') + '</span>'; })))))) : '');
      },
      review(ctx){
        const { plan, reviews, month } = ctx.d, items = plan.reviewItems || REVIEW, now = reviews.find(r => r.month === month) || { done:[], note:'' };
        const months = [...new Set(M.lastMonths(12).concat(reviews.map(r => r.month)))].sort().reverse(), count = items.filter(x => now.done.includes(x)).length;
        return card('Monthly money review', count + ' of ' + items.length, '<div class="px-tools"><select id="l5Month" aria-label="Month">' + months.map(k => opt(k, monthName(k), k === month)).join('') + '</select></div>' +
            '<form id="l5Rev" novalidate>' + items.map(x => '<label class="l5-check"><input type="checkbox" name="item" value="' + esc(x) + '"' + (now.done.includes(x) ? ' checked' : '') + '> <span dir="auto">' + esc(x) + '</span></label>').join('') +
            '<label class="sc-f">Notes for this month<textarea name="note" rows="3" maxlength="1000">' + esc(now.note) + '</textarea></label><div class="l5-tools">' + btn('review', 'Save') + '</div></form>') +
          card('Your checklist', '', '<form class="px-form" id="l5Items" novalidate>' + f('One item on each line', '<textarea name="items" rows="8" maxlength="3000">' + esc(items.join('\n')) + '</textarea>', 'px-wide') + '<div class="px-wide">' + btn('items', 'Save the list', true) + '</div></form>');
      }
    },
    change(e, ctx){ if (e.target.id === 'l5Month') { ctx.d.month = e.target.value; ctx.draw(); } },
    async click(a, b, ctx){
      const bad = 'Couldn’t save that. Try again.', plan = ctx.d.plan;
      if (a === 'chase') {
        const row = b.closest('[data-id]'), note = row.querySelector('[name=note]').value.trim(), promised = row.querySelector('[name=promised]').value;
        if (!note && !promised) return toast('Write what was said or pick a date.');
        b.disabled = true; const r = await safe(db().from('money_chases').insert({ invoice_id:+row.dataset.id, day:today(), note, promised_on:promised || null })); if (r.error) toast(bad);
      }
      else if (a === 'buffer') { const m = $('l5Buf').elements; if (m.amount.value === '' || !m.on.value) return toast('Give the money you had and the day.'); if (!(await M.savePlan({ buffer:{ amount:+m.amount.value, on:m.on.value, min:Math.max(0, +m.min.value || 0) } }))) return; }
      else if (a === 'year') { if (!(await M.savePlan({ yearGoal:Math.max(0, +$('l5Year').elements.goal.value || 0) }))) return; }
      else if (a === 'limit') { const m = $('l5Week').elements, c = m.cat.value.trim(); if (!c || !(+m.limit.value > 0)) return toast('Give a category and an amount.'); if (!(await M.savePlan({ weekly:Object.assign({}, plan.weekly, { [c]:+m.limit.value }) }))) return; }
      else if (a === 'unlimit') { const w = Object.assign({}, plan.weekly); delete w[b.closest('[data-cat]').dataset.cat]; if (!(await M.savePlan({ weekly:w }))) return; }
      else if (a === 'review') {
        const m = $('l5Rev'), done = [...m.querySelectorAll('[name=item]:checked')].map(x => x.value);
        const r = await safe(db().from('money_reviews').upsert({ month:ctx.d.month, done, note:m.elements.note.value.trim() }, { onConflict:'month' })); toast(r.error ? bad : 'Saved');
      }
      else if (a === 'items') { const list = $('l5Items').elements.items.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 30); if (!list.length) return toast('Keep at least one item.'); if (!(await M.savePlan({ reviewItems:list }))) return; }
      await ctx.load();
    }
  });
})();
